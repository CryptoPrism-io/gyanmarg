import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="flex min-h-[60vh] items-center justify-center p-6">
          <div className="max-w-md text-center">
            <h2 className="mb-2 text-2xl font-medium text-head">Something went wrong</h2>
            <p className="mb-6 text-ink-2">{this.state.error?.message || 'An unexpected error occurred.'}</p>
            <button type="button" onClick={() => window.location.reload()} className="btn">
              Reload the page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
