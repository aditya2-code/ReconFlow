export function Footer() {
  return (
    <footer className="border-t border-border bg-surface px-6 py-4 mt-auto">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate">
        <p>
          Built by <span className="font-medium text-ink">Aditya Suman</span> — MERN + TypeScript
          FinTech reconciliation engine.
        </p>
        <div className="flex items-center gap-4 font-mono">
          <a
            href="https://github.com/aditya2-code/ReconFlow.git"
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink underline underline-offset-4"
          >
            GitHub
          </a>
          <a
            href="https://www.linkedin.com/in/aditya-suman-199432321/"
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink underline underline-offset-4"
          >
            LinkedIn
          </a>
        </div>
      </div>
    </footer>
  );
}