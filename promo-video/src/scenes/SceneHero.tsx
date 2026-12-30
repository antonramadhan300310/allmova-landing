import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {PhoneMockup} from "../components/PhoneMockup";
import {TitleBlock} from "../components/TitleBlock";

const SCREEN_WIDTH = 456;
const OUTER_WIDTH = SCREEN_WIDTH + 26;
const LEFT = (1080 - OUTER_WIDTH) / 2;

/** Scene 4 — Hero: 3D Flyover & poster aktivitas dengan zoom + kilau limau. */
export const SceneHero: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const enter = spring({frame: frame - 2, fps, config: {damping: 17, mass: 1, stiffness: 82}});
  const zoom = interpolate(frame, [0, 150], [1.04, 1.19], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateRight: "clamp",
  });
  const panY = interpolate(frame, [0, 150], [0, -54], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateRight: "clamp",
  });
  const sweep = interpolate(frame, [16, 118], [-820, 900], {
    easing: Easing.inOut(Easing.quad),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Geometri awal disamakan dengan scene sebelumnya agar transisi silang mulus,
  // lalu kamera mendorong pelan ke dalam selama 5 detik.
  const push = interpolate(frame, [0, 150], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateRight: "clamp",
  });
  const rotateY = -7 - push * 5 + Math.sin(frame / 42) * 1.8;
  const rotateX = 1;
  const scale = 1 + push * 0.03;
  const translateY = push * -18;

  return (
    <AbsoluteFill>
      <TitleBlock
        lines={[{text: "Pamerin Rute"}, {text: "Lebih Keren."}]}
        sub="3D Flyover & Poster Aktivitas Otomatis"
      />

      <div
        style={{
          position: "absolute",
          left: LEFT - 150,
          top: 620,
          width: OUTER_WIDTH + 300,
          height: 940,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(163,230,53,0.26), rgba(163,230,53,0.05) 58%, transparent 78%)",
          opacity: Math.max(0, enter),
        }}
      />

      <PhoneMockup
        width={SCREEN_WIDTH}
        left={LEFT}
        top={566}
        style={{
          transform: `perspective(1700px) translateY(${translateY}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${scale})`,
        }}
      >
        <div style={{position: "absolute", inset: 0, overflow: "hidden", background: "#000"}}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              transform: `scale(${zoom}) translateY(${panY}px)`,
              transformOrigin: "50% 42%",
            }}
          >
            <Img
              src={staticFile("screenshots/3-poster-3d.png")}
              style={{width: "100%", height: "100%", objectFit: "cover", display: "block"}}
            />
          </div>
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: -140,
              width: 260,
              transform: `rotate(14deg) translateX(${sweep}px)`,
              background:
                "linear-gradient(90deg, rgba(163,230,53,0) 0%, rgba(163,230,53,0.42) 50%, rgba(163,230,53,0) 100%)",
              mixBlendMode: "screen",
            }}
          />
          {["left", "right"].map((side) => (
            <div
              key={side}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                [side]: 0,
                width: 14,
                background:
                  "linear-gradient(180deg, rgba(163,230,53,0) 6%, rgba(163,230,53,0.55) 50%, rgba(163,230,53,0) 94%)",
                opacity: 0.75,
              }}
            />
          ))}
        </div>
      </PhoneMockup>
    </AbsoluteFill>
  );
};
