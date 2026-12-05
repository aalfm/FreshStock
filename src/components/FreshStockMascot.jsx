"use client";

import { useId } from "react";

const SIZE_CLASSES = {
  sm: "max-w-[168px] p-1",
  md: "max-w-[270px] p-2",
  hero: "max-w-[330px] p-2 sm:max-w-[420px] sm:p-3 lg:max-w-[480px]",
};

const GROCERY_DROP_STARTS = [27, 31.5, 36, 40.5, 45];

function buildGroceryDropCss(index, startPct) {
  const num = index + 1;
  const appear = startPct + 2.5;
  const land = startPct + 5.5;
  const rebound = startPct + 7.5;
  const settled = startPct + 9.5;
  return `
    @keyframes fsCartDrop${num} {
      0%, ${startPct}%, 93.5%, 100% {
        opacity: 0;
        transform: translate3d(0, -58px, 0) scale(0.88);
      }
      ${appear}% {
        opacity: 1;
        transform: translate3d(0, -48px, 0) scale(0.95);
      }
      ${land}% {
        opacity: 1;
        transform: translate3d(0, 5px, 0) scaleX(1.04) scaleY(0.94);
      }
      ${rebound}% {
        opacity: 1;
        transform: translate3d(0, -2px, 0) scale(1);
      }
      ${settled}%, 62%, 74%, 86%, 92% {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
      }
      68%, 80% {
        opacity: 1;
        transform: translate3d(0, -2.5px, 0) scale(1);
      }
    }
    svg.fs-cart-svg .fs-cart-grocery-${num} {
      animation: fsCartDrop${num} 8.5s ease-in-out 0s infinite;
    }
  `;
}

const MASCOT_SEQUENCE_CSS = `
  @keyframes fsCartWalker {
    0% {
      opacity: 1;
      transform: translate3d(-86px, 0, 0);
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    26%, 62% {
      opacity: 1;
      transform: translate3d(0px, 0, 0);
      animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1);
    }
    90% {
      opacity: 1;
      transform: translate3d(86px, 0, 0);
      animation-timing-function: ease-out;
    }
    93% {
      opacity: 0;
      transform: translate3d(92px, 0, 0);
      animation-timing-function: linear;
    }
    94.5% {
      opacity: 0;
      transform: translate3d(-92px, 0, 0);
      animation-timing-function: ease-out;
    }
    100% {
      opacity: 1;
      transform: translate3d(-86px, 0, 0);
    }
  }

  @keyframes fsCartBody {
    0%, 27%, 35%, 39.5%, 44%, 48.5%, 53.5%, 62%, 90%, 100% {
      transform: translate3d(0, 0, 0) rotate(0deg);
    }
    6%, 18% {
      transform: translate3d(0, -3.5px, 0) rotate(1.3deg);
    }
    12% {
      transform: translate3d(0, 0, 0) rotate(0.5deg);
    }
    24.5% {
      transform: translate3d(0, 1px, 0) rotate(-1.5deg);
    }
    33% {
      transform: translate3d(0, 2.8px, 0) rotate(-0.6deg);
    }
    37.5% {
      transform: translate3d(0, 2.8px, 0) rotate(-0.3deg);
    }
    42% {
      transform: translate3d(0, 3.2px, 0) rotate(0deg);
    }
    46.5% {
      transform: translate3d(0, 2.8px, 0) rotate(0.4deg);
    }
    51% {
      transform: translate3d(0, 3px, 0) rotate(0.7deg);
    }
    57% {
      transform: translate3d(0, -6.5px, 0) rotate(1.6deg);
    }
    60% {
      transform: translate3d(0, 0.8px, 0) rotate(-0.4deg);
    }
    68%, 80% {
      transform: translate3d(0, -3.5px, 0) rotate(1.4deg);
    }
    74%, 86% {
      transform: translate3d(0, 0, 0) rotate(0.4deg);
    }
  }

  @keyframes fsCartShadow {
    0%, 27%, 35%, 39.5%, 44%, 48.5%, 53.5%, 62%, 90%, 100% {
      opacity: 0.92;
      transform: scaleX(1);
    }
    6%, 18%, 68%, 80% {
      opacity: 0.78;
      transform: scaleX(0.95);
    }
    33%, 37.5%, 42%, 46.5%, 51% {
      opacity: 0.98;
      transform: scaleX(1.03);
    }
    57% {
      opacity: 0.68;
      transform: scaleX(0.9);
    }
  }

  @keyframes fsCartWheel {
    0% {
      transform: rotate(0deg);
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    26%, 62% {
      transform: rotate(280deg);
      animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1);
    }
    90% {
      transform: rotate(560deg);
      animation-timing-function: ease-out;
    }
    93% {
      transform: rotate(580deg);
      animation-timing-function: linear;
    }
    94.5% {
      transform: rotate(-20deg);
      animation-timing-function: ease-out;
    }
    100% {
      transform: rotate(0deg);
    }
  }

  @keyframes fsCartEyeBlink {
    0%, 25%, 29%, 57%, 61%, 100% {
      transform: scaleY(1);
    }
    27%, 59% {
      transform: scaleY(0.1);
    }
  }

  @keyframes fsCartSparkle {
    0%, 52% {
      opacity: 0;
      transform: scale(0.55) rotate(-8deg);
    }
    56% {
      opacity: 1;
      transform: scale(1) rotate(0deg);
    }
    61% {
      opacity: 0.95;
      transform: scale(0.96) rotate(4deg);
    }
    66%, 100% {
      opacity: 0;
      transform: scale(0.6) rotate(8deg);
    }
  }

  svg.fs-cart-svg .fs-cart-walker {
    animation: fsCartWalker 8.5s linear 0s infinite;
  }

  svg.fs-cart-svg .fs-cart-body {
    transform-box: view-box;
    transform-origin: 266px 262px;
    animation: fsCartBody 8.5s ease-in-out 0s infinite;
  }

  svg.fs-cart-svg .fs-cart-shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: fsCartShadow 8.5s ease-in-out 0s infinite;
  }

  svg.fs-cart-svg .fs-cart-wheel {
    transform-box: fill-box;
    transform-origin: center;
    animation: fsCartWheel 8.5s linear 0s infinite;
  }

  svg.fs-cart-svg .fs-cart-grocery {
    transform-box: fill-box;
    transform-origin: center bottom;
  }

  ${GROCERY_DROP_STARTS.map((start, idx) => buildGroceryDropCss(idx, start)).join("\n")}

  svg.fs-cart-svg .fs-cart-eye {
    transform-box: fill-box;
    transform-origin: center;
    animation: fsCartEyeBlink 8.5s ease-in-out 0s infinite;
  }

  svg.fs-cart-svg .fs-cart-sparkle {
    transform-box: fill-box;
    transform-origin: center;
    animation: fsCartSparkle 8.5s ease-in-out 0s infinite;
  }

  .fs-cart-static svg.fs-cart-svg .fs-cart-walker,
  .fs-cart-static svg.fs-cart-svg .fs-cart-body,
  .fs-cart-static svg.fs-cart-svg .fs-cart-shadow,
  .fs-cart-static svg.fs-cart-svg .fs-cart-wheel,
  .fs-cart-static svg.fs-cart-svg .fs-cart-grocery,
  .fs-cart-static svg.fs-cart-svg .fs-cart-eye,
  .fs-cart-static svg.fs-cart-svg .fs-cart-sparkle {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }

  @media (prefers-reduced-motion: reduce) {
    svg.fs-cart-svg .fs-cart-walker,
    svg.fs-cart-svg .fs-cart-body,
    svg.fs-cart-svg .fs-cart-shadow,
    svg.fs-cart-svg .fs-cart-wheel,
    svg.fs-cart-svg .fs-cart-grocery,
    svg.fs-cart-svg .fs-cart-eye,
    svg.fs-cart-svg .fs-cart-sparkle {
      animation: none !important;
      opacity: 1 !important;
      transform: none !important;
    }
  }
`;

export default function FreshStockMascot({
  size = "hero",
  animated = true,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `fs-mascot-body-${uid}`;
  const innerGradId = `fs-mascot-inner-${uid}`;
  const milkGradId = `fs-mascot-milk-${uid}`;
  const juiceGradId = `fs-mascot-juice-${uid}`;

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.hero;
  const animRootClass = animated ? "" : "fs-cart-static";

  return (
    <div
      className={`relative mx-auto flex w-full items-center justify-center select-none ${sizeClass} ${animRootClass} ${className}`}
      role="img"
      aria-label="Maskot keranjang belanja FreshStock yang ramah berjalan, terisi sayuran segar, roti, botol susu, jus jeruk, dan camilan, lalu berjalan kembali"
    >
      <svg
        viewBox="0 0 540 375"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="fs-cart-svg block h-auto w-full"
      >
        <defs>
          <style type="text/css">{MASCOT_SEQUENCE_CSS}</style>
          <linearGradient
            id={bodyGradId}
            x1="210"
            y1="140"
            x2="335"
            y2="255"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#20B478" />
            <stop offset="55%" stopColor="#159B68" />
            <stop offset="100%" stopColor="#087F5B" />
          </linearGradient>
          <linearGradient
            id={innerGradId}
            x1="265"
            y1="120"
            x2="265"
            y2="164"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#064E3B" />
            <stop offset="100%" stopColor="#087F5B" />
          </linearGradient>
          <linearGradient
            id={milkGradId}
            x1="0"
            y1="0"
            x2="0"
            y2="96"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#EAF4EE" />
          </linearGradient>
          <linearGradient
            id={juiceGradId}
            x1="0"
            y1="18"
            x2="0"
            y2="86"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#E68612" />
          </linearGradient>
        </defs>

        {/* Subtle Mint Organic Stage Backdrop */}
        <path
          d="M72 228C62 162 96 96 178 80C244 67 316 68 386 92C448 113 482 174 468 238C454 300 376 340 274 342C168 344 82 292 72 228Z"
          fill="#E8F6EE"
        />

        {/* Minimal Clean Ground Track */}
        <line
          x1="76"
          y1="328"
          x2="464"
          y2="328"
          stroke="#D5E8DC"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Centered Stage Offset so Walk Left/Right & Drop Stay Inside ViewBox */}
        <g transform="translate(30, 32)">
          <g className="fs-cart-walker">
            {/* Ground Contact Shadow */}
            <ellipse
              cx="266"
              cy="300"
              rx="112"
              ry="7.5"
              fill="#CFE4D7"
              className="fs-cart-shadow"
            />

            {/* Animated FreshStock Shopping Cart Mascot Rig */}
            <g className="fs-cart-body">
              {/* Handlebar & Rear Frame */}
              <path
                d="M112 114H136C143 114 148 118 150 125L176 246C178 256 186 262 196 262H352"
                stroke="#064E3B"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Ergonomic Emerald + Lime Handle Grip */}
              <rect
                x="92"
                y="106"
                width="34"
                height="15"
                rx="7.5"
                fill="#159B68"
                stroke="#064E3B"
                strokeWidth="3"
              />
              <path
                d="M99 111H116"
                stroke="#B7E36A"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Top Open Basket Rim / Inner Cavity Behind Groceries */}
              <path
                d="M150 139C150 132 156 127 164 127H374C382 127 388 133 386 141L381 158H154L150 139Z"
                fill={`url(#${innerGradId})`}
                stroke="#064E3B"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />

              {/* Fresh Grocery Products (drop in sequentially after initial walk) */}
              {/* 1. Fresh Leafy Vegetables */}
              <g transform="translate(160, 74)">
                <g className="fs-cart-grocery fs-cart-grocery-1">
                  <path
                    d="M25 68C10 60 4 40 12 24C18 12 31 8 37 18C45 8 58 14 55 31C52 47 42 63 25 68Z"
                    fill="#B7E36A"
                    stroke="#064E3B"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M29 66C21 51 23 30 35 18C45 10 59 18 55 36C51 52 39 62 29 66Z"
                    fill="#159B68"
                    stroke="#064E3B"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M30 65C33 47 37 33 43 23"
                    stroke="#DDF5E8"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </g>
              </g>

              {/* 2. Artisan Bread Loaf */}
              <g transform="translate(202, 62)">
                <g className="fs-cart-grocery fs-cart-grocery-2">
                  <path
                    d="M10 35C10 17 24 6 40 6C56 6 66 18 64 36L58 84C57 90 52 94 45 94H21C15 94 11 89 10 83V35Z"
                    fill="#EAA64A"
                    stroke="#7F4912"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M18 32C18 20 28 13 40 13C50 13 58 19 58 31"
                    stroke="#F7D89E"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <path
                    d="M25 33L42 25M24 47L44 38M25 61L42 53"
                    stroke="#FEF4DF"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </g>
              </g>

              {/* 3. Dairy Milk Bottle (center tall bottle) */}
              <g transform="translate(254, 48)">
                <g className="fs-cart-grocery fs-cart-grocery-3">
                  <path
                    d="M16 14H34L36 28C43 34 46 42 46 52V102C46 107 42 111 37 111H13C8 111 4 107 4 102V52C4 42 7 34 14 28L16 14Z"
                    fill={`url(#${milkGradId})`}
                    stroke="#064E3B"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <rect
                    x="13"
                    y="4"
                    width="24"
                    height="12"
                    rx="4"
                    fill="#087F5B"
                    stroke="#064E3B"
                    strokeWidth="2.2"
                  />
                  <rect x="6" y="54" width="38" height="32" rx="3" fill="#DDF5E8" />
                  <rect x="11" y="63" width="28" height="6" rx="2" fill="#159B68" />
                  <rect x="15" y="74" width="20" height="4" rx="2" fill="#B7E36A" />
                </g>
              </g>

              {/* 4. Orange Juice Bottle */}
              <g transform="translate(300, 68)">
                <g className="fs-cart-grocery fs-cart-grocery-4">
                  <path
                    d="M14 14H30L33 27C39 32 42 39 42 48V90C42 95 38 98 33 98H11C6 98 2 95 2 90V48C2 39 5 32 11 27L14 14Z"
                    fill="#FFFDF7"
                    stroke="#064E3B"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M4.5 47C4.5 40 7 34 12 29H32C37 34 39.5 40 39.5 47V89C39.5 92.5 36.5 95.5 33 95.5H11C7.5 95.5 4.5 92.5 4.5 89V47Z"
                    fill={`url(#${juiceGradId})`}
                  />
                  <rect
                    x="12"
                    y="5"
                    width="20"
                    height="10"
                    rx="3"
                    fill="#159B68"
                    stroke="#064E3B"
                    strokeWidth="2.2"
                  />
                  <rect x="6" y="52" width="32" height="26" rx="3" fill="#FFFDF7" />
                  <circle cx="22" cy="65" r="6" fill="#F59E0B" />
                  <path
                    d="M22 58C25 56 28 57 27 60"
                    stroke="#159B68"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </g>
              </g>

              {/* 5. Packaged Snack Pouch */}
              <g transform="translate(332, 86)">
                <g className="fs-cart-grocery fs-cart-grocery-5">
                  <path
                    d="M6 10C6 6 9 4 13 4H43C47 4 50 6 50 10L53 74C53 79 49 82 44 82H12C7 82 3 79 3 74L6 10Z"
                    fill="#E3C391"
                    stroke="#064E3B"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M9 16H47"
                    stroke="#B9925B"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <rect x="10" y="27" width="36" height="28" rx="4" fill="#FFFFFF" />
                  <rect x="15" y="35" width="26" height="6" rx="2" fill="#159B68" />
                  <rect x="18" y="45" width="20" height="4" rx="2" fill="#B7E36A" />
                </g>
              </g>

              {/* Main Sculpted Emerald Cart Character Shell */}
              <path
                d="M148 140H388C395 140 399 147 397 154L373 230C370 239 362 245 352 245H182C172 245 164 239 161 229L143 149C142 144 144 140 148 140Z"
                fill={`url(#${bodyGradId})`}
                stroke="#064E3B"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              {/* Subtle Top Rim Specular Edge */}
              <path
                d="M156 147H386"
                stroke="#DDF5E8"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.7"
              />

              {/* Sculpted Side Cart Ribs (recognizable shopping cart texture) */}
              <path
                d="M167 174L174 218M181 174L187 218"
                stroke="#064E3B"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.24"
              />
              <path
                d="M372 174L361 218M358 174L348 218"
                stroke="#064E3B"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.24"
              />
              {/* Bottom Accent Trim */}
              <path
                d="M188 232H348"
                stroke="#B7E36A"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.65"
              />

              {/* Integrated Expressive Mascot Face on Front of Cart */}
              {/* Subtle Lime Cheek Glows */}
              <ellipse
                cx="222"
                cy="202"
                rx="8.5"
                ry="4.5"
                fill="#B7E36A"
                opacity="0.55"
              />
              <ellipse
                cx="324"
                cy="202"
                rx="8.5"
                ry="4.5"
                fill="#B7E36A"
                opacity="0.55"
              />

              {/* Left Expressive Eye */}
              <g transform="translate(242, 184)">
                <g className="fs-cart-eye">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="11"
                    ry="13"
                    fill="#FFFFFF"
                    stroke="#064E3B"
                    strokeWidth="2.8"
                  />
                  <circle cx="1.5" cy="1" r="6.4" fill="#064E3B" />
                  <circle cx="-1" cy="-2" r="2.2" fill="#FFFFFF" />
                  <circle cx="3.5" cy="3" r="1" fill="#DDF5E8" />
                </g>
              </g>

              {/* Right Expressive Eye */}
              <g transform="translate(304, 184)">
                <g className="fs-cart-eye">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="11"
                    ry="13"
                    fill="#FFFFFF"
                    stroke="#064E3B"
                    strokeWidth="2.8"
                  />
                  <circle cx="-1.5" cy="1" r="6.4" fill="#064E3B" />
                  <circle cx="-3.5" cy="-2" r="2.2" fill="#FFFFFF" />
                  <circle cx="1.5" cy="3" r="1" fill="#DDF5E8" />
                </g>
              </g>

              {/* Subtle Friendly Mascot Smile */}
              <path
                d="M259 203C267 213 279 213 287 203"
                stroke="#FFFFFF"
                strokeWidth="3.6"
                strokeLinecap="round"
              />

              {/* Wheel Connectors */}
              <path
                d="M196 262L194 275M336 262L336 275"
                stroke="#064E3B"
                strokeWidth="4.2"
                strokeLinecap="round"
              />

              {/* Back Wheel */}
              <g transform="translate(194, 276)">
                <g className="fs-cart-wheel">
                  <circle cx="0" cy="0" r="18" fill="#064E3B" />
                  <circle cx="0" cy="0" r="11" fill="#DDF5E8" />
                  <path
                    d="M0 -9V9M-8 4.5L8 -4.5M-8 -4.5L8 4.5"
                    stroke="#087F5B"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle cx="0" cy="0" r="4.2" fill="#159B68" />
                </g>
              </g>

              {/* Front Wheel */}
              <g transform="translate(336, 276)">
                <g className="fs-cart-wheel">
                  <circle cx="0" cy="0" r="18" fill="#064E3B" />
                  <circle cx="0" cy="0" r="11" fill="#DDF5E8" />
                  <path
                    d="M0 -9V9M-8 4.5L8 -4.5M-8 -4.5L8 4.5"
                    stroke="#087F5B"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle cx="0" cy="0" r="4.2" fill="#159B68" />
                </g>
              </g>

              {/* Occasional Brand Sparkle Highlight (safe margin inside viewBox) */}
              <g transform="translate(396, 76)">
                <g className="fs-cart-sparkle">
                  <path
                    d="M0 -12L3.2 -3.2L12 0L3.2 3.2L0 12L-3.2 3.2L-12 0L-3.2 -3.2Z"
                    fill="#159B68"
                  />
                  <path
                    d="M-20 14L-17.8 19.2L-12.5 21.5L-17.8 23.8L-20 29L-22.2 23.8L-27.5 21.5L-22.2 19.2Z"
                    fill="#B7E36A"
                  />
                </g>
              </g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
