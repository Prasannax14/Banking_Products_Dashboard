import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import SessionTimeoutDialog, { formatSecondsToMmSs } from "./SessionTimeoutDialog.js";

describe("SessionTimeoutDialog Component", () => {
  it("formats remaining seconds into mm:ss format accurately", () => {
    expect(formatSecondsToMmSs(120)).toBe("2:00");
    expect(formatSecondsToMmSs(119)).toBe("1:59");
    expect(formatSecondsToMmSs(65)).toBe("1:05");
    expect(formatSecondsToMmSs(9)).toBe("0:09");
    expect(formatSecondsToMmSs(0)).toBe("0:00");
  });

  it("renders when open with role alertdialog and shows live countdown", () => {
    render(
      <SessionTimeoutDialog
        isOpen={true}
        secondsRemaining={115}
        onExtend={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText("Session Expiring Soon")).toBeInTheDocument();
    expect(screen.getByText("1:55")).toBeInTheDocument();
  });

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <SessionTimeoutDialog
        isOpen={false}
        secondsRemaining={120}
        onExtend={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it("calls onExtend when 'Extend Session' button is clicked", () => {
    const onExtend = vi.fn();
    render(
      <SessionTimeoutDialog
        isOpen={true}
        secondsRemaining={90}
        onExtend={onExtend}
        onLogout={vi.fn()}
      />
    );

    const extendBtn = screen.getByRole("button", { name: "Extend Session" });
    fireEvent.click(extendBtn);

    expect(onExtend).toHaveBeenCalledTimes(1);
  });

  it("calls onLogout when 'Log Out Now' button is clicked", () => {
    const onLogout = vi.fn();
    render(
      <SessionTimeoutDialog
        isOpen={true}
        secondsRemaining={90}
        onExtend={vi.fn()}
        onLogout={onLogout}
      />
    );

    const logoutBtn = screen.getByRole("button", { name: "Log Out Now" });
    fireEvent.click(logoutBtn);

    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

