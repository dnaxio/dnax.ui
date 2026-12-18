<script setup lang="ts">
// Démos live de la page Section Rail (QSectionRail).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "scroller" | "levels"
}>()

const active = ref("")
const activeLevels = ref("")

const sections = [
  { id: "demo-rail-intro", label: "Introduction" },
  { id: "demo-rail-tokens", label: "Design tokens" },
  { id: "demo-rail-dark", label: "Dark mode" },
  { id: "demo-rail-motion", label: "Motion" },
  { id: "demo-rail-a11y", label: "Accessibility" },
]

// Sections imbriquées : `level` raccourcit la barre et indente la ligne
const nested = [
  { id: "demo-rail-install", label: "Installation" },
  { id: "demo-rail-expo", label: "Expo", level: 1 },
  { id: "demo-rail-bare", label: "Bare Vue", level: 1 },
  { id: "demo-rail-config", label: "Configuration" },
  { id: "demo-rail-theme", label: "Theme", level: 1 },
  { id: "demo-rail-tokens2", label: "Tokens", level: 2 },
  { id: "demo-rail-release", label: "Release notes" },
]
</script>

<template>
  <div v-if="demo === 'scroller'" class="demo-rail">
    <div class="demo-rail__scroller">
      <q-section-rail v-model="active" :sections="sections" :edges="{ top: 8, bottom: 8 }" />

      <section id="demo-rail-intro" class="demo-rail__section">
        <h4>Introduction</h4>
        <p>
          The rail sits on the edge of the scroll area — one bar per section. Scroll: the bar for the
          section being read grows and brightens, its neighbours keep part of that, the rest stay short.
        </p>
        <p>{{ active ? `Active section: ${active}` : "" }}</p>
      </section>
      <section id="demo-rail-tokens" class="demo-rail__section">
        <h4>Design tokens</h4>
        <p>
          Scroll and the bar for this section widens and brightens. Click or hover the rail to open
          the labelled list and jump anywhere.
        </p>
      </section>
      <section id="demo-rail-dark" class="demo-rail__section">
        <h4>Dark mode</h4>
        <p>
          Scroll and the bar for this section widens and brightens. The rail follows the theme
          tokens — <code>--card</code>, <code>--foreground</code>, <code>--border</code>.
        </p>
      </section>
      <section id="demo-rail-motion" class="demo-rail__section">
        <h4>Motion</h4>
        <p>
          Bars animate width and opacity; the list slides out of the rail. Everything respects
          <code>prefers-reduced-motion</code>.
        </p>
      </section>
      <section id="demo-rail-a11y" class="demo-rail__section">
        <h4>Accessibility</h4>
        <p>
          The trigger is a button (<code>aria-expanded</code>, <code>aria-controls</code>), items are
          buttons with <code>aria-current</code>, Escape closes the list and gives focus back.
        </p>
      </section>
    </div>
    <p class="demo-rail__hint">Scroll inside the box ↑ — active: <code>{{ active || "—" }}</code></p>
  </div>

  <div v-else-if="demo === 'levels'" class="demo-rail">
    <q-scroll-area class="demo-rail__scrollarea">
      <q-section-rail
        v-model="activeLevels"
        :sections="nested"
        placement="left"
        align="bottom"
        :edges="{ top: 8, bottom: 8 }"
      />

      <section id="demo-rail-install" class="demo-rail__section">
        <h4>Installation</h4>
        <p>A deeper level shortens the bar and indents the row — nesting reads at a glance.</p>
      </section>
      <section id="demo-rail-expo" class="demo-rail__section">
        <h4>Expo</h4>
        <p>Level 1 — the bar is shorter, the row is indented.</p>
      </section>
      <section id="demo-rail-bare" class="demo-rail__section">
        <h4>Bare Vue</h4>
        <p>Level 1 — same depth as Expo.</p>
      </section>
      <section id="demo-rail-config" class="demo-rail__section">
        <h4>Configuration</h4>
        <p><code>placement="left"</code>, <code>align="bottom"</code>: the rail sits in the bottom-left corner and the list opens upward.</p>
      </section>
      <section id="demo-rail-theme" class="demo-rail__section">
        <h4>Theme</h4>
        <p>Level 1 under Configuration.</p>
      </section>
      <section id="demo-rail-tokens2" class="demo-rail__section">
        <h4>Tokens</h4>
        <p>Level 2 — the shortest bar.</p>
      </section>
      <section id="demo-rail-release" class="demo-rail__section">
        <h4>Release notes</h4>
        <p>Last section — scrolling to the bottom highlights it even if its top never reaches the reading line.</p>
      </section>
    </q-scroll-area>
    <p class="demo-rail__hint">Inside a <code>&lt;q-scroll-area&gt;</code>, nested levels, left side, bottom corner — active: <code>{{ activeLevels || "—" }}</code></p>
  </div>
</template>

<style scoped>
.demo-rail {
  width: 100%;
  max-width: 560px;
}
.demo-rail__scroller {
  position: relative;
  height: 320px;
  overflow-y: auto;
  border: 1px solid var(--border, rgb(0 0 0 / 0.12));
  border-radius: 14px;
  background: var(--card, #fff);
}
.demo-rail__scrollarea {
  position: relative;
  height: 360px;
  border: 1px solid var(--border, rgb(0 0 0 / 0.12));
  border-radius: 14px;
  background: var(--card, #fff);
}
.demo-rail__section {
  padding: 18px 56px 18px 20px;
  border-bottom: 1px solid var(--border, rgb(0 0 0 / 0.08));
}
.demo-rail__scrollarea .demo-rail__section {
  padding-left: 56px;
  padding-right: 20px;
}
.demo-rail__section:last-child {
  border-bottom: 0;
}
.demo-rail__section h4 {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 700;
  color: var(--foreground, #1d1d1d);
}
.demo-rail__section p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-rail__hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-rail__hint code {
  background: rgb(25 118 210 / 0.08);
  color: var(--primary, #1976d2);
  padding: 1px 5px;
  border-radius: 5px;
}
</style>
