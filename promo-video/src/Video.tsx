import React, {useEffect, useState} from "react";
import {AbsoluteFill, continueRender, delayRender, Sequence} from "remotion";
import {Background} from "./components/Background";
import {SceneShell} from "./components/SceneShell";
import {SceneCta} from "./scenes/SceneCta";
import {SceneHero} from "./scenes/SceneHero";
import {SceneHook} from "./scenes/SceneHook";
import {SceneIntro} from "./scenes/SceneIntro";
import {SceneRoutes} from "./scenes/SceneRoutes";
import {SceneShowcase} from "./scenes/SceneShowcase";
import {loadFonts} from "./fonts";
import {COLORS, CROSSFADE, SCENES} from "./theme";

const SCENE_LIST = [
  {key: "hook", timing: SCENES.hook, Component: SceneHook},
  {key: "intro", timing: SCENES.intro, Component: SceneIntro},
  {key: "routes", timing: SCENES.routes, Component: SceneRoutes},
  {key: "hero", timing: SCENES.hero, Component: SceneHero},
  {key: "showcase", timing: SCENES.showcase, Component: SceneShowcase},
  {key: "cta", timing: SCENES.cta, Component: SceneCta},
];

/**
 * Timeline 720 frame @30fps. Scene bertumpuk dengan overlap `CROSSFADE`
 * sehingga perpindahan terasa silang-menyilang, bukan potongan kaku.
 */
export const AllmovaIntro: React.FC = () => {
  const [fontHandle] = useState(() => delayRender("Memuat Plus Jakarta Sans"));

  useEffect(() => {
    loadFonts()
      .then(() => continueRender(fontHandle))
      .catch((error) => {
        console.error("Gagal memuat font, memakai fallback sistem.", error);
        continueRender(fontHandle);
      });
  }, [fontHandle]);

  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg}}>
      <Background />
      {SCENE_LIST.map((scene, index) => {
        const isLast = index === SCENE_LIST.length - 1;
        const duration = scene.timing.duration + (isLast ? 0 : CROSSFADE);
        return (
          <Sequence
            key={scene.key}
            from={scene.timing.start}
            durationInFrames={duration}
            layout="none"
          >
            <SceneShell
              durationInFrames={duration}
              fadeIn={index === 0 ? 0 : CROSSFADE}
              fadeOut={isLast ? 0 : CROSSFADE}
            >
              <scene.Component />
            </SceneShell>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
