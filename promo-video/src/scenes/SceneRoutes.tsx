import React from "react";
import {
  AbsoluteFill,
  Img,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {PhoneMockup} from "../components/PhoneMockup";
import {TitleBlock} from "../components/TitleBlock";
import {COLORS, FONT_STACK} from "../theme";

const SCREEN_WIDTH = 456;
const OUTER_WIDTH = SCREEN_WIDTH + 26;
const LEFT = (1080 - OUTER_WIDTH) / 2;

/** Scene 3 — Geser layar ke rute kurasi + notifikasi arah smartwatch. */
export const SceneRoutes: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const slide = spring({frame: frame - 14, fps, config: {damping: 20, mass: 1, stiffness: 82}});
  const card = spring({frame: frame - 30, fps, config: {damping: 15, mass: 0.8, stiffness: 100}});
  const blink = (Math.sin(frame / 6) + 1) / 2;

  // Mockup melanjutkan pose akhir scene sebelumnya supaya transisi tidak "lompat".
  const rotateY = -7 + Math.sin(frame / 36) * 1.4;
  const translateY = Math.sin(frame / 26) * 6;

  return (
    <AbsoluteFill>
      <TitleBlock
        lines={[{text: "Anti Nyasar di"}, {text: "Jalur Baru."}]}
        sub="Rute Kurasi & Penunjuk Arah ke Smartwatch"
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
            "radial-gradient(closest-side, rgba(163,230,53,0.20), rgba(163,230,53,0.04) 58%, transparent 76%)",
          opacity: 0.95,
        }}
      />

      <PhoneMockup
        width={SCREEN_WIDTH}
        left={LEFT}
        top={566}
        style={{
          transform: `perspective(1700px) translateY(${translateY}px) rotateY(${rotateY}deg)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            width: "200%",
            height: "100%",
            transform: `translateX(${-50 * slide}%)`,
          }}
        >
          <Img
            src={staticFile("screenshots/1-record.png")}
            style={{width: "50%", height: "100%", objectFit: "cover", display: "block"}}
          />
          <Img
            src={staticFile("screenshots/2-routes-hike.png")}
            style={{width: "50%", height: "100%", objectFit: "cover", display: "block"}}
          />
        </div>
      </PhoneMockup>

      <div
        style={{
          position: "absolute",
          left: 78,
          top: 700,
          width: 438,
          padding: "24px 28px 26px",
          borderRadius: 32,
          background: "linear-gradient(158deg, rgba(30,30,33,0.97), rgba(12,12,14,0.97))",
          border: "1px solid rgba(255,255,255,0.13)",
          boxShadow: "0 30px 64px rgba(0,0,0,0.62), inset 0 0 0 1px rgba(255,255,255,0.03)",
          fontFamily: FONT_STACK,
          opacity: Math.min(1, Math.max(0, card)),
          transform: `translateY(${(1 - card) * -190}px) rotate(${-5 + card * 3.4}deg)`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              background: COLORS.lime,
              opacity: 0.5 + blink * 0.5,
            }}
          />
          <span
            style={{
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.2em",
              color: "rgba(163,230,53,0.9)",
            }}
          >
            SMARTWATCH
          </span>
        </div>
        <div style={{display: "flex", alignItems: "center", gap: 18}}>
          <div
            style={{
              width: 74,
              height: 74,
              borderRadius: 22,
              background: "rgba(163,230,53,0.14)",
              border: "1px solid rgba(163,230,53,0.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <path
                d="M11 29V15a4 4 0 0 1 4-4h13"
                stroke={COLORS.lime}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M22 5.5 28.5 11 22 16.5"
                stroke={COLORS.lime}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div style={{display: "flex", flexDirection: "column", gap: 6}}>
            <div
              style={{
                fontSize: 40,
                fontWeight: 800,
                color: COLORS.white,
                letterSpacing: "-0.03em",
                lineHeight: 1,
              }}
            >
              150m
            </div>
            <div
              style={{
                fontSize: 26,
                fontWeight: 600,
                color: COLORS.muted,
                letterSpacing: "-0.01em",
              }}
            >
              Belok Kanan
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
