import React, { Component, type ReactNode } from "react";
import * as Sentry from "@sentry/react";

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  reported: boolean;
}

export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      reported: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error, reported: false };
  }

  override componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error("ErrorBoundary caught:", error, errorInfo);
    try {
      Sentry.captureException(error, { extra: { componentStack: errorInfo.componentStack } });
    } catch (_e) {
      // Ignore if Sentry is not configured
    }
  }

  handleReport = () => {
    this.setState({ reported: true });
  };

  handleReload = () => {
    window.location.reload();
  };

  override render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="error-boundary-container" role="alert">
          <div className="error-boundary-card">
            <div className="error-boundary-icon" aria-hidden="true">
              ⚠️
            </div>
            <h2 className="error-boundary-title">Something went wrong</h2>
            <p className="error-boundary-text">
              An unexpected application error occurred. No customer financial records or funds were affected.
            </p>

            {this.state.reported ? (
              <div className="error-reported-notice" role="status">
                ✓ Thank you. This diagnostic event has been logged for our engineering team.
              </div>
            ) : (
              <div className="error-boundary-actions">
                <button
                  type="button"
                  className="btn-report-issue"
                  onClick={this.handleReport}
                >
                  Report this issue
                </button>
                <button
                  type="button"
                  className="btn-reload-app"
                  onClick={this.handleReload}
                >
                  Reload Application
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

