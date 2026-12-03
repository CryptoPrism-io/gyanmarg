/** One line shown when a module's lesson chunk fails to download (offline, or a stale deploy). */
export function PathwayLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 p-3 rounded-xl border border-coral/20 bg-coral/[0.05]">
      <p className="text-xs text-text-muted">Couldn't load this module.</p>
      <button
        onClick={onRetry}
        className="text-xs font-semibold text-lavender px-3 py-1.5 rounded-lg border border-lavender/30 hover:bg-lavender/10 transition-colors"
      >
        Retry
      </button>
    </div>
  );
}

/** Full-page placeholder for a lesson screen whose module is still downloading, or failed to. */
export function PathwayPageStatus({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="min-h-screen bg-base flex items-center justify-center px-6">
      {onRetry ? (
        <div className="w-full max-w-sm">
          <PathwayLoadError onRetry={onRetry} />
        </div>
      ) : (
        <div className="w-full max-w-md animate-pulse" aria-busy="true" aria-label="Loading lesson">
          <div className="h-3 w-24 rounded-full bg-white/[0.06] mb-4" />
          <div className="h-7 w-3/4 rounded-lg bg-white/[0.06] mb-6" />
          <div className="space-y-3">
            <div className="h-3 rounded-full bg-white/[0.06]" />
            <div className="h-3 rounded-full bg-white/[0.06]" />
            <div className="h-3 w-2/3 rounded-full bg-white/[0.06]" />
          </div>
        </div>
      )}
    </div>
  );
}
