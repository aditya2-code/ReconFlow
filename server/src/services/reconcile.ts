import fs from "fs";
import { parse } from "fast-csv";
import { Types } from "mongoose";
import {
  ReconciliationJob,
  InternalOrder,
  GatewaySettlement,
  Discrepancy,
  type DiscrepancyType,
} from "../models/Reconciliation.js";

const BATCH_SIZE = 2500;
const toPaise = (val: string): number => Math.round(parseFloat(val || "0") * 100);

function streamCsvInBatches<T>(
  filePath: string,
  mapRow: (row: Record<string, string>) => T,
  flushBatch: (batch: T[]) => Promise<void>
): Promise<number> {
  return new Promise((resolve, reject) => {
    let buffer: T[] = [];
    let total = 0;

    const stream = fs
      .createReadStream(filePath)
      .pipe(parse({ headers: true, trim: true }))
      .on("data", async (row: Record<string, string>) => {
        buffer.push(mapRow(row));
        total++;

        if (buffer.length >= BATCH_SIZE) {
          stream.pause();
          const chunk = buffer;
          buffer = [];
          try {
            await flushBatch(chunk);
            stream.resume();
          } catch (err) {
            reject(err);
          }
        }
      })
      .on("end", async () => {
        try {
          if (buffer.length > 0) await flushBatch(buffer);
          resolve(total);
        } catch (err) {
          reject(err);
        }
      })
      .on("error", reject);
  });
}

export async function runReconciliation(
  jobId: Types.ObjectId,
  internalPath: string,
  gatewayPath: string,
  deleteAfter = true
) {
  const startTime = Date.now();

  try {
    // 1. Stream & batch-insert Internal Orders
    const totalInternalOrders = await streamCsvInBatches(
      internalPath,
      (row) => {
        const grossAmountPaise = toPaise(row.gross_amount_inr);
        return {
          insertOne: {
            document: {
              jobId,
              orderId: row.order_id,
              gatewayTxnId: row.gateway_txn_id,
              grossAmountPaise,
              expectedFeePaise: Math.round(grossAmountPaise * 0.0236),
              status: row.status === "REFUNDED" ? "REFUNDED" : "PAID",
            },
          },
        };
      },
      async (ops) => {
        await InternalOrder.bulkWrite(ops, { ordered: false });
      }
    );

    // 2. Stream & batch-insert Gateway Settlements
    const totalGatewayRows = await streamCsvInBatches(
      gatewayPath,
      (row) => ({
        insertOne: {
          document: {
            jobId,
            orderId: row.order_id,
            gatewayTxnId: row.gateway_txn_id,
            grossAmountPaise: toPaise(row.gross_amount_inr),
            feeChargedPaise: toPaise(row.fee_charged_inr),
            netSettledPaise: toPaise(row.net_settled_inr),
            settledAt: new Date(row.settled_at || Date.now()),
          },
        },
      }),
      async (ops) => {
        await GatewaySettlement.bulkWrite(ops, { ordered: false });
      }
    );

    // 3. Matching Pass
    const [internals, gateways] = await Promise.all([
      InternalOrder.find({ jobId }).lean(),
      GatewaySettlement.find({ jobId }).lean(),
    ]);

    const gatewayMap = new Map<string, typeof gateways>();
    for (const gw of gateways) {
      const list = gatewayMap.get(gw.orderId) || [];
      list.push(gw);
      gatewayMap.set(gw.orderId, list);
    }

    const internalIds = new Set<string>();
    const discrepancies: Array<{
      jobId: Types.ObjectId;
      orderId: string;
      type: DiscrepancyType;
      expectedPaise: number;
      actualPaise: number;
      differencePaise: number;
    }> = [];

    let matchedCount = 0;
    let totalLeakagePaise = 0;

    for (const order of internals) {
      internalIds.add(order.orderId);
      const matches = gatewayMap.get(order.orderId);

      if (!matches || matches.length === 0) {
        discrepancies.push({
          jobId,
          orderId: order.orderId,
          type: "MISSING_IN_GATEWAY",
          expectedPaise: order.grossAmountPaise,
          actualPaise: 0,
          differencePaise: -order.grossAmountPaise,
        });
        totalLeakagePaise += order.grossAmountPaise;
        continue;
      }

      if (matches.length > 1) {
        const extraAmount = matches.slice(1).reduce((sum, m) => sum + m.netSettledPaise, 0);
        discrepancies.push({
          jobId,
          orderId: order.orderId,
          type: "DUPLICATE_SETTLEMENT",
          expectedPaise: order.grossAmountPaise - order.expectedFeePaise,
          actualPaise: matches.reduce((sum, m) => sum + m.netSettledPaise, 0),
          differencePaise: extraAmount,
        });
        totalLeakagePaise += Math.abs(extraAmount);
        continue;
      }

      const gw = matches[0];

      if (gw.grossAmountPaise !== order.grossAmountPaise) {
        const diff = gw.grossAmountPaise - order.grossAmountPaise;
        discrepancies.push({
          jobId,
          orderId: order.orderId,
          type: "AMOUNT_MISMATCH",
          expectedPaise: order.grossAmountPaise,
          actualPaise: gw.grossAmountPaise,
          differencePaise: diff,
        });
        totalLeakagePaise += Math.abs(diff);
      } else if (Math.abs(gw.feeChargedPaise - order.expectedFeePaise) > 1) {
        const diff = order.expectedFeePaise - gw.feeChargedPaise;
        discrepancies.push({
          jobId,
          orderId: order.orderId,
          type: "FEE_MISMATCH",
          expectedPaise: order.expectedFeePaise,
          actualPaise: gw.feeChargedPaise,
          differencePaise: diff,
        });
        totalLeakagePaise += Math.abs(diff);
      } else {
        matchedCount++;
      }
    }

    // Check for orphan gateway rows (MISSING_IN_INTERNAL)
    for (const [orderId, list] of gatewayMap.entries()) {
      if (!internalIds.has(orderId)) {
        const gw = list[0];
        discrepancies.push({
          jobId,
          orderId,
          type: "MISSING_IN_INTERNAL",
          expectedPaise: 0,
          actualPaise: gw.grossAmountPaise,
          differencePaise: gw.grossAmountPaise,
        });
        totalLeakagePaise += gw.grossAmountPaise;
      }
    }

    if (discrepancies.length > 0) {
      await Discrepancy.insertMany(discrepancies, { ordered: false });
    }

    const processingTimeMs = Date.now() - startTime;

    await ReconciliationJob.findByIdAndUpdate(jobId, {
      status: "COMPLETED",
      stats: {
        totalInternalOrders,
        totalGatewayRows,
        matchedCount,
        discrepancyCount: discrepancies.length,
        totalLeakagePaise,
        processingTimeMs,
      },
    });
  } catch (err) {
    await ReconciliationJob.findByIdAndUpdate(jobId, { status: "FAILED" });
    throw err;
  } finally {
    if (deleteAfter) {
      if (fs.existsSync(internalPath)) fs.unlinkSync(internalPath);
      if (fs.existsSync(gatewayPath)) fs.unlinkSync(gatewayPath);
    }
  }
}