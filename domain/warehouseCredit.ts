import { CashObligation, CreditTerms, Paise } from "./types";

export interface CreditCashTimelineEvent {
  date: string; // YYYY-MM-DD
  kind:
    | "opening_cash"
    | "settled_sale"
    | "prepaid_storage"
    | "credit_disbursement"
    | "obligation_due"
    | "credit_repayment";
  description: string;
  deltaPaise: Paise;
  runningBalancePaise: Paise;
}

export interface CreditTimingEvaluation {
  creditEnabled: boolean;
  creditCountedAsConfirmedCash: boolean;
  conditionalLabels: string[];
  events: CreditCashTimelineEvent[];
  worstShortfallPaise: Paise;
  worstShortfallDate: string | null;
  endingBalanceBeforeFinalSalePaise: Paise;
  principalLiabilityPaise: Paise;
  estimatedInterestPaise: Paise;
}

function diffDays(startIso: string, endIso: string): number {
  const s = Date.parse(`${startIso}T00:00:00Z`);
  const e = Date.parse(`${endIso}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return 0;
  return Math.max(0, Math.round((e - s) / 86_400_000));
}

/**
 * Page 9: A pledge is a dated cash flow.
 * Evaluates cash balances strictly in chronological order so a late advance
 * never hides an earlier shortfall (e.g. 10 March ₹90,000 due vs 12 March ₹40,000 advance).
 */
export function evaluateDatedCreditTimeline(params: {
  openingCashPaise: Paise;
  settledSales: Array<{ date: string; netProceedsPaise: Paise; label: string }>;
  prepaidChargesPaise?: { date: string; amountPaise: Paise; label: string } | null;
  obligations: CashObligation[];
  credit: CreditTerms | null;
}): CreditTimingEvaluation {
  const conditionalLabels: string[] = [];
  const rawEvents: Array<Omit<CreditCashTimelineEvent, "runningBalancePaise"> & { order: number }> = [];

  if (params.openingCashPaise !== 0) {
    rawEvents.push({
      date: "0000-01-01",
      order: 0,
      kind: "opening_cash",
      description: "Opening available cash",
      deltaPaise: params.openingCashPaise
    });
  }

  for (const sale of params.settledSales) {
    rawEvents.push({
      date: sale.date,
      order: 1,
      kind: "settled_sale",
      description: sale.label,
      deltaPaise: sale.netProceedsPaise
    });
  }

  if (params.prepaidChargesPaise && params.prepaidChargesPaise.amountPaise > 0) {
    rawEvents.push({
      date: params.prepaidChargesPaise.date,
      order: 2,
      kind: "prepaid_storage",
      description: params.prepaidChargesPaise.label,
      deltaPaise: -params.prepaidChargesPaise.amountPaise
    });
  }

  let creditCountedAsConfirmedCash = false;
  let principalLiabilityPaise = 0;
  let estimatedInterestPaise = 0;

  const credit = params.credit;
  if (credit && credit.enabled) {
    if (!credit.isEligibleWarehouseReceipt) {
      conditionalLabels.push(
        "Requires branch verification that this specific cold-store receipt is an eligible eNWR."
      );
    }
    if (credit.lenderReleaseRequired) {
      conditionalLabels.push("Subsequent sale settlement depends on lender release process.");
    }
    if (credit.freshValuationRequired) {
      conditionalLabels.push("Advance amount depends on fresh lender valuation.");
    }

    if (credit.status === "in_progress") {
      conditionalLabels.push(
        "Application in progress contributes zero confirmed cash."
      );
    } else if (
      (credit.status === "approved" || credit.status === "disbursed") &&
      credit.disbursementDate
    ) {
      creditCountedAsConfirmedCash = true;
      principalLiabilityPaise = credit.approvedNetAdvancePaise;
      rawEvents.push({
        date: credit.disbursementDate,
        order: 3,
        kind: "credit_disbursement",
        description: `${credit.lenderName} approved net advance`,
        deltaPaise: credit.approvedNetAdvancePaise
      });

      if (credit.repaymentDate) {
        const days = diffDays(credit.disbursementDate, credit.repaymentDate);
        estimatedInterestPaise = Math.round(
          credit.approvedNetAdvancePaise *
            (credit.annualInterestBps / 10_000) *
            (days / 365)
        );
        rawEvents.push({
          date: credit.repaymentDate,
          order: 5,
          kind: "credit_repayment",
          description: `Repay ${credit.lenderName} principal + interest`,
          deltaPaise: -(principalLiabilityPaise + estimatedInterestPaise)
        });
      }
    }
  }

  for (const ob of params.obligations) {
    rawEvents.push({
      date: ob.dueDate,
      order: 4,
      kind: "obligation_due",
      description: ob.label,
      deltaPaise: -ob.amountDuePaise
    });
  }

  rawEvents.sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    return cmp !== 0 ? cmp : a.order - b.order;
  });

  let runningBalance = 0;
  let worstShortfallPaise = 0;
  let worstShortfallDate: string | null = null;
  const events: CreditCashTimelineEvent[] = [];

  for (const ev of rawEvents) {
    runningBalance += ev.deltaPaise;
    events.push({
      date: ev.date === "0000-01-01" ? "Start" : ev.date,
      kind: ev.kind,
      description: ev.description,
      deltaPaise: ev.deltaPaise,
      runningBalancePaise: runningBalance
    });
    if (ev.kind === "obligation_due" && runningBalance < 0) {
      const shortfall = -runningBalance;
      if (shortfall > worstShortfallPaise) {
        worstShortfallPaise = shortfall;
        worstShortfallDate = ev.date;
      }
    }
  }

  return {
    creditEnabled: Boolean(credit?.enabled),
    creditCountedAsConfirmedCash,
    conditionalLabels,
    events,
    worstShortfallPaise,
    worstShortfallDate,
    endingBalanceBeforeFinalSalePaise: runningBalance,
    principalLiabilityPaise,
    estimatedInterestPaise
  };
}
