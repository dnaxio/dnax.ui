<script setup lang="ts">
// CTA finale + pied de page de la landing, réduits au minimum : la version recopie
// `packages/ui/package.json` (même règle que le badge du hero), et le plan du site vit
// dans la documentation (sidebar) plutôt qu'en trois colonnes de liens ici.
const version = "v0.1.4"
const year = new Date().getFullYear()

const links = [
  { label: "Installation", href: "/docs/getting-started/installation" },
  { label: "Components", href: "/docs/components/btn" },
  { label: "Charts", href: "/docs/charts" },
  { label: "Maps", href: "/docs/maps" },
  { label: "Plugins", href: "/docs/plugins/dialog" },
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
            163 components, 20 chart marks and a complete set of <code class="font-mono text-sm">$q</code>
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

      <div
        class="mt-12 flex flex-col gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="font-semibold text-foreground">Dnax UI</span>
          <span class="font-mono">{{ version }}</span>
          <span class="hidden sm:inline">·</span>
          <span>© {{ year }} — all rights reserved.</span>
        </p>
        <nav class="flex flex-wrap items-center gap-x-4 gap-y-1">
          <NuxtLink
            v-for="link in links"
            :key="link.href"
            :to="link.href"
            class="transition-colors hover:text-foreground"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
      </div>
    </UiContainer>
  </section>
</template>
