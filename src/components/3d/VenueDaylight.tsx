import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Color } from "three";
import { daylightFor } from "@/components/map/MapLighting";
import { WORLD_PALETTE } from "./world-theme";

const DAY_SKY = new Color(WORLD_PALETTE.ground);
const NIGHT_SKY = new Color("#0b1220");
const DAY_AMBIENT = new Color("#ffffff");
const NIGHT_AMBIENT = new Color("#253654");

/**
 * The lighting for a clock time, shared by the venue scenes and the clinic's night effects. `day`
 * runs from 0 (night) to 1 (midday), and `isNight` switches on lamps, lit windows and moonlight.
 */
export function venueDaylightAt(hour: number, minute = 0) {
  const { arc, day, isNight } = daylightFor(hour, minute);
  return {
    arc,
    day,
    isNight,
    background: NIGHT_SKY.clone().lerp(DAY_SKY, day),
    ambient: NIGHT_AMBIENT.clone().lerp(DAY_AMBIENT, day),
  };
}

/**
 * Sun, sky and ambient light that follow the city clock, with a moonlit night. It takes the clock
 * as props because the clock query runs outside the 3D canvas.
 */
export function VenueDaylightLighting({
  hour,
  minute = 0,
  size = 30,
}: {
  hour: number;
  minute?: number;
  size?: number;
}) {
  const { arc, day, isNight, background, ambient } = venueDaylightAt(hour, minute);
  const { invalidate } = useThree();

  useEffect(() => {
    invalidate();
  }, [invalidate, hour, minute]);

  const sunPosition: [number, number, number] = [
    -Math.cos(arc) * size * 0.9,
    Math.max(Math.sin(arc), 0.2) * size,
    size * 0.4,
  ];

  return (
    <>
      <color attach="background" args={[background]} />
      <ambientLight color={ambient} intensity={0.55 + 0.85 * day} />
      <directionalLight
        position={sunPosition}
        color={isNight ? ambient : "#fff6e5"}
        intensity={0.15 + 2.0 * day}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-normalBias={0.03}
        shadow-camera-left={-size}
        shadow-camera-right={size}
        shadow-camera-top={size}
        shadow-camera-bottom={-size}
      />
      {isNight && (
        <directionalLight
          position={[size * 0.6, size * 0.9, -size * 0.4]}
          color="#93c5fd"
          intensity={0.65}
        />
      )}
    </>
  );
}
