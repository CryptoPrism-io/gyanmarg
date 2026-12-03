import { lazy, Suspense } from 'react';

// Only visualizations a lesson can reach are registered; scripts/check-viz-reach.mts keeps it that way.
const vizComponents: Record<string, React.LazyExoticComponent<React.ComponentType>> = {
  'stoic-dichotomy': lazy(() => import('@/components/visualizations/StoicDichotomy').then((m) => ({ default: m.StoicDichotomy }))),
};

export function VizCardRenderer({ vizId }: { vizId: string }) {
  const VizComponent = vizComponents[vizId];
  if (!VizComponent) return <p className="grid h-full place-items-center p-4 text-sm text-ink-2">This visualization is not available.</p>;
  return (
    <Suspense fallback={<p className="grid h-full place-items-center text-sm text-ink-2">Loading the visualization…</p>}>
      <div className="flex h-full w-full items-center justify-center overflow-hidden">
        <VizComponent />
      </div>
    </Suspense>
  );
}
