/**
 * 1 Gele, 2 Fila, 3 Cap, 4 Beanie, 5 Bucket hat, 6 Beret,
 * 7 Flat cap, 8 Trucker cap, 9 Newsboy cap, 10 Ivy cap. 0 renders nothing.
 */
export type HeadwearStyle = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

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
      ) : style === 7 ? (
        <group name="flat-cap">
          {/* Low eight-panel crown with a short, flat peak and a centre button. */}
          <mesh position={[0, 0.03, -0.004]} scale={[1.06, 0.4, 1.04]} castShadow>
            <sphereGeometry args={[0.098, 22, 12]} />
            <meshStandardMaterial color={color} roughness={0.9} />
          </mesh>
          <mesh
            position={[0, 0.014, 0.084]}
            rotation={[-0.06, 0, 0]}
            scale={[1.0, 0.09, 0.78]}
            castShadow
          >
            <sphereGeometry args={[0.1, 20, 8]} />
            <meshStandardMaterial color={color} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.066, -0.004]} castShadow>
            <sphereGeometry args={[0.009, 10, 8]} />
            <meshStandardMaterial color={trim} roughness={0.8} />
          </mesh>
        </group>
      ) : style === 8 ? (
        <group name="trucker-cap" rotation={[-0.035, 0, 0]}>
          {/* Structured front panel with a mesh-look back, a curved peak and a snap at the rear. */}
          <mesh position={[0, 0.036, -0.004]} scale={[1, 0.68, 0.96]} castShadow>
            <sphereGeometry args={[0.098, 20, 12]} />
            <meshStandardMaterial color={color} roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.04, -0.07]} scale={[0.9, 0.56, 0.42]}>
            <sphereGeometry args={[0.098, 18, 10]} />
            <meshStandardMaterial color={trim} roughness={0.95} />
          </mesh>
          <mesh
            position={[0, 0.012, 0.07]}
            rotation={[-0.14, 0, 0]}
            scale={[1, 0.2, 1.4]}
            castShadow
          >
            <sphereGeometry args={[0.065, 20, 10]} />
            <meshStandardMaterial color={color} roughness={0.84} />
          </mesh>
          <mesh position={[0, 0.02, -0.1]}>
            <boxGeometry args={[0.03, 0.02, 0.012]} />
            <meshStandardMaterial color={trim} roughness={0.7} />
          </mesh>
        </group>
      ) : style === 9 ? (
        <group name="newsboy-cap">
          {/* Full, puffed eight-panel crown with a wide, stiff peak and a top button. */}
          <mesh position={[0, 0.042, -0.004]} scale={[1.14, 0.58, 1.12]} castShadow>
            <sphereGeometry args={[0.1, 24, 14]} />
            <meshStandardMaterial color={color} roughness={0.9} />
          </mesh>
          <mesh
            position={[0, 0.014, 0.1]}
            rotation={[-0.12, 0, 0]}
            scale={[0.96, 0.07, 0.6]}
            castShadow
          >
            <sphereGeometry args={[0.1, 22, 8]} />
            <meshStandardMaterial color={color} roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.012, -0.004]}>
            <cylinderGeometry args={[0.109, 0.109, 0.01, 26]} />
            <meshStandardMaterial color={trim} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.088, -0.004]} castShadow>
            <sphereGeometry args={[0.011, 10, 8]} />
            <meshStandardMaterial color={trim} roughness={0.8} />
          </mesh>
        </group>
      ) : style === 10 ? (
        <group name="ivy-cap" rotation={[-0.02, 0, 0.02]}>
          {/* Low, soft crown with a short peak and no button, worn close to the head. */}
          <mesh position={[0, 0.03, -0.004]} scale={[1.04, 0.44, 1.0]} castShadow>
            <sphereGeometry args={[0.098, 22, 12]} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
          <mesh
            position={[0, 0.016, 0.09]}
            rotation={[-0.08, 0, 0]}
            scale={[0.9, 0.08, 0.5]}
            castShadow
          >
            <sphereGeometry args={[0.1, 20, 8]} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.016, -0.006]}>
            <cylinderGeometry args={[0.1, 0.1, 0.01, 24]} />
            <meshStandardMaterial color={trim} roughness={0.9} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
