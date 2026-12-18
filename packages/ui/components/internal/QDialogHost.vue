<script setup lang="ts">
// QDialogHost — host interne du $q.dialog : rend le composant passé tel quel et
// lui fournit le contexte plugin (pattern Quasar). Le composant passé DOIT
// contenir un <q-dialog v-model="open" @hide="onDialogHide"> comme racine, piloté
// via useDialogPluginComponent(). À la fermeture (backdrop/Échap/× → @hide), ou
// via onDialogOK / onDialogCancel, les résolveurs sont appelés et l'entrée retirée.
import { computed, provide, ref } from "vue"
import { qDialogPluginKey } from "../../lib/q"
import type { DialogController } from "../../lib/q"

const props = defineProps<{
  ctrl: DialogController
  onOk: (data?: unknown) => void
  onCancel: () => void
  onHide: () => void
}>()

const open = ref(true)

provide(qDialogPluginKey, {
  open,
  onOK: (data?: unknown) => props.onOk(data),
  onCancel: () => props.onCancel(),
  onHide: () => props.onHide(),
})

// Le composant émet aussi les events legacy (ok/cancel/dismiss/close)
const emit = defineEmits<{
  ok: [data?: unknown]
  cancel: []
  dismiss: []
  close: []
}>()

/**
 * Events réellement déclarés par le composant rendu (`emits: [...]` de son SFC).
 * On ne pose un listener `@ok`… que s'il existe : un listener non déclaré part dans
 * les attrs de repli et, comme `QDialog` (racine du composant) rend un fragment, Vue
 * avertit « Extraneous non-emits event listeners (ok, cancel, dismiss, close) ».
 */
const declaredEmits = computed<string[]>(() => {
  const comp = props.ctrl._opts.component as unknown
  if (!comp || typeof comp !== "object") return []
  const emits = (comp as { emits?: unknown }).emits
  if (Array.isArray(emits)) return emits.map(String)
  if (emits && typeof emits === "object") return Object.keys(emits)
  return []
})

/** Props + listeners legacy du composant rendu (listeners posés seulement s'ils sont déclarés) */
const innerProps = computed<Record<string, unknown>>(() => {
  const declared = declaredEmits.value
  const bindings: Record<string, unknown> = { ...(props.ctrl._opts.componentProps ?? {}) }
  if (declared.includes("ok")) bindings.onOk = (data?: unknown) => emit("ok", data)
  if (declared.includes("cancel")) bindings.onCancel = () => emit("cancel")
  if (declared.includes("dismiss")) bindings.onDismiss = () => emit("dismiss")
  if (declared.includes("close")) bindings.onClose = () => emit("close")
  return bindings
})
</script>

<template>
  <component :is="props.ctrl._opts.component" v-bind="innerProps" />
</template>
