<script setup lang="ts">
// QIndexAnchor — ancre d'index dans <q-index-bar> :
// <q-index-anchor index="A" /> (contenu par défaut : l'index ; slot pour surcharger).
// S'enregistre auprès de la QIndexBar parente (index + élément) pour le suivi au
// scroll et pour `scrollTo` ; se colle en haut du conteneur quand la barre est `sticky`.
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { qIndexBarKey } from "./QIndexBar.vue"
import { indexKey } from "../lib/indexBar"

interface Props {
  /** Index de l'ancre (une des valeurs de `index-list` de la barre) */
  index: string | number
}

const props = defineProps<Props>()

const ctx = inject(qIndexBarKey, null)
const el = ref<HTMLElement | null>(null)

const register = () => {
  if (ctx && el.value) ctx.register({ index: props.index, el: el.value })
}

onMounted(register)
onBeforeUnmount(() => {
  if (ctx && el.value) ctx.unregister(el.value)
})

// L'index change : on se ré-enregistre sous la nouvelle valeur
watch(
  () => props.index,
  () => {
    if (!ctx || !el.value) return
    ctx.unregister(el.value)
    register()
  },
)

const sticky = computed(() => !!ctx?.sticky())
const active = computed(() => !!ctx && ctx.activeKey() === indexKey(props.index))
</script>

<template>
  <div
    ref="el"
    class="q-index-anchor"
    :class="{ 'q-index-anchor--sticky': sticky, 'q-index-anchor--active': sticky && active }"
  >
    <slot>{{ index }}</slot>
  </div>
</template>
