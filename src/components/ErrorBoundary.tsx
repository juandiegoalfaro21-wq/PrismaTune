import React from 'react';
import { RotateCcw, Home, AlertTriangle } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocurrió un error inesperado al mostrar la pantalla.',
    };
  }

  componentDidCatch(error: Error) {
    // Keep silent in UI; log only for debugging
    if (typeof console !== 'undefined' && console.error) {
      console.error('PrismaTune ErrorBoundary:', error);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  handleGoHome = () => {
    this.setState({ hasError: false, message: '' });
    if (typeof window !== 'undefined') {
      try {
        window.location.hash = '';
        window.location.reload();
      } catch {
        window.location.href = '/';
      }
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[#090b10] p-6 text-white">
        <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white/8 p-6 text-center shadow-2xl backdrop-blur-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/20 text-rose-200">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="font-display text-xl font-bold text-white">
            PrismaTune encontró un problema
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Tu música, listas y ajustes siguen guardados. Puedes reintentar o volver al inicio sin perder tus datos.
          </p>
          {this.state.message && (
            <p className="mt-3 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-slate-400 break-words">
              {this.state.message.slice(0, 180)}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-400 active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
              Reintentar
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 active:scale-95"
            >
              <Home className="h-4 w-4" />
              Volver al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }
}
