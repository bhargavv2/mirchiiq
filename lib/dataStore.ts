import crypto from "crypto";
import {
  applyStockEvent,
  DEMO_DRYING_SERIES_FIXTURE,
  DryingReading,
  DryingSeriesInput,
  evaluateDryingSeries,
  IdempotencyRecord,
  InventoryError,
  LotInventoryState,
  PublicPassportFields,
  SIXTY_BAG_INVENTORY_FIXTURE,
  StockEventRequest
} from "@/domain";
import { sha256Hex } from "./authAndSecurity";

export interface StoredLotRecord {
  lotId: string;
  ownerUserId: string;
  authorizedOperators: Array<{ userId: string; purpose: "decision_assist" | "drying_log" }>;
  inventory: LotInventoryState;
  dryingSeries: DryingSeriesInput;
}

export interface StoredPassportRecord {
  passportId: string;
  lotId: string;
  ownerUserId: string;
  tokenDigest: string;
  publicFields: PublicPassportFields;
  expiresAtUtc: string;
  revokedAtUtc: string | null;
  createdAtUtc: string;
}

export interface AuditLogEntry {
  auditId: string;
  actorUserId: string;
  entityType: string;
  entityId: string;
  action: string;
  createdAtUtc: string;
}

/**
 * In-memory + PostgREST-ready repository layer.
 * Keeps private financial payloads out of audit logs and buyer QR views.
 * Note: In Amplify production, wire AMPLIFY_DATA_API_URL + user JWT so PostgreSQL RLS enforces the same checks.
 */
class MirchiStore {
  private lots = new Map<string, StoredLotRecord>();
  private idempotency = new Map<string, IdempotencyRecord>();
  private passportsByDigest = new Map<string, StoredPassportRecord>();
  private auditEvents: AuditLogEntry[] = [];

  constructor() {
    this.seedDefaults();
  }

  public seedDefaults(): void {
    this.lots.clear();
    this.idempotency.clear();
    this.passportsByDigest.clear();
    this.auditEvents = [];

    this.lots.set(SIXTY_BAG_INVENTORY_FIXTURE.lotId, {
      lotId: SIXTY_BAG_INVENTORY_FIXTURE.lotId,
      ownerUserId: "farmer-demo-1",
      authorizedOperators: [{ userId: "fpo-operator-1", purpose: "decision_assist" }],
      inventory: { ...SIXTY_BAG_INVENTORY_FIXTURE },
      dryingSeries: {
        ...DEMO_DRYING_SERIES_FIXTURE,
        readings: [...DEMO_DRYING_SERIES_FIXTURE.readings]
      }
    });
  }

  public canActorAccessLot(
    lotId: string,
    actorId: string,
    purpose: "decision_assist" | "drying_log"
  ): boolean {
    const lot = this.lots.get(lotId);
    if (!lot) return false;
    if (lot.ownerUserId === actorId) return true;
    return lot.authorizedOperators.some(
      (op) => op.userId === actorId && op.purpose === purpose
    );
  }

  public revokeOperatorAccess(lotId: string, ownerId: string, operatorUserId: string): boolean {
    const lot = this.lots.get(lotId);
    if (!lot || lot.ownerUserId !== ownerId) return false;
    lot.authorizedOperators = lot.authorizedOperators.filter(
      (op) => op.userId !== operatorUserId
    );
    this.recordAudit(ownerId, "permission", lotId, "REVOKE_OPERATOR_ACCESS");
    return true;
  }

  public getLot(lotId: string): StoredLotRecord | null {
    return this.lots.get(lotId) ?? null;
  }

  public ensureLotForTest(record: StoredLotRecord): void {
    this.lots.set(record.lotId, record);
  }

  public commitStockEvent(
    event: StockEventRequest
  ): { state: LotInventoryState; replayed: boolean } {
    const lot = this.lots.get(event.lotId);
    if (!lot) {
      throw new InventoryError("INSUFFICIENT_BALANCE", "Lot not found.");
    }

    const idemComposite = `${event.actorId}::${event.idempotencyKey}`;
    const existing = this.idempotency.get(idemComposite) ?? null;
    const payloadHash = sha256Hex(
      JSON.stringify({
        lotId: event.lotId,
        expectedRevision: event.expectedRevision,
        eventType: event.eventType,
        bagDelta: event.bagDelta,
        netGramsDelta: event.netGramsDelta,
        note: event.note ?? ""
      })
    );

    const { nextState, replayed } = applyStockEvent({
      state: lot.inventory,
      event,
      payloadHash,
      existingIdempotency: existing
    });

    if (!replayed) {
      lot.inventory = nextState;
      this.idempotency.set(idemComposite, {
        actorId: event.actorId,
        idempotencyKey: event.idempotencyKey,
        payloadHash,
        response: { replayed: false, state: nextState }
      });
      this.recordAudit(event.actorId, "lot", event.lotId, `STOCK_EVENT_${event.eventType}`);
    }

    return { state: nextState, replayed };
  }

  public appendDryingReading(
    lotId: string,
    actorId: string,
    reading: Omit<DryingReading, "readingId" | "serverReceivedAtUtc">
  ): { reading: DryingReading; estimate: ReturnType<typeof evaluateDryingSeries>; implausible: boolean } {
    const lot = this.lots.get(lotId);
    if (!lot) {
      throw new Error("Lot not found");
    }
    const serverReceivedAtUtc = new Date().toISOString();
    const fullReading: DryingReading = {
      ...reading,
      readingId: `read-${crypto.randomUUID().slice(0, 8)}`,
      serverReceivedAtUtc,
      operatorId: actorId
    };

    const implausible =
      fullReading.netGrams <= 0 ||
      fullReading.netGrams !== fullReading.grossGrams - fullReading.trayTareGrams ||
      (fullReading.meterMoisturePct !== null &&
        fullReading.meterMoisturePct !== undefined &&
        (fullReading.meterMoisturePct < 1 || fullReading.meterMoisturePct > 92));

    lot.dryingSeries.readings.push(fullReading);
    const estimate = evaluateDryingSeries(lot.dryingSeries);
    this.recordAudit(actorId, "drying_batch", lot.dryingSeries.seriesId, "ADD_READING");

    return { reading: fullReading, estimate, implausible };
  }

  public createPassport(params: {
    lotId: string;
    ownerUserId: string;
    publicFields: PublicPassportFields;
    expiresInHours?: number;
  }): { rawToken: string; record: StoredPassportRecord } {
    const rawToken = crypto.randomBytes(18).toString("base64url");
    const tokenDigest = sha256Hex(rawToken);
    const expiresAtUtc = new Date(
      Date.now() + (params.expiresInHours ?? 168) * 3600 * 1000
    ).toISOString();

    const record: StoredPassportRecord = {
      passportId: `psp-${crypto.randomUUID().slice(0, 8)}`,
      lotId: params.lotId,
      ownerUserId: params.ownerUserId,
      tokenDigest,
      publicFields: params.publicFields,
      expiresAtUtc,
      revokedAtUtc: null,
      createdAtUtc: new Date().toISOString()
    };

    this.passportsByDigest.set(tokenDigest, record);
    this.recordAudit(params.ownerUserId, "passport", record.passportId, "CREATE_PASSPORT");
    return { rawToken, record };
  }

  public getPublicPassport(rawToken: string): {
    status: "active" | "expired" | "revoked" | "invalid";
    publicFields: PublicPassportFields | null;
    expiresAtUtc: string | null;
  } {
    const digest = sha256Hex(rawToken);
    const record = this.passportsByDigest.get(digest);
    if (!record) {
      return { status: "invalid", publicFields: null, expiresAtUtc: null };
    }
    if (record.revokedAtUtc) {
      return { status: "revoked", publicFields: null, expiresAtUtc: null };
    }
    if (Date.parse(record.expiresAtUtc) <= Date.now()) {
      return { status: "expired", publicFields: null, expiresAtUtc: null };
    }
    return {
      status: "active",
      publicFields: record.publicFields,
      expiresAtUtc: record.expiresAtUtc
    };
  }

  public revokePassport(rawToken: string, actorUserId: string): boolean {
    const digest = sha256Hex(rawToken);
    const record = this.passportsByDigest.get(digest);
    if (!record || record.ownerUserId !== actorUserId) return false;
    record.revokedAtUtc = new Date().toISOString();
    this.recordAudit(actorUserId, "passport", record.passportId, "REVOKE_PASSPORT");
    return true;
  }

  private recordAudit(
    actorUserId: string,
    entityType: string,
    entityId: string,
    action: string
  ): void {
    this.auditEvents.push({
      auditId: `aud-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId,
      entityType,
      entityId,
      action,
      createdAtUtc: new Date().toISOString()
    });
  }

  public getAuditEvents(): AuditLogEntry[] {
    return [...this.auditEvents];
  }
}

const globalForStore = globalThis as unknown as { __mirchiStore?: MirchiStore };
export const mirchiStore = globalForStore.__mirchiStore ?? new MirchiStore();
if (!globalForStore.__mirchiStore) {
  globalForStore.__mirchiStore = mirchiStore;
}
