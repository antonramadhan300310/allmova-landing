import Link from "next/link";
import {
  ALLMOVA_CHARCOAL,
  ALLMOVA_LIME_BRIGHT,
  ALLMOVA_LIME_DEEP,
  ALLMOVA_MARK_CONTENT,
  ALLMOVA_MARK_LIME_PATHS,
  ALLMOVA_MARK_VIEWBOX,
  ALLMOVA_MARK_WHITE_PATHS,
  ALLMOVA_WHITE,
  ALLMOVA_WHITE_SHADE,
  ALLMOVA_WORDMARK,
} from "@/lib/allmovaBrand";

type MarkProps = {
  className?: string;
  /** Latar charcoal membulat + ruang kanvas 512 × 512 (favicon/ikon aplikasi). */
  tile?: boolean;
  /** Penanda unik agar id gradien tidak bentrok saat beberapa logo tampil. */
  idPrefix?: string;
};

function MarkDefs({ limeId, whiteId }: { limeId: string; whiteId: string }) {
  return (
    <defs>
      <linearGradient id={limeId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={ALLMOVA_LIME_BRIGHT} />
        <stop offset="100%" stopColor={ALLMOVA_LIME_DEEP} />
      </linearGradient>
      <linearGradient id={whiteId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={ALLMOVA_WHITE} />
        <stop offset="100%" stopColor={ALLMOVA_WHITE_SHADE} />
      </linearGradient>
    </defs>
  );
}

function MarkPaths({ limeId, whiteId }: { limeId: string; whiteId: string }) {
  return (
    <>
      {ALLMOVA_MARK_LIME_PATHS.map((d) => (
        <path key={d} d={d} fill={`url(#${limeId})`} />
      ))}
      {ALLMOVA_MARK_WHITE_PATHS.map((d) => (
        <path key={d} d={d} fill={`url(#${whiteId})`} />
      ))}
    </>
  );
}

export function AllmovaMark({
  className = "h-7 w-auto",
  tile = false,
  idPrefix = "allmova",
}: MarkProps) {
  const limeId = `${idPrefix}-lime`;
  const whiteId = `${idPrefix}-white`;
  const { x, y, width, height } = ALLMOVA_MARK_CONTENT;

  if (tile) {
    const offsetX = (ALLMOVA_MARK_VIEWBOX - width) / 2;
    const offsetY = (ALLMOVA_MARK_VIEWBOX - height) / 2;
    return (
      <svg
        viewBox={`0 0 ${ALLMOVA_MARK_VIEWBOX} ${ALLMOVA_MARK_VIEWBOX}`}
        role="img"
        aria-label="ALLMOVA"
        className={className}
        xmlns="http://www.w3.org/2000/svg"
      >
        <MarkDefs limeId={limeId} whiteId={whiteId} />
        <rect
          width={ALLMOVA_MARK_VIEWBOX}
          height={ALLMOVA_MARK_VIEWBOX}
          rx="112"
          fill={ALLMOVA_CHARCOAL}
        />
        <svg
          x={offsetX}
          y={offsetY}
          width={width}
          height={height}
          viewBox={`${x} ${y} ${width} ${height}`}
        >
          <MarkPaths limeId={limeId} whiteId={whiteId} />
        </svg>
      </svg>
    );
  }

  return (
    <svg
      viewBox={`${x} ${y} ${width} ${height}`}
      role="img"
      aria-label="ALLMOVA"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <MarkDefs limeId={limeId} whiteId={whiteId} />
      <MarkPaths limeId={limeId} whiteId={whiteId} />
    </svg>
  );
}

type LogoProps = {
  className?: string;
  /** Tampilkan wordmark ΛLLMOVA di samping ikon. */
  withWordmark?: boolean;
  size?: "sm" | "md";
  /** Tujuan tautan logo. Halaman di luar landing page memakai "/". */
  href?: string;
  idPrefix?: string;
};

export function AllmovaLogo({
  className = "",
  withWordmark = true,
  size = "md",
  href = "#top",
  idPrefix = "allmova-logo",
}: LogoProps) {
  const markSize = size === "sm" ? "h-6 w-auto" : "h-8 w-auto";
  const textSize = size === "sm" ? "text-[15px]" : "text-[17px]";

  return (
    <Link
      href={href}
      aria-label="ALLMOVA — kembali ke beranda"
      className={`group inline-flex items-center gap-2.5 ${className}`}
    >
      <AllmovaMark className={`${markSize} shrink-0`} idPrefix={idPrefix} />
      {withWordmark && (
        <span
          className={`${textSize} font-extrabold leading-none tracking-[0.12em] text-white`}
          style={{ transform: "skewX(-8deg)" }}
        >
          {ALLMOVA_WORDMARK}
        </span>
      )}
    </Link>
  );
}
