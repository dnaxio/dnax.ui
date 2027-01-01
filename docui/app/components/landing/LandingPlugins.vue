<script setup lang="ts">
// Les plugins impératifs exposés sur $q (une carte par plugin, lien vers sa page).
const plugins = [
  {
    name: "$q.dialog",
    icon: "lucide:message-square",
    text: "Open a component as a dialog and await OK / Cancel.",
    href: "/docs/plugins/dialog",
  },
  {
    name: "$q.bottomSheet",
    icon: "lucide:panel-bottom",
    text: "Sheet-based dialogs with drag-to-dismiss and breakpoints.",
    href: "/docs/plugins/bottom-sheet",
  },
  {
    name: "$q.notify",
    icon: "lucide:bell",
    text: "Toasts with progress, promises, dedupe and six themes.",
    href: "/docs/plugins/notify",
  },
  {
    name: "$q.loading",
    icon: "lucide:loader-circle",
    text: "Counted fullscreen loading overlay.",
    href: "/docs/plugins/loading",
  },
  {
    name: "$q.camera",
    icon: "lucide:camera",
    text: "Fullscreen camera capture — photo or video.",
    href: "/docs/plugins/camera",
  },
  {
    name: "$q.imagePreview",
    icon: "lucide:image",
    text: "Pinch-zoom image viewer with a preview strip.",
    href: "/docs/plugins/image-preview",
  },
  {
    name: "$q.network",
    icon: "lucide:wifi",
    text: "Reactive online / offline state.",
    href: "/docs/plugins/network",
  },
  {
    name: "$q.localStorage",
    icon: "lucide:database",
    text: "Typed web storage with JSON values.",
    href: "/docs/plugins/web-storage",
  },
  {
    name: "$q.wakeLock",
    icon: "lucide:sun",
    text: "Keep the screen awake while a task runs.",
    href: "/docs/plugins/wake-lock",
  },
  {
    name: "$q.platform",
    icon: "lucide:monitor-smartphone",
    text: "Detect platform, touch and mobile.",
    href: "/docs/plugins/platform",
  },
]
</script>

<template>
  <section class="py-16 sm:py-20">
    <UiContainer>
      <div class="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div class="max-w-2xl">
          <p class="text-sm font-semibold tracking-wide text-primary uppercase">$q plugins</p>
          <h2 class="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Imperative APIs, one object
          </h2>
          <p class="mt-3 text-muted-foreground">
            <code class="font-mono text-sm">usePlugin()</code> hands you
            <code class="font-mono text-sm">$q</code> from anywhere — no provider to wire, the host
            components are mounted by <code class="font-mono text-sm">&lt;q-config-provider&gt;</code>.
          </p>
        </div>
        <NuxtLink
          to="/docs/plugins/dialog"
          class="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          All plugins
          <Icon name="lucide:arrow-right" class="size-4" />
        </NuxtLink>
      </div>

      <div class="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink
          v-for="plugin in plugins"
          :key="plugin.name"
          :to="plugin.href"
          class="group flex items-start gap-3 rounded-lg border border-border/60 bg-card/40 p-3.5 transition-colors hover:border-primary/50 hover:bg-card/80"
        >
          <span
            class="flex size-8 shrink-0 items-center justify-center rounded-md border border-border/60 bg-muted/60 text-primary"
          >
            <Icon :name="plugin.icon" class="size-4" />
          </span>
          <span class="min-w-0">
            <span class="block font-mono text-sm font-semibold text-foreground">{{ plugin.name }}</span>
            <span class="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
              {{ plugin.text }}
            </span>
          </span>
        </NuxtLink>
      </div>
    </UiContainer>
  </section>
</template>
