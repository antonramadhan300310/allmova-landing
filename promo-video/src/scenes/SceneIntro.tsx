import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {PhoneMockup} from "../components/PhoneMockup";
import {TitleBlock} from "../components/TitleBlock";
import {COLORS, FONT_STACK, SPRING} from "../theme";

const SCREEN_WIDTH = 456;
const OUTER_WIDTH = SCREEN_WIDTH + 26;
const LEFT = (1080 - OUTER_WIDTH) / 2;

/** Scene 2 — Perkenalan ALLMOVA + layar Record & badge Live Beacon. */
export const SceneIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const enter = spring({frame: frame - 6, fps, config: {damping: 15, mass: 0.95, stiffness: 85}});
  const opacity = interpolate(frame, [4, 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const badge = spring({frame: frame - 30, fps, config: SPRING.snappy});
  const blink = (Math.sin(frame / 7) + 1) / 2;

  const rotateY = interpolate(enter, [0, 1], [34, -8]) + Math.sin(frame / 34) * 1.6;
  const rotateX = interpolate(enter, [0, 1], [9, 0]);
  const scale = interpolate(enter, [0, 1], [0.84, 1]);
  const translateY = interpolate(enter, [0, 1], [130, 0]) + Math.sin(frame / 24) * 7;

  return (
    <AbsoluteFill>
      <TitleBlock
        lines={[{text: "Kenalan sama"}, {text: "ALLMOVA."}]}
        sub={"GPS Akurat + Live Beacon\nGratis untuk Keluarga"}
      />

      <div
        style={{
          position: "absolute",
          left: LEFT - 140,
          top: 640,
          width: OUTER_WIDTH + 280,
          height: 860,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(163,230,53,0.22), rgba(163,230,53,0.05) 58%, transparent 76%)",
          opacity: Math.max(0, enter) * 0.95,
        }}
      />

      <PhoneMockup
        width={SCREEN_WIDTH}
        left={LEFT}
        top={566}
        screen="screenshots/1-record.png"
        style={{
          opacity,
          transform: `perspective(1700px) translateY(${translateY}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${scale})`,
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 522,
          right: 62,
          transform: `translateX(${(1 - badge) * 64}px)`,
          opacity: Math.min(1, Math.max(0, badge)),
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "14px 26px",
          borderRadius: 999,
          border: "1px solid rgba(163,230,53,0.55)",
          background: "rgba(163,230,53,0.10)",
          boxShadow: "0 14px 38px rgba(163,230,53,0.18)",
          fontFamily: FONT_STACK,
        }}
      >
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: 999,
            background: COLORS.lime,
            opacity: 0.45 + blink * 0.55,
            transform: `scale(${0.82 + blink * 0.22})`,
            boxShadow: `0 0 ${10 + blink * 16}px rgba(163,230,53,${0.4 + blink * 0.5})`,
          }}
        />
        <span
          style={{
            fontSize: 26,
            fontWeight: 800,
            letterSpacing: "0.11em",
            color: COLORS.lime,
          }}
        >
          LIVE BEACON GRATIS
        </span>
      </div>
    </AbsoluteFill>
  );
};
