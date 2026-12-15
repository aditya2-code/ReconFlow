import mongoose, { Document, Schema, Types } from "mongoose";

export interface IReconciliationJob extends Document {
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
  createdBy: Types.ObjectId;
  createdAt: Date;
}

const jobSchema = new Schema<IReconciliationJob>(
  {
    name: { type: String, required: true, trim: true },
    status: { type: String, enum: ["PROCESSING", "COMPLETED", "FAILED"], default: "PROCESSING" },
    stats: {
      totalInternalOrders: { type: Number, default: 0 },
      totalGatewayRows: { type: Number, default: 0 },
      matchedCount: { type: Number, default: 0 },
      discrepancyCount: { type: Number, default: 0 },
      totalLeakagePaise: { type: Number, default: 0 },
      processingTimeMs: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true }
);

const internalOrderSchema = new Schema({
  jobId: { type: Schema.Types.ObjectId, ref: "ReconciliationJob", required: true },
  orderId: { type: String, required: true },
  gatewayTxnId: { type: String, required: true },
  grossAmountPaise: { type: Number, required: true },
  expectedFeePaise: { type: Number, required: true },
  status: { type: String, enum: ["PAID", "REFUNDED"], default: "PAID" },
});
internalOrderSchema.index({ jobId: 1, orderId: 1 });

const gatewaySettlementSchema = new Schema({
  jobId: { type: Schema.Types.ObjectId, ref: "ReconciliationJob", required: true },
  orderId: { type: String, required: true },
  gatewayTxnId: { type: String, required: true },
  grossAmountPaise: { type: Number, required: true },
  feeChargedPaise: { type: Number, required: true },
  netSettledPaise: { type: Number, required: true },
  settledAt: { type: Date, required: true },
});
gatewaySettlementSchema.index({ jobId: 1, orderId: 1 });

export type DiscrepancyType =
  | "MISSING_IN_GATEWAY"
  | "MISSING_IN_INTERNAL"
  | "FEE_MISMATCH"
  | "AMOUNT_MISMATCH"
  | "DUPLICATE_SETTLEMENT";

const discrepancySchema = new Schema(
  {
    jobId: { type: Schema.Types.ObjectId, ref: "ReconciliationJob", required: true, index: true },
    orderId: { type: String, required: true },
    type: {
      type: String,
      enum: [
        "MISSING_IN_GATEWAY",
        "MISSING_IN_INTERNAL",
        "FEE_MISMATCH",
        "AMOUNT_MISMATCH",
        "DUPLICATE_SETTLEMENT",
      ],
      required: true,
    },
    expectedPaise: { type: Number, required: true },
    actualPaise: { type: Number, required: true },
    differencePaise: { type: Number, required: true },
    resolutionStatus: {
      type: String,
      enum: ["OPEN", "INVESTIGATING", "RESOLVED", "IGNORED"],
      default: "OPEN",
    },
    resolutionNote: { type: String, default: "" },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);
discrepancySchema.index({ jobId: 1, type: 1, resolutionStatus: 1 });

export const ReconciliationJob = mongoose.model<IReconciliationJob>("ReconciliationJob", jobSchema);
export const InternalOrder = mongoose.model("InternalOrder", internalOrderSchema);
export const GatewaySettlement = mongoose.model("GatewaySettlement", gatewaySettlementSchema);
export const Discrepancy = mongoose.model("Discrepancy", discrepancySchema);