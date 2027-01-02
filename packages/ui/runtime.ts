// runtime.ts — **surface runtime** consommée par les plugins (module Nuxt + plugins de
// l'app hôte). Elle contient, et rien de plus :
//   - l'API directive / overlay (`installOverlayBackHandler`, `v-close`, `v-ripple`,
//     `v-touch-*`, `v-intersection`) ;
//   - l'API impérative `$q` (composables `usePlugin` / `useDialogPluginComponent`…) ;
//   - les **providers** de `$q` (dialog, bottom sheet, notify, loading, image preview),
//     montés au boot par l'app hôte.
//
// ⚠️ Ne JAMAIS réexporter `index.ts` ici. Le barrel importe **tous** les composants et,
// avec eux, leurs dépendances lourdes (echarts, @maptiler/sdk, swiper, shiki, uqr…) : une
// sous-entrée qui pointe sur `index.ts` les évalue au boot, même si l'app n'utilise aucun
// de ces composants. C'est tout l'intérêt de ce fichier — voir `.memory/warnings.md`.
//
// Pour *résoudre un composant par son nom* (tableaux d'API, docs), importer le barrel
// `@dnax/ui` — pas cette entrée.
export {
  installOverlayBackHandler,
  registerOverlay,
  unregisterOverlay,
  hasOpenOverlays,
  overlayCount,
  closeTopmostOverlay,
  requestOverlayBack,
  useOverlayBack,
} from "./lib/overlayBack"
export type { OverlayHandle } from "./lib/overlayBack"
export { markOverlayClose, closeParentOverlay, vClose } from "./lib/closeOverlay"
export { vRipple } from "./lib/ripple"
export { vTouchPan } from "./lib/touchPan"
export { vTouchHold } from "./lib/touchHold"
export { vTouchSwipe } from "./lib/touchSwipe"
export { vTouchRepeat } from "./lib/touchRepeat"
export { vIntersection } from "./lib/intersection"
export { vTextAnimation } from "./lib/textAnimationDirective"
export { useScrollSections } from "./lib/scrollSections"
export type {
  ScrollSectionsPosition,
  ScrollSectionsTarget,
  UseScrollSectionsOptions,
  UseScrollSectionsResult,
} from "./lib/scrollSections"

// — API impérative `$q` (composables) —
export {
  $q,
  usePlugin,
  useQ,
  QPlugin,
  useDialogPluginComponent,
  useBottomSheetPluginComponent,
} from "./lib/q"
// `$q.network` (état de connexion réactif) — accessible aussi par import direct,
// sans évaluer le barrel ni les composants.
export { network, createNetwork } from "./lib/network"
export type { QNetwork, NetworkOptions } from "./lib/network"
// `$q.wakeLock` (écran allumé) — Screen Wake Lock API.
export { wakeLock, createWakeLock } from "./lib/wakeLock"
export type { QWakeLock, WakeLockOptions } from "./lib/wakeLock"
// Icônes du design system embarquées dans le bundle (`lib/iconSet.ts`, généré) :
// appelé par le module Nuxt, à appeler soi-même sans module. Évite l'appel runtime
// à l'API Iconify et rend les icônes dès le SSR.
export { registerIcons, iconsRegistered } from "./lib/registerIcons"
export { registerIconSet } from "./lib/registerIcons"

// — Providers de `$q` (montés au boot par l'app hôte) —
export { default as QDialogProvider } from "./components/QDialogProvider.vue"
export { default as QBottomSheetProvider } from "./components/QBottomSheetProvider.vue"
export { default as QNotifyProvider } from "./components/QNotifyProvider.vue"
export { default as QLoadingProvider } from "./components/QLoadingProvider.vue"
export { default as QImagePreviewProvider } from "./components/QImagePreviewProvider.vue"
export { default as QCameraProvider } from "./components/QCameraProvider.vue"
