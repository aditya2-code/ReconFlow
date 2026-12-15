import { useState, type SyntheticEvent } from "react";
import type { ReconciliationJob } from "../types/reconciliation";

const API = import.meta.env.VITE_API_URL;

interface UploadBarProps {
  onJobCreated: (job: ReconciliationJob) => void;
}

export function UploadBar({ onJobCreated }: UploadBarProps) {
  const [name, setName] = useState("");
  const [internalFile, setInternalFile] = useState<File | null>(null);
  const [gatewayFile, setGatewayFile] = useState<File | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!internalFile || !gatewayFile) {
      setError("Select both Internal Orders CSV and Gateway Settlement CSV.");
      return;
    }

    setError(null);
    setRunning(true);
    try {
      const formData = new FormData();
      formData.append("name", name || `Batch ${new Date().toLocaleDateString()}`);
      formData.append("internalCsv", internalFile);
      formData.append("gatewayCsv", gatewayFile);

      const res = await fetch(`${API}/api/jobs/upload`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      setName("");
      setInternalFile(null);
      setGatewayFile(null);
      onJobCreated(data.job);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setRunning(false);
    }
  };

  const handleRunSample = async () => {
    setError(null);
    setRunning(true);
    try {
      const res = await fetch(`${API}/api/jobs/sample`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sample run failed");
      onJobCreated(data.job);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sample run failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="bg-surface border border-border rounded p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h2 className="text-sm font-semibold text-ink">New Reconciliation Run</h2>
          <p className="text-xs text-slate mt-0.5">
            Upload internal order logs and gateway settlement CSVs, or benchmark with a 10,000-row sample.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunSample}
          disabled={running}
          className="px-4 py-2 bg-brand hover:bg-brand-hover text-white text-xs font-medium rounded transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        >
          {running ? "Processing 10k Rows..." : "Run 10k Sample Batch"}
        </button>
      </div>

      {error && (
        <div className="mt-3 p-2.5 border border-danger/30 bg-danger/5 text-danger text-xs font-mono rounded">
          {error}
        </div>
      )}

      <form onSubmit={handleUpload} className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate mb-1">Batch Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Razorpay Dec Week 2"
            className="w-full px-3 py-1.5 text-xs border border-border rounded bg-canvas focus:bg-surface focus:outline-none focus:border-brand"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate mb-1">Internal Orders CSV</label>
          <input
            type="file"
            accept=".csv"
            onChange={(e) => setInternalFile(e.target.files?.[0] ?? null)}
            className="w-full text-xs text-slate file:mr-2 file:py-1.5 file:px-2.5 file:rounded file:border file:border-border file:bg-canvas file:text-xs file:font-medium file:text-ink hover:file:bg-border/40"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate mb-1">Gateway Settlements CSV</label>
          <input
            type="file"
            accept=".csv"
            onChange={(e) => setGatewayFile(e.target.files?.[0] ?? null)}
            className="w-full text-xs text-slate file:mr-2 file:py-1.5 file:px-2.5 file:rounded file:border file:border-border file:bg-canvas file:text-xs file:font-medium file:text-ink hover:file:bg-border/40"
          />
        </div>

        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={running}
            className="w-full py-2 bg-ink hover:bg-ink/90 text-white text-xs font-medium rounded transition-colors cursor-pointer disabled:opacity-50"
          >
            {running ? "Reconciling..." : "Upload & Reconcile"}
          </button>
        </div>
      </form>
    </section>
  );
}