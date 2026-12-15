import { useEffect, useState } from "react";
import {
  formatINR,
  TYPE_LABELS,
  type Discrepancy,
  type ResolutionStatus,
} from "../types/reconciliation";

const API = import.meta.env.VITE_API_URL;

interface DiscrepancyTableProps {
  jobId: string;
}

export function DiscrepancyTable({ jobId }: DiscrepancyTableProps) {
  const [items, setItems] = useState<Discrepancy[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  // Slide-over drawer state
  const [selected, setSelected] = useState<Discrepancy | null>(null);
  const [newStatus, setNewStatus] = useState<ResolutionStatus>("RESOLVED");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchDiscrepancies = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
        type: typeFilter,
        status: statusFilter,
        search,
      });
      const res = await fetch(`${API}/api/jobs/${jobId}/discrepancies?${params}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        setItems(data.items);
        setTotalPages(data.pagination.totalPages || 1);
        setTotal(data.pagination.total || 0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscrepancies();
  }, [jobId, page, typeFilter, statusFilter, search]);

  const openDrawer = (item: Discrepancy) => {
    setSelected(item);
    setNewStatus(item.resolutionStatus);
    setNote(item.resolutionNote || "");
  };

  const handleSaveResolution = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/jobs/discrepancies/${selected._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ resolutionStatus: newStatus, resolutionNote: note }),
      });
      if (res.ok) {
        setSelected(null);
        fetchDiscrepancies();
      }
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = (status: ResolutionStatus) => {
    const styles: Record<ResolutionStatus, string> = {
      OPEN: "border-danger/30 text-danger bg-danger/5",
      INVESTIGATING: "border-warning/30 text-warning bg-warning/5",
      RESOLVED: "border-brand/30 text-brand bg-brand/5",
      IGNORED: "border-border text-slate bg-canvas",
    };
    return `inline-block px-2 py-0.5 text-[11px] font-mono border rounded ${styles[status]}`;
  };

  return (
    <section className="bg-surface border border-border rounded">
      {/* Filter Toolbar */}
      <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search Order ID..."
            className="px-3 py-1.5 text-xs font-mono border border-border rounded bg-canvas focus:bg-surface focus:outline-none focus:border-brand w-48"
          />

          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 text-xs border border-border rounded bg-canvas focus:outline-none focus:border-brand"
          >
            <option value="ALL">All Error Types</option>
            <option value="MISSING_IN_GATEWAY">Missing Payout</option>
            <option value="FEE_MISMATCH">MDR Fee Overcharge</option>
            <option value="AMOUNT_MISMATCH">Amount Mismatch</option>
            <option value="DUPLICATE_SETTLEMENT">Duplicate Payout</option>
            <option value="MISSING_IN_INTERNAL">Orphan Settlement</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 text-xs border border-border rounded bg-canvas focus:outline-none focus:border-brand"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="INVESTIGATING">Investigating</option>
            <option value="RESOLVED">Resolved</option>
            <option value="IGNORED">Ignored</option>
          </select>
        </div>

        <a
          href={`${API}/api/jobs/${jobId}/export`}
          className="px-3 py-1.5 text-xs font-medium border border-border rounded hover:bg-canvas text-ink"
        >
          Export Unresolved CSV
        </a>
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-canvas text-[11px] font-semibold uppercase tracking-wider text-slate">
              <th className="py-2.5 px-4">Order ID</th>
              <th className="py-2.5 px-4">Discrepancy Type</th>
              <th className="py-2.5 px-4 text-right">Expected</th>
              <th className="py-2.5 px-4 text-right">Actual</th>
              <th className="py-2.5 px-4 text-right">Variance</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs">
            {loading && (
              <tr>
                <td colSpan={7} className="py-8 text-center font-mono text-slate">
                  Loading records...
                </td>
              </tr>
            )}
            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate">
                  No discrepancies match the current filters.
                </td>
              </tr>
            )}
            {!loading &&
              items.map((item) => (
                <tr key={item._id} className="hover:bg-canvas/60">
                  <td className="py-2.5 px-4 font-mono font-medium text-ink">{item.orderId}</td>
                  <td className="py-2.5 px-4 text-ink">{TYPE_LABELS[item.type]}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate">
                    {formatINR(item.expectedPaise)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate">
                    {formatINR(item.actualPaise)}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono tabular-nums font-medium ${
                      item.differencePaise < 0 ? "text-danger" : "text-warning"
                    }`}
                  >
                    {item.differencePaise > 0 ? "+" : ""}
                    {formatINR(item.differencePaise)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className={statusBadge(item.resolutionStatus)}>
                      {item.resolutionStatus}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      onClick={() => openDrawer(item)}
                      className="text-xs font-medium text-brand hover:underline cursor-pointer"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-slate font-mono">
        <span>
          Showing page {page} of {totalPages} ({total} total)
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1 border border-border rounded hover:bg-canvas disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1 border border-border rounded hover:bg-canvas disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* Resolution Slide-Over Drawer */}
      {selected && (
        <div className="fixed inset-0 bg-ink/30 flex justify-end z-50">
          <div className="w-full max-w-md bg-surface h-full border-l border-border p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div>
                  <p className="text-xs font-mono text-slate">DISCREPANCY AUDIT</p>
                  <h3 className="text-base font-bold font-mono text-ink mt-0.5">
                    {selected.orderId}
                  </h3>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="text-xs text-slate hover:text-ink cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div className="mt-5 space-y-2 text-xs font-mono tabular-nums bg-canvas border border-border rounded p-4">
                <div className="flex justify-between">
                  <span className="text-slate">Type</span>
                  <span className="text-ink font-semibold">{TYPE_LABELS[selected.type]}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate">Expected</span>
                  <span>{formatINR(selected.expectedPaise)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate">Actual</span>
                  <span>{formatINR(selected.actualPaise)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2">
                  <span className="text-slate">Variance</span>
                  <span className="text-danger font-semibold">
                    {formatINR(selected.differencePaise)}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate mb-1">
                    Resolution Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as ResolutionStatus)}
                    className="w-full px-3 py-2 text-xs border border-border rounded bg-canvas focus:bg-surface focus:outline-none focus:border-brand"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="INVESTIGATING">INVESTIGATING</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="IGNORED">IGNORED</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate mb-1">
                    Audit Note (Ticket ID / Bank Reference)
                  </label>
                  <textarea
                    rows={4}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Raised Razorpay support ticket #RZP-9821 for MDR overcharge."
                    className="w-full px-3 py-2 text-xs border border-border rounded bg-canvas focus:bg-surface focus:outline-none focus:border-brand"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t border-border">
              <button
                onClick={() => setSelected(null)}
                className="flex-1 py-2 text-xs font-medium border border-border rounded hover:bg-canvas cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveResolution}
                disabled={saving}
                className="flex-1 py-2 text-xs font-medium bg-brand hover:bg-brand-hover text-white rounded cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Audit Update"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}