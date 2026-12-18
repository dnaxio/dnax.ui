<script setup lang="ts">
// QDateTimePicker — sélecteur de date ET d'heure, même API que QDatePicker :
// <q-date-time-picker v-model="dt" mode="sheet" label="Rendez-vous" />
// Modes : inline (calendrier en place) | popover (panneau ancré sous le champ) |
// modal (centré) | sheet (bottom sheet) | dialog (plein écran).
// Les mêmes éléments que QDatePicker + heures, minutes et secondes : les secondes
// sont désactivables avec `:with-seconds="false"` (masquées, ramenées à 0).
// En mode panneau, choisir un jour ne ferme pas le panneau (l'heure reste à régler) :
// le bouton « OK » (ou Échap / clic extérieur) le ferme.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { Icon } from "@iconify/vue"
import { icons } from "../lib/icons"
import { cn } from "../lib/utils"
import { labelStyle, useLabelInset } from "../lib/fieldLabel"
import { useOverlayBack } from "../lib/overlayBack"
import { placePopover, type PopoverPlacement } from "../lib/datePicker"
import { useConfigLang } from "../lib/useComponentProps"
import { dateLabels, dateLocale } from "../lib/dateI18n"
import {
  formatDateTime,
  hourValues,
  mergeDateTime,
  minuteValues,
  normalizeTimeParts,
  secondValues,
  startOfDay,
  timePartsOf,
} from "../lib/dateTimePicker"
import QDateCalendar from "./internal/QDateCalendar.vue"
import QTimeRow from "./internal/QTimeRow.vue"

interface Props {
  /** Date et heure sélectionnées (null = aucune) */
  modelValue?: Date | null
  /** Mode d'affichage */
  mode?: "inline" | "popover" | "sheet" | "modal" | "dialog"
  label?: string
  /** Placement du label (modes champ) : `"outside"` (défaut) ou `"inside"` (flottant) */
  labelPlacement?: "outside" | "inside"
  stackLabel?: boolean
  hint?: string
  error?: boolean
  errorMessage?: string
  placeholder?: string
  outlined?: boolean
  filled?: boolean
  borderless?: boolean
  dense?: boolean
  clearable?: boolean
  disable?: boolean
  readonly?: boolean
  /** Formateur d'affichage de la valeur sélectionnée */
  format?: (d: Date) => string
  /** Date minimale sélectionnable (les jours sont comparés, pas l'heure) */
  minDate?: Date | string
  /** Date maximale sélectionnable (les jours sont comparés, pas l'heure) */
  maxDate?: Date | string
  /** Désactive des dates arbitraires */
  disabledDates?: (d: Date) => boolean
  /** Premier jour de la semaine : 0 = dimanche, 1 = lundi (défaut) */
  firstDayOfWeek?: number
  /** Largeur du panneau (popover/sheet/modal) */
  width?: string
  /** Titre du panneau (modes à voile : sheet/modal/dialog) */
  title?: string
  /** Raccourci « aujourd'hui » sous le calendrier (tous les modes) */
  todayBtn?: boolean
  /** En-tête : libellé cliquable ouvrant le choix du mois (tous les modes) */
  monthDropdown?: boolean
  /** Affiche les secondes (défaut : true). `false` masque la colonne et ramène les secondes à 0. */
  withSeconds?: boolean
  /** Pas des heures dans les listes (défaut : 1) */
  hourStep?: number
  /** Pas des minutes et des secondes dans les listes (défaut : 1) */
  minuteStep?: number
  /** Bouton « Maintenant » dans la rangée des heures (défaut : false) */
  nowBtn?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  mode: "inline",
  labelPlacement: "outside",
  stackLabel: false,
  error: false,
  outlined: false,
  filled: false,
  borderless: false,
  dense: false,
  clearable: false,
  disable: false,
  readonly: false,
  firstDayOfWeek: 1,
  width: "",
  title: "",
  todayBtn: false,
  monthDropdown: false,
  withSeconds: true,
  hourStep: 1,
  minuteStep: 1,
  nowBtn: false,
})

const emit = defineEmits<{
  "update:modelValue": [value: Date | null]
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
  clear: []
}>()

// Langue de l'app (`QConfigProvider lang`) : format d'affichage et libellés.
const configLang = useConfigLang()
const locale = computed(() => dateLocale(configLang.value))
const labels = computed(() => dateLabels(configLang.value))

/** Champ déclencheur (tout sauf `inline`) */
const isPanelMode = computed(() => props.mode !== "inline")
/** Panneau ancré au champ : ni voile, ni blocage du scroll, ni retour navigateur */
const isPopover = computed(() => props.mode === "popover")
/** Modes à voile sombre (sheet/modal/dialog) */
const isOverlayMode = computed(
  () => props.mode === "sheet" || props.mode === "modal" || props.mode === "dialog",
)

const open = ref(false)
const rootEl = ref<HTMLElement | null>(null)
const sheetRef = ref<HTMLElement | null>(null)

// « Retour » navigateur → ferme le panneau au voile (sheet/modal/dialog) au lieu de
// naviguer. Le popover, lui, reste un menu : clic extérieur / Échap suffisent.
const panelOpen = computed(() => isOverlayMode.value && open.value)
useOverlayBack(panelOpen, () => closePopup(), "QDateTimePicker")

// — Affichage du champ —
const formatFn = computed(
  () =>
    props.format ??
    ((d: Date) => formatDateTime(d, { locale: locale.value, withSeconds: props.withSeconds })),
)

const displayText = computed(() => (props.modelValue ? formatFn.value(props.modelValue) : ""))

const floatActive = computed(
  () => open.value || props.modelValue !== null || props.stackLabel,
)
/** Le label vit dans le contrôle (placement `inside`) — `stack-label` ne change que l'état */
const controlEl = ref<HTMLElement | null>(null)
const labelInside = computed(() => props.labelPlacement === "inside")
const labelInset = useLabelInset(controlEl, { deps: () => [props.labelPlacement, props.dense] })
// Le label intérieur sert de placeholder : pas de doublon tant qu'il n'est pas remonté.
const placeholderText = computed(() =>
  labelInside.value && props.label && !floatActive.value ? undefined : props.placeholder,
)

const fieldClasses = computed(() =>
  cn(
    "q-datetime-picker q-input",
    props.outlined && "q-field--outlined",
    props.filled && "q-field--filled",
    props.borderless && "q-field--borderless",
    labelInside.value && "q-field--label-inside",
    props.dense && "q-field--dense",
    props.error && "q-field--error",
    props.disable && "q-field--disabled",
    floatActive.value && "q-field--float",
  ),
)

// — Heure courante (h / m / s) : celle du modèle, sinon minuit —
const time = computed(() => normalizeTimeParts(timePartsOf(props.modelValue), props.withSeconds))

const hoursList = computed(() => hourValues(props.hourStep, time.value.h))
const minutesList = computed(() => minuteValues(props.minuteStep, time.value.m))
const secondsList = computed(() => secondValues(props.minuteStep, time.value.s))

/**
 * Jour sélectionné : on garde l'heure courante. En mode panneau on ne ferme pas —
 * l'heure reste à régler, le bouton « OK » (ou Échap / clic extérieur) ferme.
 */
const onSelect = (d: Date) => {
  emit("update:modelValue", mergeDateTime(d, time.value, props.withSeconds))
}

/** Changement d'une partie de l'heure : même jour (ou aujourd'hui s'il n'y en a pas). */
const onTimeChange = (part: "h" | "m" | "s", value: number) => {
  const next = normalizeTimeParts({ ...time.value, [part]: value }, props.withSeconds)
  const base = props.modelValue ?? startOfDay(new Date())
  emit("update:modelValue", mergeDateTime(base, next, props.withSeconds))
}

/** « Maintenant » : date ET heure du moment. */
const onNow = () => {
  const now = new Date()
  emit("update:modelValue", mergeDateTime(now, timePartsOf(now), props.withSeconds))
}

const onClear = () => {
  emit("update:modelValue", null)
  emit("clear")
}

const openPopup = () => {
  if (props.disable || props.readonly) return
  open.value = true
}

const closePopup = () => {
  open.value = false
}

const sheetTitle = computed(() => props.title || props.label || labels.value.selectDateTime)

const sheetStyle = computed<Record<string, string> | undefined>(() =>
  props.width ? { width: props.width, maxWidth: props.width } : undefined,
)

// — Popover : panneau ancré au champ, position calculée en `fixed` (téléporté) —
// Le calcul vit dans un helper pur (`lib/datePicker.ts`) : ici on ne fait que
// mesurer les rectangles et sérialiser le résultat.
const popoverPlacement = ref<PopoverPlacement | null>(null)
// Conserve le dernier emplacement à la fermeture : l'animation de sortie en dépend.
const popoverStyle = computed<Record<string, string>>((): Record<string, string> => {
  const p = popoverPlacement.value
  if (!p) return { visibility: "hidden" }
  return {
    top: p.top === null ? "auto" : `${p.top}px`,
    bottom: p.bottom === null ? "auto" : `${p.bottom}px`,
    left: `${p.left}px`,
    "--q-date-picker-caret": `${p.caret}px`,
  }
})

/** Le panneau borne sa hauteur à l'espace visible ; la liste scrolle au-delà. */
const popoverPanelStyle = computed<Record<string, string | undefined>>(() => ({
  ...sheetStyle.value,
  maxHeight: popoverPlacement.value ? `${popoverPlacement.value.maxHeight}px` : undefined,
}))

const positionPopover = () => {
  const el = rootEl.value
  if (!el || typeof window === "undefined") return

  // Ancre = bas du CHAMP : `.q-field__bottom` réserve ~24px même vide, ce qui
  // éloignerait le panneau. Quand un hint / une erreur est affiché, on prend la
  // racine pour ne pas recouvrir le texte (même règle que le popup de QSelect).
  const control = el.querySelector<HTMLElement>(".q-field__control")
  const hasBottomText = !!el.querySelector(".q-field__hint, .q-field__error")
  const anchor = (!hasBottomText && control ? control : el).getBoundingClientRect()

  popoverPlacement.value = placePopover({
    anchor: { top: anchor.top, bottom: anchor.bottom, left: anchor.left, width: anchor.width },
    viewport: { width: window.innerWidth, height: window.innerHeight },
    // Largeur mesurée après rendu (le champ `width` peut être en %, vw…)
    panelWidth: sheetRef.value?.getBoundingClientRect().width,
  })
}

const onViewportChange = () => {
  if (open.value && isPopover.value) positionPopover()
}

// — Fermetures : clic extérieur (hors panneau téléporté), Échap, scroll lock —
const onDocMousedown = (e: MouseEvent) => {
  const target = e.target as Node
  if (rootEl.value?.contains(target)) return
  if (sheetRef.value?.contains(target)) return
  closePopup()
}

const onDocKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && open.value) closePopup()
}

watch(open, async (v) => {
  // Le voile bloque le scroll de la page ; le popover le laisse vivre.
  if (typeof document !== "undefined" && isOverlayMode.value) {
    document.body.style.overflow = v ? "hidden" : ""
  }
  if (v && isPopover.value) {
    await nextTick()
    positionPopover()
  }
})

onMounted(() => {
  if (typeof document !== "undefined") {
    // Phase de CAPTURE : un `@mousedown.stop` parent (contenu de QDialog…) bloque
    // sinon l'événement avant `document` → panneau jamais fermé au clic extérieur.
    document.addEventListener("mousedown", onDocMousedown, true)
    document.addEventListener("keydown", onDocKeydown)
    // Le champ peut bouger (scroll) ou la fenêtre changer de taille : on repositionne
    window.addEventListener("scroll", onViewportChange, true)
    window.addEventListener("resize", onViewportChange)
  }
})
onBeforeUnmount(() => {
  if (typeof document !== "undefined") {
    document.removeEventListener("mousedown", onDocMousedown, true)
    document.removeEventListener("keydown", onDocKeydown)
    window.removeEventListener("scroll", onViewportChange, true)
    window.removeEventListener("resize", onViewportChange)
    document.body.style.overflow = ""
  }
})
</script>

<template>
  <div ref="rootEl" :class="isPanelMode ? fieldClasses : 'q-datetime-picker q-date-picker'">
    <!-- Mode inline : calendrier en place + heures / minutes / secondes -->
    <div v-if="mode === 'inline'" class="q-datetime-picker__inline">
      <q-date-calendar
        :model-value="modelValue"
        :min-date="minDate"
        :max-date="maxDate"
        :disabled-dates="disabledDates"
        :first-day-of-week="firstDayOfWeek"
        :today-btn="todayBtn"
        :month-dropdown="monthDropdown"
        @select="onSelect"
      />
      <q-time-row
        :parts="time"
        :hours="hoursList"
        :minutes="minutesList"
        :seconds="secondsList"
        :show-seconds="withSeconds"
        :now-btn="nowBtn"
        :labels="labels"
        @change="onTimeChange"
        @now="onNow"
      />
    </div>

    <!-- Modes panneau : champ déclencheur -->
    <template v-else>
      <label v-if="label && !labelInside" class="q-field__label-stack">{{ label }}</label>
      <div ref="controlEl" class="q-field__control" @click="openPopup">
        <label v-if="label && labelInside" class="q-field__label" :style="labelStyle(labelInset)">{{ label }}</label>
        <Icon :icon="icons.calendarClock" class="q-date-picker__field-icon" aria-hidden="true" />
        <span class="q-select__display" :class="{ 'q-select__display--placeholder': !displayText }">
          {{ displayText || placeholderText }}
        </span>
        <button
          v-if="clearable && modelValue && !disable && !readonly"
          class="q-field__clear"
          type="button"
          :aria-label="labels.clear"
          @click.stop="onClear"
        >
          <Icon :icon="icons.x" aria-hidden="true" />
        </button>
        <Icon :icon="icons.chevronDown" class="q-select__arrow" :class="{ 'q-select__arrow--rotated': open }" aria-hidden="true" />
      </div>
      <div class="q-field__bottom">
        <div v-if="error" class="q-field__error">{{ errorMessage }}</div>
        <div v-else-if="hint" class="q-field__hint">{{ hint }}</div>
      </div>

      <Teleport to="body">
        <Transition :name="isPopover ? 'q-date-popover' : 'q-date-modal'">
          <div
            v-if="open"
            class="q-date-picker__overlay"
            :class="[
              `q-date-picker__overlay--${mode}`,
              isPopover && popoverPlacement?.direction === 'up' && 'q-date-picker__overlay--popover-up',
            ]"
            :style="isPopover ? popoverStyle : undefined"
            role="presentation"
            @mousedown.self="closePopup"
          >
            <div
              ref="sheetRef"
              class="q-date-picker__sheet"
              :class="`q-date-picker__sheet--${mode}`"
              :style="isPopover ? popoverPanelStyle : sheetStyle"
              role="dialog"
              :aria-modal="isOverlayMode ? 'true' : undefined"
              :aria-label="sheetTitle"
            >
              <!-- En-tête (titre + fermeture) réservé aux modes à voile : un popover
                   n'a ni titre ni bouton de fermeture, il se ferme au clic extérieur. -->
              <div v-if="isOverlayMode" class="q-date-picker__sheet-header">
                <span class="q-date-picker__sheet-title">{{ sheetTitle }}</span>
                <button
                  type="button"
                  class="q-date-picker__sheet-close"
                  :aria-label="`${labels.close} ${sheetTitle}`"
                  @click="closePopup"
                >
                  <Icon :icon="icons.x" aria-hidden="true" />
                </button>
              </div>
              <div class="q-date-picker__sheet-body">
                <q-date-calendar
                  :model-value="modelValue"
                  :min-date="minDate"
                  :max-date="maxDate"
                  :disabled-dates="disabledDates"
                  :first-day-of-week="firstDayOfWeek"
                  :today-btn="todayBtn"
                  :month-dropdown="monthDropdown"
                  @select="onSelect"
                />
                <q-time-row
                  :parts="time"
                  :hours="hoursList"
                  :minutes="minutesList"
                  :seconds="secondsList"
                  :show-seconds="withSeconds"
                  :now-btn="nowBtn"
                  :labels="labels"
                  @change="onTimeChange"
                  @now="onNow"
                />
                <div class="q-datetime-picker__footer">
                  <button type="button" class="q-datetime-picker__done" @click="closePopup">
                    {{ labels.done }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Transition>
      </Teleport>
    </template>
  </div>
</template>
