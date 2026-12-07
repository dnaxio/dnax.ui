---
title: Spreadsheet
description: An Excel-like editable grid — typed cells, A1 formulas, filters,
  freeze panes, change tracking, multi-sheet workbooks and CSV/JSON export.
navigation:
  icon: lucide:table
seo:
  title: Spreadsheet (QSpreadsheet)
  description: QSpreadsheet — an Excel-like editable grid with A1 formulas, typed cells, filters, change tracking (dirty + added/updated/deleted rows & sheets) and multi-sheet workbooks.
---

An Excel-like editable grid: cells are selected (click, `Shift`+click, drag),
navigated with the keyboard and edited in place
(`Enter`/`F2`/double-click/type-to-replace). Rows and columns can be added or
removed from the toolbar, columns sorted and resized, and the content copied /
pasted with `Ctrl`+`C` / `Ctrl`+`V` (with undo / redo). Every column declares a
**cell type**, which drives its editor, the value stored in `rows` and the way it is
displayed — all of them are listed in the table at the top of this page. Cells also
support **A1 formulas** (`=SUM(D1:D4)`, `=B1*C1`, `$D$5` absolutes) with a
live-recalculated value, an in-cell monospace formula editor and an **fx bar** above
the grid. Pass `v-model:sheets` for a **multi-sheet workbook** (tabs, rename,
per-sheet state) and use `toJSON()` / `exportCsv()` to serialize it.

## Cell types

A column declares its `type` — optional, since a missing one behaves like `string`. The table
below is the **complete list** of cell types: the editor each one opens, the value it stores in
`rows`, and how it is displayed. The worked examples come after it.

| `type` | Editor | Stored value | Rendering / notes |
| --- | --- | --- | --- |
| `string` · default | text input | string — `"Ada"` | left aligned; `format` applies |
| `text` | text input | string (may hold newlines) | alias of `string`; wraps once the row is wrapped (`Wrap text`) |
| `textarea` | **multi-line** textarea (`Shift+Enter` = new line, `Enter` = validate) | string (newlines kept) — `"line 1\nline 2"` | always collapses to **one line** with `…` when long; in read-only mode a click opens the full text in a dialog (`textarea.rows` sets the editor height — see **Multi-line notes**) |
| `number` | numeric input (`inputmode="decimal"`) | number — `18.5` | right aligned; use `format` for `$` / `%` |
| `integer` | numeric input (`inputmode="numeric"`) | number, truncated (`Math.trunc`) — `39` | right aligned |
| `email` | native `type="email"` | string — `"ada@dnax.dev"` | mobile keyboard / native hint |
| `url` | native `type="url"` | string — `"https://dnax.dev"` | mobile keyboard / native hint |
| `boolean` | checkbox — a click on the cell toggles it | `true` / `false` | no text editor (`Enter` / typing don't open one) |
| `date` | native date picker | ISO string — `"2026-12-31"` | stored ISO; display it through `format` |
| `datetime` | native `datetime-local` picker | ISO string — `"2026-09-07T09:30"` | stored ISO; display it through `format` |
| `time` | native time picker | `HH:MM` — `"09:30"` (or `HH:MM:SS` when seconds are non-zero) | normalized on edit, paste and display (`9h5` → `09:05`); two cells make an **hour series** when filled |
| `select` | filterable option list (`options`) | the option `value` (see `option-value`) — `"tea"` | a colored badge with `chip: true`, else its label |
| `multiselect` | checkbox option list (`options`) | an **array** of values (see `option-value`) — `["tea","beer"]` (`[]` when empty) | one badge per value with `chip: true`, else the labels joined with `, ` |
| `attachment` | hidden file picker (`Enter`, double-click, or the `+` chip) | an **array** of `{ id, name, size, type, url? }` (`null` when empty) | image thumbnail or typed icon + name, one removable chip per file; `accept` / `multiple` / `maxFiles` / `maxFileSize` drive the picker |
| `random` | text input (editable) | string — `"SO-4F7K2Q"` | **generated** value (monospace): filled when a row is created, unique per column; `random` options drive the draw, `increment` turns it into a sequence (`REG-001`) — see **Random codes** |

Two rules hold for **every** type:

- A value starting with `=` is a **formula** whatever the type (except `boolean`, `select` and
  `multiselect`): `rows` keeps the source (`"=B1*C1"`) and the cell shows the computed result.
- An empty cell is stored as `null` (an empty `multiselect` as `[]`).

`options` only applies to `select` / `multiselect` (detailed in **Single & multiple choice**
below), and `chip` only changes how they render. `format`, `align`, `cellClass` /
`cellBackground` and `validation` are **orthogonal** to the type — they change the display or
reject the input, never the stored value (see **Columns — the schema** further down).

::prose-show-case
:dnax-demo-spreadsheet{demo="types"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "product", label: "Product", width: 150 },
  { name: "category", label: "Category", type: "select", chip: true, options: [ /* … */ ] },
  { name: "price", label: "Price", type: "number", format: (v) => (v == null ? "" : "$" + Number(v).toFixed(2)) },
  { name: "stock", label: "Stock", type: "integer" },
  { name: "inStock", label: "In stock", type: "boolean" },
  { name: "bestBefore", label: "Best before", type: "date" },
  { name: "opensAt", label: "Opens at", type: "time" },
  { name: "lastCheck", label: "Last check", type: "datetime", format: (v) => (v ? new Date(v).toLocaleString() : "") },
]

const rows = ref([
  { product: "Chai", category: "tea", price: 18, stock: 39, inStock: true, bestBefore: "2026-12-31", opensAt: "09:00", lastCheck: "2026-09-07T09:30" },
  // …
])
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    height="250px"
    bordered
    default-col-width="120"
  />
</template>
```
::

### Random codes (`type: "random"`)

A column that **generates its values**: references, ticket numbers, codes… A value is drawn when
a row is created (toolbar `+`, insertion) and is kept **unique** in the column (best effort, 50
tries). The cell stays editable, and `generateRandom()` re-draws on demand.

```ts
const columns = [
  { name: "ref", label: "Reference", type: "random",
    random: { prefix: "SO-", length: 6, charset: "alphanumeric" } },       // SO-4F7K2Q
  { name: "ticket", label: "Ticket", type: "random",
    random: { charset: "number", length: 8 } },                            // 00451278
  { name: "batch", label: "Batch", type: "random",
    random: { charset: "alpha", length: 4, uppercase: false, suffix: "-FR" } }, // kdme-FR
]
```

| `random.*` | Default | Meaning |
| --- | --- | --- |
| `charset` | `"alphanumeric"` | `"number"` (digits), `"alpha"` (letters) or `"alphanumeric"` |
| `length` | `8` | characters drawn (**excluding** prefix/suffix), clamped to 1–64 — `0` = no random part (pure sequence, with `increment`) |
| `prefix` / `suffix` | `""` | fixed text before / after (`"SO-"`, `"-FR"`) |
| `uppercase` | `true` | upper-case letters |
| `increment` | — | **sequential counter** driven by the row position — see below |

#### Sequential numbers (`increment`)

Add an **incremental counter** to a `random` column: `REG-001`, `REG-002`… The number comes from
the **row position in the document** (page offset included) and is zero-filled on the left with
`pad` (`String.padStart`) — it can sit before (`position: "prefix"`, default) or after
(`"suffix"`) the random part. With `length: 0` the counter is the whole value:

```ts
const columns = [
  // Pure sequence: REG-001, REG-002, REG-003…
  { name: "reg", label: "Reg. no", type: "random",
    random: { length: 0, prefix: "REG-", increment: { pad: 3 } } },

  // Counter + random part: REG-001-K4M9, REG-002-7QZ2…
  { name: "ref", label: "Reference", type: "random",
    random: { length: 4, prefix: "REG-", increment: { pad: 3 } } },

  // Counter after the random part: K4M9-001
  { name: "batch", label: "Batch", type: "random",
    random: { length: 4, increment: { position: "suffix", pad: 3 } } },
]
```

| `increment.*` | Default | Meaning |
| --- | --- | --- |
| `position` | `"prefix"` | `"prefix"` (counter before the random part) or `"suffix"` (after) |
| `from` | `1` | number of the **first row** of the document |
| `step` | `1` | step between two rows |
| `pad` | `0` | minimum width, zero-filled on the left (`pad: 3` → `001`, max 20) |
| `separator` | `"-"` | between the counter and the random part (`""` = glued) |

- the counter is computed when the row is created and when `generateRandom()` runs; a number
  already used by another row is skipped (`+ step`), so inserting a row in the middle never
  duplicates a reference;
- with pagination the counter keeps counting across pages (`page offset + row index`).

Worth knowing:

- the value is stored as a **string** (leading zeros survive) — `type: "number"` would drop them,
  and the mobile keyboard still switches to `numeric` for `charset: "number"`;
- **uniqueness** is checked against the values already present in the column *and* the batch
  being drawn; with a tiny space (2 digits, 500 rows) duplicates can happen after 50 tries;
- `generateRandom()` (on the template ref) re-draws: `generateRandom()` (every `random` column of
  the selection), `generateRandom(3, "ref")` (one cell) or `generateRandom(undefined, "ref")`
  (the whole selected column); locked cells are skipped and an undo entry is created;
- `prefill` never overwrites a generated value (it only fills **empty** cells).

::prose-show-case
:dnax-demo-spreadsheet{demo="random"}

#code

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from "vue"

const columns = [
  { name: "reg", label: "Reg. no", type: "random", width: 140,
    random: { length: 0, prefix: "REG-", increment: { pad: 3 } } },
  { name: "ref", label: "Reference", type: "random", width: 150,
    random: { prefix: "SO-", length: 6 } },
  { name: "client", label: "Client", width: 160 },
  { name: "ticket", label: "Ticket", type: "random", width: 130,
    random: { charset: "number", length: 8 } },
]

const rows = ref([
  { reg: "REG-001", ref: "SO-K3M9QZ", client: "Acme", ticket: "00451278" },
  { reg: "REG-002", ref: "SO-8P2WDA", client: "Globex", ticket: "00918233" },
])
const grid = useTemplateRef("grid")
</script>

<template>
  <q-spreadsheet
    ref="grid"
    v-model:rows="rows"
    :columns="columns"
    height="200px"
    bordered
  />
  <button @click="grid?.addRow()">new row</button>
  <button @click="grid?.generateRandom()">regenerate selection</button>
</template>
```
::

### Time picker

`type: "time"` opens the **native time picker**. The stored value is a normalized `HH:MM`
string — `HH:MM:SS` only when the seconds are non-zero — and no time zone is involved: it is a
time of day, not an instant. Typing `9h5`, `9:5` or `09:30:00` is normalized on commit, and two
time cells create an **hour series** when you drag the fill handle:

::prose-show-case
:dnax-demo-spreadsheet{demo="time"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "task", label: "Task", width: 190 },
  { name: "day", label: "Day", type: "date" },
  { name: "start", label: "Starts", type: "time" },
  { name: "end", label: "Ends", type: "time" },
]

const rows = ref([
  { task: "Stand-up", day: "2026-09-07", start: "09:00", end: "09:15" },
  { task: "Design review", day: "2026-09-07", start: "09:30", end: "10:30" },
  // …
])
</script>

<template>
  <q-spreadsheet v-model:rows="rows" :columns="columns" height="240px" bordered />
</template>
```

::

### Multi-line notes (`type: "textarea"`)

`type: "textarea"` is for long text — notes, remarks, addresses… The editor is a real
**multi-line textarea**: `Shift+Enter` inserts a line, `Enter` validates and moves down, `Escape`
cancels and `blur` commits. `textarea.rows` sets its visible height (2–12, default `3`) and the
editor also grows with the content.

When the cell loses focus it **collapses to a single line**, ending with `…` when the text is
longer than the column — the value itself keeps every newline. The full text stays reachable:

- in **read-only** mode — `readonly`, `editable: false`, `cellReadonly` or `lockedRanges` — a
  **click** on the cell opens a dialog with the whole content, its line/character count and a
  **Copy** button (a `QDialog`, so the Android back button closes it too);
- while the cell is editable: **double-click** to edit, or right-click → *Read full text*.

```ts
const columns = [
  { name: "subject", label: "Subject", width: 160 },
  { name: "note", label: "Note", type: "textarea", width: 280, textarea: { rows: 4 } },
  { name: "terms", label: "Terms", type: "textarea", width: 240, editable: false },
]
```

| `textarea.*` | Default | Meaning |
| --- | --- | --- |
| `rows` | `3` | visible lines of the editor, clamped to 2–12 (it also grows with the content) |

::prose-show-case
:dnax-demo-spreadsheet{demo="textarea"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "subject", label: "Subject", width: 150 },
  { name: "note", label: "Note", type: "textarea", width: 280, textarea: { rows: 3 } },
  { name: "terms", label: "Terms (read-only)", type: "textarea", width: 260, editable: false },
]

const rows = ref([
  { subject: "Kickoff", note: "Line one\nLine two", terms: "Read-only terms…" },
])
</script>

<template>
  <q-spreadsheet v-model:rows="rows" :columns="columns" height="220px" bordered />
</template>
```
::

## Attachments

`type: "attachment"` turns a cell into a **file picker**. The column configures what can be
chosen — same `accept` syntax as `<input type="file">` — and whether several files fit in one
cell:

```ts
{ name: "shots", label: "Screenshots", type: "attachment",
  accept: "image/*", multiple: true, maxFiles: 3 }

{ name: "contract", label: "Contract", type: "attachment",
  accept: ".pdf,.docx" }            // single file, pdf/docx only
```

The cell stores an **array** of `QSpreadsheetAttachment` — `{ id, name, size, type, url? }` —
and **never the `File`** (not serializable): the binaries are handed to your app by the
`files` event, which is where you upload them.

```vue
<q-spreadsheet v-model:rows="rows" :columns="columns" @files="onFiles" />
```

```ts
const onFiles = async ({ rowIndex, column, files, rejected }) => {
  if (rejected.length) console.warn(rejected)   // { file, reason: "type" | "size" | "count" }
  const urls = await upload(files)               // your upload endpoint
  // Persist the returned URL on the attachment so it can be previewed / downloaded:
  rows.value[rowIndex][column] = rows.value[rowIndex][column].map((att, i) =>
    urls[i] ? { ...att, url: urls[i] } : att)
}
```

`accept`, quotas (`maxFiles`, `maxFileSize`) and the file count are enforced in code (not
only by the browser), so a programmatic selection cannot bypass them. Removal is a
one-click `×` on the chip; `readonly`, `disable`, `editable: false`, `cellReadonly` and
`lockedRanges` all disable picking.

### Opening a file — `attachment-click`

Clicking a chip opens **nothing** by itself: the component emits `attachment-click` so your
app can show its own viewer (modal, lightbox, PDF frame…). The payload carries the file,
the cell **and the whole row**:

```ts
// { row, column, attachment, attachments, value, rowData, event }
const onAttachmentClick = ({ attachment, column, rowData }) => {
  preview.value = { file: attachment, column, row: rowData }
}
```

```vue
<q-spreadsheet v-model:rows="rows" :columns="columns" @attachment-click="onAttachmentClick" />
```

| Key | Value |
| --- | --- |
| `row` | row index |
| `column` | column `name` |
| `attachment` | the clicked file — `{ id, name, size, type, url? }` |
| `attachments` | every file of that cell |
| `value` | the raw cell value (the array) |
| `rowData` | the whole row object (all columns) |
| `event` | the original `MouseEvent` |

A double-click on a chip does **not** reach the cell (no file picker opening by accident), and
a click on the `×` only removes the file.

::prose-show-case
:dnax-demo-spreadsheet{demo="attachment"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "shots", label: "Screenshots", type: "attachment", accept: "image/*", multiple: true, maxFiles: 3 },
  { name: "contract", label: "Contract", type: "attachment", accept: ".pdf,.docx" },
]

const rows = ref([
  {
    shots: [
      { id: "shot-1", name: "login.png", size: 24576, type: "image/png" },
      { id: "shot-2", name: "dashboard.png", size: 61440, type: "image/png" },
    ],
    contract: { id: "doc-1", name: "nda-2026.pdf", size: 184320, type: "application/pdf" },
  },
  { shots: [], contract: null },
])
</script>

<template>
  <q-spreadsheet v-model:rows="rows" :columns="columns" height="230px" bordered />
</template>
```
::

> Stored objects are plain data: they survive `toJSON()`, sheets, undo/redo and change
tracking. `url` is optional — an image with a `url` shows a thumbnail, anything else shows a
typed icon (image / video / audio / archive / spreadsheet / code / text). Object URLs created
by the component are revoked on removal, replacement and unmount; URLs you provide are never
touched.
>
> The **formula bar stays empty** on an attachment cell (the value is a list of objects, not
text) and the type is read-only there; **Find** searches the file **names**.

## Cell size

`size-cell` scales the whole grid from one value: row height, **default** column width, the cell
font size — **and the headers**, which keep the same proportions (a 66 px row with a 28 px
header would look broken). Presets or a raw height in px:

| `size-cell` | Row | Header | Gutter | Col width | Cell font | Header font |
| --- | --- | --- | --- | --- | --- | --- |
| `sm` | 28 px | 25 px | 28 px | 140 px | 11 px | 9.5 px |
| `md` *(default)* | 32 px | 28 px | 34 px | 160 px | 13 px | 11.5 px |
| `lg` | 40 px | 35 px | 41 px | 200 px | 16 px | 14 px |
| `48` | 48 px | 42 px | 47 px | 240 px | 19 px | 16 px |
| `66` | 66 px | 56 px | 47 px | 330 px | 20 px | 16 px |

- *Header* = the sticky column-header row (also the row-number cells' height); *gutter* = the
row-number column width.

Rules worth knowing:

- the column width follows the height at a **5:1** ratio (32 → 160, so `66` → 330);
- the cell font follows the height (~40 %), clamped to **11–20 px** — a 66 px cell doesn't turn
the text into a poster;
- the header follows the cell (~87 % of its height), and its label font, column letters
(`A`, `B`…) and the row-number gutter scale with it — both are capped (56 px / 16 px / 56 px)
so a huge cell doesn't waste half the viewport on headers;
- explicit `row-height` / `default-col-width` / per-column `width` still win: `size-cell` only
sets the **defaults**;
- a number is clamped to `[20, 120]`;
- the container `height` is unchanged — a bigger cell simply shows fewer rows.

::prose-show-case
:dnax-demo-spreadsheet{demo="size"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "task", label: "Task" },
  { name: "hours", label: "Hours", type: "number" },
]
const rows = ref([
  { task: "Design tokens", hours: 12 },
  { task: "Grid engine", hours: 34 },
])
</script>

<template>
  <q-spreadsheet v-model:rows="rows" :columns="columns" size-cell="lg" height="170px" />
  <q-spreadsheet v-model:rows="rows" :columns="columns" :size-cell="66" height="170px" />
</template>
```
::

## Inline editing

Click a cell (e.g. **First name**) and start typing to replace its content, or
press `Enter` / `F2` / double-click to edit it. `Enter` commits and moves down,
`Esc` cancels, clicking elsewhere commits. Every change is written back into
`v-model:rows` and emitted through `cell-change` (old → new).

::prose-show-case
:dnax-demo-spreadsheet{demo="inline"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "firstName", label: "First name", editable: true },
  { name: "lastName", label: "Last name", editable: true },
  { name: "age", label: "Age", type: "integer", editable: true },
]

const rows = ref([
  { firstName: "Ada", lastName: "Lovelace", age: 36 },
  { firstName: "Grace", lastName: "Hopper", age: 85 },
])
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    height="200px"
    bordered
    @cell-change="log = …"
  />

  <!-- une clé `_key` est injectée sur chaque ligne : -->
  <p>key: {{ rows[0]?._key }}</p>
</template>
```
::

## People & colored badges

Click a cell to select it and drag to select a range (green outline on the
anchor). Double-click, `Enter` or type to edit — the Department column
(`type: "select"`, `chip`) shows a badge per option and opens a filterable
picker while editing; the Active column (`type: "boolean"`) toggles on click.
The toolbar adds rows / columns and removes the selected ones.

::prose-show-case
:dnax-demo-spreadsheet{demo="people"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "firstName", label: "First name", width: 110 },
  { name: "lastName", label: "Last name", width: 120 },
  {
    name: "department",
    label: "Department",
    type: "select",
    chip: true,
    width: 150,
    options: [
      { value: "management", label: "Management", color: "#fee2e2" },
      { value: "sales", label: "Sales", color: "#dbeafe" },
      { value: "operations", label: "Operations", color: "#dcfce7" },
      { value: "it", label: "IT", color: "#ede9fe" },
      { value: "finance", label: "Finance", color: "#fef9c3" },
    ],
  },
  { name: "active", label: "Active", type: "boolean", width: 90 },
]

const rows = ref([
  { firstName: "John", lastName: "Doe", department: "management", active: true },
  // …
])
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    height="320px"
    bordered
  />
</template>
```
::

## Single & multiple choice

Both types render the `options` you declared in the **Cell types** table (`{ value, label,
color? }` — or **any object shape**, see **Options from an API** below). The value written to
`rows` is the option **`value`** by default (`option-value` changes which key is stored), never
its label. The difference is **how many values a cell holds** and **how you pick them**:

- **`select` — one value.** The editor is a type-to-filter list: `↑` / `↓` move the highlight,
  `Enter` picks the highlighted option **and closes** the editor.
- **`multiselect` — several values** (an array). The editor is a checkbox list: every tick is
  written to `v-model:rows` **straight away**, so the editor stays open while you pick (one
  `cell-change` per tick). `Enter` closes it when the filter is empty and ticks the highlighted
  match while you are narrowing the list; `Esc` / clicking away also closes it.

With `chip: true` each value renders as a **colored badge** (they wrap inside the cell for a
`multiselect`); without it the labels are joined with `, `.

::prose-show-case
:dnax-demo-spreadsheet{demo="choice"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "task", label: "Task" },
  {
    name: "priority",
    label: "Priority",
    type: "select",
    chip: true,
    options: [
      { value: "low", label: "Low", color: "#dcfce7" },
      { value: "high", label: "High", color: "#fee2e2" },
    ],
  },
  {
    name: "tags",
    label: "Tags",
    type: "multiselect",
    chip: true,
    options: [
      { value: "design", label: "Design", color: "#ede9fe" },
      { value: "backend", label: "Backend", color: "#dcfce7" },
    ],
  },
]

const rows = ref([
  { task: "Landing hero", priority: "high", tags: ["design", "backend"] },
])
</script>

<template>
  <q-spreadsheet v-model:rows="rows" :columns="columns" height="230px" bordered />
  <!-- stored: priority "high" · tags ["design","backend"] -->
  <p>{{ JSON.stringify(rows[0]?.priority) }} · {{ JSON.stringify(rows[0]?.tags) }}</p>
</template>
```
::

Opening a `multiselect` cell shows a filter box and the full list, the current values already
ticked. Each tick is written straight into `v-model:rows` (one `cell-change` per toggle, so
you can pick several in a row); `Enter` closes the editor when the filter is empty and ticks
the highlighted match when you are narrowing the list, while `Esc` / clicking away closes it.
Filtering, sorting, copy / CSV export and find all read the **labels**, while the underlying
array keeps the option `value`s.

### Options from an API — `option-label` / `option-value`

`options` does not have to be shaped `{ value, label }`: pass your **raw objects** and point
`option-label` / `option-value` at the right keys — a **name** or a **function**, exactly like
`<q-select>`.

```js
const users = await api.users()   // [{ _id: "u_8f3a", name: "Ada Lovelace", value: "ADA" }]

const columns = [
  {
    name: "owner",
    label: "Owner",
    type: "select",
    chip: true,
    options: users,
    optionLabel: "name",   // displayed everywhere
    optionValue: "_id",    // stored in `rows`
  },
]
// rows: [{ owner: "u_8f3a" }]
```

```js
// …or with accessor functions:
{ options: users, optionLabel: (u) => u.name, optionValue: (u) => u._id }
```

What the two accessors drive:

| Read path | Uses |
| --- | --- |
| cell text, badge, tooltip | `label` |
| editor (list, search, checkbox) | `label` |
| **sort**, **filter**, **copy / CSV export** | `label` |
| `rows` / `toJSON()` — the document | **`value`** |

Storing an `_id` therefore never leaks into the UI or the CSV: the document keeps the stable id
while everything the user reads shows the label. Three rules:

- **`optionValue` must be primitive and unique** (string / number / boolean) — values are matched
  with `===` and the document is serialized by `toJSON()`. Never an object.
- **A missing label falls back to `String(value)`.**
- **`color` passes through untouched** — decorate on your side when the API has no color:
  `options: users.map((u) => ({ ...u, color: palette[u.value] }))`.

Typing or pasting text matches **either** the label or the value, so pasting `Ada Lovelace` into
a cell stores the `_id`. `optionLabel` / `optionValue` also work on the columns of a `sheets`
entry.

::prose-show-case
:dnax-demo-spreadsheet{demo="rawOptions"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const users = [
  { _id: "u_8f3a", name: "Ada Lovelace", value: "ADA" },
  { _id: "u_1b2c", name: "Alan Turing", value: "ALAN" },
  { _id: "u_7d11", name: "Grace Hopper", value: "GRACE" },
]

const columns = [
  { name: "task", label: "Task" },
  { name: "owner", label: "Owner", type: "select", chip: true, options: users, optionLabel: "name", optionValue: "_id" },
  { name: "reviewers", label: "Reviewers", type: "multiselect", options: users, optionLabel: "name", optionValue: "_id" },
]

const rows = ref([{ task: "Landing hero", owner: "u_8f3a", reviewers: ["u_1b2c"] }])
</script>

<template>
  <q-spreadsheet v-model:rows="rows" :columns="columns" height="230px" bordered />
  <!-- stored: owner "u_8f3a" · reviewers ["u_1b2c"] — the grid shows the names -->
</template>
```
::

## Formulas (A1)

Any editable text / number cell accepts an Excel-style formula: type
`=B1*C1`, `=SUM(D1:D4)`, `=D1/$D$5` (absolute), `=IF(C1>10,"big","small")`…
Formulas are stored as-is in the row data, **recalculate live** on every change
(memoized, cycle-safe) and errors render in red
(`#DIV/0!`, `#REF!`, `#CYCLE!`…) — **click an error cell** to see why (next section). While
editing, the cell opens a **monospace
editor** that grows with the source (`Shift`+`Enter` for a new line); the
**fx bar** above the grid shows the active cell's raw value and lets you commit
one (here: `Total`, `Share` with `$D$5` absolute reference). `Ctrl`+`C` copies
the *displayed* value.

::prose-show-case
:dnax-demo-spreadsheet{demo="formulas"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "item", label: "Item", width: 140 },
  { name: "qty", label: "Qty", type: "integer", width: 80 },
  { name: "price", label: "Price", type: "number", format: (v) => (v == null ? "" : "$" + Number(v).toFixed(2)) },
  { name: "total", label: "Total", type: "number", format: (v) => (v == null ? "" : "$" + Number(v).toFixed(2)) },
  { name: "share", label: "Share", type: "number", format: (v) => (v == null ? "" : Math.round(Number(v) * 100) + "%") },
]

const rows = ref([
  { item: "Apples", qty: 6, price: 1.5, total: "=B1*C1", share: "=D1/$D$5" },
  // …
])
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    height="260px"
    bordered
  />

  <!--
    Type a formula in the Total / Share columns (or the fx bar above the grid):
    =B1*C1, =SUM(D1:D4), =D1/$D$5, =IF(C1>10,"big","small")…
    Formulas recalculate live; hover a cell to see its source.
  -->
</template>
```
::

### Errors — click a cell to see why

An error cell only shows the Excel code (`#DIV/0!`, `#NAME?`, `#ERROR!`…), which tells you
nothing when you are debugging a formula. **Click the cell**: a panel opens with the code,
the cell reference, the *reason* and the raw formula. Hovering gives the same text as a
native tooltip, `Escape` / a click outside / a scroll closes the panel.

The reason comes from the engine (`Unknown column "total"`, `Division by zero`,
`Unexpected character "*" at position 3`…) and falls back to a per-code explanation:

| Code | Usually means |
| --- | --- |
| `#DIV/0!` | Division by zero — the denominator is 0 or empty |
| `#NAME?` | Unknown function or column name (typo) |
| `#REF!` | Reference outside the grid, or to a missing cell |
| `#VALUE!` | Wrong type — text where a number is expected, range where one value is required |
| `#N/A` | A lookup found no match |
| `#CYCLE!` | Circular reference — the cell depends on itself |
| `#ERROR!` | Syntax error — the message includes the position |

::prose-show-case
:dnax-demo-spreadsheet{demo="errors"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "case", label: "Case", width: 150 },
  { name: "a", label: "A", type: "number", width: 70 },
  { name: "b", label: "B", type: "number", width: 70 },
  { name: "formula", label: "Formula", width: 190 },
]

const rows = ref([
  { case: "Division by zero", a: 6, b: 0, formula: "=B1/C1" },
  { case: "Unknown column", a: 2, b: 3, formula: "=B2*missing" },
  { case: "Syntax error", a: 4, b: 5, formula: "=B4**C4" },
  { case: "Circular reference", a: 3, b: 3, formula: "=D6" },
])
</script>

<template>
  <q-spreadsheet v-model:rows="rows" :columns="columns" height="260px" bordered />
</template>
```
::

#### The `error` event

Every formula error is also an **event**, so you can log it, send it to your backend or show a
banner — no polling needed. One event per error: on mount for the errors already present, then
only for new or changed ones.

```vue
<q-spreadsheet v-model:rows="rows" :columns="columns" @error="onError" />
```

```ts
const onError = (e) => {
  // e = { code, message, detail, formula, row, absoluteRow, column, columnIndex,
  //       columnLetter, ref, rowData }
  console.warn(`${e.ref} · ${e.code} — ${e.message}`, e.formula, e.rowData)
}
```

| Field | Meaning |
| --- | --- |
| `code` | the code displayed in the cell (`#DIV/0!`, `#NAME?`…) |
| `message` | readable reason — the engine detail, else the per-code explanation |
| `detail` | raw engine message (`Unknown column "total"`), `undefined` when there is none |
| `formula` | stored source (`=B1/C1`) |
| `row` / `absoluteRow` | page-local index / global index (pagination offset included) |
| `column` / `columnIndex` / `columnLetter` | column name, index and letter |
| `ref` | A1 reference (`D3`) |
| `rowData` | the whole row of data |

`getFormulaErrors()` (on the template ref) returns the same payloads for **all** current
errors — handy for a “validate before submit” step:

```ts
const grid = useTemplateRef("grid")
const errors = grid.value?.getFormulaErrors() ?? []
if (errors.length) banner(`${errors.length} formula error(s)`)
```

> The same error never fires twice: identity = cell + code + message + formula, so re-renders
> and edits to other cells do not spam your handler. Fix the cell and break it again → it fires
> again.

### Calculated columns (`auto-formula`)

A formula cell is a **template for its column**: on a row where that cell is still empty, the
grid applies the nearest formula of the column (A1 references shifted to that row) **as soon as
the columns it references are filled** — type a price in the *Cherries* row and *Total*
computes itself; add a row, fill `qty` + `price`, same thing. Nothing to declare, it is on by
default.

The write is **silent**: no undo entry, no “modified” mark — but the result lands in `rows`
(`update:rows`), so bind `v-model:rows` to keep your data in sync.

Rules worth knowing:

- a **filled** cell is never overwritten (typed value or another formula stays);
- **all** the same-row columns referenced by the formula must be filled — with `price` empty,
  `Total` stays empty (no half-computed `#VALUE!`);
- the formula comes from the nearest row **above** (or **below** when there is none), with its
  references shifted (`=B2*C2` → `=B7*C7`);
- `$`-absolute rows (`$B$5`), cross-row ranges (`=SUM(D1:D4)`, a total row) and formulas that
  reference their own column are **ignored** (nothing to trigger them);
- column-name formulas work too: `=qty*price` is copied as-is;
- `:auto-formula="false"` disables everything; `applyAutoFormula()` (template ref) re-runs it
  on demand, `applyAutoFormula(row)` for a single row.

::prose-show-case
:dnax-demo-spreadsheet{demo="autocalc"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "item", label: "Item", width: 150 },
  { name: "qty", label: "Qty", type: "integer", width: 80 },
  { name: "unit_price", label: "Unit price", type: "number", width: 110 },
  { name: "total", label: "Total (auto)", type: "number", width: 140 },
]

const rows = ref([
  { item: "Apples", qty: 6, unit_price: 1.5, total: "=qty*unit_price" },
  { item: "Bananas", qty: 12, unit_price: 0.4, total: "=qty*unit_price" },
  { item: "Cherries", qty: 30, unit_price: null, total: "" }, // total restera vide…
  { item: "", qty: null, unit_price: null, total: "" }, // …jusqu'à la saisie du prix
])
</script>

<template>
  <!-- Tapez un prix : `total` reçoit `=qty*unit_price` et s'affiche tout seul -->
  <q-spreadsheet v-model:rows="rows" :columns="columns" height="220px" bordered />
</template>
```
::

### Syntax

A cell value that starts with `=` is a formula. Row numbers in references match
the numbers shown in the row header (row 1 = first row). The raw source stays
in the row data — only the *result* is displayed (hover the cell to see the
source).

| Syntax | Meaning | Example |
| --- | --- | --- |
| `A1` | Cell reference (column letter + row) | `=B1*C1` |
| `$A$1`, `$A1`, `A$1` | Absolute reference — does not shift when copied / filled | `=D1/$D$5` |
| `A1:C3` | Range (rectangular block) — for aggregations | `=SUM(D1:D4)` |
| `name` | Column reference on the current row — names may contain `_` and digits | `=price * quantity`, `=prix_mois*12`, `=tax_2024` |
| `"text"` / `'text'` | String literal | `=IF(B1>10,"big","small")` |
| `TRUE` / `FALSE` | Boolean literal (also `TRUE()` / `FALSE()`) | `=IF(A1>0,TRUE,FALSE)` |
| `10%` | Postfix percent | `=A1*10%` |

### Operators

Arithmetic `+ - * / ^` · postfix `%` · text concatenation `&` · comparisons
`= <> < > <= >=` · parentheses · unary `+/-`. Empty cells and blank text act as
`0` in arithmetic and as `""` in text / comparisons.

### Functions

**Aggregation**

| Function | Result | Example |
| --- | --- | --- |
| `SUM(…)` | Sum of the numeric arguments (ranges flatten) | `=SUM(D1:D4)` |
| `SUMIF(range, crit, [sum])` | Sums `sum` where `range` matches `crit` | `=SUMIF(B1:B9,"x",C1:C9)` |
| `SUMIFS(sum, r1, c1, …)` | Sums where **all** (range, criteria) pairs match | `=SUMIFS(C1:C9,B1:B9,"x",C1:C9,">10")` |
| `AVERAGE(…)` / `AVG(…)` | Arithmetic mean of numeric values | `=AVERAGE(A1:A3)` |
| `AVERAGEIF(range, crit, [avg])` / `AVERAGEIFS(…)` | Mean of the matching numeric cells | `=AVERAGEIF(B1:B9,"x",C1:C9)` |
| `MIN(…)` / `MAX(…)` | Smallest / largest numeric value | `=MAX(C1:C5)` |
| `MEDIAN(…)` | Median of the numeric values | `=MEDIAN(C1:C9)` |
| `COUNT(…)` | Count of numeric cells | `=COUNT(B1:B10)` |
| `COUNTA(…)` | Count of non-empty cells | `=COUNTA(A1:A10)` |
| `COUNTIF(range, crit)` / `COUNTIFS(r1, c1, …)` | Count of cells matching the criteria | `=COUNTIF(B1:B9,"x")` |
| `SUMPRODUCT(r1, r2…)` | Sum of the term-by-term products of the ranges | `=SUMPRODUCT(C1:C9,D1:D9)` |
| `LARGE(range,k)` / `SMALL(range,k)` | k-th largest / smallest value | `=LARGE(C1:C9,2)` |
| `RANK(v, range, [order])` | Rank of `v` (0 = descending, default) | `=RANK(C1,C1:C9)` |
| `STDEV(…)` / `STDEVP(…)` / `VAR(…)` / `VARP(…)` | Sample / population standard deviation and variance | `=STDEV(C1:C9)` |

Criteria accept a number or text (case-insensitive), the operators `= <> > < >= <=`,
the wildcards `*` / `?`, and `""` / `"<>"` for **empty** / **non-empty** cells.
Ranges of a `*IFS` call are aligned **by index** (same order, same length).

**Logic (lazy)**

| Function | Result | Example |
| --- | --- | --- |
| `IF(cond, a, b)` | `a` if true, `b` (or FALSE) otherwise — only the taken branch is evaluated | `=IF(B1>10,"big","small")` |
| `IFERROR(v, fallback)` | `v`, or `fallback` when `v` is an error | `=IFERROR(A1/B1,0)` |
| `AND(…)` / `OR(…)` | Logical AND / OR (short-circuit) | `=IF(AND(B1>0,C1>0),"ok","ko")` |
| `NOT(v)` | Logical negation | `=NOT(A1>5)` |
| `IFS(c1,v1,c2,v2…)` | First true condition wins (lazy) | `=IFS(A1>10,"big",A1>5,"mid",TRUE,"small")` |
| `SWITCH(e,v1,r1,…,d)` | First matching value → result (lazy) | `=SWITCH(B1,"a",1,"b",2,0)` |
| `IFNA(v, fallback)` | Fallback on `#N/A` only | `=IFNA(VLOOKUP(A1,D1:F9,2),"?")` |
| `TRUE()` / `FALSE()` | Boolean constants (same as the literals) | `=TRUE()` |

**Lookup**

| Function | Result | Example |
| --- | --- | --- |
| `VLOOKUP(key, range, col)` | **Exact** match in the first column of `range`, returns the `col`-th cell | `=VLOOKUP(A1,D1:F9,2)` |
| `XLOOKUP(key, table, ret, [fallback])` | Exact match in `table`, returns the cell from `ret` on the same row | `=XLOOKUP(A1,D1:D9,F1:F9,"?")` |
| `INDEX(range, row, [col])` | Cell at `row` / `col` (1-based) inside a range | `=INDEX(C1:C9,3)` |
| `MATCH(key, range, [type])` | Position of `key`: `0` exact, `1` largest ≤ (default), `-1` smallest ≥ | `=MATCH(A1,C1:C9,0)` |

**Math**

| Function | Result | Example |
| --- | --- | --- |
| `ABS(n)` | Absolute value | `=ABS(A1)` |
| `ROUND(n, d)` | Round to `d` decimals | `=ROUND(A1,2)` |
| `ROUNDUP(n, d)` / `ROUNDDOWN(n, d)` | Round away / toward zero | `=ROUNDUP(A1,0)` |
| `FLOOR(n)` / `CEILING(n)` / `CEIL(n)` | Round down / up to integer | `=CEILING(A1)` |
| `INT(n)` | Integer part (truncate) | `=INT(A1)` |
| `MOD(a, b)` | Remainder of `a / b` | `=MOD(A1,2)` |
| `SQRT(n)` | Square root | `=SQRT(A1)` |
| `POWER(n, e)` / `POW(n, e)` | `n` to the power `e` | `=POWER(A1,2)` |
| `PI()` | π | `=PI()` |
| `RAND()` | Random number in [0, 1) | `=RAND()` |

**Text**

| Function | Result | Example |
| --- | --- | --- |
| `CONCAT(…)` / `CONCATENATE(…)` | Joins the arguments as text | `=CONCAT("ID-",B1)` |
| `TEXTJOIN(delim, ignore, …)` | Joins with a delimiter, skipping empty values when `ignore` is truthy | `=TEXTJOIN(", ",1,A1:A9)` |
| `UPPER(t)` / `LOWER(t)` / `TRIM(t)` | Uppercase / lowercase / trim spaces | `=UPPER(A1)` |
| `PROPER(t)` | Capitalises the first letter of every word | `=PROPER(A1)` |
| `LEN(t)` | Length in characters | `=LEN(A1)` |
| `LEFT(t,n)` / `RIGHT(t,n)` | First / last `n` characters | `=LEFT(A1,3)` |
| `MID(t,start,n)` | Substring from `start` (1-based) | `=MID(A1,2,4)` |
| `FIND(what, t, [start])` | Position (1-based) of `what` in `t` (case-sensitive) | `=FIND("-",A1)` |
| `SEARCH(what, t, [start])` | Same, **case-insensitive** | `=SEARCH("-",A1)` |
| `EXACT(a, b)` | Strict equality (case-sensitive) | `=EXACT(A1,"ok")` |
| `SUBSTITUTE(t,old,new,[n])` | Replaces all — or the `n`-th — occurrence | `=SUBSTITUTE(A1,"-"," ")` |
| `REPLACE(t,start,n,new)` | Replaces `n` chars at `start` | `=REPLACE(A1,1,3,"X")` |

**Dates & time (ISO)**

| Function | Result | Example |
| --- | --- | --- |
| `TODAY()` / `NOW()` | Current date / date+time (ISO) | `=TODAY()` |
| `DATE(y,m,d)` | Date from year / month / day | `=DATE(2026,9,7)` |
| `YEAR(d)` / `MONTH(d)` / `DAY(d)` | Part of a date | `=MONTH(A1)` |
| `EDATE(d, months)` | Date shifted by months | `=EDATE(A1,3)` |
| `WEEKDAY(d, [type])` | 1=Sun…7=Sat (type 1) · 1=Mon…7=Sun (2) · 0=Mon…6=Sun (3) | `=WEEKDAY(A1,2)` |
| `EOMONTH(d, months)` | Last day of the month shifted by `months` | `=EOMONTH(A1,1)` |
| `DATEDIF(a, b, unit)` | Days / months / years between dates (D, M, Y, MD, YD) | `=DATEDIF(A1,B1,"D")` |
| `TEXT(v, format)` | Format a number (`0.00`, `0%`) or ISO date (`YYYY-MM-DD HH:mm`…) | `=TEXT(A1,"DD/MM/YYYY")` |
| `DAYS(end, start)` | Number of days between two dates | `=DAYS(B1,A1)` |
| `WEEKNUM(d, [type])` | Week number (1 = Sunday start, 2 = Monday start) | `=WEEKNUM(A1,2)` |
| `ISOWEEKNUM(d)` | ISO 8601 week number | `=ISOWEEKNUM(A1)` |
| `WORKDAY(start, n, [holidays])` | Date `n` working days later (Mon–Fri) | `=WORKDAY(A1,5)` |
| `NETWORKDAYS(start, end, [holidays])` | Working days between two dates (inclusive) | `=NETWORKDAYS(A1,B1)` |

**Conversion & info**

| Function | Result | Example |
| --- | --- | --- |
| `VALUE(t)` / `N(v)` | Coerce to a number | `=VALUE(A1)` |
| `ISBLANK(v)` / `ISNUMBER(v)` / `ISTEXT(v)` | Type checks | `=IF(ISBLANK(A1),"—",A1)` |
| `ISERROR(v)` / `ISERR(v)` / `ISNA(v)` | Any error / any error except `#N/A` / `#N/A` only | `=ISERROR(A1/B1)` |
| `NA()` | The `#N/A` error | `=IF(A1=0,NA(),A1)` |

### Errors

| Error | Cause |
| --- | --- |
| `#DIV/0!` | Division by zero |
| `#NAME?` | Unknown function or column name |
| `#VALUE!` | Wrong type (text where a number is expected, array in a scalar context) |
| `#REF!` | Reference outside the grid |
| `#NUM!` | Number out of range (e.g. `LARGE` rank, invalid variance) |
| `#CYCLE!` | Circular reference (a formula that refers to itself) |
| `#ERROR!` | Syntax error / unparsable formula |

Errors are displayed in **red**; wrap a risky formula in `IFERROR` to provide a
fallback. As you type inside the cell or the **fx bar**, the bar shows a **live preview**
of the result (the error code in red when the formula fails) and a **suggestion list**
appears (`↑`/`↓` navigate, `Tab` accepts, `Esc` dismisses). Suggestions follow the
**caret**, are suppressed inside string literals and cell references, and include the
sheet's **columns** (`=pri` → `price`) besides functions; matching is prefix, substring
or subsequence (`=sm` → `SUM`). Once a function call is open, its **signature** is shown
with the current argument highlighted. Still not implemented: array formulas and
cross-sheet references.

## Context menu, formatting & autofill

**Right-click** a cell, a row number or a column letter to open the context
menu: cut / copy / paste, insert rows above / below and columns left / right,
delete the selected rows or columns, sort, toggle **bold** / **italic**, pick a
**fill** or **text color** from the swatches, or clear the formatting. Cell
formatting is stored on the sheet (not in the row data) and joins the undo
history.

The context menu, the column filter popup and the formula suggestions are
**teleported into `<body>`**, so they also work when the grid sits in a
`<q-dialog>` or a sheet: they use the `--q-z-menu` layer (`3200`), above the modal
overlays (`3000`). If your app has an overlay higher than that, raise the variable
once (`:root { --q-z-menu: 3600 }`).

Select one or two cells and drag the **small square** at the bottom-right
corner of the selection to **fill** in any direction (up / down / left / right):
two numeric, date or **time** seeds create a series (1, 2, 3… / day steps / hour
steps) toward the bottom / right, other values are copied and **formula references
shift** with the destination. Hold **Ctrl** while dragging to force a plain copy (no series);
`fillFormatsDown()` duplicates the first row's formatting across the selection.
Drag the bottom edge of a **row number** to resize the row.

The **status bar** at the bottom shows the active cell, the selection size and
the live **Σ / mean / count** of the selected numeric values, plus **zoom**
controls (− , `%` , +, reset on click of the percentage).

::prose-show-case
:dnax-demo-spreadsheet{demo="power"}

#code

```vue
<q-spreadsheet
  v-model:rows="rows"
  :columns="columns"
  height="240px"
  bordered
/>

<!--
  • Right-click a cell / row number / column letter for the context menu:
    cut/copy/paste, insert & delete rows/columns, sort, bold/italic, fill and
    text colors, clear formatting.
  • Drag the small square at the bottom-right of the selection to fill
    down/right: numbers, dates and times with two seed cells create a series
    (1, 2, 3…), anything else is copied (formulas shift their A1 refs).
  • Drag a row number's bottom edge to resize the row height.
-->
```
::

## Filters & freeze panes

Click the **funnel icon** in a column header to filter rows by value (search
box, checkboxes, per-value counts — auto-applied, and the arrows keys skip
hidden rows). Values typed in `select` columns are shown as their badge label.
Filtering works together with selection, editing, formulas and undo. This demo
starts pre-filtered to **IT** — open the funnel on the Department column to
change it.

::prose-show-case
:dnax-demo-spreadsheet{demo="filter"}

#code

```vue
<q-spreadsheet
  v-model:rows="rows"
  :columns="columns"
  height="260px"
  bordered
/>
```
::

`frozen-rows` and `frozen-cols` pin the first rows / columns while scrolling
(freeze panes) — useful for wide datasets where headers or the first column
must stay visible.

::prose-show-case
:dnax-demo-spreadsheet{demo="freeze"}

#code

```vue
<q-spreadsheet
  v-model:rows="rows"
  :columns="columns"
  height="240px"
  :frozen-rows="1"
  :frozen-cols="1"
  bordered
/>

<!--
  Click the funnel icon in a column header to filter (auto-applied,
  keyboard-safe). With :frozen-rows / :frozen-cols the first rows / columns
  stay pinned while you scroll.
-->
```
::

## Workbook (sheets) & export

Pass `v-model:sheets` (array of `{ key?, name?, columns?, rows? }`) to turn the component into a
**multi-sheet workbook** — each sheet gets its own **tab**:

```js
const sheets = ref([
  // tab label = `name`
  { name: "Staff", rows: [{ name: "Ada Lovelace", score: 9 }] },
  { name: "Budget", rows: [{ item: "Servers", qty: 2 }] },
])
// `key` is optional (generated) — `columns` too (derived from the rows).
```

- **Naming** — the tab shows `name`; omit it and you get the **localized** default `Sheet 1`,
  `Sheet 2`… (or `Feuille 1`… with `lang="fr"`). **Double-click a tab** to rename it in place.
- **Several sheets** — click a tab to switch, `+` to add a sheet, `×` to remove one (at least one
  is kept). Tabs sit at the **top**; use `sheets-position="bottom"` for Excel-style tabs under
  the grid.
- Each sheet keeps its own rows, columns, formatting, column widths, row heights and filters;
  undo history resets when switching. The whole UI (context menu, find, filters, conditional
  formatting, status bar…) is localized with `lang="en"` (default) or `lang="fr"`.

> ℹ️ Tabs and naming require `sheets`; with plain `rows` / `columns` there is a **single**
> unnamed sheet (no tab bar).

::prose-show-case
:dnax-demo-spreadsheet{demo="sheets"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

// v-model:sheets — un objet par feuille
const sheets = ref([
  {
    key: "staff",
    name: "Staff",
    columns: [
      { name: "name", label: "Employee", width: 160 },
      {
        name: "dept",
        label: "Department",
        type: "select",
        chip: true,
        options: [
          { value: "sales", label: "Sales", color: "#dbeafe" },
          { value: "it", label: "IT", color: "#ede9fe" },
        ],
      },
      { name: "score", label: "Score", type: "integer" },
    ],
    rows: [
      { name: "Ada Lovelace", dept: "it", score: 9 },
      { name: "Grace Hopper", dept: "it", score: 10 },
    ],
  },
  {
    key: "budget",
    name: "Budget",
    columns: [
      { name: "item", label: "Item" },
      { name: "qty", label: "Qty", type: "integer" },
      { name: "total", label: "Total", type: "number", format: (v) => (v == null ? "" : "$" + Number(v).toFixed(2)) },
    ],
    rows: [
      { item: "Servers", qty: 2, total: "=B1*C1" },
    ],
  },
])

// Colonnes et lignes peuvent être omises : la 1re colonne est alors déduite
// des clés des rows, et l'ajout via l'onglet « + » crée une feuille vide.
</script>

<template>
  <q-spreadsheet
    v-model:sheets="sheets"
    height="240px"
    bordered
  />

  <!--
    • `name` labels the tab (default: localized `Sheet N` / `Feuille N`); `key` is optional.
    • Click a tab to switch sheets; double-click to rename in place; + adds one.
    • sheets-position="bottom" place les onglets sous la grille (style Excel).
    • Each sheet keeps its own rows, columns, formatting, widths, filters and
      row heights. Switching is live and undo history resets per sheet.
  -->
</template>
```
::

**Serialization**: `toJSON()` returns the whole workbook (rows + columns +
formats + widths + filters), `loadDocument()` restores it, `exportCsv()` /
`exportJson()` download the current sheet / the workbook, `getCsv()` returns
the CSV string (values as displayed, quoted when needed).

::prose-show-case
:dnax-demo-spreadsheet{demo="export"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const sheets = ref([ /* … comme ci-dessus … */ ])
const grid = ref()
const json = ref("")

const onLoad = () => grid.value?.loadDocument(json.value)

// toJSON() → chaîne JSON du classeur ; exportCsv()/exportJson() téléchargent ;
// getCsv() renvoie le CSV de la feuille active.
</script>

<template>
  <q-spreadsheet ref="grid" v-model:sheets="sheets" />
  <q-btn label="JSON" @click="json = grid.toJSON()" />
  <q-btn label="Download CSV" @click="grid.exportCsv()" />
  <q-btn label="Download JSON" @click="grid.exportJson()" />
  <q-btn label="Reload" @click="grid.loadDocument(json)" />
</template>

<!-- expose aussi : getCsv(), activeSheetName (computed via ref) -->
```
::

## Find & Replace, CSV import, clipboard

Press `Ctrl`+`F` (or the magnifier icon in the toolbar) to open **Find &
Replace**: next / previous match, replace one or all — matches are highlighted
in the grid. Methods: `importCsv(text, { headers })` replaces the active sheet
from a CSV (first row = column names when `headers: true`), `copyFormulas()`
copies the raw cell sources (formulas kept) and `pasteTransposed()` pastes the
clipboard transposed (rows ↔ columns).

::prose-show-case
:dnax-demo-spreadsheet{demo="findImport"}

#code

```vue
<q-spreadsheet
  ref="grid"
  v-model:rows="rows"
  :columns="columns"
  height="200px"
  bordered
/>

<q-btn label="Import sample CSV" @click="grid.importCsv(CSV_SAMPLE, { headers: true })" />

<!--
  • Ctrl+F or the toolbar magnifier: Find & Replace (next / previous, replace one / all).
  • grid.importFile() / grid.importCsv(text, { delimiter, headers }) replace the
    active sheet (CSV / TSV / JSON).
  • grid.copyFormulas() copies sources; grid.pasteValues() pastes VALUES
    ("=…" as literal text); grid.pasteTransposed() transposes rows ↔ columns.
-->
```
::

## Cell layout, conditional formatting & validation

**Layout** (right-click menu) : `Wrap text` wraps on several lines and grows
the row height; `Merge cells` merges the selection (top-left value is shown),
`Unmerge` splits it back; `Hide rows / columns` hides (keyboard navigation
skips them) — “Show all hidden” and the list of hidden columns live in the
menu. Drag a **row number** or a **column header** to reorder.

**Widths** — the row-number gutter is a fixed **34px** (sized for integers), and
column widths (`columns[].width`, `default-col-width`, or dragging the edge of a
column header) are respected **exactly**: the grid is only as wide as its columns,
so a narrow sheet no longer stretches to fill the frame — the leftover area on the
right stays empty, like a spreadsheet.

**Conditional formatting** (highlighter icon in the toolbar): rule on the
selection or a **whole column** (“Column” checkbox), with conditions
`greater than / ≥ / < / ≤ / equal / contains / blank / not blank / formula (A1) / always`.
Three renders: **fill** (background), **data bar** (bar proportional to the
column min/max), **color scale** (gradient between two colors). Rules
recalculate live, can be edited by clicking a chip and are part of `toJSON()`.

**Validation** — `columns.validation` takes an **object**, or an **ArkType expression**
written directly:

```js
{ name: "age",      type: "integer", validation: { min: 0, max: 120 } }
{ name: "priority", type: "number",  validation: "number < 4" }
{ name: "score",    type: "integer", validation: "number.integer & number >= 0 & number <= 100" }
{ name: "email",    type: "email",   validation: { required: true, schema: "string.email" } }
```

Object rules: `min`, `max`, `integer`, `pattern`, `required` (empty rejected), `list`
(allowed values), `message`, `schema`. A **string** is shorthand for `{ schema: "…" }`,
and both forms combine. The very same shape drives the `validators` prop for **cell
ranges**: `[{ r0, c0, r1, c1, validation }]`.

Rules run in order — `required` → `list` → `integer` → `min`/`max` → `pattern` →
`schema` — and `message` overrides whichever one fails. An **empty** cell passes every
rule except `required`. Invalid input is rejected, the cell turns red and the message
shows as a tooltip. A malformed expression reports `Invalid ArkType schema: …` instead of
breaking the editor. On a `multiselect` the rules apply **per value** and an empty array
counts as empty, so `required` rejects it. Try typing `150` in Score, or `9` in Priority,
below.

::prose-show-case
:dnax-demo-spreadsheet{demo="layout"}

#code

```vue
<q-spreadsheet
  ref="grid"
  v-model:rows="rows"
  :columns="columns"
  height="230px"
  bordered
/>

<!--
  • Right-click a cell → Wrap text, Merge cells, Unmerge, Hide rows/columns,
    drag a row number / column header to reorder.
  • Toolbar highlighter → Conditional formatting (fill / data bar / color scale,
    whole-column or formula rules).
  • columns.validation (object or ArkType expression, e.g. "number < 4") +
    validators prop (ranges) — invalid input is rejected and the cell turns red.
-->
```
::

### ArkType expressions

A `validation` written as a bare **string** is an ArkType expression — handy when the rule
is a comparison rather than a range:

| Expression | Accepts | Message on failure |
| --- | --- | --- |
| `"number < 4"` | numbers below 4 | `must be less than 4 (was 4)` |
| `"number.integer & number >= 0 & number <= 100"` | integers in `[0, 100]` | `must be at most 100 (was 150)` |
| `"number.integer >= 0 <= 100"` | same rule, chained form | `must be at most 100 (was 150)` |
| `"string.email"` | e-mail addresses | `must be an email address (was "nope")` |
| `"string >= 3"` | strings of at least 3 characters | `must be at least length 3 (was 2)` |

> ⚠️ After `&` ArkType expects a **type**, never a bare operator:
> `"number.integer & >= 0"` is a **syntax error**. Repeat the type →
> `"number.integer & number >= 0"`.

Three behaviours worth knowing:

- **An empty cell passes.** `null`, `undefined`, `""` and `[]` short-circuit **every** rule
except `required` — so `"number < 4"` does not force the cell to be filled. Require it
explicitly: `validation: { required: true, schema: "number < 4" }`.
- **A malformed expression never breaks the editor.** The cell shows
`Invalid ArkType schema: …` (ArkType's parse message) and the value is rejected like any other
failed rule.
- **ArkType is loaded on demand** (dynamic import): it only enters the bundle the first time a
column actually uses an expression. If it cannot be resolved, the message is
`ArkType unavailable`.

For plain bounds the object form stays shorter and needs no dependency:
`validation: { min: 0, max: 100, integer: true, message: "0–100" }`.

## Saving the formatting — `v-model:layout` · `layout-change` · `applyLayout()`

Column widths, row heights, cell formats, conditional rules, merges, filters and hidden
rows/columns are **not** part of `rows`: they are the *layout*. Apply it with the **`layout`
prop** (declarative, `v-model:layout`) or the imperative methods.

### The `layout` prop (declarative — the easy way)

Pass a layout object and the grid **applies it on init and on every change**. With
`v-model:layout`, the reverse is automatic too: each formatting change (resize, fill color,
rule, merge, filter, hide) updates the model.

```vue
<q-spreadsheet v-model:rows="rows" v-model:layout="layout" :columns="columns" />
```

```ts
import { onMounted, ref, watch } from "vue"

const KEY = "sheet-layout"
// `null` (or a partial) is fine: only the keys you provide are applied
const layout = ref(JSON.parse(localStorage.getItem(KEY) ?? "null"))

// every formatting change → one small JSON, no data inside
watch(layout, (next) => localStorage.setItem(KEY, JSON.stringify(next)), { deep: true })

// optional: re-read on mount (another tab, a fresh session…)
onMounted(() => {
  const raw = localStorage.getItem(KEY)
  if (raw) layout.value = JSON.parse(raw)
})
```

- `layout` is **partial**: `{ widths: { hours: 120 } }` only touches that width.
- Its `widths` win over `columns[].width` (they survive a `columns` change).
- Applying the prop **does not** re-emit `update:layout` — no `v-model` loop.
- `:layout="saved"` alone (no `v-model`) works too: read-only application.

### Imperative — `getLayout()` / `applyLayout()` / `layout-change`

| Element | Use |
| --- | --- |
| `@layout-change` | fires whenever the layout changes (resize, fill color, rule, merge, filter, hide) — grouped ~120 ms, so one drag = one event |
| `getLayout()` | the same snapshot on demand: `{ widths, rowHeights, formats, rules, merges, filters, hiddenRows, hiddenCols }` |
| `applyLayout(partial)` | re-applies it (only the keys you pass, the rest is untouched); does **not** re-emit |

```ts
import { onMounted, useTemplateRef } from "vue"

const grid = useTemplateRef("grid")
const KEY = "sheet-layout"

const save = (layout) => localStorage.setItem(KEY, JSON.stringify(layout))

// back from a reload: the appearance is restored (client only, no prop needed)
onMounted(() => {
  const raw = localStorage.getItem(KEY)
  if (raw) grid.value?.applyLayout(JSON.parse(raw))
})
```
::prose-show-case
:dnax-demo-spreadsheet{demo="persist"}

#code

```vue
<script setup lang="ts">
import { onMounted, ref } from "vue"

const columns = [
  { name: "task", label: "Task", width: 190 },
  { name: "owner", label: "Owner", width: 150, background: "#eef2ff" },
  { name: "hours", label: "Hours", type: "number", width: 90 },
]
const rows = ref([
  { task: "Design tokens", owner: "Ada", hours: 12 },
  { task: "Grid engine", owner: "Alan", hours: 34 },
])

const KEY = "sheet-layout"
// restaure la mise en forme au chargement de la page
const layout = ref(JSON.parse(localStorage.getItem(KEY) ?? "null"))

onMounted(() => {
  const raw = localStorage.getItem(KEY)
  if (raw) layout.value = JSON.parse(raw)
})
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    v-model:layout="layout"
    :columns="columns"
    height="200px"
    bordered
    @layout-change="(next) => localStorage.setItem(KEY, JSON.stringify(next))"
  />
</template>
```
::

Things worth knowing:

- **Everything** (data + layout + every sheet) is also in `toJSON()` / `loadDocument()` — use
  that for a server-side document, and `layout-change` / `applyLayout` for a lightweight
  *view state* (per user, per device).
- The payload is the **active sheet**'s layout. In a workbook, store it under
  `activeSheetName` (or persist `toJSON()`).
- Widths, filters and hidden columns refer to **column names**; row heights and hidden rows to
  **row indexes** — if the data comes back in another order, drop the row-based parts or
  re-apply on the new rows.
- Column colors live in the schema, not the layout: `columns[].background` (cells) and
  `columns[].headerStyle` (header).
- `layout-change` / `update:layout` are client-only (nothing changes during SSR) and never
  fire for the incoming `layout` prop or `applyLayout()`.

## Locking cells

A cell can be made **read-only — with or without a value**. A locked cell refuses every
mutation: editing, typing, `Delete`, the boolean toggle, checkbox / multiselect ticks, paste
(all variants), drag-fill, `Ctrl+D` / `Ctrl+R`, find & replace and the formula bar. **Selecting,
copying and the CSV export still work** — the cell stays readable, it just can't be changed.

Four mechanisms, from the broadest to the finest:

| Mechanism | Scope |
| --- | --- |
| `readonly` / `disable` props | the whole grid |
| `columns[].editable: false` | one column |
| `columns[].cellReadonly(val, row)` | **per cell**, by predicate |
| `lockedRanges: [{ row, column }]` | one cell, a whole row / column, or a block — written with **column names** |

The predicate receives the current value, the row object **and its index**, so it can lock empty
cells too:

```js
const columns = [
  {
    name: "total",
    label: "Total",
    type: "number",
    // locked once it holds a value — an empty cell stays editable
    cellReadonly: (val) => val !== null && val !== "",
  },
  {
    name: "status",
    label: "Status",
    // locked from a row field (your own business rule)
    cellReadonly: (_val, row) => row?.locked === true,
  },
  {
    name: "task",
    label: "Task",
    // locked on the first line only (row index, 0-based)
    cellReadonly: (_val, _row, i) => i === 0,
  },
]

// and/or by coordinates — this is what locks cells **that are still empty**
// (a frozen header, a totals row…):
const lockedRanges = [{ row: 0 }]
```

`lockedRanges` has **no indices to count**: you write column **names** — the same keys as in
`rows`.

| You write… | What it locks |
| --- | --- |
| `{ row: 2, column: "total" }` | one cell |
| `{ row: 0 }` | the whole row 0 (all columns) |
| `{ column: "total" }` | the whole `total` column (all rows) |
| `{ from: { row: 0, column: "task" }, to: { row: 2, column: "status" } }` | the block from `task` to `status`, rows 0 → 2 (bounds **included**, any order) |

The list is a union: give several entries to lock several places. An **unknown column name is
ignored** — a typo silently locks nothing rather than wrongly locking the whole grid.

A locally locked cell shows a light diagonal hatch and a default cursor. With `readonly` /
`disable` the whole grid is locked and **no** hatch is drawn (only the cursor changes) — a fully
hatched grid would be unreadable.

> ⚠️ Locking is a **UI** guard, not a data one: the component still emits `update:rows` for
> structural changes (rows / columns added, removed, sorted) and `toJSON()` serializes whatever
> the document holds. Validate server-side if the data must be authoritative.

::prose-show-case
:dnax-demo-spreadsheet{demo="locked"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "task", label: "Task", width: 220 },
  {
    name: "total",
    label: "Total",
    type: "number",
    // locked as soon as it holds a value (empty cells stay editable)
    cellReadonly: (val) => val !== null && val !== "",
  },
  { name: "status", label: "Status", type: "select", options: [ /* … */ ] },
]

const rows = ref([
  { task: "Row 0 is locked by lockedRanges — even the empty cells", total: "", status: "" },
  { task: "Editable row", total: "", status: "todo" },
  { task: "Locked by cellReadonly (has a value)", total: 128, status: "done" },
])

// written with column names — no indices to count
const lockedRanges = [{ row: 0 }]
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    :locked-ranges="lockedRanges"
    height="230px"
    bordered
  />
</template>
```
::

## Prefilling cells

`prefill` **fills** zones with a default value — the mirror image of `lockedRanges`:
**exactly the same vocabulary** (column **names**, never indices) plus the content to write —
a `value` (constant or function) and/or an `fx` (a **formula**, **priority over `value`**).

| You write… | What it fills |
| --- | --- |
| `{ column: "status", value: "todo" }` | the whole `status` column (all rows) |
| `{ row: 0, value: "—" }` | the whole row 0 (all columns) |
| `{ row: 2, column: "total", value: 0 }` | one cell |
| `{ row: 2, column: "total", fx: "SUM(B1:B2)" }` | one cell, as a **formula** (the `=` is added) |
| `{ row: 2, column: "total", value: "=SUM(B1:B2)" }` | one cell, as a **formula directly in `value`** (the `=` is required) |
| `{ from: { row: 0, column: "task" }, to: { row: 2, column: "status" }, value: false }` | the block from `task` to `status`, rows 0 → 2 (bounds **included**, any order) |

Two ways a zone is applied:

1. **Automatically on load** (default). As soon as the document is ready — and again when a new
   `rows` or `columns` is set — the **empty** cells of the covered zones are filled and the
   result is written back to `rows` (`update:rows`). No call needed. Pass `:auto-prefill="false"`
   to opt out and only fill on an **explicit** call.
2. **A brand-new row is born pre-filled.** Every row added with the “+” button or
   *Insert row above / below* already carries the values of the zones that cover it — the
   user never has to retype a default.

The exposed **`applyPrefill()`** (re)applies on demand — it returns how many cells it filled
and records an **undo** step, whereas the automatic pass is silent (no history, no “modified”
flag).

The rules, identical to locking: the list is a **union** (several entries fill several
places), the **last** entry wins on overlap, an **unknown column name is ignored** (a typo
fills nothing rather than the whole grid), and prefill **never overwrites a non-empty cell**.

```js
const prefill = [
  { column: "status", value: "todo" },        // default status for every new row
  { column: "total", value: 0 },              // totals start at 0
  { row: 0, column: "owner", value: "—" },    // only row 0, only its `owner` cell
]
// → applied automatically on load; a new row is born pre-filled too.

// Optional explicit (re)apply from your own code — same effect, plus an undo step:
spreadsheet.value?.applyPrefill()
```

> ℹ️ Prefilling is a **convenience**, not a validation: it only writes **empty** cells, so it
> can never clobber a value the user has entered — no matter when it runs.

> ⚠️ **Prefilling writes to `rows`.** Because the filled defaults are sent back as
> `update:rows`, bind the grid with **`v-model:rows`** (or listen to `@update:rows`) so your
> data receives them. With a **one-way** `:rows` the grid still *displays* the defaults, but
> **your array keeps the empty cells** — exactly like any edit you don't listen to. If the grid
> must never write on its own, use `:auto-prefill="false"`.

> ℹ️ **`@prefill`** fires whenever prefill actually wrote something, with `{ count, mode }`
> (`mode` = `"auto"` for the load pass, `"manual"` for `applyPrefill()`). Handy to log,
> refresh a total or show a “defaults applied” banner. New rows born pre-filled are signalled
> by `structure-change` instead.

### Values, formulas (`fx`) & dynamic values

A zone carries its content in one of two keys — **`fx` wins over `value`** when both are given:

| Key | What it holds |
| --- | --- |
| `value` | a **constant** (`0`, `"todo"`, `false`…) **or** a function `(ctx) => any` |
| `fx` | a **formula** — a string (`"SUM(B1:B2)"`, the leading `=` is added if missing) **or** a function `(ctx) => string`; **priority over `value`** |

Either form can be a **function**, run at fill time with a context — which is what makes
**dynamic** values possible:

| `ctx` key | Meaning |
| --- | --- |
| `rowIndex` | 0-based index of the row being filled |
| `row` | the target row (live reference on `rows`) |
| `column` / `columnIndex` | name / 0-based index of the column being filled |
| `letter` | A1 letter of that column (`"C"`) |
| `rowCount` | number of rows in the document **at fill time** |
| `letterOf(name)` | A1 letter of a column by its **name** (`letterOf("effectif")` → `"C"`) |

`fx` is the explicit way to write a formula. **The sum of a whole column** is the typical case —
the range depends on the data, so it is built at fill time:

```js
// a totals row that sums the entire `effectif` column, whatever its length
const prefill = [
  { row: 2, column: "task", value: "Σ Total" }, // plain text
  {
    row: 2,
    column: "total",
    fx: ({ letterOf, rowCount }) => {          // fx = formula (wins over `value`)
      const L = letterOf("effectif")
      return `SUM(${L}1:${L}${rowCount - 1})`   // stored as "=SUM(B1:B2)" — the `=` is added
    },
  },
]
```

A per-row formula works the same way — build the reference from `rowIndex`, so **every new
row** gets its own:

```js
{ column: "net", fx: ({ rowIndex, letterOf }) => `${letterOf("gross")}${rowIndex + 1}*0.8` }
```

> ℹ️ **A formula can also go straight into `value`**: a `value` **string starting with `=`**
> (`value: "=SUM(B1:B2)"`) — or a `value` **function** returning one — is stored and evaluated
> as a formula, exactly like `fx`. The only difference is the `=` prefix, which `value` needs
> (it may hold plain text such as `"SUM(B1:B2)"`) while `fx` adds it for you. When both are
> present, `fx` wins.

Two details worth knowing:

- **Formulas don't live-update.** A formula is written **once**, when the cell is filled — so
  after the user adds rows, a totals row keeps the range it was born with (prefill never
  overwrites a non-empty cell). For a *live* total use a **wide range** — `=SUM(C2:C1000)`,
  which is safe because `SUM` ignores blanks — or a computed `format` / column instead.
- **Don't sum a column into itself** (a `total` cell inside the `effectif` column) — that's a
  circular reference and shows `#CYCLE!`.

::prose-show-case
:dnax-demo-spreadsheet{demo="prefillFormula"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "task", label: "Task", width: 190 },
  { name: "effectif", label: "Effectif", type: "number", width: 110 },
  { name: "total", label: "Total", type: "number", width: 110 },
]

const rows = ref([
  { task: "Alpha", effectif: 10, total: "" },
  { task: "Bravo", effectif: 20, total: "" },
  { task: "", effectif: "", total: "" }, // the totals row
])

// The totals row is filled **automatically on load**: `fx` builds the SUM range from `rowCount`.
const prefill = [
  { row: 2, column: "task", value: "Σ Total" },
  {
    row: 2,
    column: "total",
    fx: ({ letterOf, rowCount }) => {
      const L = letterOf("effectif")
      return `SUM(${L}1:${L}${rowCount - 1})` // "=SUM(B1:B2)" — the `=` is added
    },
  },
]
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    :prefill="prefill"
    height="230px"
    bordered
  />
</template>
```
::

::prose-show-case
:dnax-demo-spreadsheet{demo="prefill"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "task", label: "Task", width: 210 },
  { name: "owner", label: "Owner", width: 120 },
  { name: "status", label: "Status", type: "select", options: [ /* … */ ] },
  { name: "total", label: "Total", type: "number", width: 90 },
]

const rows = ref([
  { task: "Existing row — empty cells get filled, filled ones are kept", owner: "", status: "", total: "" },
  { task: "Second row (owner + status already set)", owner: "Ada", status: "doing", total: "" },
])

// One column, another column, and a single cell — written with column names.
// Applied **automatically on load** (only the empty cells); a new row (“+”) is born pre-filled.
const prefill = [
  { column: "status", value: "todo" },
  { column: "total", value: 0 },
  { row: 0, column: "owner", value: "—" },
]

// `@prefill` tells you a pass happened and how many cells it wrote.
const log = ref("")
const onPrefill = ({ count, mode }) => (log.value = `${count} cell(s) · ${mode}`)
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    :prefill="prefill"
    height="230px"
    bordered
    @prefill="onPrefill"
  />
</template>
```
::

## Row limits (`maxRows` / `minRows`)

Pin how many rows a sheet may hold — cap it, floor it, or **freeze** it outright:

| Prop | Effect |
| --- | --- |
| `maxRows` | Upper bound — the “+” button, *Insert row above / below* and the CSV import stop at this limit |
| `minRows` | Lower bound — deleting the selected rows is **refused** if it would drop below |

Give both the **same** value to **freeze** the row count:

```vue
<q-spreadsheet v-model:rows="rows" :columns="columns" :max-rows="1" :min-rows="1" />
<!-- exactly one row: “+” / “Insert row” / “Delete rows” are disabled -->
```

- Only **user** operations are bounded — programmatic loads (`loadDocument`) are **not**
  constrained (same line as `readonly` / `disable`).
- The toolbar buttons and the context-menu items are **disabled** once the bound is reached.
- Drag-fill, paste and the clipboard **never grow the grid**, so they are unaffected.
- The CSV **import** is truncated to `maxRows` (the grid never ends up above the cap).

::prose-show-case
:dnax-demo-spreadsheet{demo="rowLimit"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "label", label: "Label", width: 180 },
  { name: "qty", label: "Qty", type: "number", width: 90 },
]

const rows = ref([{ label: "Only one row", qty: 1 }])
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    :max-rows="1"
    :min-rows="1"
    height="120px"
    bordered
  />
</template>
```
::

## Pagination (remote)

For large datasets, `page-size` turns the grid into a **windowed** view: `rows` holds only the
current page, and `page-change` tells you what to load next. Row headers are numbered
**globally** (page 2 of a 400-row page size starts at 401).

```vue
<q-spreadsheet
  v-model:rows="rows"
  v-model:page="page"
  :columns="columns"
  :page-size="400"
  :total-rows="12000"
  @page-change="load"
/>
```

```ts
const page = ref(1)
const rows = ref([])

const load = async ({ offset, pageSize }) => {
  rows.value = await api.list({ offset, limit: pageSize })
}

onMounted(() => load({ offset: 0, pageSize: 400 }))   // première page
```

| Prop | Role |
| --- | --- |
| `page-size` | rows per page — `0` (default) disables pagination |
| `page` | current page, 1-based — `v-model:page`; without a binding the state is internal |
| `total-rows` | total across pages, for `page / N` and the `401–800 of 12 000` range; defaults to `rows.length` (single page) |

`page-change` payload: `{ page, previousPage, pageSize, offset, totalRows, pageCount }` —
`offset` is the absolute 0-based index, ready to send to your API.

### Events

| Event | Payload | Fires when |
| --- | --- | --- |
| `page-change` | `{ page, previousPage, pageSize, offset, totalRows, pageCount }` | the user hits `‹` / `›` in the status-bar pager (also right after `update:page`) |
| `update:page` | `number` | same time — this is the one `v-model:page` binds (the state is internal when `page` isn't bound) |

```ts
const onPageChange = async ({ page, previousPage, offset, pageSize, totalRows, pageCount }) => {
  // offset === (page - 1) * pageSize  →  ?offset=400&limit=400
  loading.value = true
  try {
    rows.value = await api.list({ offset, limit: pageSize })
  } finally {
    loading.value = false
  }
}
```

> `page` is already **clamped**: after a total change (filter, deletion) it can never exceed
> `pageCount`, and both pager arrows are disabled at the bounds.

::prose-show-case
:dnax-demo-spreadsheet{demo="pagination"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const pageSize = 50
const all = Array.from({ length: 2400 }, (_, i) => ({ id: i + 1, client: `Client ${i + 1}` }))

const page = ref(1)
const rows = ref(all.slice(0, pageSize))

const load = ({ offset }) => {
  rows.value = all.slice(offset, offset + pageSize)   // ← your API call
}
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    v-model:page="page"
    :columns="[
      { name: 'id', label: 'ID', type: 'number', width: 90 },
      { name: 'client', label: 'Client' },
    ]"
    :page-size="pageSize"
    :total-rows="all.length"
    height="240px"
    bordered
    @page-change="load"
  />
</template>
```
::

Things worth knowing:

- The grid **never slices** `rows`: pagination is remote by construction, so `rows` must contain
  one page. Sending more rows than `page-size` logs a dev warning.
- Selection, editing, undo/redo, filters and export operate on the **loaded page** — filters
  don't reach rows that were never fetched; with local data, filter/sort the full array
  yourself before slicing.
- Other events keep the **page-local** index: absolute row = `offset + row` (`cell-click`,
  `cell-change`, `attachment-click`, `files`…).
- The pager lives in the status bar: `‹ 401–800 of 12 000 · 2 / 30 ›` (arrows disabled at the
  bounds, and while `loading`).
- Keyboard navigation works on the loaded page only; `Ctrl+End` stops at its last row.

### Local data — slice it yourself

No API? Same mechanism: the grid shows what you give it, so slice your array. A **writable
computed** keeps edits of the current page in the full array:

```ts
const all = ref<Row[]>(await loadEverything())   // 12 000 lignes en mémoire
const page = ref(1)
const pageSize = 400

const rows = computed({
  get: () => all.value.slice((page.value - 1) * pageSize, page.value * pageSize),
  set: (next) => {
    const start = (page.value - 1) * pageSize
    all.value.splice(start, next.length, ...next)   // écrit la page éditée
  },
})
```

```vue
<q-spreadsheet
  v-model:rows="rows"
  v-model:page="page"
  :columns="columns"
  :page-size="pageSize"
  :total-rows="all.length"
  height="320px"
/>
```

With a plain `:rows` (no setter) the page is still displayed and editable, but the edits only
live in the component's state — bind `v-model:rows` (or write them back on `cell-change`) if
they must survive a page change.

### Loading state

While a page is being fetched, bind `loading`. Two things happen at once:

- a thin **indeterminate progress bar** (2 px, `primary` token) appears along the **top edge**
  of the card — the NProgress look: data stays readable, and the bar is `role="progressbar"`
  with `loading-label` (or the localized “Loading…”) as its accessible name;
- a **veil** covers the grid (status bar and pager stay visible, arrows disabled) and editing
  is suspended, so nobody edits a page that is about to be replaced.

The bar is deliberately independent of the veil: it shows up for **any** remote refresh, even
without pagination.

```vue
<q-spreadsheet
  v-model:rows="rows"
  :columns="columns"
  :page-size="400"
  :total-rows="12000"
  :loading="loading"
  @page-change="load"
/>
```

```ts
const loading = ref(false)

const load = async ({ offset, pageSize }) => {
  loading.value = true
  try {
    rows.value = await api.list({ offset, limit: pageSize })
  } finally {
    loading.value = false
  }
}
```

::prose-show-case
:dnax-demo-spreadsheet{demo="loading"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const loading = ref(false)
const rows = ref([
  { order: "SO-1042", client: "Acme", amount: 1250 },
  { order: "SO-1043", client: "Globex", amount: 890 },
])

const reload = () => {
  loading.value = true
  setTimeout(() => {
    rows.value = rows.value.map((r) => ({ ...r, amount: r.amount + 10 }))
    loading.value = false
  }, 900)
}
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="[
      { name: 'order', label: 'Order', width: 120 },
      { name: 'client', label: 'Client', width: 170 },
      { name: 'amount', label: 'Amount', type: 'number', width: 120 },
    ]"
    :loading="loading"
    height="200px"
    bordered
  />
  <button type="button" :disabled="loading" @click="reload">Reload</button>
</template>
```
::

- `loading-label` is the veil's text **and** the bar's accessible name (default: the localized
  “Loading…”).
- The `#loading` slot replaces the veil's spinner and label — for a skeleton, a counter, your
  own progress bar…
- The bar sits on the card root (`position: absolute`), so it does not scroll with the grid.
- It also works without pagination: any remote refresh (`loading` is independent of
  `page-size`).

## Events

`cell-change` fires on every committed edit (with `oldValue`/`newValue`),
`selection-change` on every move (with the range size), `structure-change`
when rows or columns are added / removed / sorted (reason + `update:rows`), and **`prefill`**
whenever prefill wrote something (`{ count, mode }` — `mode` is `"auto"` or `"manual"`). Try
the undo / redo buttons.

`files` fires when files are picked in an `attachment` cell: `{ row, column, rowIndex,
files, attachments, rejected }` — `files` are the **newly added** binaries (upload them),
`attachments` is the whole cell afterwards and `rejected` lists what the rules refused.

`attachment-click` fires when a file chip is clicked — `{ row, column, attachment,
attachments, value, rowData, event }` — for your preview modal (see **Attachments**).

`page-change` fires on pager navigation — `{ page, previousPage, pageSize, offset, totalRows,
pageCount }` — the hook for loading the next page of a remote dataset (see **Pagination**).

`error` fires when a **formula error** appears (or changes): one event per error, with the
full context — `{ code, message, detail, formula, row, absoluteRow, column, columnIndex,
columnLetter, ref, rowData }`. It is emitted on mount for errors already present, then only
for **new** ones (never on every recalculation) — the hook for logging or a “3 cells need
attention” banner. Scope: the **active sheet / loaded page** (`rows` holds one page), like the
other events. `getFormulaErrors()` returns the current list (see **Errors**).

`layout-change` fires when the **formatting** changes — column width, row height, cell format,
conditional rule, merge, filter, hidden row or column. The payload is exactly `getLayout()`,
ready to store (grouped ~120 ms, so dragging a column border emits once). See **Saving the
formatting**.

::prose-show-case
:dnax-demo-spreadsheet{demo="events"}

#code

```vue
<q-spreadsheet
  v-model:rows="rows"
  :columns="columns"
  height="230px"
  flat
  @cell-change="log = 'cell-change …'"
  @selection-change="log = 'selection …'"
  @structure-change="log = 'structure …'"
/>
```
::

## Keyboard & large datasets

| Shortcut | Action |
| --- | --- |
| `Home` / `End` | First / last column of the current row |
| `Ctrl`+`Home` / `Ctrl`+`End` | Top-left corner / last used cell |
| `PageUp` / `PageDown` | One viewport of rows up / down |
| `Ctrl`+`←↑→↓` | Jump to the edge of the current data block |
| `Ctrl`+`D` | Fill the selection with the row above |
| `Ctrl`+`R` | Fill the selection with the column on the left |
| Double-click the fill handle | Fill down until the end of the neighbouring data |
| `Tab` in a formula | Accept the highlighted function suggestion |

Rows are **virtualized by default** (`virtual-scroll` is always on): beyond
~150 visible rows only the on-screen slice is rendered (with top / bottom
spacers), so tens of thousands of rows scroll smoothly. Virtualization is set
aside automatically only when the grid requires it (frozen rows or merged
cells).

::prose-show-case
:dnax-demo-spreadsheet{demo="big"}

#code

```vue
<q-spreadsheet
  v-model:rows="rows"
  :columns="columns"
  height="40vh"
  bordered
/>

<!-- 2 000 records → seules les lignes visibles sont rendues (virtualisation) -->
```
::

## Variants & states

`toolbar`, `row-numbers` and `column-headers` toggle chrome parts; `dense`
tightens paddings; `readonly` keeps the text selectable / copyable but blocks
editing; `disable` additionally greys everything and blocks pointer events.

::prose-show-case
:dnax-demo-spreadsheet{demo="variants"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "firstName", label: "First name", width: 110 },
  { name: "lastName", label: "Last name", width: 120 },
  {
    name: "department",
    label: "Department",
    type: "select",
    chip: true,
    width: 150,
    options: [
      { value: "management", label: "Management", color: "#fee2e2" },
      { value: "sales", label: "Sales", color: "#dbeafe" },
      { value: "operations", label: "Operations", color: "#dcfce7" },
      { value: "it", label: "IT", color: "#ede9fe" },
      { value: "finance", label: "Finance", color: "#fef9c3" },
    ],
  },
  { name: "active", label: "Active", type: "boolean", width: 90 },
]

const rows = ref([
  { firstName: "John", lastName: "Doe", department: "management", active: true },
  // …
])
</script>

<template>
  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    height="200px"
    :show-toolbar="false"
    :show-row-numbers="false"
    dense
    flat
    bordered
  />

  <q-spreadsheet
    v-model:rows="rows"
    :columns="columns"
    height="200px"
    :show-toolbar="false"
    :show-column-headers="false"
    readonly
  />
</template>
```
::

## Data model — rows · columns · sheets

### Rows — how values are stored

`rows` is an array of plain objects, one per row; the **keys are the column names**. The shape of
each value is the one given by its column `type` — the **Cell types** table at the top of this
page lists them all, with the two rules that apply everywhere (an empty cell is `null`, a value
starting with `=` is a formula source).

```ts
const rows = [
  { firstName: "Ada", age: 36, email: "ada@dnax.dev", hired: "2020-03-01", dept: "it", total: "=B1*C1" },
  { firstName: "Grace", age: 85, email: "grace@dnax.dev", hired: "1945-01-01", dept: "finance", total: null },
]
```

#### Row key — `_key`

Next to your column keys, the component maintains **one internal key per row**: it
injects `_key` (a uuid) on every row that does not have one — for `rows`, for every
`sheets[].rows` and for `loadDocument()`. New rows (toolbar `+`, paste, CSV import)
get one on creation.

```ts
// ce que reçoit le parent via `v-model:rows` :
{ _key: "6f1b1f3e-9d1c-4a6e-b0a3-2c9f4f1d8b77", firstName: "Ada", age: 36, total: "=B1*C1" }
```

- **Identité stable** : le tri, le filtre, la réorganisation et les éditions passent
  par des copies `{ ...row }` → `_key` suit la ligne. Pratique pour la retrouver
  après un tri (`rows.find((r) => r._key === key)`), la journaliser ou la réconcilier
  avec un back-end.
- **Survit à l'aller-retour** `toJSON()` → `loadDocument()` (les clés exportées sont
  réutilisées telles quelles) et aux annuler/refaire.
- **Jamais écrasée** : si une ligne a déjà un `_key`, il est conservé **tel quel** —
  quelle que soit sa valeur (uuid, identifiant métier, nombre). L'injection ne
  concerne que l'absence de clé (`undefined` / `null` / `""`), et il n'y a **aucun
  dédoublonnage** : si vous fournissez vos propres clés, c'est à vous d'en garantir
  l'unicité.
- **Hors export** : le CSV et le presse-papiers n'itèrent que sur les colonnes
  déclarées, donc `_key` n'y apparaît jamais.

#### Row numbers — positional, not stored

The number in the header gutter (**1, 2, 3…**) is **not** a key and is never written into your
data: it is the row's **position** — `index in rows + 1` — shifted by the pagination offset
(`(page - 1) * pageSize`). Consequences:

- after a **sort**, rows keep their data and `_key`, but the numbers follow the new order;
- **hidden / filtered** rows keep their number, so the displayed sequence can skip (1, 2, 5…) —
  it always points at the position in the full page, like a spreadsheet.

In events (`cell-click`, `cell-change`, `selection-change`, `error`…), `row` is that 0-based
index; the displayed number is `row + 1` (plus the offset). For formula errors, `absoluteRow` is
already offset — `absoluteRow + 1` is the number on screen.

If you need a **stable, business** row number (“Ligne 1”, an invoice line no…), store it as a
regular field / column: `_key` is technical identity and does not encode any number.

### Columns — the schema

`columns` is an array of column descriptors (the header letters A, B, C…
follow the array order).

| Column key | Type | Purpose |
| --- | --- | --- |
| `name` | string · required | Key of the property in each row |
| `label` | string | Header text (defaults to `name`) |
| `width` | number · string | Column width (px or CSS) — draggable on the header |
| `minWidth` / `maxWidth` | number | Resize bounds (60 / 600 default) |
| `type` | `string`, `text`, `textarea`, `number`, `integer`, `email`, `url`, `date`, `datetime`, `boolean`, `select`, `multiselect` | Editor, stored value & rendering — see the **Cell types** table |
| `editable` | boolean · default `true` | `false` locks the column |
| `align` | `left` / `center` / `right` | Text alignment (numbers right by default) |
| `options` | `{ value, label, color? }[]` · any object array | For `select` / `multiselect` — chips with `chip: true`. Raw shapes need `optionLabel` / `optionValue` |
| `optionLabel` | string · `(opt) => any` · default `"label"` | Key/accessor of the displayed label (cell, badge, editor, sort, filter, CSV) |
| `optionValue` | string · `(opt) => any` · default `"value"` | Key/accessor of the value stored in `rows` — must be **primitive and unique** |
| `chip` | boolean | Renders `select` / `multiselect` values as colored badges |
| `textarea` | `{ rows?: number }` | For `type: "textarea"` — visible editor lines (2–12, default `3`), grows with the content — see **Multi-line notes** |
| `accept` / `multiple` / `maxFiles` / `maxFileSize` | string / boolean / number | For `type: "attachment"` — picker filters and quota — see **Attachments** |
| `random` | `{ charset?, length?, prefix?, suffix?, uppercase?, increment? }` | For `type: "random"` — the draw, plus an optional **sequence** (`REG-001`) — see **Random codes** / **Sequential numbers** |
| `validation` | object `{ min?, max?, integer?, pattern?, required?, list?, message?, schema? }` · ArkType string | Input validation — object or expression (`"number < 4"`); rejects & marks the cell red |
| `format` | `(value, row) => any` | Display formatter (stored value untouched) |
| `cellClass` / `cellBackground` | `(value, row) => …` | Per-cell class / background |
| `background` | string (CSS color) | **Column background** — every cell of the column (cell format, selection and `cellBackground()` still win). A plain opaque color also survives frozen columns. |
| `cellReadonly` | `(value, row, rowIndex) => boolean` | Per-cell **lock** — see **Locking cells** (receives the value, so it can lock an empty cell too) |
| `headerClass` / `headerStyle` | string | Header styling |

```ts
const columns = [
  { name: "firstName", label: "First name", type: "string", width: 130 },
  { name: "age", label: "Age", type: "integer", validation: { min: 0, max: 120 } },
  { name: "priority", label: "Priority", type: "number", validation: "number < 4" },
  { name: "email", label: "Email", type: "email" },
  { name: "dept", label: "Department", type: "select", chip: true,
    options: [
      { value: "it", label: "IT", color: "#ede9fe" },
      { value: "finance", label: "Finance", color: "#fef9c3" },
    ] },
  { name: "total", label: "Total", type: "number", format: (v) => (v == null ? "" : "$" + v) },
  // Colonne teintée (l'en-tête se style via headerStyle)
  { name: "owner", label: "Owner", width: 150, background: "#eef2ff" },
]
```

### Selection · validation · sheets

**Selection** (`v-model:selected`) is `{ row, column, endRow, endColumn }` —
rows are 0-based, columns are names. **Validation by range**: the `validators`
prop takes `{ r0, c0, r1, c1, validation }[]` — the same rule shape as a column
(object or ArkType expression). **Sheets** (`v-model:sheets`) is an array of
`{ key?, name?, columns?, rows? }`; the serialized document (`toJSON()`) adds
`version: 1`, `active` and per-sheet `formats` / `widths` / `rowHeights` /
`filters` / `rules` (conditional formatting) / `merges` / `hiddenRows` /
`hiddenCols`.

## Change tracking — `dirty` & `changes`

Besides the document itself, the grid can tell you **what changed** since a reference point (the
document you loaded, or the last save): `v-model:dirty` is the indicator, `v-model:changes` the
delta.

- **`dirty`** — `true` as soon as the document (`toJSON()`) differs from the reference, formatting
  and layout included. Wire it to a save button, or to a “leave without saving?” guard.
- **`changes`** — the delta, organised by **level** like the data model itself:

| Level | Arrays | Identity |
| --- | --- | --- |
| `rows` | `added` · `updated` · `deleted` | the row `_key` |
| `sheets` | `added` · `updated` · `deleted` | the sheet `key` |
| `extras` | `["formats", "widths", "filters", …]` | which other parts of the document changed |

An `updated` row is `{ sheet, key, before, row, columns }` — `columns` naming what actually
changed; an `added` / `deleted` row is `{ sheet, key, row }`. `count` totals the touched rows and
sheets, handy for a badge.

The delta is **computed by comparing** two snapshots of the document, never by logging
operations. So it stays right whatever path the change took (typing, paste, autofill, sort,
reorder, CSV import, undo/redo, a programmatic `loadDocument()`…) and it reports the **net**
state — re-typing a cell's original value, or adding a row then deleting it again, leaves the
grid clean. A sheet added carries its rows in `sheets.added` (they are not repeated under
`rows`), and switching the active tab is never a change.

::prose-show-case
:dnax-demo-spreadsheet{demo="changes"}

#code

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from "vue"
import type { QSpreadsheetChanges } from "@dnax/ui"

const rows = ref([ /* … */ ])
const dirty = ref(false)
const changes = ref<QSpreadsheetChanges>()
const grid = useTemplateRef<{ acceptChanges: () => void }>("grid")

const save = async () => {
  await api.save({ rows: rows.value })
  grid.value?.acceptChanges() // the current state becomes the new reference
}
</script>

<template>
  <q-spreadsheet
    ref="grid"
    v-model:rows="rows"
    v-model:dirty="dirty"
    v-model:changes="changes"
    :columns="columns"
  />

  <q-btn :disable="!dirty" label="Save" @click="save" />
  <!-- changes.rows.updated[0] → { sheet, key, before, row, columns } -->
</template>
```
::

`acceptChanges()` makes the current state the new reference (call it after a successful save);
`revertChanges()` goes back to the reference — it reloads the document, so the undo history is
reset; `getChanges()` returns the delta on demand. `show-changes` (on by default) draws the
indicator in the status bar: a count with the breakdown in its tooltip — `:show-changes="false"`
hides it while keeping both models active.

## Custom cells & headers (slots)

Two dynamic slot families render **any component** inside the grid. The slot name carries
the column `name`, so a column can be fully custom without touching the engine:

| Slot | Replaces |
| --- | --- |
| `#cell-<name>` | the cell content of that column |
| `#cell` | the cell content of **every** column (fallback — `#cell-<name>` wins) |
| `#head-<name>` | the header label of that column |

```vue
<q-spreadsheet v-model:rows="rows" :columns="columns">
  <template #head-status="{ column }">
    <q-icon name="lucide:activity" size="14px" /> {{ column.label }}
  </template>

  <template #cell-status="{ value }">
    <q-badge :color="value === 'done' ? 'positive' : 'primary'">{{ value }}</q-badge>
  </template>

  <template #cell-progress="{ value, setValue }">
    <q-linear-progress :value="value / 100" @click="setValue(Math.min(100, value + 10))" />
  </template>
</q-spreadsheet>
```

Slot props: `row`, `rowIndex`, `column` (the resolved `QSpreadsheetColumn`), `columnIndex`,
`value` (the stored value), `text` (the formatted display text) and `setValue(next)` — which
goes through history, `cell-change` and `update:rows`, exactly like a built-in editor.

::prose-show-case
:dnax-demo-spreadsheet{demo="slots"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const columns = [
  { name: "task", label: "Task", width: 200 },
  { name: "status", label: "Status", width: 150 },
  { name: "progress", label: "Progress", type: "number", width: 150 },
]

const rows = ref([
  { task: "Design tokens", status: "done", progress: 100 },
  { task: "Spreadsheet", status: "doing", progress: 65 },
])
</script>

<template>
  <q-spreadsheet v-model:rows="rows" :columns="columns" height="210px" bordered>
    <template #head-status="{ column }">
      <q-icon name="lucide:activity" size="14px" /> {{ column.label }}
    </template>
    <template #cell-status="{ value }">
      <q-badge>{{ value }}</q-badge>
    </template>
    <template #cell-progress="{ value, setValue }">
      <q-linear-progress :value="value / 100" @click="setValue(Math.min(100, value + 10))" />
    </template>
  </q-spreadsheet>
</template>
```
::

Selection, keyboard navigation, fill handle, filters, sorting and export keep working: the
slot only replaces the **rendered content**. The header slot sits inside the `<th>` — the
filter button, resize handle and column drag stay available, so stop the pointer events
(`@pointerdown.stop`) if your custom header has its own controls.

## API

:dnax-api{name="QSpreadsheet"}
