<script setup lang="ts">
// CTA finale + pied de page de la landing.
// La version recopie `packages/ui/package.json` (même règle que le badge du hero).
const version = "v0.1.3"
const year = new Date().getFullYear()

const columns = [
  {
    title: "Docs",
    links: [
      { label: "Installation", href: "/docs/getting-started/installation" },
      { label: "Setup & theming", href: "/docs/getting-started/setup" },
      { label: "Components", href: "/docs/components/btn" },
      { label: "Layouts", href: "/docs/layouts/app-layout" },
    ],
  },
  {
    title: "Reference",
    links: [
      { label: "Charts", href: "/docs/charts" },
      { label: "Maps", href: "/docs/maps" },
      { label: "Plugins", href: "/docs/plugins/dialog" },
      { label: "Directives", href: "/docs/directives/close" },
    ],
  },
  {
    title: "More",
    links: [
      { label: "Styles — grid", href: "/docs/styles/grid" },
      { label: "Notify", href: "/docs/plugins/notify" },
      { label: "Data grid", href: "/docs/components/data-grid" },
      { label: "Spreadsheet", href: "/docs/components/spreadsheet" },
    ],
  },
]
</script>

<template>
  <section class="border-t border-border/60 bg-card/30">
    <UiContainer class="py-14">
      <div class="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
        <div class="max-w-xl">
          <h2 class="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            Start building with Dnax UI
          </h2>
          <p class="mt-2 text-muted-foreground">
            161 components, 19 chart marks and a complete set of <code class="font-mono text-sm">$q</code>
            plugins — all themed from one place.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <NuxtLink
            to="/docs/getting-started/installation"
            class="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Icon name="lucide:rocket" class="size-4" />
            Get started
          </NuxtLink>
          <NuxtLink
            to="/docs/components/btn"
            class="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
          >
            <Icon name="lucide:component" class="size-4" />
            Browse components
          </NuxtLink>
        </div>
      </div>

      <div class="mt-14 grid grid-cols-1 gap-10 border-t border-border/60 pt-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <NuxtLink to="/" class="text-sm font-semibold text-foreground">Dnax UI</NuxtLink>
          <p class="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
            A Vue 3 design system with a Quasar-style API, built with shadcn-vue techniques.
          </p>
          <p class="mt-4 font-mono text-xs text-muted-foreground">{{ version }}</p>
        </div>
        <div v-for="column in columns" :key="column.title">
          <p class="text-xs font-semibold tracking-wide text-foreground uppercase">{{ column.title }}</p>
          <ul class="mt-3 space-y-2">
            <li v-for="link in column.links" :key="link.href">
              <NuxtLink
                :to="link.href"
                class="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {{ link.label }}
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>

      <p class="mt-10 text-xs text-muted-foreground">© {{ year }} Dnax UI — all rights reserved.</p>
    </UiContainer>
  </section>
</template>
