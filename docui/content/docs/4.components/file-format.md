---
title: File Format
description: A file-type marker — a folded-corner page SVG with the format label
  and a glyph, tinted by the file family.
navigation:
  icon: lucide:file-type
seo:
  title: File Format (QFileFormat)
  description: QFileFormat — a file-type marker with the format label, a family glyph and the family accent colour.
---

A **file-type marker**: a page with a folded corner, the **format label** (« PDF », « XLSX »)
and a glyph, tinted by the format's family. **`<q-file-format>`** is a passive graphic — it
decorates a file list row, an upload queue, an attachment chip or a download card. Give it
a `format` or a file `name` and it works out the rest.

## Basic usage

Pass the file **name**: the format, the colour and the glyph are derived from its
extension. Pass `format="PDF"` when there is no name.

::prose-show-case
:dnax-demo-file-format{demo="formats"}

#code

```vue
<q-file-format name="rapport.pdf" />
<q-file-format name="contrat.docx" />
<q-file-format name="budget.xlsx" />
<q-file-format format="JSON" />
```

::

## Variants

`variant` picks the page treatment — `neutral` drops the family accent for the theme grays,
useful in dense lists when the colour would be too loud.

| Variant | Look |
| --- | --- |
| `solid` *(default)* | Page filled with the family colour, label and glyph in the contrasting foreground. |
| `soft` | Tinted page (`color-mix` 14 %), accent border, accent label and glyph. |
| `outline` | Transparent page; only the border, the glyph and the label carry the accent. |
| `neutral` | The `soft` look in gray (`--muted-foreground`) — no accent colour. |

::prose-show-case
:dnax-demo-file-format{demo="variants"}

#code

```vue
<q-file-format format="PDF" />
<q-file-format format="PDF" variant="soft" />
<q-file-format format="PDF" variant="outline" />
<q-file-format format="PDF" variant="neutral" />
```

::

## Sizes

`size` is `xs` (18 px), `sm` (28 px), `md` (40 px, default) or `lg` (56 px) — or any CSS
length (`"32px"`). The page height is 1.2 × its width and everything inside (fold, glyph,
label, border) scales with the box.

::prose-show-case
:dnax-demo-file-format{demo="sizes"}

#code

```vue
<q-file-format format="PDF" size="xs" />
<q-file-format format="PDF" size="sm" />
<q-file-format format="PDF" size="md" />
<q-file-format format="PDF" size="lg" />
<q-file-format format="PDF" size="72px" />
```

::

## Radius

The card corners follow the shared **radius scale** (`none`, `xs`, `sm`, `md`, `lg` — or
`true` = `md`) exactly like `QCard`: pass `radius` on the component, or set it once for the
whole app through `componentProps` on a `q-config-provider` — `QFileFormat.radius` first,
`componentProps.default.radius` as fallback. Without any setting the corners keep their
small default (2 units).

```vue
<!-- once, at the app root -->
<q-config-provider :theme="{ componentProps: { QFileFormat: { radius: 'sm' } } }">
  <q-file-format name="rapport.pdf" />
</q-config-provider>

<!-- or per instance -->
<q-file-format name="rapport.pdf" radius="lg" />
```

The radius is a **CSS px value scaled to the page**, so `md` (8 px) draws the same curve on
`size="sm"` and on `size="lg"`. The folded corner keeps its diagonal — only the three square
corners round.

::prose-show-case
:dnax-demo-file-format{demo="radius"}

#code

```vue
<q-file-format format="PDF" radius="none" />
<q-file-format format="PDF" radius="xs" />
<q-file-format format="PDF" radius="sm" />
<q-file-format format="PDF" radius="md" />
<q-file-format format="PDF" radius="lg" />
```

::

## Families

The extension is looked up in a small table and mapped to a family — each family owns an
accent colour (theme tokens, so light and dark follow automatically) and a glyph:

| Family | Formats | Accent | Glyph |
| --- | --- | --- | --- |
| `pdf` | `pdf` | `negative` | `lucide:file-text` |
| `document` | `doc`, `docx`, `odt`, `rtf`, `pages` | `info` | `lucide:file-text` |
| `spreadsheet` | `xls`, `xlsx`, `csv`, `ods`, `tsv`, `numbers` | `positive` | `lucide:file-spreadsheet` |
| `presentation` | `ppt`, `pptx`, `odp`, `key` | `warning` | `lucide:presentation` |
| `image` | `png`, `jpg`, `jpeg`, `gif`, `webp`, `svg`, `heic`… | `accent` | `lucide:file-image` |
| `video` | `mp4`, `mov`, `avi`, `mkv`, `webm`… | `accent` | `lucide:file-video` |
| `audio` | `mp3`, `wav`, `ogg`, `flac`, `m4a`… | `info` | `lucide:file-audio` |
| `archive` | `zip`, `rar`, `7z`, `tar`, `gz`… | `warning` | `lucide:file-archive` |
| `code` | `json`, `js`, `ts`, `html`, `css`, `vue`, `py`, `sql`… | `info` | `lucide:file-code` |
| `text` | `txt`, `md`, `log`, `rtf`… | muted | `lucide:file-text` |
| `file` | anything else | muted | `lucide:file` |

An unknown format stays neutral. The printed label is the uppercased extension (bounded to
6 characters); `name="archive.tar.gz"` prints `GZ`.

## Custom

For a format the lookup does not know, drive it yourself: `color` (token or hex, with its
contrasting foreground computed), `icon` (any Iconify name), `label`, and
`show-icon` / `show-label` to drop one of the two.

Prefer the Material tokens (`negative`, `positive`, `info`, `warning`) or a hex value for
`color`: shadcn-based themes reuse `primary`, `secondary` and `accent` for **surfaces**, so
they do not read as an accent on a page fill.

::prose-show-case
:dnax-demo-file-format{demo="custom"}

#code

```vue
<q-file-format format="XYZ" color="info" icon="lucide:database" label="XYZ" />
<q-file-format format="EPUB" color="#7c3aed" icon="lucide:book-open" />
<q-file-format format="PDF" :show-icon="false" />
<q-file-format format="CSV" :show-label="false" />
```

::

## In a file list

Where it shines: a row per file, the marker replacing the uniform gray file icon.

::prose-show-case
:dnax-demo-file-format{demo="list"}

#code

```vue
<template>
  <ul class="ff-list">
    <li v-for="file in files" :key="file.name" class="ff-row">
      <q-file-format :name="file.name" size="sm" variant="soft" />
      <span class="ff-text">
        <span class="ff-name">{{ file.name }}</span>
        <span class="ff-meta">{{ file.meta }}</span>
      </span>
    </li>
  </ul>
</template>

<style scoped>
.ff-list { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; list-style: none; }
.ff-row { display: flex; align-items: center; gap: 12px; padding: 6px 0; }
.ff-text { display: flex; flex-direction: column; min-width: 0; }
.ff-name { font-size: 14px; font-weight: 500; }
.ff-meta { font-size: 12px; color: var(--muted-foreground); }
</style>
```

::

`QFilePicker`, `QUploader` and the `attachment` cells of `QSpreadsheet` already render it
for every non-image file.

## Theming

All tokens are CSS variables; override one on the root to retint a part.

| Variable | Default | Role |
| --- | --- | --- |
| `--qff-size` | `40px` | Page width (height = 1.2 × width) — set by `size` |
| `--qff-accent` | family colour | Accent of the format — set inline from the family or `color` |
| `--qff-accent-fg` | family foreground | Label/glyph colour on the solid page — set inline |
| `--qff-tone` | `var(--qff-accent)` | Effective colour (gray for `neutral`) |
| `--qff-tone-fg` | `var(--qff-accent-fg)` | Foreground of the effective colour |
| `--qff-page` | `var(--qff-tone)` | Page fill (transparent / tinted per variant) |
| `--qff-stroke` | `var(--qff-tone)` | Page and fold border |
| `--qff-ink` | `var(--qff-tone-fg)` | Glyph and label colour |
| `--qff-fold` | `color-mix(tone 74%, #fff)` | Folded corner fill |

```vue
<q-file-format name="rapport.pdf" style="--qff-accent: #0ea5e9" />
```

## Accessibility

The root is `role="img"` with a generated `aria-label` (`"PDF file"`); the glyph and the
label are hidden from assistive technology. It is **not** focusable — when the marker sits
next to the visible file name, the name is already read, and the icon is redundant.
