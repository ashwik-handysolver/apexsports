import React from 'react';
import { AlertCircle, RotateCw } from 'lucide-react';

interface Props {
  /** Changing this key clears the error (e.g. when the user navigates to another view) */
  resetKey?: string;
  children: React.ReactNode;
}

interface State {
  error: Error | null;
}

/** Keeps one broken view from blanking the whole app, and offers a retry. */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('View failed to render', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="rounded-xl bg-white shadow-card px-6 py-12 flex flex-col items-center text-center">
        <AlertCircle className="w-5 h-5 text-red-600 mb-3" aria-hidden />
        <p className="text-sm font-medium text-zinc-900">This page couldn't be displayed</p>
        <p className="text-[13px] text-zinc-500 mt-1 max-w-sm">{this.state.error.message || 'Something went wrong while loading it.'}</p>
        <button
          type="button"
          onClick={() => this.setState({ error: null })}
          className="mt-4 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] font-medium bg-white shadow-card hover:bg-zinc-50"
        >
          <RotateCw className="w-3.5 h-3.5" aria-hidden /> Try again
        </button>
      </div>
    );
  }
}
