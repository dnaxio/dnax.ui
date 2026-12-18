---
title: Icon
description: Render any Iconify icon by name — lucide, mdi, ph, solar, bi, gcp — with
  size tokens, theme colors and inline spacing.
navigation:
  icon: lucide:star
seo:
  title: Icon (QIcon)
  description: QIcon — renders any Iconify icon by prefix:name (lucide, mdi, ph, solar, bi, gcp), with color and size tokens.
---

Icons render any Iconify icon by name — `name="lucide:star"` — with token-based
colors and size tokens or raw CSS lengths. They are used everywhere in the design
system (buttons, chips, badges, accordions…).

## Icon sets & prefixes

`name` is an [Iconify](https://iconify.design) icon name, written `prefix:icon-name`:
the **prefix** is the icon set, the **name** is the icon inside that set.

```vue
<q-icon name="lucide:star" />   <!-- prefix: lucide  →  icon: star -->
<q-icon name="mdi:home" />      <!-- prefix: mdi     →  icon: home -->
<q-icon name="ph:heart-fill" /> <!-- prefix: ph      →  icon: heart-fill -->
```

Six sets are available offline and in SSR — embedded with the design system:

| Prefix | Set | Notes |
| --- | --- | --- |
| `lucide` | [Lucide](https://icon-sets.iconify.design/lucide/) | stroke, 24 × 24 — the design-system set |
| `mdi` | [Material Design Icons](https://icon-sets.iconify.design/mdi/) | filled, 24 × 24 — ~7 400 icons; the historical Material set |
| `ph` | [Phosphor](https://icon-sets.iconify.design/ph/) | 6 weights per icon: `ph:heart`, `-bold`, `-fill`, `-duotone`, `-light`, `-thin` |
| `solar` | [Solar](https://icon-sets.iconify.design/solar/) | variants `-bold`, `-linear`, `-outline`, `-broken`, `-bold-duotone`, `-line-duotone` |
| `bi` | [Bootstrap Icons](https://icon-sets.iconify.design/bi/) | filled, 16 × 16 |
| `gcp` | [Google Cloud Icons](https://icon-sets.iconify.design/gcp/) | 221 colored icons — `gcp:cloud-generic`, `gcp:bigquery`, `gcp:cloud-functions`… |

::prose-show-case
<dnax-demo-icon demo="sets"></dnax-demo-icon>

#code

```vue
<q-icon name="lucide:heart" />
<q-icon name="mdi:heart" />
<q-icon name="ph:heart" />
<q-icon name="solar:heart-bold" />
<q-icon name="bi:heart" />
<q-icon name="gcp:cloud-generic" />
```
::

Any **other** set also works, but goes through the Iconify API at runtime (see
[Bundling](#bundling-offline-ssr)): browse the catalog at
[icon-sets.iconify.design](https://icon-sets.iconify.design/) (one page per set) and
copy the `prefix:name` shown on the icon's page. The **name is per set** — the same
glyph is `mdi:heart`, `ph:heart-fill`, `solar:heart-bold`, `bi:heart`… — so always copy
the full name rather than guessing.

Only **monochrome** icons can be tinted with `color` — the text color drives them.
Icons with a hardcoded palette (`gcp:…`, emoji sets such as `twemoji:…`, `noto:…`,
`flat-color-icons:…`) keep their own colors whatever `color` you pass.

## Sizes

::prose-show-case
<div class="demo-row">
  <q-icon name="lucide:star" size="sm"></q-icon>
  <q-icon name="lucide:star" size="md"></q-icon>
  <q-icon name="lucide:star" size="lg"></q-icon>
  <q-icon name="lucide:star" size="xl"></q-icon>
</div>

#code

```vue
<q-icon name="lucide:star" size="sm" />
<q-icon name="lucide:star" size="md" />
<q-icon name="lucide:star" size="lg" />
<q-icon name="lucide:star" size="xl" />
```
::

`size` maps the tokens `sm` (16px), `md` (24px), `lg` (32px) and `xl` (48px), or
accepts any CSS length such as `"1.5rem"`.

## Colors

::prose-show-case
<div class="demo-row">
  <q-icon name="lucide:heart" color="primary"></q-icon>
  <q-icon name="lucide:heart" color="positive"></q-icon>
  <q-icon name="lucide:heart" color="negative"></q-icon>
  <q-icon name="lucide:heart" color="warning"></q-icon>
  <q-icon name="lucide:heart" color="#7c3aed"></q-icon>
</div>

#code

```vue
<q-icon name="lucide:heart" color="primary" />
<q-icon name="lucide:heart" color="positive" />
<q-icon name="lucide:heart" color="negative" />
<q-icon name="lucide:heart" color="warning" />
<q-icon name="lucide:heart" color="#7c3aed" />
```
::

`color` accepts any design token (`primary`, `positive`, `negative`…) or a hex
value. Without a color the icon inherits the current text color.

## Custom CSS sizes

::prose-show-case
<div class="demo-row">
  <q-icon name="lucide:rocket" size="2rem"></q-icon>
  <q-icon name="lucide:rocket" size="40px" color="info"></q-icon>
  <q-icon name="lucide:rocket" size="lg" color="secondary"></q-icon>
</div>

#code

```vue
<q-icon name="lucide:rocket" size="2rem" />
<q-icon name="lucide:rocket" size="40px" color="info" />
<q-icon name="lucide:rocket" size="lg" color="secondary" />
```
::

## Spacing & rotation

::prose-show-case
<dnax-demo-icon demo="spacing"></dnax-demo-icon>

#code

```vue
<span class="demo-inline"><q-icon name="lucide:mail" left /> Inbox</span>
<span class="demo-inline">Drafts <q-icon name="lucide:chevron-right" right /></span>
<q-icon name="lucide:refresh-cw" size="lg" class="demo-spin" />
```
::

`left` and `right` add inline margins for in-text usage. There is no rotation prop —
apply a CSS transform class instead (see the rotated refresh icon).

```css
/* rotation : classe CSS personnalisée */
.demo-spin {
  transform: rotate(45deg);
}
```

## Bundling (offline & SSR)

By default `@iconify/vue` resolves every icon **at runtime** from `api.iconify.design`.
Consequences: the server-rendered HTML only contains an empty `<svg>` shell (the
`<path>` arrive after the client fetch), and without network there is no icon at all.

`@dnax/ui` embeds the icons your app actually uses and registers them with Iconify's
`addCollection`, which is purely local: no request, and the SSR renders the `<path>`
elements. Which sets are embedded:

- **`lucide`** — the design-system subset, merged with every `lucide:…` found in your
  sources (the module's scan) ;
- **any other prefix whose `@iconify-json/<prefix>` package is installed** — e.g.
  `bun add -D @iconify-json/ph` makes the `ph:` icons you reference local too. The
  whole collection package is **never** shipped: only the names found in your sources
  are registered.

```bash
bun add -D @iconify-json/ph   # → ph:… icons become local (SSR + offline)
bun add -D @iconify-json/mdi  # → mdi:… too
```

Prefixes **without** an installed package stay on the runtime API path: fine in the
browser with network, but no `<path>` in the SSR HTML and nothing offline. That also
applies to icons resolved dynamically at runtime (`:name="row.icon"` computed from
data) — the scan can only see literal `prefix:name` strings in your sources.

> ⚠️ If your app also uses **`@nuxt/icon`**, it auto-detects installed
> `@iconify-json/*` packages and puts them in its Nitro server bundle. Restrict it
> there — `icon: { serverBundle: { collections: ["lucide"] } }` — since `@dnax/ui`
> already embeds the subsets it needs.

### With the Nuxt module (default)

The module builds the sets at **build time** and registers them at boot, on **server
and client**. Nothing to do in your app: it scans your sources (`rootDir`,
recursively) for `lucide:…` (design-system set) and for `prefix:…` of every installed
`@iconify-json/*` collection.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  // default — nothing to write
  dnaxUi: { icons: { scan: true } },
})
```

| Option | Effect |
| --- | --- |
| *(default)* | design system **+** scanned `lucide:` **+** installed collections (`mdi:`, `ph:`…) |
| `icons: { scan: false }` | design system only (static subset) |
| `icons: { dirs: ["app"] }` | limit the scan (paths relative to `rootDir`) |
| `icons: { prefixes: ["ph"] }` | embed only these prefixes besides `lucide` |
| `icons: false` | embed nothing — every icon goes through the API |

`node_modules`, `.nuxt`, `.output`, `.data`, `dist`, `public` are never scanned. New
icon names picked up in dev regenerate the plugin automatically; in the meantime they
render through the API (degradation, not breakage).

Icons that cannot be found by scanning stay on the API: dynamic names
(`:icon="row.icon"` computed at runtime) and names coming from a CMS/API response.

### Without the module

```ts
import { registerIcons } from "@dnax/ui"

registerIcons() // design-system subset, idempotent
```

For an extra set, register an `@iconify-json/<prefix>` collection yourself — the
package's `icons` export has the shape `addCollection` expects:

```ts
import { registerIconSet } from "@dnax/ui/runtime"
import { icons as phosphor } from "@iconify-json/ph"

registerIconSet(phosphor) // the whole ph: collection, local
```

For your own icons, generate a committed set and register it — `registerIconSet`
**merges** with what is already loaded (same `lucide` prefix):

```bash
bun node_modules/@dnax/ui/scripts/gen-icon-set.ts \
  --out ./app/iconSet.ts --src ./app --src ./content --type-import @dnax/ui
```

```ts [plugins/icons.ts]
import { registerIconSet } from "@dnax/ui/runtime"
import { lucideIconSet } from "~/iconSet"

export default defineNuxtPlugin(() => {
  registerIconSet(lucideIconSet)
})
```

The generator scans `.vue`, `.ts`, `.js`, `.mjs` and `.md` recursively, resolves
`lucide:` aliases, and warns about names that do not exist in the collection (typos).
A unit test (`lib/iconSet.test.ts`) fails if a design-system component references a
`lucide:` name missing from the generated file — so forgetting to regenerate breaks CI,
not the page.

> ⚠️ `@iconify-json/lucide` ships as a dependency of `@dnax/ui` (the module reads it at
> build time). If your app also uses **`@nuxt/icon`**, that module auto-detects installed
> `@iconify-json/*` packages and puts whole collections in the Nitro server bundle — set
> `icon: { serverBundle: { collections: ["lucide"] } }` (or `"remote"`) so it only keeps
> what its own `<Icon>` needs.

> The docs site you are reading relies on the default scan: no generated file, no
> plugin. It installs the six sets it documents — `@iconify-json/{mdi,ph,solar,bi,gcp}`
> (+ `lucide` from `@dnax/ui`) — so those demo icons are embedded too.
> `packages/ui/lib/iconSet.ts` still holds the design-system subset (committed and
> tested).

## API

<dnax-api name="QIcon"></dnax-api>
