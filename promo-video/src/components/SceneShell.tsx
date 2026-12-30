import React from "react";
import {interpolate, useCurrentFrame} from "remotion";

type SceneShellProps = {
  durationInFrames: number;
  fadeIn: number;
  fadeOut: number;
  children: React.ReactNode;
};

/** Pembungkus scene: transisi silang halus di setiap batas scene. */
export const SceneShell: React.FC<SceneShellProps> = ({
  durationInFrames,
  fadeIn,
  fadeOut,
  children,
}) => {
  const frame = useCurrentFrame();

  const inOpacity =
    fadeIn > 0
      ? interpolate(frame, [0, fadeIn], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const outOpacity =
    fadeOut > 0
      ? interpolate(frame, [durationInFrames - fadeOut, durationInFrames], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: Math.min(inOpacity, outOpacity),
      }}
    >
      {children}
    </div>
  );
};
