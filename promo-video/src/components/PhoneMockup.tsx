import React from "react";
import {Img, staticFile} from "remotion";

type PhoneMockupProps = {
  /** Lebar area layar (px). Tinggi mengikuti rasio screenshot 709 × 1600. */
  width: number;
  left: number;
  top: number;
  /** Path relatif di `public/`, mis. `screenshots/1-record.png`. */
  screen?: string;
  children?: React.ReactNode;
  /** Transform 3D/spring untuk seluruh bodi HP. */
  style?: React.CSSProperties;
  screenStyle?: React.CSSProperties;
  showIsland?: boolean;
};

const SCREEN_RATIO = 1600 / 709;
const BEZEL = 13;

export const PhoneMockup: React.FC<PhoneMockupProps> = ({
  width,
  left,
  top,
  screen,
  children,
  style,
  screenStyle,
  showIsland = true,
}) => {
  const screenHeight = width * SCREEN_RATIO;

  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width: width + BEZEL * 2,
        transformOrigin: "center center",
        ...style,
      }}
    >
      <div
        style={{
          position: "relative",
          borderRadius: 58,
          padding: BEZEL,
          background:
            "linear-gradient(155deg, #3C3C41 0%, #1B1B1E 16%, #0D0D0F 55%, #26262B 100%)",
          boxShadow:
            "0 46px 80px rgba(0,0,0,0.62), 0 10px 26px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.12)",
        }}
      >
        <div
          style={{
            position: "relative",
            width,
            height: screenHeight,
            borderRadius: 46,
            overflow: "hidden",
            background: "#000",
            boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.9)",
          }}
        >
          <div style={{position: "absolute", inset: 0, ...screenStyle}}>
            {screen ? (
              <Img
                src={staticFile(screen)}
                style={{width: "100%", height: "100%", objectFit: "cover", display: "block"}}
              />
            ) : null}
            {children}
          </div>
          {showIsland ? (
            <div
              style={{
                position: "absolute",
                top: 13,
                left: "50%",
                transform: "translateX(-50%)",
                width: 104,
                height: 30,
                borderRadius: 999,
                background: "#000",
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                paddingRight: 11,
              }}
            >
              <div
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 999,
                  background: "rgba(120,140,160,0.35)",
                }}
              />
            </div>
          ) : null}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(118deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 38%)",
              pointerEvents: "none",
            }}
          />
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          right: -4,
          top: screenHeight * 0.24,
          width: 4,
          height: 104,
          borderRadius: 3,
          background: "linear-gradient(180deg, #333338, #1A1A1D)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -4,
          top: screenHeight * 0.18,
          width: 4,
          height: 62,
          borderRadius: 3,
          background: "linear-gradient(180deg, #333338, #1A1A1D)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -4,
          top: screenHeight * 0.26,
          width: 4,
          height: 62,
          borderRadius: 3,
          background: "linear-gradient(180deg, #333338, #1A1A1D)",
        }}
      />
    </div>
  );
};
