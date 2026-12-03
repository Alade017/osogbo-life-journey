/** 1 Gele, 2 Fila, 3 Cap, 4 Beanie, 5 Bucket hat, 6 Beret. 0 renders nothing. */
export type HeadwearStyle = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Lightweight procedural Yoruba and everyday headwear.
 * Coordinates are local to the head bone (rest Y 0.84). The brim sits near
 * the upper scalp (body-space Y 0.945), not above the crown.
 */
export function ProceduralHeadwear({ style, color }: { style: HeadwearStyle; color: string }) {
  const trim = "#e9dfc8";
  return (
    <group position={[0, 0.105, -0.004]} scale={[0.8, 0.9, 0.8]} name="procedural-headwear">
      {style === 1 ? (
        <group name="yoruba-gele" rotation={[0.04, 0, -0.025]}>
          <mesh position={[0, 0.018, -0.006]} scale={[1.04, 0.78, 0.88]} castShadow>
            <sphereGeometry args={[0.105, 20, 12]} />
            <meshStandardMaterial color={color} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.047, -0.012]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.073, 0.018, 8, 28]} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.074, -0.018]} rotation={[Math.PI / 2, 0, 0.12]} castShadow>
            <torusGeometry args={[0.058, 0.014, 8, 24]} />
            <meshStandardMaterial color={trim} roughness={0.88} />
          </mesh>
          <mesh
            position={[-0.088, 0.038, -0.018]}
            rotation={[0.1, 0, -0.42]}
            scale={[1.1, 0.7, 0.72]}
            castShadow
          >
            <sphereGeometry args={[0.064, 16, 10]} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
          <mesh
            position={[0.088, 0.038, -0.018]}
            rotation={[-0.1, 0, 0.42]}
            scale={[1.1, 0.7, 0.72]}
            castShadow
          >
            <sphereGeometry args={[0.064, 16, 10]} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.028, 0.075]} scale={[0.88, 0.48, 0.32]} castShadow>
            <sphereGeometry args={[0.055, 16, 10]} />
            <meshStandardMaterial color={trim} roughness={0.9} />
          </mesh>
        </group>
      ) : style === 2 ? (
        <group name="yoruba-fila" rotation={[0, 0, -0.035]}>
          <mesh position={[0, 0.026, 0]} castShadow>
            <cylinderGeometry args={[0.094, 0.102, 0.052, 24, 1]} />
            <meshStandardMaterial color={color} roughness={0.94} />
          </mesh>
          <mesh position={[0, 0.047, -0.006]} scale={[1, 0.48, 0.96]} castShadow>
            <sphereGeometry args={[0.094, 20, 12]} />
            <meshStandardMaterial color={color} roughness={0.94} />
          </mesh>
          <mesh position={[0, 0.003, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.096, 0.006, 6, 24]} />
            <meshStandardMaterial color={trim} roughness={0.8} />
          </mesh>
        </group>
      ) : style === 3 ? (
        <group name="everyday-cap" rotation={[-0.035, 0, 0]}>
          <mesh position={[0, 0.034, -0.004]} scale={[1, 0.72, 0.96]} castShadow>
            <sphereGeometry args={[0.098, 20, 12]} />
            <meshStandardMaterial color={color} roughness={0.86} />
          </mesh>
          <mesh
            position={[0, 0.012, 0.066]}
            rotation={[-0.12, 0, 0]}
            scale={[1, 0.22, 1.45]}
            castShadow
          >
            <sphereGeometry args={[0.065, 20, 10]} />
            <meshStandardMaterial color={color} roughness={0.84} />
          </mesh>
          <mesh position={[0, 0.018, -0.008]}>
            <cylinderGeometry args={[0.094, 0.094, 0.012, 24]} />
            <meshStandardMaterial color={trim} roughness={0.85} />
          </mesh>
        </group>
      ) : style === 4 ? (
        <group name="beanie">
          {/* Knitted dome that follows the scalp, with a ribbed band at the brow. */}
          <mesh position={[0, 0.022, -0.004]} scale={[1.02, 0.74, 1.0]} castShadow>
            <sphereGeometry args={[0.102, 20, 12]} />
            <meshStandardMaterial color={color} roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.006, -0.006]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.1, 0.013, 8, 26]} />
            <meshStandardMaterial color={trim} roughness={0.95} />
          </mesh>
        </group>
      ) : style === 5 ? (
        <group name="bucket-hat">
          {/* Soft crown with a wide, flat brim that sits level around the head. */}
          <mesh position={[0, 0.04, -0.004]} castShadow>
            <cylinderGeometry args={[0.108, 0.116, 0.072, 24]} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.005, -0.004]} castShadow>
            <cylinderGeometry args={[0.165, 0.165, 0.012, 28]} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.012, -0.004]}>
            <cylinderGeometry args={[0.118, 0.118, 0.014, 24]} />
            <meshStandardMaterial color={trim} roughness={0.85} />
          </mesh>
        </group>
      ) : style === 6 ? (
        <group name="beret" rotation={[0.02, 0, 0.1]}>
          {/* Flattened, slightly tilted disc with a small stalk on top. */}
          <mesh position={[0.012, 0.05, -0.008]} scale={[1.16, 0.34, 1.06]} castShadow>
            <sphereGeometry args={[0.1, 22, 12]} />
            <meshStandardMaterial color={color} roughness={0.9} />
          </mesh>
          <mesh position={[0.02, 0.08, -0.01]} castShadow>
            <cylinderGeometry args={[0.006, 0.006, 0.014, 8]} />
            <meshStandardMaterial color={trim} roughness={0.8} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
