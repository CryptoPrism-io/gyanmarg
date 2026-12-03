import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-[2rem] font-normal tracking-[-0.01em] text-ink">Page not found</h1>
      <p className="text-ink-2">This page does not exist, or it has moved.</p>
      <Link to="/" className="btn btn-ghost mt-3">Go to the Library</Link>
    </div>
  );
}
