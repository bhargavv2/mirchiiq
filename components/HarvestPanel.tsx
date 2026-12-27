"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Package, Plus } from "lucide-react";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FieldInput,
  PageHeader,
  QuantitySelector,
  StatusBadge
} from "./ui";

type LifecycleStage = "Harvested" | "Drying" | "Ready for Sale" | "Stored" | "Sold";

interface HarvestLotItem {
  lotId: string;
  variety: string;
  bags: number;
  netKgPerBag: number;
  harvestDate: string;
  stage: LifecycleStage;
  soldBags: number;
  pledgedBags: number;
  availableBags: number;
  isDemo: boolean;
}

const INITIAL_DEMO_LOTS: HarvestLotItem[] = [
  {
    lotId: "DEMO-LOT-001",
    variety: "Teja",
    bags: 60,
    netKgPerBag: 40,
    harvestDate: "2026-12-20",
    stage: "Ready for Sale",
    soldBags: 0,
    pledgedBags: 0,
    availableBags: 60,
    isDemo: true
  },
  {
    lotId: "DEMO-LOT-002",
    variety: "334",
    bags: 80,
    netKgPerBag: 45,
    harvestDate: "2026-12-24",
    stage: "Drying",
    soldBags: 0,
    pledgedBags: 0,
    availableBags: 80,
    isDemo: true
  }
];

const LIFECYCLE_STEPS: LifecycleStage[] = [
  "Harvested",
  "Drying",
  "Ready for Sale",
  "Stored",
  "Sold"
];

export function HarvestPanel() {
  const { lang } = useApp();
  const [lots, setLots] = useState<HarvestLotItem[]>(INITIAL_DEMO_LOTS);
  const [varietyFilter, setVarietyFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [showAddForm, setShowAddForm] = useState(false);

  const [newVariety, setNewVariety] = useState("Teja");
  const [newBags, setNewBags] = useState(40);
  const [newNetKg, setNewNetKg] = useState(40);
  const [newHarvestDate, setNewHarvestDate] = useState("2026-12-28");

  const [pendingAction, setPendingAction] = useState<{
    lotId: string;
    targetStage: LifecycleStage;
  } | null>(null);

  const filteredLots = useMemo(() => {
    return lots.filter((l) => {
      if (varietyFilter !== "all" && l.variety !== varietyFilter) return false;
      if (stageFilter !== "all" && l.stage !== stageFilter) return false;
      return true;
    });
  }, [lots, varietyFilter, stageFilter]);

  function handleAddLot(e: React.FormEvent) {
    e.preventDefault();
    const id = `LOT-${String(lots.length + 1).padStart(3, "0")}`;
    setLots((prev) => [
      {
        lotId: id,
        variety: newVariety,
        bags: newBags,
        netKgPerBag: newNetKg,
        harvestDate: newHarvestDate,
        stage: "Harvested",
        soldBags: 0,
        pledgedBags: 0,
        availableBags: newBags,
        isDemo: false
      },
      ...prev
    ]);
    setShowAddForm(false);
  }

  function applyStageTransition() {
    if (!pendingAction) return;
    setLots((prev) =>
      prev.map((l) => {
        if (l.lotId !== pendingAction.lotId) return l;
        if (pendingAction.targetStage === "Sold") {
          return {
            ...l,
            stage: "Sold",
            soldBags: l.soldBags + l.availableBags,
            availableBags: 0
          };
        }
        return { ...l, stage: pendingAction.targetStage };
      })
    );
    setPendingAction(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "నా పంట నిల్వ" : "My Harvest"}
        subtitle={
          lang === "te"
            ? "పంట కోత నుండి ఎండబెట్టడం, నిల్వ మరియు అమ్మకం వరకు బస్తాల లెక్క"
            : "Track every bag across Harvested, Drying, Ready for Sale, Stored, and Sold."
        }
        action={
          <Button onClick={() => setShowAddForm((v) => !v)}>
            <Plus className="h-4 w-4" />
            <span>{lang === "te" ? "కొత్త లాట్ జోడించు" : "Add Harvest Lot"}</span>
          </Button>
        }
      />

      <AlertBanner tone="info" title={lang === "te" ? "జీవితచక్ర నియమం" : "Inventory Conservation Rule"}>
        Free + Stored + Pledged + Sold bags always equals starting bags. Changes require explicit confirmation.
      </AlertBanner>

      {/* Lifecycle Timeline Strip */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--muted)]">
          {LIFECYCLE_STEPS.map((st, idx) => (
            <div key={st} className="flex items-center gap-2">
              <span className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[var(--ink)]">
                {st}
              </span>
              {idx < LIFECYCLE_STEPS.length - 1 && <span aria-hidden="true">→</span>}
            </div>
          ))}
        </div>
      </Card>

      {showAddForm && (
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[var(--ink)]">Add New Harvest Lot</h2>
          <form onSubmit={handleAddLot} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <label className="block text-sm">
              <span className="font-medium text-[var(--ink)]">Variety</span>
              <select
                value={newVariety}
                onChange={(e) => setNewVariety(e.target.value)}
                className="focus-ring mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm"
              >
                <option value="Teja">Teja</option>
                <option value="334">334</option>
                <option value="341">341</option>
                <option value="Byadgi">Byadgi</option>
              </select>
            </label>
            <QuantitySelector
              label="Bags"
              value={newBags}
              onChange={setNewBags}
            />
            <FieldInput
              label="Net kg / bag"
              type="number"
              min={10}
              max={100}
              value={newNetKg}
              onChange={(e) => setNewNetKg(Number(e.target.value))}
            />
            <FieldInput
              label="Harvest Date"
              type="date"
              value={newHarvestDate}
              onChange={(e) => setNewHarvestDate(e.target.value)}
            />
            <div className="flex justify-end gap-2 sm:col-span-4">
              <Button variant="outline" type="button" onClick={() => setShowAddForm(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Lot</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filter by variety"
          value={varietyFilter}
          onChange={(e) => setVarietyFilter(e.target.value)}
          className="focus-ring min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink)]"
        >
          <option value="all">All Varieties</option>
          <option value="Teja">Teja</option>
          <option value="334">334</option>
          <option value="341">341</option>
          <option value="Byadgi">Byadgi</option>
        </select>

        <select
          aria-label="Filter by lifecycle stage"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="focus-ring min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink)]"
        >
          <option value="all">All Stages</option>
          {LIFECYCLE_STEPS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {filteredLots.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No harvest lots match your filter"
          description="Clear filters or add a new harvest lot to start tracking weight, drying, and sales."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setVarietyFilter("all");
                setStageFilter("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredLots.map((lot) => (
            <Card key={lot.lotId} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-[var(--ink)]">
                      {lot.lotId} · {lot.variety}
                    </h3>
                    <StatusBadge
                      tone={lot.stage === "Sold" ? "neutral" : "success"}
                      label={lot.stage}
                    />
                    {lot.isDemo && <StatusBadge tone="warning" label="Demo Fixture" />}
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Harvested {lot.harvestDate} · {lot.bags} bags ·{" "}
                    {(lot.bags * lot.netKgPerBag).toLocaleString("en-IN")} kg net
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {lot.availableBags > 0 && lot.stage !== "Stored" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPendingAction({ lotId: lot.lotId, targetStage: "Stored" })
                      }
                    >
                      Move to Storage
                    </Button>
                  )}
                  {lot.availableBags > 0 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setPendingAction({ lotId: lot.lotId, targetStage: "Sold" })
                      }
                    >
                      Mark Sold
                    </Button>
                  )}
                  <Link
                    href="/sell-or-store"
                    className="focus-ring inline-flex min-h-[38px] items-center rounded-lg bg-[var(--forest)] px-3 text-xs font-medium text-white hover:bg-[var(--forest-hover)]"
                  >
                    Sell or Store →
                  </Link>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-3 text-xs">
                <div>
                  <span className="text-[var(--muted)]">Available: </span>
                  <strong className="text-[var(--ink)]">{lot.availableBags} bags</strong>
                </div>
                <div>
                  <span className="text-[var(--muted)]">Pledged: </span>
                  <strong className="text-[var(--ink)]">{lot.pledgedBags} bags</strong>
                </div>
                <div>
                  <span className="text-[var(--muted)]">Sold: </span>
                  <strong className="text-[var(--ink)]">{lot.soldBags} bags</strong>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title="Confirm Inventory Transition"
        description={
          pendingAction
            ? `Update ${pendingAction.lotId} to "${pendingAction.targetStage}"? In production, inventory events lock the row revision and write an append-only ledger entry.`
            : ""
        }
        confirmLabel="Confirm Update"
        cancelLabel="Cancel"
        onConfirm={applyStageTransition}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
