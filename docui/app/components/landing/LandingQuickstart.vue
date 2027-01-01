<script setup lang="ts">
// Rapide démarrage : 3 étapes (installer, enregistrer le module, utiliser un composant).
// Chaque extrait est coloré par **Shiki** (comme les blocs de code de la doc), au
// **rendu serveur** : le HTML coloré part dans la charge utile, le navigateur n'exécute
// jamais Shiki pour cette section.
const steps = [
  {
    label: "Install",
    file: "Terminal",
    lang: "bash",
    code: "bun add @dnax/ui\n# or: npm install @dnax/ui",
  },
  {
    label: "Register",
    file: "nuxt.config.ts",
    lang: "ts",
    code: "export default defineNuxtConfig({\n  modules: [\"@dnax/ui\"],\n})",
  },
  {
    label: "Use",
    file: "app.vue",
    lang: "vue",
    code: "<q-btn flat dense no-caps label=\"Hello\" />\n<q-dialog v-model=\"open\" />",
  },
]

// `defaultColor: false` → Shiki émet des variables `--shiki-light` / `--shiki-dark` sur
// chaque jeton ; la règle `.landing-code .shiki span` (assets/css/main.css) choisit
// selon `.dark` — mêmes thèmes que les blocs de code de la doc.
const { data: blocks } = await useAsyncData("landing-quickstart-code", async () => {
  const { codeToHtml } = await import("shiki")
  return Promise.all(
    steps.map((step) =>
      codeToHtml(step.code, {
        lang: step.lang,
        themes: { light: "github-light", dark: "github-dark" },
        defaultColor: false,
      }),
    ),
  )
})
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
          <!-- `v-html` ne reçoit QUE du HTML échappé par Shiki ; sans lui (chargement en
               cours), le code s'affiche en texte pur — jamais injecté comme HTML. -->
          <div v-if="blocks?.[index]" class="landing-code min-w-0 flex-1 overflow-x-auto" v-html="blocks[index]" />
          <pre v-else class="flex-1 overflow-x-auto p-4 text-[13px] leading-relaxed text-foreground"><code>{{ step.code }}</code></pre>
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
