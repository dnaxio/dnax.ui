---
title: Notify
description: Show toast notifications imperatively from code with $q.notify —
  progress bar, promise states, no duplicates, close button, actions and themes.
navigation:
  icon: lucide:bell
seo:
  title: Notify ($q.notify)
  description: $q.notify — card toasts with progress, promise states, close button, themes and actions.
---

`$q.notify` fires toast notifications from anywhere — rendered by the automatically
mounted `QNotifyProvider`. Each toast is a card: a severity-tinted icon badge, a
title and caption, an optional action, a close button and an optional **progress
bar**. Surfaces follow the `q-config-provider` tokens, so light and dark mode work
with no extra setup.

## Setup

Get `$q` with the `usePlugin()` composable, or install the `QPlugin` for a global
`this.$q` access.

```ts
import { usePlugin } from "@dnax/ui"

const $q = usePlugin()

// Legacy: app.use(QPlugin) → this.$q anywhere
import { QPlugin } from "@dnax/ui"
```

The providers are rendered automatically by the outermost `<q-config-provider>`:

```html
<q-config-provider>
  <!-- rend automatiquement QDialogProvider, QNotifyProvider, QLoadingProvider,
       QBottomSheetProvider, QImagePreviewProvider et QCameraProvider -->
  <NuxtPage />
</q-config-provider>
```

## Quick start

```ts
const $q = usePlugin()

// `$q.notify(opts)` and `$q.notify.show(opts)` are equivalent
$q.notify.show({
  type: "positive", // positive | negative | warning | info (success / error accepted too)
  message: "Saved successfully",
  caption: "All changes are up to date",
  position: "top-right", // top-left | top-center | top-right | bottom-left | bottom-center | bottom-right
  timeout: 2500,
})
```

`$q.notify.show()` returns a controller: `{ id, dismiss(), update(patch) }`.
`update()` patches the **same** toast in place (message, progress, type, timeout…);
`id` can be passed back as `id` to target it again. `dismiss()` closes it.

```ts
const ctrl = $q.notify.show({ message: "Syncing…", timeout: 0 })
ctrl.update({ message: "Synced", type: "success", timeout: 1500 })
// or: ctrl.dismiss()
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `message` | `string` | — | Main title. |
| `caption` | `string` | — | Secondary line under the title. |
| `type` | `positive \| negative \| warning \| info \| success \| error \| default` | `default` | Severity: icon, accent color and progress bar color. |
| `icon` | `string` (Iconify) | severity icon | Overrides the badge icon. |
| `color` | `string` | severity accent | Accent color (token or hex) for the badge, action and bar. |
| `progress` | `number \| boolean \| "indeterminate"` | `false` | Progress bar — **no bar by default**. `0–100` = determinate, `true` = time-remaining, `"indeterminate"` = activity sweep. See [Progress](#progress). |
| `timeout` | `number` (ms) | `4000` | Auto-dismiss delay. `0` = stays until closed. |
| `showCloseButton` | `boolean` | `true` | Show the close (×) button. |
| `actions` | `{ label, handler }[]` | — | Action buttons — clicking one runs its handler and closes the toast. |
| `id` | `string \| number` | — | Dedupe key — the same `id` **updates** the toast in place. |
| `dedupe` | `boolean` | `true` | No duplicates: the same type + message + caption updates the shown toast. |
| `loading` | `boolean` | `false` | Loading state: spinner badge + indeterminate bar. |
| `position` | `*` | provider | One of the six corners / edges (same values as the provider). |
| `dismissible` | `boolean` | `true` | `false` = the toast cannot be closed (neither the × nor the swipe). |
| `theme` | `theme` | provider (`system`) | Visual theme for this toast only — see [Themes](#themes). |
| `radius` | `boolean \| scale` | q-config-provider radius | Corner radius: `true` = md, or `none \| xs \| sm \| md \| lg`. Follows `q-config-provider`'s radius when omitted (14px when none is configured). |

## Progress

A toast has **no progress bar unless you ask for one** (`progress` defaults to
`false`). Four shapes are available:

| `progress` | Bar | Use it for |
| --- | --- | --- |
| omitted / `false` *(default)* | none | Ordinary messages |
| `0` → `100` | determinate, you drive the width | Uploads, installs, exports — anything with a percentage |
| `true` | drains with `timeout` | "This will close in a moment" countdowns |
| `"indeterminate"` | activity sweep, no percentage | Work of unknown length (`loading: true` gives the same bar plus a spinner badge) |

::prose-show-case
:dnax-demo-notify{demo="features"}

#code

```vue
<script setup lang="ts">
import { usePlugin } from "@dnax/ui"

const $q = usePlugin()

// 1 — Determinate: drive the bar yourself with `update()`
const upload = () => {
  let done = 0
  const ctrl = $q.notify.show({
    type: "info",
    message: "Uploading…",
    caption: "archive.zip",
    progress: 0,
    timeout: 0, // no auto-dismiss — we close it ourselves
  })
  const timer = setInterval(() => {
    done += 20
    ctrl.update({ progress: done })
    if (done >= 100) {
      clearInterval(timer)
      ctrl.update({ type: "success", message: "Upload finished", progress: 100, timeout: 1500 })
    }
  }, 400)
}

// 2 — Time-remaining: the bar drains over the timeout
const countdown = () =>
  $q.notify.show({
    type: "info",
    message: "This message closes in 4 s",
    progress: true,
    timeout: 4000,
  })

// 3 — Indeterminate: work of unknown length
const scanning = () =>
  $q.notify.show({
    message: "Scanning folders…",
    progress: "indeterminate",
    timeout: 0,
    loading: true,
  })

// 4 — A plain toast: no bar at all (the default)
const plain = () => $q.notify.show({ message: "Copied", timeout: 2000 })
</script>
```

::

The hovered toast pauses its countdown (and its bar) until the pointer leaves. A
determinate bar can be finished in place rather than replaced — update the same toast
to `progress: 100` (or a new message/type) as shown above.

## Promises

`$q.notify.promise(promise, { loading, success, error })` shows a loading toast
(spinner + indeterminate bar, no auto-dismiss) and turns **the same toast** into a
success or error state when the promise settles — it never disappears to be
recreated. `success` and `error` accept a string, a partial options object, or a
function of the resolved value / the rejection reason.

```ts
// Minimal: strings for both outcomes
$q.notify.promise(save(), {
  loading: "Saving…",
  success: "Saved",
  error: "Could not save",
})

// Rich: object / function per outcome, with caption and custom type
$q.notify.promise(saveDocument(), {
  loading: "Saving…",
  success: (doc) => ({ message: "Saved", caption: `Document #${doc.id}` }),
  error: (err) => ({ message: "Could not save", caption: (err as Error).message }),
  position: "top-right",
  timeout: 4000, // how long the success / error state stays on screen
})

// The controller also exposes the tracked promise, so callers can await it
const ctrl = $q.notify.promise(job(), { loading: "Importing…", success: "Imported", error: "Import failed" })
try {
  const result = await ctrl.promise
} catch {
  // the error toast is already showing — handle the failure here
}
```

`promise` may be a promise or a function returning one (`() => fetch(url)`), in which
case the request only starts when the toast appears. The loading state uses
`progress: "indeterminate"`; pass `progress: 0` in the options only if you want to
keep a determinate bar — call `ctrl.update({ progress })` yourself while it runs.

## No duplicates

By default a notification is keyed by its `type` + `message` + `caption`: firing
the same one again while it is still on screen **updates** it (its countdown
restarts) instead of stacking a second toast. Give an explicit `id` to key a whole
family (e.g. one toast per upload), or `dedupe: false` to always stack a new one.

```ts
// Type the button twice: a single "Connection unstable" toast
$q.notify.show({ type: "warning", message: "Connection unstable" })

// One "Syncing…" toast, updated in place when the sync ends
$q.notify.show({ id: "sync", type: "info", message: "Syncing…", loading: true, timeout: 0 })
$q.notify.show({ id: "sync", type: "success", message: "Synced" })

// Same message fired many times, but each one is its own toast
$q.notify.show({ type: "info", message: "Click", dedupe: false })
```

## Actions & close button

```ts
$q.notify.show({
  message: "New version available",
  caption: "The app will reload to update",
  actions: [{ label: "Update", handler: () => update() }], // runs, then closes the toast
  showCloseButton: true, // default — pass false for a toast with no × button
})

// A toast the user cannot dismiss (no ×, no swipe) — e.g. a blocking warning
$q.notify.show({
  type: "negative",
  message: "Session expired",
  dismissible: false,
  timeout: 0,
  actions: [{ label: "Sign in again", handler: () => signIn() }],
})
```

## Recipes

```ts
const $q = usePlugin()

// Copy to clipboard → short success toast
const copy = async (text: string) => {
  await navigator.clipboard.writeText(text)
  $q.notify.show({ type: "success", message: "Copied to clipboard", timeout: 1800 })
}

// Delete with an Undo action
const remove = (item: Row) => {
  removeRow(item)
  $q.notify.show({
    type: "warning",
    message: `Deleted “${item.name}”`,
    actions: [{ label: "Undo", handler: () => restoreRow(item) }],
    timeout: 6000,
  })
}

// Batch import: one progress toast that turns into the summary
const importCsv = async (rows: Row[]) => {
  const ctrl = $q.notify.show({
    message: "Importing…",
    progress: 0,
    timeout: 0,
  })
  let done = 0
  for (const row of rows) {
    await saveRow(row)
    ctrl.update({ progress: Math.round((++done / rows.length) * 100) })
  }
  ctrl.update({ type: "success", message: `${rows.length} rows imported`, progress: 100, timeout: 2500 })
}

// Error from an API call, with the server message as caption
const apiFail = (err: unknown) =>
  $q.notify.show({
    type: "negative",
    message: "Request failed",
    caption: err instanceof Error ? err.message : String(err),
    timeout: 6000,
  })
```

## Radius

The toast corners follow the `q-config-provider` radius — the same
`componentProps.default.radius` / `componentProps.QNotifyToast.radius` that drives
cards and dialogs — and fall back to the card's 14px when no radius is configured.
Override it per toast with the `radius` option (`true` = md, or a scale):

```ts
$q.notify.show({ message: "Saved", radius: "sm" })
```

## Themes

Every toast is rendered with one of six themes. The default — **`system`** — has no
fixed palette: it reads the `q-config-provider` tokens (`--card`, `--foreground`,
`--border`, `--muted-foreground`), so it follows light and dark mode with no setup.
The other themes are explicit variants:

| Theme | Look |
| --- | --- |
| `system` (default) | Card on the app surface — light in light mode, dark in dark mode. |
| `highlight` | App card with an accent left border, outline and badge (the severity color). |
| `pastel` | Card washed with a soft tint of the severity color. |
| `material` | Solid severity-colored fill with contrasting text (the filled snackbar look). |
| `dark` | Fixed dark card with light text, whatever the app mode. |
| `slate` | Fixed blue-gray slate card with light text. |

Set the theme globally — on the `q-config-provider` (it forwards the prop to the
`QNotifyProvider` it mounts), or on a standalone `<q-notify-provider>`:

```html
<q-config-provider notify-theme="pastel">
  <NuxtPage />
</q-config-provider>
```

…or change it at runtime:

```ts
$q.notify.setTheme("material") // back to following the app: $q.notify.setTheme("system")
```

…or per toast — the option wins over the global theme:

```ts
$q.notify.show({ type: "success", message: "Saved", theme: "pastel" })
```

Each theme still takes its accent from the toast `type` (or an explicit `color`), so
`material` with `type: "negative"` fills in red, `highlight` with `type: "info"` draws
an info-blue accent, and so on.

::prose-show-case
:dnax-demo-notify{demo="themes"}

#code

```vue
<script setup lang="ts">
import { usePlugin } from "@dnax/ui"

const $q = usePlugin()
const themes = ["system", "highlight", "pastel", "material", "dark", "slate"] as const

const fire = (theme: (typeof themes)[number]) =>
  $q.notify.show({ type: "success", message: `Theme: ${theme}`, theme })
</script>

<template>
  <q-btn v-for="theme in themes" :key="theme" outline :label="theme" @click="fire(theme)" />
</template>
```

::

## Live demo

::prose-show-case
:dnax-demo-notify{demo="live"}

#code

```vue
<script setup lang="ts">
import { usePlugin } from "@dnax/ui"

const $q = usePlugin()
type Type = "success" | "error" | "warning" | "info"

const fire = (type: Type, message: string) =>
  $q.notify.show({ type, message, caption: "via $q.notify.show", timeout: 2500 })
</script>

<template>
  <div class="row">
    <q-btn no-caps color="positive" label="Success" @click="fire('success', 'Saved')" />
    <q-btn no-caps color="negative" label="Error" @click="fire('error', 'Failed')" />
    <q-btn no-caps color="warning" label="Warning" @click="fire('warning', 'Careful')" />
    <q-btn no-caps color="info" label="Info" @click="fire('info', 'Heads up')" />
  </div>
</template>
```
::
