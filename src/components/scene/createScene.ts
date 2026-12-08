// Escena 3D: esfera de Fibonacci, núcleo de luz,
// conexiones a 3 vecinos y animación de entrada adaptativa según los nombres en cola.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export type SceneOptions = {
  fonts: [family: string, scale: number][];
  bgColor: string;
  trailColor: string;
  coreColor: string;
  onCount: (count: number) => void;
  /** Texto del aviso de arriba, por ejemplo "Ana acaba de encender su luz". */
  onAnnounce: (text: string) => void;
};

export const CAPACITY = 320;
const R = 11;
const FRONT_DIST = 14;

/**
 * Niveles de animación según cuántos nombres hay en cola:
 * take = cuántos entran juntos, hold = segundos de resaltado, big = tamaño al frente.
 */
const LEVELS = [
  { upTo: 2, take: 1, hold: 3.8, big: 3.2 }, // completa, uno por uno
  { upTo: 5, take: 3, hold: 3, big: 2.4 }, // en grupo
  { upTo: 15, take: 5, hold: 2, big: 1.9 }, // lluvia de luces
  { upTo: Infinity, take: Infinity, hold: 0, big: 0 }, // explosión del núcleo
] as const;
const MAX_SPARKS = 5;

/** Un nombre en la pantalla; id es el del mensaje en la base. */
export type Entry = { id: string; text: string };

export function levelFor(queued: number) {
  return LEVELS.findIndex((l) => queued <= l.upTo);
}

function joinNames(names: string[]) {
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;
}

export function createScene(canvas: HTMLCanvasElement, opts: SceneOptions) {
  const { fonts, onCount, onAnnounce } = opts;
  const trail = new THREE.Color(opts.trailColor);
  const trailCss = `#${trail.getHexString()}`;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const host = canvas.parentElement!;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.bgColor);
  scene.fog = new THREE.FogExp2(opts.bgColor, 0.012);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  camera.position.set(0, 1.5, 31);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 16;
  controls.maxDistance = 48;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const BLOOM = 0.75;
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM, 0.55, 0.5);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.position.z = w < 700 ? 40 : 31;
    camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  // Textura de halo (blanco al centro, color de la estela hacia afuera).
  const glow = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const [r, gr, b] = [trail.r, trail.g, trail.b].map((v) => Math.round(v * 255));
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.2, "rgba(255,225,130,.9)");
    grad.addColorStop(0.5, `rgba(${r},${gr},${b},.35)`);
    grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const glowSprite = (opacity = 1) =>
    new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }),
    );

  // Estrellas
  {
    const n = 1800;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(70 + Math.random() * 90);
      p.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff1c2, size: 0.35, transparent: true, opacity: 0.7, fog: false })));
  }

  const world = new THREE.Group();
  scene.add(world);

  // Órbitas tenues
  const orbits = new THREE.Group();
  scene.add(orbits);
  for (const [a, b, tilt, o] of [[17, 4.2, -0.18, 0.22], [14, 3.4, 0.25, 0.16], [20, 5.5, 0.06, 0.08]]) {
    const pts = new THREE.EllipseCurve(0, 0, a, b).getPoints(160).map((p) => new THREE.Vector3(p.x, 0, p.y));
    const l = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: trail, transparent: true, opacity: o }),
    );
    l.rotation.z = tilt;
    l.rotation.x = 0.12;
    orbits.add(l);
  }

  // Núcleo
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.7, 48, 48), new THREE.MeshBasicMaterial({ color: opts.coreColor }));
  world.add(core);
  const coreGlow = glowSprite();
  coreGlow.scale.setScalar(10);
  world.add(coreGlow);

  // Puntos en una esfera de Fibonacci; se llenan en orden salteado para que se vea repartido.
  const slots: THREE.Vector3[] = [];
  for (let i = 0; i < CAPACITY; i++) {
    const y = 1 - (2 * (i + 0.5)) / CAPACITY;
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    slots.push(new THREE.Vector3(Math.cos(a) * r * R * 1.22, y * R * 0.92, Math.sin(a) * r * R));
  }
  const order = [...Array(CAPACITY).keys()].map((k) => (k * 197) % CAPACITY);
  let nextSlot = 0;

  function label(text: string, fontIndex: number) {
    const [family, f] = fonts[fontIndex];
    const px = Math.round(90 * f);
    const c = document.createElement("canvas");
    const g = c.getContext("2d")!;
    g.font = `${px}px ${family}`;
    const w = Math.ceil(g.measureText(text).width) + 120;
    const h = Math.ceil(px * 1.9);
    c.width = w;
    c.height = h;
    g.font = `${px}px ${family}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    // Sombra oscura corta para que las letras se separen del fondo, luego un halo suave.
    g.shadowColor = "rgba(0,0,0,.6)";
    g.shadowBlur = 8;
    g.fillText(text, w / 2, h / 2);
    g.shadowColor = trailCss;
    g.globalAlpha = 0.55;
    g.shadowBlur = 18;
    g.fillText(text, w / 2, h / 2);
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    g.fillText(text, w / 2, h / 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    const H = 1.25 * (0.75 + 0.25 * f);
    s.userData = { H, ratio: w / h };
    s.scale.set((H * w) / h, H, 1);
    return s;
  }

  type Node = Entry & { s: THREE.Sprite; pos: THREE.Vector3; H: number; ratio: number };
  const nodes: Node[] = [];
  let fontTurn = 0;
  const lineMat = (opacity: number) =>
    new THREE.LineBasicMaterial({ color: trail, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const near = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(0.38));
  const spokes = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(0.07));
  world.add(spokes, near);

  function rebuildLines() {
    const a: number[] = [];
    const b: number[] = [];
    const seen = new Set<string>();
    nodes.forEach((n, i) => {
      b.push(0, 0, 0, n.pos.x, n.pos.y, n.pos.z);
      nodes
        .map((m, j) => [j, n.pos.distanceToSquared(m.pos)] as const)
        .filter(([j]) => j !== i)
        .sort((x, y) => x[1] - y[1])
        .slice(0, 3)
        .forEach(([j]) => {
          const k = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (seen.has(k)) return;
          seen.add(k);
          const m = nodes[j].pos;
          a.push(n.pos.x, n.pos.y, n.pos.z, m.x, m.y, m.z);
        });
    });
    near.geometry.dispose();
    near.geometry = new THREE.BufferGeometry();
    near.geometry.setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
    spokes.geometry.dispose();
    spokes.geometry = new THREE.BufferGeometry();
    spokes.geometry.setAttribute("position", new THREE.Float32BufferAttribute(b, 3));
  }

  function place({ id, text }: Entry): Node {
    const s = label(text, fontTurn++ % fonts.length);
    const pos = slots[order[nextSlot++ % CAPACITY]].clone();
    s.position.copy(pos);
    world.add(s);
    const { H, ratio } = s.userData as { H: number; ratio: number };
    const node = { id, text, s, pos, H, ratio };
    nodes.push(node);
    return node;
  }

  // ---------- Animación de entrada ----------
  const queue: Entry[] = [];
  let fixedLevel: number | null = null;
  let dim = 1;
  const sparks = [...Array(MAX_SPARKS)].map(() => {
    const head = glowSprite();
    head.scale.setScalar(2.4);
    head.visible = false;
    scene.add(head);
    const tail = [...Array(10)].map((_, i) => {
      const t = glowSprite(0.5 * (1 - i / 10));
      t.scale.setScalar(1.6 * (1 - i / 12));
      t.visible = false;
      scene.add(t);
      return t;
    });
    return { head, tail, from: new THREE.Vector3(), mid: new THREE.Vector3() };
  });
  const wave = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1, 96),
    new THREE.MeshBasicMaterial({ color: trail, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  scene.add(wave);

  const bez = (a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) => {
    const u = 1 - t;
    return out.set(
      u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      u * u * a.y + 2 * u * t * c.y + t * t * b.y,
      u * u * a.z + 2 * u * t * c.z + t * t * b.z,
    );
  };
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  /** Punto al frente de la cámara, desplazado (x, y) en su plano. */
  function frontPoint(dist: number, x: number, y: number, out = new THREE.Vector3()) {
    camera.getWorldDirection(camDir);
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    return out.copy(camera.position).addScaledVector(camDir, dist).addScaledVector(camRight, x).addScaledVector(camUp, y);
  }
  const easeBack = (x: number) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);
  const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

  type Item = { node: Node; x: number; y: number; h: number };
  let batch: { level: number; items: Item[]; t: number; hold: number } | null = null;

  /** Posiciones fijas en un arco al frente: filas de hasta 3, sin encimarse. */
  function layoutFront(items: Node[], big: number): Item[] {
    const viewH = 2 * FRONT_DIST * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const width = Math.min(viewH * camera.aspect * 0.74, 24);
    const rows = [items.slice(0, 3), items.slice(3)].filter((r) => r.length);
    const rowH = big * 1.25;
    return rows.flatMap((row, r) => {
      const cell = width / row.length;
      return row.map((node, c) => {
        const x = (c - (row.length - 1) / 2) * cell;
        const y = -1.4 + ((rows.length - 1) / 2 - r) * rowH - Math.abs(x) * 0.12;
        return { node, x, y, h: Math.min(big, (cell * 0.92) / node.ratio) };
      });
    });
  }

  function startBatch() {
    const level = fixedLevel ?? levelFor(queue.length);
    const { take, hold, big } = LEVELS[level];
    const entries = queue.splice(0, take);
    const texts = entries.map((e) => e.text);
    const placed = entries.map((e) => {
      // Si ya está en la esfera es un "volver a resaltar": se usa el mismo nombre.
      const node = nodes.find((n) => n.id === e.id) ?? place(e);
      node.s.material.opacity = 1;
      world.remove(node.s);
      scene.add(node.s);
      node.s.visible = false;
      return node;
    });
    const items = level === 3 ? placed.map((node) => ({ node, x: 0, y: 0, h: node.H })) : layoutFront(placed, big);
    // Destellos desde distintos lados hacia el núcleo.
    const corePos = core.getWorldPosition(new THREE.Vector3());
    items.slice(0, MAX_SPARKS).forEach((item, i) => {
      const sp = sparks[i];
      const side = items.length === 1 ? 3 : (i - (items.length - 1) / 2) * 7;
      frontPoint(6, side, -7, sp.from);
      sp.mid.copy(sp.from).lerp(corePos, 0.5).add(new THREE.Vector3(side >= 0 ? 5 : -5, -2, 3));
    });
    batch = { level, items, t: 0, hold };
    onAnnounce(
      texts.length === 1
        ? `${texts[0]} acaba de encender su luz`
        : level === 3
          ? `¡${texts.length} luces nuevas!`
          : `${joinNames(texts)} encendieron su luz`,
    );
  }

  function finishBatch() {
    for (const { node } of batch!.items) {
      scene.remove(node.s);
      world.add(node.s);
      node.s.visible = true;
      node.s.position.copy(node.pos);
      node.s.scale.set(node.H * node.ratio, node.H, 1);
    }
    rebuildLines();
    onCount(nodes.length);
    batch = null;
  }

  const corePos = new THREE.Vector3();
  const target = new THREE.Vector3();
  function step(dt: number) {
    if (!batch && queue.length) startBatch();
    if (!batch) {
      dim += (1 - dim) * Math.min(1, dt * 3);
      coreGlow.scale.setScalar(10 + Math.sin(performance.now() / 700) * 0.5);
      return;
    }
    const b = batch;
    b.t += dt;
    const t = b.t;
    core.getWorldPosition(corePos);

    if (b.level === 3) {
      // Explosión del núcleo: todos salen del centro a su lugar a la vez.
      const k = clamp01(t / 0.9);
      coreGlow.scale.setScalar(10 + 14 * Math.sin(k * Math.PI));
      wave.position.copy(corePos);
      wave.lookAt(camera.position);
      wave.scale.setScalar(2 + k * 22);
      wave.material.opacity = 0.9 * (1 - k);
      const f = ease(clamp01((t - 0.3) / 1.6));
      for (const { node } of b.items) {
        node.s.visible = t > 0.3;
        world.localToWorld(target.copy(node.pos));
        node.s.position.copy(corePos).lerp(target, f);
        node.s.scale.set(node.H * node.ratio * f, node.H * f, 1);
      }
      if (t >= 2) finishBatch();
      return;
    }

    // 1) Destellos suben al núcleo (0–0,6 s)
    const sparkOn = t < 0.6;
    b.items.slice(0, MAX_SPARKS).forEach((_, i) => {
      const sp = sparks[i];
      const k = t / 0.6;
      sp.head.visible = sparkOn;
      if (sparkOn) bez(sp.from, sp.mid, corePos, ease(k), sp.head.position);
      sp.tail.forEach((tr, j) => {
        tr.visible = sparkOn;
        if (sparkOn) bez(sp.from, sp.mid, corePos, ease(Math.max(0, k - j * 0.025)), tr.position);
      });
    });
    // 2) Onda del núcleo (0,6–1,6 s)
    if (t >= 0.6 && t < 1.6) {
      const k = t - 0.6;
      coreGlow.scale.setScalar(10 + 10 * Math.sin(Math.min(1, k * 1.4) * Math.PI));
      wave.position.copy(corePos);
      wave.lookAt(camera.position);
      wave.scale.setScalar(2 + k * 16);
      wave.material.opacity = 0.8 * (1 - k);
    } else if (t >= 1.6) {
      wave.material.opacity = 0;
      coreGlow.scale.setScalar(10);
    }
    // 3) Nombres grandes al frente, 4) vuelan a su lugar (1,5 s)
    const flyStart = 1.2 + b.hold;
    for (const { node, x, y, h } of b.items) {
      const s = node.s;
      if (t >= 1.2 && t < flyStart) {
        s.visible = true;
        dim += (0.28 - dim) * Math.min(1, dt * 8);
        const k = Math.min(1, (t - 1.2) / 0.7);
        const size = h * easeBack(k);
        frontPoint(FRONT_DIST, x, y + Math.sin(t * 2) * 0.08, s.position);
        s.scale.set(size * node.ratio, size, 1);
        s.material.opacity = Math.min(1, k * 2);
      } else if (t >= flyStart) {
        const k = ease(clamp01((t - flyStart) / 1.5));
        world.localToWorld(target.copy(node.pos));
        frontPoint(FRONT_DIST, x, y, s.position).lerp(target, k);
        const size = h + (node.H - h) * k;
        s.scale.set(size * node.ratio, size, 1);
        dim += (1 - dim) * Math.min(1, dt * 2);
      }
    }
    if (t >= flyStart + 1.5) finishBatch();
  }

  // Nombres ocultados desde el panel: se desvanecen en 2 s y desaparecen.
  const fading: { s: THREE.Sprite; t: number; from: number }[] = [];
  function fadeOut(dt: number) {
    for (const f of [...fading]) {
      f.t += dt;
      const k = Math.min(1, f.t / 2);
      f.s.material.opacity = f.from * (1 - k);
      if (k < 1) continue;
      f.s.removeFromParent();
      f.s.material.map?.dispose();
      f.s.material.dispose();
      fading.splice(fading.indexOf(f), 1);
    }
  }

  // Los nombres del fondo se ven más tenues.
  const v = new THREE.Vector3();
  const animating = new Set<Node>();
  function depthFade() {
    animating.clear();
    batch?.items.forEach((i) => animating.add(i.node));
    const cd = camera.position.length();
    for (const n of nodes) {
      if (animating.has(n)) continue;
      n.s.getWorldPosition(v);
      v.applyMatrix4(camera.matrixWorldInverse);
      const k = THREE.MathUtils.clamp((cd + R + v.z) / (2 * R), 0, 1);
      n.s.material.opacity = (0.22 + 0.78 * k) * dim;
    }
    near.material.opacity = 0.38 * dim;
    // Con nombres al frente se apaga el resplandor para que se lean nítidos.
    bloom.strength = BLOOM * dim * dim;
    coreGlow.material.opacity = 0.35 + 0.65 * dim;
  }

  const timer = new THREE.Timer();
  timer.connect(document); // si la pestaña estuvo oculta, no da un salto al volver
  let frame = 0;
  function loop(time?: number) {
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.05);
    world.rotation.y += dt * (reduce ? 0.04 : 0.11); // ≈ una vuelta por minuto
    orbits.rotation.y -= dt * 0.03;
    step(dt);
    fadeOut(dt);
    depthFade();
    controls.update();
    composer.render();
    frame = requestAnimationFrame(loop);
  }
  loop();

  return {
    /** Coloca nombres que ya existían, sin animación. */
    placeInitial(entries: Entry[]) {
      entries.forEach(place);
      rebuildLines();
      onCount(nodes.length);
    },
    /** Agrega un nombre nuevo; la animación se elige según la cola. */
    enqueue(entry: Entry) {
      queue.push(entry);
    },
    /** Vuelve a pasar al frente un nombre que ya está en la esfera. */
    highlight(id: string) {
      const node = nodes.find((n) => n.id === id);
      const busy = queue.some((e) => e.id === id) || batch?.items.some((i) => i.node.id === id);
      if (node && !busy) queue.push({ id, text: node.text });
    },
    /** Quita un nombre: se desvanece y se recalculan las conexiones. */
    remove(id: string) {
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].id === id) queue.splice(i, 1);
      const node = nodes.find((n) => n.id === id);
      if (!node) return;
      if (batch) batch.items = batch.items.filter((i) => i.node !== node);
      nodes.splice(nodes.indexOf(node), 1);
      fading.push({ s: node.s, t: 0, from: node.s.visible ? node.s.material.opacity : 0 });
      rebuildLines();
      onCount(nodes.length);
    },
    /** Nivel de animación fijo (0–3) o null para elegirlo según la cola. */
    setLevel(level: number | null) {
      fixedLevel = level;
    },
    dispose() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material & { map?: THREE.Texture | null };
        mat?.map?.dispose();
        mat?.dispose?.();
      });
      composer.dispose();
      renderer.dispose();
      timer.dispose();
      // El lienzo conserva su contexto WebGL: si la escena se vuelve a crear en él (p. ej. al cambiar
      // un color en el editor), estas opciones quedarían puestas y WebGL avisa al iniciar.
      const gl = renderer.getContext();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    },
  };
}
