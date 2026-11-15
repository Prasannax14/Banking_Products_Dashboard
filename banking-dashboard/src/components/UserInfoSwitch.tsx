import type { JSX } from "react";

interface UserInfoSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export default function UserInfoSwitch({ checked, onChange }: UserInfoSwitchProps): JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-controls={checked ? "user-info-bar" : undefined}
      className={"user-info-switch" + (checked ? " on" : "")}
      onClick={() => onChange(!checked)}
      aria-label="Toggle user account overview bar"
      title={checked ? "Hide account overview" : "Show account overview"}
    >
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      <span className="switch-label">Overview</span>
      <span className="switch-state-badge" aria-hidden="true">
        {checked ? "ON" : "OFF"}
      </span>
    </button>
  );
}
