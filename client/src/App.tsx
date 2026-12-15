import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AuthScreen } from "./components/AuthScreen";
import { UploadBar } from "./components/UploadBar";
import { SummarySection } from "./components/SummarySection";
import { DiscrepancyTable } from "./components/DiscrepancyTable";
import { Footer } from "./components/Footer";
import { LoginBackground3D } from "./components/LoginBackground3D";
import type { BreakdownItem, ReconciliationJob } from "./types/reconciliation";

const API = import.meta.env.VITE_API_URL;

function WorkspaceShell() {
  const { user, loading, logout } = useAuth();
  const [jobs, setJobs] = useState<ReconciliationJob[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<ReconciliationJob | null>(null);
  const [breakdown, setBreakdown] = useState<BreakdownItem[]>([]);

  const loadJobs = async () => {
    const res = await fetch(`${API}/api/jobs`, { credentials: "include" });
    if (res.ok) {
      const data = await res.json();
      setJobs(data.jobs);
      if (data.jobs.length > 0 && !activeJobId) {
        setActiveJobId(data.jobs[0]._id);
      }
    }
  };

  useEffect(() => {
    if (user) {
      loadJobs();
    } else {
      setJobs([]);
      setActiveJobId(null);
      setActiveJob(null);
      setBreakdown([]);
    }
  }, [user]);

  useEffect(() => {
    if (!activeJobId) return;
    fetch(`${API}/api/jobs/${activeJobId}/summary`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setActiveJob(data.job);
          setBreakdown(data.breakdown);
        }
      });
  }, [activeJobId]);

  const handleJobCreated = (job: ReconciliationJob) => {
    setJobs((prev) => [job, ...prev]);
    setActiveJobId(job._id);
  };

  if (loading) {
    return (
      <div className="relative z-10 min-h-screen flex items-center justify-center text-sm font-mono text-slate">
        Loading session...
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="relative z-10 bg-surface border-b border-border px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-bold tracking-[-0.02em] text-ink">ReconFlow</span>
          {user.isGuest && (
            <span className="text-[11px] font-mono px-2 py-0.5 border border-brand/30 text-brand bg-brand/5 rounded">
              DEMO MODE
            </span>
          )}
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-slate font-mono text-xs hidden sm:inline">{user.email}</span>
          <button
            onClick={logout}
            className="px-3 py-1 text-xs font-medium border border-border rounded hover:bg-canvas cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        <UploadBar onJobCreated={handleJobCreated} />

        {/* Batch Switcher */}
        {jobs.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-xs font-medium text-slate shrink-0">Recent Batches:</span>
            {jobs.map((j) => (
              <button
                key={j._id}
                onClick={() => setActiveJobId(j._id)}
                className={`px-3 py-1 text-xs font-mono rounded border shrink-0 cursor-pointer ${
                  j._id === activeJobId
                    ? "bg-ink text-white border-ink"
                    : "bg-surface text-slate border-border hover:text-ink"
                }`}
              >
                {j.name}
              </button>
            ))}
          </div>
        )}

        {activeJob ? (
          <>
            <SummarySection job={activeJob} breakdown={breakdown} />
            <DiscrepancyTable jobId={activeJob._id} />
          </>
        ) : (
          <div className="bg-surface border border-border rounded p-10 text-center">
            <p className="text-sm font-medium text-ink">No reconciliation batches yet.</p>
            <p className="text-xs text-slate mt-1">
              Click <span className="font-mono text-brand">Run 10k Sample Batch</span> above to
              stream-process 10,000 orders and inspect flagged discrepancies.
            </p>
          </div>
        )}
      </main>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <div className="relative min-h-screen">
        <LoginBackground3D />
        <WorkspaceShell />
      </div>
    </AuthProvider>
  );
}