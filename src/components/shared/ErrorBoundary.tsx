import { Component, ErrorInfo, ReactNode } from "react";

interface Props { children: ReactNode }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("MindGuardian error:", error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen grid place-items-center p-6 text-center">
          <div>
            <div className="text-3xl mb-3">🌧️</div>
            <h2 className="text-lg font-semibold mb-1">Something went sideways</h2>
            <p className="text-sm text-ink-400 mb-4">{this.state.error.message}</p>
            <button onClick={() => location.reload()} className="btn-primary">Reload</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
