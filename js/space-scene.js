// Interaktive Three.js 3D-Szene für den Filmabend 3D-Raum.
// Wird erst beim Öffnen des 3D-Raums dynamisch geladen (0 KB Overhead auf der Listenansicht).

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { formatRating } from "./logic.js";
import { SPACE_AXES, SPACE_CAMERA_PRESETS, computeSpaceLayout } from "./space-layout.js";

const THEME_PALETTES = {
  dark: {
    bg: 0x0c1317,
    fogDensity: 0.0155,
    gridMain: 0x263842,
    gridSub: 0x162229,
    axisLine: 0x354d59,
    axisText: "#b8cad2",
    axisBg: "rgba(19, 29, 35, 0.78)",
    axisBorder: "rgba(226, 238, 244, 0.16)",
    particleColor: 0x9eb0b8,
    rimOpen: 0x4b6472,
    rimIdeas: 0x9f85ee,
    rimWatched: 0xd4462c,
    rimAvoid: 0xa64e4e,
    rimActive: 0xf07159,
    cardBack: 0x131d23,
    arcColor: 0xf07159
  },
  light: {
    bg: 0xf7f8f7,
    fogDensity: 0.0135,
    gridMain: 0xc2cecc,
    gridSub: 0xdce4e2,
    axisLine: 0x9eb0b8,
    axisText: "#2e3f47",
    axisBg: "rgba(237, 241, 240, 0.86)",
    axisBorder: "rgba(18, 26, 30, 0.14)",
    particleColor: 0x62757e,
    rimOpen: 0x8ea0a8,
    rimIdeas: 0x6f4ad4,
    rimWatched: 0xc63c24,
    rimAvoid: 0xa82929,
    rimActive: 0xc63c24,
    cardBack: 0xe6eceb,
    arcColor: 0xc63c24
  }
};

function makeLabelSprite(text, palette, { fontSize = 28, padX = 22, padY = 12, scale = 0.012 } = {}) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const font = `600 ${fontSize}px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const w = Math.ceil(metrics.width + padX * 2);
  const h = Math.ceil(fontSize * 1.35 + padY * 2);
  canvas.width = w;
  canvas.height = h;

  ctx.font = font;
  ctx.fillStyle = palette.axisBg;
  const r = 12;
  ctx.beginPath();
  ctx.roundRect(1, 1, w - 2, h - 2, r);
  ctx.fill();
  ctx.strokeStyle = palette.axisBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = palette.axisText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, h / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(w * scale, h * scale, 1);
  return sprite;
}

function makeRatingBadgeSprite(ratingText) {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 56;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "rgba(212, 70, 44, 0.94)";
  ctx.beginPath();
  ctx.roundRect(2, 2, 156, 52, 24);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 28px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`♥ ${ratingText}`, 80, 29);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.02, 0.36, 1);
  return sprite;
}

function makeFallbackPosterTexture(title, type) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#18242b";
  ctx.fillRect(0, 0, 320, 480);
  ctx.strokeStyle = "#d4462c";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 292, 452);

  ctx.fillStyle = "#f07159";
  ctx.font = `600 22px "DM Sans", sans-serif`;
  ctx.fillText(type === "series" ? "Serie" : type === "doc" ? "Doku" : "Film", 28, 60);

  ctx.fillStyle = "#f2f5f4";
  ctx.font = `700 30px "Bricolage Grotesque", sans-serif`;
  const words = String(title || "").split(" ");
  let line = "";
  let y = 210;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > 256 && line) {
      ctx.fillText(line, 28, y);
      line = word;
      y += 38;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 28, y);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMovieSpaceController({
  container,
  theme = "dark",
  onSelect,
  onHover
} = {}) {
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;

  // WebGL-Verfügbarkeit prüfen
  const testCanvas = document.createElement("canvas");
  const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
  if (!gl) {
    throw new Error("WebGL wird von diesem Browser oder Gerät nicht unterstützt.");
  }

  let currentTheme = theme === "light" ? "light" : "dark";
  let palette = THEME_PALETTES[currentTheme];

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.bg);
  scene.fog = new THREE.FogExp2(palette.bg, palette.fogDensity);

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 140);
  camera.position.set(0, 3.5, 25);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = "space-canvas";
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.85;
  controls.screenSpacePanning = true;
  controls.minDistance = 4.2;
  controls.maxDistance = 42;
  controls.maxPolarAngle = Math.PI * 0.86;
  controls.target.set(0, 0, 0);

  // Architektur-Umgebung: Bodenraster, Achsen & subtile Lichtpartikel
  const envGroup = new THREE.Group();
  scene.add(envGroup);

  let gridHelper = null;
  let axisLines = null;
  let axisLabelsGroup = null;
  let dustPoints = null;

  function buildEnvironment() {
    while (envGroup.children.length > 0) {
      const child = envGroup.children[0];
      envGroup.remove(child);
      child.traverse?.((obj) => {
        obj.geometry?.dispose?.();
        if (obj.material) {
          obj.material.map?.dispose?.();
          obj.material.dispose?.();
        }
      });
    }

    gridHelper = new THREE.GridHelper(36, 18, palette.gridMain, palette.gridSub);
    gridHelper.position.y = -8.4;
    gridHelper.material.opacity = 0.42;
    gridHelper.material.transparent = true;
    envGroup.add(gridHelper);

    // 3 feine Koordinatenachsen
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-15.5, -8.38, 0),
      new THREE.Vector3(15.5, -8.38, 0),
      new THREE.Vector3(0, -8.38, -12.5),
      new THREE.Vector3(0, -8.38, 12.5),
      new THREE.Vector3(0, -8.38, 0),
      new THREE.Vector3(0, 8.8, 0)
    ]);
    const axisMat = new THREE.LineBasicMaterial({
      color: palette.axisLine,
      transparent: true,
      opacity: 0.55
    });
    axisLines = new THREE.LineSegments(axisGeo, axisMat);
    envGroup.add(axisLines);

    // Achsen-Beschriftungen an den Polen
    axisLabelsGroup = new THREE.Group();
    const poles = [
      { text: `← ${SPACE_AXES.x.neg}`, pos: [-16.2, -7.2, 0] },
      { text: `${SPACE_AXES.x.pos} →`, pos: [16.2, -7.2, 0] },
      { text: `↑ ${SPACE_AXES.y.pos}`, pos: [0, 9.6, 0] },
      { text: `↓ ${SPACE_AXES.y.neg}`, pos: [0, -7.6, -1.5] },
      { text: `${SPACE_AXES.z.pos}`, pos: [0, -7.2, 13.4] },
      { text: `${SPACE_AXES.z.neg}`, pos: [0, -7.2, -13.4] }
    ];
    for (const p of poles) {
      const sp = makeLabelSprite(p.text, palette);
      sp.position.set(p.pos[0], p.pos[1], p.pos[2]);
      axisLabelsGroup.add(sp);
    }
    envGroup.add(axisLabelsGroup);

    // Dezente schwebende Kino-Staubpartikel
    const count = 110;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const a = ((i * 73) % 360) * (Math.PI / 180);
      const r = 10 + ((i * 19) % 24);
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = ((i * 29) % 20) - 9;
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: palette.particleColor,
      size: 0.11,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });
    dustPoints = new THREE.Points(dustGeo, dustMat);
    envGroup.add(dustPoints);
  }

  buildEnvironment();

  // Poster-Karten & Sternbild-Verbindungen
  const cardsGroup = new THREE.Group();
  scene.add(cardsGroup);

  const arcsGroup = new THREE.Group();
  scene.add(arcsGroup);

  const textureLoader = new THREE.TextureLoader();
  textureLoader.setCrossOrigin("anonymous");
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const textureCache = new Map();

  const posterGeo = new THREE.PlaneGeometry(1.48, 2.22);
  const frameGeo = new THREE.PlaneGeometry(1.6, 2.34);

  let layoutData = { nodes: [] };
  const nodeMap = new Map(); // id -> { node, group, hitMesh, frameMat, posterMat, baseOpacity, targetScale }
  let activeLayers = { open: true, ideas: true, watched: true, avoid: false };
  let selectedId = null;
  let hoveredId = null;

  function getRimColor(category) {
    if (category === "watched") return palette.rimWatched;
    if (category === "ideas") return palette.rimIdeas;
    if (category === "avoid") return palette.rimAvoid;
    return palette.rimOpen;
  }

  function loadPosterTexture(item, posterMat) {
    const key = item.posterUrl && item.posterUrl.trim() ? item.posterUrl.trim() : `fallback:${item.id}`;
    if (textureCache.has(key)) {
      posterMat.map = textureCache.get(key);
      posterMat.needsUpdate = true;
      return;
    }
    if (!item.posterUrl || !item.posterUrl.trim()) {
      const fb = makeFallbackPosterTexture(item.title, item.type);
      textureCache.set(key, fb);
      posterMat.map = fb;
      posterMat.needsUpdate = true;
      return;
    }
    textureLoader.load(
      item.posterUrl,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        textureCache.set(key, tex);
        posterMat.map = tex;
        posterMat.needsUpdate = true;
      },
      undefined,
      () => {
        const fb = makeFallbackPosterTexture(item.title, item.type);
        textureCache.set(key, fb);
        posterMat.map = fb;
        posterMat.needsUpdate = true;
      }
    );
  }

  function clearCards() {
    while (cardsGroup.children.length > 0) {
      const g = cardsGroup.children[0];
      cardsGroup.remove(g);
      g.traverse((obj) => {
        if (obj.isSprite && obj.material?.map) {
          obj.material.map.dispose();
        }
        if (obj.material && obj.material !== posterGeo && obj.material !== frameGeo) {
          obj.material.dispose?.();
        }
      });
    }
    nodeMap.clear();
  }

  function clearArcs() {
    while (arcsGroup.children.length > 0) {
      const line = arcsGroup.children[0];
      arcsGroup.remove(line);
      line.geometry?.dispose?.();
      line.material?.dispose?.();
    }
  }

  function refreshArcsAndDimming() {
    clearArcs();
    const focusId = selectedId || hoveredId;
    const focusEntry = focusId ? nodeMap.get(focusId) : null;
    const neighborIds = new Set();

    if (focusEntry && focusEntry.group.visible) {
      const visibleNeighbors = focusEntry.node.neighbors
        .filter((nb) => {
          const target = nodeMap.get(nb.id);
          return target && target.group.visible;
        })
        .slice(0, 4);

      const start = focusEntry.group.position;
      for (const nb of visibleNeighbors) {
        neighborIds.add(nb.id);
        const target = nodeMap.get(nb.id);
        const end = target.group.position;
        const mid = start.clone().add(end).multiplyScalar(0.5);
        mid.y += Math.min(2.2, start.distanceTo(end) * 0.16);

        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const pts = curve.getPoints(28);
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: palette.arcColor,
          transparent: true,
          opacity: Math.max(0.28, Math.min(0.85, nb.score * 0.95)),
          depthWrite: false
        });
        arcsGroup.add(new THREE.Line(geo, mat));
      }
    }

    for (const [id, entry] of nodeMap) {
      const isFocus = id === focusId;
      const isNeighbor = neighborIds.has(id);
      entry.targetScale = isFocus ? 1.18 : isNeighbor ? 1.07 : 1.0;

      const dimmed = Boolean(selectedId) && !isFocus && !isNeighbor;
      const targetOpacity = dimmed ? entry.baseOpacity * 0.34 : entry.baseOpacity;
      entry.posterMat.opacity = targetOpacity;
      entry.frameMat.color.setHex(isFocus ? palette.rimActive : getRimColor(entry.node.category));
      entry.frameMat.opacity = isFocus ? 1.0 : isNeighbor ? 0.92 : dimmed ? 0.25 : 0.78;
    }
  }

  function applyLayerVisibility() {
    for (const entry of nodeMap.values()) {
      entry.group.visible = Boolean(activeLayers[entry.node.category]);
    }
    if (selectedId && !nodeMap.get(selectedId)?.group.visible) {
      selectedId = null;
      onSelect?.(null);
    }
    refreshArcsAndDimming();
  }

  function setItems(items, layers = activeLayers) {
    activeLayers = { ...activeLayers, ...layers };
    clearCards();
    layoutData = computeSpaceLayout(items);

    for (const node of layoutData.nodes) {
      const group = new THREE.Group();
      group.position.set(node.x, node.y, node.z);

      const baseOpacity = node.item.seenByOne && !node.item.watched ? 0.66 : 1.0;

      const frameMat = new THREE.MeshBasicMaterial({
        color: getRimColor(node.category),
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide
      });
      const frameMesh = new THREE.Mesh(frameGeo, frameMat);
      frameMesh.position.z = -0.02;
      group.add(frameMesh);

      const backMat = new THREE.MeshBasicMaterial({
        color: palette.cardBack,
        side: THREE.BackSide
      });
      const backMesh = new THREE.Mesh(posterGeo, backMat);
      backMesh.position.z = -0.03;
      group.add(backMesh);

      const posterMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: baseOpacity
      });
      const posterMesh = new THREE.Mesh(posterGeo, posterMat);
      posterMesh.userData.movieId = node.id;
      group.add(posterMesh);

      loadPosterTexture(node.item, posterMat);

      // Bewertungs-Marke für gesehene Favoriten
      if (node.category === "watched" && node.item.jointRating) {
        const badge = makeRatingBadgeSprite(formatRating(node.item.jointRating));
        badge.position.set(0, -1.36, 0.04);
        group.add(badge);
      }

      cardsGroup.add(group);
      nodeMap.set(node.id, {
        node,
        group,
        hitMesh: posterMesh,
        frameMat,
        posterMat,
        baseOpacity,
        targetScale: 1.0
      });
    }

    applyLayerVisibility();
  }

  // Kamera-Glide-Animation (Fly-To)
  let flyState = null;

  function startCameraFly(targetPos, targetLookAt, duration = 560) {
    if (reducedMotion || duration <= 0) {
      camera.position.copy(targetPos);
      controls.target.copy(targetLookAt);
      controls.update();
      flyState = null;
      return;
    }
    flyState = {
      startTime: performance.now(),
      duration,
      fromPos: camera.position.clone(),
      toPos: targetPos.clone(),
      fromTarget: controls.target.clone(),
      toTarget: targetLookAt.clone()
    };
  }

  function flyToNode(id, { select = true } = {}) {
    const entry = nodeMap.get(id);
    if (!entry) return null;
    if (!entry.group.visible) {
      activeLayers[entry.node.category] = true;
      applyLayerVisibility();
    }
    const p = entry.group.position.clone();
    // Sanfter Kamera-Abstand mit leichtem Versatz, damit der Inspector das Poster nicht verdeckt
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 0.01) dir.set(0, 0.25, 1);
    dir.normalize();
    const isDesktop = (container.clientWidth || window.innerWidth) > 760;
    const distance = isDesktop ? 6.2 : 6.8;
    const camPos = p.clone().addScaledVector(dir, distance);
    camPos.y = Math.max(-5.5, Math.min(11, p.y + 0.5));

    const lookTarget = p.clone();
    if (isDesktop) {
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
      lookTarget.addScaledVector(right, -0.75);
    } else {
      lookTarget.y -= 0.7;
    }

    startCameraFly(camPos, lookTarget, 580);

    if (select) {
      selectedId = id;
      refreshArcsAndDimming();
      onSelect?.(entry.node, getVisibleNeighbors(id));
    }
    return entry.node;
  }

  function flyToPreset(presetId) {
    const preset = SPACE_CAMERA_PRESETS.find((p) => p.id === presetId) || SPACE_CAMERA_PRESETS[0];
    startCameraFly(
      new THREE.Vector3(...preset.pos),
      new THREE.Vector3(...preset.target),
      620
    );
  }

  function getVisibleNeighbors(id) {
    const entry = nodeMap.get(id);
    if (!entry) return [];
    return entry.node.neighbors
      .map((nb) => {
        const target = nodeMap.get(nb.id);
        return target ? { ...nb, item: target.node.item, visible: target.group.visible } : null;
      })
      .filter(Boolean)
      .slice(0, 4);
  }

  function clearSelection() {
    if (!selectedId) return;
    selectedId = null;
    refreshArcsAndDimming();
    onSelect?.(null, []);
  }

  // Raycasting für Hover & Klick/Tap (saubere Trennung von Drag vs. Tap auf Mobile)
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let pointerDownInfo = null;

  function hitTest(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    const visibleMeshes = [];
    for (const entry of nodeMap.values()) {
      if (entry.group.visible) visibleMeshes.push(entry.hitMesh);
    }
    const hits = raycaster.intersectObjects(visibleMeshes, false);
    if (hits.length === 0) return null;
    const movieId = hits[0].object.userData.movieId;
    return nodeMap.get(movieId) || null;
  }

  function handlePointerDown(e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    flyState = null; // Nutzer übernimmt Kamera sofort
    pointerDownInfo = { x: e.clientX, y: e.clientY, time: performance.now() };
  }

  function handlePointerMove(e) {
    if (e.pointerType !== "mouse") return;
    const hit = hitTest(e.clientX, e.clientY);
    const nextHover = hit ? hit.node.id : null;
    renderer.domElement.style.cursor = nextHover ? "pointer" : "grab";
    if (nextHover !== hoveredId) {
      hoveredId = nextHover;
      if (!selectedId) refreshArcsAndDimming();
      onHover?.(hit ? hit.node : null, e.clientX, e.clientY);
    } else if (hit) {
      onHover?.(hit.node, e.clientX, e.clientY);
    }
  }

  function handlePointerUp(e) {
    if (!pointerDownInfo) return;
    const dx = e.clientX - pointerDownInfo.x;
    const dy = e.clientY - pointerDownInfo.y;
    const dt = performance.now() - pointerDownInfo.time;
    pointerDownInfo = null;

    if (Math.hypot(dx, dy) < 8 && dt < 380) {
      const hit = hitTest(e.clientX, e.clientY);
      if (hit) {
        flyToNode(hit.node.id, { select: true });
      } else {
        clearSelection();
      }
    }
  }

  // Optionale Desktop-Tastaturnavigation (WASD / Pfeiltasten)
  const pressedKeys = new Set();
  function handleKeyDown(e) {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const key = e.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      pressedKeys.add(key);
      flyState = null;
    }
  }
  function handleKeyUp(e) {
    pressedKeys.delete(e.key.toLowerCase());
  }

  renderer.domElement.addEventListener("pointerdown", handlePointerDown);
  renderer.domElement.addEventListener("pointermove", handlePointerMove);
  renderer.domElement.addEventListener("pointerup", handlePointerUp);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);

  // Animations-Loop (pausierbar für 0% Akkuverbrauch wenn 3D-Raum geschlossen ist)
  let rafId = null;
  let running = false;
  const forwardVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  function animate(now) {
    if (!running) return;
    rafId = requestAnimationFrame(animate);

    // 1) Sanfte Fly-To-Kamerabewegung
    if (flyState) {
      const t = Math.min(1, (now - flyState.startTime) / flyState.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(flyState.fromPos, flyState.toPos, ease);
      controls.target.lerpVectors(flyState.fromTarget, flyState.toTarget, ease);
      if (t >= 1) flyState = null;
    }

    // 2) Tastatur-Flug (Desktop)
    if (pressedKeys.size > 0) {
      const speed = 0.22;
      camera.getWorldDirection(forwardVec);
      forwardVec.y = 0;
      if (forwardVec.lengthSq() > 0.0001) forwardVec.normalize();
      rightVec.crossVectors(forwardVec, upVec).normalize();

      const move = new THREE.Vector3();
      if (pressedKeys.has("w") || pressedKeys.has("arrowup")) move.addScaledVector(forwardVec, speed);
      if (pressedKeys.has("s") || pressedKeys.has("arrowdown")) move.addScaledVector(forwardVec, -speed);
      if (pressedKeys.has("d") || pressedKeys.has("arrowright")) move.addScaledVector(rightVec, speed);
      if (pressedKeys.has("a") || pressedKeys.has("arrowleft")) move.addScaledVector(rightVec, -speed);
      camera.position.add(move);
      controls.target.add(move);
    }

    // 3) Poster sanft zur Kamera ausrichten & Scale interpolieren
    for (const entry of nodeMap.values()) {
      if (!entry.group.visible) continue;
      entry.group.quaternion.copy(camera.quaternion);
      const s = entry.group.scale.x + (entry.targetScale - entry.group.scale.x) * 0.16;
      entry.group.scale.setScalar(s);
    }

    // 4) Subtile Staubbewegung
    if (dustPoints && !reducedMotion) {
      dustPoints.rotation.y += 0.00025;
    }

    controls.update();
    renderer.render(scene, camera);
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(container);

  function setTheme(nextTheme) {
    currentTheme = nextTheme === "light" ? "light" : "dark";
    palette = THEME_PALETTES[currentTheme];
    scene.background = new THREE.Color(palette.bg);
    scene.fog = new THREE.FogExp2(palette.bg, palette.fogDensity);
    buildEnvironment();
    refreshArcsAndDimming();
  }

  function setLayers(nextLayers) {
    activeLayers = { ...activeLayers, ...nextLayers };
    applyLayerVisibility();
  }

  function resume() {
    if (running) return;
    running = true;
    resize();
    rafId = requestAnimationFrame(animate);
  }

  function pause() {
    running = false;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    pressedKeys.clear();
  }

  function dispose() {
    pause();
    resizeObserver.disconnect();
    renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
    renderer.domElement.removeEventListener("pointermove", handlePointerMove);
    renderer.domElement.removeEventListener("pointerup", handlePointerUp);
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("keyup", handleKeyUp);
    clearCards();
    clearArcs();
    for (const tex of textureCache.values()) tex.dispose();
    textureCache.clear();
    posterGeo.dispose();
    frameGeo.dispose();
    controls.dispose();
    renderer.dispose();
  }

  return {
    setItems,
    setLayers,
    setTheme,
    flyToNode,
    flyToPreset,
    clearSelection,
    getVisibleNeighbors,
    getSelectedId: () => selectedId,
    getNodes: () => layoutData.nodes,
    resume,
    pause,
    resize,
    dispose
  };
}
