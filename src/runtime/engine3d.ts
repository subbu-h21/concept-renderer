import * as THREE from 'three/webgpu';
import {
  builtinAOContext,
  color as tslColor,
  float,
  fog as tslFog,
  mix,
  mrt,
  normalView,
  pass,
  rangeFogFactor,
  rtt,
  screenUV,
  smoothstep,
  uniform,
  vec2,
} from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { outline } from 'three/addons/tsl/display/OutlineNode.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import CameraControls from 'camera-controls';
import { kit3d, type Kit3D } from './kit3d';
import { LabelLayer, type Label, type LabelOptions } from './labels';
import { createHud, type Hud } from './hud';
import { theme } from './theme';
import { sound, type Sound } from './sound';
import type { Frame, SceneDef, Vec3 } from './types';

CameraControls.install({
  THREE: {
    Vector2: THREE.Vector2,
    Vector3: THREE.Vector3,
    Vector4: THREE.Vector4,
    Quaternion: THREE.Quaternion,
    Matrix4: THREE.Matrix4,
    Spherical: THREE.Spherical,
    Box3: THREE.Box3,
    Sphere: THREE.Sphere,
    Raycaster: THREE.Raycaster,
  },
});

export interface Ctx3D {
  THREE: typeof THREE;
  kit: Kit3D;
  /** Add objects to the scene (they are parented to the scene root). */
  add<T extends THREE.Object3D>(...objs: T[]): T;
  label(target: THREE.Object3D | Vec3, text: string, options?: LabelOptions): Label;
  /** Outline + glow these objects this frame (call from update; pass [] for none). */
  highlight(objs: THREE.Object3D[]): void;
  hud: Hud;
  theme: typeof theme;
  camera: THREE.PerspectiveCamera;
  /**
   * A pre-rendered clip (e.g. a Blender fluid simulation with a transparent background) layered between
   * the live 3D view and the labels. Rendered with the step's camera, it lines up with the live model:
   * lock the camera while it is visible. Scrub it from update(): clip.seek(0..1), clip.opacity = 0..1.
   */
  clip(src: string): Clip;
  /** Stop the teacher orbiting/zooming (e.g. while a pre-rendered clip is shown). */
  lockCamera(on: boolean): void;
  /** Fade everything into the backdrop between `near` and `far` (distance from the camera). For big
   *  environments (a street, a room) so they end softly instead of at a hard edge. */
  fog(near: number, far: number, color?: THREE.ColorRepresentation): void;
  /**
   * Change the studio (call once, in setup). `background`: [centre colour, edge colour]; `ground: false` removes the
   * floor shadow (things floating in water); `bloom` 0..1 makes bright and glowing parts bleed light; `light` scales
   * the main light; `ao: false` skips contact shadows (cheaper, for mostly see-through scenes). `classroom: true`
   * switches labels and readouts to big, bright ones for young pupils (use with a light background).
   */
  look(o: { background?: [THREE.ColorRepresentation, THREE.ColorRepresentation]; ground?: boolean; bloom?: number; light?: number; ao?: boolean; classroom?: boolean }): void;
  /** Live sound effects (skids, gear teeth, sliding metal). Set levels every frame from the scene state; see sound.ts. */
  sound: Sound;
  /**
   * Let the teacher grab `obj` (or any part of it) with the mouse or a finger and slide it along `axis` (world
   * direction). The engine only turns the hand's movement into a number: `drag.value`, kept between `min` and `max`.
   * In update: while `drag.touched` is false, write the scripted position into `drag.value` (so a grab starts from
   * where the object is); once it is true (the object has been grabbed in this step), read `drag.value` and place the
   * object from it. `drag.velocity` is the hand's speed along the axis (units per real second, smoothed; 0 when let go).
   * `steps` limits grabbing to those steps (default: all). `touched` resets when the step changes.
   */
  draggable(obj: THREE.Object3D, opts: { axis: Vec3; min: number; max: number; steps?: number[] }): Drag;
}

export interface Drag {
  value: number;
  /** Being held right now. */
  readonly held: boolean;
  /** Grabbed at some point during the current step. */
  readonly touched: boolean;
  /** Units per second along the axis while held (smoothed), easing to 0 once let go. */
  readonly velocity: number;
}

interface DragImpl extends Drag {
  obj: THREE.Object3D;
  axis: THREE.Vector3;
  min: number;
  max: number;
  steps?: number[];
  held: boolean;
  touched: boolean;
  velocity: number;
  step: number;
  last: number;
}

export interface Clip {
  el: HTMLVideoElement;
  /** Show frame at fraction k of the clip (0 = first frame, 1 = last). */
  seek(k: number): void;
  opacity: number;
  /** Resolves once the clip can be shown (metadata loaded). */
  ready: Promise<void>;
}

export interface EngineOptions {
  quality: 'high' | 'low';
  /** Snapshot mode: no damping, no auto-render loop concerns. */
  snap: boolean;
}

export class Engine3D {
  renderer!: THREE.WebGPURenderer;
  scene = new THREE.Scene();
  root = new THREE.Group();
  camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.01, 500);
  controls!: CameraControls;
  labels: LabelLayer;
  hud: Hud;
  ctx!: Ctx3D;
  state: unknown;
  pipeline: THREE.RenderPipeline | null = null;
  selected: THREE.Object3D[] = [];
  glow = uniform(0);
  bounds = new THREE.Box3();
  backend = 'unknown';
  /** Studio options a scene may change in setup (ctx.look). */
  private look = { bloom: 0, ao: true };
  private key = new THREE.DirectionalLight(0xfff4e8, 3.2);
  private ground!: THREE.Mesh;
  private lastStepForCamera = -1;
  private drags: DragImpl[] = [];
  private grab: { d: DragImpl; plane: THREE.Plane; start: THREE.Vector3; v0: number; id: number } | null = null;
  private cameraLocked = false;
  private curStep = 0;

  constructor(private container: HTMLElement, private def: SceneDef<Ctx3D>, private opts: EngineOptions) {
    this.labels = new LabelLayer(container);
    this.hud = createHud(container);
  }

  async init() {
    const r = new THREE.WebGPURenderer({ antialias: true, alpha: false });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.prepend(r.domElement);
    r.domElement.classList.add('cr-canvas');
    await r.init();
    this.renderer = r;
    this.backend = (r.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2';

    // studio backdrop: soft vertical gradient with a vignette
    const vign = smoothstep(float(1.25), float(0.2), screenUV.sub(vec2(0.5, 0.55)).length().mul(1.6));
    this.scene.backgroundNode = mix(tslColor(new THREE.Color(theme.bgBottom)), tslColor(new THREE.Color(theme.bgTop)), screenUV.y.oneMinus().mul(vign));

    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;

    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    (this.key.shadow as any).radius = 6;
    const rim = new THREE.DirectionalLight(0x9fc4ff, 0.9);
    rim.position.set(-6, 4, -6);
    this.scene.add(this.key, this.key.target, rim, new THREE.HemisphereLight(0xdfe8ff, 0x1a1d22, 0.2));

    this.ground = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.ShadowMaterial({ opacity: 0.32 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground, this.root);

    this.controls = new CameraControls(this.camera, r.domElement);
    this.controls.smoothTime = this.opts.snap ? 0 : 0.45;
    this.controls.draggingSmoothTime = 0.12;
    this.controls.dollyToCursor = true;

    this.ctx = {
      THREE,
      kit: kit3d,
      add: (...objs) => {
        this.root.add(...objs);
        return objs[0];
      },
      label: (target, text, options) => this.labels.add(target, text, options),
      highlight: (objs) => {
        this.selected.length = 0;
        this.selected.push(...objs);
      },
      hud: this.hud,
      theme,
      camera: this.camera,
      clip: (src) => this.makeClip(src),
      lockCamera: (on) => {
        this.cameraLocked = on;
        this.controls.enabled = !on && !this.grab;
      },
      draggable: (obj, o) => {
        const d: DragImpl = { obj, axis: new THREE.Vector3(...o.axis).normalize(), min: o.min, max: o.max, steps: o.steps, value: o.min, held: false, touched: false, velocity: 0, step: -1, last: o.min };
        this.drags.push(d);
        return d;
      },
      sound,
      look: (o) => {
        if (o.background) {
          const glow = smoothstep(float(1.15), float(0.0), screenUV.sub(vec2(0.5, 0.48)).length().mul(1.5));
          this.scene.backgroundNode = mix(tslColor(new THREE.Color(o.background[1])), tslColor(new THREE.Color(o.background[0])), glow);
        }
        if (o.classroom) this.container.classList.add('cr-classroom');
        if (o.ground === false) this.ground.visible = false;
        if (o.light !== undefined) this.key.intensity = 3.2 * o.light;
        if (o.bloom !== undefined) this.look.bloom = o.bloom;
        if (o.ao !== undefined) this.look.ao = o.ao;
      },
      fog: (near, far, c = theme.bgBottom) => {
        this.scene.fogNode = tslFog(tslColor(new THREE.Color(c)), rangeFogFactor(near, far));
      },
    };

    this.state = await this.def.setup(this.ctx);
    if (this.drags.length && !this.opts.snap) this.listenForDrags();
    this.fitStage();
    if (this.opts.quality === 'high') this.buildPipeline();
    this.resize();
    // Compile every shader now, during loading. Large shaders take seconds to compile on some
    // platforms (D3D on Windows); doing it lazily would freeze the lesson mid-playback.
    try {
      const hidden: THREE.Object3D[] = [];
      this.root.traverse((o) => {
        if (!o.visible) {
          o.visible = true;
          hidden.push(o);
        }
      });
      await this.renderer.compileAsync(this.scene, this.camera);
      // draw everything once, so big models are already on the graphics card when a later step reveals them
      const culled: THREE.Object3D[] = [];
      this.root.traverse((o) => {
        if (o.frustumCulled) {
          o.frustumCulled = false;
          culled.push(o);
        }
      });
      if (this.pipeline) this.pipeline.render();
      else this.renderer.render(this.scene, this.camera);
      culled.forEach((o) => (o.frustumCulled = true));
      hidden.forEach((o) => (o.visible = false));
      if (this.pipeline) this.pipeline.render();
      else this.renderer.render(this.scene, this.camera);
    } catch (err) {
      console.warn('[engine3d] precompile failed (will compile lazily)', err);
    }
    new ResizeObserver(() => this.resize()).observe(this.container);
  }

  /** Size ground, shadows and default camera to whatever the scene built. */
  private fitStage() {
    this.root.updateMatrixWorld(true);
    // objects flagged `userData.ignoreBounds` (a long road, a backdrop) don't set the framing or zoom limits
    this.bounds.makeEmpty();
    for (const child of this.root.children) if (!child.userData.ignoreBounds) this.bounds.expandByObject(child, true);
    if (this.bounds.isEmpty()) this.bounds.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
    const size = this.bounds.getSize(new THREE.Vector3());
    const center = this.bounds.getCenter(new THREE.Vector3());
    const radius = Math.max(size.length() / 2, 0.1);
    this.labels.center.copy(center);

    this.ground.position.set(center.x, this.bounds.min.y - radius * 0.002, center.z);
    this.ground.scale.setScalar(radius * 4);

    this.key.position.copy(center).add(new THREE.Vector3(radius * 1.6, radius * 3, radius * 2));
    this.key.target.position.copy(center);
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -radius * 1.6;
    sc.right = sc.top = radius * 1.6;
    sc.near = radius * 0.5;
    sc.far = radius * 8;
    sc.updateProjectionMatrix();

    this.camera.near = radius / 200;
    this.camera.far = radius * 60;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = radius * 0.2;
    this.controls.maxDistance = radius * 12;
    this.controls.setLookAt(center.x + radius * 1.5, center.y + radius * 0.9, center.z + radius * 2.4, center.x, center.y, center.z, false);
  }

  private buildPipeline() {
    try {
      const radius = Math.max(this.bounds.getSize(new THREE.Vector3()).length() / 2, 0.1);
      const pipeline = new THREE.RenderPipeline(this.renderer);

      const scenePass = pass(this.scene, this.camera);
      if (this.look.ao) {
        // AO only needs depth + normals: render them with a plain material (not every object's full shading a
        // second time), opaque objects only, at half resolution — this pass was most of the frame cost.
        const prePass = pass(this.scene, this.camera);
        prePass.setMRT(mrt({ output: normalView }));
        prePass.overrideMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
        prePass.transparent = false;
        prePass.setResolutionScale(0.5);
        const aoPass = ao(prePass.getTextureNode('depth'), prePass.getTextureNode(), this.camera);
        aoPass.radius.value = radius * 0.12;
        aoPass.resolutionScale = 0.5;

        // smooth the AO's sampling noise (it shows as speckle on close-ups), once, into its own half-size texture
        const smoothAO = rtt(denoise(aoPass.getTextureNode(), prePass.getTextureNode('depth'), prePass.getTextureNode(), this.camera));
        smoothAO.setResolutionScale(0.5);
        scenePass.contextNode = builtinAOContext(smoothAO.sample(screenUV).r);
      }

      const outlinePass = outline(this.scene, this.camera, {
        selectedObjects: this.selected,
        edgeThickness: uniform(1.6),
        edgeGlow: this.glow,
      });
      // the outline effect draws the whole scene twice more; skip that while nothing is highlighted
      // (one last pass after the highlight ends clears it)
      const drawOutline = outlinePass.updateBefore.bind(outlinePass);
      let outlined = true;
      outlinePass.updateBefore = (frame) => {
        const any = this.selected.length > 0;
        if (any || outlined) drawOutline(frame);
        outlined = any;
      };
      const accent = tslColor(new THREE.Color(theme.accent));
      const { visibleEdge, hiddenEdge } = outlinePass;
      const edge = visibleEdge.mul(accent).mul(3.2).add(hiddenEdge.mul(accent).mul(0.9));

      const lit = this.look.bloom > 0 ? scenePass.add(bloom(scenePass.getTextureNode(), this.look.bloom, 0.55, 0.72)) : scenePass;
      pipeline.outputNode = lit.add(edge);
      this.pipeline = pipeline;
    } catch (err) {
      console.warn('[engine3d] post-processing unavailable, rendering without it', err);
      this.pipeline = null;
    }
  }

  private clips: Clip[] = [];
  private makeClip(src: string): Clip {
    const v = document.createElement('video');
    v.src = src.startsWith('/') || src.startsWith('http') ? src : `/data/assets/${src}`;
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.className = 'cr-clip';
    this.renderer.domElement.after(v);
    let op = 0;
    let want = 0;
    let pending = false;
    const ready = new Promise<void>((res) => {
      if (v.readyState >= 1) res();
      else v.addEventListener('loadedmetadata', () => res(), { once: true });
      v.addEventListener('error', () => res(), { once: true });
    });
    const apply = () => {
      if (!v.duration || pending) return;
      const t = Math.min(Math.max(want, 0), 1) * Math.max(v.duration - 0.04, 0);
      if (Math.abs(v.currentTime - t) < 0.02) return;
      pending = true;
      v.currentTime = t;
    };
    v.addEventListener('seeked', () => {
      pending = false;
      apply();
    });
    const clip: Clip = {
      el: v,
      ready,
      seek(k) {
        want = k;
        apply();
      },
      get opacity() {
        return op;
      },
      set opacity(x: number) {
        op = x;
        v.style.opacity = x.toFixed(3);
        v.style.visibility = x > 0.005 ? 'visible' : 'hidden';
      },
    };
    clip.opacity = 0;
    this.clips.push(clip);
    return clip;
  }

  // ---------------------------------------------------------------- dragging objects (ctx.draggable)

  private ray = new THREE.Raycaster();
  private pointerRay(ev: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(ndc, this.camera);
    return this.ray.ray;
  }

  /** The draggable under the pointer (only those allowed in this step), with the point hit. */
  private pick(ev: PointerEvent) {
    const live = this.drags.filter((d) => !d.steps || d.steps.includes(this.curStep));
    if (!live.length) return null;
    this.pointerRay(ev);
    let best: { d: DragImpl; point: THREE.Vector3; dist: number } | null = null;
    for (const d of live) {
      if (!d.obj.visible) continue;
      const hit = this.ray.intersectObject(d.obj, true).find((h) => (h.object as THREE.Mesh).isMesh && !(h.object as any).isInstancedMesh);
      if (hit && (!best || hit.distance < best.dist)) best = { d, point: hit.point.clone(), dist: hit.distance };
    }
    return best;
  }

  private listenForDrags() {
    const canvas = this.renderer.domElement;
    // capture on the container, so a grab is seen before the camera controls (on the canvas) start an orbit
    this.container.addEventListener(
      'pointerdown',
      (ev) => {
        if (ev.button !== 0) return;
        const hit = this.pick(ev);
        if (!hit) return;
        ev.stopPropagation();
        ev.preventDefault();
        // drag in the plane that contains the axis through the grab point and faces the camera as much as it can
        const view = this.camera.getWorldDirection(new THREE.Vector3());
        const n = view.clone().addScaledVector(hit.d.axis, -view.dot(hit.d.axis));
        if (n.lengthSq() < 1e-6) n.copy(this.camera.up);
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n.normalize(), hit.point);
        this.grab = { d: hit.d, plane, start: hit.point, v0: hit.d.value, id: ev.pointerId };
        hit.d.held = hit.d.touched = true;
        sound.setHand(true);
        hit.d.last = hit.d.value;
        this.controls.enabled = false;
        canvas.style.cursor = 'grabbing';
        try {
          canvas.setPointerCapture(ev.pointerId);
        } catch {}
      },
      { capture: true },
    );
    canvas.addEventListener('pointermove', (ev) => {
      if (this.grab && ev.pointerId === this.grab.id) {
        const p = this.pointerRay(ev).intersectPlane(this.grab.plane, new THREE.Vector3());
        if (p) {
          const g = this.grab;
          g.d.value = Math.min(g.d.max, Math.max(g.d.min, g.v0 + p.sub(g.start).dot(g.d.axis)));
        }
        return;
      }
      if (ev.buttons) return; // orbiting the camera
      canvas.style.cursor = this.pick(ev) ? 'grab' : '';
    });
    const release = (ev: PointerEvent) => {
      if (!this.grab || ev.pointerId !== this.grab.id) return;
      this.grab.d.held = false;
      this.grab = null;
      sound.setHand(false);
      this.controls.enabled = !this.cameraLocked;
      canvas.style.cursor = '';
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  /** Per frame: reset drags when the step changes, and measure the hand's speed in real time. */
  private updateDrags(step: number, dt: number) {
    this.curStep = step;
    for (const d of this.drags) {
      if (d.step !== step) {
        d.step = step;
        if (!d.held) d.touched = false;
      }
      if (dt <= 0) continue;
      const raw = d.held ? (d.value - d.last) / dt : 0;
      d.velocity += (raw - d.velocity) * Math.min(1, dt / 0.07);
      if (!d.held && Math.abs(d.velocity) < 1e-3) d.velocity = 0;
      d.last = d.value;
    }
  }

  resize() {
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Glide the camera to the pose of a step (if the step defines one). */
  onStep(step: number, animate: boolean) {
    if (step === this.lastStepForCamera && animate) return;
    this.lastStepForCamera = step;
    // use the latest camera defined at or before this step
    for (let i = step; i >= 0; i--) {
      const cam = this.def.steps[i]?.camera;
      if (cam) {
        this.controls.setLookAt(...cam.pos, ...cam.target, animate && !this.opts.snap);
        return;
      }
    }
  }

  /** Teacher-facing "reset view" button. */
  resetView() {
    this.lastStepForCamera = -1;
    this.fitStage();
  }

  render(f: Frame, dt: number) {
    this.selected.length = 0;
    if (this.drags.length) this.updateDrags(f.step, this.opts.snap ? 0 : dt);
    sound.beginFrame();
    this.def.update(this.ctx, this.state, f);
    sound.endFrame();
    this.glow.value = 0.5 + 0.5 * Math.sin(f.time * 4);
    this.controls.update(this.opts.snap ? 1 : dt);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    // the renderer refreshes these only when it draws, which is after the labels: without this, labels are placed
    // with last frame's camera and trail the model by a frame while it is dragged
    this.camera.updateMatrixWorld();
    this.labels.update(this.camera, w, h, (steps) => f.visible(steps));
    if (this.pipeline) this.pipeline.render();
    else this.renderer.render(this.scene, this.camera);
  }

  setLabels(on: boolean) {
    this.labels.enabled = on;
  }
}
