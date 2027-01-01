<script setup lang="ts">
// QSwitch — interrupteur binaire (allumé / éteint) : <q-switch v-model="on" label="Notifications" color="positive" />
// API calquée sur QCheckbox / QRadio (true-value, false-value, color, keep-color, dense,
// left-label, disable, readonly). Rôle ARIA `switch` ; le <button> natif gère Espace / Entrée.
import { computed, useSlots } from "vue"
import { Icon } from "@iconify/vue"
import { cn } from "../lib/utils"
import { colorValue, foregroundFor } from "../lib/colors"
import { switchMetrics, type SwitchSize } from "../lib/switch"

interface Props {
  /** Valeur (v-model) — comparée à `trueValue` (défaut true) */
  modelValue?: unknown
  /** Valeur émise quand l'interrupteur est allumé (défaut true) */
  trueValue?: unknown
  /** Valeur émise quand l'interrupteur est éteint (défaut false) */
  falseValue?: unknown
  /** Couleur de la piste allumée (token ou hex) */
  color?: string
  /** Garde la couleur à l'état éteint (piste teintée de `color`) */
  keepColor?: boolean
  /** Icône Iconify affichée dans le pouce quand l'interrupteur est allumé (ex. "lucide:check") */
  checkedIcon?: string
  /** Icône Iconify affichée dans le pouce quand l'interrupteur est éteint (ex. "lucide:x") */
  uncheckedIcon?: string
  /** Taille de la piste : sm | md (défaut) | lg */
  size?: SwitchSize
  /** Compact (84 % de la taille) — prioritaire sur `size` */
  dense?: boolean
  /** Thème sombre explicite */
  dark?: boolean
  disable?: boolean
  readonly?: boolean
  label?: string
  /** Label à gauche du contrôle */
  leftLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  color: "primary",
  keepColor: false,
  dense: false,
  dark: false,
  disable: false,
  readonly: false,
  leftLabel: false,
})

// Defaults manuels (withDefaults ne gère pas les defaults sur props typées unknown)
const trueValue = computed(() => props.trueValue ?? true)
const falseValue = computed(() => props.falseValue ?? false)

const emit = defineEmits<{
  "update:modelValue": [value: unknown]
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
  keyup: [event: KeyboardEvent]
  keydown: [event: KeyboardEvent]
}>()

const isOn = computed(() => props.modelValue === trueValue.value)
const isDisabled = computed(() => props.disable || props.readonly)

const toggle = () => {
  if (isDisabled.value) return
  emit("update:modelValue", isOn.value ? falseValue.value : trueValue.value)
}

// Dimensions (piste, pouce, course) : calculées par `lib/switch.ts` et posées en variables ;
// le CSS garde les valeurs de `md` en fallback.
const rootStyle = computed<Record<string, string>>(() => {
  const m = switchMetrics(props.size, props.dense)
  return {
    "--q-switch-w": `${m.width}px`,
    "--q-switch-h": `${m.height}px`,
    "--q-switch-pad": `${m.pad}px`,
    "--q-switch-thumb": `${m.thumb}px`,
    "--q-switch-travel": `${m.travel}px`,
    "--q-switch-color": colorValue(props.color),
    // Texte / pouce posé SUR la piste allumée : le foreground du token (noir sur un
    // primary clair en thème sombre, blanc sur un primary foncé en clair), ou le
    // contraste calculé pour un hex — sinon un pouce blanc disparaît sur une piste claire.
    "--q-switch-fg": foregroundFor(props.color),
  }
})

const rootClasses = computed(() =>
  cn(
    "q-switch",
    isOn.value && "q-switch--on",
    props.keepColor && "q-switch--keep-color",
    props.dense && "q-switch--dense",
    props.dark && "q-switch--dark",
    props.disable && "q-switch--disabled",
  ),
)

const slots = useSlots()
const hasLabel = computed(() => props.label !== undefined || !!slots.default)
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="isOn ? 'true' : 'false'"
    :disabled="props.disable"
    :aria-disabled="props.readonly ? 'true' : undefined"
    :class="rootClasses"
    :style="rootStyle"
    @click="toggle"
    @focus="(e) => emit('focus', e)"
    @blur="(e) => emit('blur', e)"
    @keyup="(e) => emit('keyup', e)"
    @keydown="(e) => emit('keydown', e)"
  >
    <span v-if="leftLabel && hasLabel" class="q-switch__label">
      <slot>{{ label }}</slot>
    </span>
    <span class="q-switch__track" aria-hidden="true">
      <span class="q-switch__thumb">
        <Icon v-if="isOn && checkedIcon" :icon="checkedIcon" class="q-switch__icon" />
        <Icon v-else-if="!isOn && uncheckedIcon" :icon="uncheckedIcon" class="q-switch__icon" />
      </span>
    </span>
    <span v-if="!leftLabel && hasLabel" class="q-switch__label">
      <slot>{{ label }}</slot>
    </span>
  </button>
</template>
