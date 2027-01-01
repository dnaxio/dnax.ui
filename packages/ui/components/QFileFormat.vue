<script setup lang="ts">
// QFileFormat — marqueur de type de fichier : une page SVG à coin replié, le libellé du
// format (« PDF », « XLSX ») et un glyphe, teintés par la famille du format.
// <q-file-format format="PDF" />  ·  <q-file-format name="rapport.xlsx" size="sm" variant="soft" />
// Élément **passif** (role="img", non focusable) : il décore une liste de fichiers.
import { computed } from "vue"
import { Icon } from "@iconify/vue"
import { cn } from "../lib/utils"
import { colorValue, foregroundFor } from "../lib/colors"
import { radiusValue, useRadius } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"
import {
  FILE_FORMAT_COLORS,
  FILE_FORMAT_CORNER,
  FILE_FORMAT_GLYPHS,
  FILE_FORMAT_SIZES,
  fileFormatCornerUnits,
  fileFormatKind,
  fileFormatLabel,
  fileFormatPagePath,
  isFileFormatSize,
  type FileFormatSize,
  type FileFormatVariant,
} from "../lib/fileFormat"

interface Props {
  /** Format seul : `"PDF"`, `"XLSX"`… (libellé imprimé) */
  format?: string
  /** Nom de fichier — le format est déduit de son extension (`rapport.xlsx` → `XLSX`) */
  name?: string
  /** Libellé surchargé (sinon `format` ou l'extension de `name`) */
  label?: string
  /** Glyphe Iconify surchargé (sinon celui de la famille) */
  icon?: string
  /** Affiche le glyphe (défaut : true) */
  showIcon?: boolean
  /** Affiche le libellé du format (défaut : true) */
  showLabel?: boolean
  /** Taille : `xs` | `sm` | `md` (défaut) | `lg`, ou une longueur CSS (`"32px"`) */
  size?: FileFormatSize | (string & {})
  /** Apparence : `solid` (défaut, page pleine) | `soft` (page teintée) | `outline` | `neutral` */
  variant?: FileFormatVariant
  /** Couleur d'accent (token ou hex) — remplace celle de la famille */
  color?: string
  /**
   * Arrondi des coins de la page : `none | xs | sm | md | lg` (ou `true` = `md`).
   * Par défaut `componentProps.QFileFormat.radius` → `componentProps.default.radius`.
   * Déjà arrondi (2 unités) sans réglage.
   */
  radius?: RadiusProp
}

const props = withDefaults(defineProps<Props>(), {
  showIcon: true,
  showLabel: true,
  variant: "solid",
})

/** Valeur qui identifie le format : `format` d'abord, sinon le nom du fichier */
const source = computed(() => props.format ?? props.name ?? "")

/** Famille : celle du format, ou déduite d'un `icon` de nom de fichier s'il en prend un */
const kind = computed(() => fileFormatKind(source.value))

const text = computed(() => {
  if (props.label !== undefined && props.label !== "") return props.label
  return fileFormatLabel(source.value)
})

const glyph = computed(() => props.icon ?? FILE_FORMAT_GLYPHS[kind.value])

const palette = computed(() => FILE_FORMAT_COLORS[kind.value])

/** Couleur d'accent : `color` explicite (token → var()) sinon celle de la famille */
const tone = computed(() => (props.color ? colorValue(props.color) : palette.value.color))

/** Couleur du texte / du glyphe sur la page pleine */
const toneFg = computed(() => (props.color ? foregroundFor(props.color) : palette.value.foreground))

const sizeValue = computed(() => {
  const s = props.size
  if (!s) return FILE_FORMAT_SIZES.md
  return isFileFormatSize(s) ? FILE_FORMAT_SIZES[s] : s
})

// radius : prop explicite > componentProps.QFileFormat > componentProps.default
const effectiveRadius = useRadius("QFileFormat", () => props.radius)

/** Rayon des coins, en unités du viewBox (la page fait 40 × 48). Sans `radius`, le coin
 *  d'origine (2 unités) ; sinon le radius CSS en px, ramené à l'échelle de la page — un
 *  même `md` (8 px) donne la même courbe à `size="sm"` et à `size="lg"`. */
const cornerUnits = computed(() => {
  const scale = effectiveRadius.value === true ? "md" : effectiveRadius.value
  const px = radiusValue(scale)
  if (px === undefined) return FILE_FORMAT_CORNER
  return fileFormatCornerUnits(sizeValue.value, Number.parseFloat(px))
})

const pagePath = computed(() => fileFormatPagePath(cornerUnits.value))

const rootStyle = computed<Record<string, string>>(() => ({
  "--qff-size": sizeValue.value,
  "--qff-accent": tone.value,
  "--qff-accent-fg": toneFg.value,
}))

/** Taille du libellé **en unités du viewBox** (0 0 40 48) : le texte vit dans le SVG, il
 *  suit donc le `size` du composant sans dépendre de `font-size` CSS (qu'un réglage de
 *  police minimale du navigateur pourrait plancher). 4–6 lettres (« DOCX », « JSON »)
 *  rétrécissent pour tenir dans la page (largeur utile ≈ 26 unités). */
const labelFontSize = computed(() => Math.min(9.2, 26 / Math.max(1, text.value.length)))

// La classe racine `q-file-format` est statique dans le template : ici, la seule
// variante (sans la répéter — `q-file-format q-file-format`).
const rootClasses = computed(() =>
  cn(
    // `neutral` = la teinte grise du `soft` : deux classes
    props.variant === "neutral"
      ? ["q-file-format--soft", "q-file-format--neutral"]
      : `q-file-format--${props.variant}`,
  ),
)

const ariaLabel = computed(() => `${text.value} file`)
</script>

<template>
  <span class="q-file-format" :class="rootClasses" :style="rootStyle" role="img" :aria-label="ariaLabel">
    <svg class="q-file-format__page" viewBox="0 0 40 48" aria-hidden="true" focusable="false">
      <path class="q-file-format__sheet" :d="pagePath" />
      <path class="q-file-format__fold" d="M28 2v8a2 2 0 0 0 2 2h8" />
      <text
        v-if="showLabel"
        class="q-file-format__label"
        x="22"
        y="41"
        :font-size="labelFontSize"
        text-anchor="middle"
      >
        {{ text }}
      </text>
    </svg>
    <Icon v-if="showIcon" :icon="glyph" class="q-file-format__glyph" aria-hidden="true" />
  </span>
</template>
