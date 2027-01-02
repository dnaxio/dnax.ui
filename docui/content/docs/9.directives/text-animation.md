---
title: v-text-animation
description: Animates an element's own text — typed by default, or rotating, counting, sliding and scrolling through an argument.
navigation:
  icon: lucide:type
seo:
  title: v-text-animation directive
  description: v-text-animation — animate an element's text with the QTextAnimation parts, without mounting a component by hand.
---

`v-text-animation` animates the text of an element **without mounting a component by hand**: it
mounts the `QTextAnimation` part that matches — typing by default, or the part named by the argument
(`rotating`, `counting`, `sliding`, `scrolling`).

Server-side the directive does nothing: the element is rendered with its own text (readable without
JS, and that is the text the typing picks up). On the client the text is replaced by the animated
part at mount — after hydration, so there is nothing to mismatch.

## Setup

Registered automatically by the `@dnax/ui` module:

```ts
// @dnax/ui Nuxt module → enregistrée automatiquement :
// <p v-text-animation>Bonjour</p>

// Sans le module Nuxt (ou enregistrement manuel) :
import { vTextAnimation } from "@dnax/ui"

app.directive("text-animation", vTextAnimation)
```

## Usage

```html
<!-- tape le texte de l'élément -->
<p v-text-animation>Bonjour le monde</p>

<!-- tape cette chaîne -->
<p v-text-animation="'Bonjour'">…</p>

<!-- un tableau : tapé, effacé, puis le suivant -->
<p v-text-animation="['un', 'deux', 'trois']">…</p>

<!-- les autres parties, par argument -->
<p v-text-animation:rotating="['rapide', 'léger', 'à vous']"></p>
<p v-text-animation:counting="2048"></p>
<p v-text-animation:sliding="1234.5"></p>
<p v-text-animation:scrolling="120"></p>

<!-- un objet : la partie, la cible, et les options de la partie -->
<p v-text-animation="{ kind: 'counting', value: 48, duration: 900, delay: 200 }"></p>
<p v-text-animation:sliding="{ value: 1234.5, decimals: 2, thousandSeparator: ' ' }"></p>

<!-- éteinte : le texte reste tel quel -->
<p v-text-animation="false">Bonjour</p>
```

| Liaison | Partie montée | Props |
| --- | --- | --- |
| `v-text-animation` | typing | `text` = texte de l'élément |
| `v-text-animation="'…'"` / `="[…]​"` | typing | `text` = la chaîne / les phrases |
| `v-text-animation:rotating="…"` | rotating | `text` |
| `v-text-animation:counting="42"` | counting | `value` |
| `v-text-animation:sliding="1234.5"` | sliding | `value` |
| `v-text-animation:scrolling="120"` | scrolling | `value` |
| objet `{ kind, text, value, …options }` | `kind` | la cible + le reste en props |

Any other key of the object is passed straight to the part as a prop (`duration`, `delay`, `loop`,
`caret`, `hold`, `decimals`, `thousandSeparator`, `step`, `around`, `highlight`, `fadeColor`…), so
everything the components accept works here too — see
[Text Animation](/docs/components/text-animation).

## Live demo

The first line is typed from the text in the markup, the second counts, the third rotates:

::prose-show-case
:dnax-demo-text-animation{demo="directive"}

#code

```vue
<template>
  <div class="demo-ta demo-ta--col">
    <p v-text-animation class="demo-ta__p">Bonjour le monde</p>
    <p v-text-animation:counting="2048" class="demo-ta__p demo-ta--num"></p>
    <p v-text-animation:rotating="['rapide', 'léger', 'à vous']" class="demo-ta__p"></p>
  </div>
</template>
```
::

## Notes

- **Le texte d'origine est retenu** : c'est lui que le typage reprend quand aucune valeur n'est
  donnée, et c'est lui qui est remis si la liaison passe à `false`.
- **Réactivité** : changer la valeur (ou l'argument) de la liaison met à jour la partie montée —
  inutile de démonter l'élément.
- **Le rendu serveur garde le texte** : la directive ne fait rien en SSR (pas de `getSSRProps`), le
  HTML contient donc le texte final, lisible sans JavaScript.
- **Réduire les animations** : comme les composants, la directive respecte
  `prefers-reduced-motion` — la partie dessine son état fini tout de suite.
