import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="min-h-screen bg-base flex flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--color-text-muted)]">404</p>
      <h1 className="text-2xl font-serif italic tracking-tight text-text-primary">Page not found</h1>
      <p className="text-sm text-text-muted">This page does not exist or has been removed.</p>
      <Link to="/" className="text-sm font-semibold text-[var(--color-accent)] hover:underline">
        Go to the Library
      </Link>
    </div>
  );
}
