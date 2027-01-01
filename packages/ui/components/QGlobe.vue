<script setup lang="ts">
// QGlobe — globe orthographique qui bascule en carte plate (SVG pur).
//
//   <q-globe :data="world" object="countries" :values="values" />
//   <q-globe :data="world" object="countries" view="flat" flat-projection="naturalEarth" />
//
// - **Données** : `FeatureCollection` GeoJSON, **topologie TopoJSON** (`object`), ou tableau
//   de features — les mêmes entrées que `<q-choropleth>`.
// - **Deux vues** : `globe` (sphère : glisser pour tourner) et `flat` (carte plate :
//   equirectangular | naturalEarth | equalEarth | mercator). `view` + `@update:view` sont
//   contrôlables ; `viewToggle` affiche le sélecteur Globe / Carte.
// - **Valeurs** : mêmes paliers que `<q-choropleth>` (`values`, `thresholds`,
//   `color-theme`, `level-colors`), marqueurs, infobulle, zoom.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { useConfigLang } from "../lib/useComponentProps"
import { heatmapLabels } from "../lib/heatmap"
import {
  aspectRatioValue,
  choroplethBounds,
  choroplethColor,
  choroplethFeatures,
  choroplethLevel,
  choroplethPalette,
  choroplethThresholds,
  featureKeyOf,
  featureNameOf,
  featureValueOf,
  type ChoroplethFeature,
  type ChoroplethInput,
} from "../lib/choropleth"
import {
  cameraTransform,
  clampLat,
  dragRotation,
  flatFit,
  flatGeometryPath,
  flatGraticulePaths,
  flatProject,
  globeFrame,
  globeGeometryPath,
  globeGraticulePaths,
  globeProject,
  normalizeLon,
  zoomAroundCenter,
  type GlobeFlatProjection,
  type GlobeView,
} from "../lib/globe"

interface GlobeMarker {
  /** Position `[longitude, latitude]` */
  coordinates: [number, number]
  /** Libellé (infobulle, et à côté du point avec `showLabel`) */
  label?: string
  /** Valeur affichée dans l'infobulle / le libellé */
  value?: number
  /** Taille du point en px (défaut 6) */
  size?: number
  color?: string
  /** Anneau qui pulse (défaut `true` en survol) */
  pulse?: boolean
  showLabel?: boolean
}

interface Props {
  /** Données : FeatureCollection GeoJSON, topologie TopoJSON, ou tableau de features */
  data?: ChoroplethInput
  /** Nom de l'objet TopoJSON à lire (défaut : le premier de `objects`) */
  object?: string
  /** Valeurs par clé de feature (`properties[name-key]` → nombre) */
  values?: Record<string, number>
  /** Propriété qui porte le nom / la clé de la région (défaut `name`) */
  nameKey?: string
  /** Propriété qui porte la valeur quand `values` est absent (défaut `value`) */
  valueKey?: string
  /** Thème de couleurs des paliers (ceux de `<q-heatmap>`) */
  colorTheme?: "green" | "blue" | "orange" | "purple" | "red" | "yellow" | "violet"
  /** Les 5 niveaux en un tableau : `[vide, niveau 1 … niveau 4]` */
  levelColors?: string[]
  /** Couleur des régions sans valeur */
  minimumColor?: string
  /** Seuils des 4 paliers (défaut : min positif + quartiles) */
  thresholds?: number[]
  /** Couleur unique de toutes les régions (ignore l'échelle de valeurs) */
  fill?: string
  /** Contour des régions */
  stroke?: string
  /** Épaisseur du contour */
  strokeWidth?: number
  /** Opacité des régions non survolées pendant un survol (0.4 par défaut) */
  fadedOpacity?: number
  /** Vue affichée : `globe` (défaut) ou `flat` (carte plate) */
  view?: GlobeView
  /** Projection de la vue plate */
  flatProjection?: GlobeFlatProjection
  /** Centre de la vue : `[longitude, latitude]` (défaut `[-10, -25]`) */
  rotate?: GlobeCenter
  /** Glisser pour tourner le globe / déplacer la carte */
  draggable?: boolean
  /** Rotation automatique pendant l'immobilité (degrés par seconde ; 0 = arrêtée) */
  autoRotate?: number
  /** Taille du globe : fraction du côté court du cadre (défaut 0.9) */
  globeSize?: number
  /** Décalage resting du globe : `[dx, dy]` en fraction du cadre */
  globeOffset?: [number, number]
  /** Rapport largeur / hauteur du cadre (`"16 / 9"`, `"2:1"`, nombre) */
  aspectRatio?: string | number
  /** Molette / pincement pour zoomer */
  zoom?: boolean
  /** Zoom minimal (défaut 1) */
  zoomMin?: number
  /** Zoom maximal (défaut 8) */
  zoomMax?: number
  /** Clic sur une région → la caméra vole dessus ; second clic / Échap → retour */
  clickToZoom?: boolean
  /** Graticule (méridiens / parallèles) : `true` ou `{ step, stroke, strokeWidth }` */
  graticule?: boolean | { step?: [number, number]; stroke?: string; strokeWidth?: number }
  /** Marqueurs ponctuels */
  markers?: GlobeMarker[]
  /** Infobulle au survol */
  tooltip?: boolean
  /** Indicateur « moins → plus » sous le globe */
  showColorIndicator?: boolean
  /** Sélecteur Globe / Carte en surimpression */
  viewToggle?: boolean
  /** Contrôles de zoom (+ / − / reset) en surimpression */
  zoomControls?: boolean
  /** Durée du fondu globe ↔ carte (ms) */
  transitionDuration?: number
  /** État de chargement */
  loading?: boolean
  /** Libellé accessible du globe */
  ariaLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  data: undefined,
  object: undefined,
  values: undefined,
  nameKey: "name",
  valueKey: "value",
  colorTheme: "blue",
  levelColors: undefined,
  minimumColor: undefined,
  thresholds: undefined,
  fill: undefined,
  stroke: undefined,
  strokeWidth: 0.5,
  fadedOpacity: 0.4,
  view: "globe",
  flatProjection: "equirectangular",
  rotate: () => [-10, -25],
  draggable: true,
  autoRotate: 0,
  globeSize: 0.9,
  globeOffset: () => [0, 0],
  aspectRatio: "16 / 9",
  zoom: false,
  zoomMin: 1,
  zoomMax: 8,
  clickToZoom: false,
  graticule: false,
  markers: () => [],
  tooltip: true,
  showColorIndicator: true,
  viewToggle: false,
  zoomControls: false,
  transitionDuration: 600,
  loading: false,
  ariaLabel: "",
})

const emit = defineEmits<{
  /** Changement de vue (sélecteur, Échap, clic) */
  "update:view": [view: GlobeView]
  /** Clic sur une région */
  select: [
    payload: {
      feature: ChoroplethFeature
      key: string
      name: string
      value: number | null
      level: number
    },
  ]
}>()

const configLang = useConfigLang()
const labels = computed(() => heatmapLabels(configLang.value))

// — Grille : features, valeurs, paliers —
const VIEW_WIDTH = 1000
const ratio = computed(() => aspectRatioValue(props.aspectRatio))
const viewHeight = computed(() => Math.max(1, Math.round(VIEW_WIDTH / ratio.value)))

const features = computed<ChoroplethFeature[]>(() =>
  choroplethFeatures(props.data, { object: props.object }),
)

const palette = computed(() =>
  choroplethPalette({
    colorTheme: props.colorTheme,
    levelColors: props.levelColors,
    minimumColor: props.minimumColor,
  }),
)

const rawValues = computed<(number | null)[]>(() =>
  features.value.map((feature) =>
    featureValueOf(feature, {
      values: props.values,
      nameKey: props.nameKey,
      valueKey: props.valueKey,
    }),
  ),
)

const thresholds = computed<number[]>(() =>
  props.thresholds && props.thresholds.length
    ? props.thresholds
    : choroplethThresholds(
        rawValues.value.filter((v): v is number => typeof v === "number"),
        4,
      ),
)

const levels = computed(() => rawValues.value.map((v) => choroplethLevel(v, thresholds.value)))
const colorsAndNames = computed(() =>
  features.value.map((feature, index) => ({
    key: featureKeyOf(feature, props.nameKey),
    name: featureNameOf(feature, props.nameKey),
    value: rawValues.value[index] ?? null,
    level: levels.value[index] ?? 0,
    color: props.fill ?? choroplethColor(levels.value[index] ?? 0, palette.value),
  })),
)

// — Vue courante, centre, zoom —
const currentView = computed<GlobeView>(() => (props.view === "flat" ? "flat" : "globe"))
const isFlat = computed(() => currentView.value === "flat")

// `viewCenter` est lu comme `[lon, lat]` : c'est le point placé au centre du globe
const viewCenter = ref<[number, number]>([props.rotate?.[0] ?? -10, props.rotate?.[1] ?? -25])
const zoomLevel = ref(1)
const panOffset = ref<[number, number]>([0, 0])

const frame = computed(() =>
  globeFrame(VIEW_WIDTH, viewHeight.value, {
    size: props.globeSize,
    offset: props.globeOffset,
  }),
)

const flat = computed(() => flatFit(VIEW_WIDTH, viewHeight.value, props.flatProjection, 8))

// — Chemins : globe (découpé à l'horizon) et carte plate —
const globePaths = computed(() =>
  features.value.map((feature, index) => ({
    key: `${colorsAndNames.value[index]?.key ?? index}-${index}`,
    d: globeGeometryPath(feature.geometry, viewCenter.value, frame.value),
    color: colorsAndNames.value[index]?.color,
    level: colorsAndNames.value[index]?.level ?? 0,
    name: colorsAndNames.value[index]?.name ?? "",
    value: colorsAndNames.value[index]?.value ?? null,
  })),
)

const flatPaths = computed(() =>
  features.value.map((feature, index) => ({
    key: `${colorsAndNames.value[index]?.key ?? index}-${index}`,
    d: flatGeometryPath(feature.geometry, props.flatProjection, flat.value),
    color: colorsAndNames.value[index]?.color,
    level: colorsAndNames.value[index]?.level ?? 0,
    name: colorsAndNames.value[index]?.name ?? "",
    value: colorsAndNames.value[index]?.value ?? null,
  })),
)

const globeGrid = computed<string[]>(() => {
  if (!props.graticule) return []
  const step = typeof props.graticule === "object" ? props.graticule.step : undefined
  return globeGraticulePaths(viewCenter.value, frame.value, step ?? [10, 10])
})

const flatGrid = computed<string[]>(() => {
  if (!props.graticule) return []
  const step = typeof props.graticule === "object" ? props.graticule.step : undefined
  return flatGraticulePaths(props.flatProjection, flat.value, step ?? [10, 10])
})

const graticuleStroke = computed(() => (typeof props.graticule === "object" ? props.graticule.stroke : undefined))
const graticuleWidth = computed(() =>
  typeof props.graticule === "object" ? props.graticule.strokeWidth : undefined,
)

// — Caméra : zoom, déplacement —
const camera = computed(() =>
  cameraTransform(zoomLevel.value, panOffset.value, VIEW_WIDTH / 2, viewHeight.value / 2),
)
const isZoomed = computed(
  () => zoomLevel.value !== 1 || panOffset.value[0] !== 0 || panOffset.value[1] !== 0,
)

const setZoom = (factor: number) => {
  zoomLevel.value = zoomAroundCenter(zoomLevel.value, factor, props.zoomMin, props.zoomMax)
}
const zoomIn = () => setZoom(1.5)
const zoomOut = () => setZoom(1 / 1.5)
const resetZoom = () => {
  zoomLevel.value = 1
  panOffset.value = [0, 0]
}

// — Glisser : rotation du globe / déplacement de la carte —
let drag: { x: number; y: number; lon: number; lat: number; panX: number; panY: number } | null = null
const dragging = ref(false)

function onPointerDown(event: PointerEvent) {
  if (!props.draggable || event.button !== 0) return
  drag = {
    x: event.clientX,
    y: event.clientY,
    lon: viewCenter.value[0],
    lat: viewCenter.value[1],
    panX: panOffset.value[0],
    panY: panOffset.value[1],
  }
  dragging.value = true
  ;(event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (!drag) return
  const dx = event.clientX - drag.x
  const dy = event.clientY - drag.y
  if (isFlat.value && zoomLevel.value > 1) {
    panOffset.value = [drag.panX + dx, drag.panY + dy]
    return
  }
  if (!isFlat.value) {
    const [lon, lat] = dragRotation([drag.lon, drag.lat], dx, dy, frame.value.radius)
    viewCenter.value = [lon, lat]
  }
}

function onPointerUp(event: PointerEvent) {
  if (!drag) return
  drag = null
  dragging.value = false
  ;(event.currentTarget as Element | null)?.releasePointerCapture?.(event.pointerId)
}

function onWheel(event: WheelEvent) {
  if (!props.zoom) return
  // Molette coopérative : Ctrl/⌘ pour zoomer, ou déjà zoomé
  const cooperative = event.ctrlKey || event.metaKey || zoomLevel.value > 1
  if (!cooperative) return
  event.preventDefault()
  setZoom(event.deltaY < 0 ? 1.15 : 1 / 1.15)
}

// — Rotation automatique —
let raf: number | null = null
let lastTick = 0
const reducedMotion = ref(false)
let spinPaused = false

function tick(now: number) {
  raf = null
  if (!lastTick) lastTick = now
  const dt = Math.min(0.1, (now - lastTick) / 1000)
  lastTick = now
  if (!spinPaused && !dragging.value && props.autoRotate > 0 && !isFlat.value && !reducedMotion.value) {
    viewCenter.value = [normalizeLon(viewCenter.value[0] + props.autoRotate * dt), viewCenter.value[1]]
    schedule()
  } else {
    lastTick = 0
  }
}

function schedule() {
  if (raf !== null || typeof requestAnimationFrame !== "function") return
  raf = requestAnimationFrame(tick)
}

function startSpin() {
  if (props.autoRotate > 0) schedule()
}

function stopSpin() {
  if (raf !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf)
  raf = null
  lastTick = 0
}

// — Survol, infobulle, sélection —
const hovered = ref<number | null>(null)
const focused = ref<number | null>(null)
const tip = ref<{ left: number; top: number; index: number } | null>(null)
let tipTimer: ReturnType<typeof setTimeout> | null = null

function showTip(event: PointerEvent, index: number) {
  if (!props.tooltip || props.loading) return
  if (event.pointerType === "touch") return
  if (tipTimer) clearTimeout(tipTimer)
  tip.value = { left: event.clientX, top: event.clientY - 12, index }
}

function moveTip(event: PointerEvent) {
  if (!tip.value) return
  tip.value = { ...tip.value, left: event.clientX, top: event.clientY - 12 }
}

function hideTip(delay = 0) {
  if (tipTimer) clearTimeout(tipTimer)
  if (delay > 0) {
    tipTimer = setTimeout(() => {
      tip.value = null
    }, delay)
  } else {
    tip.value = null
  }
}

function onRegionEnter(event: PointerEvent, index: number) {
  hovered.value = index
  spinPaused = true
  showTip(event, index)
}

function onRegionLeave() {
  hovered.value = null
  spinPaused = false
  hideTip(120)
}

function flyToFeature(index: number) {
  const geometry = features.value[index]?.geometry
  const bounds = geometry ? choroplethBounds([{ type: "Feature", geometry }]) : null
  if (!bounds) return
  // Centre sur le milieu de l'emprise de la région
  viewCenter.value = [
    normalizeLon((bounds.minLon + bounds.maxLon) / 2),
    clampLat((bounds.minLat + bounds.maxLat) / 2),
  ]
  zoomLevel.value = Math.min(Math.max(2.4, props.zoomMin), props.zoomMax)
  focused.value = index
}

function onRegionClick(index: number) {
  const entry = colorsAndNames.value[index]
  const feature = features.value[index]
  if (!entry || !feature) return
  emit("select", {
    feature,
    key: entry.key,
    name: entry.name,
    value: entry.value,
    level: entry.level,
  })
  if (!props.clickToZoom) return
  if (focused.value === index) {
    focused.value = null
    resetZoom()
    viewCenter.value = [props.rotate?.[0] ?? -10, props.rotate?.[1] ?? -25]
    return
  }
  flyToFeature(index)
}

const tipEntry = computed(() => {
  const index = tip.value?.index
  if (index === undefined) return null
  const entry = colorsAndNames.value[index]
  return entry ? { ...entry, index } : null
})

const formatValue = (value: number | null) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  return new Intl.NumberFormat(configLang.value === "fr" ? "fr-FR" : "en-US").format(value)
}

// — Marqueurs (taille constante, masqués sur la face cachée) —
const markerPoints = computed(() =>
  (props.markers ?? [])
    .map((marker) => {
      const coords = marker?.coordinates
      if (!Array.isArray(coords) || coords.length < 2) return null
      const [lon, lat] = coords
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null
      if (isFlat.value) {
        const [px, py] = flatProject(lon, lat, props.flatProjection, flat.value)
        return { marker, x: px, y: py, visible: true }
      }
      const v = globeProject(lon, lat, viewCenter.value, frame.value)
      return { marker, x: v.x, y: v.y, visible: v.visible }
    })
    .filter((m): m is NonNullable<typeof m> => !!m),
)

// — Vues : bascule et libellés —
const toggleView = () => {
  emit("update:view", isFlat.value ? "globe" : "flat")
  focused.value = null
  resetZoom()
}

// — Résumé accessible —
const summary = computed(() => {
  if (props.ariaLabel) return props.ariaLabel
  if (props.loading) return labels.value.total
  const withValues = colorsAndNames.value.filter((c) => typeof c.value === "number" && c.value > 0)
  if (!withValues.length) return `${colorsAndNames.value.length} — ${labels.value.empty}`
  const top = [...withValues].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0]!
  return `${colorsAndNames.value.length} · ${top.name} ${formatValue(top.value)}`
})

// — Écoute clavier, défilement, mouvement réduit —
function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return
  if (focused.value !== null) {
    focused.value = null
    resetZoom()
    viewCenter.value = [props.rotate?.[0] ?? -10, props.rotate?.[1] ?? -25]
  }
}

function onWindowScroll() {
  if (tip.value) hideTip()
}

let listening = false
let mediaQuery: MediaQueryList | null = null
const onMediaChange = (e: MediaQueryListEvent) => {
  reducedMotion.value = e.matches
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown)
  window.addEventListener("scroll", onWindowScroll, true)
  listening = true
  if (typeof window.matchMedia === "function") {
    mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    reducedMotion.value = mediaQuery.matches
    mediaQuery.addEventListener?.("change", onMediaChange)
  }
  startSpin()
})

onBeforeUnmount(() => {
  if (listening) {
    window.removeEventListener("keydown", onKeydown)
    window.removeEventListener("scroll", onWindowScroll, true)
  }
  if (mediaQuery) mediaQuery.removeEventListener?.("change", onMediaChange)
  if (tipTimer) clearTimeout(tipTimer)
  stopSpin()
})

watch(
  () => [props.data, props.object] as const,
  () => {
    focused.value = null
    hovered.value = null
    tip.value = null
    resetZoom()
  },
)

watch(
  () => props.autoRotate,
  () => {
    if (props.autoRotate > 0) startSpin()
    else stopSpin()
  },
)

const rootStyle = computed<Record<string, string>>(() => ({
  "--q-globe-faded-opacity": String(props.fadedOpacity),
  "--q-globe-transition": `${props.transitionDuration}ms`,
  ...(props.stroke ? { "--q-globe-stroke": props.stroke } : {}),
  ...(palette.value.empty ? { "--q-globe-empty": palette.value.empty } : {}),
}))

const svgStyle = computed(() => ({
  "--q-globe-stroke-width": String(props.strokeWidth),
}))
</script>

<template>
  <div
    class="q-globe"
    :class="{ 'q-globe--flat': isFlat, 'q-globe--loading': loading, 'q-globe--dragging': dragging }"
    :style="rootStyle"
    role="img"
    :aria-label="summary"
  >
    <div class="q-globe__stage">
      <svg
        class="q-globe__svg"
        :viewBox="`0 0 ${VIEW_WIDTH} ${viewHeight}`"
        preserveAspectRatio="xMidYMid meet"
        :style="svgStyle"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
        @wheel="onWheel"
      >
        <g class="q-globe__camera" :transform="camera">
          <!-- Vue globe ou carte plate : les deux se fondent l'un dans l'autre -->
          <Transition name="q-globe-fade">
          <g v-if="!isFlat" key="globe" class="q-globe__layer q-globe__layer--globe">
            <circle
              class="q-globe__sphere"
              :cx="frame.cx"
              :cy="frame.cy"
              :r="frame.radius"
            />
            <g v-if="globeGrid.length" class="q-globe__graticule" aria-hidden="true">
              <path
                v-for="(d, i) in globeGrid"
                :key="`gg-${i}`"
                :d="d"
                :stroke="graticuleStroke"
                :stroke-width="graticuleWidth"
                fill="none"
              />
            </g>
            <g class="q-globe__regions">
              <path
                v-for="(region, index) in globePaths"
                :key="`g-${region.key}`"
                class="q-globe__region"
                :class="{
                  'q-globe__region--focused': focused === index,
                  'q-globe__region--empty': region.level === 0,
                }"
                :d="region.d"
                fill-rule="evenodd"
                :style="region.color ? { fill: region.color } : undefined"
                @pointerenter="onRegionEnter($event, index)"
                @pointermove="moveTip"
                @pointerleave="onRegionLeave"
                @click="onRegionClick(index)"
              />
            </g>
          </g>

          <g v-else key="flat" class="q-globe__layer q-globe__layer--flat">
            <rect
              class="q-globe__map-bg"
              x="0"
              y="0"
              :width="VIEW_WIDTH"
              :height="viewHeight"
            />
            <g v-if="flatGrid.length" class="q-globe__graticule" aria-hidden="true">
              <path
                v-for="(d, i) in flatGrid"
                :key="`fg-${i}`"
                :d="d"
                :stroke="graticuleStroke"
                :stroke-width="graticuleWidth"
                fill="none"
              />
            </g>
            <g class="q-globe__regions">
              <path
                v-for="(region, index) in flatPaths"
                :key="`f-${region.key}`"
                class="q-globe__region"
                :class="{
                  'q-globe__region--focused': focused === index,
                  'q-globe__region--empty': region.level === 0,
                }"
                :d="region.d"
                fill-rule="evenodd"
                :style="region.color ? { fill: region.color } : undefined"
                @pointerenter="onRegionEnter($event, index)"
                @pointermove="moveTip"
                @pointerleave="onRegionLeave"
                @click="onRegionClick(index)"
              />
            </g>
          </g>
          </Transition>

          <g class="q-globe__markers">
            <g
              v-for="(point, index) in markerPoints"
              v-show="point.visible"
              :key="`m-${index}`"
              class="q-globe__marker"
              :transform="`translate(${point.x} ${point.y})`"
            >
              <circle
                v-if="point.marker.pulse"
                class="q-globe__marker-pulse"
                cx="0"
                cy="0"
                :r="(point.marker.size ?? 6) / 2"
              />
              <circle
                class="q-globe__marker-dot"
                cx="0"
                cy="0"
                :r="(point.marker.size ?? 6) / 2"
                :fill="point.marker.color ?? 'currentColor'"
              />
              <text
                v-if="point.marker.showLabel && point.marker.label"
                class="q-globe__marker-label"
                x="0"
                :y="(point.marker.size ?? 6) / 2 + 11"
                text-anchor="middle"
              >{{ point.marker.label }}</text>
            </g>
          </g>
        </g>
      </svg>

      <!-- Sélecteur Globe / Carte -->
      <div v-if="viewToggle" class="q-globe__toggle" role="group" aria-label="View">
        <button
          type="button"
          class="q-globe__toggle-btn"
          :class="{ 'q-globe__toggle-btn--active': !isFlat }"
          :aria-pressed="!isFlat"
          @click="!isFlat || toggleView()"
        >
          Globe
        </button>
        <button
          type="button"
          class="q-globe__toggle-btn"
          :class="{ 'q-globe__toggle-btn--active': isFlat }"
          :aria-pressed="isFlat"
          @click="isFlat || toggleView()"
        >
          Map
        </button>
      </div>

      <!-- Zoom -->
      <div v-if="zoomControls" class="q-globe__zoom">
        <button type="button" class="q-globe__zoom-btn" aria-label="Zoom in" @click="zoomIn">+</button>
        <button type="button" class="q-globe__zoom-btn" aria-label="Zoom out" @click="zoomOut">−</button>
        <button
          v-if="isZoomed"
          type="button"
          class="q-globe__zoom-btn"
          aria-label="Reset zoom"
          @click="resetZoom"
        >⟲</button>
      </div>
    </div>

    <p v-if="!loading && !features.length" class="q-globe__empty">{{ labels.empty }}</p>

    <div v-if="showColorIndicator && palette.active.length" class="q-globe__footer">
      <slot name="footer" />
      <div class="q-globe__indicator">
        <slot name="indicator">
          <span class="q-globe__indicator-label">
            <slot name="indicator-leading-text">{{ labels.less }}</slot>
          </span>
          <span class="q-globe__swatches">
            <span class="q-globe__swatch q-globe__swatch--empty" />
            <span
              v-for="(c, i) in palette.active"
              :key="i"
              class="q-globe__swatch"
              :style="{ backgroundColor: c }"
            />
          </span>
          <span class="q-globe__indicator-label">
            <slot name="indicator-trailing-text">{{ labels.more }}</slot>
          </span>
        </slot>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="tip && tipEntry"
        class="q-globe__tooltip"
        :style="{ left: `${tip.left}px`, top: `${tip.top}px` }"
        role="tooltip"
      >
        <slot
          name="tooltip"
          :region="tipEntry"
          :name="tipEntry.name"
          :value="tipEntry.value"
          :formatted="formatValue(tipEntry.value)"
        >
          <span class="q-globe__tooltip-name">{{ tipEntry.name }}</span>
          <span class="q-globe__tooltip-value">{{ formatValue(tipEntry.value) }}</span>
        </slot>
      </div>
    </Teleport>
  </div>
</template>
