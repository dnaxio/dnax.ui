// $q — plugin global style Quasar : dialogues programmatiques.
// $q.dialog.open({ component, componentProps, ... }) pousse un dialogue dans la
// pile (singleton) ; <q-dialog-provider> le rend et le retire à la fermeture.
// Installation (optionnel, pattern Quasar) :
//   app.use(QPlugin)  →  accès $q via this.$q / getCurrentInstance().proxy.$q
// ou import direct :
//   import { $q } from "@dnax/ui"  →  $q.dialog.open(...)
import { inject, markRaw, ref } from "vue"
import type { App, Component, InjectionKey, Ref } from "vue"
import { toast } from "vue-sonner"
import type { ExternalToast } from "vue-sonner"
import QNotifyToast from "../components/QNotifyToast.vue"
import { platform, qBreakpoints } from "./platform"
import { screen } from "./screen"
import { loading } from "./loading"
import type { RadiusProp } from "./useComponentProps"
import {
  notifyKey,
  notifySeverity,
  resolveNotifyMessage,
  setNotifyTheme,
  type NotifyMessageSpec,
  type NotifyProgress,
  type NotifyTheme,
  type NotifyType,
} from "./notify"
export type { NotifyMessageSpec, NotifyProgress, NotifyTheme, NotifyType } from "./notify"
import { localStorage, sessionStorage } from "./storage"
import { network } from "./network"
import { wakeLock } from "./wakeLock"
import type { CameraErrorInfo, CameraFacing, CameraMode, CameraResult } from "./camera"

export interface DialogOptions {
  /** Composant de dialogue (SFC importé) ou nom de composant global */
  component: Component | string
  /** Props passées au composant */
  componentProps?: Record<string, any>
  /** Titre affiché par QDialogHeader (optionnel — sinon le composant rend son propre header) */
  title?: string
  description?: string
  /** true = plein écran ; string = largeur CSS ("90%") */
  fullscreen?: boolean | string
  /** Classe appliquée au contenu du dialogue (q-dialog__content) */
  class?: string
  /** Ne se ferme ni au backdrop ni à Échap */
  persistent?: boolean
}

export interface DialogController {
  onOK: (cb: (data?: any) => void | Promise<void>) => DialogController
  onCancel: (cb: () => void | Promise<void>) => DialogController
  onDismiss: (cb: () => void | Promise<void>) => DialogController
  /** Résolveurs enregistrés (consommés par QDialogProvider) */
  _resolvers: {
    ok?: (data?: any) => void | Promise<void>
    cancel?: () => void | Promise<void>
    dismiss?: () => void | Promise<void>
  }
  _opts: DialogOptions
}

// — Contexte plugin dialog (pattern Quasar) —
// Le composant passé à $q.dialog.open({ component }) DOIT contenir un
// <q-dialog v-model="open" @hide="onDialogHide"> à sa racine ; il pilote
// l'ouverture via le composable useDialogPluginComponent().
export interface DialogPluginContext {
  /** Ref d'ouverture (v-model du <q-dialog> du composant) */
  open: Ref<boolean>
  /** Ferme en validant — le résolveur onOK est appelé */
  onOK: (data?: unknown) => void
  /** Ferme en annulant — le résolveur onCancel est appelé */
  onCancel: () => void
  /** Fermé par backdrop / Échap / × — le résolveur onDismiss est appelé */
  onHide: () => void
}

export const qDialogPluginKey: InjectionKey<DialogPluginContext> = Symbol("q-dialog-plugin")

/**
 * Composable Quasar-style pour les composants passés à $q.dialog.open().
 * Le composant doit rendre un <q-dialog v-model="open" @hide="onDialogHide">
 * comme racine. Expose aussi onDialogOK / onDialogCancel pour fermer en validant
 * ou en annulant, et onDialogHide à brancher sur @hide du q-dialog.
 */
export function useDialogPluginComponent() {
  const ctx = inject(qDialogPluginKey, null)
  return {
    open: ctx?.open ?? ref(false),
    onDialogHide: () => ctx?.onHide(),
    onDialogOK: (data?: unknown) => ctx?.onOK(data),
    onDialogCancel: () => ctx?.onCancel(),
  }
}

// — Pile de dialogues (singleton module-level, client-side) —
const dialogs: Ref<DialogController[]> = ref([])

/**
 * Composant d'un contrôleur : la pile est un `ref` **profond** → sans `markRaw`, Vue
 * enrobe le SFC d'un Proxy réactif (avertissement « Component that was made a reactive
 * object »). Les noms de composants globaux (`string`) passent tels quels.
 */
const rawComponent = (component: Component | string): Component | string =>
  typeof component === "string" ? component : markRaw(component)

function openDialog(opts: DialogOptions): DialogController {
  const ctrl: DialogController = {
    _resolvers: {},
    _opts: { ...opts, component: rawComponent(opts.component) },
    onOK(cb) {
      ctrl._resolvers.ok = cb
      return ctrl
    },
    onCancel(cb) {
      ctrl._resolvers.cancel = cb
      return ctrl
    },
    onDismiss(cb) {
      ctrl._resolvers.dismiss = cb
      return ctrl
    },
  }
  dialogs.value.push(ctrl)
  return ctrl
}

/** Retire un dialogue de la pile (appelé par QDialogProvider à la fermeture) */
function closeDialog(ctrl: DialogController) {
  const idx = dialogs.value.indexOf(ctrl)
  if (idx !== -1) dialogs.value.splice(idx, 1)
}

export interface BottomSheetOptions {
  /** Composant à afficher (SFC importé) ou nom de composant global */
  component: Component | string
  /** Props passées au composant */
  componentProps?: Record<string, any>
  /** Titre affiché par QBottomSheetHeader (optionnel — sinon le composant rend son propre header) */
  title?: string
  description?: string
  /** Largeur max du panneau (défaut : 640px) */
  width?: string
  /** Hauteur du panneau (sinon max-height 90vh) */
  height?: string
  /** Arrondi des coins hauts : true | false | valeur CSS */
  rounded?: boolean | string
  dark?: boolean
  /** Fond translucide (frosted glass) : true = 70%, ou valeur % */
  translucent?: boolean | number
  /** Ne se ferme ni au backdrop ni à Échap */
  persistent?: boolean
  /** Seuil de drag (px) au-delà duquel on ferme */
  dragThreshold?: number
  /** Animation d'ouverture : slide-up (défaut) | fade | zoom */
  transition?: "slide-up" | "fade" | "zoom"
  /** Durée des transitions d'entrée/sortie en ms */
  transitionDuration?: number
}

/**
 * Contexte plugin bottom sheet — fourni par QBottomSheetHost quand le composant
 * passé à $q.bottomSheet.open() est lui-même un <q-bottom-sheet> (pattern
 * Quasar, identique à $q.dialog) : open est déjà true, pas besoin de v-model.
 */
export interface BottomSheetPluginContext {
  /** Ref d'ouverture (v-model du <q-bottom-sheet> du composant, déjà true) */
  open: Ref<boolean>
  onDialogOK: (data?: unknown) => void
  onDialogCancel: () => void
  onDialogHide: () => void
}

export const qBottomSheetPluginKey: InjectionKey<BottomSheetPluginContext> =
  Symbol("q-bottom-sheet-plugin")

export interface BottomSheetController {
  onOK: (cb: (data?: any) => void | Promise<void>) => BottomSheetController
  onCancel: (cb: () => void | Promise<void>) => BottomSheetController
  onDismiss: (cb: () => void | Promise<void>) => BottomSheetController
  _resolvers: {
    ok?: (data?: any) => void | Promise<void>
    cancel?: () => void | Promise<void>
    dismiss?: () => void | Promise<void>
  }
  _opts: BottomSheetOptions
}

/**
 * Composable Quasar-style pour les composants passés à $q.bottomSheet.open() :
 * le composant rend un <q-bottom-sheet v-model="open" @hide="onDialogHide">
 * comme racine. open est déjà true (le panneau s'affiche à l'ouverture), et
 * onDialogOK / onDialogCancel résolvent les callbacks du controller.
 */
export function useBottomSheetPluginComponent() {
  const ctx = inject(qBottomSheetPluginKey, null)
  return {
    open: ctx?.open ?? ref(false),
    onDialogHide: () => ctx?.onDialogHide(),
    onDialogOK: (data?: unknown) => ctx?.onDialogOK(data),
    onDialogCancel: () => ctx?.onDialogCancel(),
  }
}

// — Pile de bottom sheets (singleton module-level, client-side) —
const bottomSheets: Ref<BottomSheetController[]> = ref([])

function openBottomSheet(opts: BottomSheetOptions): BottomSheetController {
  const ctrl: BottomSheetController = {
    _resolvers: {},
    _opts: { ...opts, component: rawComponent(opts.component) },
    onOK(cb) {
      ctrl._resolvers.ok = cb
      return ctrl
    },
    onCancel(cb) {
      ctrl._resolvers.cancel = cb
      return ctrl
    },
    onDismiss(cb) {
      ctrl._resolvers.dismiss = cb
      return ctrl
    },
  }
  bottomSheets.value.push(ctrl)
  return ctrl
}

function closeBottomSheet(ctrl: BottomSheetController) {
  const idx = bottomSheets.value.indexOf(ctrl)
  if (idx !== -1) bottomSheets.value.splice(idx, 1)
}

export interface ImagePreviewOptions {
  /** URLs d'images — string[] ou { src, title? }[] */
  images: (string | { src: string; title?: string })[]
  /** Image initiale */
  index?: number
  /** Transition d'ouverture : fade | up | down | zoom */
  transition?: "fade" | "up" | "down" | "zoom"
  closeBtn?: boolean
  counter?: boolean
  closeOnBackdrop?: boolean
  closeOnSwipeDown?: boolean
  nav?: boolean
  /** Rappel à la fermeture (comme onDismiss des dialogs) */
  onDismiss?: () => void
}

export interface ImagePreviewController {
  /** Va à l'image d'index donné */
  goTo: (index: number) => void
  _opts: ImagePreviewOptions
}

// — Pile de visionneuses (singleton module-level, client-side) —
const imagePreviews: Ref<ImagePreviewController[]> = ref([])

function openImagePreview(opts: ImagePreviewOptions): ImagePreviewController {
  const ctrl: ImagePreviewController = {
    _opts: opts,
    goTo(index) {
      ctrl._opts.index = Math.max(0, index)
    },
  }
  imagePreviews.value.push(ctrl)
  return ctrl
}

/** Retire une visionneuse de la pile (appelé par QImagePreviewProvider à la fermeture) */
function closeImagePreview(ctrl: ImagePreviewController) {
  const idx = imagePreviews.value.indexOf(ctrl)
  if (idx !== -1) imagePreviews.value.splice(idx, 1)
}

// — $q.camera — appareil photo / caméra plein écran (pile, comme imagePreview) —
export interface CameraOptions {
  /** Mode d'ouverture : photo (défaut) ou vidéo */
  mode?: CameraMode
  /** Caméra à ouvrir : frontale (`user`) ou arrière (`environment`, défaut) */
  facingMode?: CameraFacing
  /** Torche allumée à l'ouverture (défaut : false) */
  flash?: boolean
  /** Enregistrer le son en mode vidéo (défaut : true) */
  audio?: boolean
  /** Miroir : `"auto"` = retourné seulement en caméra frontale (défaut), ou booléen */
  mirror?: boolean | "auto"
  /** Grille des tiers affichée */
  grid?: boolean
  /** Retardateur en secondes : 0 | 3 | 10 */
  timer?: 0 | 3 | 10
  /** Qualité JPEG (0–1), défaut 0.92 */
  quality?: number
  /** Durée max d'une vidéo (secondes), 0 = illimitée */
  maxDuration?: number
  /** Niveaux de zoom du bouton zoom (défaut : [1, 2]) */
  zoomLevels?: number[]
  /** Titre surchargé (sinon PICTURE / VIDEO) */
  title?: string
  /** Montrer l'engrenage de réglages (défaut : true) */
  settings?: boolean
  /** Appelé quand l'utilisateur valide une capture (bouton ✓) */
  onCapture?: (result: CameraResult) => void
  /** Appelé quand la caméra est fermée sans capture (×, Échap, retour) */
  onDismiss?: () => void
  /** Appelé si la caméra n'a pas pu démarrer (permission, matériel…) */
  onError?: (error: CameraErrorInfo) => void
}

export interface CameraController {
  /** Ferme la caméra ouverte par ce controller */
  close: () => void
  _opts: CameraOptions
  /** Interne : une capture a été validée (onDismiss n'est alors pas appelé) */
  _captured?: boolean
  /** Interne : vecteur de fermeture demandé par close() (consommé par le provider) */
  _close?: () => void
}

// — Pile de caméras (singleton module-level, client-side) —
const cameras: Ref<CameraController[]> = ref([])

function openCamera(opts: CameraOptions = {}): CameraController {
  const ctrl: CameraController = {
    _opts: opts,
    close() {
      ctrl._close?.()
    },
  }
  cameras.value.push(ctrl)
  return ctrl
}

/** Retire une caméra de la pile (appelé par QCameraProvider à la fermeture) */
function closeCamera(ctrl: CameraController) {
  const idx = cameras.value.indexOf(ctrl)
  if (idx !== -1) cameras.value.splice(idx, 1)
}

export interface NotifyOptions {
  /** Message principal */
  message: string
  /** Sous-texte (caption Quasar) */
  caption?: string
  /** Icône Iconify (ex. : "lucide:info") — sinon celle du type */
  icon?: string
  /** Couleur d'accent : token (primary, negative…) ou hex — sinon celle du type */
  color?: string
  /** Type → couleur, icône et pastille. Alias Quasar acceptés : positive = success,
   *  negative = error. */
  type?: NotifyType
  /** Position (défaut : bottom-right, celle du QNotifyProvider) */
  position?: ExternalToast["position"]
  /** Durée d'affichage en ms (défaut : 4000 ; 0 = reste jusqu'à fermeture) */
  timeout?: number
  /** Bouton(s) d'action — le clic ferme la notification */
  actions?: { label: string; handler: () => void }[]
  /**
   * Barre de progression — **aucune par défaut** :
   * - absent ou `false` → pas de barre ;
   * - nombre 0–100 → barre déterminée à cette largeur (pilotée par `update()`) ;
   * - `true` → barre du **temps restant** (elle se vide avec `timeout`) ;
   * - `"indeterminate"` → barre qui balaie (activité, sans pourcentage).
   */
  progress?: NotifyProgress
  /** Bouton « fermer » en haut à droite (défaut : true) */
  showCloseButton?: boolean
  /** Clé de la notification : refaire un appel avec le même `id` **met à jour** le toast
   *  affiché (et relance son minuteur) au lieu d'en empiler un second. */
  id?: string | number
  /** Empêcher les doublons (même type + message + caption) — défaut : true.
   *  `false` = un toast neuf à chaque appel. */
  dedupe?: boolean
  /** État « chargement » : spinner à la place de l'icône + barre indéterminée */
  loading?: boolean
  /** Ne peut pas être fermé (ni clic, ni glissement) */
  dismissible?: boolean
  /** Thème visuel de ce toast (`system` | `highlight` | `pastel` | `material` | `dark` |
   *  `slate`) — par défaut le thème global du `QNotifyProvider` (`system`). */
  theme?: NotifyTheme
  /** Coins arrondis du toast : `true` = md, ou `none|xs|sm|md|lg` — par défaut le radius
   *  du q-config-provider (`componentProps.QNotifyToast` puis `componentProps.default`),
   *  sinon 14px. */
  radius?: RadiusProp
}

export interface NotifyController {
  /** Identifiant du toast (à repasser en `id` pour le mettre à jour) */
  id: string | number
  /** Ferme la notification immédiatement */
  dismiss: () => void
  /** Met à jour le toast en place (message, progression, type, timeout…) */
  update: (patch: Partial<NotifyOptions>) => void
}

/** Message d'une étape de `$q.notify.promise` : chaîne, objet partiel ou fonction de la
 *  valeur (succès) / de l'erreur (échec). */
export interface NotifyPromiseOptions<T = unknown>
  extends Omit<NotifyOptions, "message" | "type" | "loading" | "progress" | "actions"> {
  /** Message pendant l'attente (toast de chargement, sans fermeture auto) */
  loading: string
  /** Message (ou options) affiché(s) quand la promesse réussit */
  success: NotifyMessageSpec<T>
  /** Message (ou options) affiché(s) quand la promesse échoue */
  error: NotifyMessageSpec<unknown>
}

export interface NotifyPromiseController<T = unknown> extends NotifyController {
  /** La promesse suivie (résout avec la valeur, rejette avec l'erreur) */
  promise: Promise<T>
}

/** Compteur de nonces : chaque `$q.notify` ré-arme le minuteur du toast (même à id égal) */
let notifyNonce = 0
/** Compteur pour les identifiants uniques (dedupe: false, promesses sans id) */
let notifySeq = 0

/**
 * Affiche une notification (rendu `QNotifyToast` via `toast.custom`).
 * `forcedId` sert aux mises à jour en place (promesse, `controller.update`).
 */
function showNotify(opts: NotifyOptions, forcedId?: string | number): NotifyController {
  const {
    message,
    caption,
    icon,
    color,
    type = "default",
    position,
    timeout = 4000,
    actions,
    progress,
    showCloseButton = true,
    dedupe = true,
    loading = false,
    dismissible = true,
    theme,
    radius,
  } = opts

  const id =
    forcedId ??
    (dedupe ? notifyKey(opts) : `q-notify:${Date.now()}:${notifySeq++}`)

  const send = (current: NotifyOptions) => {
    toast.custom(QNotifyToast, {
      id,
      // Le toast gère lui-même sa durée (barre « temps restant » + fermeture) : sonner
      // ne relance pas son minuteur sur une mise à jour en place. Infinity = jamais lui.
      duration: Infinity,
      position: current.position ?? position,
      dismissible,
      componentProps: {
        message: current.message,
        caption: current.caption,
        icon: current.icon,
        color: current.color,
        type: notifySeverity(current.type),
        progress: current.progress,
        theme: current.theme ?? theme,
        radius: current.radius ?? radius,
        loading: current.loading ?? false,
        timeout: current.timeout ?? timeout,
        showCloseButton: current.showCloseButton ?? true,
        actions: current.actions,
        nonce: ++notifyNonce,
        onDismiss: () => toast.dismiss(id),
      },
    })
  }

  let state: NotifyOptions = {
    ...opts,
    message,
    type: notifySeverity(type),
    timeout,
    actions,
    progress,
    showCloseButton,
    loading,
    dismissible,
  }
  send(state)

  return {
    id,
    dismiss: () => toast.dismiss(id),
    update: (patch: Partial<NotifyOptions>) => {
      state = { ...state, ...patch }
      send(state)
    },
  }
}

function notify(opts: NotifyOptions): NotifyController {
  return showNotify(opts)
}

/**
 * Notification de promesse (`type: "promise"`) : affiche `loading` pendant l'attente
 * (spinner + barre indéterminée, sans fermeture auto) puis met à jour **le même toast**
 * en succès ou en erreur — le toast ne disparaît jamais pour être recréé.
 *
 * ```ts
 * $q.notify.promise(save(), {
 *   loading: "Enregistrement…",
 *   success: (r) => `Enregistré (${r.id})`,
 *   error: "Échec de l'enregistrement",
 * })
 * ```
 */
function notifyPromise<T>(
  promise: Promise<T> | (() => Promise<T>),
  opts: NotifyPromiseOptions<T>,
): NotifyPromiseController<T> {
  const {
    loading: loadingMessage,
    success,
    error,
    timeout = 4000,
    icon,
    color,
    position,
    id: givenId,
    dedupe = true,
    showCloseButton,
    caption,
    dismissible,
  } = opts

  const id =
    givenId ?? (dedupe ? notifyKey({ message: loadingMessage, type: "default" }) : `q-notify:promise:${Date.now()}:${notifySeq++}`)

  const controller = showNotify(
    {
      message: loadingMessage,
      caption,
      icon,
      color,
      type: "default",
      loading: true,
      timeout: 0, // pas de fermeture tant que la promesse court
      progress: "indeterminate",
      position,
      showCloseButton,
      dismissible,
    },
    id,
  )

  const settled = Promise.resolve(
    typeof promise === "function" ? (promise as () => Promise<T>)() : promise,
  )

  const tracked = settled.then(
    (value) => {
      const payload = resolveNotifyMessage(success, value, {
        message: loadingMessage,
        type: "success",
      })
      controller.update({
        ...payload,
        type: payload.type ?? "success",
        loading: false,
        progress: undefined,
        timeout,
      })
      return value
    },
    (reason) => {
      const payload = resolveNotifyMessage(error, reason, {
        message: loadingMessage,
        type: "error",
      })
      controller.update({
        ...payload,
        type: payload.type ?? "error",
        loading: false,
        progress: undefined,
        timeout,
      })
      throw reason
    },
  )
  // ne jamais laisser une promesse rejetée non gérée si l'appelant ignore `promise`
  tracked.catch(() => {})

  return { ...controller, promise: tracked }
}

// API publique : $q.dialog / $q.bottomSheet / $q.notify / $q.imagePreview / $q.camera / $q.platform / $q.breakpoints / $q.screen / $q.loading
// / $q.localStorage / $q.sessionStorage (stockage web typé) / $q.network (connexion en ligne)
// / $q.wakeLock (écran allumé, Screen Wake Lock API)
// Conventions Quasar : .open() pour les piles (dialog, bottomSheet, imagePreview, camera),
// .show() pour notify et loading ; méthodes directes pour le stockage.
const notifyPlugin = notify as typeof notify & {
  show: typeof notify
  promise: typeof notifyPromise
  /** Change le thème global des toasts (`system` par défaut) */
  setTheme: typeof setNotifyTheme
}
notifyPlugin.show = notify
notifyPlugin.promise = notifyPromise
notifyPlugin.setTheme = setNotifyTheme

export const $q = {
  dialog: {
    open: openDialog,
  },
  bottomSheet: {
    open: openBottomSheet,
  },
  imagePreview: {
    open: openImagePreview,
  },
  camera: {
    open: openCamera,
  },
  notify: notifyPlugin,
  platform,
  breakpoints: qBreakpoints,
  screen,
  loading,
  localStorage,
  sessionStorage,
  network,
  wakeLock,
}

/** Accès programmatique aux plugins ($q.dialog, $q.notify, $q.loading…) */
export function usePlugin() {
  return $q
}

/** @deprecated Utilisez usePlugin() — conservé pour rétrocompatibilité */
export const useQ = usePlugin

/** Plugin Vue : app.use(QPlugin) → this.$q / proxy.$q (pattern Quasar) */
export const QPlugin = {
  install(app: App) {
    app.config.globalProperties.$q = $q
  },
}

// — Internes consommés par QDialogProvider / QBottomSheetProvider / QImagePreviewProvider / QCameraProvider —
export { dialogs as dialogStack, closeDialog }
export { bottomSheets as bottomSheetStack, closeBottomSheet }
export { imagePreviews as imagePreviewStack, closeImagePreview }
export { cameras as cameraStack, closeCamera }
