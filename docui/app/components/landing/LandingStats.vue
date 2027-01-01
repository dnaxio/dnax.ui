<script setup lang="ts">
// Bande de chiffres clés de la landing (juste sous le hero).
// Valeurs tenues à la main : mettre à jour ici après un ajout de composant/plugin
// (nombre de composants exportés par packages/ui/index.ts, pages de doc, etc.).
const stats = [
  { value: "172", label: "components", hint: "one import entry point" },
  { value: "10", label: "$q plugins", hint: "dialog, notify, camera…" },
  { value: "20", label: "chart marks", hint: "line, bar, pie, maps…" },
  { value: "7", label: "directives", hint: "v-close, v-touch-*, v-ripple…" },
]
</script>

<template>
  <section class="border-y border-border/60 bg-card/30">
    <UiContainer class="py-10">
      <div class="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
        <div v-for="stat in stats" :key="stat.label" class="flex flex-col">
          <span class="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {{ stat.value }}
          </span>
          <span class="mt-1 text-sm font-medium text-foreground">{{ stat.label }}</span>
          <span class="text-xs text-muted-foreground">{{ stat.hint }}</span>
        </div>
      </div>
    </UiContainer>
  </section>
</template>
