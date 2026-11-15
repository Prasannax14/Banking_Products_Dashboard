import type { JSX } from "react";

export default function Logo(): JSX.Element {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Prasanna logo"
      className="logo"
    >
      <rect width="40" height="40" rx="8" fill="#00D4B2" />
      <text
        x="50%"
        y="50%"
        dominantBaseline="central"
        textAnchor="middle"
        fill="#0A2540"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        fontSize="18"
        fontWeight="700"
        letterSpacing="0.5px"
      >
        PV
      </text>
    </svg>
  );
}
