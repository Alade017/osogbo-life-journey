// Builds the PrimeRide showroom vehicles as binary glTF models (public/models/showrooms/<id>.glb).
// Each car is generated from a side profile: a lower body, glass cabin, roof panel, wheels and lights.
// Units are metres. Length runs along Z with the front at +Z; width along X; height along Y; origin at ground centre.
// Run with: node scripts/generate-showroom-cars.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public/models/showrooms");

// Body types. Fractions are of the car length, measured from the centre (front +, rear -).
const types = {
  sedan: {
    L: 4.6,
    W: 1.8,
    H: 1.45,
    bottom: 0.2,
    belt: 0.86,
    rearBelt: -0.4,
    rearRoof: -0.16,
    frontRoof: 0.14,
    windscreen: 0.26,
    wheelR: 0.33,
    wheelZ: 0.32,
    tyre: 0.21,
  },
  hatch: {
    L: 4.0,
    W: 1.7,
    H: 1.48,
    bottom: 0.2,
    belt: 0.88,
    rearBelt: -0.48,
    rearRoof: -0.44,
    frontRoof: 0.12,
    windscreen: 0.3,
    wheelR: 0.31,
    wheelZ: 0.31,
    tyre: 0.2,
  },
  suv: {
    L: 4.7,
    W: 1.9,
    H: 1.78,
    bottom: 0.24,
    belt: 0.98,
    rearBelt: -0.45,
    rearRoof: -0.36,
    frontRoof: 0.16,
    windscreen: 0.36,
    wheelR: 0.37,
    wheelZ: 0.32,
    tyre: 0.24,
  },
  pickup: {
    L: 5.3,
    W: 1.9,
    H: 1.8,
    bottom: 0.24,
    belt: 0.98,
    rearBelt: -0.14,
    rearRoof: -0.12,
    frontRoof: 0.18,
    windscreen: 0.38,
    wheelR: 0.37,
    wheelZ: 0.34,
    tyre: 0.24,
  },
  minibus: {
    L: 5.2,
    W: 2.0,
    H: 2.45,
    bottom: 0.25,
    belt: 1.0,
    rearBelt: -0.48,
    rearRoof: -0.46,
    frontRoof: 0.42,
    windscreen: 0.46,
    wheelR: 0.4,
    wheelZ: 0.32,
    tyre: 0.26,
  },
  // Exotic two-seat sports cars: a low wedge with a raked windscreen, a short roof set back,
  // a low nose, a rear deck and supercar details (splitter, side intakes, spoiler).
  sports: {
    L: 4.5,
    W: 2.0,
    H: 1.18,
    bottom: 0.12,
    belt: 0.5,
    nose: 0.2,
    rearBelt: -0.34,
    rearRoof: -0.14,
    frontRoof: 0.04,
    windscreen: 0.3,
    wheelR: 0.34,
    wheelZ: 0.31,
    tyre: 0.3,
    details: "supercar",
  },
  // Four-door grand tourer.
  gt4door: {
    L: 5.0,
    W: 2.0,
    H: 1.5,
    bottom: 0.18,
    belt: 0.84,
    nose: 0.14,
    rearBelt: -0.46,
    rearRoof: -0.3,
    frontRoof: 0.12,
    windscreen: 0.34,
    wheelR: 0.36,
    wheelZ: 0.32,
    tyre: 0.27,
  },
  // Exotic performance SUV.
  luxurySuv: {
    L: 5.1,
    W: 2.02,
    H: 1.65,
    bottom: 0.22,
    belt: 0.95,
    nose: 0.1,
    rearBelt: -0.44,
    rearRoof: -0.36,
    frontRoof: 0.22,
    windscreen: 0.42,
    wheelR: 0.38,
    wheelZ: 0.32,
    tyre: 0.28,
  },
};

// Each PrimeRide showroom vehicle id, its body type and paint colour.
const vehicles = {
  "civic-1998": { type: "hatch", color: "#2f5d8c" },
  "corolla-2000": { type: "sedan", color: "#c9ccd2" },
  "accord-2005": { type: "sedan", color: "#7d8595" },
  "camry-2008": { type: "sedan", color: "#8c2a2a" },
  "c300-2014": { type: "sedan", color: "#1d1f24" },
  "rx350-2015": { type: "suv", color: "#e9ebef" },
  "ivm-g5-2021": { type: "suv", color: "#b5532d" },
  "prado-2024": { type: "suv", color: "#3f4a2f" },
  "yaris-2007": { type: "hatch", color: "#e2e5ea" },
  "rav4-2014": { type: "suv", color: "#6d7f8f" },
  "highlander-2018": { type: "suv", color: "#2a2d33" },
  "hilux-2022": { type: "pickup", color: "#f0f1f3" },
  "range-rover-2025": { type: "suv", color: "#4f5a52" },
  "g63-2025": { type: "suv", color: "#25282e" },
  "911-gt3-2025": { type: "sports", color: "#d7dbe2" },
  "urus-se-2026": { type: "luxurySuv", color: "#3c4f63" },
  "temerario-2026": { type: "sports", color: "#c0302b" },
  "296-gtb-2026": { type: "sports", color: "#1f6fbf" },
  "purosangue-2026": { type: "gt4door", color: "#2f3437" },
  "revuelto-2026": { type: "sports", color: "#3d7c4f" },
};

// Transport vehicles used in the game's travel and traffic, not for sale.
const transport = {
  keke: { type: "keke", color: "#2f9e44" },
  okada: { type: "okada", color: "#c92a2a" },
};

const shared = {
  glass: new THREE.MeshStandardMaterial({ color: "#22303c", roughness: 0.2, metalness: 0.1 }),
  tyre: new THREE.MeshStandardMaterial({ color: "#15171a", roughness: 0.9 }),
  rim: new THREE.MeshStandardMaterial({ color: "#b8c0cc", roughness: 0.35, metalness: 0.6 }),
  lightFront: new THREE.MeshStandardMaterial({
    color: "#fff7e0",
    roughness: 0.2,
    emissive: "#fff3cc",
    emissiveIntensity: 0.3,
  }),
  lightRear: new THREE.MeshStandardMaterial({ color: "#c92a2a", roughness: 0.3 }),
  trim: new THREE.MeshStandardMaterial({ color: "#1b1e24", roughness: 0.7 }),
};

function paint(hex) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45, metalness: 0.25 });
}

function mesh(name, geometry, material, at = [0, 0, 0], rotation = [0, 0, 0]) {
  const item = new THREE.Mesh(geometry, material);
  item.name = name;
  item.position.set(...at);
  item.rotation.set(...rotation);
  return item;
}

/** Extrudes a side-profile polygon (x = along the car, y = height) across the car's width. */
function sideExtrude(points, width, bevel) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    steps: 1,
  });
  geometry.translate(0, 0, -width / 2);
  // Shape x becomes world z (front at +z); the extrusion becomes world x.
  geometry.rotateY(-Math.PI / 2);
  return geometry;
}

function wheel(name, radius, width, x, z) {
  const group = new THREE.Group();
  group.name = name;
  const spin = [0, 0, Math.PI / 2];
  group.add(
    mesh(
      "tyre",
      new THREE.CylinderGeometry(radius, radius, width, 24),
      shared.tyre,
      [0, 0, 0],
      spin,
    ),
  );
  group.add(
    mesh(
      "rim",
      new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.01, 18),
      shared.rim,
      [0, 0, 0],
      spin,
    ),
  );
  group.position.set(x, radius, z);
  return group;
}

function fourWheels(spec, d) {
  // Tyres sit at the body's sides so they show below the lower body, like wheels in arches.
  const x = d.W / 2 - 0.02;
  const z = d.wheelZ * d.L;
  return [
    wheel("wheel-front-left", d.wheelR, d.tyre, -x, z),
    wheel("wheel-front-right", d.wheelR, d.tyre, x, z),
    wheel("wheel-rear-left", d.wheelR, d.tyre, -x, -z),
    wheel("wheel-rear-right", d.wheelR, d.tyre, x, -z),
  ];
}

function carBody(spec, d, color) {
  const group = new THREE.Group();
  const L = d.L;
  const body = paint(color);
  // Lower body, from the bumper line up to the beltline, with the bonnet sloping down at the front.
  const lower = [
    [0.5 * L, d.bottom],
    [-0.5 * L, d.bottom],
    [-0.5 * L, d.belt],
    [d.rearBelt * L, d.belt],
    [d.windscreen * L, d.belt],
    [0.5 * L, d.belt - (d.nose ?? 0.06)],
  ];
  group.add(mesh("body-lower", sideExtrude(lower, d.W, 0.04), body));

  // Glass cabin above the beltline, narrower than the body, with a painted roof panel on top.
  const cabin = [
    [d.rearBelt * L, d.belt - 0.01],
    [d.rearRoof * L, d.H - 0.03],
    [d.frontRoof * L, d.H - 0.03],
    [d.windscreen * L, d.belt - 0.01],
  ];
  group.add(mesh("cabin-glass", sideExtrude(cabin, d.W * 0.84, 0.02), shared.glass));
  const roofLength = (d.frontRoof - d.rearRoof) * L;
  const roofCentre = ((d.frontRoof + d.rearRoof) / 2) * L;
  group.add(
    mesh("roof", new THREE.BoxGeometry(d.W * 0.84, 0.03, roofLength), body, [
      0,
      d.H - 0.015,
      roofCentre,
    ]),
  );

  // Lights, grille and bumpers.
  const front = 0.5 * L;
  const rear = -0.5 * L;
  group.add(
    mesh("headlight-left", new THREE.BoxGeometry(0.2, 0.09, 0.04), shared.lightFront, [
      -d.W * 0.34,
      d.belt - 0.12,
      front + 0.01,
    ]),
  );
  group.add(
    mesh("headlight-right", new THREE.BoxGeometry(0.2, 0.09, 0.04), shared.lightFront, [
      d.W * 0.34,
      d.belt - 0.12,
      front + 0.01,
    ]),
  );
  group.add(
    mesh("taillight-left", new THREE.BoxGeometry(0.2, 0.1, 0.04), shared.lightRear, [
      -d.W * 0.34,
      d.belt - 0.12,
      rear - 0.01,
    ]),
  );
  group.add(
    mesh("taillight-right", new THREE.BoxGeometry(0.2, 0.1, 0.04), shared.lightRear, [
      d.W * 0.34,
      d.belt - 0.12,
      rear - 0.01,
    ]),
  );
  group.add(
    mesh("grille", new THREE.BoxGeometry(d.W * 0.5, 0.2, 0.04), shared.trim, [
      0,
      d.bottom + 0.22,
      front + 0.01,
    ]),
  );
  group.add(
    mesh("bumper-front", new THREE.BoxGeometry(d.W * 0.98, 0.12, 0.08), shared.trim, [
      0,
      d.bottom + 0.06,
      front + 0.02,
    ]),
  );
  group.add(
    mesh("bumper-rear", new THREE.BoxGeometry(d.W * 0.98, 0.12, 0.08), shared.trim, [
      0,
      d.bottom + 0.06,
      rear - 0.02,
    ]),
  );
  if (d.details === "supercar") {
    // Front splitter, side intakes behind the doors and a rear spoiler on the deck.
    group.add(
      mesh("splitter", new THREE.BoxGeometry(d.W * 0.9, 0.03, 0.12), shared.trim, [
        0,
        d.bottom - 0.01,
        front + 0.05,
      ]),
    );
    for (const side of [-1, 1]) {
      group.add(
        mesh("side-intake", new THREE.BoxGeometry(0.03, 0.14, 0.7), shared.trim, [
          side * (d.W / 2 + 0.005),
          d.belt - 0.14,
          -0.02 * L,
        ]),
      );
    }
    group.add(
      mesh("spoiler", new THREE.BoxGeometry(d.W * 0.78, 0.04, 0.16), shared.trim, [
        0,
        d.belt + 0.1,
        rear + 0.1,
      ]),
    );
  }
  return group;
}

function pickupBed(d, color) {
  const group = new THREE.Group();
  // The bed runs from the tailgate to the rear of the cab.
  const bedStart = -0.5 * d.L;
  const bedLength = d.rearRoof * d.L - bedStart;
  const centre = bedStart + bedLength / 2;
  const body = paint(color);
  group.add(
    mesh("bed-floor", new THREE.BoxGeometry(d.W - 0.12, 0.08, bedLength), body, [
      0,
      d.belt + 0.02,
      centre,
    ]),
  );
  group.add(
    mesh("bed-wall-left", new THREE.BoxGeometry(0.06, 0.4, bedLength), body, [
      -(d.W / 2 - 0.05),
      d.belt + 0.22,
      centre,
    ]),
  );
  group.add(
    mesh("bed-wall-right", new THREE.BoxGeometry(0.06, 0.4, bedLength), body, [
      d.W / 2 - 0.05,
      d.belt + 0.22,
      centre,
    ]),
  );
  group.add(
    mesh("bed-tailgate", new THREE.BoxGeometry(d.W - 0.12, 0.4, 0.06), body, [
      0,
      d.belt + 0.22,
      -0.5 * d.L + 0.03,
    ]),
  );
  return group;
}

/** Door mirrors on a short stalk at the base of the windscreen, one on each side. */
function sideMirrors(d, color) {
  const group = new THREE.Group();
  const body = paint(color);
  const z = d.windscreen * d.L - 0.08;
  const y = d.belt + 0.07;
  for (const side of [-1, 1]) {
    const x = side * (d.W / 2 + 0.1);
    group.add(
      mesh(
        `mirror-stalk-${side < 0 ? "left" : "right"}`,
        new THREE.BoxGeometry(0.1, 0.03, 0.03),
        shared.trim,
        [x - side * 0.04, y - 0.02, z],
      ),
    );
    group.add(
      mesh(`mirror-${side < 0 ? "left" : "right"}`, new THREE.BoxGeometry(0.16, 0.13, 0.22), body, [
        x,
        y,
        z,
      ]),
    );
  }
  return group;
}

function carFromType(spec, color) {
  const d = types[spec.type];
  const car = new THREE.Group();
  car.name = spec.type;
  car.add(carBody(spec, d, color));
  if (spec.type === "pickup") car.add(pickupBed(d, color));
  car.add(sideMirrors(d, color));
  for (const w of fourWheels(spec, d)) car.add(w);
  return car;
}

function keke(color) {
  // Three-wheel passenger tuk-tuk: a short body, a canopy on four posts and a single front wheel.
  const car = new THREE.Group();
  car.name = "keke";
  const L = 2.6;
  const W = 1.3;
  const body = paint(color);
  const lower = [
    [0.5 * L, 0.2],
    [-0.5 * L, 0.2],
    [-0.5 * L, 0.7],
    [0.2 * L, 0.7],
    [0.5 * L, 0.5],
  ];
  car.add(mesh("body-lower", sideExtrude(lower, W, 0.04), body));
  car.add(
    mesh("canopy-roof", new THREE.BoxGeometry(W * 0.95, 0.06, L * 0.62), body, [0, 1.5, -0.1 * L]),
  );
  for (const [x, z] of [
    [-0.6, -0.6],
    [0.6, -0.6],
    [-0.6, 0.45],
    [0.6, 0.45],
  ]) {
    car.add(
      mesh("canopy-post", new THREE.BoxGeometry(0.05, 0.8, 0.05), shared.trim, [
        x * (W / 1.3) * 0.46,
        1.1,
        z,
      ]),
    );
  }
  car.add(
    mesh("headlight", new THREE.BoxGeometry(0.2, 0.09, 0.04), shared.lightFront, [
      0,
      0.62,
      0.5 * L + 0.01,
    ]),
  );
  car.add(wheel("wheel-rear-left", 0.24, 0.16, -0.5 * W + 0.06, -0.85));
  car.add(wheel("wheel-rear-right", 0.24, 0.16, 0.5 * W - 0.06, -0.85));
  car.add(wheel("wheel-front", 0.24, 0.16, 0, 0.85));
  return car;
}

function okada(color) {
  // Motorcycle with a tank, seat, handlebar and two wheels.
  const bike = new THREE.Group();
  bike.name = "okada";
  const body = paint(color);
  bike.add(mesh("frame", new THREE.BoxGeometry(0.14, 0.22, 1.2), shared.trim, [0, 0.55, 0]));
  bike.add(mesh("tank", new THREE.BoxGeometry(0.3, 0.22, 0.5), body, [0, 0.8, 0.2]));
  bike.add(mesh("seat", new THREE.BoxGeometry(0.28, 0.1, 0.45), shared.trim, [0, 0.9, -0.3]));
  bike.add(mesh("handlebar", new THREE.BoxGeometry(0.7, 0.05, 0.05), shared.trim, [0, 1.05, 0.62]));
  bike.add(mesh("fork", new THREE.BoxGeometry(0.08, 0.6, 0.08), shared.trim, [0, 0.5, 0.7]));
  bike.add(wheel("wheel-front", 0.3, 0.12, 0, 0.8));
  bike.add(wheel("wheel-rear", 0.3, 0.12, 0, -0.8));
  return bike;
}

function build(id, spec) {
  let model;
  if (spec.type === "keke") model = keke(spec.color);
  else if (spec.type === "okada") model = okada(spec.color);
  else model = carFromType(spec, spec.color);
  const scene = new THREE.Scene();
  scene.name = id;
  scene.add(model);
  return scene;
}

// GLTFExporter may touch FileReader in Node; the binary path needs only a stub that reads blobs.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.({ target: this });
    });
  }
};

mkdirSync(outDir, { recursive: true });
const exporter = new GLTFExporter();
// Measured sizes for each model, so the garage is sized from the real cars rather than typed-in numbers.
const dimensions = {};
for (const [id, spec] of Object.entries({ ...vehicles, ...transport })) {
  const scene = build(id, spec);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  dimensions[id] = {
    length: round3(size.z),
    width: round3(size.x),
    height: round3(size.y),
  };
  await new Promise((resolveExport, rejectExport) => {
    exporter.parse(
      scene,
      (result) => {
        writeFileSync(resolve(outDir, `${id}.glb`), Buffer.from(result));
        console.log("wrote", `${id}.glb`);
        resolveExport();
      },
      rejectExport,
      { binary: true },
    );
  });
}

writeFileSync(
  resolve(root, "src/data/showroom-vehicle-dimensions.json"),
  `${JSON.stringify(dimensions, null, 2)}\n`,
);
console.log("wrote showroom-vehicle-dimensions.json");

function round3(value) {
  return Math.round(value * 1000) / 1000;
}
