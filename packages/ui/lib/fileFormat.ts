// File format — logique pure de `QFileFormat` (badge de type de fichier) : libellé
// imprimé (« PDF », « XLSX »), famille (couleur + glyphe) et tailles. Aucun DOM.
// Partagé avec les listes de fichiers (`QFilePicker`, `QUploader`, `QSpreadsheet`).

/** Famille d'un format de fichier — donne la couleur et le glyphe par défaut. */
export type FileFormatKind =
  | "pdf"
  | "document"
  | "spreadsheet"
  | "presentation"
  | "image"
  | "video"
  | "audio"
  | "archive"
  | "code"
  | "text"
  | "file"

/** Tailles nommées (largeur de la page). Une valeur CSS est acceptée en plus. */
export type FileFormatSize = "xs" | "sm" | "md" | "lg"

export const FILE_FORMAT_SIZES: Record<FileFormatSize, string> = {
  xs: "18px",
  sm: "28px",
  md: "40px",
  lg: "56px",
}

export const isFileFormatSize = (value: unknown): value is FileFormatSize =>
  value === "xs" || value === "sm" || value === "md" || value === "lg"

/** Apparence : page pleine, teintée, contour seul, ou gris neutre. */
export type FileFormatVariant = "solid" | "soft" | "outline" | "neutral"

export const FILE_FORMAT_VARIANTS: readonly FileFormatVariant[] = ["solid", "soft", "outline", "neutral"]

export const isFileFormatVariant = (value: unknown): value is FileFormatVariant =>
  value === "solid" || value === "soft" || value === "outline" || value === "neutral"

/** Couleur (token CSS, avec repli) et texte porté par la page pleine, par famille. */
export interface FileFormatColor {
  /** Couleur d'accent de la famille */
  color: string
  /** Texte / glyphe posé sur la page pleine */
  foreground: string
}

export const FILE_FORMAT_COLORS: Record<FileFormatKind, FileFormatColor> = {
  pdf: { color: "var(--negative, #c10015)", foreground: "var(--negative-foreground, #fff)" },
  document: { color: "var(--info, #31ccec)", foreground: "var(--info-foreground, #10232a)" },
  spreadsheet: { color: "var(--positive, #21ba45)", foreground: "var(--positive-foreground, #fff)" },
  presentation: { color: "var(--warning, #f2c037)", foreground: "var(--warning-foreground, #1d1d1d)" },
  image: { color: "#8b5cf6", foreground: "#fff" },
  video: { color: "#8b5cf6", foreground: "#fff" },
  audio: { color: "var(--info, #31ccec)", foreground: "var(--info-foreground, #10232a)" },
  archive: { color: "var(--warning, #f2c037)", foreground: "var(--warning-foreground, #1d1d1d)" },
  code: { color: "var(--info, #31ccec)", foreground: "var(--info-foreground, #10232a)" },
  text: { color: "var(--muted-foreground, rgb(0 0 0 / 0.6))", foreground: "var(--background, #fff)" },
  file: { color: "var(--muted-foreground, rgb(0 0 0 / 0.6))", foreground: "var(--background, #fff)" },
}

/** Glyphe (nom Iconify) par famille */
export const FILE_FORMAT_GLYPHS: Record<FileFormatKind, string> = {
  pdf: "lucide:file-text",
  document: "lucide:file-text",
  spreadsheet: "lucide:file-spreadsheet",
  presentation: "lucide:presentation",
  image: "lucide:file-image",
  video: "lucide:file-video",
  audio: "lucide:file-audio",
  archive: "lucide:file-archive",
  code: "lucide:file-code",
  text: "lucide:file-text",
  file: "lucide:file",
}

/** Extensions → famille. Les clés sont en minuscules, sans point. */
const KIND_BY_EXTENSION: Record<string, FileFormatKind> = {
  pdf: "pdf",
  // documents
  doc: "document",
  docx: "document",
  odt: "document",
  rtf: "document",
  pages: "document",
  // texte brut
  txt: "text",
  md: "text",
  markdown: "text",
  log: "text",
  tex: "text",
  // tableurs
  xls: "spreadsheet",
  xlsx: "spreadsheet",
  csv: "spreadsheet",
  ods: "spreadsheet",
  tsv: "spreadsheet",
  numbers: "spreadsheet",
  // présentations
  ppt: "presentation",
  pptx: "presentation",
  odp: "presentation",
  key: "presentation",
  // images
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  svg: "image",
  bmp: "image",
  ico: "image",
  tif: "image",
  tiff: "image",
  heic: "image",
  heif: "image",
  avif: "image",
  // vidéo
  mp4: "video",
  mov: "video",
  avi: "video",
  mkv: "video",
  webm: "video",
  m4v: "video",
  mpg: "video",
  mpeg: "video",
  // audio
  mp3: "audio",
  wav: "audio",
  ogg: "audio",
  flac: "audio",
  m4a: "audio",
  aac: "audio",
  opus: "audio",
  wma: "audio",
  // archives
  zip: "archive",
  rar: "archive",
  "7z": "archive",
  tar: "archive",
  gz: "archive",
  tgz: "archive",
  bz2: "archive",
  xz: "archive",
  // code
  json: "code",
  jsonl: "code",
  js: "code",
  mjs: "code",
  cjs: "code",
  ts: "code",
  tsx: "code",
  jsx: "code",
  html: "code",
  htm: "code",
  xml: "code",
  css: "code",
  scss: "code",
  sass: "code",
  less: "code",
  vue: "code",
  py: "code",
  java: "code",
  c: "code",
  cpp: "code",
  h: "code",
  hpp: "code",
  sh: "code",
  bash: "code",
  yml: "code",
  yaml: "code",
  toml: "code",
  ini: "code",
  sql: "code",
  php: "code",
  rb: "code",
  go: "code",
  rs: "code",
  swift: "code",
  kt: "code",
}

/** Borne la longueur d'un libellé imprimé (la page est étroite) */
export const FILE_FORMAT_MAX_LABEL = 6

/** Extension d'un nom de fichier, sans le point, en minuscules (`""` s'il n'y en a pas). */
export const fileFormatExtension = (value?: string | null): string => {
  const raw = (value ?? "").trim()
  if (!raw) return ""
  const base = raw.split(/[\\/]/).pop() ?? raw
  const dot = base.lastIndexOf(".")
  if (dot <= 0 || dot === base.length - 1) return ""
  return base.slice(dot + 1).toLowerCase()
}

/**
 * Libellé imprimé sur la page :
 * - `"rapport.pdf"` → `"PDF"`, `"archive.tar.gz"` → `"GZ"` ;
 * - `"PDF"` (format passé tel quel) → `"PDF"` ;
 * - vide ou sans extension ni valeur → `"FILE"`.
 * Le libellé est mis en majuscules et borné à `FILE_FORMAT_MAX_LABEL` caractères.
 */
export const fileFormatLabel = (value?: string | null): string => {
  const raw = (value ?? "").trim()
  if (!raw) return "FILE"
  const ext = fileFormatExtension(raw)
  const label = (ext || raw).toUpperCase().slice(0, FILE_FORMAT_MAX_LABEL)
  return label || "FILE"
}

/**
 * Famille d'un format : d'après l'extension (`rapport.xlsx` → `spreadsheet`) ou le
 * format donné sans point (`"XLSX"` → `spreadsheet`). Inconnu → `file`.
 */
export const fileFormatKind = (value?: string | null): FileFormatKind => {
  const raw = (value ?? "").trim()
  if (!raw) return "file"
  const ext = fileFormatExtension(raw) || raw.toLowerCase()
  return KIND_BY_EXTENSION[ext] ?? "file"
}

// ─── Géométrie de la page (viewBox 40×48) ───
// La page est un rectangle à coin replié : (6,2) → coin replié à partir de x=28 → (38,12)
// → (38,46) → (6,46). Rayon des coins exprimé en **unités du viewBox**, pour suivre la
// taille de l'icône (un radius CSS en px est converti par `fileFormatCornerUnits`).

/** Boîte de la page, en unités du viewBox `0 0 40 48`. */
export const FILE_FORMAT_PAGE = {
  left: 6,
  top: 2,
  right: 38,
  bottom: 46,
  /** Abscisse où commence la diagonale du coin replié */
  foldX: 28,
  /** Ordonnée où elle se termine */
  foldY: 12,
} as const

/** Rayon de coin par défaut (sans `radius` ni config) — 2 unités ≈ 2 px à `size="md"`. */
export const FILE_FORMAT_CORNER = 2

/** Au-delà, le coin mangerait le bord supérieur jusqu'au coin replié. */
export const FILE_FORMAT_CORNER_MAX = 11

/**
 * Chemin SVG (`d`) de la page à coin replié, coins arrondis de `radius` unités
 * (0 = coins carrés ; borné à `FILE_FORMAT_CORNER_MAX`).
 */
export const fileFormatPagePath = (radius: number = FILE_FORMAT_CORNER): string => {
  const r = Number.isFinite(radius) ? Math.max(0, Math.min(radius, FILE_FORMAT_CORNER_MAX)) : 0
  const { left: x0, top: y0, right: x1, bottom: y1, foldX, foldY } = FILE_FORMAT_PAGE
  const round = (n: number) => Number(n.toFixed(2))
  if (r === 0) return `M${x0} ${y0} H${foldX} L${x1} ${foldY} V${y1} H${x0} Z`
  const arc = `a${round(r)} ${round(r)} 0 0 1`
  return [
    `M${round(x0 + r)} ${y0}`,
    `H${foldX}`,
    `L${x1} ${foldY}`,
    `V${round(y1 - r)}`,
    `${arc} ${round(-r)} ${round(r)}`,
    `H${round(x0 + r)}`,
    `${arc} ${round(-r)} ${round(-r)}`,
    `V${round(y0 + r)}`,
    `${arc} ${round(r)} ${round(-r)}`,
    "Z",
  ].join(" ")
}

/** Taille en px d'un `size` CSS (`"40px"`, `"2rem"`…) — retombe sur `md` (40) sinon. */
export const fileFormatSizePx = (size: string): number => {
  const m = /^(-?\d*\.?\d+)(px)?$/.exec((size ?? "").trim())
  const n = m ? Number.parseFloat(m[1]) : Number.NaN
  return Number.isFinite(n) && n > 0 ? n : 40
}

/**
 * Rayon de coin en **unités du viewBox** pour un `radius` CSS en px et une taille
 * donnée : le même radius px doit se voir pareil à `size="sm"` et `size="lg"`.
 *   `fileFormatCornerUnits("40px", 8)` → 8   (md : 8 px sur 40)
 *   `fileFormatCornerUnits("80px", 8)` → 4   (même 8 px sur une page deux fois plus large)
 * Borné à `FILE_FORMAT_CORNER_MAX`.
 */
export const fileFormatCornerUnits = (size: string, radiusPx: number): number => {
  if (!Number.isFinite(radiusPx) || radiusPx <= 0) return 0
  const units = (radiusPx / fileFormatSizePx(size)) * 40
  return Math.max(0, Math.min(units, FILE_FORMAT_CORNER_MAX))
}
