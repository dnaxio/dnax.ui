// v-text-animation — directive : anime le texte d'un élément sans monter de
// composant à la main — elle monte la partie QTextAnimation qui correspond
// (typage par défaut, ou l'argument : rotating, counting, sliding, scrolling).
//
// Usage :
//   <p v-text-animation>Bonjour le monde</p>                  → tape le texte de l'élément
//   <p v-text-animation="'Bonjour'">…</p>                     → tape cette chaîne
//   <p v-text-animation="['un', 'deux']">…</p>                → tape, efface, enchaîne
//   <p v-text-animation:rotating="['un', 'deux']">…</p>       → fait tourner les phrases
//   <p v-text-animation:counting="2048">…</p>                 → compte jusqu'à 2048
//   <p v-text-animation:sliding="1234.5">…</p>                → odomètre
//   <p v-text-animation:scrolling="{ value: 120, step: 10 }">…</p>
//   <p v-text-animation="{ kind: 'counting', value: 48, duration: 900, delay: 200 }">
//   <p v-text-animation="false">…</p>                         → éteinte (texte inchangé)
//
// Côté serveur la directive ne fait rien : l'élément est rendu avec son texte
// d'origine (lisible sans JS, et c'est ce texte que le typage reprend). Au montage
// client, le texte est remplacé par la partie animée — sans décalage d'hydratation,
// puisque ça se passe APRÈS l'hydratation.
import { h, render, type Component, type Directive, type VNode } from "vue"
import QTextAnimationCounting from "../components/QTextAnimationCounting.vue"
import QTextAnimationRotating from "../components/QTextAnimationRotating.vue"
import QTextAnimationScrolling from "../components/QTextAnimationScrolling.vue"
import QTextAnimationSliding from "../components/QTextAnimationSliding.vue"
import QTextAnimationTyping from "../components/QTextAnimationTyping.vue"
import { resolveTextAnimationDirective, type TextAnimationDirectiveValue, type TextAnimationKind } from "./textAnimation"

const COMPONENTS: Record<TextAnimationKind, Component> = {
  typing: QTextAnimationTyping,
  rotating: QTextAnimationRotating,
  counting: QTextAnimationCounting,
  sliding: QTextAnimationSliding,
  scrolling: QTextAnimationScrolling,
}

interface ElState {
  /** Texte d'origine de l'élément (repris par le typage sans valeur, restauré si on éteint) */
  original: string
  /** Une partie est-elle montée dans l'élément ? */
  active: boolean
}

const states = new WeakMap<HTMLElement, ElState>()

function stateOf(el: HTMLElement): ElState {
  let state = states.get(el)
  if (!state) {
    state = { original: (el.textContent ?? "").trim(), active: false }
    states.set(el, state)
  }
  return state
}

function paint(el: HTMLElement, arg: string | undefined, value: unknown): void {
  const state = stateOf(el)
  const resolved = resolveTextAnimationDirective(arg, value, state.original)

  if (!resolved) {
    // directive éteinte : on retire la partie montée et on rend le texte d'origine
    if (state.active) {
      render(null, el)
      state.active = false
    }
    if (el.textContent !== state.original) el.textContent = state.original
    return
  }

  // Première pose : vider le texte rendu par le serveur avant de monter la partie.
  if (!state.active) {
    el.textContent = ""
    state.active = true
  }

  const vnode: VNode = h(COMPONENTS[resolved.kind], resolved.props)
  render(vnode, el)
}

export const vTextAnimation: Directive<HTMLElement, TextAnimationDirectiveValue> = {
  mounted(el, binding) {
    paint(el, binding.arg, binding.value)
  },
  updated(el, binding) {
    if (binding.value === binding.oldValue && binding.arg === binding.oldArg) return
    paint(el, binding.arg, binding.value)
  },
  beforeUnmount(el) {
    if (states.get(el)?.active) render(null, el)
    states.delete(el)
  },
}
