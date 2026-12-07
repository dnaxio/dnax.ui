<script lang="ts">
// QSpreadsheet — tableur type Excel (grille éditable) :
// sélection de cellule + plage (clic, maj+clic, glisser, clavier),
// édition en place (Entrée / F2 / double-clic / frappe directe),
// lignes & colonnes (ajouter / insérer / supprimer),
// tri, copier/coller, undo/redo, et cellules typées
// texte, nombre, entier, booléen, date, datetime, **time (heure)**, **attachment (fichiers
// joints)**, select / multiselect avec badges colorés).
// Slots dynamiques : `#cell-<nom>` / `#cell` (contenu de cellule) et `#head-<nom>`
// (en-tête de colonne) — pour rendre n'importe quel composant dans la grille.
// Suivi des modifications : `v-model:dirty` (état) + `v-model:changes` (delta lignes / feuilles
// ajoutées, modifiées, supprimées), calculé en comparant le document à une **référence**
// (`lib/spreadsheetChanges.ts`).
import type { QSpreadsheetFill, QSpreadsheetLock } from "../lib/spreadsheetZones"
import type {
  QSpreadsheetCellOption,
  QSpreadsheetOptionAccessor,
} from "../lib/spreadsheetOptions"
import type {
  QSpreadsheetValidation,
  QSpreadsheetValidationRule,
} from "../lib/spreadsheetValidation"
import type { RandomCharset, RandomValueOptions } from "../lib/randomValue"

export type {
  QSpreadsheetFill,
  QSpreadsheetFillContext,
  QSpreadsheetFillFormula,
  QSpreadsheetLock,
  QSpreadsheetLockPoint,
} from "../lib/spreadsheetZones"
export type {
  QSpreadsheetCellOption,
  QSpreadsheetOptionAccessor,
} from "../lib/spreadsheetOptions"
export type {
  QSpreadsheetValidation,
  QSpreadsheetValidationRule,
} from "../lib/spreadsheetValidation"
export type { RandomCharset, RandomValueOptions } from "../lib/randomValue"

export type QSpreadsheetCellType =
  | "string"
  | "text"
  /** Texte **multi-lignes** : `Shift+Entrée` = saut de ligne, `Entrée` = valider */
  | "textarea"
  | "number"
  | "integer"
  | "email"
  | "url"
  | "boolean"
  | "date"
  | "datetime"
  | "time"
  | "select"
  | "multiselect"
  | "attachment"
  | "random"

/**
 * Fichier joint stocké dans une cellule `attachment`. **Sans** l'objet `File` (qui n'est
 * pas sérialisable) : le fichier binaire est livré à l'app par l'événement `files`, et
 * `url` permet l'aperçu/le téléchargement (object URL local ou URL d'upload).
 */
export interface QSpreadsheetAttachment {
  /** Identifiant local stable (clé de rendu, cible de suppression) */
  id: string
  /** Nom du fichier */
  name: string
  /** Taille en octets */
  size: number
  /** Type MIME (`image/png`, `application/pdf`…) */
  type: string
  /** URL d'aperçu/téléchargement (object URL avant upload, URL serveur ensuite) */
  url?: string
}

// `QSpreadsheetCellOption` (option **normalisée**) et `QSpreadsheetOptionAccessor` vivent dans
// `lib/spreadsheetOptions.ts` — source unique, testée hors navigateur — et sont ré-exportés en
// tête de ce bloc.

/**
 * Erreur de formule remontée par l'événement `error` (et par `getFormulaErrors()`).
 * Émise **une fois par erreur nouvelle** : au montage pour l'état initial, puis à chaque
 * apparition ou changement (cellule, code, message ou formule) — pas à chaque recalcul.
 */
export interface QSpreadsheetFormulaError {
  /** Code affiché dans la cellule (`#DIV/0!`, `#NAME?`, `#ERROR!`…) */
  code: string
  /** Message lisible : détail du moteur, sinon explication du code (i18n) */
  message: string
  /** Détail brut du moteur, sans repli i18n (`Unknown column "total"`…) */
  detail?: string
  /** Formule source telle que stockée (`=B1/C1`) */
  formula: string
  /** Index de ligne dans la **page courante** (0-based) */
  row: number
  /** Index de ligne **absolu** (offset de pagination compris) */
  absoluteRow: number
  /** Nom de la colonne */
  column: string
  /** Index de la colonne (0-based) */
  columnIndex: number
  /** Lettre de la colonne (`D`) */
  columnLetter: string
  /** Référence A1 de la cellule (`D3`, offset de pagination compris) */
  ref: string
  /** Ligne de données complète (toutes les colonnes) */
  rowData: Record<string, any>
}

/** Mise en forme d'une cellule (gras, italique, retour à la ligne, fond, couleur). */
export interface QSpreadsheetCellFormat {
  bold?: boolean
  italic?: boolean
  wrap?: boolean
  bg?: string
  color?: string
}

/** Plage fusionnée (index 0-based). */
export interface QSpreadsheetMerge {
  r0: number
  c0: number
  r1: number
  c1: number
}

/** Règle de mise en forme conditionnelle. */
export interface QSpreadsheetCondRule {
  id: string
  r0: number
  c0: number
  r1: number
  c1: number
  kind: "gt" | "lt" | "eq" | "gte" | "lte" | "contains" | "blank" | "notblank" | "formula" | "always"
  value?: string | number
  colName?: string
  formula?: string
  /** Rendu : fond uni, barre de données, échelle de couleurs */
  mode?: "fill" | "bar" | "scale"
  barColor?: string
  scaleLow?: string
  scaleHigh?: string
  bg?: string
  color?: string
  bold?: boolean
}

/**
 * **Mise en forme & disposition d'une feuille** — tout ce qui n'est pas de la donnée :
 * largeurs de colonnes, hauteurs de lignes, formats de cellules, règles conditionnelles,
 * fusions, filtres et lignes/colonnes masquées.
 *
 * C'est **ce qu'on persiste** (localStorage, API…) pour retrouver l'apparence après un
 * rechargement : `@layout-change` → `applyLayout()` au montage. `getLayout()` renvoie l'état
 * courant ; `toJSON()` renvoie la même chose **plus** les données et toutes les feuilles.
 */
export interface QSpreadsheetLayout {
  /** Largeur par nom de colonne (px ou CSS) */
  widths: Record<string, number | string>
  /** Hauteur par index de ligne (px) */
  rowHeights: Record<number, number>
  /** Format par cellule — clé `"<row>:<column>"` */
  formats: Record<string, QSpreadsheetCellFormat>
  /** Mise en forme conditionnelle */
  rules: QSpreadsheetCondRule[]
  /** Cellules fusionnées */
  merges: QSpreadsheetMerge[]
  /** Filtres par colonne (`null` = pas de filtre) */
  filters: Record<string, string[] | null>
  /** Index (page courante) des lignes masquées */
  hiddenRows: number[]
  /** Noms des colonnes masquées */
  hiddenCols: string[]
}

export interface QSpreadsheetColumn {
  /** Clé de la propriété dans la ligne */
  name: string
  label?: string
  /** Largeur de colonne (nombre px ou chaîne CSS) — défaut : defaultColWidth */
  width?: number | string
  /** Largeur minimale en px (redimensionnement) */
  minWidth?: number
  /** Largeur maximale en px */
  maxWidth?: number
  align?: "left" | "center" | "right"
  type?: QSpreadsheetCellType
  /** La cellule est éditable (Entrée / double-clic / frappe) */
  editable?: boolean
  /**
   * Pour type `select` / `multiselect` : les options. Forme par défaut
   * `{ value, label, color? }` — ou **n'importe quelle forme d'objet** (ex. `[{ _id, name }]`
   * renvoyé par une API) dès que `optionLabel` / `optionValue` sont fournis.
   */
  options?: any[]
  /**
   * Pour type `select` / `multiselect` : clé (ou fonction) du **libellé** dans une option —
   * défaut `"label"`. Ex. `option-label="name"`. Vocabulaire de `<q-select>`.
   */
  optionLabel?: QSpreadsheetOptionAccessor
  /**
   * Pour type `select` / `multiselect` : clé (ou fonction) de la **valeur stockée** dans la
   * cellule — défaut `"value"`. Doit être **primitive** (string / number / bool) et unique.
   * Ex. `option-value="_id"`.
   */
  optionValue?: QSpreadsheetOptionAccessor
  /** Pour type "select" / "multiselect" : rend les options actives en badge coloré (sinon texte) */
  chip?: boolean
  /**
   * Pour type `attachment` : types acceptés — mêmes règles qu'un `<input type="file">`
   * (`"image/*"`, `"application/pdf"`, `".pdf,.docx"`, liste séparée par des virgules).
   */
  accept?: string
  /** Pour type `attachment` : autorise plusieurs fichiers dans une même cellule */
  multiple?: boolean
  /** Pour type `attachment` : nombre max de fichiers par cellule (0 = illimité) */
  maxFiles?: number
  /** Pour type `attachment` : taille max par fichier, en octets (0 = illimité) */
  maxFileSize?: number
  /** Validation à la saisie : objet `{ min, max, … }` ou expression ArkType (`"number < 4"`) */
  validation?: QSpreadsheetValidationRule
  /** Formatteur de la valeur affichée */
  format?: (val: any, row: Record<string, any>) => any
  /** Classe CSS de la cellule (défaut : ) */
  cellClass?: (val: any, row: Record<string, any>) => string | undefined
  /** Couleur de fond de la cellule (plan) */
  cellBackground?: (val: any, row: Record<string, any>) => string | undefined
  /**
   * Couleur de fond des **cellules** de la colonne (toutes les lignes). Priorité : format de
   * cellule (menu contextuel) > sélection > `cellBackground()` > `background`.
   * Pour l'en-tête, utiliser `headerStyle`. Une couleur explicite et opaque survit au gel de
   * colonne (offsets sticky).
   */
  background?: string
  /**
   * Cellule **non modifiable** : édition, effacement, bascule booléenne, collage, remplissage et
   * barre de formule sont refusés pour les lignes où le prédicat est vrai. Reçoit la valeur
   * courante, la ligne et son **index** — donc verrouille aussi une cellule **vide**
   * (`(v) => v !== null`, `(_, row) => row.locked`, `(_, __, i) => i === 0`…).
   * Pour désigner un bloc par ses coordonnées, préférer `lockedRanges`.
   */
  cellReadonly?: (val: any, row: Record<string, any>, rowIndex: number) => boolean
  /**
   * Pour `type: "random"` : génération des valeurs (codes, références, tickets…).
   *
   * - `charset` — `"number"` (chiffres), `"alpha"` (lettres) ou `"alphanumeric"` (défaut) ;
   * - `length` — nombre de caractères aléatoires (défaut 8, borné 1–64), **hors** préfixe/suffixe ;
   * - `prefix` / `suffix` — texte fixe ajouté (`"SO-"`, `"-FR"`) ;
   * - `uppercase` — majuscules (défaut `true`) ;
   * - `increment` — **compteur incrémental** basé sur la **position de la ligne** dans le document :
   *   `position` (`"prefix"` par défaut = avant la partie aléatoire, `"suffix"` = après), `from`
   *   (1), `step` (1), `pad` (zéros à gauche : `pad: 3` → `001`, `padStart`) et `separator` (`"-"`).
   *   `length: 0` donne une **séquence pure** : `{ prefix: "REG-", length: 0, increment: { pad: 3 } }`
   *   → `REG-001`, `REG-002`… Un numéro déjà pris décale le compteur (insertion au milieu).
   *
   * Une valeur est générée à la **création** d'une ligne (bouton « + », insertion) ; unique
   * parmi les valeurs existantes de la colonne (best effort). `generateRandom()` (méthode
   * exposée) (re)génère la sélection courante.
   */
  random?: RandomValueOptions
  /**
   * Pour `type: "textarea"` : nombre de lignes visibles de l'éditeur (2–12, défaut 3).
   * L'éditeur grandit avec le contenu, sans dépasser 12 lignes (il défile au-delà).
   *
   * La cellule repliée tient sur **une seule ligne** (fin « … » si le texte est long) ;
   * en **lecture seule** (colonnes `editable: false`, `cellReadonly`, `lockedRanges`,
   * `readonly`), un clic ouvre le texte complet dans une boîte de dialogue.
   */
  textarea?: { rows?: number }
  headerClass?: string
  headerStyle?: string
}

// `QSpreadsheetValidation` et `QSpreadsheetValidationRule` vivent dans
// `lib/spreadsheetValidation.ts` (source unique, testée hors navigateur) et sont
// ré-exportées en tête de ce bloc.

// Les verrous (`QSpreadsheetLock`) et le préremplissage (`QSpreadsheetFill`) vivent dans
// `lib/spreadsheetZones.ts` — forme **lisible** (noms de colonnes) traduite en rectangles
// d'index par des fonctions pures, testées hors navigateur.

/** Validation par plage de cellules (rows/cols 0-based) */
export interface QSpreadsheetRangeValidator {
  r0: number
  c0: number
  r1: number
  c1: number
  validation: QSpreadsheetValidationRule
}

export interface QSpreadsheetSelection {
  /** Ligne de départ (ancre) */
  row: number
  /** Colonne de départ (ancre) */
  column: string
  /** Ligne de fin (plage ; = row si cellule seule) */
  endRow: number
  /** Colonne de fin (plage ; = column si cellule seule) */
  endColumn: string
}

/** Une feuille d'un classeur multi-onglets (rows = objets par column.name) */
export interface QSpreadsheetSheet {
  /** Clé stable de la feuille (optionnelle — générée sinon) */
  key?: string
  /** Nom affiché sur l'onglet (défaut "Sheet N") */
  name?: string
  /** Colonnes ({ name, label, type, width, … }) — sinon déduites des rows */
  columns?: QSpreadsheetColumn[]
  /** Lignes de la feuille */
  rows?: Record<string, any>[]
}

/** État complet exportable d'un classeur (JSON / sérialisation) */
export interface QSpreadsheetDocument {
  version: 1
  active: string
  sheets: (QSpreadsheetSheet & {
    formats?: Record<string, { bold?: boolean; italic?: boolean; bg?: string; color?: string }>
    widths?: Record<string, number | string>
    rowHeights?: Record<number, number>
    filters?: Record<string, string[] | null>
  })[]
}

// Suivi des modifications (delta référence → état courant) — défini dans `lib/spreadsheetChanges.ts`
// (pur, testé) et ré-exporté ici pour les consommateurs du composant.
export type {
  QSpreadsheetChanges,
  QSpreadsheetExtraPart,
  QSpreadsheetRowRef,
  QSpreadsheetRowsDelta,
  QSpreadsheetRowUpdate,
  QSpreadsheetSheetUpdate,
  QSpreadsheetSheetsDelta,
} from "../lib/spreadsheetChanges"
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { Icon } from "@iconify/vue"
import QInnerLoading from "./QInnerLoading.vue"
import QDialog from "./QDialog.vue"
import { cn } from "../lib/utils"
import { icons } from "../lib/icons"
import { colorValue, foregroundFor } from "../lib/colors"
import { radiusStyle, useRadius, useConfigLang } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"
import { evaluateFormula, isError, FormulaError, collectFormulaErrors, formulaErrorKey } from "../lib/formula"
import type { FormulaErrorReport, FormulaValue } from "../lib/formula"
import { withAutoFormulas } from "../lib/formulaColumn"
import { randomValueUniqueFor, usedIncrements } from "../lib/randomValue"
import { textareaRows, textareaStats } from "../lib/textareaField"
import {
  colLetter,
  colFromLetters,
  isBlankValue,
  ISO_DATE,
  isoAddDays,
  normalizeTime,
  secondsToTime,
  timeToSeconds,
  shiftFormulaRefs,
  functionQueryAt,
  rankSuggestions,
  functionCallAt,
  signatureArgs,
  csvEscape,
  deriveCols,
  parseCsv,
} from "../lib/spreadsheet"
import { checkValidation, type ArkCheck } from "../lib/spreadsheetValidation"
import { pageInfo } from "../lib/pagination"
import { fxTextFor, searchTextFor } from "../lib/spreadsheetDisplay"
import { cellFontFor, cellSizePx, cellWidthFor, headerMetricsFor } from "../lib/cellSize"
import type { CellSizePreset } from "../lib/cellSize"
import { attachmentsOf as fileAttachmentsOf, fileIconKind, formatFileSize, isAttachment, selectFiles } from "../lib/fileList"
import type { FileIconKind } from "../lib/fileList"
import { normalizeCellOptions } from "../lib/spreadsheetOptions"
import { inLockRect, lockRects, prefillForRow } from "../lib/spreadsheetZones"
import { canAddRows, canRemoveRows, clampRows } from "../lib/spreadsheetRows"
import { createHistory } from "../lib/history"
import {
  DEFAULT_ROW_KEY,
  diffDocuments,
  type QSpreadsheetChanges,
} from "../lib/spreadsheetChanges"

interface Props {
  /** Lignes (v-model:rows) — un objet par ligne, clés = noms de colonnes */
  rows?: Record<string, any>[]
  /**
   * Pagination **distante** : lignes par page (0 = désactivée). `rows` doit contenir
   * **uniquement la page courante** — l'app recharge sur `page-change`.
   */
  pageSize?: number
  /** Page courante (1-based) — `v-model:page`. Sans binding, l'état est interne au composant */
  page?: number
  /**
   * Total de lignes, toutes pages confondues. Active le compteur `page / N` et la plage
   * « lignes 401–800 sur 12 000 ». À défaut : le nombre de lignes fournies.
   */
  totalRows?: number
  /**
   * Chargement **distant** en cours (pagination, rechargement…) : un liseré de progression
   * indéterminé s'affiche en haut de la carte et un voile recouvre la grille — la barre
   * d'état et le pager restent visibles, flèches désactivées, édition suspendue.
   */
  loading?: boolean
  /** Libellé du chargement — texte du voile et libellé accessible de la barre (défaut : i18n « Loading… ») */
  loadingLabel?: string
  /** Colonnes ({ name, label, width, type, editable, options, chip, format, align, … }) */
  columns?: QSpreadsheetColumn[]
  /** Hauteur du conteneur scrollable (nombre px ou chaîne CSS, défaut "360px") */
  height?: string | number
  /** Hauteur de ligne en px (défaut 32) */
  rowHeight?: number
  /** Largeur de colonne par défaut en px (défaut 160) */
  defaultColWidth?: number
  /**
   * Taille des cellules — preset `sm` (28px) · `md` (32px, défaut) · `lg` (40px), ou une
   * hauteur en px (`:size-cell="48"`, `66`…). Pilote la hauteur de ligne, la largeur de
   * colonne par défaut (ratio 5:1) et la police des cellules. `rowHeight` /
   * `defaultColWidth` restent prioritaires s'ils sont fournis.
   */
  sizeCell?: CellSizePreset | number
  /** Affiche la barre d'outils */
  showToolbar?: boolean
  /** Affiche la barre de formule (fx) au-dessus de la grille */
  showFormulaBar?: boolean
  /** Nombre de lignes du haut gelées (freeze panes) */
  frozenRows?: number
  /** Nombre de colonnes de gauche gelées (freeze panes) */
  frozenCols?: number
  /** Virtualise les lignes (défaut true — actif au-delà de ~150 lignes) */
  virtualScroll?: boolean
  /** Classeur multi-feuilles (v-model:sheets) — remplace rows/columns */
  sheets?: QSpreadsheetSheet[]
  /** Position des onglets de feuilles : "top" (défaut) ou "bottom" (Excel) */
  sheetsPosition?: "top" | "bottom"
  /** Langue de l'interface : "en" (défaut) ou "fr" */
  lang?: "en" | "fr"
  /** Validations par plage : [{ r0,c0,r1,c1, validation }] — s'ajoutent aux colonnes */
  validators?: QSpreadsheetRangeValidator[]
  /**
   * Cellules **verrouillées**, écrites avec des **noms** (jamais d'index) :
   * - `{ row: 2, column: "total" }` → la cellule « total » de la ligne 2 ;
   * - `{ row: 0 }` → toute la ligne 0 ;
   * - `{ column: "total" }` → toute la colonne « total » ;
   * - `{ from: { row, column }, to: { row, column } }` → le bloc entre les deux coins.
   *
   * S'applique **même à une cellule vide**. S'ajoute à `columns[].cellReadonly` et aux props
   * globales `readonly` / `disable`.
   */
  lockedRanges?: QSpreadsheetLock[]
  /**
   * **Préremplit** des zones, écrites avec des **noms** de colonnes (jamais d'index) —
   * même vocabulaire que `lockedRanges`, plus une `value` :
   * - `[{ column: "status", value: "todo" }]` → toute la colonne « status » ;
   * - `[{ row: 0, value: "—" }]` → toute la ligne 0 ;
   * - `[{ row: 2, column: "total", value: 0 }]` → la cellule (ligne 2, colonne « total ») ;
   * - `[{ from: { row: 0, column: "total" }, to: { row: 2, column: "status" }, value: false }]`
   *   → le bloc entre les deux coins (bornes **incluses**).
   *
   * `value` est une **constante** *ou* une **fonction** `(ctx) => any` (ctx : `rowIndex`,
   * `row`, `column`, `letter`, `rowCount`, `letterOf`) — pour une valeur **dynamique**.
   *
   * `fx` porte une **formule**, **prioritaire sur `value`** : une chaîne (`"SUM(B1:B2)"` — le `=`
   * initial est ajouté s'il manque) ou une fonction `(ctx) => string`. C'est la façon explicite
   * d'écrire une formule, p. ex. la somme d'une colonne :
   * `{ row: 3, column: "net", fx: (c) => `SUM(${c.letterOf("effectif")}1:${c.letterOf("effectif")}${c.rowCount})` }`.
   * (Une chaîne de `value` commençant par `"="` reste stockée comme formule, mais `fx` est
   * préféré : il documente l'intention et n'exige pas le préfixe.)
   *
   * Une ligne **neuve** (bouton « + », insertion) naît déjà préremplie. Les données **déjà
   * chargées** ne sont **jamais** modifiées automatiquement : appeler `applyPrefill()`
   * (méthode exposée) pour combler les cellules **vides** — le dernier `prefill` gagne,
   * les noms de colonnes inconnus sont ignorés.
   */
  prefill?: QSpreadsheetFill[]
  /**
   * Applique `prefill` **automatiquement** aux cellules **vides** dès que le document est prêt
   * (chargement, remplacement de `rows` / `columns`) — sans avoir à appeler `applyPrefill()`.
   * Le résultat est **écrit dans `rows`** (`update:rows`) : utiliser `v-model:rows` (ou écouter
   * `@update:rows`) pour le recevoir. Sans historique ni marquage « modifié ». Une ligne
   * **neuve** naît de toute façon préremplie. `false` → application sur appel explicite
   * uniquement. (Défaut : `true`.)
   */
  autoPrefill?: boolean
  /**
   * **Colonnes calculées** : une cellule de formule **vide** reçoit automatiquement la formule
   * de la colonne (celle de la ligne la plus proche, références A1 recalées) dès que les
   * colonnes qu'elle référence sur **sa** ligne sont renseignées. Saisir `qty` puis `price`
   * dans une nouvelle ligne calcule `total` sans rien retaper.
   *
   * Écriture **silencieuse** : pas d'historique, pas de marquage « modifié », mais le résultat
   * part dans `rows` (`update:rows`) — utiliser `v-model:rows` pour le recevoir. Une cellule
   * **jamais vide** (valeur saisie, autre formule) n'est jamais écrasée. `false` → rien n'est
   * calculé automatiquement. (Défaut : `true`.)
   */
  autoFormula?: boolean
  /**
   * Mise en forme **déclarative** (largeurs, hauteurs, formats de cellules, règles
   * conditionnelles, fusions, filtres, lignes/colonnes masquées) — même forme que
   * `getLayout()` / `@layout-change`, **partielle acceptée**.
   *
   * Appliquée à l'initialisation puis à chaque changement de la prop, et maintenue
   * (`v-model:layout`) : chaque modification faite dans la grille émet `update:layout`.
   * C'est la façon la plus simple de restaurer une mise en forme persistée :
   * `<q-spreadsheet v-model:layout="saved" … />`.
   */
  layout?: Partial<QSpreadsheetLayout> | null
  /**
   * Nombre **minimum** de lignes : impossible de descendre en dessous (la suppression des lignes
   * sélectionnées est refusée si elle passerait sous le plancher). Combiné avec `maxRows` à la
   * **même** valeur, le nombre de lignes est **figé**. (Défaut : aucune limite.)
   */
  minRows?: number
  /**
   * Nombre **maximum** de lignes : le bouton « + », l'insertion au curseur et l'import CSV
   * s'arrêtent à cette limite (`:max-rows="1"` → feuille à **une seule** ligne). Les chargements
   * programmatiques (`loadDocument`) ne sont pas bornés. (Défaut : aucune limite.)
   */
  maxRows?: number
  /** Affiche le numéro de ligne (colonne de gauche) */
  showRowNumbers?: boolean
  /** Affiche l'en-tête de colonne (lettre + label) */
  showColumnHeaders?: boolean
  /** Sélection (v-model:selected) — { row, column, endRow, endColumn } */
  selected?: QSpreadsheetSelection | null
  /** Hauteur réduite */
  dense?: boolean
  /** Sans ombre */
  flat?: boolean
  /** Bordure */
  bordered?: boolean
  /** Couleur des en-têtes (icônes grisées) */
  dark?: boolean
  /** Désactive l'édition (lecture seule) */
  readonly?: boolean
  /** Désactive tout (lecture seule + grisée) */
  disable?: boolean
  /** Affiche l'indicateur « modifié » dans la barre d'état (dès que le document diffère de la référence) */
  showChanges?: boolean
  /** État « modifié » (`v-model:dirty`) — vrai dès que le document diffère de la référence */
  dirty?: boolean
  /** Delta des modifications (`v-model:changes`) — lignes & feuilles ajoutées / modifiées / supprimées */
  changes?: QSpreadsheetChanges
  /** Coins arrondis (échelle xs|sm|md|lg ou none) — défaut : composantProps */
  radius?: RadiusProp
}

const props = withDefaults(defineProps<Props>(), {
  pageSize: 0,
  totalRows: 0,
  loading: false,
  rows: () => [],
  columns: () => [],
  height: "360px",
  rowHeight: undefined,
  defaultColWidth: undefined,
  sizeCell: undefined,
  showToolbar: true,
  showFormulaBar: true,
  frozenRows: 0,
  frozenCols: 0,
  virtualScroll: true,
  sheets: undefined,
  sheetsPosition: "top",
  lang: "en",
  validators: undefined,
  showRowNumbers: true,
  showColumnHeaders: true,
  selected: null,
  dense: false,
  flat: false,
  bordered: false,
  dark: false,
  readonly: false,
  disable: false,
  showChanges: true,
  dirty: false,
  changes: undefined,
})

// ─── i18n (en | fr) ───
const I18N = {
  en: {
    sheet: "Sheet",
    fxPlaceholder: "Value or formula (=SUM(A1:A3)…)",
    fxNoSel: "Select a cell…",
    fxSyntax: "Syntax error",
    fxEmpty: "empty",
    fxColumn: "column",
    cut: "Cut",
    copy: "Copy",
    paste: "Paste",
    clearContents: "Clear contents",
    insertRowAbove: "Insert row above",
    insertRowBelow: "Insert row below",
    deleteRows: "Delete selected rows",
    insertColLeft: "Insert column left",
    insertColRight: "Insert column right",
    deleteCols: "Delete selected columns",
    sortAsc: "Sort A → Z",
    sortDesc: "Sort Z → A",
    bold: "Bold",
    italic: "Italic",
    wrapText: "Wrap text",
    mergeCells: "Merge cells",
    unmerge: "Unmerge selection",
    hideRows: "Hide selected rows",
    hideCol: "Hide column",
    showHidden: "Show all hidden",
    showCol: "Show column “{name}”",
    condFormat: "Conditional formatting…",
    fillColor: "Fill color",
    textColor: "Text color",
    clearFormat: "Clear formatting",
    rowLbl: "Row",
    colLbl: "Column",
    cellLbl: "Cell",
    findPh: "Find…",
    replacePh: "Replace…",
    replace: "Replace",
    replaceAll: "Replace all",
    close: "Close",
    prev: "Previous",
    next: "Next",
    filterTitle: "Filter column",
    selectAll: "Select all",
    noValues: "No values",
    clearFilter: "Clear filter",
    searchValues: "Search values…",
    blanks: "(Blanks)",
    noRowsFilter: "No rows match the filter.",
    noRowsYet: "No rows yet — add one with the toolbar or right-click.",
    noColsYet: "Add a column with the toolbar (+) or right-click to start.",
    condGreater: "greater than",
    condGe: "≥",
    condLess: "less than",
    condLe: "≤",
    condEq: "equal",
    condContains: "contains",
    condBlank: "is blank",
    condNotBlank: "not blank",
    condFormula: "formula (A1)",
    condAdd: "Add rule",
    condUpdate: "Update",
    condColumn: "Column",
    condValue: "Value",
    condClear: "Clear all rules",
    condSelection: "Selection",
    statusRowsShown: "{total} rows · {shown} shown",
    statusRows: "{total} rows",
    statusSheets: "{n} sheets",
    addSheet: "Add sheet",
    removeSheet: "Remove sheet",
    modified: "{n} modified",
    rowsAdded: "{n} row(s) added",
    rowsUpdated: "{n} row(s) updated",
    rowsDeleted: "{n} row(s) deleted",
    sheetsAdded: "{n} sheet(s) added",
    sheetsUpdated: "{n} sheet(s) updated",
    sheetsDeleted: "{n} sheet(s) deleted",
    formatted: "formatting",
    empty: "…",
    pagePrev: "Previous page",
    pageNext: "Next page",
    pageRange: "Rows {from}–{to} of {total}",
    pageLabel: "{page} / {count}",
    loading: "Loading…",
    previewTitle: "Full text",
    previewRead: "Read full text",
    previewStats: "{lines} lines · {chars} characters",
    previewCopied: "Copied",
    errTitle: "Formula error",
    errFormula: "Formula",
    errDiv: "Division by zero — check the denominator.",
    errName: "Unknown function or column name — check the spelling.",
    errValue: "Wrong value type — text where a number is expected, or a range where a single value is required.",
    errRef: "Reference outside the grid — a cell or range that does not exist.",
    errNa: "No match found — the lookup value is missing.",
    errCycle: "Circular reference — the formula depends on its own cell.",
    errUnknown: "Unknown formula error.",
  },
  fr: {
    sheet: "Feuille",
    fxPlaceholder: "Valeur ou formule (=SOMME(A1:A3)…)",
    fxNoSel: "Sélectionnez une cellule…",
    fxSyntax: "Erreur de syntaxe",
    fxEmpty: "vide",
    fxColumn: "colonne",
    cut: "Couper",
    copy: "Copier",
    paste: "Coller",
    clearContents: "Effacer le contenu",
    insertRowAbove: "Insérer une ligne au-dessus",
    insertRowBelow: "Insérer une ligne en dessous",
    deleteRows: "Supprimer les lignes sélectionnées",
    insertColLeft: "Insérer une colonne à gauche",
    insertColRight: "Insérer une colonne à droite",
    deleteCols: "Supprimer les colonnes sélectionnées",
    sortAsc: "Trier A → Z",
    sortDesc: "Trier Z → A",
    bold: "Gras",
    italic: "Italique",
    wrapText: "Retour à la ligne",
    mergeCells: "Fusionner les cellules",
    unmerge: "Défusionner la sélection",
    hideRows: "Masquer les lignes sélectionnées",
    hideCol: "Masquer la colonne",
    showHidden: "Tout afficher",
    showCol: "Afficher la colonne «{name}»",
    condFormat: "Mise en forme conditionnelle…",
    fillColor: "Couleur de fond",
    textColor: "Couleur du texte",
    clearFormat: "Effacer la mise en forme",
    rowLbl: "Ligne",
    colLbl: "Colonne",
    cellLbl: "Cellule",
    findPh: "Rechercher…",
    replacePh: "Remplacer…",
    replace: "Remplacer",
    replaceAll: "Tout remplacer",
    close: "Fermer",
    prev: "Précédent",
    next: "Suivant",
    filterTitle: "Filtrer la colonne",
    selectAll: "Tout sélectionner",
    noValues: "Aucune valeur",
    clearFilter: "Effacer le filtre",
    searchValues: "Rechercher des valeurs…",
    blanks: "(Vides)",
    noRowsFilter: "Aucune ligne ne correspond au filtre.",
    noRowsYet: "Aucune ligne — ajoutez-en via la barre d'outils ou un clic droit.",
    noColsYet: "Ajoutez une colonne via la barre d'outils (+) ou un clic droit.",
    condGreater: "supérieur à",
    condGe: "≥",
    condLess: "inférieur à",
    condLe: "≤",
    condEq: "égal à",
    condContains: "contient",
    condBlank: "est vide",
    condNotBlank: "non vide",
    condFormula: "formule (A1)",
    condAdd: "Ajouter la règle",
    condUpdate: "Mettre à jour",
    condColumn: "Colonne",
    condValue: "Valeur",
    condClear: "Tout effacer",
    condSelection: "Sélection",
    statusRowsShown: "{total} lignes · {shown} affichées",
    statusRows: "{total} lignes",
    statusSheets: "{n} feuilles",
    addSheet: "Ajouter une feuille",
    removeSheet: "Supprimer la feuille",
    modified: "{n} modification(s)",
    rowsAdded: "{n} ligne(s) ajoutée(s)",
    rowsUpdated: "{n} ligne(s) modifiée(s)",
    rowsDeleted: "{n} ligne(s) supprimée(s)",
    sheetsAdded: "{n} feuille(s) ajoutée(s)",
    sheetsUpdated: "{n} feuille(s) modifiée(s)",
    sheetsDeleted: "{n} feuille(s) supprimée(s)",
    formatted: "mise en forme",
    empty: "…",
    pagePrev: "Page précédente",
    pageNext: "Page suivante",
    pageRange: "Lignes {from}–{to} sur {total}",
    pageLabel: "{page} / {count}",
    loading: "Chargement…",
    previewTitle: "Texte complet",
    previewRead: "Lire le texte complet",
    previewStats: "{lines} lignes · {chars} caractères",
    previewCopied: "Copié",
    errTitle: "Erreur de formule",
    errFormula: "Formule",
    errDiv: "Division par zéro — vérifiez le dénominateur.",
    errName: "Fonction ou nom de colonne inconnu — vérifiez l'orthographe.",
    errValue: "Type de valeur incorrect — du texte là où un nombre est attendu, ou une plage là où une seule valeur est requise.",
    errRef: "Référence hors de la grille — cellule ou plage inexistante.",
    errNa: "Aucune correspondance — la valeur recherchée est absente.",
    errCycle: "Référence circulaire — la formule dépend de sa propre cellule.",
    errUnknown: "Erreur de formule inconnue.",
  },
} as const
type UiKey = keyof (typeof I18N)["en"]
const configLang = useConfigLang()
const lang = computed(() => props.lang ?? configLang.value)
const t = (key: UiKey): string => I18N[lang.value][key] ?? I18N.en[key]
const fmt = (key: UiKey, params: Record<string, string | number>) =>
  String(t(key)).replace(/\{([a-z]+)\}/g, (_m, k: string) => String(params[k] ?? ""))
const sheetName = (n: number) => fmt("sheet", {}) + " " + n

const emit = defineEmits<{
  "update:rows": [value: Record<string, any>[]]
  "update:selected": [value: QSpreadsheetSelection | null]
  "update:columns": [value: QSpreadsheetColumn[]]
  "update:sheets": [value: QSpreadsheetSheet[]]
  "cell-click": [payload: { row: number; column: string; value: any }]
  "cell-change": [payload: { row: number; column: string; oldValue: any; newValue: any; rows: Record<string, any>[] }]
  "cell-edit-start": [payload: { row: number; column: string }]
  "cell-edit-end": [payload: { row: number; column: string; canceled: boolean }]
  /**
   * Fichiers choisis dans une cellule `attachment`. `files` = fichiers **ajoutés**
   * (à uploader), `attachments` = état complet de la cellule, `rejected` = refusés
   * (type / taille / quota). Les `QSpreadsheetAttachment` ne portent **pas** le `File`.
   */
  "files": [payload: {
    row: number
    column: string
    rowIndex: number
    files: File[]
    attachments: QSpreadsheetAttachment[]
    rejected: { file: File; reason: "type" | "size" | "count" }[]
  }]
  /**
   * Clic sur un fichier joint : à l'app d'ouvrir son aperçu (modal, visionneuse PDF…).
   * Rien n'est ouvert par le composant — on fournit la cellule **et** la ligne complète.
   */
  "attachment-click": [payload: {
    /** Index de la ligne */
    row: number
    /** Nom de la colonne */
    column: string
    /** Fichier cliqué */
    attachment: QSpreadsheetAttachment
    /** Tous les fichiers de la cellule */
    attachments: QSpreadsheetAttachment[]
    /** Valeur brute de la cellule */
    value: any
    /** Toute la ligne (toutes les colonnes) */
    rowData: Record<string, any>
    event: MouseEvent
  }]
  "selection-change": [value: QSpreadsheetSelection | null]
  "structure-change": [payload: { rows: Record<string, any>[]; columns: QSpreadsheetColumn[]; reason: string }]
  "prefill": [payload: { count: number; mode: "auto" | "manual" }]
  "update:dirty": [value: boolean]
  "update:changes": [value: QSpreadsheetChanges]
  "update:page": [value: number]
  /**
   * Changement de page — c'est ici que l'app **charge** les données de la page demandée.
   * `offset` = index global de la première ligne de la nouvelle page (0-based).
   */
  "page-change": [payload: {
    page: number
    previousPage: number
    pageSize: number
    offset: number
    totalRows: number
    pageCount: number
  }]
  /**
   * Une **erreur de formule** vient d'apparaître (ou a changé) dans la grille : le canal
   * pour journaliser / remonter les `#DIV/0!`, `#NAME?`, `#ERROR!`… avec leur contexte
   * complet (cellule, référence A1, formule source, ligne de données).
   *
   * Émise **une fois par erreur** : au montage pour les erreurs déjà présentes, puis à
   * chaque erreur nouvelle — jamais en boucle à chaque recalcul. L'état complet à tout
   * moment : `getFormulaErrors()`.
   */
  "error": [payload: QSpreadsheetFormulaError]
  /**
   * La **mise en forme / disposition** de la feuille a changé : largeur de colonne,
   * hauteur de ligne, format de cellule, règle conditionnelle, fusion, filtre, ligne ou
   * colonne masquée. Le payload est exactement `getLayout()` — à persister tel quel
   * (localStorage, API) puis à rejouer avec `applyLayout()`.
   *
   * Les glissers (largeur/hauteur) sont **regroupés** (~120 ms) : un redimensionnement
   * n'émet qu'un événement, à la fin du geste.
   */
  "layout-change": [layout: QSpreadsheetLayout]
  /**
   * Mise en forme courante — c'est l'événement de `v-model:layout`. Émis en même temps que
   * `layout-change`, **sauf** quand le changement vient de la prop `layout` (pas d'écho).
   */
  "update:layout": [layout: QSpreadsheetLayout]
}>()

// ─── Taille des cellules (`sizeCell`) ───
// Une seule échelle pilote tout : hauteur de ligne → largeur de colonne par défaut
// (ratio 5:1) → police des cellules. `rowHeight` / `defaultColWidth` restent prioritaires
// s'ils sont fournis (API historique).
const cellHeightPx = computed(() => props.rowHeight ?? cellSizePx(props.sizeCell))
const cellWidthPx = computed(() => props.defaultColWidth ?? cellWidthFor(cellHeightPx.value))
const cellFontPx = computed(() => cellFontFor(cellHeightPx.value))
/** En-têtes accordés aux cellules (hauteur, gouttière, polices) */
const headerMetrics = computed(() => headerMetricsFor(cellHeightPx.value))

/** Variables CSS de la grille (police des cellules + hauteur de repli) */
const cellSizeStyle = computed(() => ({
  "--q-spreadsheet-font": `${cellFontPx.value}px`,
  "--q-spreadsheet-row-height": `${cellHeightPx.value}px`,
  // En-têtes : mêmes proportions que les cellules
  "--q-spreadsheet-head-height": `${headerMetrics.value.height}px`,
  "--q-spreadsheet-head-font": `${headerMetrics.value.labelFont}px`,
  "--q-spreadsheet-head-letter-font": `${headerMetrics.value.letterFont}px`,
  "--q-spreadsheet-row-font": `${headerMetrics.value.rowFont}px`,
  "--q-spreadsheet-gutter-width": `${headerMetrics.value.gutter}px`,
}))

// ─── Clés de ligne (`_key`) ───
/**
 * Propriété injectée automatiquement sur chaque ligne : une clé stable (uuid) qui
 * sert d'identité (suivre une ligne après un tri, `:key` côté parent, diff…).
 * Elle résiste aux copies internes (`{ ...row }`), aux snapshots undo/redo et à
 * `toJSON()` / `loadDocument()`. Le CSV et le presse-papiers ne l'exportent pas
 * (ils n'itèrent que sur les colonnes déclarées).
 */
const ROW_KEY = DEFAULT_ROW_KEY

/**
 * Le suivi des modifications ne « rebase » qu'**après le montage** : les watchers de props
 * tournent avant eux (`immediate`) et n'ont pas encore de référence à comparer.
 */
let trackReady = false

/** uuid v4 si le contexte le permet, sinon repli horodaté (SSR, http non sécurisé…) */
const newRowKey = (): string => {
  const c = typeof globalThis !== "undefined" ? (globalThis.crypto as Crypto | undefined) : undefined
  if (typeof c?.randomUUID === "function") return c.randomUUID()
  return `row-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Injecte `_key` (mutatif) uniquement sur les lignes qui n'en ont pas.
 * Une clé DÉJÀ PRÉSENTE est toujours conservée, quelle que soit sa valeur
 * (string, nombre, uuid ou non) : l'injection ne s'applique qu'à
 * `undefined` / `null` / chaîne vide. Aucune réécriture, aucun dédoublonnage.
 */
const ensureRowKeys = (rows: Record<string, any>[] | undefined) => {
  if (!Array.isArray(rows)) return
  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    const current = row[ROW_KEY]
    if (current === undefined || current === null || current === "") row[ROW_KEY] = newRowKey()
  }
}

// ─── Données internes (copie éditable des rows) ───
// Préremplissage : tant que `false`, toute application auto est ignorée (avant montage).
let prefillReady = false
// Colonnes calculées (`autoFormula`) : tant que `false`, aucune écriture — en SSR le document
// doit être rendu tel qu'il est reçu (mêmes règles que `prefillReady`). Déclaré **avant** le
// watcher de `rows` (qui appelle `applyAutoFormula`) pour éviter la zone morte temporelle.
let autoFormulaReady = false
const state = ref<Record<string, any>[]>([])
watch(
  () => props.rows,
  (v) => {
    if (v && v !== state.value) {
      // Les clés sont injectées sur les objets reçus PUIS recopiées : parent et
      // état interne partagent les mêmes `_key`.
      ensureRowKeys(v)
      state.value = v.map((r) => ({ ...r }))
      // Lignes **externes** (nouveau document) → nouvelle référence de comparaison
      if (trackReady) acceptChanges()
      // Nouveau document → applique les défauts sur les cellules vides.
      autoPrefill()
      // … puis les formules de colonne (sur les lignes complètes mais sans formule)
      applyAutoFormula()
    }
  },
  { immediate: true },
)
const pushRows = (next: Record<string, any>[]) => {
  state.value = next
  emit("update:rows", next)
}

// ─── Pagination (distante) ───
// `rows` contient **la page courante** : le tableau ne découpe rien lui-même (les index
// internes — sélection, édition, historique — restent locaux à la page). La numérotation
// des lignes et le pager sont décalés de `rowOffset`.
const pageSizeN = computed(() => Math.max(0, Math.trunc(props.pageSize || 0)))
const paginationOn = computed(() => pageSizeN.value > 0)

/** Total de lignes, toutes pages : `totalRows` (distant) sinon les lignes fournies */
const totalRowsN = computed(() =>
  props.totalRows && props.totalRows > 0 ? props.totalRows : state.value.length,
)

/** Page interne : repli quand `page` n'est pas lié (`v-model:page` absent) */
const localPage = ref(1)

const pageState = computed(() =>
  pageInfo({
    page: props.page ?? localPage.value,
    pageSize: pageSizeN.value,
    total: totalRowsN.value,
    loaded: state.value.length,
  }),
)

/** Page affichée (bornée au nombre de pages) */
const currentPage = computed(() => pageState.value.page)
const pageCount = computed(() => pageState.value.pageCount)
/** Décalage global de la première ligne affichée — sert à la numérotation */
const rowOffset = computed(() => pageState.value.offset)

const numberFormat = computed(() => new Intl.NumberFormat(lang.value))
const pageRangeLabel = computed(() => {
  if (!paginationOn.value) return ""
  const { from, to } = pageState.value
  const nf = numberFormat.value
  return fmt("pageRange", { from: nf.format(from), to: nf.format(to), total: nf.format(totalRowsN.value) })
})
const pageLabel = computed(() =>
  fmt("pageLabel", { page: currentPage.value, count: pageCount.value }),
)

/** Navigation : met à jour l'état interne (repli), émet `update:page` + `page-change` */
const goPage = (next: number) => {
  if (!paginationOn.value) return
  const target = Math.min(Math.max(1, Math.trunc(next)), pageCount.value)
  const previous = currentPage.value
  localPage.value = target
  if (target === previous) return
  emit("update:page", target)
  emit("page-change", {
    page: target,
    previousPage: previous,
    pageSize: pageSizeN.value,
    offset: (target - 1) * pageSizeN.value,
    totalRows: totalRowsN.value,
    pageCount: pageCount.value,
  })
}

// La pagination est **distante** : des lignes au-delà de `pageSize` signifient que l'app
// n'a pas découpé. On le signale plutôt que de tronquer silencieusement.
if (typeof document !== "undefined") {
  watch(
    [paginationOn, pageSizeN, () => state.value.length],
    () => {
      if (!paginationOn.value || state.value.length <= pageSizeN.value) return
      console.warn(
        `[dnax/ui] QSpreadsheet : ${state.value.length} lignes pour pageSize=${pageSizeN.value}. ` +
          "La pagination est distante : passez seulement la page courante (`rows`) et `total-rows`.",
      )
    },
    { immediate: true },
  )
}

// ─── Colonnes internes ───
const cols = ref<QSpreadsheetColumn[]>([])
watch(
  () => props.columns,
  (v) => {
    if (v && v !== cols.value) {
      cols.value = v.map((c) => ({ ...c }))
      // Colonnes **externes** (nouveau schéma) → nouvelle référence de comparaison
      if (trackReady) acceptChanges()
      // Les zones de `prefill` dépendent des noms de colonnes → (re)applique.
      autoPrefill()
      applyAutoFormula()
    }
  },
  { immediate: true },
)
const pushCols = (next: QSpreadsheetColumn[]) => {
  cols.value = next
  emit("update:columns", next)
}

// ─── Limites de lignes (`minRows` / `maxRows`) ───
/** Peut-on encore ajouter une ligne ? (bouton « + », insertion au curseur) */
const canAddRow = computed(() => canAddRows(state.value.length, 1, props.maxRows))
/** Peut-on retirer au moins une ligne ? (plancher `minRows`) */
const canRemoveRow = computed(() => canRemoveRows(state.value.length, 1, props.minRows))

const colIndex = (name: string) => cols.value.findIndex((c) => c.name === name)
const colNameAt = (i: number) => cols.value[i]?.name ?? ""
const colOf = (name: string) => cols.value.find((c) => c.name === name)

// ─── Cellules à choix (select = une valeur, multiselect = un tableau de valeurs) ───
/**
 * Options d'une colonne, **normalisées une seule fois** vers `{ value, label, color? }` —
 * `optionLabel` / `optionValue` y sont appliqués (défauts `"label"` / `"value"`). C'est ce qui
 * garantit que badge, info-bulle, éditeur, tri, filtre et copie/CSV lisent tous la même forme :
 * un accesseur oublié quelque part donnerait un badge `_id` et un tooltip « Ada ».
 * Mémoïsé par nom de colonne (le cache vit dans l'instance du composant).
 */
const optionsCache = new Map<
  string,
  { opts: QSpreadsheetCellOption[]; options: unknown; label: unknown; value: unknown }
>()
const cellOptionsOf = (col: QSpreadsheetColumn | undefined): QSpreadsheetCellOption[] => {
  if (!col) return []
  const hit = optionsCache.get(col.name)
  if (
    hit &&
    hit.options === col.options &&
    hit.label === col.optionLabel &&
    hit.value === col.optionValue
  ) {
    return hit.opts
  }
  const opts = normalizeCellOptions(col.options, col.optionLabel, col.optionValue)
  optionsCache.set(col.name, {
    opts,
    options: col.options,
    label: col.optionLabel,
    value: col.optionValue,
  })
  return opts
}

/**
 * Valeurs d'une cellule à choix multiples, toujours sous forme de liste : un tableau est
 * repris tel quel, une valeur nue (`null`, `"it"`…) devient `[valeur]` (ou `[]` si vide).
 * C'est ce qui permet de lire indifféremment un `select` (scalaire) et un `multiselect`.
 */
const multiValues = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw
  return isBlankValue(raw) ? [] : [raw]
}

/** Libellés d'une cellule à choix multiples (le `value` brut si l'option est inconnue) */
const multiLabels = (col: QSpreadsheetColumn | undefined, raw: any): string[] =>
  multiValues(raw).map((v) => {
    const opt = cellOptionsOf(col).find((o) => o.value === v)
    return String(opt?.label ?? v)
  })

/**
 * Texte d'une cellule `select` / `multiselect` : les **libellés** (jamais le `value`
 * stocké), pour la copie, le CSV, la recherche, le filtre et les info-bulles.
 */
const choiceText = (col: QSpreadsheetColumn | undefined, raw: any): string => {
  if (col?.type === "multiselect") return multiLabels(col, raw).join(", ")
  if (isBlankValue(raw)) return ""
  if (col?.type === "select") {
    const opt = cellOptionsOf(col).find((o) => o.value === raw)
    if (opt?.label !== undefined) return String(opt.label)
  }
  return String(raw)
}

// ─── Sélection (ancre + plage) ───
const sel = ref<QSpreadsheetSelection | null>(null)
// `immediate` : une cellule **présélectionnée** (`:selected`) doit être active dès le premier
// rendu (SSR compris) — sans ça, elle était ignorée jusqu'au premier changement de prop.
watch(
  () => props.selected,
  (v) => {
    if (v !== sel.value) sel.value = v ? { ...v } : null
  },
  { deep: true, immediate: true },
)
const setSel = (s: QSpreadsheetSelection | null) => {
  sel.value = s
  emit("update:selected", s)
  emit("selection-change", s)
}

const inSelection = (row: number, column: string) => {
  const s = sel.value
  if (!s) return false
  const r0 = Math.min(s.row, s.endRow)
  const r1 = Math.max(s.row, s.endRow)
  const ci = colIndex(column)
  const c0 = Math.min(colIndex(s.column), colIndex(s.endColumn))
  const c1 = Math.max(colIndex(s.column), colIndex(s.endColumn))
  return row >= r0 && row <= r1 && ci >= c0 && ci <= c1
}
const isActive = (row: number, column: string) => sel.value?.row === row && sel.value?.column === column

const selRect = computed(() => {
  const s = sel.value
  if (!s) return null
  const c0 = colIndex(s.column)
  const c1 = colIndex(s.endColumn)
  if (c0 === -1 || c1 === -1) return null
  return {
    r0: Math.min(s.row, s.endRow),
    r1: Math.max(s.row, s.endRow),
    c0: Math.min(c0, c1),
    c1: Math.max(c0, c1),
  }
})

const select = (row: number, column: string, extend = false) => {
  if (!cols.value.length) return
  row = Math.max(0, Math.min(state.value.length - 1, row))
  ensureRowVisible(row)
  const s = sel.value
  if (extend && s) {
    setSel({ ...s, endRow: row, endColumn: column })
  } else {
    setSel({ row, column, endRow: row, endColumn: column })
  }
  if (pendingFocus.value) pendingFocus.value.col = column
  nextTick(() => {
    focusCell(row, column)
    positionEditor()
  })
}

const moveSelection = (dr: number, dc: number, extend = false) => {
  if (!sel.value || !cols.value.length) return
  const { row, column } = sel.value
  const ci = colIndex(column)
  let nr = Math.max(0, Math.min(state.value.length - 1, row + dr))
  // Filtre actif : saute les lignes masquées lors des déplacements verticaux
  if (dr !== 0 && hasActiveFilters.value) {
    const dir = dr > 0 ? 1 : -1
    while (nr >= 0 && nr < state.value.length && !isRowVisible(nr)) nr += dir
    nr = Math.max(0, Math.min(state.value.length - 1, nr))
  }
  let nc = Math.max(0, Math.min(cols.value.length - 1, ci + dc))
  // Colonnes masquées : sautées en horizontal
  if (dc !== 0) {
    const dir = dc > 0 ? 1 : -1
    while (nc >= 0 && nc < cols.value.length && isColHiddenName(cols.value[nc]!.name))
      nc += dir
    nc = Math.max(0, Math.min(cols.value.length - 1, nc))
  }
  select(nr, colNameAt(nc), extend)
}

const escAttr = (s: string) => String(s).replace(/"/g, '\\"')
const scrollEl = ref<HTMLElement | null>(null)
const rootEl = ref<HTMLElement | null>(null)
/** Racine du composant (pour distinguer un clic intérieur d'un clic extérieur) */
const rootRef = ref<HTMLElement | null>(null)
const setGridRef = (el: unknown) => {
  rootEl.value = (el as HTMLElement) ?? null
  scrollEl.value = (el as HTMLElement) ?? null
}
const focusCell = (row: number, column: string) => {
  const td = scrollEl.value?.querySelector<HTMLElement>(
    `td[data-row="${row}"][data-col="${escAttr(column)}"]`,
  )
  if (!td) {
    rootEl.value?.focus({ preventScroll: true })
    return
  }
  // Révèle la cellule DANS le viewport uniquement (jamais la page) :
  // on défile le conteneur interne si besoin, puis on focus sans scroll natif.
  const sc = scrollEl.value!
  const sr = sc.getBoundingClientRect()
  const tr = td.getBoundingClientRect()
  const topOffset = headH.value ?? 0 // barre d'en-tête sticky
  const innerTop = tr.top - sr.top + sc.scrollTop
  const innerBottom = innerTop + tr.height
  let target: number | null = null
  if (innerTop < sc.scrollTop + topOffset) target = innerTop - topOffset
  else if (innerBottom > sc.scrollTop + sc.clientHeight) {
    target = innerBottom - sc.clientHeight
  }
  if (target !== null) {
    sc.scrollTop = Math.max(0, target)
    updateRange()
  }
  td.focus({ preventScroll: true })
}

// ─── Formules A1 (évaluation mémorisée, cycle-safe) ───
// Une valeur de cellule qui commence par "=" est une formule :
//   =B2*C2, =SUM(D2:D5), =IF(A2>10,"big","small"), $B$2 (absolue)
const cellValue = (row: number, column: string) => state.value[row]?.[column]

const isFormulaRaw = (v: any) => typeof v === "string" && v.trim().startsWith("=")

const evaluated = computed<FormulaValue[][]>(() => {
  const rows = state.value
  const memo = new Map<string, FormulaValue>()
  const visiting = new Set<string>()

  const get = (r: number, c: number): FormulaValue => {
    const key = r + ":" + c
    if (memo.has(key)) return memo.get(key)!
    if (visiting.has(key)) return new FormulaError("#CYCLE!", "Circular reference — the cell depends on itself")
    const row = rows[r]
    const col = cols.value[c]
    if (!row || !col) return new FormulaError("#REF!", "Cell outside the grid")
    const raw = row[col.name]
    if (raw === null || raw === undefined || raw === "") {
      memo.set(key, null)
      return null
    }
    let val: FormulaValue = raw as FormulaValue
    if (isFormulaRaw(raw)) {
      visiting.add(key)
      val = evaluateFormula(raw, {
        row: r,
        resolveField: (name) => {
          const i = colIndex(name)
          return i === -1 ? undefined : get(r, i)
        },
        resolveCell: (rr, cc) => get(rr, cc),
      })
      visiting.delete(key)
    }
    memo.set(key, val)
    return val
  }

  const out: FormulaValue[][] = []
  for (let r = 0; r < rows.length; r++) {
    const line: FormulaValue[] = []
    for (let c = 0; c < cols.value.length; c++) line.push(get(r, c))
    out.push(line)
  }
  return out
})

/** Valeur affichable d'une cellule (formule évaluée, sinon valeur brute) */
const evalAt = (row: number, column: string): FormulaValue | undefined => {
  const ci = colIndex(column)
  if (ci === -1) return undefined
  return evaluated.value[row]?.[ci]
}

const isErrorCell = (row: number, column: string): boolean =>
  isError(evalAt(row, column))

const cellText = (row: number, column: string): string => {
  const col = colOf(column)
  const ev = evalAt(row, column)
  if (isError(ev)) return ev.toString()
  if (col?.type === "select" || col?.type === "multiselect") return "" // rendu via badge / label
  // Fichiers joints : le texte « utile » (recherche, copie, CSV, formule) = les noms
  if (col?.type === "attachment") return attachmentsOf(ev).map((att) => att.name).join(", ")
  let out: any = ev === null || ev === undefined ? "" : ev
  // Apostrophe littérale (paste values) : affichée sans le préfixe
  if (typeof out === "string" && out.startsWith("'")) out = out.slice(1)
  // Heure : toujours `HH:MM` à l'affichage (données importées ou anciennes comprises)
  if (col?.type === "time" && typeof out === "string") out = normalizeTime(out) ?? out
  if (col?.format && out !== "") out = col.format(out, state.value[row] ?? {})
  if (out === null || out === undefined || out === "") return ""
  return String(out)
}

const cellTitle = (row: number, column: string): string | undefined => {
  const col = colOf(column)
  const v = state.value[row]?.[column]
  if (isFormulaRaw(v)) return String(v)
  if (col?.type === "select" || col?.type === "multiselect") {
    // `label` peut être un nombre → `:title` attend une string ; liste → libellés joints
    const text = choiceText(col, v)
    return text === "" ? undefined : text
  }
  if (col?.type === "attachment") {
    const list = attachmentsOf(v)
    return list.length ? list.map((att) => attachmentTitle(att)).join("\n") : undefined
  }
  // Texte multi-lignes : l'infobulle native donne tout le contenu (la cellule, elle, est repliée)
  if (col?.type === "textarea") {
    const text = cellText(row, column)
    return text === "" ? undefined : text
  }
  return undefined
}

/** Verrous de `lockedRanges`, traduits en rectangles d'index (noms de colonnes résolus). */
const lockRectsResolved = computed(() => lockRects(props.lockedRanges, colIndex))

/**
 * La cellule est-elle **verrouillée** ? Une seule porte pour toutes les mutations : props
 * globales (`readonly` / `disable`), colonne `editable: false`, prédicat `cellReadonly(val, row)`
 * et verrous `lockedRanges`. S'applique **même à une cellule vide** (il n'y a rien à effacer,
 * mais on ne peut pas y écrire) — verrouiller n'est pas effacer.
 */
const isCellLocked = (row: number, column: string): boolean => {
  if (props.readonly || props.disable) return true
  const col = colOf(column)
  if (!col) return false
  if (col.editable === false) return true
  const rowData = state.value[row] ?? {}
  if (col.cellReadonly?.(rowData[column], rowData, row)) return true
  const ci = colIndex(column)
  if (ci === -1) return false
  return lockRectsResolved.value.some((z) => inLockRect(z, row, ci))
}

const cellClasses = (row: number, column: string) => {
  const col = colOf(column)
  const v = state.value[row]?.[column]
  return cn(
    "q-spreadsheet__cell",
    col?.align === "center" && "q-spreadsheet__cell--center",
    col?.align === "right" && "q-spreadsheet__cell--right",
    col?.type === "number" && "q-spreadsheet__cell--number",
    col?.type === "integer" && "q-spreadsheet__cell--number",
    col?.cellClass?.(v, state.value[row] ?? {}),
    isErrorCell(row, column) && "q-spreadsheet__cell--error",
    // Code généré (`type: "random"`) : monospace pour aligner les caractères
    col?.type === "random" && "q-spreadsheet__cell--random",
    // Texte multi-lignes : replié sur une ligne ; cliquable en lecture seule → dialogue
    col?.type === "textarea" && "q-spreadsheet__cell--textarea",
    col?.type === "textarea" &&
      isCellLocked(row, column) &&
      "q-spreadsheet__cell--textarea-preview",
    inSelection(row, column) && !isActive(row, column) && "q-spreadsheet__cell--in-range",
    isActive(row, column) && "q-spreadsheet__cell--active",
    editing.value?.row === row && editing.value?.column === column && "q-spreadsheet__cell--editing",
    props.readonly && "q-spreadsheet__cell--readonly",
    // Verrou **ciblé** (colonne, prédicat, plage) : affordance visuelle. Le verrou global
    // (`readonly` / `disable`) n'ajoute rien — hacher toute la grille serait illisible.
    isCellLocked(row, column) && !props.readonly && !props.disable && "q-spreadsheet__cell--locked",
  )
}

const cellStyle = (row: number, column: string) => {
  const col = colOf(column)
  const v = state.value[row]?.[column]
  const bg = col?.cellBackground?.(v, state.value[row] ?? {})
  return bg ? { backgroundColor: bg } : undefined
}

// ─── Édition ───
const editing = ref<{ row: number; column: string } | null>(null)
const draft = ref("")
const editorEl = ref<HTMLElement | null>(null)
const editInputEl = ref<HTMLInputElement | null>(null)
const editAreaEl = ref<HTMLTextAreaElement | null>(null)
const editorStyle = ref<Record<string, string>>({})

const columnOf = (name: string) => colOf(name)

/** L'éditeur bascule en textarea monospace dès que le draft est une formule (=…) */
const editingIsFormula = computed(() => {
  if (!editing.value) return false
  const col = colOf(editing.value.column)
  if (!col || col.type === "boolean" || col.type === "select" || col.type === "multiselect")
    return false
  return String(draft.value ?? "").trim().startsWith("=")
})
/** Colonne `select` (choix unique) en cours d'édition */
const editingIsSelect = computed(() => {
  const col = editing.value ? colOf(editing.value.column) : undefined
  return col?.type === "select"
})
/** Colonne `multiselect` (choix multiples) en cours d'édition */
const editingIsMulti = computed(() => {
  const col = editing.value ? colOf(editing.value.column) : undefined
  return col?.type === "multiselect"
})
/** Colonne `textarea` (texte multi-lignes) en cours d'édition */
const editingIsTextarea = computed(() => {
  const col = editing.value ? colOf(editing.value.column) : undefined
  return col?.type === "textarea"
})
/** L'éditeur est un `<textarea>` : formule **ou** colonne `textarea` */
const editingIsArea = computed(() => editingIsFormula.value || editingIsTextarea.value)
/** L'une ou l'autre des colonnes à choix : panneau d'options, flèches, recherche */
const editingIsChoice = computed(() => editingIsSelect.value || editingIsMulti.value)
const draftLines = computed(() =>
  Math.min(5, Math.max(1, String(draft.value ?? "").split("\n").length)),
)
/** Lignes de l'éditeur : le contenu et `column.textarea.rows` pilotent la hauteur */
const editorRows = computed(() => {
  if (!editingIsTextarea.value) return draftLines.value
  const col = editing.value ? colOf(editing.value.column) : undefined
  return textareaRows(col?.textarea?.rows, draft.value)
})

const editorInputType = computed(() => {
  const col = editing.value ? colOf(editing.value.column) : undefined
  switch (col?.type) {
    case "email":
      return "email"
    case "url":
      return "url"
    case "date":
      return "date"
    case "datetime":
      return "datetime-local"
    case "time":
      return "time"
    default:
      // PAS de `type="number"` pour number/integer : (1) le navigateur refuse
      // `=` (formule) ou un "-" isolé dans un input number, (2) `v-model` sur
      // input[type=number] **caste la valeur en Number** → le brouillon n'était
      // plus une string et tous les `.trim()` / `.split()` dessus explosaient.
      // Le clavier numérique mobile est assuré par `inputmode` (`editorInputMode`).
      return "text"
  }
})

/** Équivalent mobile de `type="number"` : clavier décimal / numérique sans cast */
const editorInputMode = computed(() => {
  const col = editing.value ? colOf(editing.value.column) : undefined
  if (col?.type === "number") return "decimal"
  if (col?.type === "integer") return "numeric"
  // `random` en chiffres : clavier numérique (la valeur reste une **chaîne** : zéros de tête)
  if (col?.type === "random" && (col.random?.charset ?? "alphanumeric") === "number") return "numeric"
  return undefined
})

const startEdit = (row: number, column: string, initial?: string) => {
  if (props.loading) return
  const col = colOf(column)
  if (isCellLocked(row, column) || col?.type === "boolean") return
  // Corriger une formule en erreur : le panneau de détail (clic simple) n'a rien à faire
  // devant l'éditeur.
  closeError()
  // Fichier joint : pas d'éditeur texte — Entrée / double-clic ouvrent le sélecteur
  // (une simple frappe de caractère ne doit **pas** déclencher de boîte de dialogue)
  if (col?.type === "attachment") {
    if (initial === undefined) openAttachments(row, column)
    return
  }
  const raw = state.value[row]?.[column]
  if (col?.type === "select") {
    const opt = cellOptionsOf(col).find((o) => o.value === raw)
    // `label` peut être un nombre (options numériques) : `draft` alimente un
    // <input>/<textarea> et sert à `.trim()` / `.toLowerCase()` → toujours une string.
    draft.value = String(initial ?? opt?.label ?? "")
  } else if (col?.type === "multiselect") {
    // Le champ fait office de **recherche** : vide à l'ouverture (toutes les options
    // visibles, les valeurs courantes cochées), ou le caractère tapé pour filtrer direct.
    draft.value = String(initial ?? "")
  } else {
    let rawStr = String(raw ?? "")
    if (rawStr.startsWith("'")) rawStr = rawStr.slice(1)
    // Heure : l'input natif n'accepte que `HH:MM` — on normalise dès l'ouverture
    if (col?.type === "time") rawStr = normalizeTime(rawStr) ?? rawStr
    draft.value = String(initial ?? rawStr)
  }
  editing.value = { row, column }
  emit("cell-edit-start", { row, column })
  nextTick(positionEditor)
}

const positionEditor = () => {
  if (!editing.value || !scrollEl.value) return
  const td = scrollEl.value.querySelector<HTMLElement>(
    `td[data-row="${editing.value.row}"][data-col="${escAttr(editing.value.column)}"]`,
  )
  if (!td) return
  const sc = scrollEl.value.getBoundingClientRect()
  const tr = td.getBoundingClientRect()
  const left = tr.left - sc.left + scrollEl.value.scrollLeft
  const top = tr.top - sc.top + scrollEl.value.scrollTop
  // Une formule élargit l'éditeur (monospace ≈ 7.6px/car), sans dépasser le bord droit ;
  // un `textarea` s'ouvre plus large que la cellule (min 280px) pour écrire confortablement.
  const maxW = sc.width - (tr.left - sc.left) - 4
  const ideal = editingIsFormula.value
    ? Math.min(480, Math.max(220, String(draft.value ?? "").length * 7.6 + 30))
    : editingIsTextarea.value
      ? Math.min(480, Math.max(tr.width, 280))
      : tr.width
  const width = Math.min(maxW, Math.max(tr.width, ideal))
  editorStyle.value = {
    left: left + "px",
    top: top + "px",
    width: width + "px",
    minHeight: tr.height + "px",
  }
  nextTick(() => {
    const el = editingIsArea.value ? editAreaEl.value : editInputEl.value
    el?.focus({ preventScroll: true })
    if (!editingIsChoice.value) el?.select()
  })
}

// Quand le draft devient une formule (=…), l'éditeur input → textarea : refocus
watch(editingIsArea, () => {
  if (!editing.value) return
  nextTick(() => {
    const el = editingIsArea.value ? editAreaEl.value : editInputEl.value
    el?.focus({ preventScroll: true })
  })
})

const cancelEdit = () => {
  if (!editing.value) return
  const cell = { ...editing.value }
  editing.value = null
  emit("cell-edit-end", { ...cell, canceled: true })
  nextTick(() => focusCell(cell.row, cell.column))
}

const coerceValue = (col: QSpreadsheetColumn | undefined, text: unknown, old: any) => {
  // `text` peut arriver brut (nombre, booléen…) : on normalise une fois pour toutes
  const raw = String(text ?? "")
  const t = raw.trim()
  if (t === "") return null
  // Fichier joint : jamais cohérent depuis du texte (saisie, collage, import) → on garde
  if (col?.type === "attachment") return old
  // Formule A1 : conservée brute dans la cellule (booléen/choix exclus) —
  // `t` (déjà trimé) évite qu'un `"  =…"` ne soit traité comme une formule par
  // `isFormulaRaw` tout en échouant au parsing du moteur.
  if (t.startsWith("=")) {
    if (col?.type === "boolean" || col?.type === "select" || col?.type === "multiselect")
      return old
    return t
  }
  if (col?.type === "number") {
    const n = Number(raw)
    return Number.isNaN(n) ? old : n
  }
  if (col?.type === "integer") {
    const n = Number(raw)
    return Number.isNaN(n) ? old : Math.trunc(n)
  }
  if (col?.type === "boolean") {
    return raw === "true" ? true : raw === "false" ? false : old
  }
  if (col?.type === "time") {
    // Heure valide → `HH:MM` (`HH:MM:SS` si les secondes sont non nulles) ; invalide → ancienne
    const time = normalizeTime(raw)
    return time === undefined ? old : time
  }
  if (col?.type === "select") {
    const opt = cellOptionsOf(col).find(
      (o) => String(o.label ?? "") === raw || String(o.value) === raw,
    )
    return opt ? opt.value : old
  }
  // `multiselect` : collage / saisie « a, b » → tableau de valeurs d'option
  if (col?.type === "multiselect") {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s !== "")
    if (!parts.length) return null
    return parts.map((part) => {
      const opt = cellOptionsOf(col).find(
        (o) => String(o.label ?? "") === part || String(o.value) === part,
      )
      return opt ? opt.value : part
    })
  }
  return raw
}

const commitEdit = async (options: { focus?: boolean } = {}) => {
  if (!editing.value) return
  const { row, column } = editing.value
  const col = colOf(column)
  const old = state.value[row]?.[column]
  const text = draft.value
  // `multiselect` : la valeur est posée au fil des cases à cocher (le champ n'est
  // qu'une recherche) — on ne la réécrit donc pas au moment de fermer l'éditeur.
  const next = col?.type === "multiselect" ? old : coerceValue(col, text, old)
  editing.value = null
  emit("cell-edit-end", { row, column, canceled: false })
  // Le focus n'est **pas** restauré par défaut : un `blur` (clic hors de la grille)
  // ne doit pas voler le focus à l'élément cliqué. Seuls les appels internes qui le
  // demandent explicitement (`pickOption`) le font.
  if (options.focus) nextTick(() => focusCell(row, column))
  if (next !== old) await validateAndSet(row, column, old, next)
}

const setCellValue = (row: number, column: string, old: any, next: any) => {
  const nextRow = { ...state.value[row], [column]: next }
  const nextRows = [...state.value]
  nextRows[row] = nextRow
  pushRows(nextRows)
  // Colonne calculée : la cellule de formule vide de **cette** ligne se remplit dès que ses
  // références le sont — `rows` transmis ci-dessous inclut donc le résultat.
  applyAutoFormula(row)
  emit("cell-change", { row, column, oldValue: old, newValue: next, rows: state.value })
}

const clearCell = (row: number, column: string) => {
  if (isCellLocked(row, column)) return
  const old = state.value[row]?.[column]
  if (isBlankValue(old) || (Array.isArray(old) && old.length === 0)) return
  pushHistory()
  setCellValue(row, column, old, null)
}

const toggleBoolean = (row: number, column: string) => {
  if (isCellLocked(row, column)) return
  const old = !!state.value[row]?.[column]
  pushHistory()
  setCellValue(row, column, old, !old)
}

// ─── Fichiers joints (type `attachment`) ───
/**
 * Valeur d'une cellule `attachment` → tableau typé. La **normalisation** (tableau,
 * fichier seul, entrées invalides ignorées) vit dans `lib/fileList.ts`, testée.
 */
const attachmentsOf = (value: unknown): QSpreadsheetAttachment[] =>
  fileAttachmentsOf(value) as QSpreadsheetAttachment[]

const ATTACHMENT_ICONS: Record<FileIconKind, string> = {
  image: icons.fileImage,
  video: icons.fileVideo,
  audio: icons.fileAudio,
  archive: icons.fileArchive,
  spreadsheet: icons.fileSpreadsheet,
  code: icons.fileCode,
  file: icons.fileText,
}

const attachmentIcon = (att: QSpreadsheetAttachment) => ATTACHMENT_ICONS[fileIconKind(att)]

const attachmentTitle = (att: QSpreadsheetAttachment) =>
  `${att.name} — ${formatFileSize(att.size)}`

/** Object URLs créés par le composant (jamais une URL fournie par l'app) */
const localAttachmentUrls = new Set<string>()

const releaseAttachmentUrl = (url?: string) => {
  if (!url || !localAttachmentUrls.has(url)) return
  URL.revokeObjectURL(url)
  localAttachmentUrls.delete(url)
}

const attachInputEl = ref<HTMLInputElement | null>(null)
const attachTarget = ref<{ row: number; column: string } | null>(null)

/** Ouvre le sélecteur de fichiers d'une cellule (`accept` / `multiple` de la colonne) */
const openAttachments = (row: number, column: string) => {
  const col = colOf(column)
  if (!col || col.type !== "attachment" || isCellLocked(row, column)) return
  const input = attachInputEl.value
  if (!input) return
  attachTarget.value = { row, column }
  input.accept = col.accept ?? ""
  // `multiple` : explicite, ou déduit du quota (`maxFiles > 1`)
  input.multiple = col.multiple === true || (col.maxFiles ?? 0) > 1
  input.value = "" // permet de re-sélectionner le même fichier
  input.click()
}

const addAttachments = (row: number, column: string, incoming: File[]) => {
  const col = colOf(column)
  if (!col || col.type !== "attachment" || isCellLocked(row, column)) return
  const old = state.value[row]?.[column]
  const current = attachmentsOf(old)
  // Mono-fichier par défaut ; `multiple` (ou un quota > 1, ou un existant multiple)
  const multiple = col.multiple === true || current.length > 1 || (col.maxFiles ?? 0) > 1
  const maxFiles = col.maxFiles && col.maxFiles > 0 ? col.maxFiles : multiple ? 0 : 1

  const { accepted, rejected } = selectFiles(incoming, {
    accept: col.accept,
    maxSize: col.maxFileSize,
    maxFiles,
    // En mono-fichier le nouveau remplace l'ancien : il ne consomme pas de quota
    current: multiple ? current.length : 0,
  })

  if (accepted.length === 0) {
    if (rejected.length) {
      emit("files", { row, column, rowIndex: row, files: [], attachments: current, rejected })
    }
    return
  }

  const added: QSpreadsheetAttachment[] = accepted.map((file) => {
    const url =
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : undefined
    if (url) localAttachmentUrls.add(url)
    return { id: newRowKey(), name: file.name, size: file.size, type: file.type, url }
  })

  let next: QSpreadsheetAttachment[]
  if (multiple) {
    next = [...current, ...added]
  } else {
    // Remplacement : les object URLs de l'ancien fichier sont libérés
    for (const att of current) releaseAttachmentUrl(att.url)
    next = added.slice(0, 1)
  }

  pushHistory()
  setCellValue(row, column, old, next)
  emit("files", { row, column, rowIndex: row, files: accepted, attachments: next, rejected })
}

const removeAttachment = (row: number, column: string, id: string) => {
  if (isCellLocked(row, column)) return
  const old = state.value[row]?.[column]
  const current = attachmentsOf(old)
  const target = current.find((att) => att.id === id)
  if (!target) return
  releaseAttachmentUrl(target.url)
  const next = current.filter((att) => att.id !== id)
  pushHistory()
  setCellValue(row, column, old, next.length ? next : null)
}

const onAttachmentsChange = (e: Event) => {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = "" // permet de re-sélectionner le même fichier
  const target = attachTarget.value
  attachTarget.value = null
  if (!target || files.length === 0) return
  addAttachments(target.row, target.column, files)
}

/**
 * Clic sur une puce de fichier : le composant n'ouvre **rien** lui-même (il ne connaît pas
 * la visionneuse de l'app) — il émet `attachment-click` avec la cellule et la ligne
 * complète. Le clic sur le `×` (retrait) est stoppé et ne passe pas ici.
 */
const emitAttachmentClick = (
  row: number,
  column: string,
  attachment: QSpreadsheetAttachment,
  event: MouseEvent,
) => {
  const value = state.value[row]?.[column]
  emit("attachment-click", {
    row,
    column,
    attachment,
    attachments: attachmentsOf(value),
    value,
    rowData: state.value[row] ?? {},
    event,
  })
}

/** Démontage : libère les object URLs encore en vie (l'app garde les siens) */
onBeforeUnmount(() => {
  for (const url of [...localAttachmentUrls]) {
    URL.revokeObjectURL(url)
    localAttachmentUrls.delete(url)
  }
})

const clearSelection = () => {
  const rect = selRect.value
  if (!rect) return
  const changed: { row: number; column: string }[] = []
  for (let r = rect.r0; r <= rect.r1; r++) {
    for (let c = rect.c0; c <= rect.c1; c++) {
      const col = cols.value[c]
      if (!col || isCellLocked(r, col.name)) continue
      const v = state.value[r]?.[col.name]
      if (!isBlankValue(v) && !(Array.isArray(v) && v.length === 0)) {
        // Effacer une cellule `attachment` libère ses object URLs locales
        if (col.type === "attachment") {
          for (const att of attachmentsOf(v)) releaseAttachmentUrl(att.url)
        }
        changed.push({ row: r, column: col.name })
      }
    }
  }
  if (!changed.length) return
  pushHistory()
  for (const cell of changed)
    setCellValue(cell.row, cell.column, state.value[cell.row]?.[cell.column], null)
}

const selectRow = (row: number, extend = false) => {
  if (!cols.value.length || row < 0 || row >= state.value.length) return
  const s = sel.value
  if (extend && s) setSel({ ...s, endRow: row, endColumn: colNameAt(cols.value.length - 1) })
  else setSel({ row, column: colNameAt(0), endRow: row, endColumn: colNameAt(cols.value.length - 1) })
  nextTick(() => focusCell(row, colNameAt(0)))
}

const selectCol = (ci: number, extend = false) => {
  if (!state.value.length || !cols.value[ci]) return
  const name = colNameAt(ci)
  const last = state.value.length - 1
  const s = sel.value
  if (extend && s) setSel({ ...s, endRow: last, endColumn: name })
  else setSel({ row: 0, column: name, endRow: last, endColumn: name })
  nextTick(() => focusCell(0, name))
}

const selectAll = () => {
  if (!cols.value.length || !state.value.length) return
  setSel({
    row: 0,
    column: colNameAt(0),
    endRow: state.value.length - 1,
    endColumn: colNameAt(cols.value.length - 1),
  })
  nextTick(() => focusCell(0, colNameAt(0)))
}

const isFullSelection = computed(() => {
  if (!cols.value.length || !state.value.length) return false
  const rect = selRect.value
  if (!rect) return false
  return (
    rect.r0 === 0 &&
    rect.r1 === state.value.length - 1 &&
    rect.c0 === 0 &&
    rect.c1 === cols.value.length - 1
  )
})

// ─── Drag (sélection par glisser) ───
const isPointerDown = ref(false)
const onCellPointerDown = (row: number, column: string, e: PointerEvent) => {
  if (props.disable) return
  const mi = mergeInfoOf(row, colIndex(column))
  if (mi && !mi.owner) {
    const m = mergeOwner(row, colIndex(column))!
    row = m.r0
    column = colNameAt(m.c0)
  }
  isPointerDown.value = true
  select(row, column, e.shiftKey)
  emit("cell-click", { row, column, value: cellValue(row, column) })
}
const onCellPointerEnter = (row: number, column: string) => {
  if (props.disable || !isPointerDown.value) return
  const s = sel.value
  if (!s) return
  setSel({ ...s, endRow: row, endColumn: column })
}

// ─── Historique (undo / redo) ───
// Types **publics** définis dans le bloc `<script>` (réutilisés par `QSpreadsheetLayout`).
type CellFormat = QSpreadsheetCellFormat
interface Snapshot {
  rows: Record<string, any>[]
  cols: QSpreadsheetColumn[]
  formats: Record<string, CellFormat>
  rowHeights: Record<number, number>
  widths: Record<string, number | string>
  filters: Record<string, string[] | null>
  hiddenRows: number[]
  hiddenCols: string[]
  merges: MergeRange[]
  rules: CondRule[]
}
const history = createHistory<Snapshot>(100)
const takeSnapshot = (): Snapshot => ({
  rows: state.value.map((r) => ({ ...r })),
  cols: cols.value.map((c) => ({ ...c })),
  formats: { ...cellFmt.value },
  rowHeights: { ...rowHeights.value },
  widths: { ...colWidths.value },
  filters: JSON.parse(JSON.stringify(filters.value)),
  hiddenRows: [...hiddenRows.value],
  hiddenCols: [...hiddenCols.value],
  merges: merges.value.map((m) => ({ ...m })),
  rules: condRules.value.map((r) => ({ ...r })),
})
const pushHistory = () => history.push(takeSnapshot())
const canUndo = computed(() => history.canUndo.value && !props.readonly && !props.disable)
const canRedo = computed(() => history.canRedo.value && !props.readonly && !props.disable)

const restoreSnapshot = (s: Snapshot) => {
  cols.value = s.cols.map((c) => ({ ...c }))
  state.value = s.rows.map((r) => ({ ...r }))
  cellFmt.value = { ...s.formats }
  rowHeights.value = { ...s.rowHeights }
  colWidths.value = { ...s.widths }
  filters.value = JSON.parse(JSON.stringify(s.filters))
  hiddenRows.value = [...s.hiddenRows]
  hiddenCols.value = [...s.hiddenCols]
  merges.value = s.merges.map((m) => ({ ...m }))
  condRules.value = s.rules.map((r) => ({ ...r }))
  emit("update:columns", cols.value)
  pushRows(state.value)
  // La sélection peut pointer sur une ligne/colonne qui n'existe plus (redo d'une
  // suppression) : on la ramène sur la première cellule plutôt que de laisser un
  // curseur fantôme hors grille.
  const current = sel.value
  if (current) {
    const maxRow = state.value.length - 1
    const bad =
      colIndex(current.column) === -1 ||
      (current.endColumn !== undefined && colIndex(current.endColumn) === -1) ||
      current.row > maxRow ||
      (current.endRow !== undefined && current.endRow > maxRow)
    if (bad) {
      if (state.value.length && cols.value.length) select(0, cols.value[0]!.name)
      else setSel(null)
    }
  }
}
const undo = () => {
  if (!canUndo.value) return
  const snapshot = history.undo(takeSnapshot())
  if (!snapshot) return
  restoreSnapshot(snapshot)
  emit("structure-change", { rows: state.value, columns: cols.value, reason: "undo" })
}
const redo = () => {
  if (!canRedo.value) return
  const snapshot = history.redo(takeSnapshot())
  if (!snapshot) return
  restoreSnapshot(snapshot)
  emit("structure-change", { rows: state.value, columns: cols.value, reason: "redo" })
}

// ─── Lignes & colonnes ───
/**
 * Valeur d'une colonne `random`, **unique** parmi les valeurs de la colonne (et du lot en cours
 * via `extra`). `index` = position de la ligne **dans le document** (pagination comprise) : elle
 * pilote le compteur `increment` (`REG-001`, `REG-002`…). `skipRows` exclut les lignes en cours de
 * regénération — leur ancienne valeur ne doit pas décaler le compteur.
 */
const randomForColumn = (
  col: QSpreadsheetColumn,
  index: number,
  extra?: Set<string>,
  skipRows?: Set<number>,
): string => {
  const used = new Set<string>()
  const values: string[] = []
  state.value.forEach((rowData, r) => {
    if (skipRows?.has(r)) return
    const v = rowData?.[col.name]
    if (isBlankValue(v)) return
    used.add(String(v))
    values.push(String(v))
  })
  if (extra) {
    for (const v of extra) {
      used.add(v)
      values.push(v)
    }
  }
  const options = col.random ?? {}
  const value = randomValueUniqueFor(
    options,
    index,
    usedIncrements(values, options),
    (v) => used.has(v),
  )
  extra?.add(value)
  return value
}

const blankRow = (at = state.value.length): Record<string, any> => {
  // `_key` posée dès la création : la ligne est identifiable sans attendre un emit
  const row: Record<string, any> = { [ROW_KEY]: newRowKey() }
  for (const col of cols.value) {
    if (col.type === "boolean") row[col.name] = false
    // Colonne `random` : la valeur est **tirée à la naissance de la ligne** (le compteur
    // `increment` suit la position de la ligne dans le document, pagination comprise)
    else if (col.type === "random") row[col.name] = randomForColumn(col, rowOffset.value + at)
    else row[col.name] = ""
  }
  // Une ligne neuve naît préremplie par les zones `prefill` qui la visent.
  // `rowCount` compte la ligne en cours de création (le document l'aura).
  Object.assign(
    row,
    prefillForRow(props.prefill, at, cols.value.map((c) => c.name), {
      row,
      rowCount: state.value.length + 1,
    }),
  )
  return row
}

/**
 * (Re)génère les valeurs des cellules `random` :
 * - `generateRandom(r, "col")` → une cellule ;
 * - `generateRandom(undefined, "col")` → la colonne de la sélection ;
 * - `generateRandom()` → toutes les colonnes `random` de la sélection.
 * Les cellules verrouillées sont ignorées ; une entrée d'historique est posée.
 */
const generateRandom = (row?: number, column?: string): void => {
  if (props.readonly || props.disable) return
  const rect = selRect.value
  const targets: { r: number; name: string }[] = []
  if (row !== undefined && column) {
    targets.push({ r: row, name: column })
  } else if (column && rect) {
    for (let r = rect.r0; r <= rect.r1; r++) targets.push({ r, name: column })
  } else if (rect) {
    for (let r = rect.r0; r <= rect.r1; r++) {
      for (let c = rect.c0; c <= rect.c1; c++) targets.push({ r, name: colNameAt(c) })
    }
  }
  const valid = targets.filter(
    ({ r, name }) => !!state.value[r] && colOf(name)?.type === "random" && !isCellLocked(r, name),
  )
  if (!valid.length) return
  pushHistory()
  // Un seul `Set` par colonne pour éviter les doublons **du lot** en cours ; les lignes
  // regénérées sont exclues du calcul des numéros déjà pris (compteur incrémental).
  const seen = new Map<string, Set<string>>()
  const skip = new Map<string, Set<number>>()
  for (const { r, name } of valid) {
    let s = skip.get(name)
    if (!s) {
      s = new Set<number>()
      skip.set(name, s)
    }
    s.add(r)
  }
  for (const { r, name } of valid) {
    const col = colOf(name)!
    let extra = seen.get(name)
    if (!extra) {
      extra = new Set<string>()
      seen.set(name, extra)
    }
    setCellValue(
      r,
      name,
      state.value[r]?.[name],
      randomForColumn(col, rowOffset.value + r, extra, skip.get(name)),
    )
  }
}

/**
 * Cœur du préremplissage : ne remplit que les cellules **vides** et renvoie le nombre rempli.
 * `mode` distingue l'application **automatique** (silencieuse) de l'appel **explicite**
 * (avec historique). Émet `update:rows` (si quelque chose a changé) puis `prefill`.
 */
function runPrefill(mode: "auto" | "manual"): number {
  const fills = props.prefill
  if (!fills?.length || props.disable) return 0
  const names = cols.value.map((c) => c.name)
  let count = 0
  const next = state.value.map((row, r) => {
    const patch = prefillForRow(fills, r, names, { row, rowCount: state.value.length })
    let out = row
    for (const [name, value] of Object.entries(patch)) {
      if (!isBlankValue(row[name])) continue
      if (out === row) out = { ...row }
      out[name] = value
      count++
    }
    return out
  })
  if (!count) return 0
  if (mode === "manual") pushHistory()
  state.value = next
  emit("update:rows", next)
  emit("prefill", { count, mode })
  return count
}

/**
 * Comble les cellules **vides** d'après `prefill` (jamais une valeur existante) et renvoie le
 * nombre de cellules remplies. Appel **explicite** (avec historique) — l'application au
 * chargement est automatique (cf. `autoPrefill`).
 */
function applyPrefill(): number {
  return runPrefill("manual")
}

/**
 * Application **automatique** (document prêt, nouveau document) : silencieuse — sans
 * historique, pour ne pas polluer l'annulation ni marquer la grille « modifiée ». **Écrit le
 * résultat dans `rows`** (`update:rows`). Désactivable via `:auto-prefill="false"`.
 */
function autoPrefill(): void {
  if (!prefillReady || props.autoPrefill === false) return
  runPrefill("auto")
}

// ─── Colonnes calculées (`autoFormula`) ───
/**
 * Propage les formules de colonne aux cellules de formule **vides** dont les colonnes
 * référencées sont renseignées (cf. `withAutoFormulas`). Silencieux : pas d'historique ni de
 * marquage « modifié », mais `update:rows` (la grille est la source de vérité).
 * `onlyRow` limite le travail à la ligne qu'on vient de saisir.
 */
function applyAutoFormula(onlyRow?: number): void {
  if (!autoFormulaReady || props.autoFormula === false) return
  if (props.readonly || props.disable) return
  const next = withAutoFormulas(state.value, cols.value, onlyRow === undefined ? {} : { onlyRow })
  if (!next) return
  pushRows(next)
}

const addRow = (at?: number) => {
  if (props.readonly || props.disable) return
  if (!canAddRow.value) return
  pushHistory()
  const idx = at ?? state.value.length
  const next = [...state.value]
  next.splice(idx, 0, blankRow(idx))
  state.value = next
  emit("update:rows", next)
  emit("structure-change", { rows: next, columns: cols.value, reason: "add-row" })
  if (cols.value.length) select(idx, colNameAt(0))
}

const removeSelectedRows = () => {
  if (props.readonly || props.disable) return
  const rect = selRect.value
  if (!rect || !state.value.length) return
  const indexes = new Set<number>()
  for (let r = rect.r0; r <= rect.r1; r++) indexes.add(r)
  // Plancher `minRows` : on refuse si la suppression descendrait en dessous.
  if (!canRemoveRows(state.value.length, indexes.size, props.minRows)) return
  pushHistory()
  purgeMergesAndRules()
  const sorted = [...indexes].sort((a, b) => b - a)
  const next = [...state.value]
  for (const i of sorted) next.splice(i, 1)
  state.value = next
  dropRowRangeKeys(rect.r0, rect.r1, indexes.size)
  emit("update:rows", next)
  emit("structure-change", { rows: next, columns: cols.value, reason: "remove-row" })
  if (next.length) {
    const target = Math.min(sorted[sorted.length - 1]!, next.length - 1)
    select(target, colNameAt(0))
  } else setSel(null)
}

const addColumn = (at?: number) => {
  if (props.readonly || props.disable) return
  pushHistory()
  let n = cols.value.length + 1
  const used = new Set(cols.value.map((c) => c.name))
  let name = "column" + n
  while (used.has(name)) name = "column" + ++n
  const col: QSpreadsheetColumn = { name, label: "Column " + n, type: "text" }
  const idx = at ?? cols.value.length
  const nextCols = [...cols.value]
  nextCols.splice(idx, 0, col)
  cols.value = nextCols
  const nextRows = state.value.map((r) => ({ ...r, [name]: "" }))
  state.value = nextRows
  emit("update:columns", nextCols)
  emit("update:rows", nextRows)
  emit("structure-change", { rows: nextRows, columns: nextCols, reason: "add-column" })
  if (state.value.length) select(0, name)
}

const removeSelectedColumns = () => {
  if (props.readonly || props.disable) return
  pushHistory()
  purgeMergesAndRules()
  const rect = selRect.value
  if (!rect || !cols.value.length) return
  const indexes = new Set<number>()
  for (let c = rect.c0; c <= rect.c1; c++) indexes.add(c)
  const removed = [...indexes].sort((a, b) => b - a)
  const removedNames = removed.map((i) => cols.value[i]!.name)
  const nextCols = cols.value.filter((_, i) => !indexes.has(i))
  cols.value = nextCols
  dropColumnKeys(removedNames)
  const nextRows = state.value.map((r) => {
    const nr = { ...r }
    for (const nm of removedNames) delete nr[nm]
    return nr
  })
  state.value = nextRows
  emit("update:columns", nextCols)
  emit("update:rows", nextRows)
  emit("structure-change", { rows: nextRows, columns: nextCols, reason: "remove-column" })
  const target = Math.min(removed[removed.length - 1]!, Math.max(0, nextCols.length - 1))
  if (nextCols.length && state.value.length) select(0, colNameAt(target))
  else setSel(null)
}

// ─── Tri ───
const sortByColumn = (column?: string, desc = false) => {
  if (props.readonly || props.disable) return
  const name = column ?? sel.value?.column ?? colNameAt(0)
  const col = colOf(name)
  if (!col || !state.value.length) return
  pushHistory()
  const ci = colIndex(name)
  const getVal = (i: number) => {
    const raw = state.value[i]?.[name]
    const ev = ci === -1 ? undefined : evalAt(i, name)
    if (ev === null || ev === undefined || isError(ev)) {
      return raw === null || raw === undefined ? "" : String(raw).toLowerCase()
    }
    if (col?.type === "number" || col?.type === "integer") return Number(ev) || 0
    if (col?.type === "boolean") return ev ? 1 : 0
    if (col?.type === "select" || col?.type === "multiselect") {
      // `label` peut être numérique → toString avant comparaison ; liste → libellés joints
      return choiceText(col, raw).toLowerCase()
    }
    // Fichier joint : tri sur les noms (jamais `[object Object]`)
    if (col?.type === "attachment") {
      return attachmentsOf(raw).map((att) => att.name).join(", ").toLowerCase()
    }
    return String(ev).toLowerCase()
  }
  const sortedIdx = state.value
    .map((_, i) => i)
    .sort((a, b) => {
      const va = getVal(a)
      const vb = getVal(b)
      if (va < vb) return desc ? 1 : -1
      if (va > vb) return desc ? -1 : 1
      return 0
    })
  const sorted = sortedIdx.map((i) => state.value[i]!)
  state.value = sorted
  emit("update:rows", sorted)
  emit("structure-change", { rows: sorted, columns: cols.value, reason: "sort" })
}

// ─── Copier / coller (TSV) ───
const internalClip = ref<string[][]>([])

const copySelection = async () => {
  const rect = selRect.value
  if (!rect) return
  const lines: string[][] = []
  for (let r = rect.r0; r <= rect.r1; r++) {
    const line: string[] = []
    for (let c = rect.c0; c <= rect.c1; c++) {
      const name = colNameAt(c)
      const col = colOf(name)
      const raw = state.value[r]?.[name]
      let text: string
      if (col?.type === "select" || col?.type === "multiselect") {
        text = choiceText(col, raw)
      } else {
        // Formules : copie la valeur AFFICHÉE (évaluée), comme Excel
        text = cellText(r, name)
      }
      line.push(text)
    }
    lines.push(line)
  }
  internalClip.value = lines
  try {
    await navigator.clipboard.writeText(lines.map((l) => l.join("\t")).join("\n"))
  } catch {
    /* presse-papiers indisponible */
  }
}

const pasteClip = async () => {
  if (props.readonly || props.disable) return
  let lines = internalClip.value
  if (!lines.length) {
    try {
      const text = await navigator.clipboard.readText()
      lines = text.split(/\r?\n/).map((l) => l.split("\t"))
    } catch {
      return
    }
  }
  const s = sel.value
  if (!lines.length || !s) return
  pushHistory()
  const startRow = s.row
  const startCol = Math.max(0, colIndex(s.column))
  lines.forEach((line, i) => {
    line.forEach((text, j) => {
      const r = startRow + i
      const c = startCol + j
      if (r >= state.value.length || c >= cols.value.length) return
      const col = cols.value[c]!
      if (isCellLocked(r, col.name)) return
      const old = state.value[r]?.[col.name]
      const next = coerceValue(col, text, old)
      if (next !== old) setCellValue(r, col.name, old, next)
    })
  })
  internalClip.value = lines
}

// ─── Aides navigation Excel (bords, page) ───
const viewH = ref(0)
const updateViewportMetrics = () => {
  viewH.value = scrollEl.value?.clientHeight ?? 0
}

const nextVisibleIndex = (from: number, dir: 1 | -1): number => {
  const i = from + dir
  return i >= 0 && i < visibleRows.value.length ? i : -1
}
const jumpPage = (dir: 1 | -1, extend = false) => {
  if (!sel.value || !visibleRows.value.length) return
  let idx = visibleRows.value.indexOf(sel.value.row)
  if (idx < 0) idx = 0
  const page = Math.max(1, Math.floor(viewH.value / cellHeightPx.value))
  let target = idx
  for (let k = 0; k < page; k++) {
    const n = nextVisibleIndex(target, dir)
    if (n < 0) break
    target = n
  }
  select(visibleRows.value[target]!, sel.value.column, extend)
}
const jumpEdge = (dr: number, dc: number, extend = false) => {
  if (!sel.value) return
  const { row, column } = sel.value
  const ci = colIndex(column)
  const colHas = (r: number, c: number) => {
    const v = state.value[r]?.[colNameAt(c)]
    return !isBlankValue(v)
  }
  if (dr === 0) {
    let c = ci
    const startHas = colHas(row, c)
    while (true) {
      const nc = c + dc
      if (nc < 0 || nc >= cols.value.length) break
      const nv = colHas(row, nc)
      if (nv === startHas) c = nc
      else if (!startHas) {
        c = nc
        break
      } else break
    }
    select(row, colNameAt(c), extend)
  } else {
    let r = row
    const startHas = colHas(r, ci)
    while (true) {
      const nr = r + dr
      if (nr < 0 || nr >= state.value.length || !isRowVisible(nr)) break
      const nv = colHas(nr, ci)
      if (nv === startHas) r = nr
      else if (!startHas) {
        r = nr
        break
      } else break
    }
    select(r, column, extend)
  }
}
const jumpStart = (end = false) => {
  if (!sel.value) return
  const name = end ? colNameAt(cols.value.length - 1) : colNameAt(0)
  select(sel.value.row, name)
}
const jumpCorner = (end = false) => {
  if (!cols.value.length || !state.value.length) return
  if (!end) {
    select(0, colNameAt(0))
    return
  }
  let last = state.value.length - 1
  while (last > 0 && !Object.values(state.value[last] ?? {}).some((v) => !isBlankValue(v))) last--
  select(last, colNameAt(cols.value.length - 1))
}

// ─── Ctrl+D / Ctrl+R : recopie vers le bas / la droite ───
const fillDownKey = () => {
  const rect = selRect.value
  if (!rect || rect.r0 <= 0) return
  if (props.readonly || props.disable) return
  pushHistory()
  for (let c = rect.c0; c <= rect.c1; c++) {
    const name = colNameAt(c)
    const col = colOf(name)
    if (!col) continue
    const src = rect.r0 - 1
    const sv = state.value[src]?.[name]
    for (let r = rect.r0; r <= rect.r1; r++) {
      if (isCellLocked(r, name)) continue
      const old = state.value[r]?.[name]
      if (old !== sv) setCellValue(r, name, old, sv)
    }
  }
  focusCell(sel.value!.row, sel.value!.column)
}
const fillRightKey = () => {
  const rect = selRect.value
  if (!rect || rect.c0 <= 0) return
  if (props.readonly || props.disable) return
  pushHistory()
  for (let r = rect.r0; r <= rect.r1; r++) {
    const src = rect.c0 - 1
    const sname = colNameAt(src)
    const col = colOf(sname)
    if (!col) continue
    const sv = state.value[r]?.[sname]
    for (let c = rect.c0; c <= rect.c1; c++) {
      const name = colNameAt(c)
      if (isCellLocked(r, name)) continue
      const old = state.value[r]?.[name]
      if (old !== sv) setCellValue(r, name, old, sv)
    }
  }
  focusCell(sel.value!.row, sel.value!.column)
}

// ─── Clavier global (navigation / édition) ───
const onKeydown = (e: KeyboardEvent) => {
  // Données en cours de chargement : on ne navigue ni n'édite une page périmée
  if (props.loading) return
  if (editing.value) return
  // Panneau d'erreur de formule ouvert : `Échap` le referme (avant toute navigation)
  if (e.key === "Escape" && errPop.value) {
    e.preventDefault()
    closeError()
    return
  }
  if (!sel.value || !cols.value.length) return
  const mod = e.ctrlKey || e.metaKey
  const shift = e.shiftKey
  const target = e.target as HTMLElement
  if (
    target &&
    (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")
  )
    return
  if (mod && e.key.toLowerCase() === "z") {
    e.preventDefault()
    if (shift) redo()
    else undo()
    return
  }
  if (mod && e.key.toLowerCase() === "y") {
    e.preventDefault()
    redo()
    return
  }
  if (mod && e.key.toLowerCase() === "c") {
    e.preventDefault()
    copySelection()
    return
  }
  if (mod && e.key.toLowerCase() === "v") {
    e.preventDefault()
    pasteClip()
    return
  }
  if (mod && e.key.toLowerCase() === "a") {
    e.preventDefault()
    selectAll()
    return
  }
  if (mod && e.key.toLowerCase() === "d") {
    e.preventDefault()
    fillDownKey()
    return
  }
  if (mod && e.key.toLowerCase() === "r") {
    e.preventDefault()
    fillRightKey()
    return
  }
  if (mod && e.key.toLowerCase() === "f") {
    e.preventDefault()
    openFind()
    return
  }
  if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault()
    clearSelection()
    return
  }
  const nav: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  }
  const dir = nav[e.key]
  if (dir) {
    e.preventDefault()
    if (mod) jumpEdge(dir[0], dir[1], shift)
    else moveSelection(dir[0], dir[1], shift)
    return
  }
  if (e.key === "Tab") {
    e.preventDefault()
    moveSelection(0, shift ? -1 : 1)
    return
  }
  if (e.key === "Home") {
    e.preventDefault()
    if (mod) jumpCorner(false)
    else jumpStart(false)
    return
  }
  if (e.key === "End") {
    e.preventDefault()
    if (mod) jumpCorner(true)
    else jumpStart(true)
    return
  }
  if (e.key === "PageUp") {
    e.preventDefault()
    jumpPage(-1, shift)
    return
  }
  if (e.key === "PageDown") {
    e.preventDefault()
    jumpPage(1, shift)
    return
  }
  if (e.key === "Enter" || e.key === "F2") {
    e.preventDefault()
    const col = colOf(sel.value.column)
    if (col?.type === "boolean") toggleBoolean(sel.value.row, sel.value.column)
    else startEdit(sel.value.row, sel.value.column)
    return
  }
  // Frappe directe : remplace le contenu (comportement Excel)
  if (e.key.length === 1 && !mod && !e.altKey) {
    const col = colOf(sel.value.column)
    if (col && col.type !== "boolean" && !isCellLocked(sel.value.row, sel.value.column)) {
      e.preventDefault()
      startEdit(sel.value.row, sel.value.column, e.key)
    }
  }
}

// ─── Clavier de l'éditeur ───
const onEditKeydown = (e: KeyboardEvent) => {
  // Dans une formule ou un `textarea`, Shift+Enter insère un retour ligne (textarea multi-lignes)
  if (editingIsArea.value && e.key === "Enter" && e.shiftKey) return
  // Autocomplétion de fonction ouverte : Tab / flèches / Échap la pilotent
  if (fxOpen.value) {
    if (e.key === "Tab") {
      e.preventDefault()
      e.stopPropagation()
      acceptFx()
      return
    }
    if (e.key === "ArrowDown") {
      e.preventDefault()
      e.stopPropagation()
      stepFx(1)
      return
    }
    if (e.key === "ArrowUp") {
      e.preventDefault()
      e.stopPropagation()
      stepFx(-1)
      return
    }
    if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      fxHide.value = true
      return
    }
  }
  if (e.key === "Enter") {
    e.preventDefault()
    e.stopPropagation()
    const query = String(draft.value ?? "").trim()
    if (editingIsSelect.value && selectOptions.value.length && activeOption.value) {
      pickOption(activeOption.value)
    } else if (
      editingIsMulti.value &&
      query !== "" &&
      selectOptions.value.length &&
      activeOption.value
    ) {
      // Choix multiples : Entrée coche la suggestion quand on filtre, sinon ferme
      toggleMultiOption(activeOption.value)
    } else {
      commitEdit()
      moveSelection(1, 0)
    }
    return
  }
  if (e.key === "Escape") {
    e.preventDefault()
    e.stopPropagation()
    cancelEdit()
    return
  }
  if (e.key === "Tab") {
    e.preventDefault()
    e.stopPropagation()
    commitEdit()
    moveSelection(0, e.shiftKey ? -1 : 1)
    return
  }
  if (editingIsChoice.value && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    e.preventDefault()
    e.stopPropagation()
    const opts = selectOptions.value
    if (!opts.length) return
    const cur = activeOption.value ? opts.indexOf(activeOption.value) : -1
    const delta = e.key === "ArrowDown" ? 1 : -1
    const next = (cur + delta + opts.length) % opts.length
    activeOption.value = opts[next]!
  }
}

// ─── Éditeur "select" / "multiselect" (liste d'options) ───
const activeOption = ref<QSpreadsheetCellOption | null>(null)
const selectOptions = computed<QSpreadsheetCellOption[]>(() => {
  if (!editing.value) return []
  const col = colOf(editing.value.column)
  if (col?.type !== "select" && col?.type !== "multiselect") return []
  const q = String(draft.value ?? "").trim().toLowerCase()
  return cellOptionsOf(col).filter(
    (o) => !q || String(o.label ?? o.value ?? "").toLowerCase().includes(q),
  )
})
watch(selectOptions, () => {
  if (editing.value && editingIsChoice.value) {
    activeOption.value = selectOptions.value[0] ?? null
  }
})
const pickOption = (opt: QSpreadsheetCellOption) => {
  draft.value = String(opt.label ?? "")
  // Choix fait **dans** la liste : le focus revient utilement à la cellule
  commitEdit({ focus: true })
}

/** Valeur courante (tableau) de la cellule à choix multiples en cours d'édition */
const editingMultiValues = computed<any[]>(() => {
  if (!editing.value) return []
  return multiValues(state.value[editing.value.row]?.[editing.value.column])
})

/** L'option est-elle déjà cochée (choix multiples) ? */
const multiSelected = (opt: QSpreadsheetCellOption) =>
  editingMultiValues.value.some((v) => v === opt.value)

/** Coche / décoche une option (la valeur est écrite **immédiatement**, l'éditeur reste ouvert) */
const toggleMultiOption = (opt: QSpreadsheetCellOption) => {
  if (!editing.value) return
  const { row, column } = editing.value
  if (isCellLocked(row, column)) return
  const old = state.value[row]?.[column]
  const current = multiValues(old)
  const next = multiSelected(opt)
    ? current.filter((v) => v !== opt.value)
    : [...current, opt.value]
  void validateAndSet(row, column, old, next)
}

// ─── Barre de formule (fx) ───
const fxDraft = ref("")
const fxInputEl = ref<HTMLInputElement | null>(null)

const syncFx = () => {
  const s = sel.value
  const col = s ? colOf(s.column) : undefined
  const raw =
    s && s.row >= 0 && s.row < state.value.length
      ? state.value[s.row]?.[s.column]
      : undefined
  // Fichier joint : rien à montrer en fx (`String(raw)` affichait « [object Object]… »)
  fxDraft.value = fxTextFor(raw, col?.type)
}
// `immediate` : avec une cellule présélectionnée (`selected`), la barre fx affiche la
// valeur dès le premier rendu (et en SSR) au lieu de rester vide jusqu'au premier clic.
watch([sel, state], syncFx, { immediate: true })

const fxCanEdit = computed(() => {
  if (!sel.value) return false
  const { row, column } = sel.value
  if (isCellLocked(row, column)) return false
  const col = colOf(column)
  return (
    !!col &&
    col.type !== "boolean" &&
    col.type !== "select" &&
    col.type !== "multiselect" &&
    col.type !== "attachment"
  )
})

/** Placeholder de la barre fx : vide pour un fichier joint (rien à éditer ni à montrer) */
const fxPlaceholderText = computed(() => {
  if (sel.value && colOf(sel.value.column)?.type === "attachment") return ""
  return fxCanEdit.value ? t("fxPlaceholder") : t("fxNoSel")
})

/**
 * Aperçu **live** du résultat de la formule en cours de saisie dans la barre fx.
 * Évaluée dans le contexte de la ligne sélectionnée (références par nom de colonne
 * et A1 résolues sur la grille mémorisée). `null` si la saisie n'est pas une formule.
 */
const fxPreview = computed<{ text: string; error: boolean; hint: string } | null>(() => {
  // Pendant l'édition en cellule, la grille affiche déjà le résultat.
  if (editing.value || !sel.value || !fxCanEdit.value) return null
  const source = fxDraft.value
  if (!isFormulaRaw(source)) return null
  const row = sel.value.row
  const value = evaluateFormula(source, {
    row,
    resolveField: (name) => {
      const i = colIndex(name)
      return i === -1 ? undefined : evaluated.value[row]?.[i]
    },
    resolveCell: (r, c) => evaluated.value[r]?.[c],
  })
  if (isError(value)) {
    return {
      text: value.code,
      error: true,
      // `title` de l'aperçu : le détail du moteur quand il existe (au lieu du seul code)
      hint: value.detail || (value.code === "#ERROR!" ? t("fxSyntax") : value.code),
    }
  }
  if (value === null || value === undefined || value === "") {
    return { text: t("fxEmpty"), error: false, hint: "" }
  }
  const text = typeof value === "number"
    ? new Intl.NumberFormat(lang.value, { maximumFractionDigits: 6 }).format(value)
    : String(value)
  return { text: text.length > 60 ? text.slice(0, 59) + "…" : text, error: false, hint: "" }
})

const commitFx = async () => {
  if (!sel.value) return
  if (!fxCanEdit.value) {
    syncFx()
    return
  }
  const s = sel.value
  const col = colOf(s.column)!
  const old = state.value[s.row]?.[s.column]
  const next = coerceValue(col, fxDraft.value, old)
  if (next !== old) await validateAndSet(s.row, s.column, old, next)
  nextTick(() => focusCell(s.row, s.column))
}

const onFxInput = (e: Event) => {
  const el = e.target as HTMLInputElement
  fxDraft.value = el.value
  fxCaret.value = el.selectionStart
}

/** Position du curseur depuis un événement (`null` si indisponible). */
const caretFrom = (e: Event): number | null => {
  const el = e.target as HTMLInputElement | HTMLTextAreaElement | null
  return el && typeof el.selectionStart === "number" ? el.selectionStart : null
}
const syncFxCaret = (e: Event) => {
  fxCaret.value = caretFrom(e)
}
const syncEditCaret = (e: Event) => {
  editCaret.value = caretFrom(e)
}

const onFxKeydown = (e: KeyboardEvent) => {
  if (fxOpen.value) {
    if (e.key === "Tab") {
      e.preventDefault()
      acceptFx()
      return
    }
    if (e.key === "ArrowDown") {
      e.preventDefault()
      stepFx(1)
      return
    }
    if (e.key === "ArrowUp") {
      e.preventDefault()
      stepFx(-1)
      return
    }
    if (e.key === "Escape") {
      e.preventDefault()
      fxHide.value = true
      return
    }
  }
  if (e.key === "Enter") {
    e.preventDefault()
    commitFx()
    moveSelection(1, 0)
    return
  }
  if (e.key === "Escape") {
    e.preventDefault()
    syncFx()
  }
  if (e.key === "Tab") {
    e.preventDefault()
    commitFx()
    moveSelection(0, e.shiftKey ? -1 : 1)
  }
}

// ─── Autocomplétion des fonctions (barre fx + éditeur formule) ───
const FORMULA_FNS: { name: string; sig: string }[] = [
  // Agrégats & critères
  { name: "SUM", sig: "a, b, …" },
  { name: "SUMIF", sig: "range, criteria, [sum_range]" },
  { name: "SUMIFS", sig: "sum_range, range1, crit1…" },
  { name: "AVERAGE", sig: "a, b, …" },
  { name: "AVERAGEIF", sig: "range, criteria, [avg_range]" },
  { name: "AVERAGEIFS", sig: "avg_range, range1, crit1…" },
  { name: "COUNT", sig: "a, b, …" },
  { name: "COUNTA", sig: "a, b, …" },
  { name: "COUNTIF", sig: "range, criteria" },
  { name: "COUNTIFS", sig: "range1, crit1…" },
  { name: "SUMPRODUCT", sig: "range1, range2…" },
  { name: "MIN", sig: "a, b, …" },
  { name: "MAX", sig: "a, b, …" },
  { name: "MEDIAN", sig: "a, b, …" },
  // Statistiques
  { name: "LARGE", sig: "range, k" },
  { name: "SMALL", sig: "range, k" },
  { name: "RANK", sig: "value, range, [order]" },
  { name: "STDEV", sig: "a, b, …" },
  { name: "STDEVP", sig: "a, b, …" },
  { name: "VAR", sig: "a, b, …" },
  { name: "VARP", sig: "a, b, …" },
  // Logique
  { name: "IF", sig: "cond, yes, no" },
  { name: "IFS", sig: "cond1, v1, cond2, v2…" },
  { name: "IFERROR", sig: "value, fallback" },
  { name: "IFNA", sig: "value, fallback" },
  { name: "SWITCH", sig: "expr, v1, r1…, [default]" },
  { name: "AND", sig: "a, b…" },
  { name: "OR", sig: "a, b…" },
  { name: "NOT", sig: "v" },
  { name: "TRUE", sig: "" },
  { name: "FALSE", sig: "" },
  // Info / erreurs
  { name: "ISBLANK", sig: "v" },
  { name: "ISNUMBER", sig: "v" },
  { name: "ISTEXT", sig: "v" },
  { name: "ISERROR", sig: "v" },
  { name: "ISERR", sig: "v" },
  { name: "ISNA", sig: "v" },
  { name: "NA", sig: "" },
  // Recherche
  { name: "VLOOKUP", sig: "key, range, col" },
  { name: "XLOOKUP", sig: "key, table, return_range, [not_found]" },
  { name: "INDEX", sig: "range, row, [col]" },
  { name: "MATCH", sig: "key, range, [type]" },
  // Maths
  { name: "ABS", sig: "n" },
  { name: "ROUND", sig: "n, [digits]" },
  { name: "ROUNDUP", sig: "n, [digits]" },
  { name: "ROUNDDOWN", sig: "n, [digits]" },
  { name: "FLOOR", sig: "n" },
  { name: "CEILING", sig: "n" },
  { name: "INT", sig: "n" },
  { name: "MOD", sig: "a, b" },
  { name: "SQRT", sig: "n" },
  { name: "POWER", sig: "n, exp" },
  { name: "PI", sig: "" },
  { name: "RAND", sig: "" },
  // Texte
  { name: "CONCAT", sig: "a, b…" },
  { name: "CONCATENATE", sig: "a, b…" },
  { name: "TEXTJOIN", sig: "delim, ignore_empty, a, b…" },
  { name: "UPPER", sig: "text" },
  { name: "LOWER", sig: "text" },
  { name: "PROPER", sig: "text" },
  { name: "TRIM", sig: "text" },
  { name: "LEN", sig: "text" },
  { name: "LEFT", sig: "text, [n]" },
  { name: "RIGHT", sig: "text, [n]" },
  { name: "MID", sig: "text, start, n" },
  { name: "SEARCH", sig: "find, text, [start]" },
  { name: "FIND", sig: "find, text, [start]" },
  { name: "SUBSTITUTE", sig: "text, old, new, [n]" },
  { name: "REPLACE", sig: "text, start, n, new" },
  { name: "EXACT", sig: "a, b" },
  { name: "VALUE", sig: "text" },
  { name: "N", sig: "v" },
  // Dates
  { name: "TODAY", sig: "" },
  { name: "NOW", sig: "" },
  { name: "DATE", sig: "y, m, d" },
  { name: "YEAR", sig: "date" },
  { name: "MONTH", sig: "date" },
  { name: "DAY", sig: "date" },
  { name: "EDATE", sig: "date, months" },
  { name: "EOMONTH", sig: "date, months" },
  { name: "DATEDIF", sig: "start, end, unit" },
  { name: "DAYS", sig: "end, start" },
  { name: "WEEKDAY", sig: "date, [type]" },
  { name: "WEEKNUM", sig: "date, [type]" },
  { name: "ISOWEEKNUM", sig: "date" },
  { name: "WORKDAY", sig: "start, days, [holidays]" },
  { name: "NETWORKDAYS", sig: "start, end, [holidays]" },
  { name: "TEXT", sig: "value, format" },
]
// La source alimente des méthodes de chaîne (`.trim()`, `.startsWith()`) :
// la valeur brute d'une cellule peut être un nombre / booléen → on coerce.
const fxSource = computed(() => String((editing.value ? draft.value : fxDraft.value) ?? ""))
/** Position du curseur (fx bar / éditeur de cellule) — pilote les suggestions. */
const fxCaret = ref<number | null>(null)
const editCaret = ref<number | null>(null)
const fxQuery = computed(() =>
  functionQueryAt(
    fxSource.value,
    (editing.value ? editCaret.value : fxCaret.value) ?? undefined,
  ),
)
const fxSuggestions = computed(() => {
  const q = fxQuery.value
  if (!q) return []
  const fns = rankSuggestions(FORMULA_FNS, q, 8).map((f) => ({
    kind: "fn" as const,
    name: f.name,
    detail: f.sig,
    insert: f.name + "(",
  }))
  // Colonnes de la feuille : les formules acceptent `=price * qty`
  const fields = rankSuggestions(
    cols.value.map((col) => ({
      name: col.name,
      detail:
        col.label !== undefined && String(col.label) !== col.name
          ? String(col.label)
          : t("fxColumn"),
      insert: col.name,
    })),
    q,
    4,
  ).map((f) => ({ kind: "field" as const, ...f }))
  return [...fns, ...fields]
})
const fxHide = ref(false)
const fxActive = ref(0)
const fxOpen = computed(() => !fxHide.value && fxSuggestions.value.length > 0)
watch(fxQuery, () => {
  fxActive.value = 0
  fxHide.value = false
})
/** Signature de la fonction au curseur (argument courant surligné). */
const fxHint = computed<{ name: string; args: string[]; active: number } | null>(() => {
  const source = fxSource.value
  if (!isFormulaRaw(source)) return null
  const caret = Math.min(
    (editing.value ? editCaret.value : fxCaret.value) ?? source.length,
    source.length,
  )
  const call = functionCallAt(source, caret, FORMULA_FNS.map((f) => f.name))
  if (!call) return null
  const fn = FORMULA_FNS.find((f) => f.name.toLowerCase() === call.name)
  if (!fn) return null
  const args = signatureArgs(fn.sig)
  if (!args.length) return null
  return { name: fn.name, args, active: Math.min(call.index, args.length - 1) }
})

const fxPopStyle = ref<Record<string, string>>({})
const refreshFxPop = () => {
  if (!fxOpen.value || !fxInputEl.value) return
  const r = fxInputEl.value.getBoundingClientRect()
  fxPopStyle.value = {
    position: "fixed",
    left: r.left + "px",
    top: r.bottom + 4 + "px",
    width: Math.max(240, r.width) + "px",
  }
}
watch(fxOpen, (v) => {
  if (v) nextTick(refreshFxPop)
})
const stepFx = (d: number) => {
  const n = fxSuggestions.value.length
  fxActive.value = (fxActive.value + d + n) % n
}
const acceptFx = () => {
  const f = fxSuggestions.value[fxActive.value]
  if (!f) return
  const source = editing.value ? String(draft.value ?? "") : String(fxDraft.value ?? "")
  const caret = Math.min(
    (editing.value ? editCaret.value : fxCaret.value) ?? source.length,
    source.length,
  )
  const query = functionQueryAt(source, caret)
  if (!query) return
  const start = caret - query.length
  const inserted = f.insert
  const next = source.slice(0, start) + inserted + source.slice(caret)
  if (editing.value) draft.value = next
  else fxDraft.value = next
  fxActive.value = 0
  nextTick(() => {
    const el = editing.value
      ? editingIsFormula.value
        ? editAreaEl.value
        : editInputEl.value
      : fxInputEl.value
    if (!el) return
    el.focus({ preventScroll: true })
    const pos = start + inserted.length
    el.setSelectionRange(pos, pos)
    if (editing.value) editCaret.value = pos
    else fxCaret.value = pos
  })
}
const acceptFxAt = (i: number) => {
  fxActive.value = i
  acceptFx()
}

// ════════ Hauteurs de lignes (resize au drag sur le numéro) ════════
const rowHeights = ref<Record<number, number>>({})
const rowH = (r: number) => rowHeights.value[r] ?? cellHeightPx.value

const rowResizing = ref<{ r: number; y: number; h: number } | null>(null)
const startRowResize = (e: PointerEvent, r: number) => {
  if (props.disable) return
  pushHistory()
  e.preventDefault()
  e.stopPropagation()
  rowResizing.value = { r, y: e.clientY, h: rowH(r) }
  window.addEventListener("pointermove", onRowResizeMove)
  window.addEventListener("pointerup", endRowResize)
}
const onRowResizeMove = (e: PointerEvent) => {
  if (!rowResizing.value) return
  const h = Math.max(24, Math.min(200, rowResizing.value.h + (e.clientY - rowResizing.value.y)))
  rowHeights.value = { ...rowHeights.value, [rowResizing.value.r]: h }
}
const endRowResize = () => {
  rowResizing.value = null
  window.removeEventListener("pointermove", onRowResizeMove)
  window.removeEventListener("pointerup", endRowResize)
}

// ─── Re-index des clés indexées par ligne (formats / hauteurs) ───
const shiftRowKeys = (at: number, delta: number) => {
  if (delta === 0) return
  const nf: Record<string, CellFormat> = {}
  for (const [k, v] of Object.entries(cellFmt.value)) {
    const i = k.indexOf(":")
    const r = Number(k.slice(0, i))
    nf[r >= at ? r + delta + k.slice(i) : k] = v
  }
  cellFmt.value = nf
  const nh: Record<number, number> = {}
  for (const [rk, rv] of Object.entries(rowHeights.value)) {
    const rr = Number(rk)
    nh[rr >= at ? rr + delta : rr] = rv
  }
  rowHeights.value = nh
}
const dropRowRangeKeys = (r0: number, r1: number, count: number) => {
  const nf: Record<string, CellFormat> = {}
  for (const [k, v] of Object.entries(cellFmt.value)) {
    const i = k.indexOf(":")
    const r = Number(k.slice(0, i))
    if (r >= r0 && r <= r1) continue
    nf[r > r1 ? r - count + k.slice(i) : k] = v
  }
  cellFmt.value = nf
  const nh: Record<number, number> = {}
  for (const [rk, rv] of Object.entries(rowHeights.value)) {
    const rr = Number(rk)
    if (rr >= r0 && rr <= r1) continue
    nh[rr > r1 ? rr - count : rr] = rv
  }
  rowHeights.value = nh
}
const dropColumnKeys = (names: string[]) => {
  const nf: Record<string, CellFormat> = {}
  for (const [k, v] of Object.entries(cellFmt.value)) {
    const i = k.indexOf(":")
    const nm = k.slice(i + 1)
    if (!names.includes(nm)) nf[k] = v
  }
  cellFmt.value = nf
  for (const nm of names) {
    delete colWidths.value[nm]
    delete filters.value[nm]
  }
}

// ════════ Formatage des cellules (interne, non sérialisé) ════════
const cellFmt = ref<Record<string, CellFormat>>({})
const fmtKey = (r: number, name: string) => r + ":" + name
const cellFmtOf = (r: number, name: string): CellFormat | undefined => cellFmt.value[fmtKey(r, name)]

const FORMAT_COLORS: string[] = [
  "", "#ffffff", "#f8fafc", "#f1f5f9", "#e2e8f0", "#fee2e2", "#fecaca", "#ffedd5",
  "#fef9c3", "#fef08a", "#dcfce7", "#bbf7d0", "#dbeafe", "#bfdbfe", "#ede9fe",
  "#e9d5ff", "#fce7f3", "#cffafe", "#f97316", "#ef4444", "#22c55e", "#3b82f6",
  "#8b5cf6", "#ec4899",
]
const TEXT_COLORS: string[] = [
  "", "#0f172a", "#1e293b", "#475569", "#64748b", "#94a3b8", "#ef4444", "#f97316",
  "#eab308", "#22c55e", "#3b82f6", "#8b5cf6", "#ec4899", "#ffffff",
]
const swatchInline = (c: string) =>
  c ? { backgroundColor: c } : { backgroundColor: "transparent", boxShadow: "inset 0 0 0 1px var(--q-spreadsheet-border)" }

const anchorCell = computed(() => {
  if (!sel.value) return null
  return { r: sel.value.row, name: sel.value.column }
})
const anchorFmt = computed(() =>
  anchorCell.value ? cellFmtOf(anchorCell.value.r, anchorCell.value.name) : undefined,
)
const isBoldSel = computed(() => !!anchorFmt.value?.bold)
const isItalicSel = computed(() => !!anchorFmt.value?.italic)
const currentBg = computed(() => anchorFmt.value?.bg ?? "")
const currentColor = computed(() => anchorFmt.value?.color ?? "")

const patchFormatSelection = (patch: Record<string, string | boolean | undefined>) => {
  const rect = selRect.value
  if (!rect || props.readonly || props.disable) return
  pushHistory()
  const nf = { ...cellFmt.value }
  for (let r = rect.r0; r <= rect.r1; r++) {
    for (let c = rect.c0; c <= rect.c1; c++) {
      const col = cols.value[c]
      if (!col) continue
      const k = fmtKey(r, col.name)
      const cur: Record<string, string | boolean | undefined> = { ...(nf[k] ?? {}) }
      for (const [key, val] of Object.entries(patch)) {
        if (val === undefined || val === "") delete cur[key]
        else cur[key] = val
      }
      if (Object.keys(cur).length) nf[k] = cur as CellFormat
      else delete nf[k]
    }
  }
  cellFmt.value = nf
}
const toggleBoldSelection = () => {
  patchFormatSelection({ bold: !isBoldSel.value })
}
const toggleItalicSelection = () => {
  patchFormatSelection({ italic: !isItalicSel.value })
}
const setBgColorSelection = (c: string) => {
  patchFormatSelection({ bg: c || undefined })
}
const setTextColorSelection = (c: string) => {
  patchFormatSelection({ color: c || undefined })
}
const clearFormatSelection = () => {
  const rect = selRect.value
  if (!rect || props.readonly || props.disable) return
  pushHistory()
  const nf = { ...cellFmt.value }
  for (let r = rect.r0; r <= rect.r1; r++) {
    for (let c = rect.c0; c <= rect.c1; c++) {
      const col = cols.value[c]
      if (!col) continue
      delete nf[fmtKey(r, col.name)]
    }
  }
  cellFmt.value = nf
}

// ════════ Freeze panes (gel lignes / colonnes) ════════
const frozenRowsN = computed(() => Math.max(0, Math.min(props.frozenRows ?? 0, state.value.length)))
const frozenColsN = computed(() => Math.max(0, Math.min(props.frozenCols ?? 0, cols.value.length)))
const gutterW = computed(() => (props.showRowNumbers ? headerMetrics.value.gutter : 0))
const headH = computed(() => (props.showColumnHeaders ? headerMetrics.value.height : 0))
const colWNum = (ci: number) => {
  const c = cols.value[ci]
  if (!c) return cellWidthPx.value
  const w = colWidths.value[c.name] ?? c.width ?? cellWidthPx.value
  return typeof w === "number" ? w : parseFloat(w) || cellWidthPx.value
}
const frozenLeftOf = (ci: number) => {
  let l = gutterW.value
  for (let j = 0; j < ci; j++) l += colWNum(j)
  return l
}
const frozenTopOf = (ri: number) => {
  let t = headH.value
  for (let i = 0; i < ri; i++) t += rowH(i)
  return t
}
const isFrozenRow = (ri: number) => ri < frozenRowsN.value
const isFrozenCol = (ci: number) => ci < frozenColsN.value

const cellInlineStyle = (ri: number, ci: number, name: string) => {
  const st: Record<string, string> = {}
  const fmt = cellFmtOf(ri, name)
  const col = colOf(name)
  const colBg = col?.cellBackground?.(state.value[ri]?.[name], state.value[ri] ?? {})
  const selected = inSelection(ri, name)
  let bg: string | undefined
  if (fmt?.bg) bg = fmt.bg
  else if (selected) bg = "var(--q-spreadsheet-range)"
  else if (colBg) bg = colBg
  else if (col?.background) bg = col.background
  else if (isFrozenRow(ri) || isFrozenCol(ci)) bg = "var(--q-spreadsheet-bg)"
  if (bg) st.backgroundColor = bg
  if (fmt?.color) st.color = fmt.color
  if (fmt?.bold) st.fontWeight = "700"
  if (fmt?.italic) st.fontStyle = "italic"
  if (isFrozenCol(ci)) st.left = frozenLeftOf(ci) + "px"
  if (isFrozenRow(ri)) st.top = frozenTopOf(ri) + "px"
  return Object.keys(st).length ? st : undefined
}
const cellFreezeClass = (ri: number, ci: number) =>
  cn(
    isFrozenRow(ri) && isFrozenCol(ci) && "q-spreadsheet__cell--frozen-both",
    isFrozenRow(ri) && !isFrozenCol(ci) && "q-spreadsheet__cell--frozen-row",
    !isFrozenRow(ri) && isFrozenCol(ci) && "q-spreadsheet__cell--frozen-col",
  )
const colheadInline = (ci: number) => (isFrozenCol(ci) ? { left: frozenLeftOf(ci) + "px" } : undefined)
const rownumInline = (ri: number) => (isFrozenRow(ri) ? { top: frozenTopOf(ri) + "px" } : undefined)

// ════════ Filtres par colonne ════════
const FILTER_BLANK = "__q_spreadsheet_blank__"
const filters = ref<Record<string, string[] | null>>({})
/**
 * Valeurs d'une cellule vues par le filtre : un tableau donne **une valeur par élément**
 * (un `multiselect` compte donc dans chaque valeur qu'il contient), une cellule vide `[null]`.
 */
const filterValuesOf = (raw: any): any[] => {
  if (Array.isArray(raw)) {
    const values = raw.filter((v) => !isBlankValue(v))
    // Fichier joint : la valeur filtrante est le **nom** du fichier, pas l'objet
    const mapped = values.map((v) => (isAttachment(v) ? v.name : v))
    return mapped.length ? mapped : [null]
  }
  return isBlankValue(raw) ? [null] : [raw]
}
const filterKeyOf = (value: any) => (isBlankValue(value) ? FILTER_BLANK : String(value))
const activeFilterOf = (name: string) => filters.value[name] ?? null
const hasFilterFor = (name: string) => {
  const v = filters.value[name]
  return !!v && v.length > 0
}
const hasActiveFilters = computed(() =>
  Object.values(filters.value).some((v) => v !== null && v.length > 0),
)
const rowFilteredOut = (r: number) => {
  for (const [name, allowed] of Object.entries(filters.value)) {
    if (!allowed || !allowed.length) continue
    const keys = filterValuesOf(state.value[r]?.[name]).map(filterKeyOf)
    // Un `multiselect` retient la ligne si **au moins une** de ses valeurs est autorisée
    if (!keys.some((k) => allowed.includes(k))) return true
  }
  return false
}
// Lignes / colonnes masquées (Hide) + règles conditionnelles + fusions
const hiddenRows = ref<number[]>([])
const hiddenCols = ref<string[]>([])
const hiddenRowSet = computed(() => new Set(hiddenRows.value))
const isRowHidden = (r: number) => hiddenRowSet.value.has(r)
const isColHiddenName = (name: string) => hiddenCols.value.includes(name)
const visibleColsCount = computed(
  () => cols.value.length - hiddenCols.value.filter((n) => colOf(n)).length,
)
type MergeRange = QSpreadsheetMerge
const merges = ref<MergeRange[]>([])
type CondRule = QSpreadsheetCondRule
const condRules = ref<CondRule[]>([])
const evalRuleFormula = (expr: string, r: number): boolean => {
  try {
    const v = evaluateFormula(expr, {
      row: r,
      resolveField: () => undefined,
      resolveCell: (rr, cc) => {
        const ev = evaluated.value[rr]?.[cc]
        if (ev === undefined || ev === null) return null
        return ev as FormulaValue
      },
    })
    if (isError(v)) return false
    if (typeof v === "boolean") return v
    if (typeof v === "number") return v !== 0
    return String(v).trim().toUpperCase() === "TRUE"
  } catch {
    return false
  }
}
const condRuleOf = (r: number, c: number, name?: string): CondRule | undefined =>
  condRules.value.find((rule) => {
    if (rule.colName !== undefined) {
      if (name === undefined || rule.colName !== name) return false
      return true
    }
    return r >= rule.r0 && r <= rule.r1 && c >= rule.c0 && c <= rule.c1
  })

const visibleRows = computed<number[]>(() => {
  const out: number[] = []
  for (let r = 0; r < state.value.length; r++) {
    if (isRowHidden(r)) continue
    if (hasActiveFilters.value && rowFilteredOut(r)) continue
    out.push(r)
  }
  return out
})
const visibleSet = computed(() => new Set(visibleRows.value))
const isRowVisible = (r: number) => !hasActiveFilters.value || visibleSet.value.has(r)

// ════════ Virtualisation des lignes (grandes grilles) ════════
const VIRTUAL_MIN = 150
const VIRTUAL_OVERSCAN = 12
const virtualOn = computed(
  () =>
    (props.virtualScroll ?? true) &&
    visibleRows.value.length > VIRTUAL_MIN &&
    frozenRowsN.value === 0 &&
    merges.value.length === 0,
)
interface VisRow {
  top: number
  h: number
  bottom: number
}
const visInfo = computed<{ rows: VisRow[]; total: number }>(() => {
  const vr = visibleRows.value
  let top = headH.value
  const rows: VisRow[] = vr.map((ri) => {
    const h = rowH(ri)
    const info = { top, h, bottom: top + h }
    top += h
    return info
  })
  return { rows, total: top }
})
const renderRange = ref<{ start: number; end: number }>({ start: 0, end: -1 })
const topPad = ref(0)
const bottomPad = ref(0)
const pendingFocus = ref<{ row: number; col: string } | null>(null)
const flushPendingFocus = () => {
  if (!pendingFocus.value) return
  const pf = pendingFocus.value
  const idx = visibleRows.value.indexOf(pf.row)
  const { start, end } = renderRange.value
  if (idx < 0 || idx < start || idx > end) return
  pendingFocus.value = null
  focusCell(pf.row, pf.col)
}
const renderRows = computed<number[]>(() => {
  if (!virtualOn.value) return visibleRows.value
  const { start, end } = renderRange.value
  return end >= start ? visibleRows.value.slice(start, end + 1) : []
})
const updateRange = () => {
  const info = visInfo.value
  const n = info.rows.length
  const el = scrollEl.value
  if (!virtualOn.value || !n || !el) {
    renderRange.value = { start: 0, end: n - 1 }
    topPad.value = 0
    bottomPad.value = 0
    return
  }
  const top = Math.max(0, el.scrollTop)
  const bottom = top + Math.max(el.clientHeight || 60, 60)
  let lo = 0
  let hi = n - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (info.rows[mid]!.bottom > top) hi = mid
    else lo = mid + 1
  }
  const start = Math.max(0, lo - VIRTUAL_OVERSCAN)
  let end = start
  while (end < n && info.rows[end]!.top < bottom + VIRTUAL_OVERSCAN * cellHeightPx.value) end++
  end = Math.min(n - 1, end + VIRTUAL_OVERSCAN)
  renderRange.value = { start, end }
  topPad.value = Math.max(0, info.rows[start]!.top - headH.value)
  bottomPad.value = Math.max(0, info.total - info.rows[end]!.bottom)
  // La ligne cible est maintenant rendue : on peut la focuser
  if (pendingFocus.value) nextTick(flushPendingFocus)
}
watch([visibleRows, rowHeights], () => {
  if (virtualOn.value) nextTick(updateRange)
  else updateRange()
})
const ensureRowVisible = (realRow: number) => {
  if (!virtualOn.value) return
  const idx = visibleRows.value.indexOf(realRow)
  const el = scrollEl.value
  if (idx < 0 || !el) return
  const { start, end } = renderRange.value
  if (idx >= start && idx <= end) return
  const info = visInfo.value.rows[idx]
  if (!info) return
  // scroll-behavior: smooth (CSS) anime la remontée / descente ; le focus est
  // différé jusqu'à ce que la ligne soit effectivement rendue par la fenêtre
  pendingFocus.value = { row: realRow, col: cols.value[sel.value?.column ? colIndex(sel.value.column) : 0]?.name ?? "" }
  el.scrollTop = Math.max(0, info.top - headH.value - VIRTUAL_OVERSCAN * cellHeightPx.value)
  updateRange()
}

interface FilterValueItem {
  key: string
  blank: boolean
  label: string
  count: number
  active: boolean
}
const filterValueItems = (name: string): FilterValueItem[] => {
  const col = colOf(name)
  const map = new Map<string, { blank: boolean; raw: any; count: number }>()
  // Une cellule à choix multiples alimente une entrée **par valeur** qu'elle contient
  for (const row of state.value) {
    for (const value of filterValuesOf(row?.[name])) {
      const key = filterKeyOf(value)
      const found = map.get(key)
      if (found) found.count++
      else map.set(key, { blank: isBlankValue(value), raw: value, count: 1 })
    }
  }
  const allowed = activeFilterOf(name)
  const isChoice = col?.type === "select" || col?.type === "multiselect"
  const items: FilterValueItem[] = [...map.entries()].map(([key, info]) => {
    let label: string
    if (info.blank) label = t("blanks")
    else if (isChoice && col) label = choiceText(col, info.raw)
    else label = String(info.raw)
    return { key, blank: info.blank, label, count: info.count, active: allowed ? allowed.includes(key) : true }
  })
  items.sort((a, b) => a.label.localeCompare(b.label))
  return items
}
const setFilterAll = (name: string) => {
  pushHistory()
  filters.value = { ...filters.value, [name]: null }
}
const setFilterOnly = (name: string, keys: string[]) => {
  pushHistory()
  filters.value = { ...filters.value, [name]: keys.length ? keys : null }
}
const toggleFilterValue = (name: string, key: string) => {
  pushHistory()
  const cur = activeFilterOf(name)
  const arr = cur ? [...cur] : []
  const i = arr.indexOf(key)
  if (i >= 0) arr.splice(i, 1)
  else arr.push(key)
  filters.value = { ...filters.value, [name]: arr.length ? arr : null }
}

// ════════ Menus (clic droit + filtre colonne) ════════
type CtxKind = "cell" | "row" | "col"
const ctxMenu = ref<{ kind: CtxKind; x: number; y: number } | null>(null)
const ctxRoot = ref<HTMLElement | null>(null)
const filterMenu = ref<{ ci: number; x: number; y: number } | null>(null)
const filterRoot = ref<HTMLElement | null>(null)
const filterSearch = ref("")

const placePop = (el: HTMLElement, x: number, y: number) => {
  const mw = el.offsetWidth
  const mh = el.offsetHeight
  let lx = x
  let ty = y
  if (x + mw > window.innerWidth - 8) lx = Math.max(8, window.innerWidth - mw - 8)
  if (y + mh > window.innerHeight - 8) ty = Math.max(8, window.innerHeight - mh - 8)
  el.style.left = lx + "px"
  el.style.top = ty + "px"
}
const openCtx = (kind: CtxKind, e: MouseEvent) => {
  e.preventDefault()
  e.stopPropagation()
  if (props.disable) return
  ctxMenu.value = { kind, x: e.clientX, y: e.clientY }
  nextTick(() => {
    if (ctxRoot.value) placePop(ctxRoot.value, e.clientX, e.clientY)
  })
}
const closeCtx = () => {
  ctxMenu.value = null
}
const openFilter = (ci: number, e: MouseEvent) => {
  e.preventDefault()
  e.stopPropagation()
  filterSearch.value = ""
  filterMenu.value = { ci, x: e.clientX, y: e.clientY }
  nextTick(() => {
    if (filterRoot.value) placePop(filterRoot.value, e.clientX, e.clientY)
  })
}
const closeFilter = () => {
  filterMenu.value = null
}
const closePops = () => {
  closeCtx()
  closeFilter()
}

// ════════ Détail d'une erreur de formule (clic sur la cellule) ════════
// Une cellule en erreur n'affiche que `#DIV/0!`, `#NAME?`, `#ERROR!`… — impossible de savoir
// *pourquoi* sans ouvrir la formule et deviner. Le moteur (`lib/formula.ts`) attache
// maintenant un `detail` à chaque `FormulaError` ; à défaut, on retombe sur une explication
// par code. Un clic sur la cellule ouvre un panneau (code · message · formule · réf. A1) et
// `title` donne la même chose au survol.
const ERR_HINTS: Record<string, UiKey> = {
  "#DIV/0!": "errDiv",
  "#NAME?": "errName",
  "#VALUE!": "errValue",
  "#REF!": "errRef",
  "#N/A": "errNa",
  "#CYCLE!": "errCycle",
  "#ERROR!": "fxSyntax",
}

/** Panneau ouvert : position d'ancrage + cellule concernée */
const errPop = ref<{ row: number; column: string; x: number; y: number } | null>(null)
const errPopEl = ref<HTMLElement | null>(null)

/** `FormulaError` évaluée d'une cellule (undefined si la cellule n'est pas en erreur) */
const formulaErrorAt = (row: number, column: string): FormulaError | undefined => {
  const v = evalAt(row, column)
  return isError(v) ? v : undefined
}

/** Référence A1 d'une cellule, offset de pagination compris (`C7`) */
const cellRefOf = (row: number, column: string): string => {
  const ci = colIndex(column)
  return ci === -1 ? column : colLetter(ci) + (rowOffset.value + row + 1)
}

/** Message du moteur s'il existe, sinon explication générique du code d'erreur */
const errMessageOf = (code: string, detail?: string): string =>
  detail || t(ERR_HINTS[code] ?? "errUnknown")
const errDetailOf = (e: FormulaError): string => errMessageOf(e.code, e.detail)

const errPopInfo = computed(() => {
  const p = errPop.value
  if (!p) return null
  const e = formulaErrorAt(p.row, p.column)
  if (!e) return null // la formule a été corrigée entre-temps
  return {
    code: e.code,
    detail: errDetailOf(e),
    formula: String(cellValue(p.row, p.column) ?? ""),
    ref: cellRefOf(p.row, p.column),
    x: p.x,
    y: p.y,
  }
})

const openError = (row: number, column: string, e?: MouseEvent) => {
  // Double-clic = édition (2e clic d'un dblclick) : on n'ouvre/ne rouvre pas le panneau
  if (e && e.detail > 1) return
  if (!formulaErrorAt(row, column)) {
    closeError()
    return
  }
  const td = (e?.currentTarget as HTMLElement | null) ?? null
  const rect = td?.getBoundingClientRect()
  const x = rect ? rect.left : 12
  const y = rect ? rect.bottom + 4 : 12
  errPop.value = { row, column, x, y }
  nextTick(() => {
    if (errPopEl.value) placePop(errPopEl.value, x, y)
  })
}
const closeError = () => {
  errPop.value = null
}

// ════════ Lecture du texte complet d'une cellule `textarea` ════════
// La cellule repliée tient sur **une** ligne (« … ») : en lecture seule
// (`readonly`, `editable: false`, `cellReadonly`, `lockedRanges`), un clic ouvre le contenu
// entier dans une modale — qui se ferme aussi avec le bouton retour Android (via QDialog).
const preview = ref<{ row: number; column: string } | null>(null)
// Visibilité **séparée** des données : le contenu reste pendant l'animation de fermeture
const previewVisible = ref(false)
const previewCopied = ref(false)
let previewCopyTimer: ReturnType<typeof setTimeout> | undefined

const closePreview = () => {
  previewVisible.value = false
  previewCopied.value = false
}

/** Modale ouverte (`v-model` de QDialog) */
const previewOpen = computed({
  get: () => previewVisible.value,
  set: (v: boolean) => {
    if (!v) closePreview()
  },
})

/** Contenu (et compteurs) de la cellule en cours de lecture */
const previewInfo = computed(() => {
  const p = preview.value
  if (!p) return null
  const col = colOf(p.column)
  const text = cellText(p.row, p.column)
  return {
    text,
    title: col?.label || col?.name || "",
    ref: cellRefOf(p.row, p.column),
    stats: textareaStats(text),
  }
})

const openPreview = (row: number, column: string) => {
  if (colOf(column)?.type !== "textarea") return
  if (cellText(row, column) === "") return
  closeError()
  closePops()
  previewCopied.value = false
  preview.value = { row, column }
  previewVisible.value = true
}

const copyPreview = async () => {
  const text = previewInfo.value?.text ?? ""
  if (!text || typeof navigator === "undefined" || !navigator.clipboard?.writeText) return
  try {
    await navigator.clipboard.writeText(text)
    previewCopied.value = true
    if (previewCopyTimer) clearTimeout(previewCopyTimer)
    previewCopyTimer = setTimeout(() => {
      previewCopied.value = false
    }, 1600)
  } catch {
    // Presse-papiers refusé (permissions, contexte non sécurisé) : rien à faire
  }
}

/**
 * Clic sur une cellule : erreur de formule → panneau d'explication ; `textarea` en lecture
 * seule → dialogue de lecture du texte complet. Le 2e clic d'un double-clic est ignoré
 * (il déclenche l'**édition**) ; la sélection, elle, est déjà faite par `pointerdown`.
 */
const onCellClick = (row: number, col: QSpreadsheetColumn, e: MouseEvent) => {
  if (e.detail > 1) return
  if (formulaErrorAt(row, col.name)) {
    openError(row, col.name, e)
    return
  }
  closeError()
  if (col.type === "textarea" && isCellLocked(row, col.name)) openPreview(row, col.name)
}

// ─── Événement `error` : une erreur de formule = un événement ───
/** Erreurs de la page courante (calcul pur : `collectFormulaErrors`). */
const formulaErrors = computed(() =>
  collectFormulaErrors(evaluated.value, cols.value, state.value),
)

/** Contexte complet d'une erreur (ce que reçoit l'app dans `@error`). */
const formulaErrorPayload = (e: FormulaErrorReport): QSpreadsheetFormulaError => {
  const ci = colIndex(e.column)
  return {
    code: e.code,
    message: errMessageOf(e.code, e.detail),
    detail: e.detail,
    formula: e.formula,
    row: e.row,
    absoluteRow: rowOffset.value + e.row,
    column: e.column,
    columnIndex: ci,
    columnLetter: ci === -1 ? "" : colLetter(ci),
    ref: cellRefOf(e.row, e.column),
    rowData: state.value[e.row] ?? {},
  }
}

/** Signatures déjà signalées — on n'émet que le **nouveau** (pas à chaque recalcul). */
let emittedErrorKeys = new Set<string>()
const emitNewFormulaErrors = () => {
  const next = new Set<string>()
  for (const e of formulaErrors.value) {
    const key = formulaErrorKey(e)
    next.add(key)
    if (emittedErrorKeys.has(key)) continue
    emit("error", formulaErrorPayload(e))
  }
  emittedErrorKeys = next
}
// Pas de `immediate` : en SSR un watcher immédiat appellerait le listener **côté serveur**.
// `onMounted` signale l'état initial, côté client uniquement.
watch(formulaErrors, emitNewFormulaErrors)
onMounted(emitNewFormulaErrors)

/** Liste courante des erreurs de formule (même payload que `@error`) — exposée au parent. */
const getFormulaErrors = () => formulaErrors.value.map(formulaErrorPayload)
const onCellContext = (ri: number, name: string, e: MouseEvent) => {
  if (props.disable) return
  select(ri, name)
  openCtx("cell", e)
}
const onRowContext = (ri: number, e: MouseEvent) => {
  if (props.disable) return
  selectRow(ri, e.shiftKey)
  openCtx("row", e)
}
const onColContext = (ci: number, e: MouseEvent) => {
  if (props.disable) return
  selectCol(ci, e.shiftKey)
  openCtx("col", e)
}
const onDocPointerDown = (e: PointerEvent) => {
  const t = e.target as HTMLElement
  if (!t || !t.closest) return
  // Un clic **hors de l'éditeur** ferme l'édition — sans lui voler le focus :
  // le `blur` ne suffit pas si la cible n'est pas focusable (fond de page, `<div>`…).
  // Condition : ne rien faire seulement si le clic est dans **notre** éditeur (une autre
  // instance du tableur peut avoir le sien ouvert).
  if (editing.value && !(rootRef.value?.contains(t) && t.closest(".q-spreadsheet__editor"))) {
    commitEdit()
  }
  if (
    (ctxMenu.value && !t.closest(".q-spreadsheet__ctx")) ||
    (filterMenu.value && !t.closest(".q-spreadsheet__fpop") && !t.closest(".q-spreadsheet__fbtn"))
  ) {
    closePops()
  }
  // Panneau d'erreur : fermé dès qu'on clique en dehors (hors grille et hors panneau) —
  // un clic **dans** la grille est arbitré par `openError` (repositionne ou ferme).
  if (errPop.value && !t.closest(".q-spreadsheet__errpop") && !rootRef.value?.contains(t)) {
    closeError()
  }
}

// actions du menu contextuel
const canEdit = computed(() => !props.readonly && !props.disable)
const doCut = async () => {
  await copySelection()
  clearSelection()
  closeCtx()
}
const doCopy = async () => {
  await copySelection()
  closeCtx()
}
const doPaste = async () => {
  await pasteClip()
  closeCtx()
}
const doClearCells = () => {
  clearSelection()
  closeCtx()
}
/** Menu contextuel : lire le texte complet d'une cellule `textarea` (même en écriture) */
const doPreviewText = () => {
  const s = sel.value
  closeCtx()
  if (s) openPreview(s.row, s.column)
}
const activeColName = computed(() => sel.value?.column ?? colNameAt(0))
const doSortBy = (desc = false) => {
  sortByColumn(activeColName.value, desc)
  closeCtx()
}

// ─── Insertion au curseur (lignes / colonnes) ───
const insertRowAt = (pos: "above" | "below") => {
  if (!canEdit.value) return
  if (!canAddRow.value) return
  pushHistory()
  purgeMergesAndRules()
  if (!state.value.length) {
    addRow()
    closeCtx()
    return
  }
  const rect = selRect.value
  const anchor = sel.value
  const at = rect
    ? pos === "above"
      ? rect.r0
      : rect.r1 + 1
    : anchor
      ? pos === "above"
        ? anchor.row
        : anchor.row + 1
      : state.value.length
  const idx = Math.max(0, Math.min(state.value.length, at))
  const next = [...state.value]
  next.splice(idx, 0, blankRow(idx))
  state.value = next
  shiftRowKeys(idx, 1)
  emit("update:rows", next)
  emit("structure-change", { rows: next, columns: cols.value, reason: "add-row" })
  if (cols.value.length) select(idx, anchor?.column ?? colNameAt(0))
  closeCtx()
}
const insertColumnAt = (pos: "left" | "right") => {
  if (!canEdit.value) return
  pushHistory()
  purgeMergesAndRules()
  const rect = selRect.value
  const anchor = sel.value
  const fromIdx = anchor ? colIndex(anchor.column) : 0
  const at = rect
    ? pos === "left"
      ? rect.c0
      : rect.c1 + 1
    : fromIdx + (pos === "left" ? 0 : 1)
  const idx = Math.max(0, Math.min(cols.value.length, at))
  let n = cols.value.length + 1
  const used = new Set(cols.value.map((c) => c.name))
  let name = "column" + n
  while (used.has(name)) name = "column" + ++n
  const col: QSpreadsheetColumn = { name, label: "Column " + n, type: "text" }
  const nextCols = [...cols.value]
  nextCols.splice(idx, 0, col)
  cols.value = nextCols
  colWidths.value = { ...colWidths.value, [name]: cellWidthPx.value }
  const nextRows = state.value.map((r) => ({ ...r, [name]: "" }))
  state.value = nextRows
  emit("update:columns", nextCols)
  emit("update:rows", nextRows)
  emit("structure-change", { rows: nextRows, columns: nextCols, reason: "add-column" })
  if (state.value.length) select(anchor?.row ?? 0, name)
  closeCtx()
}

// ─── Rendu badge (option select) ───
const badgeStyle = (opt: QSpreadsheetCellOption) => {
  if (opt.color) {
    return { backgroundColor: colorValue(opt.color), color: foregroundFor(opt.color) }
  }
  return undefined // style par défaut via CSS
}

const badgeOf = (col: QSpreadsheetColumn | undefined, val: any) => {
  if (col?.type !== "select" || !col.chip) return undefined
  const opt = cellOptionsOf(col).find((o) => o.value === val)
  if (!opt) return undefined
  return { label: opt.label, style: badgeStyle(opt) }
}

/** Badges d'une cellule `multiselect` + `chip` : un badge coloré par valeur sélectionnée */
const multiBadges = (col: QSpreadsheetColumn | undefined, val: any) => {
  if (col?.type !== "multiselect" || !col.chip) return []
  return multiValues(val).map((v) => {
    const opt = cellOptionsOf(col).find((o) => o.value === v)
    return {
      label: String(opt?.label ?? v),
      style: badgeStyle(opt ?? { value: v, label: String(v) }),
    }
  })
}

// ════════ Autofill (poignée de recopie en bas-droite) ════════
interface FillRect {
  r0: number
  r1: number
  c0: number
  c1: number
}
const showFill = computed(
  () =>
    !props.readonly &&
    !props.disable &&
    !!sel.value &&
    !!selRect.value &&
    !editing.value &&
    cols.value.length > 0 &&
    state.value.length > 0,
)
const fillHandleStyle = ref<Record<string, string>>({})
const fillBase = ref<FillRect | null>(null)
const fillTarget = ref<FillRect | null>(null)
const fillDragging = ref(false)
const fillCopy = ref(false)

const updateFillHandle = () => {
  if (!showFill.value || !scrollEl.value) {
    fillHandleStyle.value = {}
    return
  }
  const s = sel.value!
  const td = scrollEl.value.querySelector<HTMLElement>(
    `td[data-row="${s.row}"][data-col="${escAttr(s.column)}"]`,
  )
  if (!td) {
    fillHandleStyle.value = {}
    return
  }
  const sc = scrollEl.value.getBoundingClientRect()
  const tr = td.getBoundingClientRect()
  fillHandleStyle.value = {
    left: tr.right - sc.left + scrollEl.value.scrollLeft - 4 + "px",
    top: tr.bottom - sc.top + scrollEl.value.scrollTop - 4 + "px",
  }
}
watch([sel, state], () => nextTick(updateFillHandle))

const inFillTargetCell = (r: number, c: number) => {
  const t = fillTarget.value
  return !!t && r >= t.r0 && r <= t.r1 && c >= t.c0 && c <= t.c1
}
const inFillBaseCell = (r: number, c: number) => {
  const b = fillBase.value
  return !!b && r >= b.r0 && r <= b.r1 && c >= b.c0 && c <= b.c1
}
const fillCellClass = (r: number, c: number) =>
  cn(
    fillDragging.value &&
      !inFillBaseCell(r, c) &&
      inFillTargetCell(r, c) &&
      "q-spreadsheet__cell--fill",
  )

const startFill = (e: PointerEvent) => {
  if (!showFill.value || !selRect.value) return
  e.preventDefault()
  e.stopPropagation()
  const rect = selRect.value!
  fillBase.value = { r0: rect.r0, r1: rect.r1, c0: rect.c0, c1: rect.c1 }
  fillTarget.value = { ...fillBase.value }
  fillDragging.value = true
  fillCopy.value = e.ctrlKey || e.metaKey
  window.addEventListener("pointermove", onFillMove)
  window.addEventListener("pointerup", endFill)
}
const cellAtPoint = (e: PointerEvent): { r: number; c: number } | null => {
  const el = document.elementFromPoint(e.clientX, e.clientY)
  const td = el && el.closest ? (el.closest("td[data-row][data-col]") as HTMLElement | null) : null
  if (!td) return null
  const r = Number(td.dataset.row)
  const c = colIndex(td.dataset.col ?? "")
  if (!Number.isInteger(r) || r < 0 || c < 0 || c >= cols.value.length) return null
  return { r, c }
}
const onFillMove = (e: PointerEvent) => {
  const at = cellAtPoint(e)
  const b = fillBase.value
  if (!at || !b) return
  const t: FillRect = { ...b }
  if (at.r < t.r0) t.r0 = at.r
  if (at.r > t.r1) t.r1 = at.r
  if (at.c < t.c0) t.c0 = at.c
  if (at.c > t.c1) t.c1 = at.c
  fillTarget.value = t
  fillCopy.value = e.ctrlKey || e.metaKey
}
const endFill = () => {
  window.removeEventListener("pointermove", onFillMove)
  window.removeEventListener("pointerup", endFill)
  fillDragging.value = false
  applyFill()
  fillBase.value = null
  fillTarget.value = null
}

const applyFill = () => {
  const b = fillBase.value
  const t = fillTarget.value
  if (!b || !t || props.readonly || props.disable) return
  const same =
    t.r0 === b.r0 && t.r1 === b.r1 && t.c0 === b.c0 && t.c1 === b.c1
  if (same) return
  pushHistory()
  const h = b.r1 - b.r0 + 1
  const w = b.c1 - b.c0 + 1
  const vertDown = t.r1 > b.r1 && t.r0 === b.r0
  const vertUp = t.r0 < b.r0 && t.r1 === b.r1
  const horizRight = t.c1 > b.c1 && t.c0 === b.c0
  const horizLeft = t.c0 < b.c0 && t.c1 === b.c1
  const vertOnly = t.c0 === b.c0 && t.c1 === b.c1
  const horizOnly = t.r0 === b.r0 && t.r1 === b.r1
  const series = (vertDown && vertOnly) || (horizRight && horizOnly)

  for (let rr = t.r0; rr <= t.r1; rr++) {
    for (let cc = t.c0; cc <= t.c1; cc++) {
      if (rr >= b.r0 && rr <= b.r1 && cc >= b.c0 && cc <= b.c1) continue
      if (rr < 0 || rr >= state.value.length || cc < 0 || cc >= cols.value.length) continue
      const name = colNameAt(cc)
      const col = colOf(name)
      if (!col || isCellLocked(rr, name)) continue

      let val: any
      // Série numérique / dates (2 graines) vers le bas ou la droite (Ctrl = copie)
      if (
        !fillCopy.value &&
        vertDown &&
        vertOnly &&
        cc >= b.c0 &&
        cc <= b.c1 &&
        rr > b.r1
      ) {
        const s0 = state.value[b.r0]?.[name]
        const s1 = state.value[b.r1]?.[name]
        if (b.r1 > b.r0 && typeof s0 === "number" && typeof s1 === "number" && s1 !== s0) {
          const step = (s1 - s0) / (b.r1 - b.r0)
          val = s1 + step * (rr - b.r1)
        } else if (
          b.r1 > b.r0 &&
          typeof s0 === "string" &&
          typeof s1 === "string" &&
          ISO_DATE.test(s0) &&
          ISO_DATE.test(s1)
        ) {
          const d0 = +new Date(s0 + "T00:00:00Z")
          const d1 = +new Date(s1 + "T00:00:00Z")
          const step = Math.round((d1 - d0) / 86400000)
          if (step !== 0) val = isoAddDays(s1, step * (rr - b.r1))
        } else if (
          b.r1 > b.r0 &&
          col?.type === "time" &&
          typeof s0 === "string" &&
          typeof s1 === "string"
        ) {
          // Série d'heures : 09:00 puis 10:00 → 11:00, 12:00… (modulo 24 h)
          const t0 = timeToSeconds(s0)
          const t1 = timeToSeconds(s1)
          if (t0 !== undefined && t1 !== undefined && t1 !== t0) {
            const step = (t1 - t0) / (b.r1 - b.r0)
            val = secondsToTime(t1 + step * (rr - b.r1))
          }
        }
      } else if (
        !fillCopy.value &&
        horizRight &&
        horizOnly &&
        rr >= b.r0 &&
        rr <= b.r1 &&
        cc > b.c1
      ) {
        const cA = colNameAt(b.c0)
        const cB = colNameAt(b.c1)
        const s0 = state.value[rr]?.[cA]
        const s1 = state.value[rr]?.[cB]
        if (b.c1 > b.c0 && typeof s0 === "number" && typeof s1 === "number" && s1 !== s0) {
          const step = (s1 - s0) / (b.c1 - b.c0)
          val = s1 + step * (cc - b.c1)
        } else if (
          b.c1 > b.c0 &&
          col?.type === "time" &&
          typeof s0 === "string" &&
          typeof s1 === "string"
        ) {
          const t0 = timeToSeconds(s0)
          const t1 = timeToSeconds(s1)
          if (t0 !== undefined && t1 !== undefined && t1 !== t0) {
            const step = (t1 - t0) / (b.c1 - b.c0)
            val = secondsToTime(t1 + step * (cc - b.c1))
          }
        }
      }
      // Recopie du motif (source cyclique) — vers le bas, la droite, le haut,
      // la gauche, les formules étant décalées
      if (val === undefined) {
        const sr = b.r0 + (((rr - b.r0) % h) + h) % h
        const sc = b.c0 + (((cc - b.c0) % w) + w) % w
        let raw = state.value[sr]?.[colNameAt(sc)]
        if (typeof raw === "string" && raw.trim().startsWith("=")) {
          raw = shiftFormulaRefs(raw.trim(), rr - sr, cc - sc)
        }
        val = raw
      }
      const old = state.value[rr]?.[name]
      if (val !== old && !(val === undefined && (old === null || old === undefined || old === "")))
        setCellValue(rr, name, old, val)
    }
  }
  // Sélectionne la zone remplie (Excel garde la plage étendue)
  setSel({ row: t.r0, column: colNameAt(t.c0), endRow: t.r1, endColumn: colNameAt(t.c1) })
  nextTick(() => focusCell(b.r0, colNameAt(b.c0)))
}

const isActiveCol = (c: number) => {
  const rect = selRect.value
  if (!rect) return false
  return rect.c0 === c && rect.c1 === c && rect.r0 === 0 && rect.r1 === state.value.length - 1
}
const isActiveRow = (r: number) => {
  const rect = selRect.value
  if (!rect) return false
  return rect.r0 === r && rect.r1 === r && rect.c0 === 0 && rect.c1 === cols.value.length - 1
}

// ─── Largeur / resize des colonnes ───
const colWidths = ref<Record<string, string | number>>({})
const syncColWidths = () => {
  const next: Record<string, string | number> = {}
  // La prop `layout` est **déclarative** : ses largeurs gagnent sur `columns[].width` et sur
  // la largeur par défaut (sinon un changement de `columns` écraserait la mise en forme
  // restaurée).
  const fromLayout = props.layout?.widths
  for (const c of cols.value) {
    next[c.name] = fromLayout?.[c.name] ?? c.width ?? cellWidthPx.value
  }
  colWidths.value = next
}
// `cellWidthPx` fait partie des dépendances : changer `sizeCell` à l'exécution doit
// re-calculer les largeurs par défaut, sinon les colonnes (et leurs en-têtes) gardent
// l'ancienne largeur pendant que hauteur/polices ont déjà grandi. Les colonnes qui
// déclarent un `width` explicite ne bougent pas.
watch([cols, cellWidthPx], syncColWidths, { immediate: true, deep: true })

const widthStyle = (col: QSpreadsheetColumn) => {
  const w = colWidths.value[col.name] ?? col.width ?? cellWidthPx.value
  return typeof w === "number" ? w + "px" : w
}
const minW = (col: QSpreadsheetColumn) => (col.minWidth ?? 60) + "px"
const maxW = (col: QSpreadsheetColumn) => (col.maxWidth ?? 600) + "px"

const resizing = ref<{ col: QSpreadsheetColumn; x: number; w: number } | null>(null)
const startResize = (e: PointerEvent, col: QSpreadsheetColumn) => {
  if (props.disable) return
  pushHistory()
  e.preventDefault()
  e.stopPropagation()
  const current = colWidths.value[col.name]
  resizing.value = {
    col,
    x: e.clientX,
    w: typeof current === "number" ? current : cellWidthPx.value,
  }
  window.addEventListener("pointermove", onResizeMove)
  window.addEventListener("pointerup", endResize)
}
const onResizeMove = (e: PointerEvent) => {
  if (!resizing.value) return
  const { col, x, w } = resizing.value
  const next = Math.max(col.minWidth ?? 60, Math.min(col.maxWidth ?? 600, w + (e.clientX - x)))
  colWidths.value = { ...colWidths.value, [col.name]: next }
}
const endResize = () => {
  resizing.value = null
  window.removeEventListener("pointermove", onResizeMove)
  window.removeEventListener("pointerup", endResize)
}

const onPointerUpGlobal = (e: PointerEvent) => {
  isPointerDown.value = false
  endResize()
  endRowResize()
  const target = e.target as HTMLElement | null
  // Ne restaurer le focus de la grille que si le geste se termine **dans la grille**,
  // et jamais depuis l'éditeur / ses listes. Sinon `td.focus()` déclenche le `blur`
  // de l'input **avant** le `click` de l'option : `commitEdit()` ferme l'éditeur et
  // la valeur cliquée (`select` / `multiselect`) était perdue.
  if (!target?.closest?.(".q-spreadsheet__viewport")) return
  if (target.closest(".q-spreadsheet__editor")) return
  const s = sel.value
  if (s) focusCell(s.row, s.column)
}
const onViewportScroll = () => {
  positionEditor()
  updateFillHandle()
  updateViewportMetrics()
  updateRange()
  // Le panneau d'erreur est ancré en coordonnées écran : il ne suit pas le scroll.
  if (errPop.value) closeError()
}

/** Double-clic sur la poignée : étend la série jusqu'à la fin des données */
const fillHandleDbl = () => {
  if (!showFill.value) return
  const b = selRect.value
  if (!b) return
  const ends: number[] = []
  for (let c = b.c0; c <= b.c1; c++) {
    const name = colNameAt(c)
    if (!colOf(name)) continue
    let r = b.r1 + 1
    while (r < state.value.length && !isBlankValue(state.value[r]?.[name])) r++
    if (r - 1 > b.r1) ends.push(r - 1)
  }
  if (!ends.length) return
  const endRow = Math.min(...ends)
  fillBase.value = { r0: b.r0, r1: b.r1, c0: b.c0, c1: b.c1 }
  fillTarget.value = { r0: b.r0, r1: endRow, c0: b.c0, c1: b.c1 }
  applyFill()
  fillBase.value = null
  fillTarget.value = null
  nextTick(() => focusCell(b.r0, colNameAt(b.c0)))
}
const filterCol = computed(() => (filterMenu.value ? (cols.value[filterMenu.value.ci] ?? null) : null))
const filterName = computed(() => filterCol.value?.name ?? "")
const filterIsAll = computed(() => {
  const n = filterName.value
  if (!n) return true
  const v = filters.value[n]
  return !v || !v.length
})
const filterItemsFor = computed(() => {
  if (!filterMenu.value) return []
  const col = cols.value[filterMenu.value.ci]
  if (!col) return []
  const q = filterSearch.value.trim().toLowerCase()
  return filterValueItems(col.name).filter(
    (i) => !q || i.label.toLowerCase().includes(q),
  )
})
const filterToggleKey = (key: string) => toggleFilterValue(filterName.value, key)
const filterSelectAll = () => setFilterAll(filterName.value)
const filterClear = () => setFilterOnly(filterName.value, [])
const onFilterSearch = (e: Event) => {
  filterSearch.value = (e.target as HTMLInputElement).value
}

onMounted(() => {
  // Préremplissage automatique en premier : la référence initiale ci-dessous doit
  // l'inclure, sinon les défauts compteraient comme des « modifications ».
  prefillReady = true
  autoPrefill()
  // Colonnes calculées : mêmes règles — avant la référence de comparaison, sinon la formule
  // auto-posée compterait comme une « modification » de l'app.
  autoFormulaReady = true
  applyAutoFormula()
  // La mise en forme n'est connue qu'après le montage : à partir d'ici, tout changement
  // (redimensionnement, format, règle…) est émis dans `layout-change`.
  layoutReady = true
  // Référence initiale : à partir d'ici, toute différence avec elle = « modifié »
  trackReady = true
  acceptChanges()
  window.addEventListener("pointerup", onPointerUpGlobal)
  // Phase de CAPTURE : un `@pointerdown.stop` parent bloque sinon l'événement
  // avant `window` → menu contextuel / filtre jamais fermé au clic extérieur.
  window.addEventListener("pointerdown", onDocPointerDown, true)
  window.addEventListener("resize", onResize)
  nextTick(() => {
    updateViewportMetrics()
    updateRange()
  })
})
onBeforeUnmount(() => {
  window.removeEventListener("pointerup", onPointerUpGlobal)
  window.removeEventListener("pointerdown", onDocPointerDown, true)
  window.removeEventListener("resize", onResize)
  clearTimeout(layoutTimer)
  if (previewCopyTimer) clearTimeout(previewCopyTimer)
  endResize()
  endRowResize()
})
const onResize = () => {
  updateViewportMetrics()
  updateRange()
}

const heightStyle = computed(() =>
  typeof props.height === "number" ? props.height + "px" : props.height,
)

const effectiveRadius = useRadius("QSpreadsheet", () => props.radius)
const rootClasses = computed(() =>
  cn(
    "q-spreadsheet",
    props.dense && "q-spreadsheet--dense",
    props.flat && "q-spreadsheet--flat",
    props.bordered && "q-spreadsheet--bordered",
    props.dark && "q-spreadsheet--dark",
    props.readonly && "q-spreadsheet--readonly",
    props.disable && "q-spreadsheet--disable",
  ),
)

const cellContent = (row: number, col: QSpreadsheetColumn) => {
  const v = state.value[row]?.[col.name]
  if (col.type === "select" || col.type === "multiselect") {
    const text = choiceText(col, v)
    if (text !== "") return text
  }
  return cellText(row, col.name)
}

/**
 * Props des slots de cellule (`#cell-<nom>`, `#cell`) : tout ce qu'un composant
 * personnalisé peut vouloir, sans que le template ait à connaître l'API interne.
 * `setValue` passe par l'historique et les événements (`cell-change`, `update:rows`).
 */
const cellSlotProps = (row: number, col: QSpreadsheetColumn, columnIndex: number) => ({
  row: state.value[row] ?? {},
  rowIndex: row,
  column: col,
  columnIndex,
  value: cellValue(row, col.name),
  text: cellText(row, col.name),
  setValue: (next: any) => setCellValue(row, col.name, state.value[row]?.[col.name], next),
})

const editingCol = computed(() => (editing.value ? colOf(editing.value.column) : undefined))

const selLabel = computed(() => {
  if (!sel.value) return ""
  const ci = colIndex(sel.value.column)
  if (ci === -1) return ""
  return colLetter(ci) + (rowOffset.value + sel.value.row + 1)
})

const optionIsActive = (opt: QSpreadsheetCellOption) => activeOption.value === opt

const focus = () => rootEl.value?.focus()

// ════════ Multi-feuilles (classeur) ════════
interface SheetExtras {
  cols: QSpreadsheetColumn[]
  widths: Record<string, number | string>
  filters: Record<string, string[] | null>
  formats: Record<string, CellFormat>
  rowHeights: Record<number, number>
  rules: CondRule[]
  merges: MergeRange[]
  hiddenRows: number[]
  hiddenCols: string[]
}
const sheetsMode = computed(() => Array.isArray(props.sheets))
const multiMode = computed(() => sheetsMode.value && (props.sheets?.length ?? 0) > 0)
const localSheets = ref<QSpreadsheetSheet[]>([])
const sheetIdx = ref(0)
const sheetMeta = ref<Record<string, SheetExtras>>({})
const switching = ref(false)

const makeExtras = (cols: QSpreadsheetColumn[]): SheetExtras => {
  const widths: Record<string, number | string> = {}
  for (const c of cols) widths[c.name] = c.width ?? cellWidthPx.value
  return {
    cols: cols.map((c) => ({ ...c })),
    widths,
    filters: {},
    formats: {},
    rowHeights: {},
    rules: [],
    merges: [],
    hiddenRows: [],
    hiddenCols: [],
  }
}
const persistCurrent = () => {
  const s = localSheets.value[sheetIdx.value]
  if (!s) return
  const key = s.key!
  s.rows = state.value.map((r) => ({ ...r }))
  s.columns = cols.value.map((c) => ({ ...c }))
  const ext = sheetMeta.value[key] ?? makeExtras(cols.value)
  ext.cols = cols.value.map((c) => ({ ...c }))
  ext.widths = { ...colWidths.value }
  ext.filters = JSON.parse(JSON.stringify(filters.value))
  ext.formats = { ...cellFmt.value }
  ext.rowHeights = { ...rowHeights.value }
  ext.rules = condRules.value.map((r) => ({ ...r }))
  ext.merges = merges.value.map((m) => ({ ...m }))
  ext.hiddenRows = [...hiddenRows.value]
  ext.hiddenCols = [...hiddenCols.value]
  sheetMeta.value = { ...sheetMeta.value, [key]: ext }
}
const loadSheetIntoEngine = (idx: number) => {
  const s = localSheets.value[idx]
  if (!s) return
  const key = s.key!
  let ext = sheetMeta.value[key]
  if (!ext) {
    const colsArr = s.columns && s.columns.length ? s.columns : deriveCols(s.rows ?? [])
    const fresh = makeExtras(colsArr)
    // Le watcher de colonnes recale les largeurs depuis col.width : on les y grave
    fresh.cols = fresh.cols.map((c) => ({
      ...c,
      width: fresh.widths[c.name] ?? c.width,
    }))
    ext = fresh
    sheetMeta.value = { ...sheetMeta.value, [key]: ext }
  }
  cols.value = ext.cols.map((c) => ({ ...c, type: c.type ?? "text", options: c.options ?? [] }))
  ensureRowKeys(s.rows)
  state.value = (s.rows ?? []).map((r) => ({ ...r }))
  cellFmt.value = { ...ext.formats }
  rowHeights.value = { ...ext.rowHeights }
  filters.value = JSON.parse(JSON.stringify(ext.filters))
  condRules.value = (ext.rules ?? []).map((r) => ({ ...r }))
  merges.value = (ext.merges ?? []).map((m) => ({ ...m }))
  hiddenRows.value = [...(ext.hiddenRows ?? [])]
  hiddenCols.value = [...(ext.hiddenCols ?? [])]
  colWidths.value = { ...ext.widths }
  setSel(null)
  editing.value = null
  history.clear()
  if (scrollEl.value) scrollEl.value.scrollTop = 0
}
/**
 * Forme **canonique** d'un descripteur de colonne — celle que manipule le moteur (type par
 * défaut, options, largeur résolue). Normaliser dès l'entrée évite qu'une feuille inactive paraisse
 * « modifiée » à son premier chargement (le moteur normalise en sortant de `localSheets`).
 */
const canonicalColumns = (columns: QSpreadsheetColumn[] | undefined): QSpreadsheetColumn[] =>
  (columns ?? []).map((c) => ({
    ...c,
    type: c.type ?? "text",
    options: c.options ?? [],
    width: c.width ?? cellWidthPx.value,
  }))

watch(
  () => props.sheets,
  (v) => {
    if (!Array.isArray(v)) {
      localSheets.value = []
      return
    }
    if (v === localSheets.value) return
    const prevKey = localSheets.value[sheetIdx.value]?.key
    let n = 1
    localSheets.value = v.map((s) => {
      // `num` capturé AVANT l'incrément : clé **et** nom par défaut partagent le même numéro
      // (sinon le 1er onglet s'appelait « Sheet 2 »).
      const num = n++
      // Clés injectées sur les objets du parent (comme pour `rows`) : chaque feuille est
      // identifiable avant même d'être ouverte
      ensureRowKeys(s.rows)
      return {
        ...s,
        key: s.key ?? "sheet-" + num,
        name: s.name ?? sheetName(num),
        rows: (s.rows ?? []).map((r) => ({ ...r })),
        columns: s.columns ? canonicalColumns(s.columns) : undefined,
      }
    })
    let idx = localSheets.value.findIndex((s) => s.key === prevKey)
    if (idx < 0) idx = 0
    sheetIdx.value = idx
    switching.value = true
    loadSheetIntoEngine(idx)
    switching.value = false
    // Classeur **externe** (nouveau document) → nouvelle référence de comparaison
    if (trackReady) acceptChanges()
  },
  { immediate: true },
)
// Synchronise le record courant à chaque mutation de données / colonnes
watch([state, cols], () => {
  if (!multiMode.value || switching.value) return
  persistCurrent()
  emit("update:sheets", localSheets.value)
})

const activeSheetName = computed(() => {
  const s = localSheets.value[sheetIdx.value]
  if (s) return s.name ?? sheetName(sheetIdx.value + 1)
  return props.sheets?.[0]?.name ?? sheetName(1)
})
const sheetRename = ref<{ idx: number; val: string } | null>(null)
const startSheetRename = (idx: number) => {
  sheetRename.value = { idx, val: localSheets.value[idx]?.name ?? "" }
}
const commitSheetRename = () => {
  if (sheetRename.value) {
    const s = localSheets.value[sheetRename.value.idx]
    if (s) {
      s.name = sheetRename.value.val.trim() || s.name
      emit("update:sheets", localSheets.value)
      // Renommage : mutation « en place » d'une feuille → delta recalculé explicitement
      recomputeChanges()
    }
    sheetRename.value = null
  }
}
const goSheet = (idx: number) => {
  if (idx === sheetIdx.value || !multiMode.value) return
  persistCurrent()
  sheetIdx.value = idx
  switching.value = true
  loadSheetIntoEngine(idx)
  switching.value = false
}
const addSheet = () => {
  if (!sheetsMode.value) return
  if (!multiMode.value) {
    // premier onglet (propriété sheets vide) — devient multi
    const first: QSpreadsheetSheet = {
      key: "sheet-1",
      name: sheetName(1),
      columns: cols.value.map((c) => ({ ...c })),
      rows: state.value.map((r) => ({ ...r })),
    }
    localSheets.value = [first]
    sheetMeta.value = { "sheet-1": makeExtras(cols.value) }
    sheetIdx.value = 0
  }
  const num = localSheets.value.length + 1
  const key = "sheet-" + num + "-" + Date.now().toString(36)
  const sheet: QSpreadsheetSheet = { key, name: sheetName(num), rows: [], columns: [] }
  localSheets.value = [...localSheets.value, sheet]
  sheetMeta.value = { ...sheetMeta.value, [key]: makeExtras([]) }
  persistCurrent()
  sheetIdx.value = localSheets.value.length - 1
  switching.value = true
  loadSheetIntoEngine(sheetIdx.value)
  switching.value = false
  emit("update:sheets", localSheets.value)
}
const removeSheet = (idx: number) => {
  if (!multiMode.value || localSheets.value.length <= 1) return
  persistCurrent()
  const key = localSheets.value[idx]?.key
  const next = localSheets.value.filter((_, i) => i !== idx)
  localSheets.value = next
  if (key) {
    const meta = { ...sheetMeta.value }
    delete meta[key]
    sheetMeta.value = meta
  }
  const ni = Math.min(idx, next.length - 1)
  sheetIdx.value = ni
  switching.value = true
  loadSheetIntoEngine(ni)
  switching.value = false
  emit("update:sheets", localSheets.value)
}

// ════════ Sérialisation / export ════════
const currentKeyOf = () => {
  const s = localSheets.value[sheetIdx.value]
  return s?.key ?? props.sheets?.[sheetIdx.value]?.key ?? "sheet-1"
}
const buildDocument = (): QSpreadsheetDocument => {
  persistCurrent()
  if (!multiMode.value) {
    // Persiste aussi les extras de la feuille unique (règles comprises)
    const ext = makeExtras(cols.value)
    ext.widths = { ...colWidths.value }
    ext.filters = JSON.parse(JSON.stringify(filters.value))
    ext.formats = { ...cellFmt.value }
    ext.rowHeights = { ...rowHeights.value }
    ext.rules = condRules.value.map((r) => ({ ...r }))
    ext.merges = merges.value.map((m) => ({ ...m }))
    ext.hiddenRows = [...hiddenRows.value]
    ext.hiddenCols = [...hiddenCols.value]
    sheetMeta.value = { ...sheetMeta.value, "sheet-1": ext }
  }
  const all =
    multiMode.value
      ? localSheets.value
      : [
          {
            key: "sheet-1",
            name: "Sheet 1",
            columns: cols.value.map((c) => ({ ...c })),
            rows: state.value.map((r) => ({ ...r })),
          } as QSpreadsheetSheet,
        ]
  const sheets = all.map((s) => {
    const ext =
      sheetMeta.value[s.key!] ?? makeExtras(s.columns ?? deriveCols(s.rows ?? []))
    return {
      ...s,
      rows: (s.rows ?? []).map((r) => ({ ...r })),
      columns: (s.columns ?? ext.cols).map((c) => ({ ...c })),
      formats: { ...ext.formats },
      widths: { ...ext.widths },
      rowHeights: { ...ext.rowHeights },
      filters: JSON.parse(JSON.stringify(ext.filters)),
      rules: ext.rules.map((r) => ({ ...r })),
      merges: ext.merges.map((m) => ({ ...m })),
      hiddenRows: [...ext.hiddenRows],
      hiddenCols: [...ext.hiddenCols],
    }
  })
  return { version: 1, active: currentKeyOf(), sheets }
}
const toJSON = (): string => JSON.stringify(buildDocument())
const exportJson = () => {
  const doc = buildDocument()
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" })
  downloadBlob(blob, (activeSheetName.value || "sheet").replace(/\s+/g, "-").toLowerCase() + ".json")
}
const loadDocument = (doc: QSpreadsheetDocument | string) => {
  const d = typeof doc === "string" ? (JSON.parse(doc) as QSpreadsheetDocument) : doc
  if (!Array.isArray(d.sheets) || !d.sheets.length) return
  let n = 1
  const local: QSpreadsheetSheet[] = []
  const meta: Record<string, SheetExtras> = {}
  for (const s of d.sheets) {
    const key = s.key ?? "sheet-" + n
    n++
    // Un document chargé peut venir d'ailleurs : on garantit `_key` et la forme canonique
    ensureRowKeys(s.rows)
    local.push({
      key,
      name: s.name ?? sheetName(n),
      columns: s.columns ? canonicalColumns(s.columns) : undefined,
      rows: (s.rows ?? []).map((r) => ({ ...r })),
    })
    meta[key] = {
      cols: (s.columns ?? deriveCols(s.rows ?? [])).map((c) => ({ ...c })),
      widths: s.widths ?? {},
      filters: s.filters ?? {},
      formats: s.formats ?? {},
      rowHeights: s.rowHeights ?? {},
      rules: ((s as any).rules ?? []).map((r: CondRule) => ({ ...r })),
      merges: ((s as any).merges ?? []).map((m: MergeRange) => ({ ...m })),
      hiddenRows: [...(((s as any).hiddenRows as number[]) ?? [])],
      hiddenCols: [...(((s as any).hiddenCols as string[]) ?? [])],
    }
  }
  localSheets.value = local
  sheetMeta.value = meta
  const idx = Math.max(0, localSheets.value.findIndex((s) => s.key === d.active))
  sheetIdx.value = idx
  switching.value = true
  loadSheetIntoEngine(idx)
  switching.value = false
  emit("update:sheets", localSheets.value)
  // Un document chargé devient la nouvelle **référence** (rien de « modifié » juste après)
  if (trackReady) acceptChanges()
}
const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

// ════════ Suivi des modifications (référence → état courant) ════════
// Le delta est **comparé**, jamais journalisé : on photographie le document (`buildDocument()`,
// exactement ce que renvoie `toJSON()`) et on le confronte à la référence. Conséquences utiles :
// « modifié » veut littéralement dire « le document à enregistrer a changé », et revenir à l'état
// de départ (re-saisie à l'identique, ajout puis suppression…) ramène l'indicateur à zéro.
const baseline = ref<QSpreadsheetDocument | null>(null)
const changes = ref<QSpreadsheetChanges>(diffDocuments(null, null))
/** Dernier `dirty` diffusé : évite de réémettre la même valeur */
let lastDirty: boolean | null = null

const recomputeChanges = () => {
  const next = diffDocuments(baseline.value, buildDocument())
  changes.value = next
  emit("update:changes", next)
  if (lastDirty !== next.dirty) {
    lastDirty = next.dirty
    emit("update:dirty", next.dirty)
  }
}

/** Fige l'état courant comme nouvelle **référence** : l'indicateur repasse à zéro */
const acceptChanges = () => {
  baseline.value = buildDocument()
  recomputeChanges()
}

/**
 * Revient à la référence (abandonne tout depuis le dernier `acceptChanges`).
 * Comme `loadDocument()`, l'opération **réinitialise l'historique** undo/redo.
 */
const revertChanges = () => {
  const ref0 = baseline.value
  if (!ref0) return
  loadDocument(JSON.parse(JSON.stringify(ref0)) as QSpreadsheetDocument)
  if (!multiMode.value) {
    // En mode simple, `loadDocument` ne diffuse que `update:sheets` : on prévient aussi le parent
    pushCols(cols.value)
    pushRows(state.value)
  }
}

// Recalcul après chaque mutation. `flush: "post"` : on lit un état stable (la feuille courante a
// été persistée dans le classeur) et on ne recalcule **qu'une fois par cycle**, même quand une
// action touche des dizaines de cellules (collage, recopie, import, sélection vidée…).
watch(
  [
    state,
    cols,
    localSheets,
    cellFmt,
    colWidths,
    rowHeights,
    filters,
    condRules,
    merges,
    hiddenRows,
    hiddenCols,
  ],
  () => recomputeChanges(),
  { flush: "post" },
)

/** Delta courant, à la demande (aussi disponible en `v-model:changes`) */
const getChanges = () => changes.value

const changesLabel = computed(() => fmt("modified", { n: changes.value.count }))

/** Détail de l'indicateur (info-bulle) : lignes puis feuilles, ajoutées / modifiées / supprimées */
const changesTitle = computed(() => {
  const c = changes.value
  const parts: string[] = []
  if (c.rows.added.length) parts.push(fmt("rowsAdded", { n: c.rows.added.length }))
  if (c.rows.updated.length) parts.push(fmt("rowsUpdated", { n: c.rows.updated.length }))
  if (c.rows.deleted.length) parts.push(fmt("rowsDeleted", { n: c.rows.deleted.length }))
  if (c.sheets.added.length) parts.push(fmt("sheetsAdded", { n: c.sheets.added.length }))
  if (c.sheets.updated.length) parts.push(fmt("sheetsUpdated", { n: c.sheets.updated.length }))
  if (c.sheets.deleted.length) parts.push(fmt("sheetsDeleted", { n: c.sheets.deleted.length }))
  if (c.extras.length) parts.push(t("formatted"))
  return parts.join(" · ")
})

const getCsv = (opts: { delimiter?: string; includeHeaders?: boolean } = {}): string => {
  const delim = opts.delimiter ?? ","
  const lines: string[] = []
  if (opts.includeHeaders !== false)
    lines.push(cols.value.map((c) => csvEscape(c.label ?? c.name, delim)).join(delim))
  for (let r = 0; r < state.value.length; r++) {
    lines.push(
      cols.value
        .map((c) => {
          if (c.type === "select" || c.type === "multiselect") {
            // Libellés (une liste = libellés joints) — jamais les `value` stockés
            return csvEscape(choiceText(c, state.value[r]?.[c.name]), delim)
          }
          return csvEscape(cellText(r, c.name), delim)
        })
        .join(delim),
    )
  }
  return lines.join("\r\n")
}
const exportCsv = (opts: { delimiter?: string; includeHeaders?: boolean } = {}) => {
  const blob = new Blob(["\uFEFF" + getCsv(opts)], { type: "text/csv;charset=utf-8" })
  downloadBlob(blob, (activeSheetName.value || "sheet").replace(/\s+/g, "-").toLowerCase() + ".csv")
}

// ════════ Find & Replace (barre de recherche) ════════
const findOpen = ref(false)
const findQuery = ref("")
const findReplaceText = ref("")
const findCase = ref(false)
const findMatches = ref<{ r: number; ci: number; name: string }[]>([])
const findIdx = ref(-1)
const findInputEl = ref<HTMLInputElement | null>(null)

const findTextOf = (r: number, ci: number): string => {
  const col = cols.value[ci]
  if (!col) return ""
  const raw = state.value[r]?.[col.name]
  // `label` peut être un nombre : findScan fait `.toLowerCase()` sur le retour
  if (col.type === "select" || col.type === "multiselect") return choiceText(col, raw)
  // Fichier joint → noms de fichiers ; jamais « [object Object] » (cf. lib/spreadsheetDisplay)
  return searchTextFor(raw, col.type)
}
const findScan = () => {
  const q = findQuery.value
  if (!q) {
    findMatches.value = []
    findIdx.value = -1
    return
  }
  const needle = findCase.value ? q : q.toLowerCase()
  const out: { r: number; ci: number; name: string }[] = []
  for (const ri of visibleRows.value) {
    for (let ci = 0; ci < cols.value.length; ci++) {
      const hay = findCase.value ? findTextOf(ri, ci) : findTextOf(ri, ci).toLowerCase()
      if (hay.includes(needle)) out.push({ r: ri, ci, name: colNameAt(ci) })
    }
  }
  findMatches.value = out
  findIdx.value = out.length ? Math.min(Math.max(0, findIdx.value), out.length - 1) : -1
}
const findNext = (dir = 1) => {
  findScan()
  const n = findMatches.value.length
  if (!n) return
  findIdx.value = (findIdx.value + dir + n) % n
  const m = findMatches.value[findIdx.value]!
  select(m.r, m.name)
}
const isFindCell = (r: number, ci: number) =>
  findOpen.value &&
  findQuery.value &&
  findMatches.value.some((m) => m.r === r && m.ci === ci)
const isFindCurrent = (r: number, ci: number) =>
  findIdx.value >= 0 &&
  findMatches.value[findIdx.value]?.r === r &&
  findMatches.value[findIdx.value]?.ci === ci
const findMarkClass = (r: number, ci: number) =>
  cn(
    findOpen.value &&
      findQuery.value &&
      isFindCell(r, ci) &&
      (isFindCurrent(r, ci)
        ? "q-spreadsheet__cell--find-cur"
        : "q-spreadsheet__cell--find"),
  )
const findReplaceCurrent = () => {
  const m = findMatches.value[findIdx.value]
  if (!m || isCellLocked(m.r, m.name)) return
  const raw = state.value[m.r]?.[m.name]
  if (typeof raw !== "string" || !findQuery.value) return
  const next = findCase.value
    ? raw.split(findQuery.value).join(findReplaceText.value)
    : raw.replace(new RegExp(escapeRegExp(findQuery.value), "gi"), findReplaceText.value)
  if (next !== raw) {
    pushHistory()
    setCellValue(m.r, m.name, raw, next)
  }
  findScan()
  findNext(1)
}
const findReplaceAll = () => {
  if (props.readonly || props.disable || !findQuery.value) return
  pushHistory()
  const changed: { r: number; name: string; old: string; next: string }[] = []
  for (const m of findMatches.value) {
    if (isCellLocked(m.r, m.name)) continue
    const raw = state.value[m.r]?.[m.name]
    if (typeof raw !== "string") continue
    const next = findCase.value
      ? raw.split(findQuery.value).join(findReplaceText.value)
      : raw.replace(new RegExp(escapeRegExp(findQuery.value), "gi"), findReplaceText.value)
    if (next !== raw) changed.push({ r: m.r, name: m.name, old: raw, next })
  }
  for (const c of changed) setCellValue(c.r, c.name, c.old, c.next)
  findScan()
}
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const openFind = () => {
  findOpen.value = !findOpen.value
  if (findOpen.value) {
    findQuery.value = findQuery.value || (sel.value ? String(state.value[sel.value.row]?.[sel.value.column] ?? "") : "")
    nextTick(() => {
      findScan()
      findInputEl.value?.focus()
      findInputEl.value?.select()
    })
  }
}
const closeFind = () => {
  findOpen.value = false
  findMatches.value = []
  findIdx.value = -1
}
const onFindInput = (e: Event) => {
  findQuery.value = (e.target as HTMLInputElement).value
  findScan()
  findIdx.value = -1
  findNext(1)
}
const onFindKeydown = (e: KeyboardEvent) => {
  if (e.key === "Enter") {
    e.preventDefault()
    findNext(e.shiftKey ? -1 : 1)
  } else if (e.key === "Escape") {
    e.preventDefault()
    closeFind()
  }
}

// ════════ Import CSV + presse-papiers avancé ════════
const importCsv = (text: string, opts: { delimiter?: string; headers?: boolean } = {}) => {
  if (props.readonly || props.disable) return
  const rows = parseCsv(text, opts.delimiter ?? ",")
  if (!rows.length || (rows.length === 1 && rows[0]!.length === 1 && rows[0]![0] === "")) return
  let colsArr: QSpreadsheetColumn[]
  let data: string[][]
  if (opts.headers) {
    colsArr = rows[0]!.map((h, i) => ({
      name: "col" + (i + 1),
      label: h.trim() || "Column " + (i + 1),
      type: "text" as const,
    }))
    data = rows.slice(1)
  } else if (cols.value.length) {
    colsArr = cols.value.map((c) => ({ ...c }))
    data = rows
  } else {
    const width = Math.max(...rows.map((row) => row.length))
    colsArr = Array.from({ length: width }, (_, i) => ({
      name: "col" + (i + 1),
      label: "Column " + (i + 1),
      type: "text" as const,
    }))
    data = rows
  }
  // Plafond `maxRows` : l'import ne crée pas plus de lignes que la limite.
  data = clampRows(data, props.maxRows)
  const rowObjs = data.map((row) => {
    const obj: Record<string, any> = { [ROW_KEY]: newRowKey() }
    colsArr.forEach((c, ci) => {
      obj[c.name] = ci < row.length && row[ci]!.trim() !== "" ? row[ci]! : null
    })
    return obj
  })
  pushHistory()
  cols.value = colsArr
  state.value = rowObjs
  cellFmt.value = {}
  rowHeights.value = {}
  filters.value = {}
  condRules.value = []
  emit("update:columns", colsArr)
  emit("update:rows", state.value)
  setSel(null)
  if (colsArr.length && state.value.length) select(0, colsArr[0]!.name)
}
const copyFormulas = async () => {
  const rect = selRect.value
  if (!rect) return
  const lines: string[][] = []
  for (let r = rect.r0; r <= rect.r1; r++) {
    const line: string[] = []
    for (let c = rect.c0; c <= rect.c1; c++) {
      const name = colNameAt(c)
      const raw = state.value[r]?.[name]
      line.push(raw === null || raw === undefined ? "" : String(raw))
    }
    lines.push(line)
  }
  internalClip.value = lines
  try {
    await navigator.clipboard.writeText(lines.map((l) => l.join("\t")).join("\n"))
  } catch {
    /* presse-papiers indisponible */
  }
}
// Paste values only : un texte qui commence par "=" est collé en TEXTE
// littéral (préfixe apostrophe, masqué à l'affichage), pas en formule.
const coerceLiteral = (col: QSpreadsheetColumn | undefined, text: string, old: any) => {
  const t = text.trim()
  if (t === "") return null
  if (t.startsWith("=")) return "'" + text
  return coerceValue(col, text, old)
}
const pasteValues = async () => {
  if (props.readonly || props.disable) return
  let lines = internalClip.value
  if (!lines.length) {
    try {
      const text = await navigator.clipboard.readText()
      lines = text.split(/\r?\n/).map((l) => l.split("\t"))
    } catch {
      return
    }
  }
  const s = sel.value
  if (!lines.length || !s) return
  pushHistory()
  const r0 = s.row
  const c0 = Math.max(0, colIndex(s.column))
  for (let i = 0; i < lines.length; i++) {
    for (let j = 0; j < (lines[i]?.length ?? 0); j++) {
      const r = r0 + i
      const c = c0 + j
      if (r >= state.value.length || c >= cols.value.length) continue
      const col = cols.value[c]!
      if (isCellLocked(r, col.name)) continue
      const old = state.value[r]?.[col.name]
      const next = coerceLiteral(col, lines[i]![j] ?? "", old)
      if (next !== old) setCellValue(r, col.name, old, next)
    }
  }
  internalClip.value = lines
}
/** Ouvre un sélecteur de fichier : CSV/TSV → importCsv, JSON → loadDocument */
const importFile = () => {
  const input = document.createElement("input")
  input.type = "file"
  input.accept = ".csv,.tsv,.json,text/csv,application/json"
  input.onchange = () => {
    const file = input.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result ?? "")
      if (!text) return
      if (/\.json$/i.test(file.name)) {
        try {
          loadDocument(text)
        } catch {
          /* JSON invalide : ignoré */
        }
        return
      }
      const first = text.split(/\r?\n/).find((l) => l.trim() !== "") ?? ""
      const cnt = (ch: string) => (first.match(new RegExp(ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length
      let delim = ","
      if (first.includes("\t")) delim = "\t"
      else if (cnt(";") > cnt(",")) delim = ";"
      importCsv(text, { delimiter: delim, headers: true })
    }
    reader.readAsText(file)
  }
  input.click()
}
const pasteTransposed = async () => {
  if (props.readonly || props.disable) return
  let lines = internalClip.value
  if (!lines.length) {
    try {
      const text = await navigator.clipboard.readText()
      lines = text.split(/\r?\n/).map((l) => l.split("\t"))
    } catch {
      return
    }
  }
  const s = sel.value
  if (!lines.length || !s) return
  pushHistory()
  const r0 = s.row
  const c0 = Math.max(0, colIndex(s.column))
  for (let i = 0; i < lines.length; i++) {
    for (let j = 0; j < (lines[i]?.length ?? 0); j++) {
      const r = r0 + j
      const c = c0 + i
      if (r >= state.value.length || c >= cols.value.length) continue
      const col = cols.value[c]!
      if (isCellLocked(r, col.name)) continue
      const old = state.value[r]?.[col.name]
      const next = coerceValue(col, lines[i]![j] ?? "", old)
      if (next !== old) setCellValue(r, col.name, old, next)
    }
  }
}

// ════════ Mise en page : wrap + hauteur auto, masquage, fusions ════════
const anchorWrap = computed(() => !!anchorFmt.value?.wrap)
const toggleWrapSelection = () => {
  patchFormatSelection({ wrap: !anchorWrap.value })
}
const isWrappedAt = (r: number, name: string) => !!cellFmtOf(r, name)?.wrap
const rowContentHeight = (r: number): number => {
  let maxLines = 1
  for (let c = 0; c < cols.value.length; c++) {
    const col = cols.value[c]!
    if (isColHiddenName(col.name)) continue
    // `textarea` : jamais rendu sur plusieurs lignes (aperçu replié), donc pas de hauteur auto
    if (col.type === "textarea") continue
    if (!isWrappedAt(r, col.name)) continue
    const raw = state.value[r]?.[col.name]
    if (raw === null || raw === undefined) continue
    const text = String(raw)
    const w = Math.max(40, colWNum(c) - 14)
    const perLine = Math.max(1, Math.floor(w / 7.2))
    let lines = 0
    for (const seg of text.split("\n")) lines += Math.max(1, Math.ceil(seg.length / perLine))
    maxLines = Math.max(maxLines, lines)
  }
  return maxLines * 17 + 6
}
const rowDisplayH = (r: number) => Math.max(rowH(r), rowContentHeight(r))
const cellTextWrapClass = (r: number, name: string) =>
  // `textarea` : toujours replié sur **une** ligne (« … ») — le texte complet s'ouvre en
  // lecture seule (clic → dialogue) ou dans l'éditeur (double-clic) en écriture.
  colOf(name)?.type === "textarea"
    ? undefined
    : isWrappedAt(r, name)
      ? "q-spreadsheet__cell-text--wrap"
      : undefined

const hideSelectedRows = () => {
  const rect = selRect.value
  if (!rect) return
  pushHistory()
  const set = new Set(hiddenRows.value)
  for (let r = rect.r0; r <= rect.r1; r++) set.add(r)
  hiddenRows.value = [...set]
  setSel(null)
}
const hideRowAt = (r: number) => {
  pushHistory()
  if (!hiddenRowSet.value.has(r)) hiddenRows.value = [...hiddenRows.value, r]
  setSel(null)
}
const showAllRows = () => {
  pushHistory()
  hiddenRows.value = []
}
const hideColumnName = (name: string) => {
  pushHistory()
  if (!isColHiddenName(name)) hiddenCols.value = [...hiddenCols.value, name]
  setSel(null)
}
const hideColumnAt = (ci: number) => hideColumnName(colNameAt(ci))
const showColumnName = (name: string) => {
  pushHistory()
  hiddenCols.value = hiddenCols.value.filter((n) => n !== name)
}
const showAllHidden = () => {
  pushHistory()
  hiddenRows.value = []
  hiddenCols.value = []
}
const hiddenColEntries = computed(
  () =>
    hiddenCols.value
      .map((name) => ({ name, ci: colIndex(name) }))
      .filter((e) => e.ci >= 0),
)
const hasHiddenRows = computed(() => hiddenRows.value.length > 0)
const hasHiddenCols = computed(() => hiddenColEntries.value.length > 0)

const mergeOwner = (r: number, c: number) =>
  merges.value.find((m) => r >= m.r0 && r <= m.r1 && c >= m.c0 && c <= m.c1)
const mergeInfoOf = (r: number, c: number) => {
  const m = mergeOwner(r, c)
  if (!m) return null
  return {
    owner: r === m.r0 && c === m.c0,
    rows: m.r1 - m.r0 + 1,
    cols: m.c1 - m.c0 + 1,
  }
}
const mergeCells = () => {
  const rect = selRect.value
  if (!rect || (rect.r0 === rect.r1 && rect.c0 === rect.c1)) return
  pushHistory()
  merges.value = [...merges.value, { r0: rect.r0, c0: rect.c0, r1: rect.r1, c1: rect.c1 }]
  const owner = colNameAt(rect.c0)
  select(rect.r0, owner)
}
const canMergeSel = computed(() => {
  const rect = selRect.value
  return !!rect && (rect.r0 !== rect.r1 || rect.c0 !== rect.c1)
})
const unmergeCells = () => {
  const rect = selRect.value
  if (!rect) return
  pushHistory()
  merges.value = merges.value.filter(
    (m) => !(m.r0 >= rect.r0 && m.r1 <= rect.r1 && m.c0 >= rect.c0 && m.c1 <= rect.c1),
  )
}
const inAnyMerge = (r: number, c: number) => !!mergeOwner(r, c)
const purgeMergesAndRules = () => {
  merges.value = []
  condRules.value = []
}

// ════════ Conditional formatting (règles par plage) ════════
const cfOpen = ref(false)
const cfDraft = ref<CondRule>({
  id: "",
  r0: 0,
  c0: 0,
  r1: 0,
  c1: 0,
  kind: "gt",
  value: 0,
  bg: "#fee2e2",
})
const openCf = () => {
  const rect = selRect.value
  cfOpen.value = !cfOpen.value
  if (cfOpen.value) {
    if (rect) {
      cfDraft.value = {
        ...cfDraft.value,
        r0: rect.r0,
        c0: rect.c0,
        r1: rect.r1,
        c1: rect.c1,
      }
    }
    if (cfDraft.value.id === "") cfDraft.value = { ...cfDraft.value, id: "cf-" + Date.now().toString(36) }
  }
}
const openCfFromMenu = () => {
  openCf()
  closeCtx()
}
const cfColScope = computed({
  get: () => !!cfDraft.value.colName,
  set: (v: boolean) => {
    if (v) cfDraft.value = { ...cfDraft.value, colName: colNameAt(cfDraft.value.c0) || undefined }
    else cfDraft.value = { ...cfDraft.value, colName: undefined }
  },
})
const editCondRule = (rule: CondRule) => {
  cfDraft.value = { ...rule }
}
const addCondRule = () => {
  pushHistory()
  const d = cfDraft.value
  const norm: CondRule = {
    ...d,
    mode: d.mode ?? "fill",
    barColor: d.barColor ?? d.bg ?? "#93c5fd",
    scaleLow: d.scaleLow ?? "#fca5a5",
    scaleHigh: d.scaleHigh ?? "#86efac",
  }
  condRules.value = [...condRules.value.filter((r) => r.id !== norm.id), norm]
}
const removeCondRule = (id: string) => {
  pushHistory()
  condRules.value = condRules.value.filter((r) => r.id !== id)
}
const clearCondRules = () => {
  pushHistory()
  condRules.value = []
}
const hexToRgb = (h: string) => {
  let s = h.replace("#", "")
  if (s.length === 3) s = s.split("").map((c) => c + c).join("")
  if (!/^[0-9a-f]{6}$/i.test(s)) return null
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]
}
const colNumericRange = (name: string): [number, number] | null => {
  let min = Infinity
  let max = -Infinity
  for (const row of state.value) {
    const v = row?.[name]
    if (typeof v === "number" && !Number.isNaN(v)) {
      if (v < min) min = v
      if (v > max) max = v
    }
  }
  return Number.isFinite(min) ? [min, max] : null
}
const condStyleOf = (r: number, c: number, name: string) => {
  if (cellFmtOf(r, name)?.bg) return undefined // formatage manuel prioritaire
  const rule = condRuleOf(r, c, name)
  if (!rule) return undefined
  const col = colOf(name)
  const val: any = state.value[r]?.[name]
  const num = col?.type === "number" || col?.type === "integer"
  const n = num ? Number(val) : NaN
  const s = val === null || val === undefined ? "" : String(val)
  const hit =
    rule.kind === "always"
      ? true
      : rule.kind === "formula"
        ? evalRuleFormula(rule.formula ?? "FALSE", r)
        : rule.kind === "blank"
          ? val === null || val === undefined || s === ""
          : rule.kind === "notblank"
            ? !(val === null || val === undefined || s === "")
            : rule.kind === "contains"
              ? s.toLowerCase().includes(String(rule.value ?? "").toLowerCase())
              : num && !Number.isNaN(n)
                ? rule.kind === "gt"
                  ? n > Number(rule.value)
                  : rule.kind === "gte"
                    ? n >= Number(rule.value)
                    : rule.kind === "lt"
                      ? n < Number(rule.value)
                      : rule.kind === "lte"
                        ? n <= Number(rule.value)
                        : rule.kind === "eq" && n === Number(rule.value)
                : false
  if (!hit) return undefined
  const st: Record<string, string> = {}
  if (rule.mode === "bar" && num && !Number.isNaN(n)) {
    const range = colNumericRange(name)
    const pct = range
      ? Math.max(0, Math.min(100, ((n - range[0]) / (range[1] - range[0] || 1)) * 100))
      : 0
    const bar = rule.barColor ?? rule.bg ?? "#93c5fd"
    st.backgroundImage = `linear-gradient(90deg, ${bar} ${pct}%, transparent ${pct}%)`
    st.backgroundColor = "transparent"
    return st
  }
  if (rule.mode === "scale" && num && !Number.isNaN(n)) {
    const range = colNumericRange(name)
    if (range) {
      const t = Math.max(0, Math.min(1, (n - range[0]) / (range[1] - range[0] || 1)))
      const low = hexToRgb(rule.scaleLow ?? "#fca5a5")
      const high = hexToRgb(rule.scaleHigh ?? "#86efac")
      if (low && high) {
        const lr = low[0] ?? 0
        const lg = low[1] ?? 0
        const lb = low[2] ?? 0
        const hr = high[0] ?? 255
        const hg = high[1] ?? 255
        const hb = high[2] ?? 255
        st.backgroundColor = `rgb(${Math.round(lr + (hr - lr) * t)}, ${Math.round(
          lg + (hg - lg) * t,
        )}, ${Math.round(lb + (hb - lb) * t)})`
        return st
      }
    }
  }
  if (rule.bg) st.backgroundColor = rule.bg
  if (rule.color) st.color = rule.color
  if (rule.bold) st.fontWeight = "700"
  return Object.keys(st).length ? st : undefined
}

// ════════ Validation de colonne (min / max / entier / pattern / ArkType) ════════
const valErrors = ref<Record<string, string>>({})
const valKey = (r: number, name: string) => r + ":" + name

// ArkType : import **dynamique** (jamais dans le graphe du barrel) mémoïsé au niveau
// module — une seule promesse pour toute la session, et non une par édition de cellule.
let arkModule: Promise<any | null> | null = null
const loadArk = (): Promise<any | null> => {
  arkModule ??= import("arktype")
    .then((m) => m as any)
    .catch(() => null)
  return arkModule
}

/**
 * Vérifie une expression ArkType. Une expression **invalide** (faute de syntaxe) ne doit
 * JAMAIS jeter : l'exception remonterait en rejet non géré et la cellule ne serait ni
 * validée ni commitée, sans aucun message (cf. `.memory/knowledges.md`).
 */
const arkCheck: ArkCheck = async (schema, value) => {
  const m = await loadArk()
  if (!m) return "ArkType unavailable"
  try {
    const problems = m.type(schema)(value)
    const p = Array.isArray(problems) ? problems[0] : undefined
    return p?.message ?? null
  } catch (e) {
    return `Invalid ArkType schema: ${(e as Error)?.message ?? String(e)}`
  }
}

/** Validation d'une cellule : règles de la colonne, puis celles des plages qui la couvrent. */
const guardValidation = async (
  row: number,
  col: QSpreadsheetColumn | undefined,
  value: any,
): Promise<string | null> => {
  const colErr = await checkValidation(col?.validation, value, arkCheck)
  if (colErr) return colErr
  if (props.validators?.length && col) {
    const ci = colIndex(col.name)
    for (const rv of props.validators) {
      if (row >= rv.r0 && row <= rv.r1 && ci >= rv.c0 && ci <= rv.c1) {
        const e = await checkValidation(rv.validation, value, arkCheck)
        if (e) return e
      }
    }
  }
  return null
}
const clearValError = (r: number, name: string) => {
  const k = valKey(r, name)
  if (valErrors.value[k]) {
    const n = { ...valErrors.value }
    delete n[k]
    valErrors.value = n
  }
}
const valErrorOf = (r: number, name: string) => valErrors.value[valKey(r, name)]
const validateAndSet = async (r: number, name: string, old: any, next: any): Promise<boolean> => {
  const err = await guardValidation(r, colOf(name), next)
  if (err) {
    valErrors.value = { ...valErrors.value, [valKey(r, name)]: err }
    return false
  }
  clearValError(r, name)
  pushHistory()
  setCellValue(r, name, old, next)
  return true
}

// Helpers de rendu (template) : erreurs, merge, wrap, style conditionnel
const errCellClass = (r: number, name: string) =>
  valErrorOf(r, name) ? "q-spreadsheet__cell--invalid" : undefined
const tdTitle = (r: number, col: QSpreadsheetColumn): string => {
  const err = valErrorOf(r, col.name)
  if (err) return "⚠ " + err
  // Erreur de formule : code + explication + formule source (infobulle native, sans clic)
  const ferr = formulaErrorAt(r, col.name)
  if (ferr) {
    const raw = String(cellValue(r, col.name) ?? "")
    return [ferr.code + " — " + errDetailOf(ferr), raw].filter(Boolean).join("\n")
  }
  const t = cellTitle(r, col.name)
  if (t) return t
  const raw = cellValue(r, col.name)
  if (col.type !== "select" && col.type !== "multiselect") return ""
  return choiceText(col, raw)
}
const extraCellStyle = (r: number, c: number, name: string) => {
  const st: Record<string, string> = {}
  if (isWrappedAt(r, name)) st.whiteSpace = "normal"
  const cond = condStyleOf(r, c, name)
  if (cond) Object.assign(st, cond)
  return Object.keys(st).length ? st : undefined
}
const skipMergedCell = (r: number, c: number) => {
  const info = mergeInfoOf(r, c)
  return !!info && !info.owner
}
const mergeRowSpan = (r: number, c: number): number | undefined => {
  const info = mergeInfoOf(r, c)
  return info && info.owner && info.rows > 1 ? info.rows : undefined
}
const mergeColSpan = (r: number, c: number): number | undefined => {
  const info = mergeInfoOf(r, c)
  return info && info.owner && info.cols > 1 ? info.cols : undefined
}
const hasMergeAt = (r: number, c: number) => !!mergeInfoOf(r, c)

// ════════ Zoom & barre d'état ════════
const ZOOM_MIN = 0.5
const ZOOM_MAX = 2
const zoomLevel = ref(1)
const zoomIn = () => {
  zoomLevel.value = Math.min(ZOOM_MAX, Math.round((zoomLevel.value + 0.1) * 100) / 100)
}
const zoomOut = () => {
  zoomLevel.value = Math.max(ZOOM_MIN, Math.round((zoomLevel.value - 0.1) * 100) / 100)
}
const resetZoom = () => {
  zoomLevel.value = 1
}
const getZoom = () => zoomLevel.value
const zoomTableStyle = computed(() => ({ zoom: String(zoomLevel.value) }))
const zoomPct = computed(() => Math.round(zoomLevel.value * 100) + "%")

const selectionStats = computed(() => {
  const rect = selRect.value
  let count = 0
  let sum = 0
  if (rect) {
    for (let r = rect.r0; r <= rect.r1; r++) {
      for (let c = rect.c0; c <= rect.c1; c++) {
        const ev = evalAt(r, colNameAt(c))
        if (typeof ev === "number" && !Number.isNaN(ev)) {
          sum += ev
          count++
        }
      }
    }
  }
  return { count, sum, avg: count ? sum / count : 0 }
})
const statText = (n: number) => {
  if (!Number.isFinite(n)) return "—"
  const s = Math.abs(n) >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 1 }) : String(Math.round(n * 100) / 100)
  return s
}
const statusDims = computed(() => {
  const rect = selRect.value
  return rect ? (rect.r1 - rect.r0 + 1) + " × " + (rect.c1 - rect.c0 + 1) : null
})
const statusSheets = computed(() => (multiMode.value ? fmt("statusSheets", { n: localSheets.value.length }) : ""))
const statusRowInfo = computed(() =>
  (hasActiveFilters.value || hiddenRows.value.length
    ? fmt("statusRowsShown", { total: state.value.length, shown: visibleRows.value.length })
    : fmt("statusRows", { total: state.value.length })),
)

// ════════ Fill formats only (bas de la sélection) ════════
const fillFormatsDown = () => {
  const rect = selRect.value
  if (!rect || props.readonly || props.disable) return
  pushHistory()
  const nf = { ...cellFmt.value }
  for (let c = rect.c0; c <= rect.c1; c++) {
    const name = colNameAt(c)
    const srcKey = fmtKey(rect.r0, name)
    const src = nf[srcKey]
    if (!src) continue
    for (let r = rect.r0 + 1; r <= rect.r1; r++) {
      nf[fmtKey(r, name)] = { ...src }
    }
  }
  cellFmt.value = nf
}

// ════════ Drag & drop : réordonner lignes / colonnes ════════
const dragRow = ref<number | null>(null)
const dragRowTarget = ref<number | null>(null)
const dragCol = ref<number | null>(null)
const dragColTarget = ref<number | null>(null)

const reorderRowsBy = (from: number, to: number) => {
  if (from === to || props.readonly || props.disable) return
  pushHistory()
  const next = [...state.value]
  const item = next.splice(from, 1)[0] as Record<string, any>
  next.splice(to, 0, item)
  state.value = next
  emit("update:rows", next)
}
const reorderColsBy = (from: number, to: number) => {
  if (from === to || props.readonly || props.disable) return
  const next = [...cols.value]
  const item = next.splice(from, 1)[0] as QSpreadsheetColumn
  next.splice(to, 0, item)
  cols.value = next
  emit("update:columns", next)
}
const rowDragStart = (ri: number, e: PointerEvent) => {
  if (props.disable || props.readonly) return
  e.preventDefault()
  dragRow.value = ri
  dragRowTarget.value = ri
  window.addEventListener("pointermove", onRowDragMove)
  window.addEventListener("pointerup", onRowDragEnd)
}
const onRowDragMove = (e: PointerEvent) => {
  const el = document.elementFromPoint(e.clientX, e.clientY)
  const th = el && el.closest ? (el.closest(".q-spreadsheet__rownum") as HTMLElement | null) : null
  const idx = th ? Number(th.dataset.row) : NaN
  if (!Number.isNaN(idx)) dragRowTarget.value = idx
}
const onRowDragEnd = () => {
  window.removeEventListener("pointermove", onRowDragMove)
  window.removeEventListener("pointerup", onRowDragEnd)
  if (dragRow.value !== null && dragRowTarget.value !== null)
    reorderRowsBy(dragRow.value, dragRowTarget.value)
  dragRow.value = null
  dragRowTarget.value = null
}
const colDragStart = (ci: number, e: PointerEvent) => {
  if (props.disable || props.readonly) return
  e.preventDefault()
  dragCol.value = ci
  dragColTarget.value = ci
  window.addEventListener("pointermove", onColDragMove)
  window.addEventListener("pointerup", onColDragEnd)
}
const onColDragMove = (e: PointerEvent) => {
  const el = document.elementFromPoint(e.clientX, e.clientY)
  const th = el && el.closest ? (el.closest(".q-spreadsheet__colhead") as HTMLElement | null) : null
  const idx = th ? Number(th.dataset.colIndex) : NaN
  if (!Number.isNaN(idx)) dragColTarget.value = idx
}
const onColDragEnd = () => {
  window.removeEventListener("pointermove", onColDragMove)
  window.removeEventListener("pointerup", onColDragEnd)
  if (dragCol.value !== null && dragColTarget.value !== null)
    reorderColsBy(dragCol.value, dragColTarget.value)
  dragCol.value = null
  dragColTarget.value = null
}

// ════════ Mise en forme & disposition (persistance) ════════
/**
 * Snapshot de la **présentation** de la feuille courante : largeurs, hauteurs, formats de
 * cellules, règles conditionnelles, fusions, filtres, lignes/colonnes masquées. Aucune
 * donnée métier dedans — c'est ce qu'on range dans un `localStorage` ou un champ `layout`
 * côté API (pour le document complet, y compris données et autres feuilles : `toJSON()`).
 */
const layoutSnapshot = computed<QSpreadsheetLayout>(() => ({
  widths: { ...colWidths.value },
  rowHeights: { ...rowHeights.value },
  formats: { ...cellFmt.value },
  rules: condRules.value.map((r) => ({ ...r })),
  merges: merges.value.map((m) => ({ ...m })),
  filters: { ...filters.value },
  hiddenRows: [...hiddenRows.value],
  hiddenCols: [...hiddenCols.value],
}))

/** Mise en forme courante (même payload que `@layout-change`) */
const getLayout = (): QSpreadsheetLayout => layoutSnapshot.value

// `layoutReady` évite un emit pendant le montage/SSR ; `layoutSkip` évite l'écho d'un
// `applyLayout()` (boucle save → load → save) ; le timer regroupe les glissers.
let layoutReady = false
let layoutSkip = false
let layoutTimer: ReturnType<typeof setTimeout> | undefined
watch(layoutSnapshot, (next) => {
  if (!layoutReady || layoutSkip) {
    layoutSkip = false
    return
  }
  clearTimeout(layoutTimer)
  layoutTimer = setTimeout(() => {
    emit("layout-change", next)
    emit("update:layout", next)
  }, 120)
})

/**
 * Applique (partiellement) une mise en forme : seules les clés fournies sont remplacées,
 * les autres sont laissées telles quelles. N'émet pas de `layout-change` en retour.
 *
 * ```ts
 * grid.value?.applyLayout(JSON.parse(localStorage.getItem("sheet-layout") ?? "{}"))
 * ```
 */
const applyLayout = (layout: Partial<QSpreadsheetLayout> | null | undefined) => {
  if (!layout) return
  let touched = false
  if (layout.widths) {
    colWidths.value = { ...layout.widths }
    touched = true
  }
  if (layout.rowHeights) {
    rowHeights.value = { ...layout.rowHeights }
    touched = true
  }
  if (layout.formats) {
    cellFmt.value = { ...layout.formats }
    touched = true
  }
  if (layout.rules) {
    condRules.value = layout.rules.map((r) => ({ ...r }))
    touched = true
  }
  if (layout.merges) {
    merges.value = layout.merges.map((m) => ({ ...m }))
    touched = true
  }
  if (layout.filters) {
    filters.value = { ...layout.filters }
    touched = true
  }
  if (layout.hiddenRows) {
    hiddenRows.value = [...layout.hiddenRows]
    touched = true
  }
  if (layout.hiddenCols) {
    hiddenCols.value = [...layout.hiddenCols]
    touched = true
  }
  if (touched) layoutSkip = true
}

// Prop **déclarative** : appliquée dès le setup (donc aussi en SSR — c'est une entrée, pas un
// effet de bord) et à chaque changement. `applyLayout` est silencieux : pas d'écho vers
// `update:layout` ni `layout-change` (sinon boucle v-model).
watch(() => props.layout, (v) => applyLayout(v), { deep: true, immediate: true })

defineExpose({
  acceptChanges,
  revertChanges,
  getChanges,
  select,
  selectRow,
  selectCol,
  selectAll,
  moveSelection,
  startEdit,
  commitEdit,
  cancelEdit,
  addRow,
  applyPrefill,
  insertRowAt,
  removeSelectedRows,
  addColumn,
  insertColumnAt,
  removeSelectedColumns,
  sortByColumn,
  clearSelection,
  copySelection,
  pasteClip,
  undo,
  redo,
  toggleBoldSelection,
  toggleItalicSelection,
  setBgColorSelection,
  setTextColorSelection,
  clearFormatSelection,
  setFilterAll,
  setFilterOnly,
  toggleFilterValue,
  visibleRows,
  goSheet,
  addSheet,
  removeSheet,
  activeSheetName,
  toJSON,
  loadDocument,
  exportJson,
  exportCsv,
  getCsv,
  /** Erreurs de formule de la page courante (même payload que `@error`) */
  getFormulaErrors,
  /** Applique les formules de colonne aux cellules vides (cf. `auto-formula`) */
  applyAutoFormula,
  /** (Re)génère les cellules `random` : une cellule, la colonne sélectionnée ou la sélection */
  generateRandom,
  /** Mise en forme & disposition de la feuille (à persister : `@layout-change`) */
  getLayout,
  /** Rejoue une mise en forme persistée (partielle acceptée) */
  applyLayout,
  openFind,
  closeFind,
  importCsv,
  importFile,
  copyFormulas,
  pasteValues,
  pasteTransposed,
  toggleWrapSelection,
  mergeCells,
  unmergeCells,
  hideSelectedRows,
  hideRowAt,
  showAllRows,
  hideColumnAt,
  showColumnName,
  openCf,
  addCondRule,
  removeCondRule,
  clearCondRules,
  zoomIn,
  zoomOut,
  resetZoom,
  getZoom,
  fillFormatsDown,
  focus,
})
</script>

<template>
  <div
    ref="rootRef"
    class="q-spreadsheet"
    :class="rootClasses"
    :style="[radiusStyle(effectiveRadius), cellSizeStyle]"
  >
    <!-- ═══════ Onglets de feuilles (classeur, haut) ═══════ -->
    <div
      v-if="sheetsMode && sheetsPosition === 'top'"
      class="q-spreadsheet__sheets"
      role="tablist"
      aria-label="Sheets"
    >
      <div
        v-for="(s, i) in localSheets"
        :key="s.key"
        class="q-spreadsheet__sheet-tab"
        :class="{ 'q-spreadsheet__sheet-tab--on': i === sheetIdx }"
        role="tab"
        :aria-selected="i === sheetIdx ? 'true' : 'false'"
        @click="goSheet(i)"
        @dblclick.stop="startSheetRename(i)"
      >
        <input
          v-if="sheetRename && sheetRename.idx === i"
          v-model="sheetRename.val"
          class="q-spreadsheet__sheet-rename"
          @click.stop
          @blur="commitSheetRename"
          @keydown.enter.prevent="commitSheetRename"
          @keydown.esc.prevent="sheetRename = null"
        />
        <template v-else>
          <span class="q-spreadsheet__sheet-name-label">{{ s.name }}</span>
          <button
            v-if="localSheets.length > 1"
            type="button"
            class="q-spreadsheet__sheet-close"
            aria-label="Remove sheet"
            @click.stop="removeSheet(i)"
          >
            <Icon :icon="icons.x" aria-hidden="true" />
          </button>
        </template>
      </div>
      <button
        type="button"
        class="q-spreadsheet__sheet-add"
        title="Add sheet"
        aria-label="Add sheet"
        @click="addSheet"
      >
        <Icon :icon="icons.plus" aria-hidden="true" />
      </button>
    </div>

    <!-- ═══════ Barre d'outils ═══════ -->
    <div v-if="showToolbar" class="q-spreadsheet__toolbar" role="toolbar" aria-label="Spreadsheet">
      <span class="q-spreadsheet__sheet-name" :title="selLabel || 'Sheet'">
        <Icon :icon="icons.fileSpreadsheet" aria-hidden="true" />
        <span v-if="selLabel">{{ selLabel }}</span>
        <span v-else>{{ t('sheet') }}</span>
      </span>

      <span class="q-spreadsheet__tb-group">
        <button class="q-spreadsheet__tool" type="button" :disabled="!canUndo" title="Undo (Ctrl+Z)" aria-label="Undo" @click="undo">
          <Icon :icon="icons.undo2" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__tool" type="button" :disabled="!canRedo" title="Redo (Ctrl+Y)" aria-label="Redo" @click="redo">
          <Icon :icon="icons.redo2" aria-hidden="true" />
        </button>
      </span>

      <span class="q-spreadsheet__tb-group">
        <button class="q-spreadsheet__tool" type="button" :disabled="readonly || disable || !canAddRow" title="Add row" aria-label="Add row" @click="addRow()">
          <Icon :icon="icons.rows3" aria-hidden="true" />
          <Icon :icon="icons.plus" class="q-spreadsheet__tool-badge" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__tool" type="button" :disabled="readonly || disable || !selRect || !canRemoveRow" title="Remove selected row(s)" aria-label="Remove rows" @click="removeSelectedRows">
          <Icon :icon="icons.minus" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__tool" type="button" :disabled="readonly || disable" title="Add column" aria-label="Add column" @click="addColumn()">
          <Icon :icon="icons.columns3" aria-hidden="true" />
          <Icon :icon="icons.plus" class="q-spreadsheet__tool-badge" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__tool" type="button" :disabled="readonly || disable || !selRect" title="Remove selected column(s)" aria-label="Remove columns" @click="removeSelectedColumns">
          <Icon :icon="icons.x" aria-hidden="true" />
        </button>
      </span>

      <span class="q-spreadsheet__tb-group">
        <button class="q-spreadsheet__tool" type="button" :disabled="readonly || disable || !sel" title="Clear selected cells" aria-label="Clear cells" @click="clearSelection">
          <Icon :icon="icons.eraser" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__tool" type="button" :disabled="readonly || disable || !sel" title="Sort A→Z by active column" aria-label="Sort ascending" @click="sortByColumn(sel?.column, false)">
          <Icon :icon="icons.sortAsc" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__tool" type="button" :disabled="readonly || disable || !sel" title="Sort Z→A by active column" aria-label="Sort descending" @click="sortByColumn(sel?.column, true)">
          <Icon :icon="icons.sortDesc" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__tool" type="button" :disabled="!sel" title="Copy (Ctrl+C)" aria-label="Copy" @click="copySelection">
          <Icon :icon="icons.copy" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__tool" type="button" :disabled="readonly || disable" title="Paste (Ctrl+V)" aria-label="Paste" @click="pasteClip">
          <Icon :icon="icons.clipboardPaste" aria-hidden="true" />
        </button>
        <button
          class="q-spreadsheet__tool"
          type="button"
          title="Find & Replace (Ctrl+F)"
          aria-label="Find"
          @click="openFind"
        >
          <Icon :icon="icons.search" aria-hidden="true" />
        </button>
        <button
          class="q-spreadsheet__tool"
          type="button"
          :class="{ 'q-spreadsheet__tool--on': cfOpen }"
          title="Conditional formatting"
          aria-label="Conditional formatting"
          @click="openCf"
        >
          <Icon :icon="icons.highlighter" aria-hidden="true" />
        </button>
      </span>
    </div>

    <!-- ═══════ Barre de formule (fx) ═══════ -->
    <div v-if="showFormulaBar && cols.length" class="q-spreadsheet__fx">
      <span class="q-spreadsheet__fx-ref">{{ selLabel || "—" }}</span>
      <span class="q-spreadsheet__fx-badge" title="Formula bar">fx</span>
      <input
        ref="fxInputEl"
        class="q-spreadsheet__fx-input"
        :value="fxDraft"
        :disabled="readonly || disable"
        :placeholder="fxPlaceholderText"
        spellcheck="false"
        @input="onFxInput"
        @keyup="syncFxCaret"
        @click="syncFxCaret"
        @keydown="onFxKeydown"
        @blur="commitFx"
      />
      <span v-if="fxHint && !fxOpen && !editing" class="q-spreadsheet__fxhint">
        <strong>{{ fxHint.name }}</strong>(<template v-for="(arg, i) in fxHint.args" :key="i"><span
          class="q-spreadsheet__fxhint-arg"
          :class="{ 'q-spreadsheet__fxhint-arg--on': i === fxHint.active }"
        >{{ arg }}</span><span v-if="i < fxHint.args.length - 1">, </span></template>)
      </span>
      <span
        v-if="fxPreview"
        class="q-spreadsheet__fx-preview"
        :class="{ 'q-spreadsheet__fx-preview--error': fxPreview.error }"
        :title="fxPreview.hint"
      ><span class="q-spreadsheet__fx-preview-eq" aria-hidden="true">=</span>{{ fxPreview.text }}</span>
    </div>

    <!-- ═══════ Barre Find & Replace ═══════ -->
    <div v-if="findOpen" class="q-spreadsheet__find">
      <Icon :icon="icons.search" class="q-spreadsheet__find-icon" aria-hidden="true" />
      <input
        ref="findInputEl"
        class="q-spreadsheet__find-input"
        :value="findQuery"
        :placeholder="t('findPh')"
        spellcheck="false"
        @input="onFindInput"
        @keydown="onFindKeydown"
      />
      <input
        class="q-spreadsheet__find-input q-spreadsheet__find-input--repl"
        v-model="findReplaceText"
        :placeholder="t('replacePh')"
        spellcheck="false"
        @keydown.enter.prevent="findReplaceCurrent"
        @keydown.esc="closeFind"
      />
      <span class="q-spreadsheet__find-count">
        {{ findQuery && findMatches.length ? (findIdx + 1) + " / " + findMatches.length : "0" }}
      </span>
      <button class="q-spreadsheet__tool" type="button" :title="t('prev')" :aria-label="t('prev')" :disabled="!findMatches.length" @click="findNext(-1)">
        <Icon :icon="icons.chevronUp" aria-hidden="true" />
      </button>
      <button class="q-spreadsheet__tool" type="button" :title="t('next')" :aria-label="t('next')" :disabled="!findMatches.length" @click="findNext(1)">
        <Icon :icon="icons.chevronDown" aria-hidden="true" />
      </button>
      <button class="q-spreadsheet__tool" type="button" :title="t('replace')" :aria-label="t('replace')" :disabled="!findMatches.length || readonly || disable" @click="findReplaceCurrent">
        <Icon :icon="icons.refreshCw" aria-hidden="true" />
      </button>
      <button class="q-spreadsheet__tool" type="button" :title="t('replaceAll')" :aria-label="t('replaceAll')" :disabled="!findMatches.length || readonly || disable" @click="findReplaceAll">
        <Icon :icon="icons.eraser" aria-hidden="true" />
      </button>
      <button class="q-spreadsheet__tool q-spreadsheet__find-close" type="button" :title="t('close')" aria-label="Close find" @click="closeFind">
        <Icon :icon="icons.x" aria-hidden="true" />
      </button>
    </div>

    <!-- ═══════ Panneau Conditional formatting ═══════ -->
    <div v-if="cfOpen" class="q-spreadsheet__cf">
      <Icon :icon="icons.highlighter" aria-hidden="true" />
      <span class="q-spreadsheet__cf-title">
        {{ cfDraft.c0 !== cfDraft.c1 || cfDraft.r0 !== cfDraft.r1
          ? colLetter(cfDraft.c0) + (cfDraft.r0 + 1) + ':' + colLetter(cfDraft.c1) + (cfDraft.r1 + 1)
          : t('condSelection') }}
      </span>
      <select v-model="cfDraft.kind" class="q-spreadsheet__cf-kind" title="Condition">
        <option value="gt">{{ t('condGreater') }}</option>
        <option value="gte">{{ t('condGe') }}</option>
        <option value="lt">{{ t('condLess') }}</option>
        <option value="lte">{{ t('condLe') }}</option>
        <option value="eq">{{ t('condEq') }}</option>
        <option value="contains">{{ t('condContains') }}</option>
        <option value="blank">{{ t('condBlank') }}</option>
        <option value="notblank">{{ t('condNotBlank') }}</option>
        <option value="formula">{{ t('condFormula') }}</option>
        <option value="always">always</option>
      </select>
      <select v-model="cfDraft.mode" class="q-spreadsheet__cf-kind" title="Style">
        <option value="fill">fill</option>
        <option value="bar">data bar</option>
        <option value="scale">color scale</option>
      </select>
      <input
        v-if="cfDraft.mode === 'bar'"
        v-model="cfDraft.barColor"
        type="color"
        class="q-spreadsheet__cf-kind"
        title="Bar color"
        style="width: 34px; padding: 1px"
      />
      <template v-if="cfDraft.mode === 'scale'">
        <input v-model="cfDraft.scaleLow" type="color" class="q-spreadsheet__cf-kind" title="Low color" style="width: 34px; padding: 1px" />
        <input v-model="cfDraft.scaleHigh" type="color" class="q-spreadsheet__cf-kind" title="High color" style="width: 34px; padding: 1px" />
      </template>
      <input
        v-model="cfDraft.value"
        class="q-spreadsheet__find-input"
        type="text"
        style="width: 90px"
        :placeholder="cfDraft.kind === 'formula' ? '=A1>10' : t('condValue')"
        spellcheck="false"
      />
      <label class="q-spreadsheet__cf-col" title="Apply to the whole column">
        <input v-model="cfColScope" type="checkbox" />
        Column
      </label>
      <div class="q-spreadsheet__swatches q-spreadsheet__swatches--mini">
        <button
          v-for="c in ['#fee2e2', '#fef9c3', '#dcfce7', '#dbeafe', '#ede9fe', '#ffffff']"
          :key="c"
          type="button"
          class="q-spreadsheet__swatch"
          :class="{ 'q-spreadsheet__swatch--on': cfDraft.bg === c }"
          :style="swatchInline(c)"
          @click="cfDraft.bg = c"
        />
      </div>
      <button
        class="q-spreadsheet__tool"
        type="button"
        :class="{ 'q-spreadsheet__tool--on': cfDraft.bold }"
        title="Bold"
        aria-label="Bold"
        @click="cfDraft.bold = !cfDraft.bold"
      >
        <Icon :icon="icons.bold" aria-hidden="true" />
      </button>
      <button class="demo-btn q-spreadsheet__cf-apply" type="button" @click="addCondRule">
        {{ condRules.some((r) => r.id === cfDraft.id) ? t('condUpdate') : t('condAdd') }}
      </button>
      <button class="q-spreadsheet__tool" type="button" :title="t('condClear')" :aria-label="t('condClear')" @click="clearCondRules">
        <Icon :icon="icons.trash2" aria-hidden="true" />
      </button>
      <button class="q-spreadsheet__tool" type="button" :title="t('close')" aria-label="Close conditional" @click="openCf">
        <Icon :icon="icons.x" aria-hidden="true" />
      </button>

      <div v-if="condRules.length" class="q-spreadsheet__cf-list">
        <span
          v-for="rule in condRules"
          :key="rule.id"
          class="q-spreadsheet__cf-chip"
          :class="{ 'q-spreadsheet__cf-chip--on': rule.id === cfDraft.id }"
          :style="rule.bg ? { backgroundColor: rule.bg } : undefined"
          title="Click to edit this rule"
          @click="editCondRule(rule)"
        >
          {{ rule.colName
            ? 'Col ' + rule.colName
            : colLetter(rule.c0) + (rule.r0 + 1) + (rule.c0 !== rule.c1 || rule.r0 !== rule.r1 ? ':' + colLetter(rule.c1) + (rule.r1 + 1) : '') }}
          · {{ rule.kind }}
          <button
            type="button"
            class="q-spreadsheet__sheet-close"
            aria-label="Remove rule"
            @click.stop="removeCondRule(rule.id)"
          >
            <Icon :icon="icons.x" aria-hidden="true" />
          </button>
        </span>
      </div>
    </div>

    <!-- ═══════ Grille ═══════ -->
    <div
      :ref="setGridRef"
      class="q-spreadsheet__viewport"
      :style="{ height: heightStyle }"
      tabindex="0"
      :aria-busy="loading || undefined"
      @keydown="onKeydown"
      @scroll="onViewportScroll"
      @contextmenu.prevent
    >
      <table
        class="q-spreadsheet__table"
        :class="{ 'q-spreadsheet__table--empty': cols.length === 0 }"
        cellspacing="0"
        :style="zoomTableStyle"
      >
        <thead v-if="showColumnHeaders">
          <tr class="q-spreadsheet__head-row">
            <th
              class="q-spreadsheet__corner"
              aria-label="Select all"
              @click="selectAll"
              @contextmenu="selectAll"
            >
              <Icon v-if="isFullSelection" :icon="icons.check" aria-hidden="true" />
            </th>
            <th
              v-for="(col, ci) in cols"
              :key="col.name"
              :data-col-index="ci"
              class="q-spreadsheet__colhead"
              :class="[
                col.headerClass,
                { 'q-spreadsheet__colhead--sel': isActiveCol(ci) },
                isFrozenCol(ci) && 'q-spreadsheet__colhead--frozen',
                isColHiddenName(col.name) && 'q-spreadsheet__colhead--hide',
                dragCol !== null && dragColTarget === ci && 'q-spreadsheet__colhead--drop',
              ]"
              @pointerdown="colDragStart(ci, $event)"
              :style="[
                { width: widthStyle(col), minWidth: minW(col), maxWidth: maxW(col) },
                col.headerStyle,
                colheadInline(ci),
              ]"
              @click="selectCol(ci, $event.shiftKey)"
              @contextmenu="onColContext(ci, $event)"
            >
              <slot
                :name="'head-' + col.name"
                :column="col"
                :column-index="ci"
                :letter="colLetter(ci)"
                :label="col.label || col.name"
              >
                <span class="q-spreadsheet__colhead-inner">
                  <span class="q-spreadsheet__colhead-letter">{{ colLetter(ci) }}</span>
                  <span class="q-spreadsheet__colhead-label">{{ col.label || col.name }}</span>
                </span>
              </slot>
              <button
                class="q-spreadsheet__fbtn"
                :class="{ 'q-spreadsheet__fbtn--on': hasFilterFor(col.name) }"
                type="button"
                tabindex="-1"
                title="Filter column"
                aria-label="Filter column"
                @pointerdown.stop
                @click.stop="openFilter(ci, $event)"
              >
                <Icon :icon="icons.filter" aria-hidden="true" />
              </button>
              <span
                class="q-spreadsheet__resize"
                title="Resize column"
                @pointerdown.stop.prevent="startResize($event, col)"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="cols.length === 0">
            <td :colspan="(showRowNumbers ? 1 : 0) || 1" class="q-spreadsheet__no-rows">
              Add a column with the toolbar (+) or right-click to start.
            </td>
          </tr>
          <template v-if="virtualOn && topPad > 0">
            <tr class="q-spreadsheet__vpad" aria-hidden="true">
              <td
                :colspan="(showRowNumbers ? 1 : 0) + visibleColsCount"
                :style="{ height: topPad + 'px' }"
              />
            </tr>
          </template>
          <tr
            v-for="ri in renderRows"
            :key="ri"
            :style="{ height: rowDisplayH(ri) + 'px' }"
          >
            <th
              v-if="showRowNumbers"
              :data-row="ri"
              class="q-spreadsheet__rownum"
              :class="[
                { 'q-spreadsheet__rownum--sel': isActiveRow(ri) },
                isFrozenRow(ri) && 'q-spreadsheet__rownum--frozen',
                dragRow !== null && dragRowTarget === ri && 'q-spreadsheet__rownum--drop',
              ]"
              :style="rownumInline(ri)"
              @pointerdown="rowDragStart(ri, $event)"
              @click="selectRow(ri, $event.shiftKey)"
              @contextmenu="onRowContext(ri, $event)"
            >
              {{ rowOffset + ri + 1 }}
              <span
                class="q-spreadsheet__row-resize"
                title="Resize row"
                @pointerdown.stop.prevent="startRowResize($event, ri)"
              />
            </th>
            <td
              v-for="(col, ci) in cols"
              :key="col.name"
              class="q-spreadsheet__cell"
              :class="[
                cellClasses(ri, col.name),
                cellFreezeClass(ri, ci),
                fillCellClass(ri, ci),
                findMarkClass(ri, ci),
                errCellClass(ri, col.name),
                hasMergeAt(ri, ci) && 'q-spreadsheet__cell--merged',
                (isColHiddenName(col.name) || skipMergedCell(ri, ci)) && 'q-spreadsheet__cell--hide',
              ]"
              :rowspan="mergeRowSpan(ri, ci)"
              :colspan="mergeColSpan(ri, ci)"
              :style="[
                { width: widthStyle(col), minWidth: minW(col), maxWidth: maxW(col) },
                cellInlineStyle(ri, ci, col.name),
                extraCellStyle(ri, ci, col.name),
              ]"
              :data-row="ri"
              :data-col="col.name"
              :title="tdTitle(ri, col)"
              tabindex="-1"
              @pointerdown="onCellPointerDown(ri, col.name, $event)"
              @pointerenter="onCellPointerEnter(ri, col.name)"
              @click="onCellClick(ri, col, $event)"
              @dblclick="startEdit(ri, col.name)"
              @contextmenu="onCellContext(ri, col.name, $event)"
            >
              <!-- contenu personnalisé : `#cell-<nom>` (prioritaire), puis `#cell` -->
              <slot
                v-if="$slots['cell-' + col.name]"
                :name="'cell-' + col.name"
                v-bind="cellSlotProps(ri, col, ci)"
              />
              <slot
                v-else-if="$slots.cell"
                name="cell"
                v-bind="cellSlotProps(ri, col, ci)"
              />
              <template v-else>
                <!-- booléen -->
                <button
                  v-if="col.type === 'boolean'"
                  type="button"
                  class="q-spreadsheet__checkbox"
                  :class="{ 'q-spreadsheet__checkbox--on': !!cellValue(ri, col.name) }"
                  :disabled="isCellLocked(ri, col.name)"
                  aria-label="Toggle"
                  @click.stop="toggleBoolean(ri, col.name)"
                >
                  <Icon v-if="cellValue(ri, col.name)" :icon="icons.check" aria-hidden="true" />
                </button>

                <!-- fichier joint : vignette (images) ou icône typée + nom + retrait -->
                <span
                  v-else-if="col.type === 'attachment'"
                  class="q-spreadsheet__attachments"
                >
                  <span
                    v-for="att in attachmentsOf(cellValue(ri, col.name))"
                    :key="att.id"
                    class="q-spreadsheet__attachment"
                    :title="attachmentTitle(att)"
                    role="button"
                    tabindex="-1"
                    @click="emitAttachmentClick(ri, col.name, att, $event)"
                    @dblclick.stop
                  >
                    <img
                      v-if="att.url && att.type.startsWith('image/')"
                      :src="att.url"
                      class="q-spreadsheet__attachment-thumb"
                      :alt="att.name"
                    />
                    <Icon
                      v-else
                      :icon="attachmentIcon(att)"
                      class="q-spreadsheet__attachment-icon"
                      aria-hidden="true"
                    />
                    <span class="q-spreadsheet__attachment-name">{{ att.name }}</span>
                    <button
                      v-if="!isCellLocked(ri, col.name)"
                      type="button"
                      class="q-spreadsheet__attachment-x"
                      :aria-label="`Remove ${att.name}`"
                      @click.stop="removeAttachment(ri, col.name, att.id)"
                      @dblclick.stop
                    >
                      <Icon :icon="icons.x" aria-hidden="true" />
                    </button>
                  </span>
                  <button
                    v-if="!isCellLocked(ri, col.name)"
                    type="button"
                    class="q-spreadsheet__attachment-add"
                    :aria-label="col.multiple ? 'Add files' : 'Add a file'"
                    @click.stop="openAttachments(ri, col.name)"
                    @dblclick.stop
                  >
                    <Icon :icon="icons.plus" aria-hidden="true" />
                  </button>
                </span>

                <!-- select : badge coloré -->
                <span
                  v-else-if="col.type === 'select' && badgeOf(col, cellValue(ri, col.name))"
                  class="q-spreadsheet__badge"
                  :style="badgeOf(col, cellValue(ri, col.name))!.style"
                >
                  {{ badgeOf(col, cellValue(ri, col.name))!.label }}
                </span>

                <!-- multiselect : une série de badges colorés -->
                <span
                  v-else-if="col.type === 'multiselect' && multiBadges(col, cellValue(ri, col.name)).length"
                  class="q-spreadsheet__badges"
                >
                  <span
                    v-for="(badge, bi) in multiBadges(col, cellValue(ri, col.name))"
                    :key="bi"
                    class="q-spreadsheet__badge"
                    :style="badge.style"
                  >{{ badge.label }}</span>
                </span>

                <!-- valeur -->
                <span
                  v-else
                  class="q-spreadsheet__cell-text"
                  :class="cellTextWrapClass(ri, col.name)"
                >{{ cellContent(ri, col) }}</span>
              </template>
            </td>
          </tr>
          <template v-if="virtualOn && bottomPad > 0">
            <tr class="q-spreadsheet__vpad" aria-hidden="true">
              <td
                :colspan="(showRowNumbers ? 1 : 0) + visibleColsCount"
                :style="{ height: bottomPad + 'px' }"
              />
            </tr>
          </template>
          <tr v-if="cols.length > 0 && visibleRows.length === 0">
            <td
              :colspan="(showRowNumbers ? 1 : 0) + visibleColsCount"
              class="q-spreadsheet__no-rows"
            >
              <template v-if="hasActiveFilters">{{ t('noRowsFilter') }}</template>
              <template v-else>{{ t('noRowsYet') }}</template>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- ═══════ Poignée d'autofill ═══════ -->
      <span
        v-if="showFill"
        class="q-spreadsheet__fill"
        :style="fillHandleStyle"
        @pointerdown.stop.prevent="startFill($event)"
        @dblclick.stop.prevent="fillHandleDbl"
      />

      <!-- Sélecteur de fichiers des cellules `attachment` (input natif, masqué) -->
      <input
        ref="attachInputEl"
        type="file"
        class="q-spreadsheet__attach-input"
        tabindex="-1"
        aria-hidden="true"
        @change="onAttachmentsChange"
      />

      <!-- ═══════ Éditeur overlay ═══════ -->
      <div
        v-if="editing && editingCol"
        class="q-spreadsheet__editor"
        :class="{
          'q-spreadsheet__editor--select': editingIsChoice,
          'q-spreadsheet__editor--multi': editingIsMulti,
          'q-spreadsheet__editor--formula': editingIsFormula,
          'q-spreadsheet__editor--textarea': editingIsTextarea,
        }"
        :style="editorStyle"
        @mousedown.stop
      >
        <textarea
          v-if="editingIsArea"
          ref="editAreaEl"
          v-model="draft"
          class="q-spreadsheet__editor-input q-spreadsheet__editor-area"
          :class="{ 'q-spreadsheet__editor-area--text': editingIsTextarea }"
          :rows="editorRows"
          spellcheck="false"
          @input="syncEditCaret"
          @keyup="syncEditCaret"
          @click="syncEditCaret"
          @keydown="onEditKeydown"
          @blur="commitEdit()"
        />
        <input
          v-else
          ref="editInputEl"
          v-model="draft"
          class="q-spreadsheet__editor-input"
          :type="editorInputType"
          :inputmode="editorInputMode"
          :placeholder="editingIsSelect ? 'Type to filter…' : editingIsMulti ? 'Filter options…' : ''"
          @keydown="onEditKeydown"
          @blur="commitEdit()"
        />
        <div v-if="editingIsFormula && fxHint && !fxOpen" class="q-spreadsheet__fxhint q-spreadsheet__fxhint--editor">
          <strong>{{ fxHint.name }}</strong>(<template v-for="(arg, i) in fxHint.args" :key="i"><span
            class="q-spreadsheet__fxhint-arg"
            :class="{ 'q-spreadsheet__fxhint-arg--on': i === fxHint.active }"
          >{{ arg }}</span><span v-if="i < fxHint.args.length - 1">, </span></template>)
        </div>
        <div v-if="editingIsChoice && selectOptions.length" class="q-spreadsheet__options">
          <button
            v-for="opt in selectOptions"
            :key="String(opt.value)"
            type="button"
            class="q-spreadsheet__option"
            :class="{ 'q-spreadsheet__option--active': optionIsActive(opt) }"
            @mousedown.prevent
            @click="editingIsMulti ? toggleMultiOption(opt) : pickOption(opt)"
          >
            <Icon
              v-if="editingIsMulti && multiSelected(opt)"
              :icon="icons.check"
              class="q-spreadsheet__option-check q-spreadsheet__option-check--on"
              aria-hidden="true"
            />
            <span v-else-if="editingIsMulti" class="q-spreadsheet__option-check" aria-hidden="true" />
            <span class="q-spreadsheet__option-swatch" :style="badgeStyle(opt)" />
            {{ opt.label }}
          </button>
        </div>
        <div v-if="editingIsFormula && fxOpen" class="q-spreadsheet__fnsug">
          <button
            v-for="(f, fi) in fxSuggestions"
            :key="`${f.kind}:${f.name}`"
            type="button"
            class="q-spreadsheet__fnsug-item"
            :class="{ 'q-spreadsheet__fnsug-item--on': fxActive === fi }"
            @mousedown.prevent
            @click="acceptFxAt(fi)"
          >
            <code>{{ f.name }}</code>
            <span v-if="f.kind === 'fn'">({{ f.detail }})</span>
            <span v-else class="q-spreadsheet__fnsug-kind">{{ f.detail }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ═══════ Onglets de feuilles (classeur, bas — Excel) ═══════ -->
    <div
      v-if="sheetsMode && sheetsPosition === 'bottom'"
      class="q-spreadsheet__sheets q-spreadsheet__sheets--bottom"
      role="tablist"
      aria-label="Sheets"
    >
      <div
        v-for="(s, i) in localSheets"
        :key="s.key"
        class="q-spreadsheet__sheet-tab"
        :class="{ 'q-spreadsheet__sheet-tab--on': i === sheetIdx }"
        role="tab"
        :aria-selected="i === sheetIdx ? 'true' : 'false'"
        @click="goSheet(i)"
        @dblclick.stop="startSheetRename(i)"
      >
        <input
          v-if="sheetRename && sheetRename.idx === i"
          v-model="sheetRename.val"
          class="q-spreadsheet__sheet-rename"
          @click.stop
          @blur="commitSheetRename"
          @keydown.enter.prevent="commitSheetRename"
          @keydown.esc.prevent="sheetRename = null"
        />
        <template v-else>
          <span class="q-spreadsheet__sheet-name-label">{{ s.name }}</span>
          <button
            v-if="localSheets.length > 1"
            type="button"
            class="q-spreadsheet__sheet-close"
            aria-label="Remove sheet"
            @click.stop="removeSheet(i)"
          >
            <Icon :icon="icons.x" aria-hidden="true" />
          </button>
        </template>
      </div>
      <button
        type="button"
        class="q-spreadsheet__sheet-add"
        title="Add sheet"
        aria-label="Add sheet"
        @click="addSheet"
      >
        <Icon :icon="icons.plus" aria-hidden="true" />
      </button>
    </div>

    <!-- ═══════ Barre d'état ═══════ -->
    <div class="q-spreadsheet__status">
      <span class="q-spreadsheet__status-cell" :title="selLabel || 'Sheet'">
        <Icon :icon="icons.fileSpreadsheet" aria-hidden="true" />
        {{ selLabel || t('sheet') }}
      </span>
      <span v-if="statusDims" class="q-spreadsheet__status-item">{{ statusDims }}</span>
      <span v-if="selectionStats.count" class="q-spreadsheet__status-item q-spreadsheet__status-stats">
        Σ {{ statText(selectionStats.sum) }} · x̄ {{ statText(selectionStats.avg) }} · n {{ selectionStats.count }}
      </span>
      <span v-if="hasActiveFilters || hiddenRows.length" class="q-spreadsheet__status-chip">
        {{ statusRowInfo }}
      </span>
      <span
        v-if="showChanges && changes.dirty"
        class="q-spreadsheet__status-changes"
        role="status"
        :title="changesTitle"
        :aria-label="changesTitle"
      >
        <span class="q-spreadsheet__changes-dot" aria-hidden="true" />
        {{ changesLabel }}
      </span>
      <span class="q-spreadsheet__status-spacer" />
      <span v-if="paginationOn" class="q-spreadsheet__pager">
        <button
          class="q-spreadsheet__tool"
          type="button"
          :disabled="loading || currentPage <= 1"
          :title="t('pagePrev')"
          :aria-label="t('pagePrev')"
          @click="goPage(currentPage - 1)"
        >
          <Icon :icon="icons.chevronLeft" aria-hidden="true" />
        </button>
        <span class="q-spreadsheet__pager-range">{{ pageRangeLabel }}</span>
        <span class="q-spreadsheet__pager-page">{{ pageLabel }}</span>
        <button
          class="q-spreadsheet__tool"
          type="button"
          :disabled="loading || currentPage >= pageCount"
          :title="t('pageNext')"
          :aria-label="t('pageNext')"
          @click="goPage(currentPage + 1)"
        >
          <Icon :icon="icons.chevronRight" aria-hidden="true" />
        </button>
      </span>
      <span v-if="multiMode" class="q-spreadsheet__status-item">{{ statusSheets }}</span>
      <span class="q-spreadsheet__status-zoom">
        <button class="q-spreadsheet__tool" type="button" title="Zoom out" aria-label="Zoom out" @click="zoomOut">
          <Icon :icon="icons.minus" aria-hidden="true" />
        </button>
        <button class="q-spreadsheet__status-zoom-pct" type="button" title="Reset zoom" @click="resetZoom">
          {{ zoomPct }}
        </button>
        <button class="q-spreadsheet__tool" type="button" title="Zoom in" aria-label="Zoom in" @click="zoomIn">
          <Icon :icon="icons.plus" aria-hidden="true" />
        </button>
      </span>
    </div>

    <!-- Barre de progression **indéterminée**, collée au bord haut de la carte (style
         NProgress/YouTube) : signal léger qui laisse les données lisibles, alors que le voile
         ci-dessous bloque les interactions. `loading` pilote les deux. -->
    <div
      v-if="loading"
      class="q-linear-progress q-linear-progress--indeterminate q-spreadsheet__progress"
      role="progressbar"
      :aria-label="loadingLabel || t('loading')"
      aria-busy="true"
    >
      <div class="q-linear-progress__fill" />
    </div>

    <!--
      Chargement distant (pagination, rechargement…) : voile sur **toute** la carte.
      Posé ici (et non dans `.q-spreadsheet__viewport`) : un `absolute` dans le conteneur
      scrollable défilerait avec le contenu — le voile sortirait du cadre visible.
    -->
    <QInnerLoading :showing="loading">
      <slot name="loading">
        <span class="q-spinner-ring q-spreadsheet__loader" aria-hidden="true" />
        <span class="q-inner-loading__label">{{ loadingLabel || t('loading') }}</span>
      </slot>
    </QInnerLoading>

    <!-- ═══════ Menu contextuel (clic droit) ═══════ -->
    <Teleport to="body">
      <div
        v-if="ctxMenu"
        ref="ctxRoot"
        class="q-spreadsheet__ctx"
        style="position: fixed; left: 0; top: 0"
        @contextmenu.prevent
      >
        <div class="q-spreadsheet__ctx-title">
          <span v-if="ctxMenu.kind === 'row' && sel">{{ t('rowLbl') }} {{ rowOffset + sel.row + 1 }}</span>
          <span v-else-if="ctxMenu.kind === 'col' && sel">{{ t('colLbl') }} {{ colLetter(colIndex(sel.column)) }}</span>
          <span v-else>{{ selLabel || t('cellLbl') }}</span>
        </div>

        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit" @click="doCut">
          <Icon :icon="icons.scissors" aria-hidden="true" /> {{ t('cut') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!sel" @click="doCopy">
          <Icon :icon="icons.copy" aria-hidden="true" /> {{ t('copy') }}
        </button>
        <button
          v-if="sel && colOf(sel.column)?.type === 'textarea'"
          type="button"
          class="q-spreadsheet__mi"
          @click="doPreviewText"
        >
          <Icon :icon="icons.eye" aria-hidden="true" /> {{ t('previewRead') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit" @click="doPaste">
          <Icon :icon="icons.clipboardPaste" aria-hidden="true" /> {{ t('paste') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !sel" @click="doClearCells">
          <Icon :icon="icons.eraser" aria-hidden="true" /> {{ t('clearContents') }}
        </button>

        <div class="q-spreadsheet__sep" />
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !canAddRow" @click="insertRowAt('above')">
          <Icon :icon="icons.arrowUp" aria-hidden="true" /> {{ t('insertRowAbove') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !canAddRow" @click="insertRowAt('below')">
          <Icon :icon="icons.arrowDown" aria-hidden="true" /> {{ t('insertRowBelow') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !selRect || !canRemoveRow" @click="removeSelectedRows">
          <Icon :icon="icons.trash2" aria-hidden="true" /> {{ t('deleteRows') }}
        </button>
        <div class="q-spreadsheet__sep" />
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit" @click="insertColumnAt('left')">
          <Icon :icon="icons.chevronLeft" aria-hidden="true" /> {{ t('insertColLeft') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit" @click="insertColumnAt('right')">
          <Icon :icon="icons.chevronRight" aria-hidden="true" /> {{ t('insertColRight') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !selRect" @click="removeSelectedColumns">
          <Icon :icon="icons.x" aria-hidden="true" /> {{ t('deleteCols') }}
        </button>
        <div class="q-spreadsheet__sep" />
        <button type="button" class="q-spreadsheet__mi" :disabled="!sel" @click="doSortBy(false)">
          <Icon :icon="icons.sortAsc" aria-hidden="true" /> {{ t('sortAsc') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!sel" @click="doSortBy(true)">
          <Icon :icon="icons.sortDesc" aria-hidden="true" /> {{ t('sortDesc') }}
        </button>
        <div class="q-spreadsheet__sep" />
        <button type="button" class="q-spreadsheet__mi" :class="{ 'q-spreadsheet__mi--on': isBoldSel }" :disabled="!canEdit" @click="toggleBoldSelection">
          <Icon :icon="icons.bold" aria-hidden="true" /> {{ t('bold') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :class="{ 'q-spreadsheet__mi--on': isItalicSel }" :disabled="!canEdit" @click="toggleItalicSelection">
          <Icon :icon="icons.italic" aria-hidden="true" /> {{ t('italic') }}
        </button>

        <div class="q-spreadsheet__ctx-label">{{ t('fillColor') }}</div>
        <div class="q-spreadsheet__swatches">
          <button
            v-for="c in FORMAT_COLORS"
            :key="'bg' + c"
            type="button"
            class="q-spreadsheet__swatch"
            :class="{ 'q-spreadsheet__swatch--on': currentBg === c }"
            :style="swatchInline(c)"
            :title="c || 'No fill'"
            :disabled="!canEdit"
            @click="setBgColorSelection(c)"
          />
        </div>
        <div class="q-spreadsheet__ctx-label">{{ t('textColor') }}</div>
        <div class="q-spreadsheet__swatches">
          <button
            v-for="c in TEXT_COLORS"
            :key="'fg' + c"
            type="button"
            class="q-spreadsheet__swatch"
            :class="{ 'q-spreadsheet__swatch--on': currentColor === c }"
            :style="swatchInline(c)"
            :title="c || 'Automatic'"
            :disabled="!canEdit"
            @click="setTextColorSelection(c)"
          />
        </div>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !sel" @click="clearFormatSelection">
          <Icon :icon="icons.eraser" aria-hidden="true" /> {{ t('clearFormat') }}
        </button>
        <div class="q-spreadsheet__sep" />
        <button type="button" class="q-spreadsheet__mi" :class="{ 'q-spreadsheet__mi--on': anchorWrap }" :disabled="!canEdit || !sel" @click="toggleWrapSelection">
          <Icon :icon="icons.alignLeft" aria-hidden="true" /> {{ t('wrapText') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !canMergeSel" @click="mergeCells">
          <Icon :icon="icons.tableCellsMerge" aria-hidden="true" /> {{ t('mergeCells') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit" @click="unmergeCells">
          <Icon :icon="icons.x" aria-hidden="true" /> {{ t('unmerge') }}
        </button>
        <div class="q-spreadsheet__sep" />
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !sel" @click="hideSelectedRows">
          <Icon :icon="icons.eyeOff" aria-hidden="true" /> {{ t('hideRows') }}
        </button>
        <button type="button" class="q-spreadsheet__mi" :disabled="!canEdit || !sel" @click="hideColumnName(activeColName)">
          <Icon :icon="icons.eyeOff" aria-hidden="true" /> {{ t('hideCol') }}
        </button>
        <button v-if="hasHiddenRows || hasHiddenCols" type="button" class="q-spreadsheet__mi" :disabled="!canEdit" @click="showAllHidden">
          <Icon :icon="icons.eye" aria-hidden="true" /> {{ t('showHidden') }}
        </button>
        <template v-for="entry in hiddenColEntries" :key="entry.name">
          <button type="button" class="q-spreadsheet__mi" @click="showColumnName(entry.name)">
            <Icon :icon="icons.eye" aria-hidden="true" /> {{ fmt('showCol', { name: entry.name }) }}
          </button>
        </template>
        <div class="q-spreadsheet__sep" />
        <button type="button" class="q-spreadsheet__mi" :disabled="!sel" @click="openCfFromMenu">
          <Icon :icon="icons.highlighter" aria-hidden="true" /> {{ t('condFormat') }}
        </button>
      </div>
    </Teleport>

    <!-- ═══════ Détail d'une erreur de formule (clic sur la cellule) ═══════ -->
    <Teleport to="body">
      <div
        v-if="errPopInfo"
        ref="errPopEl"
        class="q-spreadsheet__errpop"
        role="dialog"
        :aria-label="t('errTitle')"
        :style="{ left: errPopInfo.x + 'px', top: errPopInfo.y + 'px' }"
        @pointerdown.stop
        @click.stop
      >
        <div class="q-spreadsheet__errpop-head">
          <Icon :icon="icons.info" aria-hidden="true" />
          <span class="q-spreadsheet__errpop-code">{{ errPopInfo.code }}</span>
          <span class="q-spreadsheet__errpop-ref">{{ errPopInfo.ref }}</span>
          <button
            type="button"
            class="q-spreadsheet__tool q-spreadsheet__errpop-close"
            :title="t('close')"
            :aria-label="t('close')"
            @click="closeError"
          >
            <Icon :icon="icons.x" aria-hidden="true" />
          </button>
        </div>
        <p class="q-spreadsheet__errpop-msg">{{ errPopInfo.detail }}</p>
        <div class="q-spreadsheet__errpop-formula">
          <span>{{ t('errFormula') }}</span>
          <code>{{ errPopInfo.formula }}</code>
        </div>
      </div>
    </Teleport>

    <!-- ═══════ Popup filtre de colonne ═══════ -->
    <Teleport to="body">
      <div
        v-if="filterMenu && filterCol"
        ref="filterRoot"
        class="q-spreadsheet__fpop"
        style="position: fixed; left: 0; top: 0"
        @click.stop
        @contextmenu.prevent
      >
        <div class="q-spreadsheet__fpop-head">
          <Icon :icon="icons.filter" aria-hidden="true" />
          <span class="q-spreadsheet__fpop-name">{{ filterCol.label || filterCol.name }}</span>
          <button type="button" class="q-spreadsheet__fpop-close" aria-label="Close" @click="closeFilter">
            <Icon :icon="icons.x" aria-hidden="true" />
          </button>
        </div>
        <input
          v-model="filterSearch"
          class="q-spreadsheet__fpop-search"
          :placeholder="t('searchValues')"
          spellcheck="false"
        />
        <div class="q-spreadsheet__fpop-list">
          <button
            type="button"
            class="q-spreadsheet__fpop-row q-spreadsheet__fpop-row--all"
            :class="{ 'q-spreadsheet__fpop-row--on': filterIsAll }"
            @click="filterSelectAll"
          >
            <span class="q-spreadsheet__fpop-check">
              <Icon v-if="filterIsAll" :icon="icons.check" aria-hidden="true" />
            </span>
            <span class="q-spreadsheet__fpop-label">{{ t('selectAll') }}</span>
          </button>
          <button
            type="button"
            class="q-spreadsheet__fpop-row"
            :class="{ 'q-spreadsheet__fpop-row--on': !item.active }"
            v-for="item in filterItemsFor"
            :key="item.key"
            @click="filterToggleKey(item.key)"
          >
            <span class="q-spreadsheet__fpop-check">
              <Icon v-if="item.active" :icon="icons.check" aria-hidden="true" />
            </span>
            <span class="q-spreadsheet__fpop-label" :class="{ 'q-spreadsheet__fpop-label--blank': item.blank }">
              {{ item.label }}
            </span>
            <span class="q-spreadsheet__fpop-count">{{ item.count }}</span>
          </button>
          <div v-if="filterItemsFor.length === 0" class="q-spreadsheet__fpop-empty">
            {{ t('noValues') }}
          </div>
        </div>
        <button
          v-if="!filterIsAll"
          type="button"
          class="q-spreadsheet__mi"
          @click="filterClear"
        >
          <Icon :icon="icons.eraser" aria-hidden="true" /> {{ t('clearFilter') }}
        </button>
      </div>
    </Teleport>

    <!-- ═══════ Suggestions de fonctions (barre fx) ═══════ -->
    <Teleport to="body">
      <div
        v-if="fxOpen && !editing"
        class="q-spreadsheet__fpop q-spreadsheet__fnsug q-spreadsheet__fnsug--fx"
        :style="fxPopStyle"
        @click.stop
        @contextmenu.prevent
      >
        <button
          v-for="(f, fi) in fxSuggestions"
          :key="`${f.kind}:${f.name}`"
          type="button"
          class="q-spreadsheet__fnsug-item"
          :class="{ 'q-spreadsheet__fnsug-item--on': fxActive === fi }"
          @mousedown.prevent
          @click="acceptFxAt(fi)"
        >
          <code>{{ f.name }}</code>
          <span v-if="f.kind === 'fn'">({{ f.detail }})</span>
          <span v-else class="q-spreadsheet__fnsug-kind">{{ f.detail }}</span>
        </button>
      </div>
    </Teleport>

    <!-- ═══════ Lecture du texte complet d'une cellule `textarea` ═══════
         La cellule repliée tient sur une ligne : en lecture seule, le clic ouvre tout le
         contenu ici. QDialog apporte le focus, Échap, le verrou de scroll et la fermeture
         par le bouton retour Android. -->
    <QDialog v-model="previewOpen" content-class="q-spreadsheet__preview-dialog">
      <div v-if="previewInfo" class="q-spreadsheet__preview">
        <div class="q-spreadsheet__preview-head">
          <div class="q-spreadsheet__preview-titles">
            <span class="q-spreadsheet__preview-title">{{ previewInfo.title }}</span>
            <span class="q-spreadsheet__preview-meta">
              {{ previewInfo.ref }} ·
              {{ fmt('previewStats', { lines: previewInfo.stats.lines, chars: previewInfo.stats.chars }) }}
            </span>
          </div>
          <button
            type="button"
            class="q-spreadsheet__preview-x"
            :aria-label="t('close')"
            :title="t('close')"
            @click="closePreview"
          >
            <Icon :icon="icons.x" aria-hidden="true" />
          </button>
        </div>
        <div class="q-spreadsheet__preview-body" tabindex="0">{{ previewInfo.text }}</div>
        <div class="q-spreadsheet__preview-foot">
          <button type="button" class="q-spreadsheet__preview-btn" @click="copyPreview">
            <Icon :icon="previewCopied ? icons.check : icons.copy" aria-hidden="true" />
            {{ previewCopied ? t('previewCopied') : t('copy') }}
          </button>
          <button
            type="button"
            class="q-spreadsheet__preview-btn q-spreadsheet__preview-btn--primary"
            @click="closePreview"
          >
            {{ t('close') }}
          </button>
        </div>
      </div>
    </QDialog>
  </div>
</template>
