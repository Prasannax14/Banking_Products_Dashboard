import { useEffect, useRef, type JSX } from "react";

export interface SessionTimeoutDialogProps {
  isOpen: boolean;
  secondsRemaining: number;
  onExtend: () => void;
  onLogout: () => void;
}

export function formatSecondsToMmSs(totalSeconds: number): string {
  const m = Math.floor(Math.max(0, totalSeconds) / 60);
  const s = Math.max(0, totalSeconds) % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export default function SessionTimeoutDialog({
  isOpen,
  secondsRemaining,
  onExtend,
  onLogout,
}: SessionTimeoutDialogProps): JSX.Element | null {
  const extendBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      extendBtnRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="session-timeout-backdrop" aria-hidden="false">
      <div
        className="session-timeout-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="session-timeout-title"
        aria-describedby="session-timeout-desc"
      >
        <div className="session-timeout-header">
          <span className="session-timeout-icon" aria-hidden="true">
            ⏳
          </span>
          <h3 id="session-timeout-title" className="session-timeout-title">
            Session Expiring Soon
          </h3>
        </div>

        <div className="session-timeout-body">
          <p id="session-timeout-desc" className="session-timeout-text">
            For your security, banking sessions expire after 30 minutes of inactivity. Your session will end in:
          </p>

          <div className="session-countdown-display" aria-live="assertive">
            <span className="countdown-time">{formatSecondsToMmSs(secondsRemaining)}</span>
          </div>

          <p className="session-timeout-hint">
            Click <strong>Extend Session</strong> to continue your active banking session.
          </p>
        </div>

        <div className="session-timeout-actions">
          <button
            type="button"
            className="btn-session-logout"
            onClick={onLogout}
          >
            Log Out Now
          </button>
          <button
            ref={extendBtnRef}
            type="button"
            className="btn-session-extend"
            onClick={onExtend}
          >
            Extend Session
          </button>
        </div>
      </div>
    </div>
  );
}

