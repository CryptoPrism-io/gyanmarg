// Plausible custom events. The script in index.html tracks page views itself, including
// client-side route changes, so there is no pageView call here.
type PlausibleProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: PlausibleProps }) => void;
  }
}

function track(eventName: string, props?: PlausibleProps): void {
  window.plausible?.(eventName, props ? { props } : undefined);
}

export const analytics = { track };
