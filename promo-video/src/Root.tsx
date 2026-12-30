import React from "react";
import {Composition} from "remotion";
import {AllmovaIntro} from "./Video";
import {FPS, HEIGHT, TOTAL_FRAMES, WIDTH} from "./theme";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="AllmovaIntro"
    component={AllmovaIntro}
    durationInFrames={TOTAL_FRAMES}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
  />
);
