import * as THREE from "three";
import { HOTSPOTS, type HotspotId } from "../hotspots";

/** The 3D hall: a room built from simple shapes (gray-box stage; a Blender GLB replaces it later).
 * Units are metres. The camera stands at the open front (z > 0) and looks at the back wall (z = -5). */

const ROOM = { halfWidth: 3.5, back: -5, front: 0.5, height: 2.8 };
const CAMERA_HOME = new THREE.Vector3(0, 1.6, 1.6);
const LOOK_AT = new THREE.Vector3(0, 1.3, -3);

export interface LobbyCallbacks {
  /** Pointer moved over (or off) a hotspot; x/y are client coordinates. */
  onHover(id: HotspotId | null, x: number, y: number): void;
  onActivate(id: HotspotId): void;
}

export interface Lobby {
  /** Highlights a hotspot from outside (keyboard focus on the button list). */
  highlight(id: HotspotId | null): void;
  /** Moves the camera towards a hotspot; resolves when done. */
  stepTowards(id: HotspotId): Promise<void>;
  setSignText(text: string): void;
  dispose(): void;
}

interface Hotspot {
  root: THREE.Object3D;
  hover: number; // 0..1, eased
  focus: THREE.Vector3; // where the camera steps to
  update(h: number, time: number): void;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function std(color: number, roughness = 0.8, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// Deterministic pseudo random, so the bookshelf looks the same on every visit.
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildRoom(scene: THREE.Scene): void {
  const { halfWidth: hw, back, front, height } = ROOM;
  const depth = front - back;

  const planks = canvasTexture(512, 512, (c) => {
    const r = rng(7);
    for (let i = 0; i < 8; i++) {
      const tone = 95 + Math.floor(r() * 30);
      c.fillStyle = `rgb(${tone + 40},${tone + 10},${tone - 25})`;
      c.fillRect(0, i * 64, 512, 64);
      c.fillStyle = "rgba(40,25,10,0.55)";
      c.fillRect(0, i * 64, 512, 2);
      c.fillRect(Math.floor(r() * 512), i * 64, 2, 64);
      for (let k = 0; k < 14; k++) {
        c.fillStyle = `rgba(60,35,15,${0.05 + r() * 0.08})`;
        c.fillRect(0, i * 64 + 4 + r() * 56, 512, 1 + r() * 2);
      }
    }
  });
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
  planks.repeat.set(3, 3);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(hw * 2, depth),
    new THREE.MeshStandardMaterial({ map: planks, roughness: 0.7 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, (front + back) / 2);
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = std(0xd8cbb4, 0.95);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, height), wallMat);
  backWall.position.set(0, height / 2, back);
  backWall.receiveShadow = true;
  scene.add(backWall);

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), wallMat);
    wall.rotation.y = -side * (Math.PI / 2);
    wall.position.set(side * hw, height / 2, (front + back) / 2);
    wall.receiveShadow = true;
    scene.add(wall);
    scene.add(box(0.02, 0.12, depth, std(0x5b4030), side * (hw - 0.01), 0.06, (front + back) / 2));
  }
  scene.add(box(hw * 2, 0.12, 0.02, std(0x5b4030), 0, 0.06, back + 0.01));

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, depth), std(0xece4d6, 1));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, height, (front + back) / 2);
  scene.add(ceiling);

  // Rug
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.7),
    new THREE.MeshStandardMaterial({
      roughness: 1,
      map: canvasTexture(256, 168, (c) => {
        c.fillStyle = "#7a2f2a";
        c.fillRect(0, 0, 256, 168);
        c.strokeStyle = "#d9b26b";
        c.lineWidth = 6;
        c.strokeRect(12, 12, 232, 144);
        c.lineWidth = 2;
        c.strokeRect(24, 24, 208, 120);
        c.fillStyle = "#2f4a3a";
        c.fillRect(100, 60, 56, 48);
      }),
    }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.004, -2.0);
  rug.receiveShadow = true;
  scene.add(rug);

  // Exit door on the right wall (decoration)
  const exit = new THREE.Group();
  exit.add(box(0.06, 2.1, 1.0, std(0x6b4a33, 0.6), 0, 1.05, 0));
  exit.add(box(0.08, 0.06, 0.06, std(0xc9a227, 0.3, 0.8), -0.06, 1.0, -0.38));
  exit.add(box(0.04, 2.18, 1.12, std(0x4a3324), 0.02, 1.09, 0));
  exit.position.set(hw - 0.04, 0, -1.6);
  scene.add(exit);

  // Picture on the back wall: a table football pitch
  const picture = new THREE.Group();
  picture.add(box(0.9, 0.6, 0.04, std(0x3a2a1c, 0.5)));
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.5),
    new THREE.MeshStandardMaterial({
      roughness: 0.9,
      map: canvasTexture(320, 200, (c) => {
        c.fillStyle = "#2e7d32";
        c.fillRect(0, 0, 320, 200);
        c.strokeStyle = "#ffffff";
        c.lineWidth = 3;
        c.strokeRect(8, 8, 304, 184);
        c.beginPath();
        c.moveTo(160, 8);
        c.lineTo(160, 192);
        c.stroke();
        c.beginPath();
        c.arc(160, 100, 30, 0, Math.PI * 2);
        c.stroke();
        c.strokeRect(8, 60, 30, 80);
        c.strokeRect(282, 60, 30, 80);
        c.fillStyle = "#b0bec5";
        for (const x of [40, 90, 140, 180, 230, 280]) c.fillRect(x - 1, 8, 2, 184);
      }),
    }),
  );
  pitch.position.z = 0.021;
  picture.add(pitch);
  picture.position.set(hw - 0.03, 1.6, -3.6);
  picture.rotation.y = -Math.PI / 2;
  scene.add(picture);
}

function buildGarageDoor(scene: THREE.Scene): Hotspot {
  const root = new THREE.Group();
  root.position.set(-2.15, 0, ROOM.back + 0.04); // back wall, left; faces +z, into the room

  const width = 2.2;
  const height = 2.15;
  const frameMat = std(0x3c3f41, 0.6, 0.4);
  root.add(box(width + 0.24, 0.12, 0.1, frameMat, 0, height + 0.06, 0.03));
  root.add(box(0.12, height, 0.1, frameMat, -width / 2 - 0.06, height / 2, 0.03));
  root.add(box(0.12, height, 0.1, frameMat, width / 2 + 0.06, height / 2, 0.03));

  // The gap behind the door glows green: the way to the game.
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ color: 0x47ff8a }),
  );
  glow.position.set(0, height / 2, -0.028);
  root.add(glow);

  const panels = new THREE.Group();
  const panelMat = std(0x8a9a8c, 0.45, 0.55);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const p = box(width, height / n - 0.012, 0.05, panelMat, 0, (i + 0.5) * (height / n), 0);
    panels.add(p);
    panels.add(box(width - 0.2, 0.02, 0.012, std(0x6f7d71, 0.5, 0.5), 0, (i + 0.5) * (height / n), 0.03));
  }
  panels.add(box(0.3, 0.04, 0.05, std(0x222222, 0.4, 0.6), 0, 0.18, 0.05));
  root.add(panels);

  const light = new THREE.PointLight(0x47ff8a, 0.6, 4, 2);
  light.position.set(0, 0.15, 0.4);
  root.add(light);

  scene.add(root);
  return {
    root,
    hover: 0,
    focus: new THREE.Vector3(-2.0, 1.35, -2.7),
    update(h, time) {
      panels.position.y = 0.04 + h * 0.32;
      light.intensity = 0.6 + h * 5 + Math.sin(time * 3) * 0.15;
    },
  };
}

function signTexture(text: string): THREE.CanvasTexture {
  return canvasTexture(512, 192, (c) => {
    c.fillStyle = "#f2c230";
    c.fillRect(0, 0, 512, 192);
    c.fillStyle = "#1b1b1b";
    for (let x = -192; x < 512; x += 48) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 24, 0);
      c.lineTo(x + 24 + 28, 28);
      c.lineTo(x + 28, 28);
      c.fill();
      c.beginPath();
      c.moveTo(x, 164);
      c.lineTo(x + 24, 164);
      c.lineTo(x + 24 + 28, 192);
      c.lineTo(x + 28, 192);
      c.fill();
    }
    c.font = "bold 58px system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const size = Math.min(58, (58 * 470) / c.measureText(text).width);
    c.font = `bold ${size}px system-ui, sans-serif`;
    c.fillText(text, 256, 98);
  });
}

function buildAttic(scene: THREE.Scene, signText: string): Hotspot & { setSign(text: string): void } {
  const root = new THREE.Group();
  const hatch = { x: 0, z: -4.25, size: 0.9 };

  // Opening in the ceiling with the lid hanging down
  const opening = new THREE.Mesh(
    new THREE.PlaneGeometry(hatch.size, hatch.size),
    new THREE.MeshBasicMaterial({ color: 0x0d0c0b }),
  );
  opening.rotation.x = Math.PI / 2;
  opening.position.set(hatch.x, ROOM.height - 0.005, hatch.z);
  root.add(opening);
  const trim = std(0x5b4030);
  root.add(box(hatch.size + 0.1, 0.04, 0.05, trim, hatch.x, ROOM.height - 0.02, hatch.z - hatch.size / 2));
  root.add(box(hatch.size + 0.1, 0.04, 0.05, trim, hatch.x, ROOM.height - 0.02, hatch.z + hatch.size / 2));
  const lid = box(hatch.size, 0.03, hatch.size, std(0x7a5a3e, 0.7));
  lid.geometry.translate(0, 0, -hatch.size / 2); // hinged at the back edge, hangs towards the wall
  lid.position.set(hatch.x, ROOM.height - 0.03, hatch.z - hatch.size / 2);
  lid.rotation.x = -1.3;
  root.add(lid);

  // Dusty light falling from the attic
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.7, 2.3, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff2c4,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.set(hatch.x, ROOM.height - 1.15, hatch.z + 0.1);
  root.add(beam);
  const spot = new THREE.SpotLight(0xfff0c8, 6, 4, 0.6, 0.6, 1.5);
  spot.position.set(hatch.x, ROOM.height + 0.3, hatch.z);
  spot.target.position.set(hatch.x, 0, hatch.z + 0.4);
  root.add(spot, spot.target);

  // Ladder leaning from the floor up into the opening
  const base = new THREE.Vector3(hatch.x, 0, -3.35);
  const top = new THREE.Vector3(hatch.x, ROOM.height + 0.2, hatch.z);
  const length = base.distanceTo(top);
  const ladder = new THREE.Group();
  const wood = std(0x9c7a52, 0.75);
  for (const side of [-1, 1]) ladder.add(box(0.05, length, 0.07, wood, side * 0.24, length / 2, 0));
  for (let y = 0.3; y < length - 0.1; y += 0.3) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 10), wood);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, y, 0);
    rung.castShadow = true;
    ladder.add(rung);
  }
  ladder.position.copy(base);
  ladder.rotation.x = -Math.atan2(base.z - top.z, top.y - base.y);
  root.add(ladder);

  // "Under construction" sign hanging from a rung; it swings on hover
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.5, 0.2); // in front of the rungs
  const signMat = new THREE.MeshStandardMaterial({ map: signTexture(signText), roughness: 0.6 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.25, 0.015), signMat);
  sign.position.y = -0.26;
  sign.castShadow = true;
  pivot.add(sign);
  const string = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6),
    std(0x222222),
  );
  string.position.y = -0.07;
  for (const side of [-1, 1]) {
    // short arms from the rails to the hanging point
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), std(0x222222));
    arm.rotation.x = Math.PI / 2;
    arm.position.set(side * 0.2, 0, -0.13);
    pivot.add(arm);
  }
  pivot.add(string);
  ladder.add(pivot);
  pivot.rotation.x = -ladder.rotation.x; // hang plumb

  scene.add(root);
  let swing = 0;
  return {
    root,
    hover: 0,
    focus: new THREE.Vector3(0, 1.75, -2.3),
    update(h, time) {
      swing += (h - swing) * 0.05;
      pivot.rotation.z = Math.sin(time * 2.2) * (0.02 + swing * 0.16);
      spot.intensity = 6 + h * 8;
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.07 + h * 0.08;
    },
    setSign(text) {
      signMat.map?.dispose();
      signMat.map = signTexture(text);
      signMat.needsUpdate = true;
    },
  };
}

function buildBookshelf(scene: THREE.Scene): Hotspot {
  const root = new THREE.Group();
  const w = 1.6;
  const h = 2.1;
  const d = 0.34;
  root.position.set(1.95, 0, ROOM.back + d / 2 + 0.01);
  const wood = std(0x5e3d26, 0.65);
  root.add(box(w, h, 0.02, wood, 0, h / 2, -d / 2 + 0.01));
  root.add(box(0.04, h, d, wood, -w / 2, h / 2, 0));
  root.add(box(0.04, h, d, wood, w / 2, h / 2, 0));
  const shelves = 5;
  const gap = (h - 0.1) / shelves;
  for (let i = 0; i <= shelves; i++) root.add(box(w, 0.035, d, wood, 0, 0.05 + i * gap, 0));

  const colors = [0x7b1e1e, 0x1f3a5f, 0x2e5e3a, 0x8a6d1d, 0x4b2e4f, 0x2b2b2b, 0xa0522d, 0x3d5a6c];
  const r = rng(42);
  let special: THREE.Mesh | null = null;
  for (let s = 0; s < shelves; s++) {
    let x = -w / 2 + 0.05;
    const y0 = 0.07 + s * gap;
    while (x < w / 2 - 0.08) {
      const bw = 0.03 + r() * 0.04;
      const bh = 0.2 + r() * 0.11;
      if (r() < 0.07) {
        x += 0.12; // a gap
        continue;
      }
      const book = box(bw, bh, 0.22 + r() * 0.06, std(colors[Math.floor(r() * colors.length)], 0.85));
      book.position.set(x + bw / 2, y0 + bh / 2, 0.01);
      if (r() < 0.15) book.rotation.z = (r() - 0.5) * 0.1;
      root.add(book);
      if (s === 2 && !special && x > -0.1) special = book;
      x += bw + 0.004;
    }
  }
  // The "Information" book: bright, slides out on hover
  const info = special ?? box(0.05, 0.28, 0.24, std(0xd4a017));
  info.material = new THREE.MeshStandardMaterial({ color: 0xe0b23a, roughness: 0.5, emissive: 0x000000 });
  const infoZ = info.position.z;
  if (!special) root.add(info);

  // Small lamp on top
  root.add(box(0.14, 0.02, 0.14, std(0x222222), 0.5, h + 0.01, 0));
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.14, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf2e1b8, emissive: 0xffc870, emissiveIntensity: 0.6, side: THREE.DoubleSide }),
  );
  shade.position.set(0.5, h + 0.2, 0);
  root.add(shade);
  const lamp = new THREE.PointLight(0xffc870, 1.2, 2.5, 2);
  lamp.position.set(0.5, h + 0.1, 0.25);
  root.add(lamp);

  scene.add(root);
  const mat = info.material as THREE.MeshStandardMaterial;
  return {
    root,
    hover: 0,
    focus: new THREE.Vector3(1.75, 1.45, -2.9),
    update(hv) {
      info.position.z = infoZ + hv * 0.14;
      mat.emissive.setRGB(hv * 0.35, hv * 0.25, 0);
      lamp.intensity = 1.2 + hv * 1.5;
    },
  };
}

function buildCeilingLamp(scene: THREE.Scene): void {
  // Flush ceiling lamp: keeps the view to the attic hatch free.
  const z = -2.0;
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.26, 0.06, 32),
    new THREE.MeshStandardMaterial({ color: 0x2f3b33, roughness: 0.4, metalness: 0.5 }),
  );
  rim.position.set(0, ROOM.height - 0.03, z);
  scene.add(rim);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.02, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff1d0 }),
  );
  glass.position.set(0, ROOM.height - 0.065, z);
  scene.add(glass);

  const light = new THREE.PointLight(0xffd9a0, 14, 9, 1.6);
  light.position.set(0, ROOM.height - 0.35, z);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.002;
  light.shadow.radius = 4;
  scene.add(light);
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x332820, 0.55));
}

export function createLobby(container: HTMLElement, cb: LobbyCallbacks, opts: { reducedMotion: boolean; signText: string }): Lobby {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x15120f);
  scene.fog = new THREE.Fog(0x15120f, 6, 14);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 40);
  camera.position.copy(CAMERA_HOME);

  buildRoom(scene);
  buildCeilingLamp(scene);
  const attic = buildAttic(scene, opts.signText);
  const spots: Record<HotspotId, Hotspot> = {
    garage: buildGarageDoor(scene),
    attic,
    info: buildBookshelf(scene),
  };
  for (const id of HOTSPOTS) spots[id].root.traverse((o) => (o.userData.hotspot = id));

  // --- sizing: keep the whole back wall (about 64° horizontally) in view, also in portrait
  function resize(): void {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const hfov = THREE.MathUtils.degToRad(64);
    const vfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / camera.aspect));
    camera.fov = THREE.MathUtils.clamp(vfov, 46, 100);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // --- picking
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointer = new THREE.Vector2(0, 0); // -1..1, for the parallax
  let hovered: HotspotId | null = null;
  let external: HotspotId | null = null;
  let busy = false;

  function pick(clientX: number, clientY: number): HotspotId | null {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(HOTSPOTS.map((id) => spots[id].root), true)[0];
    return (hit?.object.userData.hotspot as HotspotId | undefined) ?? null;
  }

  function onMove(e: PointerEvent): void {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    if (busy || e.pointerType === "touch") return;
    const id = pick(e.clientX, e.clientY);
    if (id !== hovered) {
      hovered = id;
      renderer.domElement.style.cursor = id ? "pointer" : "";
    }
    cb.onHover(id, e.clientX, e.clientY);
  }
  function onLeave(): void {
    hovered = null;
    cb.onHover(null, 0, 0);
  }
  let downAt: { x: number; y: number } | null = null;
  function onDown(e: PointerEvent): void {
    downAt = { x: e.clientX, y: e.clientY };
  }
  function onUp(e: PointerEvent): void {
    if (!downAt || busy) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    downAt = null;
    if (moved > 10) return;
    const id = pick(e.clientX, e.clientY);
    if (id) cb.onActivate(id);
  }
  const el = renderer.domElement;
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerleave", onLeave);
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointerup", onUp);

  // --- camera: gentle parallax, and a short step towards a hotspot
  const look = LOOK_AT.clone();
  const camTarget = CAMERA_HOME.clone();
  const lookTarget = LOOK_AT.clone();
  let step: { from: THREE.Vector3; to: THREE.Vector3; lookFrom: THREE.Vector3; lookTo: THREE.Vector3; t0: number; dur: number; done: () => void } | null = null;

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    for (const id of HOTSPOTS) {
      const s = spots[id];
      const target = hovered === id || external === id ? 1 : 0;
      s.hover += (target - s.hover) * Math.min(1, dt * (opts.reducedMotion ? 30 : 8));
      s.update(s.hover, opts.reducedMotion ? 0 : time);
    }

    if (step) {
      const k = Math.min(1, (performance.now() - step.t0) / step.dur);
      const e = k * k * (3 - 2 * k);
      camera.position.lerpVectors(step.from, step.to, e);
      look.lerpVectors(step.lookFrom, step.lookTo, e);
      if (k >= 1) {
        const done = step.done;
        step = null;
        done();
      }
    } else {
      const sway = opts.reducedMotion ? 0 : 1;
      camTarget.set(
        CAMERA_HOME.x + pointer.x * 0.25 * sway,
        CAMERA_HOME.y + pointer.y * 0.1 * sway + Math.sin(time * 0.6) * 0.012 * sway,
        CAMERA_HOME.z,
      );
      lookTarget.set(LOOK_AT.x + pointer.x * 0.35 * sway, LOOK_AT.y + pointer.y * 0.2 * sway, LOOK_AT.z);
      camera.position.lerp(camTarget, Math.min(1, dt * 3));
      look.lerp(lookTarget, Math.min(1, dt * 3));
    }
    camera.lookAt(look);
    renderer.render(scene, camera);
  });

  return {
    highlight(id) {
      external = id;
    },
    stepTowards(id) {
      if (opts.reducedMotion) return Promise.resolve();
      busy = true;
      const focus = spots[id].focus;
      const lookTo = new THREE.Vector3();
      spots[id].root.getWorldPosition(lookTo);
      lookTo.y = 1.2;
      return new Promise((resolve) => {
        step = {
          from: camera.position.clone(),
          to: focus.clone(),
          lookFrom: look.clone(),
          lookTo,
          t0: performance.now(),
          dur: 750,
          done: () => {
            busy = false;
            resolve();
          },
        };
      });
    },
    setSignText(text) {
      attic.setSign(text);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      renderer.dispose();
      el.remove();
    },
  };
}
