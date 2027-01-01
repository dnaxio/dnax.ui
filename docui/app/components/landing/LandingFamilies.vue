<script setup lang="ts">
// Familles de la documentation : cartes-liens vers les pages de référence.
const families = [
  {
    icon: "lucide:text-cursor-input",
    title: "Form controls",
    items: "q-input, q-select, q-checkbox, q-date-picker",
    href: "/docs/components/input",
  },
  {
    icon: "lucide:mouse-pointer-click",
    title: "Buttons & actions",
    items: "q-btn, q-btn-group, q-btn-dropdown, q-fab",
    href: "/docs/components/btn",
  },
  {
    icon: "lucide:layers",
    title: "Overlays & dialogs",
    items: "q-dialog, q-bottom-sheet, q-action-sheet, q-tooltip",
    href: "/docs/components/dialog",
  },
  {
    icon: "lucide:table-2",
    title: "Data & tables",
    items: "q-table, q-data-grid, q-spreadsheet, q-chart",
    href: "/docs/components/table",
  },
  {
    icon: "lucide:compass",
    title: "Navigation",
    items: "q-tabs, q-sidebar, q-breadcrumbs, q-pagination",
    href: "/docs/components/tabs",
  },
  {
    icon: "lucide:layout-dashboard",
    title: "Layout",
    items: "q-layout, q-header, q-footer, q-page",
    href: "/docs/layouts/app-layout",
  },
  {
    icon: "lucide:chart-line",
    title: "Charts",
    items: "q-chart — 19 marks, from line to sankey",
    href: "/docs/charts",
  },
  {
    icon: "lucide:map",
    title: "Maps",
    items: "q-map — MapTiler, Leaflet, MapLibre, OSM",
    href: "/docs/maps",
  },
  {
    icon: "lucide:badge-check",
    title: "Feedback & status",
    items: "q-badge, q-chip, q-spinner, q-skeleton",
    href: "/docs/components/badge",
  },
]
</script>

<template>
  <section class="py-16 sm:py-20">
    <UiContainer>
      <div class="mx-auto max-w-2xl text-center">
        <p class="text-sm font-semibold tracking-wide text-primary uppercase">Documentation</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Find your way around
        </h2>
        <p class="mt-3 text-muted-foreground">
          Every component ships with a live demo, a full API reference and copy-ready snippets.
        </p>
      </div>

      <div class="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink
          v-for="family in families"
          :key="family.title"
          :to="family.href"
          class="group flex items-start gap-3.5 rounded-xl border border-border/60 bg-card/40 p-4 transition-colors hover:border-primary/50 hover:bg-card/80"
        >
          <span
            class="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/60 text-primary"
          >
            <Icon :name="family.icon" class="size-4.5" />
          </span>
          <span class="min-w-0">
            <span class="flex items-center gap-1.5 font-semibold text-foreground">
              {{ family.title }}
              <Icon
                name="lucide:arrow-right"
                class="size-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-70"
              />
            </span>
            <span class="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
              {{ family.items }}
            </span>
          </span>
        </NuxtLink>
      </div>
    </UiContainer>
  </section>
</template>
