// reducedMotion — `prefers-reduced-motion: reduce` suivi en réactif (composable).
// Utilisé par la famille QTextAnimation : sous reduced-motion, chaque partie
// dessine tout de suite son état fini et rien ne boucle.
import { onBeforeUnmount, onMounted, ref, type Ref } from "vue"

export function usePrefersReducedMotion(): Ref<boolean> {
  const reduced = ref(false)
  let mql: MediaQueryList | null = null

  const update = () => {
    reduced.value = mql?.matches ?? false
  }

  onMounted(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    mql = window.matchMedia("(prefers-reduced-motion: reduce)")
    update()
    mql.addEventListener?.("change", update)
  })

  onBeforeUnmount(() => {
    mql?.removeEventListener?.("change", update)
  })

  return reduced
}
