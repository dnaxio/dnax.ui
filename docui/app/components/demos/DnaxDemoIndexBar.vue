<script setup lang="ts">
// Démos live de la page Index Bar (QIndexBar + QIndexAnchor).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "contacts" | "custom"
}>()

// — Contacts : groupes A–Z (l'index liste ne contient que les lettres présentes) —
const groups = [
  { letter: "A", names: ["Amadou Bamba", "Awa Diallo", "Aïcha Koné", "Alice Morel"] },
  { letter: "B", names: ["Boubacar Traoré", "Bintou Cissé", "Bruno Lefèvre", "Béatrice N'Guessan"] },
  { letter: "C", names: ["Cheikh Fall", "Chantal Roy", "Clara Dubois"] },
  { letter: "D", names: ["Daouda Sow", "Diane Petit", "Denis Fournier"] },
  { letter: "F", names: ["Fatou Ndiaye", "Franck Dubois", "Florence Girard"] },
  { letter: "G", names: ["Gérard Blanc", "Grâce Kaboré"] },
  { letter: "K", names: ["Kadi Dembélé", "Kevin Martin"] },
  { letter: "M", names: ["Moussa Diarra", "Marie Laurent", "Marc Dupont"] },
  { letter: "N", names: ["Nadia Haddad", "Nicolas Bernard"] },
  { letter: "S", names: ["Seydou Keïta", "Sophie Renard", "Samir Benali"] },
  { letter: "T", names: ["Tidiane Camara", "Thomas Leroy"] },
  { letter: "Z", names: ["Zoé Lambert", "Zakaria Ouédraogo"] },
]
const contactIndex = groups.map((g) => g.letter)

const activeContact = ref("")
const selectedContact = ref("")

const onContactChange = (index: string | number) => {
  activeContact.value = String(index)
}
const onContactSelect = (index: string | number) => {
  selectedContact.value = String(index)
}

// — Liste personnalisée : index numériques, tête collante (offset), couleur d'accent —
const steps = [
  { index: 1, title: "Préparer", lines: ["Poser les objectifs", "Réunir les données"] },
  { index: 2, title: "Configurer", lines: ["Installer le module", "Renseigner le thème"] },
  { index: 3, title: "Construire", lines: ["Écrire les écrans", "Brancher les données"] },
  { index: 4, title: "Tester", lines: ["Tests unitaires", "Recette visuelle"] },
  { index: 5, title: "Livrer", lines: ["Changelog", "Déploiement"] },
  { index: 6, title: "Suivre", lines: ["Métriques", "Retours"] },
  { index: 7, title: "Itérer", lines: ["Prioriser", "Peaufiner"] },
]
const stepIndex = steps.map((s) => s.index)

const barRef = ref<any>(null)
const activeStep = ref<string | number>("")

const jump = (index: number) => barRef.value?.scrollTo(index)
</script>

<template>
  <div v-if="demo === 'contacts'" class="demo-index">
    <div class="demo-index__stage">
      <q-index-bar
        :index-list="contactIndex"
        @change="onContactChange"
        @select="onContactSelect"
      >
        <template v-for="group in groups" :key="group.letter">
          <q-index-anchor :index="group.letter" />
          <div v-for="name in group.names" :key="name" class="demo-index__row">{{ name }}</div>
        </template>
      </q-index-bar>
    </div>
    <p class="demo-index__hint">
      Scroll the list — active index: <code>{{ activeContact || "—" }}</code> · selected:
      <code>{{ selectedContact || "—" }}</code>
    </p>
  </div>

  <div v-else-if="demo === 'custom'" class="demo-index">
    <div class="demo-index__actions">
      <q-btn dense outline label="Jump to 1" @click="jump(1)" />
      <q-btn dense outline label="Jump to 4" @click="jump(4)" />
      <q-btn dense outline label="Jump to 7" @click="jump(7)" />
    </div>
    <div class="demo-index__stage demo-index__stage--steps">
      <q-index-bar
        ref="barRef"
        :index-list="stepIndex"
        :sticky-offset-top="44"
        highlight-color="primary"
        @change="activeStep = String($event)"
      >
        <div class="demo-index__header">Steps — sticky header (44px)</div>
        <template v-for="step in steps" :key="step.index">
          <q-index-anchor :index="step.index">Step {{ step.index }} — {{ step.title }}</q-index-anchor>
          <div v-for="line in step.lines" :key="line" class="demo-index__row demo-index__row--step">{{ line }}</div>
        </template>
      </q-index-bar>
    </div>
    <p class="demo-index__hint">
      Numeric index list, <code>sticky-offset-top="44"</code> — active index:
      <code>{{ activeStep || "—" }}</code>
    </p>
  </div>
</template>

<style scoped>
.demo-index {
  width: 100%;
  max-width: 360px;
}
.demo-index__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}
.demo-index__stage {
  height: 300px;
  overflow-y: auto;
  border: 1px solid var(--border, rgb(0 0 0 / 0.12));
  border-radius: 14px;
  background: var(--card, #fff);
  overscroll-behavior: contain;
}
.demo-index__header {
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  height: 44px;
  padding: 0 16px;
  border-bottom: 1px solid var(--border, rgb(0 0 0 / 0.08));
  background: var(--card, #fff);
  font-size: 13px;
  font-weight: 600;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-index__row {
  padding: 10px 16px;
  border-bottom: 1px solid var(--border, rgb(0 0 0 / 0.06));
  font-size: 14px;
  color: var(--foreground, #1d1d1d);
}
.demo-index__row--step {
  padding-left: 28px;
  font-size: 13px;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-index__hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-index__hint code {
  background: rgb(25 118 210 / 0.08);
  color: var(--primary, #1976d2);
  padding: 1px 5px;
  border-radius: 5px;
}
</style>
