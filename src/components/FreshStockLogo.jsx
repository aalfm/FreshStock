"use client";

import { useId } from "react";

const SIZE_MAP = {
  sm: { icon: 28, title: "text-sm", subtitle: "text-[10px]" },
  md: { icon: 36, title: "text-base", subtitle: "text-[11px]" },
  lg: { icon: 44, title: "text-xl", subtitle: "text-xs" },
};

export default function FreshStockLogo({
  variant = "light",
  size = "md",
  showWordmark = true,
  subtitle = "",
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const dim = SIZE_MAP[size] || SIZE_MAP.md;
  const isDark = variant === "dark";

  const topId = `fs-top-${uid}`;
  const leftId = `fs-left-${uid}`;
  const rightId = `fs-right-${uid}`;
  const accentId = `fs-accent-${uid}`;

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={dim.icon}
        height={dim.icon}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          {/* Top diamond facet: fresh green -> lime */}
          <linearGradient id={topId} x1="22" y1="35" x2="98" y2="35" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDark ? "#6EE7B7" : "#35C98A"} />
            <stop offset="100%" stopColor="#B7E36A" />
          </linearGradient>

          {/* Left "F" facet: deep depth on light, bright emerald on dark */}
          <linearGradient id={leftId} x1="19" y1="39" x2="57.5" y2="93" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDark ? "#35C98A" : "#087F5B"} />
            <stop offset="100%" stopColor={isDark ? "#159B68" : "#064E3B"} />
          </linearGradient>

          {/* Right "S" facet: vibrant emerald -> fresh green / mint */}
          <linearGradient id={rightId} x1="62.5" y1="40" x2="101" y2="105" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDark ? "#DDF5E8" : "#35C98A"} />
            <stop offset="100%" stopColor={isDark ? "#6EE7B7" : "#087F5B"} />
          </linearGradient>

          {/* Lower S fold highlight */}
          <linearGradient id={accentId} x1="62.5" y1="95" x2="96" y2="85" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDark ? "#B7E36A" : "#159B68"} />
            <stop offset="100%" stopColor={isDark ? "#6EE7B7" : "#35C98A"} />
          </linearGradient>
        </defs>

        {/* Top Lid (Diamond Plane) */}
        <path
          d="M58.3 13.5C59.4 12.9 60.6 12.9 61.7 13.5L97.5 34.1C98.8 34.8 98.8 36.2 97.5 36.9L61.7 57.5C60.6 58.1 59.4 58.1 58.3 57.5L22.5 36.9C21.2 36.2 21.2 34.8 22.5 34.1L58.3 13.5Z"
          fill={`url(#${topId})`}
        />

        {/* Left Face ("F" Monogram) */}
        <path
          d="M19 41.2C19 39.7 20.6 38.8 21.9 39.5L56.1 59.3C57 59.8 57.5 60.7 57.5 61.7V71.4C57.5 72.7 56.1 73.5 55 72.8L32.9 60V66.8L50.8 77.1C51.6 77.6 52.1 78.4 52.1 79.4V87.3C52.1 88.6 50.7 89.4 49.6 88.7L32.9 79V91.5C32.9 92.8 31.4 93.6 30.3 92.8L20.8 86C19.7 85.2 19 83.9 19 82.5V41.2Z"
          fill={`url(#${leftId})`}
        />

        {/* Right Face ("S" Monogram) */}
        <path
          d="M62.5 61.7C62.5 60.7 63 59.8 63.9 59.3L98.1 39.5C99.4 38.8 101 39.7 101 41.2V48.8C101 49.8 100.5 50.7 99.6 51.2L76 64.9V71.4L98.6 58.3C99.8 57.6 101 58.5 101 59.9V78.8C101 80.7 100 82.5 98.4 83.5L96.4 84.7L64.6 103.1C63.4 103.8 62.5 102.9 62.5 101.6V95.7C62.5 94.7 63 93.8 63.9 93.3L87.5 79.7V73.2L64.9 86.3C63.7 87 62.5 86.1 62.5 84.7V61.7Z"
          fill={`url(#${rightId})`}
        />

        {/* Subtle Lower S Fold Facet for Isometric Depth */}
        <path
          d="M62.5 95.7C62.5 94.7 63 93.8 63.9 93.3L87.5 79.7V90L65.1 102.9C63.8 103.7 62.5 102.8 62.5 101.3V95.7Z"
          fill={`url(#${accentId})`}
          opacity={isDark ? "0.9" : "0.85"}
        />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-bold tracking-[-0.025em] ${dim.title} ${
              isDark ? "text-white" : "text-[#172B24]"
            }`}
          >
            Fresh
            <span className={isDark ? "text-[#B7E36A]" : "text-[#159B68]"}>
              Stock
            </span>
          </span>
          {subtitle && (
            <span
              className={`mt-0.5 font-medium tracking-[0.01em] ${dim.subtitle} ${
                isDark ? "text-[#A8D5BF]" : "text-[#718078]"
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
