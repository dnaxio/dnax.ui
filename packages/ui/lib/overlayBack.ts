// overlayBack — ferme l'overlay ouvert quand l'utilisateur appuie sur « retour »
// (bouton back du navigateur, geste iOS, bouton back Android via Capacitor).
//
// Le principe (celui de Quasar) : chaque composant overlay (dialog, bottom sheet, action
// sheet, image preview, sidebar, select/date/country en mode sheet/modal/dialog…) s'enregistre
// dans une pile LIFO tant qu'il est ouvert, via le composable useOverlayBack().
//
// **Marqueur d'historique** : tant qu'un overlay est ouvert, une entrée d'historique est
// empilée (`pushState`, même URL). C'est ce qui rend le bouton back **matériel** d'Android
// utile : le WebView peut revenir en arrière → `popstate` → on ferme le dernier overlay au
// lieu de quitter l'application. Sans ce marqueur, un overlay ouvert sur la première page
// n'aurait aucun `popstate` à consommer (Capacitor ferme l'app).
//
// Un handler global écoute `popstate` en phase de capture (avant le listener de vue-router) :
// si un overlay est ouvert, il le ferme et annule la navigation ; sinon il ne fait rien.
//
// Installation automatique côté Nuxt (module, option `overlayBack`) ou manuelle :
//   import { installOverlayBackHandler } from "@dnax/ui"
//   installOverlayBackHandler() // ou avec un router : installOverlayBackHandler(router)
//
// Capacitor avec un listener `backButton` maison :
//   import { requestOverlayBack } from "@dnax/ui"
//   App.addListener("backButton", () => { if (!requestOverlayBack()) App.exitApp() })
import { onBeforeUnmount, watch } from "vue"
import type { Ref } from "vue"
import type { Router } from "vue-router"
import { createOverlayStack } from "./overlayStack"

export interface OverlayHandle {
  /** Ferme l'overlay (set v-model=false, close(), dismiss()…) */
  close: () => void
  /** Nom de l'overlay pour le debug (ex. "QDialog") */
  label?: string
}

// — État du module (client-side) —
/** Le handler `popstate` est-il installé ? (sans lui, on ne touche pas à l'historique) */
let installed = false
/** Un marqueur `pushState` est posé et pas encore consommé */
let markerPending = false
/** Identifiant **de notre** entrée d'historique (0 = aucune) — sert à ne pas `back()` sur une autre */
let markerId = 0
let markerSeq = 0
/** Le prochain `popstate` vient de **notre** `history.back()` → à ignorer */
let ignorePop = false

/** Pile LIFO des overlays ouverts — le marqueur d'historique suit son nombre */
const stack = createOverlayStack<OverlayHandle>(() => syncMarker())

const canUseHistory = (): boolean =>
  typeof window !== "undefined" && typeof window.history?.pushState === "function"

/** L'entrée d'historique courante est-elle **notre** marqueur ? */
const isCurrentMarker = (): boolean =>
  markerId !== 0 &&
  canUseHistory() &&
  (window.history.state as { __dnaxOverlay?: number } | null)?.__dnaxOverlay === markerId

/** Empile le marqueur (même URL) : garantit un `popstate` sur back matériel */
function pushMarker(): void {
  if (!canUseHistory() || markerPending) return
  markerId = ++markerSeq
  window.history.pushState({ ...(window.history.state ?? {}), __dnaxOverlay: markerId }, "")
  markerPending = true
}

/**
 * Retire le marqueur (fermeture « par l'UI », pas par le back) en ignorant son `popstate`.
 *
 * Sécurité : `history.back()` n'est appelé que si l'entrée **courante** est bien la nôtre.
 * Si l'app a navigué entre-temps (le routeur a empilé d'autres entrées), un `back()`
 * reviendrait sur la page précédente — un vrai retour, exactement ce qu'on veut éviter.
 * Dans ce cas on laisse le marqueur (il sera simplement consommé par le prochain back).
 */
function dropMarker(): void {
  if (!canUseHistory() || !markerPending) return
  markerPending = false
  const ours = isCurrentMarker()
  markerId = 0
  if (!ours) return
  ignorePop = true
  window.history.back()
}

/** Invariant : un marqueur tant qu'au moins un overlay est ouvert, aucun sinon */
function syncMarker(): void {
  if (!installed || !canUseHistory()) return
  if (stack.size > 0) pushMarker()
  else dropMarker()
}

/** Enregistre un overlay ouvert — retourne un désenregistreur idempotent */
export function registerOverlay(handle: OverlayHandle): () => void {
  return stack.push(handle)
}

export function unregisterOverlay(handle: OverlayHandle): void {
  stack.remove(handle)
}

/** Un overlay est-il ouvert ? */
export function hasOpenOverlays(): boolean {
  return stack.size > 0
}

/** Nombre d'overlays ouverts (pile) */
export function overlayCount(): number {
  return stack.size
}

/** Ferme le dernier overlay ouvert (le plus haut de la pile) */
export function closeTopmostOverlay(): boolean {
  return stack.closeTop()
}

/**
 * « Retour » applicatif : ferme le dernier overlay s'il y en a un et retourne `true`
 * (sinon `false`, à l'app de décider — typiquement `App.exitApp()`).
 *
 * À utiliser comme listener Capacitor `backButton` quand l'app en a un ; sinon le
 * comportement par défaut de Capacitor (retour WebView → `popstate`) suffit.
 */
export function requestOverlayBack(): boolean {
  if (!stack.size) return false
  if (installed && markerPending && isCurrentMarker()) {
    // Passer par l'historique garde l'invariant marqueur ↔ pile (fermeture via popstate)
    window.history.back()
  } else {
    stack.closeTop()
  }
  return true
}

/**
 * Composable pour les composants overlay : s'enregistre dans la pile quand
 * `open` devient vrai, se désenregistre quand il se ferme ou à l'unmount.
 *
 *   useOverlayBack(open, () => { open.value = false }, "QDialog")
 */
export function useOverlayBack(
  open: Ref<boolean>,
  close: () => void,
  label?: string,
) {
  let unregister: (() => void) | null = null

  const sync = (v: boolean) => {
    if (v) {
      unregister?.()
      unregister = registerOverlay({ close, label })
    }
    else {
      unregister?.()
      unregister = null
    }
  }

  watch(open, sync, { immediate: true })
  onBeforeUnmount(() => unregister?.())
}

// — Handler global « retour » (popstate) —
/**
 * Installe le handler qui ferme l'overlay ouvert sur « retour ».
 * - Sans router : le back est neutralisé (l'URL est restaurée), l'overlay se ferme.
 * - Avec router : en plus, une garde `beforeEach` bloque la navigation quand le
 *   popstate a été consommé par un overlay.
 *
 * Idempotent (un seul handler par session). Retourne une fonction de désinstallation.
 */
export function installOverlayBackHandler(router?: Router): () => void {
  if (typeof window === "undefined" || installed) return () => {}

  installed = true
  let consumedPop = false

  const onPopState = () => {
    // `popstate` provoqué par notre propre nettoyage de marqueur → on l'ignore
    if (ignorePop) {
      ignorePop = false
      markerId = 0
      if (stack.size > 0) pushMarker() // un overlay s'est ouvert entre-temps
      return
    }
    if (!stack.size) {
      markerPending = false
      markerId = 0
      return
    }
    consumedPop = true
    // Le back a consommé le marqueur : on le marque comme tel **avant** de fermer, sinon le
    // désenregistrement de l'overlay (watcher) croirait qu'il faut le retirer à nouveau.
    markerPending = false
    markerId = 0
    stack.closeTop()
    // D'autres overlays restent ouverts → marqueur pour le prochain back
    if (stack.size > 0) pushMarker()
  }
  // Phase de capture : s'exécute avant le listener bubble du router.
  window.addEventListener("popstate", onPopState, true)

  let removeGuard = () => {}
  if (router) {
    removeGuard = router.beforeEach(() => {
      if (consumedPop) {
        consumedPop = false
        return false // navigation annulée (l'URL a déjà été restaurée)
      }
      return true
    })
  }

  // Un overlay peut déjà être ouvert (handler installé après coup)
  syncMarker()

  return () => {
    window.removeEventListener("popstate", onPopState, true)
    removeGuard()
    installed = false
    const ours = markerPending && isCurrentMarker()
    markerPending = false
    markerId = 0
    if (ours) {
      ignorePop = true
      window.history.back()
    }
  }
}
