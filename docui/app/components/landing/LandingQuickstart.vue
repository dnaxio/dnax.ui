<script setup lang="ts">
// Rapide démarrage : 3 étapes (installer, enregistrer le module, utiliser un composant).
const steps = [
  {
    label: "Install",
    file: "Terminal",
    code: "bun add @dnax/ui\n# or: npm install @dnax/ui",
  },
  {
    label: "Register",
    file: "nuxt.config.ts",
    code: "export default defineNuxtConfig({\n  modules: [\"@dnax/ui\"],\n})",
  },
  {
    label: "Use",
    file: "app.vue",
    code: "<q-btn flat dense no-caps label=\"Hello\" />\n<q-dialog v-model=\"open\" />",
  },
]
</script>

<template>
  <section class="py-16 sm:py-20">
    <UiContainer>
      <div class="mx-auto max-w-2xl text-center">
        <p class="text-sm font-semibold tracking-wide text-primary uppercase">Quick start</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Three lines and you're in
        </h2>
        <p class="mt-3 text-muted-foreground">
          The Nuxt module registers every component, the stylesheet, the <code class="font-mono text-sm">$q</code>
          providers and the icon set.
        </p>
      </div>

      <div class="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div
          v-for="(step, index) in steps"
          :key="step.label"
          class="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-card/40"
        >
          <div class="flex items-center gap-2.5 border-b border-border/60 bg-muted/40 px-4 py-2.5">
            <span
              class="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground"
            >
              {{ index + 1 }}
            </span>
            <span class="text-sm font-semibold text-foreground">{{ step.label }}</span>
            <span class="ml-auto font-mono text-xs text-muted-foreground">{{ step.file }}</span>
          </div>
          <pre class="flex-1 overflow-x-auto p-4 text-[13px] leading-relaxed text-foreground"><code>{{ step.code }}</code></pre>
        </div>
      </div>

      <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
        <NuxtLink
          to="/docs/getting-started/installation"
          class="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Icon name="lucide:download" class="size-4" />
          Installation guide
        </NuxtLink>
        <NuxtLink
          to="/docs/getting-started/setup"
          class="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent"
        >
          <Icon name="lucide:book-open" class="size-4" />
          Theming &amp; setup
        </NuxtLink>
      </div>
    </UiContainer>
  </section>
</template>
