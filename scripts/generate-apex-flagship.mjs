// Builds the Apex Motors flagship exterior as a glTF model (public/models/showrooms/apex-flagship.gltf).
// The footprint is the showroom at four bay columns and five rows: 26 m wide, 41 m deep, 8 m tall.
// Run with: node scripts/generate-apex-flagship.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

const W = 26;
const D = 41;
const H = 8;
const GROUND = 4;

const materials = {
  concrete: new THREE.MeshStandardMaterial({ color: "#dce1e8", roughness: 0.85 }),
  navy: new THREE.MeshStandardMaterial({ color: "#16225c", roughness: 0.6 }),
  brass: new THREE.MeshStandardMaterial({ color: "#f2b21c", roughness: 0.35, metalness: 0.6 }),
  steel: new THREE.MeshStandardMaterial({ color: "#8e97a6", roughness: 0.5, metalness: 0.4 }),
  glass: new THREE.MeshStandardMaterial({
    color: "#9fc9d6",
    roughness: 0.15,
    transparent: true,
    opacity: 0.35,
  }),
  roofSlab: new THREE.MeshStandardMaterial({ color: "#c7ccd4", roughness: 0.6 }),
};

const scene = new THREE.Scene();
scene.name = "apex-flagship";

function box(name, material, size, at) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...at);
  scene.add(mesh);
  return mesh;
}

const front = D / 2;
const back = -D / 2;

// Plinth and body
box("plinth", materials.concrete, [W + 0.4, 0.4, D + 0.4], [0, 0.2, 0]);
box("body-sides-back", materials.concrete, [W, H, D], [0, H / 2, 0]);

// Ground-floor glass across the front, with navy mullions
box(
  "ground-glass",
  materials.glass,
  [W - 3, GROUND - 0.6, 0.1],
  [0, (GROUND - 0.6) / 2 + 0.3, front + 0.02],
);
for (let i = 0; i <= 6; i++) {
  const x = -(W - 3) / 2 + (i * (W - 3)) / 6;
  box(
    `ground-mullion-${i}`,
    materials.navy,
    [0.12, GROUND - 0.6, 0.16],
    [x, (GROUND - 0.6) / 2 + 0.3, front + 0.06],
  );
}

// Navy band between the floors, and the upper glass facade
box("floor-band", materials.navy, [W, 0.6, 0.3], [0, GROUND - 0.3, front + 0.15]);
box("upper-glass", materials.glass, [W - 2, 3.2, 0.1], [0, 6.0, front + 0.02]);
for (let i = 0; i <= 4; i++) {
  const x = -(W - 2) / 2 + (i * (W - 2)) / 4;
  box(`upper-mullion-${i}`, materials.navy, [0.12, 3.2, 0.16], [x, 6.0, front + 0.06]);
}

// Vertical navy fins down both sides and the back
for (let i = 0; i < 6; i++) {
  const z = -D / 2 + 3.5 + (i * (D - 7)) / 5;
  for (const side of [-1, 1]) {
    box(`fin-${side}-${i}`, materials.navy, [0.2, H - 0.6, 0.3], [side * (W / 2 + 0.1), H / 2, z]);
  }
}
box("back-fin", materials.navy, [W - 2, H - 0.6, 0.2], [0, H / 2, back - 0.12]);

// Brass line, parapet and roof slab
box("brass-line", materials.brass, [W * 0.9, 0.12, 0.1], [0, H - 0.4, front + 0.22]);
box("parapet", materials.navy, [W + 0.3, 0.5, D + 0.3], [0, H + 0.25, 0]);
box("roof-slab", materials.roofSlab, [W - 2, 0.1, D - 6], [0, H + 0.55, -2]);

// Rooftop air-conditioning units
for (let i = 0; i < 4; i++) {
  for (let j = 0; j < 2; j++) {
    box(
      `hvac-${i}-${j}`,
      materials.steel,
      [2.4, 1.0, 1.6],
      [-W / 3 + i * 2.2, H + 1.05, -12 + j * 8],
    );
  }
}

// Entrance canopy on two posts
box("canopy", materials.navy, [7, 0.25, 3.2], [0, GROUND - 0.2, front + 1.8]);
for (const x of [-3, 3]) {
  box(
    `canopy-post-${x}`,
    materials.steel,
    [0.2, GROUND - 0.6, 0.2],
    [x, (GROUND - 0.6) / 2, front + 3.2],
  );
}

// GLTFExporter encodes buffers with FileReader, which Node does not have. This writes the same base64 data URI.
globalThis.FileReader ??= class {
  readAsDataURL(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = `data:${blob.type || "application/octet-stream"};base64,${Buffer.from(buffer).toString("base64")}`;
      this.onloadend?.();
      this.onload?.();
    });
  }
};

const here = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(here, "../public/models/showrooms/apex-flagship.gltf");
mkdirSync(dirname(outPath), { recursive: true });

const exporter = new GLTFExporter();
exporter.parse(
  scene,
  (gltf) => {
    writeFileSync(outPath, JSON.stringify(gltf));
    console.log("wrote", outPath);
  },
  (error) => {
    console.error(error);
    process.exit(1);
  },
  { binary: false },
);
