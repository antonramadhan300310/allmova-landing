import React from "react";
import {
  ALLMOVA_MARK_LIME_PATHS,
  ALLMOVA_MARK_WHITE_PATHS,
} from "../brand";

type AllmovaMarkProps = {
  size: number;
  /** Awalan id gradien agar beberapa instance tidak bertabrakan. */
  idPrefix?: string;
  style?: React.CSSProperties;
};

/**
 * Mark ALLMOVA versi video: path dan gradien sama persis dengan
 * `src/components/AllmovaLogo.tsx` (tanpa bingkai tile).
 */
export const AllmovaMark: React.FC<AllmovaMarkProps> = ({
  size,
  idPrefix = "promo",
  style,
}) => {
  const limeId = `${idPrefix}-lime`;
  const whiteId = `${idPrefix}-white`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      style={{display: "block", ...style}}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={limeId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D5FF24" />
          <stop offset="100%" stopColor="#69D900" />
        </linearGradient>
        <linearGradient id={whiteId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#D9E0E2" />
        </linearGradient>
      </defs>
      <g transform="translate(21.26 56.96) scale(0.89425)">
        {ALLMOVA_MARK_LIME_PATHS.map((d) => (
          <path key={d} d={d} fill={`url(#${limeId})`} />
        ))}
        {ALLMOVA_MARK_WHITE_PATHS.map((d) => (
          <path key={d} d={d} fill={`url(#${whiteId})`} />
        ))}
      </g>
    </svg>
  );
};
