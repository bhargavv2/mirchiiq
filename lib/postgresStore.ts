import crypto from "crypto";
import { Pool, PoolClient } from "pg";
import {
  applyStockEvent,
  IdempotencyRecord,
  InventoryError,
  LotInventoryState,
  PublicPassportFields,
  StockEventRequest
} from "@/domain";
import { sha256Hex } from "./authAndSecurity";

let pool: Pool | null = null;

function getPgPool(): Pool {
  if (!pool) {
    const connStr = process.env.DATABASE_URL;
    if (!connStr) {
      throw new Error("DATABASE_URL is not configured.");
    }
    pool = new Pool({
      connectionString: connStr,
      max: 10,
      ssl:
        connStr.includes("localhost") || connStr.includes("127.0.0.1")
          ? false
          : { rejectUnauthorized: true }
    });
  }
  return pool;
}

/**
 * Executes a callback inside a PostgreSQL transaction with RLS actor context set
 * via `set_config('request.jwt.claim.sub', actorId, true)`.
 */
export async function withPgRlsTransaction<T>(
  actorId: string | null,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPgPool().connect();
  try {
    await client.query("BEGIN");
    if (actorId) {
      await client.query(
        "SELECT set_config('request.jwt.claim.sub', $1, true)",
        [actorId]
      );
    }
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function commitStockEventPg(
  event: StockEventRequest
): Promise<{ state: LotInventoryState; replayed: boolean }> {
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

  return withPgRlsTransaction(event.actorId, async (client) => {
    const existingIdem = await client.query<{
      payload_hash: string;
      resulting_revision: number;
    }>(
      `SELECT payload_hash, resulting_revision
       FROM stock_events
       WHERE actor_user_id = $1 AND idempotency_key = $2`,
      [event.actorId, event.idempotencyKey]
    );

    const lotRes = await client.query<{
      id: string;
      revision: number;
      starting_bags: number;
      confirmed_added_bags: number;
      free_bags: number;
      stored_unpledged_bags: number;
      pledged_bags: number;
      sold_bags: number;
      documented_removed_bags: number;
      net_grams: string;
    }>(
      `SELECT id, revision, starting_bags, confirmed_added_bags, free_bags,
              stored_unpledged_bags, pledged_bags, sold_bags, documented_removed_bags, net_grams
       FROM lots
       WHERE id = $1
       FOR UPDATE`,
      [event.lotId]
    );

    if (lotRes.rowCount === 0) {
      throw new InventoryError("INSUFFICIENT_BALANCE", "Lot not found or access denied.");
    }

    const r = lotRes.rows[0];
    const currentState: LotInventoryState = {
      lotId: r.id,
      revision: r.revision,
      startingBags: r.starting_bags,
      confirmedAddedBags: r.confirmed_added_bags,
      freeBags: r.free_bags,
      storedUnpledgedBags: r.stored_unpledged_bags,
      pledgedBags: r.pledged_bags,
      soldBags: r.sold_bags,
      documentedRemovedBags: r.documented_removed_bags,
      netGrams: Number(r.net_grams)
    };

    const existingRecord: IdempotencyRecord | null =
      existingIdem.rowCount && existingIdem.rowCount > 0
        ? {
            actorId: event.actorId,
            idempotencyKey: event.idempotencyKey,
            payloadHash: existingIdem.rows[0].payload_hash,
            response: { replayed: true, state: currentState }
          }
        : null;

    const { nextState, replayed } = applyStockEvent({
      state: currentState,
      event,
      payloadHash,
      existingIdempotency: existingRecord
    });

    if (!replayed) {
      await client.query(
        `UPDATE lots
         SET revision = $2,
             confirmed_added_bags = $3,
             free_bags = $4,
             stored_unpledged_bags = $5,
             pledged_bags = $6,
             sold_bags = $7,
             documented_removed_bags = $8,
             net_grams = $9
         WHERE id = $1 AND revision = $10`,
        [
          nextState.lotId,
          nextState.revision,
          nextState.confirmedAddedBags,
          nextState.freeBags,
          nextState.storedUnpledgedBags,
          nextState.pledgedBags,
          nextState.soldBags,
          nextState.documentedRemovedBags,
          nextState.netGrams,
          event.expectedRevision
        ]
      );

      await client.query(
        `INSERT INTO stock_events (
           lot_id, actor_user_id, idempotency_key, payload_hash,
           expected_revision, resulting_revision, event_type, bag_delta, net_grams_delta, note
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          event.lotId,
          event.actorId,
          event.idempotencyKey,
          payloadHash,
          event.expectedRevision,
          nextState.revision,
          event.eventType,
          event.bagDelta,
          event.netGramsDelta,
          event.note ?? null
        ]
      );
    }

    return { state: nextState, replayed };
  });
}

export async function createPassportPg(params: {
  lotId: string;
  ownerUserId: string;
  publicFields: PublicPassportFields;
  expiresInHours?: number;
}): Promise<{ rawToken: string; passportId: string; expiresAtUtc: string }> {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenDigest = sha256Hex(rawToken);
  const expiresAtUtc = new Date(
    Date.now() + (params.expiresInHours ?? 168) * 3600 * 1000
  ).toISOString();

  const row = await withPgRlsTransaction(params.ownerUserId, async (client) => {
    const res = await client.query<{ id: string }>(
      `INSERT INTO passports (lot_id, owner_user_id, token_digest, public_field_snapshot, expires_at)
       VALUES ($1, $2, $3, $4::jsonb, $5::timestamptz)
       RETURNING id`,
      [
        params.lotId,
        params.ownerUserId,
        tokenDigest,
        JSON.stringify(params.publicFields),
        expiresAtUtc
      ]
    );
    return res.rows[0];
  });

  return { rawToken, passportId: row.id, expiresAtUtc };
}

export async function getPublicPassportPg(rawToken: string): Promise<{
  status: "active" | "expired" | "revoked" | "invalid";
  publicFields: PublicPassportFields | null;
  expiresAtUtc: string | null;
}> {
  const digest = sha256Hex(rawToken);
  const res = await getPgPool().query<{
    public_field_snapshot: PublicPassportFields;
    expires_at: string;
    revoked_at: string | null;
  }>(
    `SELECT public_field_snapshot, expires_at, revoked_at
     FROM passports
     WHERE token_digest = $1`,
    [digest]
  );

  if (res.rowCount === 0) {
    return { status: "invalid", publicFields: null, expiresAtUtc: null };
  }
  const row = res.rows[0];
  if (row.revoked_at) {
    return { status: "revoked", publicFields: null, expiresAtUtc: null };
  }
  if (Date.parse(row.expires_at) <= Date.now()) {
    return { status: "expired", publicFields: null, expiresAtUtc: null };
  }
  return {
    status: "active",
    publicFields: row.public_field_snapshot,
    expiresAtUtc: new Date(row.expires_at).toISOString()
  };
}

export async function revokePassportPg(
  rawToken: string,
  actorUserId: string
): Promise<boolean> {
  const digest = sha256Hex(rawToken);
  return withPgRlsTransaction(actorUserId, async (client) => {
    const res = await client.query(
      `UPDATE passports
       SET revoked_at = now()
       WHERE token_digest = $1 AND owner_user_id = $2 AND revoked_at IS NULL`,
      [digest, actorUserId]
    );
    return (res.rowCount ?? 0) > 0;
  });
}
