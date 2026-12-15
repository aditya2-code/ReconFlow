import fs from "fs";
import path from "path";

export function generateSampleCSVs(rowCount = 10000): { internalPath: string; gatewayPath: string } {
  const outDir = path.resolve(process.cwd(), "sample-data");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const internalPath = path.join(outDir, "internal_orders.csv");
  const gatewayPath = path.join(outDir, "gateway_settlements.csv");

  const internalRows = ["order_id,gateway_txn_id,gross_amount_inr,status"];
  const gatewayRows = ["order_id,gateway_txn_id,gross_amount_inr,fee_charged_inr,net_settled_inr,settled_at"];

  const now = Date.now();

  for (let i = 1; i <= rowCount; i++) {
    const orderId = `ORD_${String(i).padStart(6, "0")}`;
    const txnId = `pay_${Math.random().toString(36).substring(2, 12)}`;
    const grossPaise = (Math.floor(Math.random() * 4900) + 100) * 100; // ₹100 to ₹5,000
    const expectedFeePaise = Math.round(grossPaise * 0.0236); // 2% MDR + 18% GST
    const settledAt = new Date(now - Math.floor(Math.random() * 86400000 * 7)).toISOString();

    internalRows.push(`${orderId},${txnId},${(grossPaise / 100).toFixed(2)},PAID`);

    const roll = Math.random();

    if (roll < 0.005) {
      // 0.5% MISSING_IN_GATEWAY (skip adding to gateway CSV)
      continue;
    } else if (roll < 0.012) {
      // 0.7% FEE_MISMATCH (gateway overcharges MDR at 3.5%)
      const badFee = Math.round(grossPaise * 0.035);
      const net = grossPaise - badFee;
      gatewayRows.push(
        `${orderId},${txnId},${(grossPaise / 100).toFixed(2)},${(badFee / 100).toFixed(2)},${(net / 100).toFixed(2)},${settledAt}`
      );
    } else if (roll < 0.016) {
      // 0.4% AMOUNT_MISMATCH (short by ₹50)
      const shortGross = grossPaise - 5000;
      const net = shortGross - expectedFeePaise;
      gatewayRows.push(
        `${orderId},${txnId},${(shortGross / 100).toFixed(2)},${(expectedFeePaise / 100).toFixed(2)},${(net / 100).toFixed(2)},${settledAt}`
      );
    } else if (roll < 0.019) {
      // 0.3% DUPLICATE_SETTLEMENT (write twice)
      const net = grossPaise - expectedFeePaise;
      const line = `${orderId},${txnId},${(grossPaise / 100).toFixed(2)},${(expectedFeePaise / 100).toFixed(2)},${(net / 100).toFixed(2)},${settledAt}`;
      gatewayRows.push(line, line);
    } else {
      // Clean match
      const net = grossPaise - expectedFeePaise;
      gatewayRows.push(
        `${orderId},${txnId},${(grossPaise / 100).toFixed(2)},${(expectedFeePaise / 100).toFixed(2)},${(net / 100).toFixed(2)},${settledAt}`
      );
    }
  }

  // Add 15 orphan gateway rows (MISSING_IN_INTERNAL)
  for (let j = 1; j <= 15; j++) {
    const orderId = `ORD_ORPHAN_${j}`;
    const txnId = `pay_orphan_${j}`;
    const grossPaise = 149900;
    const fee = Math.round(grossPaise * 0.0236);
    const net = grossPaise - fee;
    gatewayRows.push(
      `${orderId},${txnId},${(grossPaise / 100).toFixed(2)},${(fee / 100).toFixed(2)},${(net / 100).toFixed(2)},${new Date().toISOString()}`
    );
  }

  fs.writeFileSync(internalPath, internalRows.join("\n"));
  fs.writeFileSync(gatewayPath, gatewayRows.join("\n"));

  return { internalPath, gatewayPath };
}

// Allow running directly via: npx tsx src/scripts/generateCsv.ts
if (process.argv[1]?.endsWith("generateCsv.ts")) {
  const { internalPath, gatewayPath } = generateSampleCSVs(10000);
  console.log(`Generated sample CSVs:\n- ${internalPath}\n- ${gatewayPath}`);
}