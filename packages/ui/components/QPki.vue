<script setup lang="ts">
// QPki — carte de métrique (KPI) :
// <q-pki title="Total Revenue" :value="317904" :trend="7.8" trend-caption="last 30d" :data="week" layout="inline" />
// Le nombre est le message, la sparkline la note de bas de page. Une tendance prend
// un nombre signé (le composant décide de la direction et de la couleur d'après
// `good-direction`) ; `good-direction="down"` pour le churn, la latence, le coût.
import { computed, useSlots } from "vue"
import { icons } from "../lib/icons"
import QIcon from "./QIcon.vue"
import { colorValue } from "../lib/colors"
import { useConfigLang } from "../lib/useComponentProps"
import {
  kpiProgress,
  kpiSparkline,
  kpiTrendSpoken,
  kpiTrendState,
  kpiTrendText,
} from "../lib/kpi"
import type { KpiGoodDirection, KpiLayout, KpiTone, KpiTrendVariant } from "../lib/kpi"

type KpiColor = "primary" | "info" | "positive" | "warning" | "negative" | (string & {})

interface Props {
  /** Ce que mesure le nombre */
  title?: string
  /** Icône Iconify dans une tuile teintée (ex. : "lucide:dollar-sign") */
  icon?: string
  /** Teinte de la tuile d'icône : neutral (défaut) | good | bad | flat */
  iconTone?: KpiTone
  /** Le nombre affiché — texte déjà formaté, ou nombre (formaté selon la langue) */
  value?: string | number
  /** Variation signée en % (ex. : 7.8, -8.4) — décide direction et couleur */
  trend?: number
  /** `text` : une ligne colorée ; `badge` : pastille avec flèche */
  trendVariant?: KpiTrendVariant
  /** Ce à quoi on compare : « last 30d » (affiché en gris) */
  trendCaption?: string
  /** Écrit la variation soi-même (reçoit la valeur signée) */
  trendFormat?: (value: number) => string
  /** Quelle direction est une bonne nouvelle : up (défaut) | down | none */
  goodDirection?: KpiGoodDirection
  /** En dessous de ce seuil, pas de mouvement */
  threshold?: number
  /** Couleur de la sparkline et de la barre de progression : primary (défaut) | info | positive | warning | negative | hex */
  color?: KpiColor
  /** Série de la sparkline, du plus ancien au plus récent */
  data?: number[]
  /** Remplit sous la courbe (lavis de la même couleur) */
  filled?: boolean
  /** Hauteur de la sparkline (px) — défaut 56 */
  chartHeight?: number
  /** `below` : la sparkline sous tout ; `inline` : dans une colonne fixe à droite du nombre */
  layout?: KpiLayout
  /** Avancement vers une cible (0 → progressMax) */
  progress?: number
  /** Plafond de la progression (défaut 100) */
  progressMax?: number
  /** Libellé au-dessus de la barre (« of 5,000 ») */
  progressLabel?: string
  /** Affiche le pourcentage à droite du libellé */
  showProgressLabel?: boolean
  /** Dessine la carte sur sa propre surface (défaut true ; false dans un QPkiGroup) */
  surface?: boolean
  /** Note discrète sous la carte (période comparée, réserve…) */
  footer?: string
  /** Libellé accessible de la carte (sinon construit depuis titre / valeur / tendance) */
  ariaLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  icon: "",
  iconTone: "neutral",
  trendVariant: "text",
  trendCaption: "",
  goodDirection: "up",
  threshold: 0,
  color: "primary",
  filled: false,
  chartHeight: 56,
  layout: "below",
  progressMax: 100,
  progressLabel: "",
  showProgressLabel: false,
  surface: true,
  footer: "",
  ariaLabel: "",
})

const slots = useSlots()

const configLang = useConfigLang()
const lang = computed(() => configLang.value)
const locale = computed(() => (lang.value === "fr" ? "fr-FR" : "en-US"))

// — Le nombre : texte tel quel, ou nombre formaté selon la langue —
const displayValue = computed(() => {
  const v = props.value
  if (typeof v === "number") {
    return Number.isFinite(v) ? new Intl.NumberFormat(locale.value).format(v) : "—"
  }
  return v ?? ""
})

// — Tendance : état (ton), texte et libellé accessible —
const hasTrend = computed(() => props.trend !== undefined && props.trend !== null)

const trendState = computed(() =>
  kpiTrendState(hasTrend.value ? (props.trend as number) : 0, props.goodDirection, props.threshold),
)

const trendText = computed(() => {
  if (!hasTrend.value) return ""
  const v = props.trend as number
  return props.trendFormat ? props.trendFormat(v) : kpiTrendText(v, lang.value)
})

const trendSpoken = computed(() =>
  kpiTrendSpoken(hasTrend.value ? (props.trend as number) : 0, {
    caption: props.trendCaption || undefined,
    threshold: props.threshold,
  }, lang.value),
)

const trendIcon = computed(() =>
  trendState.value.flat ? icons.minus : trendState.value.rising ? icons.arrowUp : icons.arrowDown,
)

// — Hypothèses de structure : titre dans l'en-tête s'il y a un en-tête, sinon empilé —
const hasHeader = computed(() => Boolean(props.icon || slots.icon || slots.actions))
const hasTitle = computed(() => Boolean(props.title || slots.title))
const hasChart = computed(() => Boolean(slots.chart || (props.data && props.data.length)))
const hasProgress = computed(() => props.progress !== undefined && props.progress !== null)

// — Sparkline —
const spark = computed(() => kpiSparkline(props.data))

// — Progression —
const progressState = computed(() =>
  hasProgress.value ? kpiProgress(props.progress as number, props.progressMax) : { share: 0, percent: 0 },
)

// — Couleur (variable CSS) et classes —
const rootStyle = computed<Record<string, string>>(() => ({
  "--q-pki-color": colorValue(props.color || "primary"),
}))

const rootClasses = computed(() => [
  props.surface && "q-pki--surface",
  `q-pki--${props.layout}`,
])

const summary = computed(() => {
  if (props.ariaLabel) return props.ariaLabel
  const parts: string[] = []
  if (props.title) parts.push(props.title)
  if (displayValue.value) parts.push(String(displayValue.value))
  if (hasTrend.value) parts.push(trendSpoken.value)
  return parts.join(", ")
})
</script>

<template>
  <div class="q-pki" :class="rootClasses" :style="rootStyle" :aria-label="summary || undefined">
    <!-- En-tête : icône teintée, titre, actions -->
    <div v-if="hasHeader" class="q-pki__header">
      <span
        v-if="icon || $slots.icon"
        class="q-pki__icon"
        :class="`q-pki__icon--${iconTone}`"
        aria-hidden="true"
      >
        <slot name="icon">
          <QIcon v-if="icon" :name="icon" size="16px" class="q-pki__icon-glyph" />
        </slot>
      </span>
      <div v-if="hasTitle" class="q-pki__title">
        <slot name="title">{{ title }}</slot>
      </div>
      <div v-if="$slots.actions" class="q-pki__actions">
        <slot name="actions" />
      </div>
    </div>

    <!-- Le nombre et ce qu'il fait : bloc titre/valeur/tendance (+ sparkline inline) -->
    <div class="q-pki__content" :class="{ 'q-pki__content--inline': layout === 'inline' }">
      <div class="q-pki__stat">
        <div v-if="hasTitle && !hasHeader" class="q-pki__title">
          <slot name="title">{{ title }}</slot>
        </div>

        <div v-if="value !== undefined || $slots.value" class="q-pki__value">
          <slot name="value">{{ displayValue }}</slot>
        </div>

        <span
          v-if="hasTrend || $slots.trend"
          class="q-pki__trend"
          :class="[`q-pki__trend--${trendState.tone}`, { 'q-pki__trend--badge': trendVariant === 'badge' }]"
          role="img"
          :aria-label="hasTrend ? trendSpoken : undefined"
        >
          <slot name="trend">
            <QIcon
              v-if="trendVariant === 'badge'"
              :name="trendIcon"
              size="12px"
              class="q-pki__trend-icon"
            />
            <span class="q-pki__trend-label" aria-hidden="true">
              {{ trendText }}<span v-if="trendCaption" class="q-pki__caption"> {{ trendCaption }}</span>
            </span>
          </slot>
        </span>
      </div>

      <!-- Sparkline inline : colonne fixe à droite du nombre (les tracés s'alignent) -->
      <svg
        v-if="layout === 'inline' && hasChart"
        class="q-pki__chart q-pki__chart--inline"
        :viewBox="'0 0 100 40'"
        preserveAspectRatio="none"
        role="img"
        aria-label="Trend"
        :style="{ height: `${chartHeight}px` }"
      >
        <slot name="chart" :spark="spark">
          <template v-if="spark">
            <path v-if="filled" :d="spark.areaPath" class="q-pki__chart-area" />
            <path :d="spark.path" class="q-pki__chart-line" />
          </template>
        </slot>
      </svg>
    </div>

    <!-- Sparkline sous tout : pleine largeur -->
    <svg
      v-if="layout === 'below' && hasChart"
      class="q-pki__chart"
      :viewBox="'0 0 100 40'"
      preserveAspectRatio="none"
      role="img"
      aria-label="Trend"
      :style="{ height: `${chartHeight}px` }"
    >
      <slot name="chart" :spark="spark">
        <template v-if="spark">
          <path v-if="filled" :d="spark.areaPath" class="q-pki__chart-area" />
          <path :d="spark.path" class="q-pki__chart-line" />
        </template>
      </slot>
    </svg>

    <!-- Progression vers une cible -->
    <div v-if="hasProgress" class="q-pki__progress">
      <div v-if="progressLabel || showProgressLabel" class="q-pki__progress-header">
        <span class="q-pki__progress-label">{{ progressLabel }}</span>
        <span v-if="showProgressLabel" class="q-pki__progress-percent">{{ progressState.percent }}%</span>
      </div>
      <div
        class="q-pki__progress-track"
        role="progressbar"
        :aria-valuemin="0"
        :aria-valuemax="progressMax"
        :aria-valuenow="progress"
        :aria-label="progressLabel || 'Progress'"
      >
        <div class="q-pki__progress-fill" :style="{ width: `${progressState.percent}%` }" />
      </div>
    </div>

    <!-- Note de bas de carte -->
    <div v-if="footer || $slots.footer" class="q-pki__footer">
      <slot name="footer">{{ footer }}</slot>
    </div>
  </div>
</template>
