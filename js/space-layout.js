// Deterministische 3D-Raum-Projektion & Ähnlichkeits-Engine (DOM- & Three.js-frei).
// Gewichtung: ~55% Stimmung/Ton, ~30% Inhalt/Themen, ~15% Laufzeit & Format.

import { isExternalIdea } from "./logic.js";

export const SPACE_AXES = {
  x: { neg: "Witzig & leicht", pos: "Packend & ernst" },
  y: { neg: "Clever, Tricks & Satire", pos: "Warmherzig & menschlich" },
  z: { neg: "Lang & episch", pos: "Kurzweilig" }
};

export const SPACE_CAMERA_PRESETS = [
  { id: "overview", label: "Übersicht", pos: [0, 3.5, 25], target: [0, 0, 0] },
  { id: "witzig", label: "Witzig & leicht", pos: [-11.5, 1.5, 13.5], target: [-6.5, -0.5, 1] },
  { id: "warmherzig", label: "Warmherzig", pos: [0.5, 9.5, 14.5], target: [0, 3.8, 0.5] },
  { id: "spannung", label: "Spannung", pos: [12.5, 1.2, 13.5], target: [6.8, -0.8, -1] },
  { id: "kurzweilig", label: "Kurzweilig", pos: [-2.5, 2.8, 17.5], target: [-1.5, 0.5, 6.5] }
];

const THEME_RULES = [
  {
    id: "wes-anderson",
    label: "Verspielte Bildsprache & skurriler Charme",
    pattern: /wes anderson|szenengestaltung|concierge|lobbyboy|muschel|roald dahl|märchenwelt/i
  },
  {
    id: "heist-tricks",
    label: "Heist, Tricks & Hochstapler",
    pattern: /banküberfall|bankraub|tresor|coup|magier|hochstapler|betrüg|gauner|umtausch|täuschung|straßenmagier|heist/i
  },
  {
    id: "crime-thriller",
    label: "Krimi & Ermittlung",
    pattern: /krimi|tatort|kommissar|ermittler|detektiv|polizei|mafia|undercover|mord|verhandlungsführer|fbi|gangster|psychoduell/i
  },
  {
    id: "climbing-survival",
    label: "Klettern, Berge & Überleben",
    pattern: /kletter|yosemite|granit|steilwand|el capitan|dawn wall|everest|bergsteig|sherpa|überleben|regenwald|amazonas|dschungel/i
  },
  {
    id: "satire-comedy",
    label: "Clevere Satire & Wortwitz",
    pattern: /satire|komödie|humor|parodie|wortwitz|dialog|slapstick|fremdscham|ironi|spitzbübisch|schwarz|absurd|chaos/i
  },
  {
    id: "human-relationship",
    label: "Beziehung, Familie & Gemeinschaft",
    pattern: /ehe|trennung|familie|tochter|mutter|dorf|freundschaft|nachbarschaft|solidarität|heimat|lehrer|beziehung/i
  },
  {
    id: "historical-true",
    label: "Wahre Geschichte & Zeitgeschichte",
    pattern: /wahre geschichte|wahrer begebenheit|1930|1941|1943|1944|1953|1968|1981|1990|ddr|gestapo|ns-|deportation|biopic|erstbesteigung|historisch/i
  },
  {
    id: "music-art",
    label: "Musik & Kunst",
    pattern: /musik|oper|rap|gesang|kassette|gemälde|maler|album|musiker|rodriguez/i
  },
  {
    id: "quiet-reflection",
    label: "Ruhig, poetisch & nachdenklich",
    pattern: /entschleunig|ruhe|alltag|zufriedenheit|poetisch|leise|philosoph|nachdenklich|würde|sterbehilfe|einfühlsam/i
  },
  {
    id: "european-arthouse",
    label: "Europäisches & deutsches Kino",
    pattern: /deutsch|bayerisch|ostdeutsch|berlin|hamburg|saarbrücken|französisch|pariser|italienisch|spanisch|dänisch|ard|mediathek/i
  },
  {
    id: "dark-extreme",
    label: "Düster & intensiv",
    pattern: /düster|blutig|brutal|gewalt|horror|beklemmend|rache|ekel|finster|dystop/i
  }
];

const LABEL_MAP = {
  "witzig & clever": { x: -1.1, y: -0.6 },
  "warmherzig": { x: -0.4, y: 1.5 },
  "packend & ernst": { x: 1.4, y: -0.5 },
  "kurzweilig": { x: -1.4, y: -0.2, z: 1.4 },
  "leicht & witzig": { x: -2.4, y: -0.4 },
  "slapstick": { x: -2.8, y: -1.4 },
  "locker": { x: -1.6, y: -0.6 },
  "dialogstark": { x: -1.4, y: -0.5 },
  "bissig": { x: -0.8, y: -1.8 },
  "originell": { x: -0.9, y: 0.9 },
  "europäisch": { x: -0.5, y: 0.4 },
  "temporeich": { x: -0.2, y: -1.4, z: 0.8 },
  "abenteuer": { x: -0.6, y: 0.4 },
  "entschleunigend": { x: 0.2, y: 2.2, z: -1.1 },
  "nachdenklich": { x: 0.9, y: 1.4 },
  "inspirierend": { x: 0.2, y: 2.0 },
  "musik": { x: -0.3, y: 1.6 },
  "coming-of-age": { x: -0.4, y: 1.5 },
  "doku": { x: 1.0, y: 0.2 },
  "spannend": { x: 1.9, y: -1.0 },
  "krimi": { x: 2.1, y: -1.9 },
  "biopic": { x: 1.5, y: 0.3 },
  "ruhig": { x: 0.8, y: 0.8, z: -0.8 },
  "rabenschwarz": { x: 0.9, y: -2.4 },
  "düster": { x: 3.0, y: -2.2 },
  "beklemmend": { x: 3.2, y: -2.4 }
};

function hashString(str) {
  let h = 2166136261;
  const text = String(str || "");
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededUnit(id, salt) {
  const h = hashString(`${id}::${salt}`);
  return (h % 10000) / 10000 - 0.5;
}

export function getSpaceCategory(item) {
  if (item.watched) return "watched";
  if (item.fit === "low") return "avoid";
  if (isExternalIdea(item)) return "ideas";
  return "open";
}

function normalizeRuntimeZ(item) {
  const minutes =
    typeof item.runtimeMinutes === "number" && Number.isFinite(item.runtimeMinutes) && item.runtimeMinutes > 0
      ? item.runtimeMinutes
      : item.type === "series"
      ? 45
      : 105;

  // Log-Skala: 11 Min. -> ~+9.2 (vorne), 95 Min. -> ~+1.5, 151 Min. -> ~-8.2 (hinten)
  const clamped = Math.max(10, Math.min(165, minutes));
  const t = (Math.log(clamped) - Math.log(10)) / (Math.log(165) - Math.log(10));
  return 9.2 - t * 17.4;
}

export function extractContentFeatures(item) {
  const moods = Array.isArray(item.moods) ? item.moods : [];
  const moodLabels = Array.isArray(item.moodLabels) ? item.moodLabels : [];
  const textBlob = [
    item.title,
    item.originalTitle,
    item.summary,
    item.fitReason,
    item.recommendationNote
  ]
    .filter(Boolean)
    .join(" ");

  const themes = [];
  for (const rule of THEME_RULES) {
    if (rule.pattern.test(textBlob)) {
      themes.push(rule.id);
    }
  }
  if (item.type === "doc" && !themes.includes("documentary")) {
    themes.push("documentary");
  }
  if (item.type === "series" && !themes.includes("series-format")) {
    themes.push("series-format");
  }

  // Semantische Grundkoordinaten aus Stimmung, Themen & Laufzeit
  let x = 0;
  let y = 0;
  let z = normalizeRuntimeZ(item);

  if (moods.includes("witzig-clever")) {
    x -= 5.4;
    y -= 1.2;
  }
  if (moods.includes("warmherzig")) {
    x -= 0.5;
    y += 4.0;
  }
  if (moods.includes("packend-ernst")) {
    x += 5.8;
    y -= 1.1;
  }

  for (const rawLabel of moodLabels) {
    const key = String(rawLabel || "").trim().toLowerCase();
    const delta = LABEL_MAP[key];
    if (delta) {
      x += delta.x || 0;
      y += delta.y || 0;
      z += delta.z || 0;
    }
  }

  if (themes.includes("heist-tricks")) {
    x -= 0.8;
    y -= 1.6;
  }
  if (themes.includes("crime-thriller")) {
    x += 1.6;
    y -= 1.8;
  }
  if (themes.includes("climbing-survival")) {
    x += 2.2;
    y -= 0.4;
  }
  if (themes.includes("wes-anderson")) {
    x -= 1.6;
    y += 1.4;
  }
  if (themes.includes("human-relationship") || themes.includes("quiet-reflection")) {
    y += 1.4;
  }
  if (themes.includes("dark-extreme")) {
    x += 2.6;
    y -= 2.0;
  }
  if (item.fit === "low") {
    x += 2.4;
    y -= 1.6;
  }

  // Feiner deterministischer Versatz für Start-Trennung identischer Stimmungen
  x = Math.max(-12.5, Math.min(12.5, x + seededUnit(item.id, "x") * 1.6));
  y = Math.max(-6.8, Math.min(7.4, y + seededUnit(item.id, "y") * 1.4));
  z = Math.max(-10.2, Math.min(10.2, z + seededUnit(item.id, "z") * 1.1));

  // Gewichteter Feature-Vektor für Inhalts- & Stimmungs-Ähnlichkeit
  const weights = new Map();
  for (const m of moods) weights.set(`mood:${m}`, 2.4);
  for (const ml of moodLabels) {
    const clean = String(ml || "").trim().toLowerCase();
    if (clean) weights.set(`label:${clean}`, 1.45);
  }
  for (const th of themes) {
    const themeWeight =
      th === "climbing-survival" || th === "wes-anderson" || th === "heist-tricks" || th === "crime-thriller"
        ? 2.3
        : th === "documentary" || th === "series-format"
        ? 1.8
        : 1.4;
    weights.set(`theme:${th}`, themeWeight);
  }
  weights.set(`type:${item.type}`, 1.0);
  if (item.freeSource) weights.set("free:mediathek", 0.45);

  const minutes =
    typeof item.runtimeMinutes === "number" && item.runtimeMinutes > 0
      ? item.runtimeMinutes
      : item.type === "series"
      ? 45
      : 105;

  return {
    id: item.id,
    anchor: { x, y, z },
    moods: new Set(moods),
    moodLabels: new Set(moodLabels.map((s) => String(s || "").trim().toLowerCase()).filter(Boolean)),
    themes: new Set(themes),
    type: item.type,
    minutes,
    weights
  };
}

function getThemeLabel(themeId) {
  if (themeId === "documentary") return "Dokumentation";
  if (themeId === "series-format") return "Serienformat";
  const found = THEME_RULES.find((r) => r.id === themeId);
  return found ? found.label : "";
}

export function computePairwiseSimilarity(featA, featB) {
  // 1) Kosinus-Ähnlichkeit über Stimmung + Inhalt (85% Anteil)
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of featA.weights) {
    normA += v * v;
    const vb = featB.weights.get(k);
    if (vb) dot += v * vb;
  }
  for (const [, v] of featB.weights) {
    normB += v * v;
  }
  const semanticSim = normA > 0 && normB > 0 ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;

  // 2) Laufzeit- & Format-Nähe (15% Anteil)
  const logDiff = Math.abs(Math.log(Math.max(10, featA.minutes)) - Math.log(Math.max(10, featB.minutes)));
  const runtimeSim = Math.max(0, 1 - logDiff / 1.35);

  const score = Math.min(1, Math.max(0, semanticSim * 0.85 + runtimeSim * 0.15));

  // Menschlich lesbare Gründe für die Anzeige im 3D-Inspector
  const reasons = [];
  for (const th of featA.themes) {
    if (featB.themes.has(th)) {
      const label = getThemeLabel(th);
      if (label && !reasons.includes(label)) reasons.push(label);
    }
  }
  const sharedMoods = [...featA.moods].filter((m) => featB.moods.has(m));
  if (sharedMoods.length > 0 && reasons.length < 2) {
    const moodNames = {
      "witzig-clever": "Witzig & clever",
      "warmherzig": "Warmherzig",
      "packend-ernst": "Packend & ernst"
    };
    reasons.push(moodNames[sharedMoods[0]] || "Ähnliche Stimmung");
  }
  if (runtimeSim >= 0.82 && reasons.length < 2) {
    reasons.push("Ähnliche Laufzeit");
  }
  if (reasons.length === 0) {
    reasons.push("Verwandte Richtung");
  }

  return { score, reasons: reasons.slice(0, 2) };
}

export function computeSpaceLayout(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return { nodes: [], bounds: { x: 14, y: 8, z: 11 } };
  }

  const features = items.map((item) => extractContentFeatures(item));
  const n = items.length;

  // Ähnlichkeitsmatrix + Top-Nachbarn je Titel berechnen
  const simMatrix = Array.from({ length: n }, () => new Float32Array(n));
  const neighborsByIdx = Array.from({ length: n }, () => []);

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const { score, reasons } = computePairwiseSimilarity(features[i], features[j]);
      simMatrix[i][j] = score;
      simMatrix[j][i] = score;
      neighborsByIdx[i].push({ idx: j, id: items[j].id, score, reasons });
      neighborsByIdx[j].push({ idx: i, id: items[i].id, score, reasons });
    }
  }

  for (let i = 0; i < n; i += 1) {
    neighborsByIdx[i].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  }

  // Startpositionen = Semantische Ankerpunkte
  const pos = features.map((f) => ({ x: f.anchor.x, y: f.anchor.y, z: f.anchor.z }));

  // Deterministische Kraft-Relaxation:
  // Zieht inhaltlich eng verwandte Titel leicht zueinander und hält strikten Mindestabstand.
  const iterations = 65;
  const minDist = 2.85;
  const anchorPull = 0.085;

  for (let step = 0; step < iterations; step += 1) {
    const forces = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0 }));

    // 1) Sanfter Rückzug zum semantischen X/Y/Z-Anker (Achsen bleiben lesbar)
    for (let i = 0; i < n; i += 1) {
      const a = features[i].anchor;
      forces[i].x += (a.x - pos[i].x) * anchorPull;
      forces[i].y += (a.y - pos[i].y) * anchorPull;
      forces[i].z += (a.z - pos[i].z) * anchorPull;
    }

    // 2) Inhalts-Gravitation zu den 3 ähnlichsten Nachbarn
    for (let i = 0; i < n; i += 1) {
      const topPeers = neighborsByIdx[i].slice(0, 3);
      for (const peer of topPeers) {
        if (peer.score < 0.44) continue;
        const j = peer.idx;
        const dx = pos[j].x - pos[i].x;
        const dy = pos[j].y - pos[i].y;
        const dz = pos[j].z - pos[i].z;
        const dist = Math.hypot(dx, dy, dz) || 0.001;
        const targetDist = 3.2 + (1 - peer.score) * 2.4;
        if (dist > targetDist) {
          const strength = (dist - targetDist) * 0.022 * peer.score;
          forces[i].x += (dx / dist) * strength;
          forces[i].y += (dy / dist) * strength;
          forces[i].z += (dz / dist) * strength;
        }
      }
    }

    // 3) Strikte Kollisions-Abstoßung damit sich keine 2 Poster überlappen
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        let dx = pos[j].x - pos[i].x;
        let dy = pos[j].y - pos[i].y;
        let dz = pos[j].z - pos[i].z;
        let dist = Math.hypot(dx, dy, dz);
        if (dist < 0.0001) {
          dx = 0.01;
          dy = 0.007;
          dz = -0.005;
          dist = Math.hypot(dx, dy, dz);
        }
        if (dist < minDist) {
          const push = (minDist - dist) * 0.42;
          const ux = dx / dist;
          const uy = dy / dist;
          const uz = dz / dist;
          forces[i].x -= ux * push;
          forces[i].y -= uy * push;
          forces[i].z -= uz * push;
          forces[j].x += ux * push;
          forces[j].y += uy * push;
          forces[j].z += uz * push;
        }
      }
    }

    // Positionen anwenden & in sauberem 3D-Rahmen halten
    for (let i = 0; i < n; i += 1) {
      pos[i].x = Math.max(-14.5, Math.min(14.5, pos[i].x + forces[i].x));
      pos[i].y = Math.max(-7.2, Math.min(8.2, pos[i].y + forces[i].y));
      pos[i].z = Math.max(-11.5, Math.min(11.5, pos[i].z + forces[i].z));
    }
  }

  // Abschließender leichter Entflechtungs-Pass für garantierte Mindestdistanz
  for (let pass = 0; pass < 12; pass += 1) {
    let hadOverlap = false;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const dx = pos[j].x - pos[i].x;
        const dy = pos[j].y - pos[i].y;
        const dz = pos[j].z - pos[i].z;
        const dist = Math.hypot(dx, dy, dz) || 0.001;
        if (dist < minDist) {
          hadOverlap = true;
          const half = (minDist - dist) * 0.52;
          const ux = dx / dist;
          const uy = dy / dist;
          const uz = dz / dist;
          pos[i].x -= ux * half;
          pos[i].y -= uy * half;
          pos[i].z -= uz * half;
          pos[j].x += ux * half;
          pos[j].y += uy * half;
          pos[j].z += uz * half;
        }
      }
    }
    if (!hadOverlap) break;
  }

  const nodes = items.map((item, idx) => ({
    id: item.id,
    item,
    category: getSpaceCategory(item),
    x: Number(pos[idx].x.toFixed(3)),
    y: Number(pos[idx].y.toFixed(3)),
    z: Number(pos[idx].z.toFixed(3)),
    neighbors: neighborsByIdx[idx].slice(0, 6).map(({ id, score, reasons }) => ({
      id,
      score: Number(score.toFixed(3)),
      reasons
    }))
  }));

  return {
    nodes,
    bounds: { x: 15, y: 8.5, z: 12 }
  };
}
