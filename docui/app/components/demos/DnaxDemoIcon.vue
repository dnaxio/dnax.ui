<script setup lang="ts">
// Démos live de la page Icon (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "spacing" | "sets"
}>()

const setIcons = [
  { name: "lucide:heart", label: "lucide:heart" },
  { name: "mdi:heart", label: "mdi:heart" },
  { name: "ph:heart", label: "ph:heart" },
  { name: "solar:heart-bold", label: "solar:heart-bold" },
  { name: "bi:heart", label: "bi:heart" },
  { name: "gcp:cloud-generic", label: "gcp:cloud-generic" },
]
</script>

<template>
  <div v-if="demo === 'spacing'" class="demo-row">
    <span class="demo-inline"><q-icon name="lucide:mail" left /> Inbox</span>
    <span class="demo-inline">Drafts <q-icon name="lucide:chevron-right" right /></span>
    <q-icon name="lucide:refresh-cw" size="lg" class="demo-spin" />
  </div>

  <ul v-else-if="demo === 'sets'" class="demo-icon-sets">
    <li v-for="item in setIcons" :key="item.name" class="demo-icon-set">
      <q-icon :name="item.name" size="lg" />
      <code>{{ item.label }}</code>
    </li>
  </ul>
</template>

<style scoped>
.demo-inline {
  display: inline-flex;
  align-items: center;
}
.demo-spin {
  transform: rotate(45deg);
}
.demo-icon-sets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.demo-icon-set {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--border, rgb(0 0 0 / 0.1));
  border-radius: 8px;
}
.demo-icon-set code {
  font-size: 12px;
  overflow-wrap: anywhere;
}
</style>
