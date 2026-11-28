import { Component, type ErrorInfo, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import i18next from "i18next";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("uncaught UI error", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main data-testid="error-boundary" role="alert" className="crash">
          <CircleAlert size={32} aria-hidden />
          <h1>{i18next.t("common.uiError")}</h1>
          <pre>{this.state.error.message}</pre>
        </main>
      );
    }
    return this.props.children;
  }
}
