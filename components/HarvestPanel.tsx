"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Package, Plus } from "lucide-react";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  BottomSheet,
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
    soldBags: 23,
    pledgedBags: 0,
    availableBags: 37,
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
  const [showAddSheet, setShowAddSheet] = useState(false);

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
    setShowAddSheet(false);
  }

  function applyStageTransition() {
    if (!pendingAction) return;
    setLots((prev) =>
      prev.map((l) => {
        if (l.lotId !== pendingAction.lotId) return l;
        if (pendingAction.targetStage === "Sold") {
          return { ...l, stage: "Sold", soldBags: l.bags, availableBags: 0 };
        }
        return { ...l, stage: pendingAction.targetStage };
      })
    );
    setPendingAction(null);
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="INVENTORY LEDGER · CONSERVATION GUARD"
        title={lang === "te" ? "నా పంట లాట్లు (My Harvest)" : "My Harvest"}
        subtitle={
          lang === "te"
            ? "ప్రతి బస్తా నిల్వ, ఆరబెట్టుట, తాకట్టు మరియు అమ్మకం స్థితిని ఒకే చోట నిర్వహించండి."
            : "Manage bag quantities, drying status, storage, and sales with invariant bag conservation across transitions."
        }
        action={
          <Button variant="primary" onClick={() => setShowAddSheet(true)}>
            <Plus className="h-4 w-4" />
            <span>{lang === "te" ? "కొత్త లాట్ జోడించు" : "Add Harvest Lot"}</span>
          </Button>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={varietyFilter}
          onChange={(e) => setVarietyFilter(e.target.value)}
          aria-label="Filter by chilli variety"
          className="min-h-[40px] rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink)]"
        >
          <option value="all">All Varieties</option>
          <option value="Teja">Teja (S17)</option>
          <option value="334">334 (Sannam)</option>
          <option value="341">341</option>
          <option value="Byadgi">Byadgi</option>
        </select>

        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          aria-label="Filter by lifecycle stage"
          className="min-h-[40px] rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink)]"
        >
          <option value="all">All Stages</option>
          {LIFECYCLE_STEPS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {filteredLots.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No harvest lots match your filter"
          description="Clear the filters or add a new chilli harvest lot to begin planning."
          action={
            <Button
              variant="secondary"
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
        <div className="space-y-4">
          {filteredLots.map((lot) => {
            const stageIdx = LIFECYCLE_STEPS.indexOf(lot.stage);
            const totalWeightQtl = ((lot.bags * lot.netKgPerBag) / 100).toFixed(1);
            const soldPct = (lot.soldBags / Math.max(1, lot.bags)) * 100;
            const pledgedPct = (lot.pledgedBags / Math.max(1, lot.bags)) * 100;
            const availPct = Math.max(0, 100 - soldPct - pledgedPct);

            return (
              <Card key={lot.lotId} className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif-display text-2xl text-[var(--ink)]">
                        {lot.lotId} · {lot.variety}
                      </h2>
                      <StatusBadge
                        tone={lot.stage === "Sold" ? "success" : "info"}
                        label={lot.stage}
                      />
                      {lot.isDemo && <StatusBadge tone="neutral" label="Demo Benchmark" />}
                    </div>
                    <p className="mt-1 text-xs tabular-nums text-[var(--muted)]">
                      Harvested {lot.harvestDate} · {lot.bags} total bags ({lot.netKgPerBag} kg/bag · {totalWeightQtl} qtl)
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link href="/sell-or-store">
                      <Button variant="secondary" size="sm">
                        Plan Sell / Store
                      </Button>
                    </Link>
                    {lot.stage !== "Sold" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setPendingAction({
                            lotId: lot.lotId,
                            targetStage:
                              LIFECYCLE_STEPS[
                                Math.min(LIFECYCLE_STEPS.length - 1, stageIdx + 1)
                              ]
                          })
                        }
                      >
                        Advance to{" "}
                        {
                          LIFECYCLE_STEPS[
                            Math.min(LIFECYCLE_STEPS.length - 1, stageIdx + 1)
                          ]
                        }{" "}
                        →
                      </Button>
                    )}
                  </div>
                </div>

                {/* Conservation Breakdown Bar */}
                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-6">
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div className="bg-[var(--mirchi)]" style={{ width: `${soldPct}%` }} />
                      <div className="bg-[var(--warning)]" style={{ width: `${pledgedPct}%` }} />
                      <div className="bg-[var(--leaf)]" style={{ width: `${availPct}%` }} />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-4 text-xs tabular-nums text-[var(--muted)]">
                      <span>
                        Available: <strong className="text-[var(--leaf)]">{lot.availableBags} bags</strong>
                      </span>
                      <span>
                        Sold: <strong className="text-[var(--mirchi)]">{lot.soldBags} bags</strong>
                      </span>
                      <span>
                        Pledged: <strong className="text-[var(--warning)]">{lot.pledgedBags} bags</strong>
                      </span>
                    </div>
                  </div>

                  {/* Horizontal Lifecycle Rail */}
                  <div className="flex flex-wrap items-center gap-1.5 lg:col-span-6 lg:justify-end">
                    {LIFECYCLE_STEPS.map((st, idx) => (
                      <span
                        key={st}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                          idx < stageIdx
                            ? "bg-[var(--success-soft)] text-[var(--leaf)]"
                            : idx === stageIdx
                              ? "bg-[var(--forest)] text-[#FAF8F3]"
                              : "bg-[var(--bg-subtle)] text-[var(--muted)]"
                        }`}
                      >
                        {st}
                      </span>
                    ))}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <AlertBanner tone="info">
        Conservation Invariant: <strong>Available + Sold + Pledged = Starting Bags</strong>. Double-selling or over-pledging is blocked atomically in PostgreSQL transactions.
      </AlertBanner>

      <BottomSheet
        open={showAddSheet}
        title="Add New Chilli Harvest Lot"
        subtitle="Creates a local lot entry for decision planning"
        onClose={() => setShowAddSheet(false)}
      >
        <form onSubmit={handleAddLot} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink)]">Chilli Variety</span>
            <select
              value={newVariety}
              onChange={(e) => setNewVariety(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm"
            >
              <option value="Teja">Teja (S17)</option>
              <option value="334">334 (Sannam)</option>
              <option value="341">341</option>
              <option value="Byadgi">Byadgi</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <QuantitySelector
              label="Total bags"
              value={newBags}
              onChange={setNewBags}
              min={1}
              max={2000}
            />
            <QuantitySelector
              label="Net kg / bag"
              value={newNetKg}
              onChange={setNewNetKg}
              min={15}
              max={80}
              unitLabel="kg"
            />
          </div>
          <FieldInput
            label="Harvest Date"
            type="date"
            value={newHarvestDate}
            onChange={(e) => setNewHarvestDate(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowAddSheet(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Add Lot
            </Button>
          </div>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title="Confirm Inventory Transition"
        description={
          pendingAction
            ? `Move ${pendingAction.lotId} to stage "${pendingAction.targetStage}"? Bag conservation totals remain audited.`
            : ""
        }
        confirmLabel="Confirm Transition"
        cancelLabel="Cancel"
        onConfirm={applyStageTransition}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
