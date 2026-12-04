import React from "react";

interface LogoProps {
  className?: string;
  size?: number;
  showWordmark?: boolean;
}

/**
 * SchoolOS brand mark â€” a faceted graduation cap sitting above an open base,
 * drawn as vector paths so it scales cleanly and reverses to one colour.
 */
export const LogoMark: React.FC<{ className?: string; size?: number; mono?: boolean }> = ({
  className = "",
  size = 36,
  mono = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    role="img"
    aria-label="SchoolOS logo"
    className={className}
  >
    <defs>
      <linearGradient id="soMarkGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4FD8C8" />
        <stop offset="52%" stopColor="#7C8FF5" />
        <stop offset="100%" stopColor="#B48CEF" />
      </linearGradient>
    </defs>

    {/* Badge */}
    <rect
      x="0.6"
      y="0.6"
      width="30.8"
      height="30.8"
      rx="9.2"
      fill={mono ? "currentColor" : "url(#soMarkGrad)"}
    />

    {/* Faceted cap */}
    <path
      d="M16 7.4 25.8 12.05c.45.21.45.85 0 1.06L16 17.76 6.2 13.11c-.45-.21-.45-.85 0-1.06Z"
      fill={mono ? "#fff" : "#0A1626"}
      fillOpacity={mono ? 0.95 : 0.92}
    />

    {/* Open base */}
    <path
      d="M9.1 15.85v3.9c0 1.86 3.09 3.36 6.9 3.36s6.9-1.5 6.9-3.36v-3.9"
      stroke={mono ? "#fff" : "#0A1626"}
      strokeOpacity={mono ? 0.95 : 0.9}
      strokeWidth="2.1"
      strokeLinecap="round"
      fill="none"
    />

    {/* Tassel node */}
    <circle cx="25.4" cy="17.4" r="1.55" fill={mono ? "#fff" : "#0A1626"} fillOpacity="0.9" />
    <path
      d="M25.4 18.9v3.1"
      stroke={mono ? "#fff" : "#0A1626"}
      strokeOpacity="0.75"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const Logo: React.FC<LogoProps> = ({ className = "", size = 36, showWordmark = true }) => (
  <div className={`flex items-center gap-2.5 ${className}`}>
    <LogoMark size={size} />
    {showWordmark && (
      <div className="flex flex-col leading-none">
        <span
          className="text-[1.15rem] font-extrabold tracking-tight"
          style={{ fontFamily: "'Plus Jakarta Sans', Inter, sans-serif" }}
        >
          School<span className="so-gradient-text">OS</span>
        </span>
        <span className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.22em] opacity-65">
          School Operating System
        </span>
      </div>
    )}
  </div>
);


