<script setup lang="ts">
// Grille des points forts du design system (4 colonnes sur desktop).
const features = [
  {
    icon: "lucide:component",
    title: "Quasar-style API",
    text: "Familiar Q* components with the same props and modifiers — <q-btn flat dense no-caps>, v-model everywhere, boolean props as modifiers.",
  },
  {
    icon: "lucide:palette",
    title: "CSS-token theming",
    text: "One set of CSS variables drives every component. Theme the whole app from <q-config-provider>: colors, radius, component defaults.",
  },
  {
    icon: "lucide:moon-star",
    title: "Light, dark & system",
    text: "Dark mode is built into the tokens — overlays, sheets and dialogs included. Switch it with one prop, or follow the OS.",
  },
  {
    icon: "lucide:accessibility",
    title: "Accessible by default",
    text: "Built on Reka UI primitives: keyboard navigation, focus management, ARIA roles — not an afterthought.",
  },
  {
    icon: "lucide:sparkles",
    title: "Any Iconify icon",
    text: "Pass icon names like lucide:star or mdi:home. Used lucide icons are bundled at build time, so they work offline and in SSR.",
  },
  {
    icon: "lucide:blocks",
    title: "Nuxt module included",
    text: "modules: ['@dnax/ui'] gives you auto-imported components, the stylesheet, the $q providers and the icon set — nothing else to wire.",
  },
]
</script>

<template>
  <section class="py-16 sm:py-20">
    <UiContainer>
      <div class="mx-auto max-w-2xl text-center">
        <p class="text-sm font-semibold tracking-wide text-primary uppercase">Why Dnax UI</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          The API you know, built the modern way
        </h2>
        <p class="mt-3 text-muted-foreground">
          A Vue 3 design system that speaks Quasar but is assembled with shadcn-vue techniques —
          small composables, CSS tokens and unstyled primitives underneath.
        </p>
      </div>

      <div class="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="feature in features"
          :key="feature.title"
          class="group rounded-xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/40 hover:bg-card/70"
        >
          <div
            class="flex size-10 items-center justify-center rounded-lg border border-border/60 bg-muted/60 text-primary"
          >
            <Icon :name="feature.icon" class="size-5" />
          </div>
          <h3 class="mt-4 font-semibold text-foreground">{{ feature.title }}</h3>
          <p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">{{ feature.text }}</p>
        </div>
      </div>
    </UiContainer>
  </section>
</template>
