<script setup lang="ts">
// QChoropleth — carte choroplèthe (régions colorées par une valeur), en **SVG pur**.
//
//   <q-choropleth :data="topology" object="countries" :values="{ France: 42 }" />
//   <q-choropleth :data="geojson" :values="valeurs" color-theme="yellow" zoom />
//
// - **Données** : une `FeatureCollection` GeoJSON, une **topologie TopoJSON** (décodée
//   dans `lib/choropleth.ts`, sans dépendance — `object` choisit l'objet) ou un tableau
//   de features. Chaque région est une `<path>` : rendu **SSR** possible.
// - **Valeurs** : une table `values` (clé → nombre) ou la propriété `value-key` des
//   features ; les paliers sont des **quartiles** par défaut (`thresholds` pour les fixer).
// - **Interactions** : infobulle au survol (`#tooltip` slot), atténuation des autres
//   régions (`faded-opacity`), clic → `select`, zoom / pan (`zoom`), clic-zoom
//   (`click-to-zoom`), graticule, marqueurs.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { useConfigLang } from "../lib/useComponentProps"
import { heatmapLabels } from "../lib/heatmap"
import {
  aspectRatioValue,
  choroplethColor,
  choroplethFeatures,
  choroplethLevel,
  choroplethMarkerPath,
  choroplethPalette,
  choroplethThresholds,
  featureKeyOf,
  featureNameOf,
  featureValueOf,
  fitProjection,
  geometryBox,
  geometryPath,
  graticulePaths,
  type ChoroplethBounds,
  type ChoroplethColorTheme,
  type ChoroplethFeature,
  type ChoroplethInput,
  type ChoroplethMargin,
  type ChoroplethMarker,
  type ChoroplethPosition,
  type ChoroplethProjection,
} from "../lib/choropleth"

interface Props {
  /** Données : FeatureCollection GeoJSON, topologie TopoJSON, ou tableau de features */
  data?: ChoroplethInput
  /** Nom de l'objet TopoJSON à lire (défaut : le premier de `objects`) */
  object?: string
  /** Valeurs par clé de feature (`features[i].properties[name-key]` → nombre) */
  values?: Record<string, number>
  /** Propriété qui porte le nom / la clé de la région (défaut `name`) */
  nameKey?: string
  /** Propriété qui porte la valeur quand `values` est absent (défaut `value`) */
  valueKey?: string
  /** Thème de couleurs des paliers (ceux de `<q-heatmap>`) */
  colorTheme?: ChoroplethColorTheme
  /** Les 5 niveaux en un tableau : `[vide, niveau 1 … niveau 4]` */
  levelColors?: string[]
  /** Couleur des régions sans valeur (0 / null) */
  minimumColor?: string
  /** Seuils des 4 paliers (défaut : quartiles des valeurs positives) */
  thresholds?: number[]
  /** Couleur unique de toutes les régions (ignore l'échelle de valeurs) */
  fill?: string
  /** Contour des régions */
  stroke?: string
  /** Épaisseur du contour (unités du viewBox) */
  strokeWidth?: number
  /** Opacité des régions non survolées pendant un survol (0.4 par défaut) */
  fadedOpacity?: number
  /** Rapport largeur / hauteur du cadre (`"16 / 9"`, `"2:1"`, nombre) */
  aspectRatio?: string | number
  /** Marge autour de la carte : nombre (tous les côtés) ou `{ top, right, bottom, left }` */
  margin?: number | ChoroplethMargin
  /** Centre `[lon, lat]` (défaut : auto-ajusté sur l'emprise) */
  center?: ChoroplethPosition
  /** Échelle fixe de la projection (défaut : auto) */
  scale?: number
  /** Graticule (méridiens / parallèles) : `true` ou `{ step, stroke, strokeWidth }` */
  graticule?: boolean | { step?: [number, number]; stroke?: string; strokeWidth?: number }
  /** Zoom (molette) et déplacement (glisser) */
  zoom?: boolean
  /** Zoom minimal (défaut 1) */
  zoomMin?: number
  /** Zoom maximal (défaut 8) */
  zoomMax?: number
  /** Clic sur une région → la caméra vole dessus ; second clic / Échap → retour */
  clickToZoom?: boolean
  /** Marqueurs ponctuels : `{ coordinates, label, shape, size, color, pulse, showLabel }` */
  markers?: ChoroplethMarker[]
  /** Infobulle au survol */
  tooltip?: boolean
  /** Indicateur « moins → plus » sous la carte */
  showColorIndicator?: boolean
  /** État de chargement (remplace la carte par un cadre animé) */
  loading?: boolean
  /** Apparition des régions en fondu */
  animate?: boolean
  /** Libellé accessible de la carte (sinon résumé automatique) */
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
  aspectRatio: "16 / 9",
  margin: 0,
  center: undefined,
  scale: undefined,
  graticule: false,
  zoom: false,
  zoomMin: 1,
  zoomMax: 8,
  clickToZoom: false,
  markers: () => [],
  tooltip: true,
  showColorIndicator: true,
  loading: false,
  animate: true,
  ariaLabel: "",
})

const emit = defineEmits<{
  /** Clic sur une région : la feature, sa clé, son nom, sa valeur et son niveau */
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

// — Grille : features décodées, projection, chemins —
const VIEW_WIDTH = 1000
const ratio = computed(() => aspectRatioValue(props.aspectRatio))
const viewHeight = computed(() => Math.max(1, Math.round(VIEW_WIDTH / ratio.value)))

const features = computed<ChoroplethFeature[]>(() =>
  choroplethFeatures(props.data, { object: props.object }),
)

const projection = computed<ChoroplethProjection>(() =>
  fitProjection(features.value, {
    width: VIEW_WIDTH,
    height: viewHeight.value,
    margin: props.margin,
    center: props.center,
    scale: props.scale,
  }),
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

interface ChoroplethRegion {
  feature: ChoroplethFeature
  key: string
  name: string
  value: number | null
  level: number
  color: string | undefined
  path: string
  box: [number, number, number, number] | null
  /** Rang de la région dans les features (délai d'apparition) */
  index: number
}

/**
 * Style d'une région : la couleur passe par un **style inline** (pas l'attribut `fill`
 * seul) — une règle CSS de classe l'emporterait sur un attribut de présentation SVG.
 * Sans couleur (`palette` sans `minimum-color`), la classe `--empty` peint le vide.
 */
const regionStyle = (region: ChoroplethRegion): Record<string, string> => ({
  ...(region.color ? { fill: region.color } : {}),
  "--q-choropleth-delay": `${Math.min(region.index, 40) * 8}ms`,
})

const regions = computed<ChoroplethRegion[]>(() => {
  const project = projection.value.project
  return features.value.map((feature, index) => {
    const value = rawValues.value[index] ?? null
    const level = choroplethLevel(value, thresholds.value)
    return {
      feature,
      key: featureKeyOf(feature, props.nameKey),
      name: featureNameOf(feature, props.nameKey),
      value,
      level,
      color: props.fill ?? choroplethColor(level, palette.value),
      path: geometryPath(feature.geometry, project),
      box: geometryBox(feature.geometry, project),
      index,
    }
  })
})

const graticuleLines = computed<string[]>(() => {
  if (!props.graticule) return []
  const step = typeof props.graticule === "object" ? props.graticule.step : undefined
  return graticulePaths(projection.value, step ?? [10, 10])
})

const graticuleStroke = computed(() => (typeof props.graticule === "object" ? props.graticule.stroke : undefined))
const graticuleWidth = computed(() =>
  typeof props.graticule === "object" ? props.graticule.strokeWidth : undefined,
)

// — Zoom / déplacement —
interface Camera {
  k: number
  x: number
  y: number
}
const camera = ref<Camera>({ k: 1, x: 0, y: 0 })
const svgEl = ref<SVGSVGElement | null>(null)
let frame: number | null = null

const clampZoom = (k: number) => Math.min(Math.max(k, props.zoomMin), props.zoomMax)
const cameraTransform = computed(
  () => `translate(${camera.value.x} ${camera.value.y}) scale(${camera.value.k})`,
)

function cancelFly() {
  if (frame !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame)
  frame = null
}

/** Anime la caméra vers `(k, x, y)` en ~320 ms (sans effet si `prefers-reduced-motion`). */
function flyTo(target: Camera, duration = 320) {
  cancelFly()
  const from = { ...camera.value }
  const reduce =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  if (reduce || typeof requestAnimationFrame !== "function" || duration <= 0) {
    camera.value = target
    return
  }
  const start = typeof performance !== "undefined" ? performance.now() : Date.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration)
    const e = 1 - Math.pow(1 - t, 3)
    camera.value = {
      k: from.k + (target.k - from.k) * e,
      x: from.x + (target.x - from.x) * e,
      y: from.y + (target.y - from.y) * e,
    }
    if (t < 1) frame = requestAnimationFrame(step)
    else frame = null
  }
  frame = requestAnimationFrame(step)
}

const resetCamera = () => flyTo({ k: 1, x: 0, y: 0 })
const isZoomed = computed(() => camera.value.k !== 1 || camera.value.x !== 0 || camera.value.y !== 0)

/** Point écran → coordonnées du viewBox. */
function viewPoint(clientX: number, clientY: number): [number, number] | null {
  const svg = svgEl.value
  if (!svg) return null
  const ctm = svg.getScreenCTM?.()
  if (!ctm) return null
  if (typeof DOMPoint === "function") {
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
    return [p.x, p.y]
  }
  return null
}

function zoomAt(factor: number, clientX: number, clientY: number) {
  const point = viewPoint(clientX, clientY)
  if (!point) return
  const [px, py] = point
  const k = clampZoom(camera.value.k * factor)
  const scale = k / camera.value.k
  flyTo({ k, x: px - (px - camera.value.x) * scale, y: py - (py - camera.value.y) * scale }, 0)
}

function onWheel(event: WheelEvent) {
  if (!props.zoom) return
  event.preventDefault()
  zoomAt(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX, event.clientY)
}

let drag: { px: number; py: number; x: number; y: number } | null = null

function onPointerDown(event: PointerEvent) {
  if (!props.zoom || event.button !== 0) return
  const point = viewPoint(event.clientX, event.clientY)
  if (!point) return
  drag = { px: point[0], py: point[1], x: camera.value.x, y: camera.value.y }
  svgEl.value?.setPointerCapture?.(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (!drag) return
  const point = viewPoint(event.clientX, event.clientY)
  if (!point) return
  camera.value = { k: camera.value.k, x: drag.x + (point[0] - drag.px), y: drag.y + (point[1] - drag.py) }
}

function onPointerUp(event: PointerEvent) {
  if (!drag) return
  drag = null
  svgEl.value?.releasePointerCapture?.(event.pointerId)
}

/** Vole vers la boîte d'une région (avec une marge confortable). */
function flyToBox(box: [number, number, number, number]) {
  const width = Math.max(1e-6, box[2] - box[0])
  const height = Math.max(1e-6, box[3] - box[1])
  const pad = 0.12
  const k = clampZoom(Math.min((VIEW_WIDTH * (1 - pad)) / width, (viewHeight.value * (1 - pad)) / height))
  const cx = (box[0] + box[2]) / 2
  const cy = (box[1] + box[3]) / 2
  flyTo({ k, x: VIEW_WIDTH / 2 - cx * k, y: viewHeight.value / 2 - cy * k })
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
  showTip(event, index)
}

function onRegionLeave() {
  hovered.value = null
  hideTip(120)
}

function onRegionClick(region: ChoroplethRegion, index: number) {
  emit("select", {
    feature: region.feature,
    key: region.key,
    name: region.name,
    value: region.value,
    level: region.level,
  })
  if (!props.clickToZoom || !region.box) return
  if (focused.value === index) {
    focused.value = null
    resetCamera()
    return
  }
  focused.value = index
  flyToBox(region.box)
}

const tipRegion = computed(() => (tip.value ? (regions.value[tip.value.index] ?? null) : null))

const formatValue = (value: number | null) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  return new Intl.NumberFormat(configLang.value === "fr" ? "fr-FR" : "en-US").format(value)
}

// — Marqueurs (taille constante, positions décalées par la caméra) —
const markerPoints = computed(() =>
  (props.markers ?? [])
    .map((marker) => {
      const coords = marker?.coordinates
      if (!Array.isArray(coords) || coords.length < 2) return null
      const [lon, lat] = coords
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null
      const [x, y] = projection.value.project(lon, lat)
      const { k, x: tx, y: ty } = camera.value
      return {
        marker,
        x: x * k + tx,
        y: y * k + ty,
        path: choroplethMarkerPath(marker.shape, marker.size ?? 9),
        label: typeof marker.label === "string" ? marker.label : "",
      }
    })
    .filter((m): m is NonNullable<typeof m> => !!m),
)

// — Résumé accessible —
const summary = computed(() => {
  if (props.ariaLabel) return props.ariaLabel
  if (props.loading) return labels.value.total
  const withValues = regions.value.filter((r) => typeof r.value === "number" && r.value > 0)
  if (!withValues.length) return `${regions.value.length} — ${labels.value.empty}`
  const top = [...withValues].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0]!
  return `${regions.value.length} · ${top.name} ${formatValue(top.value)}`
})

// — Écoute clavier (Échap) & nettoyage —
function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return
  if (focused.value !== null) {
    focused.value = null
    resetCamera()
  }
}

function onWindowScroll() {
  if (tip.value) hideTip()
}

let listening = false

onMounted(() => {
  window.addEventListener("keydown", onKeydown)
  window.addEventListener("scroll", onWindowScroll, true)
  listening = true
})

onBeforeUnmount(() => {
  if (listening) {
    window.removeEventListener("keydown", onKeydown)
    window.removeEventListener("scroll", onWindowScroll, true)
  }
  if (tipTimer) clearTimeout(tipTimer)
  cancelFly()
})

// Un changement de données réinitialise la caméra et la sélection.
watch(
  () => [props.data, props.object] as const,
  () => {
    camera.value = { k: 1, x: 0, y: 0 }
    focused.value = null
    hovered.value = null
    tip.value = null
  },
)

const rootStyle = computed<Record<string, string>>(() => ({
  "--q-choropleth-faded-opacity": String(props.fadedOpacity),
  ...(props.stroke ? { "--q-choropleth-stroke": props.stroke } : {}),
  ...(palette.value.empty ? { "--q-choropleth-empty": palette.value.empty } : {}),
}))

const svgStyle = computed(() => ({
  "--q-choropleth-stroke-width": String(props.strokeWidth),
}))
</script>

<template>
  <div
    class="q-choropleth"
    :class="{ 'q-choropleth--loading': loading, 'q-choropleth--zoomed': isZoomed, 'q-choropleth--animate': animate }"
    :style="rootStyle"
    role="img"
    :aria-label="summary"
  >
    <svg
      ref="svgEl"
      class="q-choropleth__svg"
      :viewBox="`0 0 ${VIEW_WIDTH} ${viewHeight}`"
      preserveAspectRatio="xMidYMid meet"
      :style="svgStyle"
      @wheel="onWheel"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @dblclick="zoom && resetCamera()"
    >
      <g class="q-choropleth__camera" :transform="cameraTransform">
        <g v-if="graticuleLines.length" class="q-choropleth__graticule" aria-hidden="true">
          <path
            v-for="(d, i) in graticuleLines"
            :key="`g-${i}`"
            :d="d"
            :stroke="graticuleStroke"
            :stroke-width="graticuleWidth"
            fill="none"
          />
        </g>

        <g class="q-choropleth__regions">
          <path
            v-for="(region, index) in regions"
            :key="`${region.key}-${index}`"
            class="q-choropleth__region"
            :class="{
              'q-choropleth__region--hover': hovered === index,
              'q-choropleth__region--focused': focused === index,
              'q-choropleth__region--empty': region.level === 0,
            }"
            :d="region.path"
            fill-rule="evenodd"
            :style="regionStyle(region)"
            @pointerenter="onRegionEnter($event, index)"
            @pointermove="moveTip"
            @pointerleave="onRegionLeave"
            @click="onRegionClick(region, index)"
          />
        </g>

        <g class="q-choropleth__markers">
          <g
            v-for="(point, index) in markerPoints"
            :key="`m-${index}`"
            class="q-choropleth__marker"
            :transform="`translate(${point.x} ${point.y})`"
          >
            <circle
              v-if="point.marker.pulse"
              class="q-choropleth__marker-pulse"
              cx="0"
              cy="0"
              :r="(point.marker.size ?? 9) / 2"
            />
            <path
              class="q-choropleth__marker-shape"
              :d="point.path"
              :fill="point.marker.color ?? 'currentColor'"
            />
            <text
              v-if="point.marker.showLabel && point.label"
              class="q-choropleth__marker-label"
              x="0"
              :y="(point.marker.size ?? 9) / 2 + 10"
              text-anchor="middle"
            >{{ point.label }}</text>
          </g>
        </g>
      </g>
    </svg>

    <p v-if="!loading && !regions.length" class="q-choropleth__empty">{{ labels.empty }}</p>

    <div v-if="showColorIndicator && palette.active.length" class="q-choropleth__footer">
      <slot name="footer" />
      <div class="q-choropleth__indicator">
        <slot name="indicator">
          <span class="q-choropleth__indicator-label">
            <slot name="indicator-leading-text">{{ labels.less }}</slot>
          </span>
          <span class="q-choropleth__swatches">
            <span class="q-choropleth__swatch q-choropleth__swatch--empty" />
            <span
              v-for="(c, i) in palette.active"
              :key="i"
              class="q-choropleth__swatch"
              :style="{ backgroundColor: c }"
            />
          </span>
          <span class="q-choropleth__indicator-label">
            <slot name="indicator-trailing-text">{{ labels.more }}</slot>
          </span>
        </slot>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="tip && tipRegion"
        class="q-choropleth__tooltip"
        :style="{ left: `${tip.left}px`, top: `${tip.top}px` }"
        role="tooltip"
      >
        <slot
          name="tooltip"
          :region="tipRegion"
          :feature="tipRegion.feature"
          :name="tipRegion.name"
          :value="tipRegion.value"
          :formatted="formatValue(tipRegion.value)"
        >
          <span class="q-choropleth__tooltip-name">{{ tipRegion.name }}</span>
          <span class="q-choropleth__tooltip-value">{{ formatValue(tipRegion.value) }}</span>
        </slot>
      </div>
    </Teleport>
  </div>
</template>
