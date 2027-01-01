<script setup lang="ts">
// Les plugins impératifs exposés sur $q : une seule rangée de pastilles-liens (icône +
// nom), sans description — le détail vit sur la page de chaque plugin.
const plugins = [
  { name: "$q.dialog", icon: "lucide:message-square", href: "/docs/plugins/dialog" },
  { name: "$q.bottomSheet", icon: "lucide:panel-bottom", href: "/docs/plugins/bottom-sheet" },
  { name: "$q.notify", icon: "lucide:bell", href: "/docs/plugins/notify" },
  { name: "$q.loading", icon: "lucide:loader-circle", href: "/docs/plugins/loading" },
  { name: "$q.camera", icon: "lucide:camera", href: "/docs/plugins/camera" },
  { name: "$q.imagePreview", icon: "lucide:image", href: "/docs/plugins/image-preview" },
  { name: "$q.network", icon: "lucide:wifi", href: "/docs/plugins/network" },
  { name: "$q.localStorage", icon: "lucide:database", href: "/docs/plugins/web-storage" },
  { name: "$q.wakeLock", icon: "lucide:sun", href: "/docs/plugins/wake-lock" },
  { name: "$q.platform", icon: "lucide:monitor-smartphone", href: "/docs/plugins/platform" },
]
</script>

<template>
  <section class="py-12 sm:py-16">
    <UiContainer>
      <div class="mx-auto max-w-2xl text-center">
        <p class="text-sm font-semibold tracking-wide text-primary uppercase">$q plugins</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Imperative APIs, one object
        </h2>
        <p class="mt-3 text-muted-foreground">
          <code class="font-mono text-sm">usePlugin()</code> hands you
          <code class="font-mono text-sm">$q</code> from anywhere — dialogs, sheets, toasts and more.
        </p>
      </div>

      <div class="mt-8 flex flex-wrap items-center justify-center gap-2">
        <NuxtLink
          v-for="plugin in plugins"
          :key="plugin.name"
          :to="plugin.href"
          class="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/40 py-1.5 pr-3.5 pl-2.5 font-mono text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-card/80"
        >
          <Icon :name="plugin.icon" class="size-4 text-primary" />
          {{ plugin.name }}
        </NuxtLink>
      </div>

      <div class="mt-6 text-center">
        <NuxtLink
          to="/docs/plugins/dialog"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          All plugins
          <Icon name="lucide:arrow-right" class="size-4" />
        </NuxtLink>
      </div>
    </UiContainer>
  </section>
</template>
