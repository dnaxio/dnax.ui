---
title: Camera Provider
description: Renders the stack of programmatic fullscreen cameras opened through the $q.camera plugin.
navigation:
  icon: lucide:camera
seo:
  title: Camera Provider (QCameraProvider)
  description: QCameraProvider — renders the camera stack opened via the $q.camera plugin.
---

The renderer of programmatic cameras. **`<q-camera-provider>`** keeps the stack of
cameras opened with `$q.camera.open()` and renders one `<q-camera>` per entry, forwarding
the opening options. When the camera closes its entry is removed from the stack and its
`onDismiss` callback fires (unless a capture was confirmed). The provider is already
included in `QConfigProvider` (rendered automatically by the outermost one), so it is only
needed standalone when an app does not use `QConfigProvider`. It exposes a default slot,
so it can wrap the app content.

## Example

::prose-show-case
<q-camera-provider>
  <p class="demo-p">App content — call <code>$q.camera.open()</code> to display the camera.</p>
</q-camera-provider>

#code

```vue
<q-camera-provider>
  <p>App content</p>
</q-camera-provider>
```
::

## API

<dnax-api name="QCameraProvider"></dnax-api>
