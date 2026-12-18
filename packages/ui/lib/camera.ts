// camera — logique pure de QCamera (`$q.camera`) : contraintes getUserMedia, recadrage
// du zoom numérique, nommage des fichiers capturés, format de durée, choix du codec
// vidéo et lecture des erreurs du navigateur.
// Pur (aucun DOM) → testable hors navigateur, comme `lib/bottomSheet.ts`.

export type CameraFacing = "user" | "environment"
export type CameraMode = "photo" | "video"

/** Résultat d'une capture, émis par QCamera (`capture`) et reçu par `$q.camera.open`. */
export interface CameraResult {
  /** Type de média capturé */
  type: CameraMode
  /** Fichier prêt à envoyer / stocker (`File extends Blob`, nommé) */
  file: File
  /** Le blob brut (même contenu que `file`) */
  blob: Blob
  /** URL object (revoked à la fermeture de la caméra) — aperçu immédiat */
  url: string
  /** Dimensions de l'image / de la vidéo (px) */
  width?: number
  height?: number
  /** Durée de la vidéo (ms) */
  duration?: number
  /** La capture est-elle en miroir (caméra frontale) ? */
  mirrored?: boolean
  /** Niveau de zoom appliqué au moment de la capture */
  zoom?: number
}

/** Erreur normalisée de la caméra (émise par `error` / remise en forme côté plugin). */
export interface CameraErrorInfo {
  /** Code stable (denied, not-found, busy, constraints, abort, unsupported, error) */
  code: string
  /** Message lisible (français) */
  message: string
}

export interface CameraConstraintsOptions {
  /** Caméra visée : frontale (`user`) ou arrière (`environment`) */
  facingMode?: CameraFacing
  /** Largeur idéale (px) */
  width?: number
  /** Hauteur idéale (px) */
  height?: number
  /** Images par seconde idéales */
  frameRate?: number
}

/**
 * Contraintes `getUserMedia` pour la caméra : `facingMode` / dimensions / cadence en
 * `ideal` (le navigateur choisit au plus proche si la caméra ne suit pas). `audio`
 * est toujours `false` ici — la piste audio est demandée séparément en mode vidéo.
 */
export function cameraConstraints(options: CameraConstraintsOptions = {}): MediaStreamConstraints {
  const video: MediaTrackConstraints = {}
  if (options.facingMode) video.facingMode = { ideal: options.facingMode }
  if (options.width && options.width > 0) video.width = { ideal: options.width }
  if (options.height && options.height > 0) video.height = { ideal: options.height }
  if (options.frameRate && options.frameRate > 0) video.frameRate = { ideal: options.frameRate }
  return { video: Object.keys(video).length ? video : true, audio: false }
}

/** Rectangle source (px) à recadrer pour un zoom numérique centré (≥ 1). */
export interface ZoomCrop {
  sx: number
  sy: number
  sw: number
  sh: number
}

/** Recadrage centré d'un zoom numérique : `zoom = 2` garde la moitié centrale. */
export function zoomCrop(width: number, height: number, zoom: number): ZoomCrop {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { sx: 0, sy: 0, sw: 0, sh: 0 }
  }
  const z = Number.isFinite(zoom) && zoom > 1 ? zoom : 1
  const sw = width / z
  const sh = height / z
  return { sx: (width - sw) / 2, sy: (height - sh) / 2, sw, sh }
}

/** Niveaux de zoom exploitables : nombres finis ≥ 1, dédoublonnés, triés. */
export function normalizeZoomLevels(levels?: readonly number[]): number[] {
  if (!levels?.length) return [1]
  const clean = levels.filter((n) => Number.isFinite(n) && n >= 1).map((n) => Math.max(1, n))
  const unique = [...new Set(clean)].sort((a, b) => a - b)
  return unique.length ? unique : [1]
}

/** Niveau de zoom suivant (boucle) : `1 → 2 → 1` sur `[1, 2]`. */
export function nextZoom(levels: readonly number[], current: number): number {
  const list = normalizeZoomLevels(levels)
  if (list.length === 1) return list[0]!
  const idx = list.findIndex((n) => n === current)
  if (idx === -1) {
    const above = list.find((n) => n > current)
    return above ?? list[0]!
  }
  return list[(idx + 1) % list.length]!
}

/** Durée en `m:ss` (ex. `7000` → `0:07`, `65000` → `1:05`). */
export function formatDuration(ms: number): string {
  const total = Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1000)) : 0
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, "0")}`
}

/** Nom de fichier horodaté : `photo-20261218-081504.jpg`. */
export function cameraFileName(mode: CameraMode, date: Date = new Date(), ext?: string): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  const stamp =
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  const extension = ext || (mode === "video" ? "webm" : "jpg")
  return `${mode === "video" ? "video" : "photo"}-${stamp}.${extension}`
}

/** Codecs vidéo essayés dans l'ordre (le premier accepté par MediaRecorder gagne). */
export const DEFAULT_VIDEO_MIME_TYPES = [
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4",
] as const

/** Premier type MIME vidéo accepté par le navigateur (`undefined` → laisser le défaut). */
export function pickVideoMimeType(
  isSupported: (mime: string) => boolean,
  candidates: readonly string[] = DEFAULT_VIDEO_MIME_TYPES,
): string | undefined {
  for (const mime of candidates) {
    try {
      if (isSupported(mime)) return mime
    } catch {
      // type refusé : on essaie le suivant
    }
  }
  return undefined
}

/** Extension de fichier déduite du type MIME d'enregistrement. */
export function videoExtension(mime?: string): string {
  const value = (mime ?? "").toLowerCase()
  if (value.includes("mp4")) return "mp4"
  if (value.includes("webm")) return "webm"
  return "webm"
}

/**
 * Traduit l'erreur d'un `getUserMedia` / `MediaRecorder` en code + message lisible.
 * S'appuie sur `error.name` (DOMException) sans dépendre du DOM.
 */
export function cameraErrorInfo(error: unknown): CameraErrorInfo {
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name?: unknown }).name ?? "")
      : ""

  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return { code: "denied", message: "Accès à la caméra refusé" }
    case "NotFoundError":
    case "DevicesNotFoundError":
      return { code: "not-found", message: "Aucune caméra détectée" }
    case "NotReadableError":
    case "TrackStartError":
      return { code: "busy", message: "La caméra est déjà utilisée par une autre application" }
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return { code: "constraints", message: "Réglages caméra non pris en charge" }
    case "AbortError":
      return { code: "abort", message: "La caméra n'a pas pu démarrer" }
    case "NotSupportedError":
    case "TypeError":
      return { code: "unsupported", message: "La caméra n'est pas disponible sur cet appareil" }
    default:
      return { code: "error", message: "Impossible d'accéder à la caméra" }
  }
}
