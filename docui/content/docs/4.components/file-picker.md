---
title: File Picker
description: A file selection field with image thumbnails, typed file icons,
  size/count validation and hint/error slots.
navigation:
  icon: lucide:paperclip
seo:
  title: File Picker (QFilePicker)
  description: QFilePicker — a file selection field with previews and validation, bound to a File or File[] v-model.
---

A file selection field. **`<q-file-picker>`** binds a `File` (single) or `File[]`
(`multiple`) via `v-model`, opens a hidden native file input from an “Add” button,
and lists each selection with an image thumbnail for pictures or a typed icon
(video, audio, archive, spreadsheet, code…) with the file name and a formatted
size otherwise. Validation covers the accepted types (`accept`, following the
native file input rules: `image/*`, `.pdf`, a MIME type, or a comma-separated
list), the maximum size (`max-file-size`) and the maximum count (`max-files`); the
component reports rejections through the `rejected` event and renders an `error` /
`hint` slot.

## Example

::prose-show-case
:dnax-demo-file-picker{demo="images"}

#code

```vue
<q-file-picker v-model="files" label="Attachments" multiple accept="image/*" hint="Images only" />
```
::

Images are shown as a thumbnail; any other file gets a format marker (`QFileFormat`) with its
extension (`PDF`, `XLSX`…), colour and glyph, then its name and size.

::prose-show-case
:dnax-demo-file-picker{demo="documents"}

#code

```vue
<q-file-picker v-model="documents" label="Documents" multiple hint="Any document" />
```
::

## API

<dnax-api name="QFilePicker"></dnax-api>
