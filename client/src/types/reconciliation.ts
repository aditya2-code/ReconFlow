export type DiscrepancyType =
  | "MISSING_IN_GATEWAY"
  | "MISSING_IN_INTERNAL"
  | "FEE_MISMATCH"
  | "AMOUNT_MISMATCH"
  | "DUPLICATE_SETTLEMENT";

export type ResolutionStatus = "OPEN" | "INVESTIGATING" | "RESOLVED" | "IGNORED";

export interface ReconciliationJob {
  _id: string;
  name: string;
  status: "PROCESSING" | "COMPLETED" | "FAILED";
  stats: {
    totalInternalOrders: number;
    totalGatewayRows: number;
    matchedCount: number;
    discrepancyCount: number;
    totalLeakagePaise: number;
    processingTimeMs: number;
  };
  createdAt: string;
}

export interface BreakdownItem {
  _id: DiscrepancyType;
  count: number;
  totalImpactPaise: number;
}

export interface Discrepancy {
  _id: string;
  jobId: string;
  orderId: string;
  type: DiscrepancyType;
  expectedPaise: number;
  actualPaise: number;
  differencePaise: number;
  resolutionStatus: ResolutionStatus;
  resolutionNote: string;
  resolvedAt?: string;
}

export const TYPE_LABELS: Record<DiscrepancyType, string> = {
  MISSING_IN_GATEWAY: "Missing Payout",
  MISSING_IN_INTERNAL: "Orphan Settlement",
  FEE_MISMATCH: "MDR Fee Overcharge",
  AMOUNT_MISMATCH: "Amount Mismatch",
  DUPLICATE_SETTLEMENT: "Duplicate Payout",
};

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(rupees);
}