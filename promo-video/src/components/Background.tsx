import React from "react";
import {AbsoluteFill, useCurrentFrame} from "remotion";
import {COLORS} from "../theme";

/**
 * Latar global: gelap #0A0A0A, glow radial hijau limau, grid halus yang
 * bergeser pelan, dan vignette agar teks tetap terbaca.
 */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const drift = (frame * 0.4) % 96;
  const glowY = 44 + Math.sin(frame / 110) * 3;

  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg, overflow: "hidden"}}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(980px 980px at 50% ${glowY}%, rgba(163,230,53,0.14), transparent 62%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(760px 760px at 22% 78%, rgba(105,217,0,0.11), transparent 66%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: -120,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
          backgroundSize: "96px 96px",
          transform: `translateY(${drift}px)`,
          maskImage: "radial-gradient(circle at 50% 44%, black 8%, transparent 74%)",
          WebkitMaskImage: "radial-gradient(circle at 50% 44%, black 8%, transparent 74%)",
          opacity: 0.7,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(125% 90% at 50% 46%, transparent 38%, rgba(0,0,0,0.78) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
