import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { HeartHandshake, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = 'Something went wrong while loading your shared space.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && parsed.error) {
        readable = parsed.error.includes('Missing or insufficient permissions')
          ? 'You do not have permission for this action, or your session needs a quick refresh.'
          : parsed.error;
      }
    } catch {
      if (error.message) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught app error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F7] text-[#1D1718] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#EAE2E0] rounded-3xl p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF2F4] text-[#A82848] flex items-center justify-center mx-auto mb-5">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <h1 className="font-editorial text-2xl font-semibold mb-2">
              Let&apos;s reconnect your space
            </h1>
            <p className="text-sm text-[#6F6164] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Refresh Page</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
