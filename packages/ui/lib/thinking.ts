// thinking — logique pure de QThinking (ThinkingOrb des AI components de panelui) :
// géométrie 3D (points sur une sphère, rotation + basculement, projection
// orthographique), les six états, et le rendu d'une image en 8 chemins (un par
// niveau d'encre) — chaque niveau est un seul <path> d'arcs de cercle.
// Aucun DOM : testable hors navigateur.

/** État de l'orbite : quel genre d'occupation montrer */
export type ThinkingState = "working" | "searching" | "solving" | "listening" | "composing" | "shaping"

/** Les six états, dans l'ordre de la docs */
export const THINKING_STATES: readonly ThinkingState[] = [
  "working",
  "searching",
  "solving",
  "listening",
  "composing",
  "shaping",
]

export const THINKING_STATE_DEFAULT: ThinkingState = "working"
export const THINKING_SIZE_DEFAULT = 64
/** À cette taille et en dessous, l'orbite bascule sur le petit réglage (moins de points, plus gros) */
export const THINKING_SMALL_MAX = 32
/** Nombre de niveaux d'encre (un <path> par niveau) */
export const THINKING_BUCKETS = 8
/** Encre en dessous de laquelle un point est invisible : il n'est pas dessiné */
export const THINKING_MIN_INK = 0.03
/** Un point ne descend jamais sous ce rayon (sinon c'est un trou dans la trame) */
export const THINKING_MIN_RADIUS = 0.3
/** L'image fixe montrée quand l'orbite ne tourne pas (assez loin pour qu'aucun état ne soit au début) */
export const THINKING_STILL_FRAME = 2.4

/** Libellés annoncés aux lecteurs d'écran, par état (langue du config provider) */
export const THINKING_LABELS: Record<"en" | "fr", Record<ThinkingState, string>> = {
  en: {
    working: "Working",
    searching: "Searching",
    solving: "Solving",
    listening: "Listening",
    composing: "Composing",
    shaping: "Shaping",
  },
  fr: {
    working: "En cours",
    searching: "Recherche",
    solving: "Résolution",
    listening: "Écoute",
    composing: "Rédaction",
    shaping: "Mise en forme",
  },
}

/** Réglage d'un état à une échelle : vitesse, lignes (orbites / anneaux / voies), densité, rayon */
export interface ThinkingProfile {
  speed: number
  /** lignes de trame, nombre d'orbites, voies de ruban — ce que l'état compte par « lignes » */
  rows: number
  /** points autour d'une ligne */
  density: number
  /** multiplicateur du rayon des points */
  radius: number
}

/**
 * Densité et vitesse par état, aux deux échelles.
 * `sm` n'est PAS `md` réduit : sous ~30 px une trame fidèle devient de la bouillie
 * grise, donc le petit orbite est un dessin à part — bien moins de points, chacun
 * proportionnellement plus gros, plus rapides pour que le mouvement se lise encore.
 */
export const THINKING_PROFILES: Record<ThinkingState, { md: ThinkingProfile; sm: ThinkingProfile }> = {
  working: {
    md: { speed: 1.9, rows: 9, density: 26, radius: 1 },
    sm: { speed: 3.9, rows: 4, density: 12, radius: 2.4 },
  },
  searching: {
    md: { speed: 2.0, rows: 11, density: 28, radius: 1.15 },
    sm: { speed: 2.7, rows: 5, density: 12, radius: 1.75 },
  },
  solving: {
    md: { speed: 1.8, rows: 10, density: 24, radius: 1.05 },
    sm: { speed: 2.0, rows: 5, density: 11, radius: 1.9 },
  },
  listening: {
    md: { speed: 4.4, rows: 10, density: 24, radius: 1 },
    sm: { speed: 4.0, rows: 5, density: 11, radius: 1.6 },
  },
  composing: {
    md: { speed: 2.3, rows: 5, density: 44, radius: 0.85 },
    sm: { speed: 3.1, rows: 3, density: 20, radius: 1.1 },
  },
  shaping: {
    md: { speed: 2.4, rows: 1, density: 26, radius: 1 },
    sm: { speed: 2.1, rows: 1, density: 14, radius: 2.2 },
  },
}

/** Statut compatible : un état absent ou inconnu retombe sur `working` */
export function normalizeThinkingState(state?: string | null): ThinkingState {
  return state === "searching" ||
    state === "solving" ||
    state === "listening" ||
    state === "composing" ||
    state === "shaping"
    ? state
    : THINKING_STATE_DEFAULT
}

/** Taille valide (entier positif), sinon la taille par défaut */
export function normalizeThinkingSize(size?: number | null): number {
  return typeof size === "number" && Number.isFinite(size) && size > 0 ? size : THINKING_SIZE_DEFAULT
}

/** Vitesse valide (nombre fini > 0), sinon 1 */
export function normalizeThinkingSpeed(speed?: number | null): number {
  return typeof speed === "number" && Number.isFinite(speed) && speed > 0 ? speed : 1
}

/** Réglage d'un état à cette taille : ≤ 32 px → le petit dessin, sinon le grand */
export function thinkingProfile(state: ThinkingState, size: number): ThinkingProfile {
  const s = normalizeThinkingSize(size)
  const set = THINKING_PROFILES[normalizeThinkingState(state)]
  return s <= THINKING_SMALL_MAX ? set.sm : set.md
}

/** Libellé accessible par défaut d'un état */
export function thinkingLabel(state: ThinkingState, lang?: string): string {
  const table = lang === "fr" ? THINKING_LABELS.fr : THINKING_LABELS.en
  return table[normalizeThinkingState(state)]
}

/** Mélange déterministe dans [0, 1) — stable d'une image à l'autre, d'un montage à l'autre */
export function hashD(a: number, b: number): number {
  const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return h - Math.floor(h)
}

/** Plus courte distance angulaire signée, ramenée dans (-π, π] */
export function angleDelta(a: number, b: number): number {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}

/** Un chiffre après la virgule. Les chemins sont reconstruits à chaque image : chaque chiffre coûte. */
function q(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Les rayons des points sont réglés pour un cadre de 300 px : les réduire de façon
 * sous-linéaire évite qu'un orbite de 20 px devienne une tache et qu'un de 96 px
 * devienne des perles.
 */
export function thinkingRadiusScale(size: number): number {
  return (size / 300) ** 0.6
}

/**
 * Un point, directement dans son niveau d'encre, en arc de cercle.
 * Deux demi-arcs plutôt qu'un <Circle> : un niveau doit être UN seul nœud — tout
 * l'intérêt du regroupement est que l'image coûte huit attributs, pas deux cents.
 */
function dot(out: string[], x: number, y: number, r: number, ink: number): void {
  if (ink < THINKING_MIN_INK) return
  const bucket = Math.min(THINKING_BUCKETS - 1, Math.max(0, Math.floor(ink * THINKING_BUCKETS)))
  const rr = q(Math.max(THINKING_MIN_RADIUS, r))
  const d = q(rr * 2)
  const seg = `M${q(x - rr)} ${q(y)}a${rr} ${rr} 0 1 0 ${d} 0a${rr} ${rr} 0 1 0 ${-d} 0`
  out[bucket] = (out[bucket] ?? "") + seg
}

/**
 * Rotation, basculement, projection orthographique — écrit dans un triple
 * réutilisable (attaché par l'appelant) : appelé une fois par point et par image,
 * un nouveau tableau à chaque fois ferait des centaines d'allocations par image.
 */
function project(
  out: number[],
  x: number,
  y: number,
  z: number,
  sy: number,
  cy: number,
  st: number,
  ct: number,
  ox: number,
  oy: number,
  scale: number,
): void {
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  const y1 = y * ct - z1 * st
  out[0] = ox + x1 * scale
  out[1] = oy - y1 * scale
  out[2] = y * st + z1 * ct
}

/* -------------------------------------------------------------------------- */
/* Les six états                                                              */
/* -------------------------------------------------------------------------- */

/**
 * `working` — des particules sur des orbites inclinées, chacune avec un tracé pâle.
 *
 * Les tracés sont ce qui fait lire des orbites plutôt que des taches éparses :
 * trois particules brillantes seules ont l'air aléatoires, les mêmes trois sur une
 * piste visible ont l'air d'un travail en cours.
 */
function drawWorking(out: string[], size: number, t: number, p: ThinkingProfile): void {
  const c = size / 2
  const R = c * 0.82
  const rs = thinkingRadiusScale(size) * p.radius
  const sy = Math.sin(t * 0.12)
  const cy = Math.cos(t * 0.12)
  const st = Math.sin(0.3)
  const ct = Math.cos(0.3)
  const v = [0, 0, 0]

  for (let orbit = 0; orbit < p.rows; orbit++) {
    const h1 = hashD(orbit, 1.7)
    const h2 = hashD(orbit, 5.2)
    const h3 = hashD(orbit, 8.9)
    const ro = R * (0.45 + 0.52 * h1)
    const theta = h1 * 2 * Math.PI
    const phi = Math.acos(2 * h2 - 1)

    // Une base orthonormée pour le plan de l'orbite, à partir de sa normale.
    const nx = Math.sin(phi) * Math.cos(theta)
    const ny = Math.cos(phi)
    const nz = Math.sin(phi) * Math.sin(theta)
    const ul = Math.max(1e-6, Math.hypot(ny, nx))
    const ux = -ny / ul
    const uy = nx / ul
    const vx = ny * 0 - nz * uy
    const vy = nz * ux - nx * 0
    const vz = nx * uy - ny * ux

    const speed = (0.25 + 0.55 * h3) * (h3 > 0.5 ? 1 : -1)

    for (let k = 0; k < p.density; k++) {
      const a = (k / p.density) * 2 * Math.PI
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      project(v, (ux * ca + vx * sa) * ro, (uy * ca + vy * sa) * ro, vz * sa * ro, sy, cy, st, ct, c, c, 1)
      const depth = (v[2]! / ro + 1) / 2
      dot(out, v[0]!, v[1]!, 0.9 * rs, 0.28 * (0.4 + 0.6 * depth))
    }

    for (let m = 0; m < 3; m++) {
      const a = t * speed + (m / 3) * 2 * Math.PI + h2 * 6
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      project(v, (ux * ca + vx * sa) * ro, (uy * ca + vy * sa) * ro, vz * sa * ro, sy, cy, st, ct, c, c, 1)
      const depth = (v[2]! / ro + 1) / 2
      dot(out, v[0]!, v[1]!, (1.2 + 1.6 * depth) * rs, 0.7 + 0.22 * depth)
    }
  }
}

/**
 * `searching` — un méridien de balayage qui parcourt un globe en pointillés.
 *
 * Le balayage est une ondulation de la TAILLE des points, pas une surbrillance :
 * un éclat de luminosité sur un orbite monochrome se lit comme un éclairage ;
 * une ondulation de taille se lit comme quelque chose qui passe sur la surface —
 * ce qu'est une recherche.
 */
function drawSearching(out: string[], size: number, t: number, p: ThinkingProfile): void {
  const c = size / 2
  const R = c * 0.82
  const rs = thinkingRadiusScale(size) * p.radius
  const spin = 0.5
  const tilt = 0.4 + 0.06 * Math.sin(t * 0.35)
  const sy = Math.sin(t * spin)
  const cySpin = Math.cos(t * spin)
  const st = Math.sin(tilt)
  const ct = Math.cos(tilt)
  const scan = t * (spin + (1.7 - spin) * 4.1)
  const v = [0, 0, 0]

  for (let li = 0; li <= p.rows; li++) {
    const lat = -Math.PI / 2 + (li / p.rows) * Math.PI
    const cosLat = Math.cos(lat)
    const sinLat = Math.sin(lat)
    const count = Math.max(1, Math.round(Math.abs(cosLat) * p.density))

    for (let lj = 0; lj < count; lj++) {
      const lon = (lj / count) * 2 * Math.PI
      project(v, cosLat * Math.cos(lon), sinLat, cosLat * Math.sin(lon), sy, cySpin, st, ct, c, c, R)
      const depth = (v[2]! + 1) / 2
      const delta = angleDelta(lon + t * spin, scan)
      const boost = Math.exp(-(delta * delta) / 0.18) * Math.max(0, v[2]!)
      const ink = 0.38 + 0.54 * depth
      dot(out, v[0]!, v[1]!, (0.6 + 1.7 * depth + boost) * rs, ink * (0.45 + 0.55 * Math.min(1, boost)))
    }
  }
}

/**
 * `solving` — des bandes qui se tordent par quarts de tour, puis rejouent à l'envers
 * et reviennent d'un coup à l'état résolu.
 *
 * Le palindrome est toute l'astuce : un mélange qui ne se résout jamais se lit comme
 * de la confusion ; un qui se défait puis se remet se lit comme une réponse trouvée,
 * et la boucle est continue puisqu'elle finit où elle a commencé.
 */
function drawSolving(out: string[], size: number, t: number, p: ThinkingProfile): void {
  const c = size / 2
  const R = c * 0.82
  const rs = thinkingRadiusScale(size) * p.radius
  const yaw = t * 0.55
  const tilt = 0.35 + 0.1 * Math.sin(t * 0.9)
  const sy = Math.sin(yaw)
  const cySpin = Math.cos(yaw)
  const st = Math.sin(tilt)
  const ct = Math.cos(tilt)
  const v = [0, 0, 0]

  const moves = 10
  const slot = 0.42
  const rest = 1.2
  const cycle = 2 * moves * slot + rest
  const tc = t % cycle

  // Où en est chaque torsion : complète pour celles déjà faites, adoucie pour celle
  // en cours, nulle pour celles à venir.
  const amount: number[] = []
  for (let i = 0; i < moves; i++) amount.push(0)
  let active = -1

  if (tc < 2 * moves * slot) {
    const index = Math.floor(tc / slot)
    const local = Math.min(1, (tc - index * slot) / slot / 0.7)
    const eased = 1 - (1 - local) ** 3
    if (index < moves) {
      for (let i = 0; i < index; i++) amount[i] = 1
      amount[index] = eased
      active = index
    } else {
      const undo = 2 * moves - 1 - index
      for (let i = 0; i < undo; i++) amount[i] = 1
      amount[undo] = 1 - eased
      active = undo
    }
  }

  for (let li = 0; li <= p.rows; li++) {
    const lat = -Math.PI / 2 + (li / p.rows) * Math.PI
    const cosLat = Math.cos(lat)
    const sinLat = Math.sin(lat)
    const count = Math.max(1, Math.round(Math.abs(cosLat) * p.density))

    for (let lj = 0; lj < count; lj++) {
      const lon = (lj / count) * 2 * Math.PI
      let x = cosLat * Math.cos(lon)
      let y = sinLat
      let z = cosLat * Math.sin(lon)
      let inActive = false

      for (let i = 0; i < moves; i++) {
        if (amount[i]! <= 0) continue
        const axis = Math.min(2, Math.floor(hashD(i, 2.3) * 3))
        const lo = -1 + 0.5 * Math.min(3, Math.floor(hashD(i, 5.9) * 4))
        const coord = axis === 0 ? x : axis === 1 ? y : z
        if (coord < lo || coord >= lo + 0.5) continue
        if (i === active) inActive = true

        const dir = hashD(i, 7.7) < 0.5 ? 1 : -1
        const a = ((dir * Math.PI) / 2) * amount[i]!
        const ca = Math.cos(a)
        const sa = Math.sin(a)
        if (axis === 0) {
          const y2 = y * ca - z * sa
          z = y * sa + z * ca
          y = y2
        } else if (axis === 1) {
          const x2 = x * ca + z * sa
          z = -x * sa + z * ca
          x = x2
        } else {
          const x2 = x * ca - y * sa
          y = x * sa + y * ca
          x = x2
        }
      }

      project(v, x, y, z, sy, cySpin, st, ct, c, c, R)
      const depth = (v[2]! + 1) / 2
      // La bande sous la main s'encre un peu plus fort, pour que la torsion se lise.
      dot(
        out,
        v[0]!,
        v[1]!,
        (0.6 + 1.7 * depth + (inActive ? 0.3 : 0)) * rs,
        0.38 + 0.54 * depth + (inActive ? 0.14 : 0),
      )
    }
  }
}

/**
 * `listening` — une onde qui roule dans les anneaux de latitude.
 *
 * Deux ondes à des tempos sans rapport, pour que la surface ne se répète jamais
 * tout à fait : une seule onde donne une pulsation, ce qui se lit comme un
 * battement de cœur plutôt que comme une écoute.
 */
function drawListening(out: string[], size: number, t: number, p: ThinkingProfile): void {
  const c = size / 2
  const R = c * 0.874
  const rs = thinkingRadiusScale(size) * p.radius
  const sy = Math.sin(t * 0.18)
  const cySpin = Math.cos(t * 0.18)
  const st = Math.sin(0.38)
  const ct = Math.cos(0.38)
  const v = [0, 0, 0]

  for (let ri = 0; ri <= p.rows; ri++) {
    const lat = -Math.PI / 2 + (ri / p.rows) * Math.PI
    const cosLat = Math.cos(lat)
    const sinLat = Math.sin(lat)
    const w = 0.62 * Math.sin(t * 2.1 - ri * 0.52) + 0.38 * Math.sin(t * 1.27 + ri * 0.83)
    const rr = R * (0.88 + 0.105 * w)
    const crest = Math.max(0, w)
    const count = Math.max(1, Math.round(Math.abs(cosLat) * p.density))

    for (let lj = 0; lj < count; lj++) {
      const lon = (lj / count) * 2 * Math.PI
      project(v, cosLat * Math.cos(lon) * rr, sinLat * rr, cosLat * Math.sin(lon) * rr, sy, cySpin, st, ct, c, c, 1)
      const depth = (v[2]! / R + 1) / 2
      dot(
        out,
        v[0]!,
        v[1]!,
        (0.6 + 1.7 * depth) * (1 + 0.4 * crest) * rs,
        0.34 + 0.56 * depth + 0.1 * crest,
      )
    }
  }
}

/**
 * `composing` — une écharpe ondulante de brins parallèles sur un grand cercle,
 * dans une coque en pointillés pâle.
 *
 * Le roulis de la bande est gelé : laissée en rotation, elle se battrait avec
 * l'ondulation et les deux mouvements s'annuleraient en bruit ; immobile, l'onde
 * qui la parcourt est la seule chose qui bouge, et elle se lit comme une ligne
 * en train d'être écrite.
 */
function drawComposing(out: string[], size: number, t: number, p: ThinkingProfile): void {
  const c = size / 2
  const R = c * 0.78
  const rs = thinkingRadiusScale(size) * p.radius
  const st = Math.sin(0.3)
  const ct = Math.cos(0.3)
  const v = [0, 0, 0]

  // La coque : une trame de Fibonacci, seul moyen de répartir des points sur une
  // sphère sans qu'ils s'alignent en coutures visibles.
  const shell = 70
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < shell; i++) {
    const y = 1 - (2 * (i + 0.5)) / shell
    const rad = Math.sqrt(Math.max(0, 1 - y * y))
    const a = i * golden
    project(v, rad * Math.cos(a) * R, y * R, rad * Math.sin(a) * R, 0, 1, st, ct, c, c, 1)
    const depth = (v[2]! / R + 1) / 2
    dot(out, v[0]!, v[1]!, 0.8 * rs, 0.22 * (0.3 + 0.7 * depth))
  }

  const ta = 0.55
  const ux = 1
  const uz = 0
  const vx = -uz * Math.sin(ta)
  const vy = Math.cos(ta)
  const vz = ux * Math.sin(ta)
  const nx = -uz * vy
  const ny = uz * vx - ux * vz
  const nz = ux * vy

  const lanes = p.rows
  const half = Math.max(1, (lanes - 1) / 2)

  for (let w = 0; w < lanes; w++) {
    const laneOffset = (w - (lanes - 1) / 2) * 0.075
    const edge = Math.abs(w - (lanes - 1) / 2) / half

    for (let k = 0; k < p.density; k++) {
      const a = (k / p.density) * 2 * Math.PI
      const wobble = 0.16 * Math.sin(a * 3 - t * 1.7 + w * 0.22) + 0.07 * Math.sin(a * 5 + t * 1.1)
      const off = laneOffset + wobble
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const x = ux * ca + vx * sa + nx * off
      const y = vy * sa + ny * off
      const z = uz * ca + vz * sa + nz * off
      const l = Math.max(1e-6, Math.sqrt(x * x + y * y + z * z))
      project(v, (x / l) * R, (y / l) * R, (z / l) * R, 0, 1, st, ct, c, c, 1)
      const depth = (v[2]! / R + 1) / 2
      dot(
        out,
        v[0]!,
        v[1]!,
        (1.1 + 1.7 * depth) * (1 - 0.25 * edge) * rs,
        (0.48 + 0.44 * depth - 0.18 * edge) * (0.4 + 0.6 * depth),
      )
    }
  }
}

/** Les trois contours que `shaping` parcourt, en chemins fermés. */
const SHAPES: number[][] = [
  // Un cercle est échantillonné, pas listé.
  [],
  [0, -0.26, 0.24, 0.16, -0.24, 0.16],
  [0, -0.2, 0.2, -0.2, 0.2, 0.2, -0.2, 0.2, -0.2, -0.2],
]

/** Point au à-coup près d'arc-length `f` sur le contour `index`. */
function shapePoint(out: number[], index: number, f: number): void {
  const verts = SHAPES[index]!
  if (!verts.length) {
    // Parti du haut-centre et parcouru dans le sens horaire, pour que le point
    // zéro de chaque forme soit au même endroit et que le morphing n'ait rien à défaire.
    const a = -Math.PI / 2 + f * 2 * Math.PI
    out[0] = Math.cos(a) * 0.24
    out[1] = Math.sin(a) * 0.24
    return
  }

  const n = verts.length / 2
  let total = 0
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    total += Math.hypot(verts[j * 2]! - verts[i * 2]!, verts[j * 2 + 1]! - verts[i * 2 + 1]!)
  }

  let target = f * total
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const ax = verts[i * 2]!
    const ay = verts[i * 2 + 1]!
    const bx = verts[j * 2]!
    const by = verts[j * 2 + 1]!
    const len = Math.hypot(bx - ax, by - ay)
    if (target <= len || i === n - 1) {
      const ff = len ? Math.min(1, target / len) : 0
      out[0] = ax + (bx - ax) * ff
      out[1] = ay + (by - ay) * ff
      return
    }
    target -= len
  }
}

/**
 * `shaping` — un contour en pointillés qui se transforme cercle → triangle → carré.
 *
 * Les deux contours sont d'abord fondus, puis les points sont répartis sur le
 * RÉSULTAT, plutôt que chaque point glissé de son ancienne place à la nouvelle :
 * glisser point par point les tasse aux coins à mi-chemin ; les réespacer à chaque
 * image garde le contour uniforme à tout instant, et c'est ce qui fait lire une
 * forme pendant qu'elle change.
 */
function drawShaping(out: string[], size: number, t: number, p: ThinkingProfile): void {
  const c = size / 2
  const hold = 1.4
  const morph = 0.9
  const seg = hold + morph
  const shapes = 3
  const tc = t % (seg * shapes)
  const k = Math.floor(tc / seg)
  const local = tc - k * seg
  const raw = local > hold ? (local - hold) / morph : 0
  const m = raw * raw * (3 - 2 * raw)
  const spread = 1.45

  const samples = 96
  const px: number[] = []
  const py: number[] = []
  const a = [0, 0]
  const b = [0, 0]

  for (let i = 0; i < samples; i++) {
    const f = i / samples
    shapePoint(a, k, f)
    shapePoint(b, (k + 1) % shapes, f)
    px.push((a[0]! + (b[0]! - a[0]!) * m) * spread)
    py.push((a[1]! + (b[1]! - a[1]!) * m) * spread)
  }

  const lengths: number[] = []
  let total = 0
  for (let i = 0; i < samples; i++) {
    const j = (i + 1) % samples
    const l = Math.hypot(px[j]! - px[i]!, py[j]! - py[i]!)
    lengths.push(l)
    total += l
  }

  const n = p.density
  const r = Math.max(0.35, 0.021 * 1.35 * spread * size * p.radius * 0.4)
  const pulse = 1 + 0.02 * Math.sin(local * 3.1)
  let index = 0
  let walked = 0

  for (let i = 0; i < n; i++) {
    const target = (i / n) * total
    while (walked + lengths[index]! < target && index < samples - 1) {
      walked += lengths[index]!
      index++
    }
    const j = (index + 1) % samples
    const f = lengths[index]! ? Math.min(1, (target - walked) / lengths[index]!) : 0
    const x = (px[index]! + (px[j]! - px[index]!) * f) * pulse
    const y = (py[index]! + (py[j]! - py[index]!) * f) * pulse
    dot(out, c + x * size, c + y * size, r, 0.92)
  }
}

/**
 * Construit une image : `THINKING_BUCKETS` chemins (un par niveau d'encre, du plus
 * pâle au plus fort). L'ordre des niveaux est aussi l'ordre de profondeur : l'encre
 * vient de la profondeur, peindre du pâle au fort peint donc du loin au près.
 */
export function thinkingFrame(state: ThinkingState, size: number, t: number): string[] {
  const s = normalizeThinkingSize(size)
  const st = normalizeThinkingState(state)
  const profile = thinkingProfile(st, s)
  const out: string[] = []
  for (let i = 0; i < THINKING_BUCKETS; i++) out.push("")

  if (st === "working") drawWorking(out, s, t, profile)
  else if (st === "searching") drawSearching(out, s, t, profile)
  else if (st === "solving") drawSolving(out, s, t, profile)
  else if (st === "listening") drawListening(out, s, t, profile)
  else if (st === "composing") drawComposing(out, s, t, profile)
  else drawShaping(out, s, t, profile)

  return out
}

/** L'image fixe « représentative » d'un état (orbite au repos, reduced-motion) */
export function thinkingStillFrame(state: ThinkingState, size: number): string[] {
  return thinkingFrame(state, size, THINKING_STILL_FRAME)
}

/** Opacité de remplissage d'un niveau d'encre : les niveaux vont de 1/16 à 15/16 */
export function thinkingBucketOpacity(index: number): number {
  return (index + 0.5) / THINKING_BUCKETS
}
