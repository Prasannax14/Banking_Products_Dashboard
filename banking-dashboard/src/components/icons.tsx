import type { JSX, SVGProps } from "react";

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number | string;
  title?: string;
  strokeWidth?: number | string;
}

function BaseSvg({
  size = 24,
  title,
  strokeWidth = 1.75,
  children,
  className,
  ...rest
}: IconProps & { children: React.ReactNode }): JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : "true"}
      role={title ? "img" : undefined}
      className={className}
      {...rest}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

// 1. Navigation & UI Controls
export function IconSearch(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </BaseSvg>
  );
}

export function IconClose(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </BaseSvg>
  );
}

export function IconChevronDown(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m6 9 6 6 6-6" />
    </BaseSvg>
  );
}

export function IconChevronUp(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m18 15-6-6-6 6" />
    </BaseSvg>
  );
}

export function IconChevronRight(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m9 18 6-6-6-6" />
    </BaseSvg>
  );
}

export function IconChevronLeft(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m15 18-6-6 6-6" />
    </BaseSvg>
  );
}

// 2. Status & Feedback
export function IconCheck(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M20 6 9 17l-5-5" />
    </BaseSvg>
  );
}

export function IconCheckCircle(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12 2.5 2.5 5-5" />
    </BaseSvg>
  );
}

export function IconXCircle(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </BaseSvg>
  );
}

export function IconInfoCircle(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8h.01" />
      <path d="M11 12h1v4h1" />
    </BaseSvg>
  );
}

export function IconAlertTriangle(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </BaseSvg>
  );
}

export function IconSparkle(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M12 2v4" />
      <path d="M12 18v4" />
      <path d="M4.93 4.93l2.83 2.83" />
      <path d="M16.24 16.24l2.83 2.83" />
      <path d="M2 12h4" />
      <path d="M18 12h4" />
      <path d="M4.93 19.07l2.83-2.83" />
      <path d="M16.24 7.76l2.83-2.83" />
    </BaseSvg>
  );
}

export function IconSparkles(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z" />
    </BaseSvg>
  );
}

export function IconBell(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </BaseSvg>
  );
}

export function IconSun(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </BaseSvg>
  );
}

export function IconMoon(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </BaseSvg>
  );
}

// 3. Product Categories & Financial Objects
export function IconPiggyBank(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8.7 3.3 1.8 4.3L6 20h3l1-2h4l1 2h3l-.6-3.7c1.7-1.1 2.6-3 2.6-5.3 0-2.5-1.5-4.5-3.5-5.5.3-.8.9-2.5 1-2.5Z" />
      <path d="M2 9v1a2 2 0 0 0 2 2h1" />
      <path d="M16 11h.01" />
      <path d="M12 6v2" />
    </BaseSvg>
  );
}

export function IconCreditCard(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
      <line x1="6" x2="10" y1="15" y2="15" />
    </BaseSvg>
  );
}

export function IconHome(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </BaseSvg>
  );
}

export function IconChart(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M3 3v18h18" />
      <path d="m19 9-5 5-4-4-5 5" />
      <path d="M14 9h5v5" />
    </BaseSvg>
  );
}

export function IconWallet(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 1-1 1v2a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6" />
      <path d="M16 14h.01" />
    </BaseSvg>
  );
}

export function IconBank(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m2 8 10-5 10 5" />
      <path d="M4 10v9" />
      <path d="M8 10v9" />
      <path d="M12 10v9" />
      <path d="M16 10v9" />
      <path d="M20 10v9" />
      <path d="M2 19h20" />
      <path d="M2 22h20" />
    </BaseSvg>
  );
}

// 4. Rate Shock & Underwriting
export function IconLock(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </BaseSvg>
  );
}

export function IconWave(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M2 12c2.5-3 5-3 7.5 0s5 3 7.5 0 5-3 7.5 0" />
      <path d="M2 16c2.5-3 5-3 7.5 0s5 3 7.5 0 5-3 7.5 0" />
    </BaseSvg>
  );
}

// 5. Action Icons
export function IconSend(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </BaseSvg>
  );
}

export function IconArrowRight(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </BaseSvg>
  );
}

export function IconArrowLeft(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </BaseSvg>
  );
}

export function IconShield(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </BaseSvg>
  );
}

export function IconShieldCheck(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </BaseSvg>
  );
}

export function IconFileText(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </BaseSvg>
  );
}

export function IconClock(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </BaseSvg>
  );
}

export function IconTrash(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </BaseSvg>
  );
}

export function IconUser(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </BaseSvg>
  );
}

export function IconBot(props: IconProps): JSX.Element {
  return (
    <BaseSvg {...props}>
      <rect width="18" height="12" x="3" y="6" rx="2" />
      <path d="M9 13v.01" />
      <path d="M15 13v.01" />
      <path d="M12 2v4" />
      <path d="M2 12h1" />
      <path d="M21 12h1" />
    </BaseSvg>
  );
}
