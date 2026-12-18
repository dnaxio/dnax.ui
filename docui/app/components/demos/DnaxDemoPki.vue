<script setup lang="ts">
// Démos live de la page KPI (QPki / QPkiGroup).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "overview" | "inline" | "trends" | "progress" | "group"
}>()

// Séries déterministes (plus ancien → plus récent) : même rendu au serveur et au client.
const subscribers = [152, 154, 153, 157, 161, 160, 164, 169, 168, 172, 176, 175, 179, 182]
const bounces = [48, 46, 47, 45, 44, 45, 43, 42, 43, 41, 40, 41, 39, 38]
const customers = [210, 224, 218, 240, 232, 251, 262, 255, 270, 284, 279, 292, 301, 318]
const revenue = [240, 248, 241, 255, 262, 258, 270, 281, 276, 290, 298, 294, 305, 318]
</script>

<template>
  <!-- Panneau « Overview » : trois métriques empilées, filets entre elles -->
  <div v-if="demo === 'overview'" class="demo-pki demo-pki--panel">
    <div class="demo-pki__frame">
      <div class="demo-pki__frame-head">
        <span class="demo-pki__frame-title">Overview</span>
        <span class="demo-pki__frame-action">Last 30 days</span>
      </div>
      <q-pki-group orientation="vertical">
        <q-pki
          :surface="false"
          color="primary"
          title="Total Revenue"
          value="$317,904"
          :trend="7.8"
          trend-caption="last 30d"
          :data="revenue"
          layout="inline"
        />
        <q-pki
          :surface="false"
          color="positive"
          title="Bounce Rate"
          value="37.6%"
          :trend="-8.4"
          trend-caption="vs last 7d"
          good-direction="down"
          :data="bounces"
          layout="inline"
        />
        <q-pki
          :surface="false"
          color="info"
          title="New Customers"
          value="2,867"
          :trend="4.2"
          trend-caption="this week"
          :data="customers"
          layout="inline"
        />
      </q-pki-group>
    </div>
    <p class="demo-pki__hint">
      A <code>&lt;q-pki-group orientation="vertical"&gt;</code> inside a panel — the rules live between
      the cards, and <code>good-direction="down"</code> keeps the drop in bounce rate green.
    </p>
  </div>

  <!-- Sparkline inline : nombre à gauche, tracé dans une colonne fixe à droite -->
  <div v-else-if="demo === 'inline'" class="demo-pki">
    <q-pki
      title="Total revenue"
      value="$317,904"
      :trend="7.8"
      :data="revenue"
      layout="inline"
      color="primary"
    />
    <q-pki
      title="New customers"
      value="2,867"
      :trend="4.2"
      :data="customers"
      layout="inline"
      color="info"
    />
    <p class="demo-pki__hint">
      <code>layout="inline"</code> — the sparkline sits in a fixed 128px column, so the shapes line up
      down a column of cards.
    </p>
  </div>

  <!-- Tendances : text vs badge, good-direction up / down / none -->
  <div v-else-if="demo === 'trends'" class="demo-pki demo-pki--stack">
    <q-pki
      title="Revenue"
      icon="lucide:dollar-sign"
      icon-tone="good"
      value="317,904"
      :trend="7.8"
      trend-variant="badge"
    >
      <template #actions>
        <q-btn flat dense round icon="lucide:ellipsis-vertical" size="sm" aria-label="Options" />
      </template>
    </q-pki>
    <q-pki title="Churn" value="2.4%" :trend="-8.4" good-direction="down" />
    <q-pki title="Headcount" value="48" :trend="2.2" good-direction="none" />
    <q-pki title="Latency" value="412 ms" :trend="6.1" good-direction="down" trend-caption="vs last week" />
    <q-pki title="Active users" :value="12480" :trend="0.2" :threshold="0.5" trend-caption="vs last week" />
    <p class="demo-pki__hint">
      Colour comes from what the movement <em>means</em>, not from its sign: a drop in churn or
      latency is green. <code>trend-variant="badge"</code> wraps the change in a pill with an arrow;
      a move within <code>threshold</code> (0.2% ≤ 0.5) reads as flat.
    </p>
  </div>

  <!-- Progression vers une cible + note de bas de carte -->
  <div v-else-if="demo === 'progress'" class="demo-pki demo-pki--stack">
    <q-pki
      title="Monthly goal"
      value="$317,904"
      :trend="7.8"
      trend-caption="vs last month"
      :progress="73"
      progress-label="of $435,000"
      show-progress-label
      color="positive"
      footer="Updated 5 minutes ago"
    />
    <q-pki
      title="Seats used"
      value="18 / 25"
      :progress="18"
      :progress-max="25"
      progress-label="Team plan"
      show-progress-label
      color="info"
      footer="Renews on 1 January"
    />
    <p class="demo-pki__hint">
      <code>progress</code> adds a target bar (<code>progress-max</code>, <code>progress-label</code>,
      <code>show-progress-label</code>), <code>footer</code> a quiet line under everything.
    </p>
  </div>

  <!-- Groupe horizontal : plusieurs métriques côte à côte, filets verticaux -->
  <div v-else-if="demo === 'group'" class="demo-pki">
    <q-pki-group surface>
      <q-pki :surface="false" color="primary" title="Revenue" value="$317k" :trend="7.8" :data="revenue" />
      <q-pki :surface="false" color="info" title="Orders" value="2,867" :trend="4.2" :data="customers" />
      <q-pki :surface="false" color="positive" title="Subscribers" value="18,240" :trend="6.4" :data="subscribers" />
    </q-pki-group>
    <p class="demo-pki__hint">
      <code>&lt;q-pki-group surface&gt;</code> — one panel, rules only between the children.
    </p>
  </div>
</template>

<style scoped>
.demo-pki {
  width: 100%;
  max-width: 460px;
}
.demo-pki--stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.demo-pki--panel {
  max-width: 420px;
}
.demo-pki__frame {
  padding: 18px 20px;
  border: 1px solid var(--border, rgb(0 0 0 / 0.12));
  border-radius: 16px;
  background: var(--card, #fff);
  color: var(--card-foreground, var(--foreground, #1d1d1d));
}
.demo-pki__frame-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--border, rgb(0 0 0 / 0.12));
}
.demo-pki__frame-title {
  font-size: 15px;
  font-weight: 600;
}
.demo-pki__frame-action {
  font-size: 13px;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-pki__hint {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-pki__hint code {
  background: rgb(25 118 210 / 0.08);
  color: var(--primary, #1976d2);
  padding: 1px 5px;
  border-radius: 5px;
}
</style>
