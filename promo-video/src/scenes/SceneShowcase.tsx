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

const SCREEN_WIDTH = 350;

type SplitPhoneProps = {
  screen: string;
  left: number;
  delay: number;
  fromX: number;
  rotateY: number;
  frame: number;
  fps: number;
};

const SplitPhone: React.FC<SplitPhoneProps> = ({
  screen,
  left,
  delay,
  fromX,
  rotateY,
  frame,
  fps,
}) => {
  const enter = spring({frame: frame - delay, fps, config: {damping: 16, mass: 0.9, stiffness: 95}});
  // Menjelang CTA, mockup mengecil & memudar agar logo mengambil alih panggung.
  const exit = interpolate(frame, [94, 124], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const translateX = (1 - enter) * fromX;
  const scale = interpolate(enter, [0, 1], [0.9, 1]) * (1 - exit * 0.2);
  const y = Math.sin((frame + delay * 6) / 28) * 6 + exit * 46;

  return (
    <PhoneMockup
      width={SCREEN_WIDTH}
      left={left}
      top={690}
      screen={screen}
      style={{
        opacity:
          interpolate(enter, [0, 0.35], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }) * (1 - exit * 0.75),
        transform: `perspective(1600px) translate(${translateX}px, ${y}px) rotateY(${rotateY * enter}deg) scale(${scale})`,
      }}
    />
  );
};

/** Scene 5 — Showcase ganda: stiker story & profil FTP bergeser cepat. */
export const SceneShowcase: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  return (
    <AbsoluteFill>
      <TitleBlock
        lines={[{text: "Siap Story"}, {text: "dalam 1 Tap."}]}
        sub={"Stiker Transparan &\nAnalisa Performa Lengkap"}
      />

      <div
        style={{
          position: "absolute",
          left: 60,
          top: 650,
          width: 960,
          height: 860,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(163,230,53,0.18), rgba(163,230,53,0.04) 60%, transparent 78%)",
        }}
      />

      <SplitPhone
        screen="screenshots/4-stiker-foto.png"
        left={128}
        delay={4}
        fromX={-380}
        rotateY={13}
        frame={frame}
        fps={fps}
      />
      <SplitPhone
        screen="screenshots/5-profil-ftp.png"
        left={576}
        delay={10}
        fromX={380}
        rotateY={-13}
        frame={frame}
        fps={fps}
      />
    </AbsoluteFill>
  );
};
