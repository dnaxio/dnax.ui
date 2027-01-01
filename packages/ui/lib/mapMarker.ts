// mapMarker — le marqueur **stylé** de `<q-map>` : la forme (épingle, pastille, carré,
// avatar), son contenu (icône Iconify, image, badge texte), sa géométrie et son ancre.
//
// Pur (chaînes HTML, aucune dépendance au DOM) sauf `createMarkerElement` /
// `hydrateMarkerIcon`, appelés par les moteurs côté client. Testable hors navigateur.
//
//   { type: "marker", position: [2.29, 48.85], icon: "lucide:store", color: "primary" }
//   { type: "marker", position: [2.29, 48.85], image: "/logo.svg", shape: "avatar" }
//   { type: "marker", position: [2.29, 48.85], badge: 3, pulse: true }
import { buildIcon, getIcon, loadIcon, replaceIDs } from "@iconify/vue"
import { escapeHtml, isMapMarkShape, type QMapMark, type QMapMarkShape } from "./map"

/** Taille de marqueur par défaut (px, largeur) */
export const MARKER_SIZE = 36
export const MARKER_MIN_SIZE = 16
export const MARKER_MAX_SIZE = 96

/** Épingle : viewBox 32 × 42 — tête ronde (centre 16, 15.6 ; rayon 12.6), pointe en bas. */
export const PIN_VIEWBOX = "0 0 32 42"
export const PIN_PATH =
  "M16 41.2C14.4 38.6 3.4 26.2 3.4 15.6a12.6 12.6 0 1 1 25.2 0c0 10.6-11 23-12.6 25.6z"
/** Rapport hauteur / largeur de l'épingle */
export const PIN_RATIO = 42 / 32
/** Boîte de la tête de l'épingle, en % du cadre (carré : 25.2 × 25.2 unités) */
export const PIN_HEAD = { left: 10.625, top: 7.143, size: 78.75 } as const

/** Couleurs d'un marqueur, déjà résolues en CSS (`bg` fond, `fg` encre du glyphe). */
export interface QMapMarkerColors {
  bg: string
  fg: string
}

/** Forme retenue (défaut `pin`) */
export const markerShapeOf = (mark: Pick<QMapMark, "shape">): QMapMarkShape =>
  isMapMarkShape(mark.shape) ? mark.shape : "pin"

/** Taille retenue (px, bornée) */
export const markerSizeOf = (mark: Pick<QMapMark, "size">): number => {
  const n = Number(mark.size)
  if (!Number.isFinite(n) || n <= 0) return MARKER_SIZE
  return Math.min(MARKER_MAX_SIZE, Math.max(MARKER_MIN_SIZE, Math.round(n)))
}

/** L'icône passée est-elle une **URL d'image** (et non un nom Iconify) ? */
export const looksLikeImageSource = (value: unknown): boolean => {
  if (typeof value !== "string") return false
  const url = value.trim()
  if (!url) return false
  // `lucide:store` / `mdi:home` : préfixe + `:` et pas de `/`. Toute URL contient `/`
  // (`https://…`, `/logo.svg`, `./x.png`) ou commence par un schéma `data:` / `blob:`.
  if (/^(data|blob):/i.test(url)) return true
  return url.includes("/")
}

/** URL d'image sûre (relative, http(s), blob:, data:image) — `undefined` sinon. */
export const safeImageUrl = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined
  const url = value.trim()
  if (!url) return undefined
  if (/^(https?:|blob:|data:image\/)/i.test(url)) return url
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return undefined // autre schéma → refusé
  return url // relatif : `/logo.svg`, `./x.png`, `img/x.png`
}

/** Image du marqueur : `image`, ou `icon` quand c'est une URL */
export const markerImageOf = (mark: Pick<QMapMark, "image" | "icon">): string | undefined => {
  const image = safeImageUrl(mark.image)
  if (image) return image
  return looksLikeImageSource(mark.icon) ? safeImageUrl(mark.icon) : undefined
}

/** Nom Iconify du marqueur (préfixe `lucide:` ajouté s'il manque), `undefined` si image */
export const markerIconNameOf = (mark: Pick<QMapMark, "icon" | "image">): string | undefined => {
  if (markerImageOf(mark)) return undefined
  const raw = typeof mark.icon === "string" ? mark.icon.trim() : ""
  if (!raw) return undefined
  return raw.includes(":") ? raw : `lucide:${raw}`
}

/** Texte du badge (1–4 caractères), `undefined` si vide */
export const markerBadgeOf = (mark: Pick<QMapMark, "badge">): string | undefined => {
  if (mark.badge === undefined || mark.badge === null) return undefined
  const text = String(mark.badge).trim().slice(0, 4)
  return text || undefined
}

/** La bulle d'un marqueur se pose-t-elle au-dessus de la pointe, ou du centre ? */
export const markerAnchor = (mark: Pick<QMapMark, "shape">): "bottom" | "center" =>
  markerShapeOf(mark) === "pin" ? "bottom" : "center"

/** Hauteur (px) du marqueur — l'épingle est plus haute que large */
export const markerHeight = (mark: Pick<QMapMark, "shape" | "size">): number => {
  const size = markerSizeOf(mark)
  return markerShapeOf(mark) === "pin" ? Math.round(size * PIN_RATIO) : size
}

/** Décalage (px) de la bulle par défaut : au-dessus du marqueur entier */
export const markerPopupOffset = (mark: Pick<QMapMark, "shape" | "size">): number =>
  markerAnchor(mark) === "bottom" ? markerHeight(mark) : Math.round(markerSizeOf(mark) / 2) + 4

/** Données d'une icône Iconify déjà en mémoire (`null` si pas encore chargée) */
export interface MarkerIconData {
  body: string
  viewBox: string
}

const iconViewBox = (attributes: Record<string, unknown>): string =>
  typeof attributes?.viewBox === "string" && attributes.viewBox ? attributes.viewBox : "0 0 24 24"

/** Icône **déjà chargée** (collections enregistrées par `registerIcons`) → corps SVG */
export function synchronousIcon(name: string): MarkerIconData | null {
  const data = getIcon(name)
  if (!data) return null
  const built = buildIcon(data)
  return { body: replaceIDs(built.body), viewBox: iconViewBox(built.attributes as any) }
}

/** Charge une icône distante (API Iconify) — `null` si elle n'existe pas */
export async function loadMarkerIcon(name: string): Promise<MarkerIconData | null> {
  try {
    const data = await loadIcon(name)
    const built = buildIcon(data)
    return { body: replaceIDs(built.body), viewBox: iconViewBox(built.attributes as any) }
  } catch {
    return null
  }
}

/** Balisage d'une icône `<svg class="q-map__marker-icon">` */
export const markerIconMarkup = (icon: MarkerIconData): string =>
  `<svg class="q-map__marker-icon" viewBox="${icon.viewBox}" aria-hidden="true" focusable="false">${icon.body}</svg>`

export interface MarkerMarkupInput {
  mark: QMapMark
  colors: QMapMarkerColors
  /** Icône déjà résolue (sinon la tête reste vide → `hydrateMarkerIcon`) */
  icon?: MarkerIconData | null
}

/**
 * Balisage complet d'un marqueur (chaîne HTML) : la racine `.q-map__marker` porte les
 * variables (`--q-map-marker-size`, `--q-map-marker-bg`, `--q-map-marker-fg`) et la forme ;
 * à l'intérieur, `.q-map__marker-inner` (transformé au survol) contient le halo, la
 * silhouette de l'épingle et la tête (icône / image / badge).
 */
export function markerMarkup(input: MarkerMarkupInput): string {
  const { mark, colors } = input
  const shape = markerShapeOf(mark)
  const size = markerSizeOf(mark)
  const image = markerImageOf(mark)
  const icon = image ? null : (input.icon ?? null)
  const badge = image || icon ? undefined : markerBadgeOf(mark)

  const classes = ["q-map__marker", `q-map__marker--${shape}`]
  if (mark.pulse) classes.push("q-map__marker--pulse")

  const style = [
    `--q-map-marker-size:${size}px`,
    `--q-map-marker-bg:${colors.bg}`,
    `--q-map-marker-fg:${colors.fg}`,
  ].join(";")

  const parts: string[] = []
  if (mark.pulse) parts.push('<span class="q-map__marker-pulse" aria-hidden="true"></span>')
  if (shape === "pin") {
    parts.push(
      `<svg class="q-map__marker-shape" viewBox="${PIN_VIEWBOX}" aria-hidden="true" focusable="false">` +
        `<path class="q-map__marker-pin" d="${PIN_PATH}"></path></svg>`,
    )
  }
  if (image) {
    parts.push(
      `<span class="q-map__marker-head"><img class="q-map__marker-img" src="${escapeHtml(image)}" alt="" draggable="false"></span>`,
    )
  } else if (icon) {
    parts.push(`<span class="q-map__marker-head">${markerIconMarkup(icon)}</span>`)
  } else if (badge) {
    parts.push(`<span class="q-map__marker-head"><span class="q-map__marker-badge">${escapeHtml(badge)}</span></span>`)
  } else {
    parts.push('<span class="q-map__marker-head"></span>')
  }

  return (
    `<div class="${classes.join(" ")}" style="${style}">` +
    `<span class="q-map__marker-inner">${parts.join("")}</span>` +
    `</div>`
  )
}

/**
 * Crée l'élément DOM d'un marqueur (côté client). Si l'icône n'est pas encore en mémoire,
 * la tête se remplit dès que l'API Iconify répond (`hydrateMarkerIcon`).
 */
export function createMarkerElement(mark: QMapMark, colors: QMapMarkerColors): HTMLElement | null {
  if (typeof document === "undefined") return null
  const name = markerIconNameOf(mark)
  const icon = name ? synchronousIcon(name) : null
  const host = document.createElement("div")
  host.innerHTML = markerMarkup({ mark, colors, icon })
  const root = host.firstElementChild as HTMLElement | null
  if (!root) return null
  if (name && !icon) void hydrateMarkerIcon(root, name)
  return root
}

/** Remplit la tête d'un marqueur dès que l'icône distante arrive (si encore monté) */
export async function hydrateMarkerIcon(root: HTMLElement, name: string): Promise<void> {
  const icon = await loadMarkerIcon(name)
  if (!icon || !root.isConnected) return
  const head = root.querySelector(".q-map__marker-head")
  if (!head || head.childElementCount > 0 || (head.textContent ?? "").trim() !== "") return
  head.innerHTML = markerIconMarkup(icon)
}
