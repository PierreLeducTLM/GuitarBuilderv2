import { type Design, guitarModel } from "@gb/geometry";
import { finish as tokens } from "@gb/ui/tokens";
import {
  ACESFilmicToneMapping,
  BackSide,
  type CanvasTexture,
  DirectionalLight,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  type Material,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  SpotLight,
  type Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { type Finish, linearColor, PART_MATERIAL } from "./finish";
import {
  BODY_PARTS,
  buildGeometries,
  disposeGeometries,
  type GuitarGeometries,
  PART_NAMES,
  type PartName,
} from "./geometry";
import { presetCamera, type ViewPreset } from "./views";
import {
  DEFAULT_BACK_WOOD,
  isPhotoSlot,
  type ModelTrim,
  NO_MODEL_TRIM,
  type PhotoSlot,
  type PhotoSurface,
  photoSurfaces,
  slotOf,
  slotPhoto,
  slotWood,
  type WoodChoices,
  type WoodMaterials,
} from "./woods";

/**
 * The 3D stage: renderer, studio lighting, camera and controls, and the guitar group
 * (design decisions 3 and 4). It renders on demand: after a rebuild, while the camera
 * moves, and never in a constant loop.
 */

/** Light intensities in three.js's physical units (r155 and later). */
const KEY = 3.9;
const FILL = 1.55;
const RIM = 1.9;
const EXPOSURE = 0.9;
/** A camera move between presets, in ms. */
const TWEEN = 700;
/** One arrow key press turns the camera by this angle. */
const KEY_STEP = Math.PI / 18;

/**
 * Studio colours are read as linear light, as the approved prototype's three.js r147
 * read them (see `linearColor`). Read as sRGB, the dome is about five times darker and
 * the metals, which mostly reflect it, turn black.
 */
const linear = linearColor;

/** A dim photo studio: a dark graded dome and three softboxes. */
function studio(): Scene {
  const env = new Scene();
  const dome = new SphereGeometry(50, 48, 24);
  const low = linear(tokens.light.domeLow);
  const high = linear(tokens.light.domeHigh);
  const position = dome.getAttribute("position");
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const k = (position.getY(i) / 50 + 1) / 2;
    const c = low.clone().lerp(high, k ** 1.6);
    colors.push(c.r, c.g, c.b);
  }
  dome.setAttribute("color", new Float32BufferAttribute(colors, 3));
  env.add(new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  const box = (w: number, h: number, at: [number, number, number], power: number) => {
    const color = linear(tokens.light.key).multiplyScalar(power);
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color, side: DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  box(26, 18, [-24, 22, 30], 5);
  box(6, 40, [42, 4, -14], 3.2);
  box(30, 8, [0, 45, 6], 2.2);
  return env;
}

function disposeScene(scene: Scene) {
  scene.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshBasicMaterial).dispose();
    }
  });
}

export interface StageOptions {
  /** Jump to a preset instead of moving the camera (prefers-reduced-motion). */
  reducedMotion: boolean;
  /** The striped environment for the reflection lines, drawn by the finish. */
  finish: Finish;
  /** The species materials of chosen woods (design-woods); without it, the default finish. */
  woods?: WoodMaterials;
}

export interface Stage {
  readonly renderer: WebGLRenderer;
  readonly camera: PerspectiveCamera;
  readonly controls: OrbitControls;
  /** Rebuilds the guitar for a design; the camera stays where it is. */
  setDesign(design: Design): void;
  setReflection(on: boolean): void;
  /** Shows the chosen woods; the geometry and the camera stay. */
  setWoods(choices: WoodChoices): void;
  /**
   * Shows the rosette and pickguard from parts' photos, each once its photo has loaded
   * (design-trim); the camera stays.
   */
  setTrim(trim: ModelTrim): void;
  setView(preset: ViewPreset, instant?: boolean): void;
  resize(width: number, height: number): void;
  /** Turns the camera around the target by whole key steps. */
  orbit(left: number, up: number): void;
  render(): void;
  dispose(): void;
}

export function createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 100, 20000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 150;
  controls.maxDistance = 6000;

  const pmrem = new PMREMGenerator(renderer);
  const room = studio();
  const environment = pmrem.fromScene(room, 0.02).texture;
  disposeScene(room);
  scene.environment = environment;
  const stripes = options.finish.textures.stripes as CanvasTexture;
  stripes.mapping = EquirectangularReflectionMapping;
  const stripeEnvironment: Texture = pmrem.fromEquirectangular(stripes).texture;
  options.finish.mirror.envMap = stripeEnvironment;

  const key = new SpotLight(linear(tokens.light.key), KEY, 0, 0.42, 1, 0);
  key.position.set(-1500, 1900, 2600);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1500;
  key.shadow.camera.far = 5500;
  key.shadow.bias = -0.0004;
  key.shadow.radius = 4;
  scene.add(key, key.target);
  scene.add(new HemisphereLight(linear(tokens.light.sky), linear(tokens.light.ground), FILL));
  const rim = new DirectionalLight(linear(tokens.light.rim), RIM);
  rim.position.set(900, 200, -900);
  scene.add(rim);

  let guitar: Group | null = null;
  let geometries: GuitarGeometries | null = null;
  let meshes: Mesh[] = [];
  let reflection = false;
  let woods: WoodChoices = {};
  let trim: ModelTrim = NO_MODEL_TRIM;
  /** The materials of the trim shown, once their photos have loaded. */
  let trimShown: { rosette: Material | null; pickguard: Material | null } = {
    rosette: null,
    pickguard: null,
  };
  let design: Design | null = null;
  /** The sizes the photo slots' textures stand for, for the current design. */
  let surfaces: Readonly<Record<PhotoSlot, PhotoSurface>> | null = null;
  let tween: {
    from: [Vector3, Vector3];
    to: [Vector3, Vector3];
    /** The guitar's turn about Z, from and to (view-presets: Playing position). */
    roll: [number, number];
    start: number;
  } | null = null;
  /** The guitar's current turn about Z; kept when it is rebuilt. */
  let roll = 0;
  let frame = 0;
  let disposed = false;

  function render() {
    if (disposed) return;
    renderer.render(scene, camera);
  }

  /** Renders on the next frame, and keeps going while damping or a tween moves the camera. */
  function requestRender() {
    if (frame || disposed) return;
    frame = requestAnimationFrame((now) => {
      frame = 0;
      let moving = false;
      if (tween) {
        const k = Math.min(1, (now - tween.start) / TWEEN);
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        camera.position.lerpVectors(tween.from[0], tween.to[0], e);
        controls.target.lerpVectors(tween.from[1], tween.to[1], e);
        turn(tween.roll[0] + (tween.roll[1] - tween.roll[0]) * e);
        if (k === 1) tween = null;
        moving = true;
      }
      if (controls.update()) moving = true;
      render();
      if (moving) requestRender();
    });
  }
  controls.addEventListener("change", requestRender);

  /** The material of a mesh: the mirror, a chosen wood or the default finish. */
  function materialOf(name: PartName) {
    // While the reflection lines are on, the body is a mirror whatever its wood.
    if (reflection && BODY_PARTS.includes(name)) return options.finish.mirror;
    if (name === "rosettePhoto" && trimShown.rosette) return trimShown.rosette;
    if (name === "pickguard" && trimShown.pickguard) return trimShown.pickguard;
    // A headstock veneer or a heel cap shows its species, whatever the Neck part's (neck-details).
    const veneer =
      name === "headstockFace"
        ? design?.neckDetails?.faceVeneer
        : name === "headstockBack"
          ? design?.neckDetails?.backVeneer
          : name === "heelCapVeneer"
            ? design?.neckDetails?.heelCap
            : null;
    if (veneer && options.woods) return options.woods.veneer(veneer);
    const slot = slotOf(name);
    // Only a two-piece back has a centre strip, unless the design has none (Back Centre Strip).
    const strip = !(slot === "back" && trim.noBackStrip);
    // A part's photo, once loaded, takes the place of its species (Part Photos on the Model).
    const photo = slot ? slotPhoto(slot, woods[slot]) : null;
    if (slot && isPhotoSlot(slot) && photo && options.woods && surfaces) {
      const material = options.woods.photoMaterial(
        slot,
        photo,
        woods[slot]?.pieces ?? 1,
        surfaces[slot],
        () => {
          if (!disposed) applyMaterials();
        },
        strip,
      );
      if (material) return material;
    }
    const wood = slot ? slotWood(slot, woods[slot]) : null;
    // The default back without its strip: the default wood's species texture, two pieces.
    if (slot === "back" && !wood && !strip && options.woods) {
      return options.woods.material("back", DEFAULT_BACK_WOOD, 2, false);
    }
    if (!slot || !wood || !options.woods) return options.finish.materials[PART_MATERIAL[name]];
    return options.woods.material(slot, wood, woods[slot]?.pieces ?? 1, strip);
  }

  /** Turns the guitar about the Z axis, through the body's neck end. */
  function turn(angle: number) {
    roll = angle;
    if (guitar) guitar.rotation.z = angle;
  }

  function applyMaterials() {
    for (const m of meshes) m.material = materialOf(m.name as PartName);
    requestRender();
  }

  /** A trim photo has loaded: the guitar is built again with it. */
  function trimReady() {
    if (!disposed && design) build(design);
  }

  function build(next: Design) {
    design = next;
    surfaces = photoSurfaces(guitarModel(next));
    const materials = options.woods;
    const rosette =
      trim.rosette && materials
        ? materials.trimMaterial("rosette", trim.rosette.photo, trim.rosette.motif, trimReady)
        : null;
    const pickguard =
      trim.pickguard && !trim.noPickguard && materials
        ? materials.trimMaterial("pickguard", trim.pickguard.photo, trim.pickguard.motif, trimReady)
        : null;
    trimShown = { rosette, pickguard };
    const built = buildGeometries(next, {
      rosette: rosette ? trim.rosette?.motif : null,
      pickguard: pickguard ? trim.pickguard?.motif : null,
      position: trim.position,
      noPickguard: trim.noPickguard === true,
    });
    const group = new Group();
    const made: Mesh[] = [];
    for (const name of PART_NAMES) {
      const mesh = new Mesh(built[name], options.finish.materials[PART_MATERIAL[name]]);
      mesh.name = name;
      mesh.castShadow = name !== "interior";
      mesh.receiveShadow = true;
      group.add(mesh);
      made.push(mesh);
    }
    if (guitar) scene.remove(guitar);
    if (geometries) disposeGeometries(geometries);
    guitar = group;
    group.rotation.z = roll;
    geometries = built;
    meshes = made;
    scene.add(group);
    applyMaterials();
  }

  function setView(preset: ViewPreset, instant = false) {
    if (!design) return;
    const to = presetCamera(guitarModel(design), preset, camera.fov, camera.aspect);
    const position = new Vector3(...to.position);
    const target = new Vector3(...to.target);
    if (instant || options.reducedMotion) {
      tween = null;
      turn(to.roll);
      camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
      requestRender();
      return;
    }
    tween = {
      from: [camera.position.clone(), controls.target.clone()],
      to: [position, target],
      roll: [roll, to.roll],
      start: performance.now(),
    };
    requestRender();
  }

  function orbit(left: number, up: number) {
    const offset = camera.position.clone().sub(controls.target);
    const radius = offset.length();
    let theta = Math.atan2(offset.x, offset.z) - left * KEY_STEP;
    let phi = Math.acos(Math.min(1, Math.max(-1, offset.y / radius))) - up * KEY_STEP;
    phi = Math.min(Math.PI - 0.01, Math.max(0.01, phi));
    theta = ((theta + Math.PI) % (2 * Math.PI)) - Math.PI;
    camera.position.set(
      controls.target.x + radius * Math.sin(phi) * Math.sin(theta),
      controls.target.y + radius * Math.cos(phi),
      controls.target.z + radius * Math.sin(phi) * Math.cos(theta),
    );
    camera.lookAt(controls.target);
    // A key press ends a movement: the guitar takes the turn it was heading for.
    if (tween) turn(tween.roll[1]);
    tween = null;
    controls.update();
    requestRender();
  }

  return {
    renderer,
    camera,
    controls,
    setDesign: build,
    setTrim(next) {
      trim = next;
      if (design) build(design);
    },
    setWoods(choices) {
      woods = choices;
      applyMaterials();
    },
    setReflection(on) {
      reflection = on;
      applyMaterials();
      requestRender();
    },
    setView,
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      requestRender();
    },
    orbit,
    render,
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      controls.removeEventListener("change", requestRender);
      controls.dispose();
      if (geometries) disposeGeometries(geometries);
      environment.dispose();
      stripeEnvironment.dispose();
      pmrem.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}
