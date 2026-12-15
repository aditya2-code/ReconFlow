import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import {
  formatINR,
  TYPE_LABELS,
  type BreakdownItem,
  type ReconciliationJob,
} from "../types/reconciliation";

interface SummarySectionProps {
  job: ReconciliationJob;
  breakdown: BreakdownItem[];
}

export function SummarySection({ job, breakdown }: SummarySectionProps) {
  const { stats } = job;
  const matchRate =
    stats.totalInternalOrders > 0
      ? ((stats.matchedCount / stats.totalInternalOrders) * 100).toFixed(2)
      : "0.00";

  const chartData = breakdown.map((b) => ({
    name: TYPE_LABELS[b._id] || b._id,
    impactINR: Number((b.totalImpactPaise / 100).toFixed(2)),
    count: b.count,
  }));

  return (
    <div className="space-y-4">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-border rounded p-4">
          <p className="text-xs font-medium text-slate">Orders Processed</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-ink mt-1">
            {stats.totalInternalOrders.toLocaleString("en-IN")}
          </p>
          <p className="text-xs font-mono text-slate mt-1">
            {(stats.processingTimeMs / 1000).toFixed(2)}s stream time
          </p>
        </div>

        <div className="bg-surface border border-border rounded p-4">
          <p className="text-xs font-medium text-slate">Clean Match Rate</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-brand mt-1">
            {matchRate}%
          </p>
          <p className="text-xs font-mono text-slate mt-1">
            {stats.matchedCount.toLocaleString("en-IN")} matched rows
          </p>
        </div>

        <div className="bg-surface border border-border rounded p-4">
          <p className="text-xs font-medium text-slate">Flagged Discrepancies</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-warning mt-1">
            {stats.discrepancyCount.toLocaleString("en-IN")}
          </p>
          <p className="text-xs font-mono text-slate mt-1">
            Requires analyst review
          </p>
        </div>

        <div className="bg-surface border border-border rounded p-4">
          <p className="text-xs font-medium text-slate">Total Value at Risk</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-danger mt-1">
            {formatINR(stats.totalLeakagePaise)}
          </p>
          <p className="text-xs font-mono text-slate mt-1">
            Across {breakdown.length} error categories
          </p>
        </div>
      </div>

      {/* Leakage Breakdown Bar Chart */}
      {chartData.length > 0 && (
        <div className="bg-surface border border-border rounded p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">Financial Impact by Discrepancy Type</h3>
              <p className="text-xs text-slate">Total rupee variance grouped by root cause</p>
            </div>
            <span className="text-xs font-mono text-slate">{job.name}</span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E4E8" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#525866" }}
                  axisLine={{ stroke: "#E2E4E8" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#525866", fontFamily: "IBM Plex Mono" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, "Impact"]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E2E4E8",
                    borderRadius: "4px",
                    fontSize: "12px",
                    fontFamily: "IBM Plex Mono",
                  }}
                />
                <Bar dataKey="impactINR" fill="#0F4C3A" radius={[3, 3, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}