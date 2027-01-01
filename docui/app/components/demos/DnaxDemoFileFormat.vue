<script setup lang="ts">
// Démos live de la page File Format (QFileFormat).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "formats" | "variants" | "sizes" | "radius" | "custom" | "list"
}>()

const formats = ["PDF", "DOCX", "XLSX", "PPTX", "PNG", "MP4", "MP3", "ZIP", "JSON", "TXT"]

const files = [
  { name: "Contrat de bail.pdf", meta: "248 Ko · modifié hier" },
  { name: "Budget 2027.xlsx", meta: "86 Ko · modifié lundi" },
  { name: "Présentation équipe.pptx", meta: "4,2 Mo · modifié le 12" },
  { name: "Photo façade.png", meta: "1,1 Mo · modifié le 09" },
  { name: "Archive pièces.zip", meta: "18 Mo · modifié le 02" },
]
</script>

<template>
  <div v-if="demo === 'formats'" class="demo-stack">
    <div class="demo-row">
      <q-file-format v-for="f in formats" :key="f" :format="f" />
    </div>
    <p class="demo-p">
      Un nom de fichier suffit : <code>&lt;q-file-format name="rapport.pdf" /&gt;</code> déduit
      <code>PDF</code>, la couleur et le glyphe.
    </p>
  </div>

  <div v-else-if="demo === 'variants'" class="demo-stack">
    <div class="demo-row">
      <q-file-format format="PDF" variant="solid" />
      <q-file-format format="PDF" variant="soft" />
      <q-file-format format="PDF" variant="outline" />
      <q-file-format format="PDF" variant="neutral" />
      <q-file-format format="XLSX" variant="solid" />
      <q-file-format format="XLSX" variant="soft" />
      <q-file-format format="XLSX" variant="outline" />
      <q-file-format format="XLSX" variant="neutral" />
    </div>
    <p class="demo-p"><code>solid</code> · <code>soft</code> · <code>outline</code> · <code>neutral</code></p>
  </div>

  <div v-else-if="demo === 'sizes'" class="demo-stack">
    <div class="demo-row">
      <q-file-format format="PDF" size="xs" />
      <q-file-format format="PDF" size="sm" />
      <q-file-format format="PDF" size="md" />
      <q-file-format format="PDF" size="lg" />
    </div>
    <p class="demo-p"><code>xs</code> (18px) · <code>sm</code> (28px) · <code>md</code> (40px) · <code>lg</code> (56px) — ou toute longueur CSS.</p>
  </div>

  <div v-else-if="demo === 'radius'" class="demo-stack">
    <div class="demo-row">
      <q-file-format format="PDF" radius="none" />
      <q-file-format format="PDF" radius="xs" />
      <q-file-format format="PDF" radius="sm" />
      <q-file-format format="PDF" radius="md" />
      <q-file-format format="PDF" radius="lg" />
    </div>
    <p class="demo-p">
      <code>radius</code> : <code>none</code> · <code>xs</code> · <code>sm</code> · <code>md</code> · <code>lg</code>
      — le même réglage suit <code>componentProps.QFileFormat.radius</code> puis
      <code>componentProps.default.radius</code> du <code>q-config-provider</code>.
    </p>
  </div>

  <div v-else-if="demo === 'custom'" class="demo-stack">
    <div class="demo-row">
      <q-file-format format="XYZ" color="primary" icon="lucide:file-code" label="XYZ" />
      <q-file-format format="XYZ" color="info" variant="soft" icon="lucide:database" />
      <q-file-format format="EPUB" color="#7c3aed" icon="lucide:book-open" />
      <q-file-format format="PDF" :show-icon="false" />
      <q-file-format format="CSV" :show-label="false" size="md" />
    </div>
    <p class="demo-p">
      <code>color</code> · <code>icon</code> · <code>label</code> · <code>:show-icon="false"</code> ·
      <code>:show-label="false"</code> — ce que la table ne connaît pas reste neutre, ou piloté à la main.
    </p>
  </div>

  <div v-else-if="demo === 'list'" class="demo-stack">
    <ul class="ff-list">
      <li v-for="file in files" :key="file.name" class="ff-row">
        <q-file-format :name="file.name" size="sm" variant="soft" />
        <span class="ff-text">
          <span class="ff-name">{{ file.name }}</span>
          <span class="ff-meta">{{ file.meta }}</span>
        </span>
      </li>
    </ul>
    <p class="demo-p">Dans une liste de fichiers, la pastille remplace l'icône grise uniforme.</p>
  </div>
</template>

<style scoped>
.demo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 14px;
}

.demo-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ff-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ff-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
}

.ff-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ff-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--foreground);
}

.ff-meta {
  font-size: 12px;
  color: var(--muted-foreground);
}
</style>
