import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] dark:bg-[#0B192C] p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#102A43] border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-[#102A43] dark:text-white">Something went wrong</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 w-full py-2.5 px-4 rounded-xl bg-[#1261B5] text-white text-sm font-semibold hover:bg-[#0F4F94] transition-colors"
            >
              Reload ExamPilot
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
