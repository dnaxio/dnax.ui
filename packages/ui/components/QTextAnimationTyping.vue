<script setup lang="ts">
// QTextAnimationTyping — une chaîne qui arrive caractère par caractère.
//
// Un tableau est tapé, tenu (`hold`), effacé, puis remplacé par le suivant —
// la forme qu'un titre qui tourne attend. `loop` repart au début après la
// dernière chaîne ; `caret` ajoute un curseur clignotant APRÈS le texte, un
// glyphe dans le flux (il se place là où la frappe en est, sur la bonne ligne).
//
// Le texte est de l'état (et non une animation CSS) : un caractère est une chaîne
// différente, il faut bien réécrire. À une frappe toutes les ~55 ms, c'est trois
// ordres de grandeur plus lent qu'une image — sans conséquence.
//
// Ça ne réserve pas de place : une ligne qui grandit en se tapant pousse ce qui
// est dessous à chaque frappe. Donnez une hauteur au conteneur, ou tapez dans un
// bloc qui en a déjà une.
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { cn } from "../lib/utils"
import { TA_CARET, TA_DEFAULTS, textAnimationPhrases, textAnimationStill } from "../lib/textAnimation"
import { usePrefersReducedMotion } from "../lib/reducedMotion"
import { qTextAnimationKey } from "./QTextAnimation.vue"

interface Props {
  /** Ce qu'il faut taper : une chaîne, ou un tableau (chaque phrase est tapée puis effacée) */
  text?: string | string[]
  /** Millisecondes par frappe */
  duration?: number
  /** Millisecondes avant la première frappe */
  delay?: number
  /** Combien de temps une chaîne finie reste avant d'être effacée, en ms */
  hold?: number
  /** Recommencer après la dernière chaîne (n'a de sens que pour un tableau) */
  loop?: boolean
  /** Dessiner un curseur clignotant après le texte */
  caret?: boolean
  /** Classe(s) du curseur */
  caretClass?: string
  /** Animer (false : le texte final tout de suite) */
  enabled?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  text: undefined,
  duration: undefined,
  delay: undefined,
  hold: undefined,
  loop: undefined,
  caret: false,
  caretClass: undefined,
  enabled: undefined,
})

const emit = defineEmits<{
  /** Appelé une fois la dernière chaîne fini d'être tapée */
  done: []
}>()

const ctx = inject(qTextAnimationKey, null)
const reduced = usePrefersReducedMotion()

const phrases = computed(() => textAnimationPhrases(props.text))
const stepMs = computed(() => props.duration ?? ctx?.value.duration ?? TA_DEFAULTS.typingDuration)
const waitMs = computed(() => props.delay ?? ctx?.value.delay ?? TA_DEFAULTS.delay)
const holdMs = computed(() => props.hold ?? TA_DEFAULTS.hold)
const loop = computed(() => props.loop ?? ctx?.value.loop ?? false)
const still = computed(() => textAnimationStill(props.enabled ?? ctx?.value.enabled, reduced.value))

/** Texte affiché pour l'instant (au rendu serveur : la première phrase, sans animation) */
const shown = ref(phrases.value[0] ?? "")
/** Des caractères sont en train d'arriver (le curseur reste allumé) */
const typing = ref(false)

let timers: ReturnType<typeof setTimeout>[] = []
let cancelled = false

const clearTimers = () => {
  cancelled = true
  for (const id of timers) clearTimeout(id)
  timers = []
}

const later = (fn: () => void, ms: number) => {
  timers.push(setTimeout(fn, ms))
}

const erase = (value: string, index: number) => {
  if (cancelled) return
  let at = value.length
  typing.value = true

  const back = () => {
    if (cancelled) return
    shown.value = value.slice(0, at)
    if (at > 0) {
      at -= 1
      later(back, stepMs.value)
      return
    }
    typing.value = false
    const next = index === phrases.value.length - 1 ? 0 : index + 1
    run(next)
  }
  back()
}

const run = (index: number) => {
  const value = phrases.value[index] ?? ""
  let at = 0
  typing.value = true

  const type = () => {
    if (cancelled) return
    shown.value = value.slice(0, at)
    if (at < value.length) {
      at += 1
      later(type, stepMs.value)
      return
    }
    typing.value = false
    const last = index === phrases.value.length - 1
    if (last && !loop.value) {
      emit("done")
      return
    }
    later(() => erase(value, index), holdMs.value)
  }
  type()
}

const start = () => {
  clearTimers()
  cancelled = false
  if (still.value) {
    shown.value = phrases.value[0] ?? ""
    typing.value = false
    return
  }
  shown.value = ""
  typing.value = false
  later(() => run(0), waitMs.value)
}

// La frappe ne démarre qu'au montage (côté client) : au rendu serveur, les timers
// n'existent pas — l'élément sort avec sa première phrase.
const ready = ref(false)
onMounted(() => {
  ready.value = true
})

// Clé de veille : on ne relance pas la frappe parce que le parent a recréé un
// tableau identique (un littéral dans le template), seulement si le contenu change.
watch(
  () =>
    [phrases.value.join("\u0000"), stepMs.value, waitMs.value, holdMs.value, loop.value, still.value, ready.value].join(
      "\u0001",
    ),
  () => {
    if (ready.value) start()
  },
  { immediate: true },
)

onBeforeUnmount(clearTimers)

const classes = computed(() => cn("q-ta__typing", props.class))
</script>

<template>
  <span :class="classes" v-bind="$attrs">{{ shown }}<span v-if="caret" class="q-ta__caret" :class="[caretClass, { 'q-ta__caret--blink': !typing }]" aria-hidden="true">{{ TA_CARET }}</span></span>
</template>
