"use client";

import { useState } from "react";
import FreshStockLogo from "./FreshStockLogo";

export default function ProductImage({
  src,
  alt,
  category = "",
  unit = "",
  aspectClass = "aspect-[4/3]",
  className = "",
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showFallback = !src || failedSrc === src;

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#EEF5F0] ${aspectClass} ${className}`}
    >
      {showFallback ? (
        <div className="flex h-full w-full flex-col items-center justify-center px-4 text-center">
          <FreshStockLogo variant="light" size="sm" showWordmark={false} />
          {category && (
            <span className="mt-2.5 text-[11px] font-semibold text-[#087F5B]">
              {category}
            </span>
          )}
          {unit && (
            <span className="mt-0.5 text-[11px] text-[#718078]">
              Satuan: {unit}
            </span>
          )}
        </div>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={src}
          alt={alt}
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      )}
    </div>
  );
}
