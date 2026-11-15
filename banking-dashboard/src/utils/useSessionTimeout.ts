import { useState, useEffect, useCallback, useRef } from "react";
import { fetchSession } from "../api/usersApi.js";

export const SESSION_DURATION_SECONDS = 1800; // 30 minutes
export const WARNING_BEFORE_SECONDS = 120; // 2 minutes (triggers at 28 min)

export interface UseSessionTimeoutOptions {
  totalDurationSeconds?: number;
  warningBeforeSeconds?: number;
  onTimeout?: () => void;
  enabled?: boolean;
}

export function useSessionTimeout({
  totalDurationSeconds = SESSION_DURATION_SECONDS,
  warningBeforeSeconds = WARNING_BEFORE_SECONDS,
  onTimeout,
  enabled = true,
}: UseSessionTimeoutOptions = {}) {
  const [secondsRemaining, setSecondsRemaining] = useState<number>(totalDurationSeconds);
  const [isWarningOpen, setIsWarningOpen] = useState<boolean>(false);
  const onTimeoutRef = useRef(onTimeout);

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  const resetTimer = useCallback(() => {
    setSecondsRemaining(totalDurationSeconds);
    setIsWarningOpen(false);
  }, [totalDurationSeconds]);

  const extendSession = useCallback(async () => {
    try {
      await fetchSession(); // Slides HMAC session cookie expiry by 30 mins
      resetTimer();
    } catch (_err) {
      resetTimer();
    }
  }, [resetTimer]);

  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsWarningOpen(false);
          if (onTimeoutRef.current) {
            onTimeoutRef.current();
          }
          return 0;
        }

        const next = prev - 1;
        if (next <= warningBeforeSeconds) {
          setIsWarningOpen(true);
        } else {
          setIsWarningOpen(false);
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [enabled, warningBeforeSeconds]);

  return {
    secondsRemaining,
    isWarningOpen,
    extendSession,
    resetTimer,
  };
}

