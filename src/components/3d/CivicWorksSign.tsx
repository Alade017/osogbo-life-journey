import { CanvasLabel } from "./CanvasLabel";

export function CivicWorksSign({ at, text }: { at: [number, number, number]; text: string }) {
  return (
    <group position={at}>
      {[-0.62, 0.62].map((x) => (
        <mesh key={x} position={[x, 0.63, 0]}>
          <boxGeometry args={[0.08, 1.26, 0.08]} />
          <meshStandardMaterial color="#68442f" />
        </mesh>
      ))}
      <mesh position={[0, 1.33, 0]}>
        <boxGeometry args={[1.9, 0.58, 0.12]} />
        <meshStandardMaterial color="#306350" />
      </mesh>
      <CanvasLabel position={[0, 1.33, 0.07]} text={text} fontSize={0.44} />
    </group>
  );
}
