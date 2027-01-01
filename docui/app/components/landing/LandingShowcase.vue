<script setup lang="ts">
// Vitrine « live » de la landing : de vrais composants <q-*> rendus dans des cartes,
// pour montrer le design system tel qu'il est (pas une capture).
import { ref } from "vue"
import { usePlugin } from "@dnax/ui/runtime"

const $q = usePlugin()
const email = ref("")
const rating = ref(4)

const fireToast = () => {
  $q.notify.show({
    type: "positive",
    message: "It works!",
    caption: "Every <q-*> component is live on this page",
    timeout: 2500,
  })
}
</script>

<template>
  <section class="py-16 sm:py-20">
    <UiContainer>
      <div class="mx-auto max-w-2xl text-center">
        <p class="text-sm font-semibold tracking-wide text-primary uppercase">Live, not screenshots</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          One consistent look, from button to spreadsheet
        </h2>
        <p class="mt-3 text-muted-foreground">
          Every widget below is a real <code class="font-mono text-sm">&lt;q-*&gt;</code> component — the same
          ones documented here, themed by <code class="font-mono text-sm">&lt;q-config-provider&gt;</code>.
        </p>
      </div>

      <div class="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <!-- Buttons -->
        <div class="flex flex-col rounded-xl border border-border/60 bg-card/40 p-5">
          <div class="flex flex-wrap items-center gap-2">
            <q-btn unelevated color="primary" label="Get started" @click="fireToast" />
            <q-btn outline label="Docs" />
            <q-btn flat icon="lucide:download" label="Install" />
            <q-btn flat round icon="lucide:ellipsis" aria-label="More actions" />
          </div>
          <div class="mt-6 flex flex-wrap gap-2">
            <q-btn unelevated color="positive" dense label="Dense" />
            <q-btn unelevated color="negative" dense label="Delete" />
            <q-btn unelevated disable dense label="Disabled" />
            <q-btn outline loading dense label="Loading" />
          </div>
          <p class="mt-auto pt-6 text-sm text-muted-foreground">
            <span class="font-medium text-foreground">QBtn</span> — Quasar-style modifiers
            (<code class="font-mono text-xs">flat dense no-caps</code>), 8 sizes, any color.
          </p>
        </div>

        <!-- Badges & chips -->
        <div class="flex flex-col rounded-xl border border-border/60 bg-card/40 p-5">
          <div class="flex flex-wrap items-center gap-2">
            <q-badge label="New" color="primary" />
            <q-badge label="Beta" color="warning" />
            <q-badge label="Stable" color="positive" />
            <q-badge label="Deprecated" color="negative" />
            <q-badge label="Outline" color="info" outline />
          </div>
          <div class="mt-5 flex flex-wrap items-center gap-2">
            <q-chip label="TypeScript" icon="lucide:code" dense />
            <q-chip label="Vue 3" color="positive" dense />
            <q-chip label="Reka UI" color="primary" outline dense />
            <q-chip label="removable" removable dense />
          </div>
          <p class="mt-auto pt-6 text-sm text-muted-foreground">
            <span class="font-medium text-foreground">QBadge &amp; QChip</span> — statuses, counts and filters
            that inherit the theme colors.
          </p>
        </div>

        <!-- Progress -->
        <div class="flex flex-col rounded-xl border border-border/60 bg-card/40 p-5">
          <div class="flex items-center gap-5">
            <q-circular-progress :value="0.72" size="64px" :thickness="7" color="primary" show-value />
            <div class="flex-1 space-y-4">
              <div>
                <div class="flex justify-between pb-1.5 text-xs text-muted-foreground">
                  <span>Upload</span><span>64%</span>
                </div>
                <q-linear-progress :value="0.64" color="primary" rounded />
              </div>
              <div>
                <div class="flex justify-between pb-1.5 text-xs text-muted-foreground">
                  <span>Sync</span><span>running</span>
                </div>
                <q-linear-progress indeterminate color="positive" rounded />
              </div>
            </div>
          </div>
          <p class="mt-auto pt-6 text-sm text-muted-foreground">
            <span class="font-medium text-foreground">QLinearProgress &amp; QCircularProgress</span> —
            determinate, indeterminate and query modes.
          </p>
        </div>

        <!-- Form fields -->
        <div class="flex flex-col rounded-xl border border-border/60 bg-card/40 p-5">
          <div class="flex flex-col gap-3">
            <q-input v-model="email" outlined dense label="Email" placeholder="you@example.com" />
            <q-select
              :model-value="null"
              outlined
              dense
              label="Framework"
              :options="[
                { label: 'Vue 3', value: 'vue' },
                { label: 'Nuxt', value: 'nuxt' },
                { label: 'Vite', value: 'vite' },
              ]"
              placeholder="Pick one"
            />
          </div>
          <p class="mt-auto pt-6 text-sm text-muted-foreground">
            <span class="font-medium text-foreground">QInput &amp; QSelect</span> — outlined, filled,
            borderless, floating label, validation and hints.
          </p>
        </div>

        <!-- Rating & avatars -->
        <div class="flex flex-col rounded-xl border border-border/60 bg-card/40 p-5">
          <div class="flex items-center gap-2">
            <q-rating v-model="rating" size="24px" />
            <span class="text-sm text-muted-foreground">{{ rating }} / 5</span>
          </div>
          <div class="mt-5 flex items-center gap-2">
            <q-avatar alt="Ada Lovelace" color="primary" size="sm" />
            <q-avatar alt="Grace Hopper" color="positive" size="sm" />
            <q-avatar alt="Alan Turing" color="info" size="sm" />
            <q-avatar alt="Katherine Johnson" color="warning" size="sm" />
            <q-avatar alt="Edsger Dijkstra" color="negative" size="sm" />
          </div>
          <p class="mt-auto pt-6 text-sm text-muted-foreground">
            <span class="font-medium text-foreground">QRating &amp; QAvatar</span> — initials fallback,
            sizes, colors; every icon is an Iconify name.
          </p>
        </div>

        <!-- Call to action card -->
        <div class="relative flex flex-col overflow-hidden rounded-xl border border-primary/40 bg-primary/10 p-5">
          <UiBgPatternGrid
            size="lg"
            class="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 opacity-40"
          />
          <p class="relative text-sm font-semibold tracking-wide text-primary uppercase">Try it</p>
          <p class="relative mt-2 text-lg font-semibold text-foreground">
            Fire a real toast from this page
          </p>
          <p class="relative mt-1 text-sm text-muted-foreground">
            <code class="font-mono text-xs">$q.notify.show({ … })</code> — progress, promises, themes,
            zero setup.
          </p>
          <div class="relative mt-auto pt-6">
            <q-btn unelevated color="primary" icon="lucide:bell" label="Show a notification" @click="fireToast" />
          </div>
        </div>
      </div>
    </UiContainer>
  </section>
</template>
