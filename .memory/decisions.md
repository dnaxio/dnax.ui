# Décisions d'architecture / d'API (tag: decisions)

## docs → ddocs : migration de la doc vers Docus (Nuxt Content / MDC) — 2026-09-10

L'app docs historique (`docs/`, pages Vue + démos live) est portée dans un site
**Docus** : `ddocs/`, contenu Markdown MDC. Les 107 pages sont converties
(84 composants, 5 layouts, 3 styles, 7 plugins, 6 directives, 2 guides) et le build
prérend 109 routes sans erreur.

- **Structure** : `ddocs/content/docs/{1.getting-started,2.layouts,3.styles,4.components,5.plugins,6.directives}`
  (préfixes numériques = ordre du menu, retirés de l'URL → `/docs/components/<slug>`).
- **API par composant** : composant `<DnaxApi name="QXxx" />` — Props depuis le
  runtime (`useComponent`), Slots/Events/Methods/valeurs depuis une méta générée AU
  BUILD par `ddocs/scripts/dnax-ui-meta.ts` (module Nuxt) → `#build/dnax-ui-meta.mjs`.
  **Jamais de glob `?raw` eager sur les SFC** : inliner ~140 SFC dans un module casse
  l'analyseur CJS de Rollup au prerender (`Expected ',', got 'undefined'`).
- **Démos** : blocs `::dnax-demo` → **onglets Preview / Code, Preview actif par
  défaut** (composant `app/components/DnaxDemo.vue`, tabs de la lib) ; slot défaut =
  live, `#code` = snippet exact du source. Démos statiques inlinées ; démos avec état
  regroupées dans UN composant par page `app/components/demos/DnaxDemo<Page>.vue`
  (prop `demo`), styles de page en `<style scoped>` (jamais `main.css`).
- **⚠ Piège MDC** : une balise auto-fermante `<q-btn … />` n'est PAS fermée (parse5)
  → elle avale la suite (slot `#code`, contenu après `<DnaxApi/>`). Utiliser l'inline
  `:dnax-api{name="…"}` ou fermer explicitement ; `scripts/fix-mdc-self-closing.mjs`
  corrige un lot de façon idempotente.
- **Providers `$q.*`** : Docus n'a pas de `<q-config-provider>` racine →
  `app/plugins/dnax-providers.client.ts` monte dialog/bottom-sheet/notify/loading/
  image-preview dans une app Vue DÉTACHÉE (hors QConfigProvider, pour ne pas combattre
  le mode sombre de Docus).
- **Fix bibliothèque** : `packages/ui/module.ts` enregistre désormais les directives
  aussi côté serveur (plugin universel, plus `mode: "client"`) — sinon tout rendu
  SSR/SSG d'une page utilisant `v-touch-*`/`v-intersection`/`v-close` crash
  (`Cannot read properties of undefined (reading 'getSSRProps')`).
- **Monorepo** : `ddocs/` ajouté aux workspaces racine (`@dnax/ui: workspace:*`) et
  `tailwindcss@~3.4.17` ajouté aux devDeps de `docs/` — sans ce pin, le Tailwind v4
  apporté par Docus est résolu par `@nuxtjs/tailwindcss` et le build `docs/` casse.
- **Outillage** : `ddocs/scripts/validate-content.mjs` (contrôle des pages),
  `fix-mdc-self-closing.mjs`, `gen-llms.mjs` → `ddocs/public/llms.txt`.
  Contrat complet de conversion : `ddocs/CONVERSION.md`.

## QBtnActions/QBtnDropdown : position + offset du panneau — 2026-09-09

Le popup peut s'ouvrir de chaque côté du déclencheur : prop `position`
(`DropdownPosition`, type exporté de QBtnActions.vue) + prop `offset` (distance
panneau ↔ déclencheur en px, défaut 4). Ajoutées au MOTEUR partagé QBtnActions,
pas seulement à QBtnDropdown (le wrapper ne fait que les transmettre).

- Valeurs : `bottom-{start,end}` (défaut effectif `bottom-end`), `top-{start,end}`,
  `left/right-{start,end}` (start = haut, end = bas) et les variantes centrées sans
  suffixe (`bottom`, `top`, `left`, `right` — centre sur l'axe croisé). Le suffixe
  s'applique TOUJOURS sur l'axe perpendiculaire au côté.
- `align` conservé en alias de compat : `"left"` = bottom-start, `"right"` =
  bottom-end. `position` prioritaire quand les deux sont fournis. Aucun changement
  du défaut ni des usages existants (démo table etc.).
- Algorithme d'ancrage « point + translate % » : top/left = point d'ancrage du
  panneau (fixed) ; décalage par `translate(tx, ty)` en 0 / -50% / -100% de la
  taille du panneau → alignement bord-à-bord ou centrage SANS mesurer le panneau
  (voir knowledges). Pas de flip/contrainte viewport : placement manuel assumé.
- Caret du déclencheur : `margin-left: auto` sur `.q-btn-actions__caret`
  (styles/main.css) → sur un déclencheur plus large que son contenu (stretch ou
  largeur fixe), la flèche se colle au bord DROIT du bouton au lieu de rester à
  côté du label ; sans espace libre (bouton à taille naturelle), aucun effet.
- Docs : section « Popup placement & offset » ajoutée à btn-dropdown.vue ; notes
  btn-actions.vue + entrées llms.txt (Button Actions / Button Dropdown) à jour.

## QBreadcrumbs + QBreadcrumbsEl : famille fil d'ariane — 2026-09-09

Nouveaux composants `QBreadcrumbs` (conteneur, QBreadcrumbs.vue) + `QBreadcrumbsEl`
(miette) — API Quasar, rendu shadcn-vue (`nav > ol > li`, `aria-current="page"` sur
la page courante). Docs : page custom `breadcrumbs.vue` (CUSTOM_PAGES) + entrée menu
régénérée + llms.txt à jour.

- Conteneur : insère **automatiquement** un séparateur entre les miettes du slot par
  défaut et colore la DERNIÈRE (page courante) avec `active-color` (primary) + poids
  600 — l'utilisateur n'écrit jamais de séparateur (contrairement à shadcn). Props :
  `separator` (texte `"/"` par défaut, ou icône Iconify — détection par préfixe
  `prefixe:` ex. `lucide:chevron-right` ; `separator=""` désactive), `separator-color`,
  `color` (miettes non courantes), `gutter` (`"8px"`), `align` (left/center/right),
  `dense`. Pas de prop `dark` : les gris passent par les tokens (vars CSS + `.dark`).
- Miette `QBreadcrumbsEl` : `label`/`icon` (Iconify) + slot défaut qui remplace le
  label ; `to` (lien routeur push/replace, routeur optionnel → dégrade en `<span>`),
  `href`/`target` (`_blank` → `rel="noopener"` auto), `disable`. Pas de `exact`
  (aucun état actif par route : la page courante = dernière miette).
- **Intercaler les séparateurs entre les vnodes du slot est impossible en template
  pur.** `defineRender` (macro Vue 3.4+) écartée : non typée par vtsls (Cannot find
  name 'defineRender'). Solution retenue : helper interne
  `components/internal/RenderNodes.vue` — petite fonction de rendu qui re-affiche des
  vnodes bruts passés en prop ; les `rows()` (crumb + isLast) sont calculées dans le
  template (1 appel de slot par rendu, pas de computed sur les slots).
- CSS BEM dans `styles/main.css` (bloc inséré avant QSeparator) : vars
  `--q-breadcrumbs-{gutter,color,sep-color,active-color}`, `.dark` re-déclare les deux
  gris. Pas de safe-area (élément non plaqué aux bords).
- Événement `change` sur le conteneur : délégation de clic DOM sur le `<nav>` (le
  clic remonte du lien QBreadcrumbsEl, l'émission Vue ne bulle pas) — émis quand une
  miette qui n'est PAS la dernière (page courante) est cliquée. Payload
  `(index, event)` (0-based, calculé sur les `.q-breadcrumbs__item` du `<ol>`).
- Générateurs : exports (`generate-exports.ts`) ET menu (`gen-menu.ts`) ignorent
  désormais les fichiers préfixés « \_ » (privés, ex. `_QBtnActionsLegacy.vue`) → non
  exportés / non listés dans le menu / pas de page générée.

## QBtnDropdown : items à icônes gauche + droite — 2026-09-09

Nouveau composant `QBtnDropdown` (QBtnDropdown.vue) : déclencheur QBtn + caret,
menu data-driven — API Quasar « QBtnDropdown ».

- Prop `items: DropdownItem[]` ({ label, value?, leftIcon?, rightIcon?, color?,
  description?, separator?, disable?, onClick? }) — chaque item porte une icône
  GAUCHE (`leftIcon`) et/ou DROITE (`rightIcon` : check, chevron, lien externe…).
- Événement `select` émis au clic (payload = `value`, sinon l'item).
- Implémentation = wrapper fin de QBtnActions (moteur partagé : teleport fixed,
  clavier, séparateurs) : mapping `leftIcon/rightIcon` → `icon/iconRight` et
  `select` → re-émission. Zéro duplication de logique/CSS.
- Mapping des deux API : QBtnActions (`actions`, `icon`/`iconRight`,
  `select-action`) = menu d'actions ; QBtnDropdown (`items`,
  `leftIcon`/`rightIcon`, `select`) = dropdown générique Quasar.
- Docs : page `btn-dropdown.vue` custom (slug dans CUSTOM_PAGES) + llms.txt.

## QBtnActions : bouton-dropdown piloté par données — 2026-09-09

Nouveau composant `QBtnActions` (QBtnActions.vue) : un déclencheur QBtn + menu
intégré, piloté par une prop `actions: BtnAction[]` ({ label, value?, icon?,
iconRight?, color?, description?, separator?, disable?, onClick? }) — équivalent
data-driven d'un QBtnDropdown Quasar (pas de QMenu/QList à composer).

- Déclencheur : API QBtn (flat/dense/round/color/size…) transmise ; icône seule si
  pas de label (défaut « … » lucide:ellipsis) ; flèche caret uniquement avec un
  label (masquable par `noCaret`).
- Événement `select-action` émis au clic (payload = `value` de l'action, ou
  l'action si pas de value) — le `onClick` de l'action s'exécute avant.
- `align` (right par défaut, pour les menus de fin de rangée/table), `menuWidth`,
  `separator` au-dessus de l'action, `color` (ex. "negative" pour Supprimer).
- Panneau TÉLÉPORTÉ dans <body> en `position: fixed` (z-index 3000) avec position
  recalculée à l'ouverture/resize/scroll → visible depuis une cellule sticky de
  table ou un container overflow (jamais clippé par un contexte d'empilement).
  Alignement via translateX(-100%) pour `align="right"` ; animation = fade seul
  (pas de conflit transform avec le translate).
- Comportement : fermeture clic extérieur/Échap ; clavier Arrow/Home/End dans le
  menu ; panel claire CSS `.dark .q-btn-actions__panel` ; ne s'ouvre pas si
  `actions` vide ou disable/loading.
- `separator` : soit posé sur l'action (trait au-dessus du bouton), soit en entrée
  seule `{ separator: true }` → trait seul SANS bouton (isSeparatorOnly) — jamais
  de bouton vide entre le trait et l'action suivante.
- Docs : page `btn-actions.vue` auto-générée (gen-menu) + entrée llms.txt.

## QSidebarMenuButton : props to / exact (activation route automatique) — 2026-09-09

`QSidebarMenuButton` accepte désormais `to` (RouteLocationRaw), `exact` et `replace`
(pattern QRouteTab) :

- Avec `to` : rend un `<a href>` (href résolu par le routeur), navigue au clic
  (`router.push`, `replace` si demandé) et **l'état actif suit la route** — la
  classe `q-sidebar__menu-button--active` (texte/icône couleur primaire) s'applique
  seule. `exact` : match path + hash ; sinon préfixe de segment (même logique que
  QRouteTab).
- Sans `to` : comportement historique conservé (`active` manuel + `href` natif ou
  bouton). `active` est ignoré quand `to` est fourni.
- Router optionnel : `useRouter`/`useRoute` en try/catch → sans router installé,
  `to` dégrade en bouton qui émet `@click` (le parent navigue). `@click` est
  toujours émis après la navigation (ne pas rappeler un goTo quand on passe `to`).
- Usage : `<q-sidebar-menu-button :to="item.to" :exact="item.exact" label icon />`
  — inutile de calculer `:active` + `@click` manuels.

## Champs (input/select) : `.q-field__bottom` toujours réservé — 2026-09-09

Convention de la famille « field » : le bloc `.q-field__bottom` (min-height 20px,
main.css) est TOUJOURS rendu, avec error/hint conditionnels à l'intérieur — jamais
`v-if` sur le bloc lui-même.

- Même empreinte verticale pour tous les champs (40px contrôle + 20px réserve)
  → un q-input et un q-select sans hint/error ont des hauteurs identiques et leurs
  fonds s'alignent dans une même rangée ; pas de saut de layout quand une erreur
  ou un hint apparaît.
- C'est aussi le défaut Quasar (d'où la prop d'opt-out `hide-bottom-space`) et le
  comportement majoritaire de la lib.
- Corrigé sur QSelect, QAutocomplete, QDatePicker (rendaient le bloc seulement si
  error/hint) pour les aligner sur QInput, QInputOtp, QInputTag, QFilePicker,
  QImagePicker.
- Opt-out compact éventuel (à faire si demandé) : prop Quasar-compatible
  `hide-bottom-space` sur les composants de la famille.

## QDialog : transitions sheet-up / sheet-down — 2026-09-05

Deux nouvelles valeurs pour la prop `transition` de `QDialog` : `sheet-up` et
`sheet-down` — même glissement plein écran que `slide-up` / `slide-down`, mais
l'OUVERTURE décélère en fin de course (« pose » type sheet natif) ; la fermeture
reste identique à slide.

- Implémentation CSS (`styles/main.css`) : classes overlay
  `q-dialog-sheet-{up,down}-{enter,leave}-active` qui réutilisent les keyframes
  de slide (`q-dialog-slide-{up,down}-in/out`) avec une courbe d'entrée
  `cubic-bezier(0.32, 0.72, 0, 1)` (défaut 0.3s, pilotable par
  `transition-duration` via `--q-dialog-duration-enter`)
- Type de la prop `transition` élargi dans `QDialog.vue` ; liste `transitions`
  et snippets des démos docs `dialog.vue` (Transitions + Maximized) à jour
- Keyframes partagées → zéro duplication de mouvement ; aucune nouvelle
  dépendance

## QDialog : props transition-easing-enter / transition-easing-leave — 2026-09-05

Réglage fin des courbes d'ouverture/fermeture de TOUTES les transitions de
`QDialog`, sans toucher au CSS :

- Props : `transitionEasingEnter` / `transitionEasingLeave` (string CSS —
  `"cubic-bezier(…)"`, `"ease-out"`, `"linear"`…), posées en variables CSS
  `--q-dialog-easing-enter/leave` sur l'overlay (computed `transitionStyle`,
  ex-durationStyle étendu)
- CSS (`styles/main.css`) : sélecteur d'attribut
  `.q-dialog__overlay[style*="--q-dialog-easing-enter"] .q-dialog__content`
  avec `animation-timing-function: var(--q-dialog-easing-enter)` — les courbes
  par défaut de chaque transition (ease, ease-in-out, cubic-bezier de
  sheet/swipe…) restent intactes tant que la prop n'est pas fournie
  (override par spécificité, longhand `animation-timing-function`)
- Portée = TOUTES les transitions de QDialog : le panneau (zoom, slide-_,
  sheet-_, swipe-_, défaut selon position) via `animation-timing-function`, ET
  le fondu de l'overlay/backdrop via `transition-timing-function` ciblée par
  `[class_="-enter-active"]`/`[class*="-leave-active"]`(couvre aussi`fade`, qui n'anime que l'overlay) (2026-09-05)
- La prop n'est appliquée QUE si elle est définie ; durée toujours pilotée par
  `transition-duration` (--q-dialog-duration-enter/leave)

## $q.localStorage / $q.sessionStorage — plugin stockage web — 2026-09-03

Nouveau plugin web storage (page docs `docs/plugins/web-storage`, entrée menu
dans la liste `PLUGINS` de `scripts/gen-menu.ts` — titre « Web Storage »).

- Implémentation : `packages/ui/lib/storage.ts` — usine `init("local" | "session")`,
  export `localStorage` / `sessionStorage` + type `QWebStorage` (index.ts)
- API Quasar complète (miroir de `LocalStorage.js` upstream) : `has`/`hasItem`,
  `getLength`, `getItem`, `getIndex`, `getKey`, `getAll`, `getAllKeys`,
  `set`/`setItem`, `remove`/`removeItem`, `clear`, `isEmpty`
- Sérialisation typée par préfixes `__q_date|`, `__q_expr|`, `__q_numb|`,
  `__q_bool|`, `__q_strn|`, `__q_objt|` — format **identique à Quasar** : clés
  écrites par une app Quasar lisibles par dnax.ui et inversement (migration sans casse)
- Types non supportés (undefined, null, bigint, symbol, fonction) → string
  (comportement Quasar) ; `getItem` d'une clé absente → `null` ; payload
  `__q_objt|` corrompu → valeur brute (pas de throw)
- Piège RegExp : l'encode ne garde que `.source` — les flags (`/i`…) sont perdus
  au round-trip (parité Quasar, assumé)
- SSR-safe : côté serveur / Web Storage bloqué (privé, iframe sandbox…) →
  instance no-op (miroir `getEmptyStorage` de Quasar) — jamais de throw
- Docs : démo live sous clés préfixées `ws:demo:` — **jamais de `clear()` global
  dans la page docs** (détruirait `dnax-ui-theme-mode` du ThemeToggle)

## QDialogHeader/Footer = barres d'app avec QToolbar embarqué — 2026-08-31

`QDialogHeader` et `QDialogFooter` rendent désormais des barres type `q-header`/
`q-footer` : `<div.q-dialog__header>` (sticky, bordure basse, fond hérité)
contenant un **`<q-toolbar>` embarqué** (min-height 50px, padding 0 12px) qui
porte le padding — plus de `display: flex`/`padding: 16px` sur les conteneurs.

- Header : titre/description à gauche, `<q-space/>`, bouton fermer à droite,
  slot défaut en fin de toolbar
- Footer : actions embarquées dans le toolbar, alignées à droite
  (`.q-dialog__footer .q-toolbar { justify-content: flex-end }`) ; modifier
  `no-padding` (`.q-dialog__footer--no-padding .q-toolbar { padding: 0 }`)
  pour coller les actions aux bords (2026-08-31)
- Imports explicites `QToolbar`/`QSpace` (pas d'auto-import interne dans
  `packages/ui/components/`)
- Safe-area : `--maximized`/`--top` → inset top sur le header ; `--maximized`
  ajoute gauche/droite (paysage) ; `--maximized`/`--bottom` → inset bottom sur
  le footer — miroir de `QHeader`/`QFooter`
- Shell dialog = flex-column (header/content/footer) ; `QDialogContent`
  `scrollable` → corps qui défile entre les deux barres fixes

## QBottomSheetHeader/Footer = mêmes barres toolbar — 2026-08-31

Étendu à la famille bottom sheet pour la cohérence dialog ↔ sheet :
`QBottomSheetHeader` (titre + `q-space` + fermer dans `<q-toolbar>`) et
`QBottomSheetFooter` (actions dans `<q-toolbar>`, alignées à droite via
`.q-bottom-sheet__footer .q-toolbar { justify-content: flex-end }`).

- `padding: 0` sur header/footer (délégué au toolbar) ; bordure basse ajoutée au
  header, bordure haute au footer (`--dark` → `rgb(255 255 255 / 0.12)`)
- Safe-area bottom toujours portée par `.q-bottom-sheet__panel` (le footer se
  cale au-dessus) ; pas d'inset top (sheet ancré en bas)
- Modifier `no-padding` sur TOUTES les barres (dialog + bottom sheet header/
  footer) : `.q-{dialog,bottom-sheet}__{header,footer}--no-padding .q-toolbar
{ padding: 0 }` ; `QFooter` : `.q-footer--no-padding { padding: 4px 0 }` +
  safe-area re-déclarées (ne JAMAIS zéroter les insets) (2026-08-31)
- Docs `bottom-sheet.vue` : notes header/footer à jour. Build ✅.

## Icônes : @iconify/vue plutôt que @lucide/vue — 2026-08-28

Toutes les icônes passent par **Iconify** (300 000+ icônes, SVG à la demande).
Les props d'icônes publiques sont des **strings** (noms Iconify `lucide:…`) —
aligné sur l'API Quasar où `icon` est une chaîne. `@lucide/vue` supprimé du projet
(le crash accordéon `useLucideProps` est éliminé par construction).

## QSyntax : Shiki v3 avec moteur JavaScript — 2026-08-28

Choix du moteur **JS** (`createJavaScriptRegexEngine`) plutôt que WASM : zéro
configuration (pas de fetch wasm, pas de MIME), rendu client-side. La doc étant
`ssr: false`, pas besoin du rendu SSR des blocs de code.

## Docs : pages statiques par composant + familles groupées — 2026-08-28

- Un fichier `.vue` par composant/famille dans `docs/app/pages/docs/components/`
  (généré par `scripts/gen-menu.ts`), éditable à la main
- **Familles** (Accordion, Bottom Sheet, Bubble, Card, Carousel, Dialog,
  Message Scroller, Nav Menu, Sidebar) : une seule entrée de menu + une page qui
  documente toutes les parties — les sous-composants (Trigger, Content…) n'ont pas
  d'entrée séparée
- Menu : Getting Started (guides) + Components + Plugins API

## Module @dnax/ui : sous-chemin runtime — 2026-08-28

Ajout de `"./runtime": "./index.ts"` aux exports du package : l'app docs importe
`@dnax/ui/runtime` (Nuxt interdit l'import direct de l'entrée de module depuis le
code de l'app).

## QConfigProvider : mode dark intégré au thème — 2026-08-28

Le mode `light|dark|system` fait partie de `QTheme` (pas de prop `dark` séparée).
`system` par défaut. La classe `.dark` est posée sur `<html>` (global) pour couvrir
les overlays téléportés.

## QSidebar : props height/maxHeight/style — 2026-08-28

Ajout de `height`, `maxHeight` et `style` (le composant a deux racines → les attrs
class/style ne passent pas en multi-racines, il faut des props explicites).

## QCollapse : iconLeft / iconRight — 2026-08-28

L'ancienne prop `icon` (gauche) renommée `iconLeft` + nouvelle prop `iconRight`
(avant le chevron). Aucune utilisation externe de `icon` → renommage sans casse.

## ddocs — titres des sections API — 2026-09-10

Dans les pages MDC de `ddocs/content/docs/4.components/` :

- Page **mono-composant** : la section finale est `## API` + `<DnaxApi name="QXxx" />`
  (on normalise, même si la source historique titrait `## QXxx API`) — aligné sur
  l'exemplaire canonique `btn.md`.
- Page **famille** (plusieurs `docs-api`) : une section `## <Part>` par composant
  (titre repris de la source) + `<DnaxApi name="…" />`, avec un sous-titre `### API`
  quand la source en avait un sous chaque partie (bottom-sheet, breadcrumbs).

Batch converti le 2026-09-10 : back-top, badge, bar, board, bottom-sheet, breadcrumbs
(6 pages + composants de démo `DnaxDemoBackTop/Badge/Bar/Board/BottomSheet/Breadcrumbs.vue`).

## ddocs — balises childless en syntaxe MDC inline — 2026-09-10

Sur demande explicite, les composants sans enfant des pages MDC s'écrivent en
**syntaxe MDC inline** (idiomatique, cf. CONVERSION.md) plutôt qu'en balise kebab
explicite :

- `:dnax-api{name="QMarquee"}` (jamais `<dnax-api … />`)
- `:dnax-demo-marquee{demo="basic"}` (jamais `<dnax-demo-marquee … />`)

Le balisage avec enfants/slots garde la balise kebab explicite
(`<q-marquee …></q-marquee>`). Vérif : parseur `createMarkdownParser` de
`@nuxtjs/mdc/runtime` — dans un `::code-preview`, le nœud `template v-slot:code`
doit être **frère** du composant de démo.

## ddocs — composant de démo pour démos sans état — 2026-09-10

Un composant `DnaxDemo<Page>.vue` est créé même quand la démo n'a **pas d'état**
lorsque (a) le markup live contient un **binding** non évaluable en MDC
(`:text="NEWS"`, `:src="img1"`, `:height="300"`) ou (b) il faut des **styles
scoped** page-spécifiques (`.demo-nav`, `.demo-scroller`, `.demo-parallax`…)
impossibles à poser en Markdown sans éditer `app/assets/css/main.css`.

Batch converti le 2026-09-10 : marquee, message-scroller, nav-menu, pagination,
parallax, pull-to-refresh (6 pages + `DnaxDemoMarquee/MessageScroller/NavMenu/Pagination/Parallax/PullToRefresh.vue`).
Cas particulier : dans `pull-to-refresh.vue`, `usageBasic` embarque déjà son
`<script setup>` ; le `#code` MDC recompose l'SFC à partir de `scriptBasic` +
template pour éviter un double bloc script.

## docd — second site de doc, sur le layer Docd (UI Thing) — 2026-09-10

Un **second site de documentation** rend le même contenu que `ddocs/` avec un
autre thème : `docd/`, basé sur le layer Nuxt **Docd** (`@baybreezy/docd`,
s'appuie sur Nuxt Content + UI Thing, cf. https://docd.uithing.com).

- **Contenu généré** : `docd/content/docs/**` est produit depuis
  `ddocs/content/**` par `docd/scripts/port-from-ddocs.mjs` (idempotent, repart
  d'une arborescence propre). Seuls `docd/content/index.md` (landing
  `::landing-hero`) et `docd/content/docs/index.md` (hub) sont écrits à la main.
- **Réécritures** : `::dnax-demo` → `::prose-show-case` (bloc Preview/Code natif
  de Docd, **Preview actif par défaut**), `::note` →
  `::prose-callout{variant="note"}`, `i-lucide-x` → `lucide:x`, `2.essentials`
  ignoré. Tout le reste (frontmatter, prose, `#code`, `<dnax-api>`,
  `<dnax-demo-*>` explicites **et** inline `:dnax-api{}` / `:dnax-demo-*{}`) est
  copié **tel quel**.
- **API** : on réutilise nos `<DnaxApi>` / `<DnaxPropsTable>` (identiques à
  `ddocs/`) alimentés par `scripts/dnax-ui-meta.ts` → le mécanisme natif
  `componentApi` du layer Docd n'est **pas** utilisé (il exigerait des chemins de
  composants sous `rootDir`).
- **Monorepo** : `docd/` ajouté aux workspaces racine, `@dnax/ui: workspace:*`
  (les sources `packages/ui` sont utilisées, pas le paquet npm publié).
- **Contrat complet** : `docd/CONVERSION.md`.

Vérification : `cd docd && bun run generate` → **443 routes prérendues**, 0 `[500]`
ni `[404]`, `llms.txt` + `llms-full.txt` générés, aucune balise `dnax-*`/`prose-*`
non résolue dans le HTML, tables d'API présentes dès le prerender.

## QBtnActions/QBtnDropdown/QBtnGroup : `stretch` = racine pleine largeur — 2026-09-10

`filename: packages/ui/styles/main.css`, `packages/ui/components/QBtnActions.vue`

**Convention** : `stretch` signifie « 100 % de la largeur du conteneur », à tous les
niveaux de la famille bouton :

- `QBtn` → `.q-btn--stretch { width: 100%; align-self: stretch }` (inchangé) ;
- `QBtnActions` / `QBtnDropdown` → classe racine `q-btn-actions--stretch` posée par
  QBtnActions quand `stretch` est vrai (QBtnDropdown ne fait que transmettre) →
  `.q-btn-actions--stretch { width: 100% }` ;
- `QBtnGroup` → `.q-btn-group--stretch { width: 100% }` (les boutons se partagent la
  largeur via `flex: 1 1 auto`, règle déjà présente).

Même schéma que `QTabs` (`.q-tabs--stretch { width: 100% }`). Conséquence : le
contournement consommateur `class="w-full"` n'est plus nécessaire.

Docs mises à jour (site `docd/`) : `btn-dropdown` (démo « Full-width trigger » dans un
conteneur `.pos-full` + note), `btn-actions` (nouvelle section `## Stretch`),
`btn-group` (`## Stretch` reformulé). Vérif : `cd docd && bun run generate` →
`q-btn-actions--stretch` / `q-btn-group--stretch` + `q-btn--stretch` dans le HTML et
règles `width:100%` dans le CSS ; `bun test packages/ui/lib` → 41/41.

## v-ripple — directive onde « material ripple » — 2026-09-10

`filename: packages/ui/lib/ripple.ts`, `packages/ui/module.ts`, `packages/ui/styles/main.css`

Nouvelle directive globale **`v-ripple`**, parité Quasar
(https://quasar.dev/vue-directives/material-ripple).

- **API** : valeur `Boolean | Object` (`false` désactive), argument couleur
  (`v-ripple:primary`), modifiers `.center` / `.early` / `.stop`, options
  `{ early, stop, center, color, keyCodes }`. Défauts repris de Quasar sauf
  `keyCodes` : `[13, 32]` (Entrée + Espace) au lieu de `13` seul.
- **Couleur** : `colorValue()` de `lib/colors.ts` → token dnax.ui = `var(--token)`,
  sinon couleur CSS passée telle quelle ; défaut = `currentColor` (donc la couleur
  du label sur un QBtn plein).
- **Géométrie** : diamètre = diagonale de l'hôte (`hypot(w, h)`), départ au point
  d'interaction (ou centre), transform final centré → l'onde couvre toujours tout
  l'élément (reprise de l'algo Quasar, animations CSS `.q-ripple__inner--enter` /
  `--leave`).
- **Hôte** : conteneur `.q-ripple` injecté (`position: absolute`, 100 %×100 %,
  `overflow: hidden`, `border-radius: inherit`) → le consommateur n'a PAS besoin de
  `overflow: hidden` ; en revanche si `position` calculée vaut `static`, la
  directive pose `position: relative` et **restaure** la valeur inline au
  démontage.
- **Enregistrement** : export `vRipple` (+ types `RippleOptions`, `RippleValue`)
  ajouté aux `manualExports` de `scripts/generate-exports.ts` (sinon perdu à la
  prochaine régénération de `index.ts`) et au plugin UNIVERSEL
  `dnax-ui-directives.mjs` de `module.ts` (`directive("ripple", vRipple)`).
- **Docs** : `docd/content/docs/6.directives/ripple.md` + démo
  `docd/app/components/demos/DnaxDemoRipple.vue` (4 démos : basic, position,
  color, options). Cf. l'entrée `knowledges` « ajouter une directive ».
- Vérif : `cd docd && bun run generate` → page
  `/docs/directives/ripple` prérendue, 0 erreur ; le bundle expose
  `vueApp.directive("ripple", Nu)` et la démo compile en
  `resolveDirective("ripple")` + `withDirectives`.

## QBtnActions/QBtnDropdown : prop `fit` (panneau ≥ largeur du déclencheur) — 2026-09-10

`filename: packages/ui/components/QBtnActions.vue` (+ `QBtnDropdown.vue`)

Le panneau pouvait être plus étroit que son déclencheur (cas d'un bouton
`stretch` / pleine largeur). Nouvelle prop **`fit`**, nom repris de Quasar
`QMenu.fit` (« Allows the menu to match **at least** the full width of its
target ») : le nom `popup` (suggéré) a été écarté — il dit ce qu'est l'élément
(tout est « popup » ici) et non ce qu'il fait, alors que `fit` complète le
vocabulaire Quasar déjà utilisé (`position`, `offset`, `menu-width`, `align`).

- **Défaut `true`** (demandé) — divergence assumée avec Quasar (défaut `false`) :
  un menu plus étroit que son bouton est visuellement cassé.
- **Sémantique = plancher, pas largeur exacte** : `min-width: max(menu-width,
largeurMesuréeDuDéclencheur)`. Le `max()` est calculé **par le CSS** (pas de
  parsing de `menu-width`, qui peut rester `"16rem"` / `"40%"`) ; un item plus
  large peut donc encore élargir le panneau (pas de troncature de libellé).
  Pour une largeur strictement égale il faudrait un mode dédié (`fit="exact"`)
  qui poserait aussi un `max-width` — non retenu par défaut.
- **Mesure** : `triggerWidth` est rafraîchi dans `placePanel()` (donc à
  l'ouverture ET sur resize/scroll via le tracking `position: fixed` déjà en
  place) ; `fit: false` restaure l'ancien comportement (`menu-width` seul).
- Docs : `btn-dropdown.md` → nouvelle section « Panel width — `fit` » + démo
  `demo="fit"` (deux déclencheurs `stretch` côte à côte, `fit` par défaut vs
  `:fit="false"`) ; `btn-actions.md` → mention dans la section `## Stretch` et
  dans la liste des options du panneau.
- Vérif : `cd docd && bun run generate` → 0 erreur ; `fit` présent dans la table
  d'API ; logique compilée relue (`minWidth = menuWidth ? max(menuWidth,
Npx) : Npx`). L'effet visuel (panneau ouvert) n'est pas vérifiable au
  prerender — la démo est le contrôle.

## QBtnActions/QBtnDropdown : `content-class` / `content-style` — 2026-09-10

`filename: packages/ui/components/QBtnActions.vue` (+ `QBtnDropdown.vue`)

Le panneau du menu est **téléporté dans `<body>`** et rendu par le moteur partagé
`QBtnActions` : impossible de le cibler depuis le composant consommateur (ni par
`class` — qui va sur le déclencheur — ni par les styles scoped, car l'élément porte
le scope id du moteur, pas celui de l'appelant). D'où deux props reprises de Quasar
`QBtnDropdown` (desc : « Class/Style definitions to be attributed to the menu ») :

- `contentClass?: string` (défaut `""`) — fusionnée avec `cn("q-btn-actions__panel",
props.contentClass)` (`cn` = clsx + tailwind-merge : une classe Tailwind du
  consommateur prime sur celle du moteur) ;
- `contentStyle?: StyleValue` (défaut `""`) — appliquée **APRÈS** le style calculé :
  `:style="[panelStyle, contentStyle]"` → elle peut donc surcharger `top`/`left`/
  `transform`/`min-width`, ce qui est la façon de forcer une **largeur exacte**
  (`content-style="min-width: 420px; max-width: 420px"`) sans ajouter un mode
  `fit="exact"`.

Conventions reprises de `QDialog.vue` (`contentClass` string + `contentStyle:
StyleValue`, `import type { StyleValue } from "vue"`). Les deux props sont
transmises par `QBtnDropdown` (déclarées, donc pas de fall-through d'attribut).
Docs : `btn-dropdown.md` → section « Panel classes & styles » + démo
`demo="content"` ; `btn-actions.md` → mention dans la liste des options du panneau.
Vérif : compile relue (`class: normalizeClass(panelClasses.value)`, `style:
normalizeStyle([panelStyle.value, contentStyle])`), `contentClass`/`contentStyle`
présents dans les tables d'API, 6 démos sur la page dropdown, `bun test
packages/ui/lib` → 41/41.

## QSelect mode inline : direction (haut/bas), écart adaptatif et hauteur bornée — 2026-09-10

`filename: packages/ui/components/QSelect.vue` (+ `styles/main.css`)

En mode `inline`, le popup était **toujours** sous le champ (`position: absolute;
top: calc(100% + 4px)`, `max-height: 240px` figés en CSS) → il pouvait dépasser le
bord bas de la fenêtre sur un champ en bas de page. Désormais le placement est
calculé à l'ouverture (**et** sur `resize` / `scroll` tant qu'il est ouvert) :

- **Direction** : sous le champ si l'espace bas ≥ `POPUP_MIN_SPACE` (96px) **ou**
  s'il est plus grand qu'au-dessus ; sinon bascule au-dessus (`popupDirection`).
- **Écart adaptatif** : `gap = clamp(0, offset, available - POPUP_MIN_SPACE)` (la
  constante `POPUP_GAP (4)` a depuis été remplacée par la prop `offset`, passée de
  4 à **8** par défaut — voir plus bas)
  → l'écart se réduit (jusqu'à 0) quand la place manque, au profit de la liste.
- **Hauteur** : `max-height = clamp(0, available - gap, POPUP_MAX_HEIGHT (240))`.
  Le plafond historique de 240px est conservé, mais l'espace réellement disponible
  prime → jamais de débordement, la liste scrolle à l'intérieur.
- **Animation** : `--up` (classe `q-select__popup--up`) rejoue `q-popup-in-up`
  (entrée depuis le bas) au lieu de `q-popup-in`.
- **Seam** : `inlineOptions.style` est appliqué **après** le style calculé
  (`:style="[popupStyle, inlineOptions?.style]"`) → le consommateur peut épingler
  librement (`maxHeight`, `top`/`bottom`) sans nouveau prop.

**Alternative écartée** : mesurer la hauteur réelle du popup après rendu puis
flipper. Plus « juste » mais impose un double rendu (le popup est monté avec une
animation d'entrée) → saut visuel. Le seuil déterministe (96px) est prévisible et
sans flash ; la mesure du contenu n'est pas nécessaire puisque `max-height` est de
toute façon borné à la place disponible.

Docs : `select.md` → section « Inline popup placement » (tableau des cas + exemple
`inline-options.style`). Vérif : `cd docd && bun run generate` → 0 erreur ; CSS
`.q-select__popup--up` + `@keyframes q-popup-in-up` dans le bundle ; logique
compilée relue (`below >= 96 || below >= above`, `gap = max(0, min(4, available -
96))`, `maxHeight = max(0, min(240, available - gap))`).

**Correctif suivant (même jour) — popup « trop loin du champ »** : le décalage ne
venait PAS du gap (4px) mais de **l'ancre**. Le popup était ancré au bas de la
**racine** `.q-select` (`top: calc(100% + 4px)`), or `.q-field__bottom` est
**toujours rendu** et réserve ~24px même vide (`min-height: 20px` +
`padding: 4px 12px 0`) → distance réelle ≈ 28px. Réduire le gap n'aurait rien
réglé (26px). Correctif : l'ancre est le **`.q-field__control`** quand aucun
hint/erreur n'est affiché, sinon la racine (pour ne pas recouvrir le texte) :
`anchor = (!el.querySelector(".q-field__hint, .q-field__error") && control ?
control : el).getBoundingClientRect()`. La position est alors posée en **px
relatifs à la racine** (`popupTop = anchor.bottom - rect.top + gap`,
`popupBottom = rect.bottom - anchor.top + gap`) au lieu de `calc(100% + gap)` ;
`popupTop`/`popupBottom` sont `null` avant mesure → repli sur `calc(100% + 4px)`.
Gap conservé à 4px (standard) : la distance passe de ~28px à 4px.

Reste à faire (non demandé) : `QAutocomplete` a le même popup inline
(`.q-autocomplete__popup`, même `q-popup-in`) et n'a pas encore ce traitement —
il a donc le même décalage de ~28px.

## QSelect : les 3 modes (inline / modal / sheet) documentés et démoés — 2026-09-10

`filename: docd/content/docs/4.components/select.md`, `docd/app/components/demos/DnaxDemoSelect.vue`

`QSelect` supportait déjà `mode="inline" | "modal" | "sheet" | "dialog"` **côté
composant**, mais sa page de doc ne **démontrait** aucun mode (contrairement à
`autocomplete.md` qui a une section « Sheet & modal modes » + démo `panel`).

- Démo `demo="panel"` ajoutée à `DnaxDemoSelect.vue` : un `q-select` (options
  primitives `['inline','modal','sheet']`, outlined, dense) sert de sélecteur de
  mode, puis un `q-select` « Country » avec `emit-value`, `use-search`,
  `:sheet-options="{ width: '100%', searchPlaceholder: … }"` et
  `:modal-options="{ height: '360px' }"` ; styles scoped `.demo-select-panel`
  (`min-height: 320px`, comme la démo autocomplete, pour que le popup inline ne
  soit pas coupé).
- Section `## Modes — inline, modal, sheet` dans `select.md` (avant « Inline
  popup placement ») : prose (rôle du panneau, titre = `label` du champ, fermeture
  backdrop / × / Esc / retour navigateur, `dialog` = plein écran) + `#code`
  complet. `dialog` est cité en prose mais pas dans le sélecteur de la démo (évite
  un plein écran dans l'aperçu).
- À noter : `QSelectModeOptions` n'a **pas** de `title` (contrairement à
  `QAutocompleteModeOptions`) — le titre du panneau vient du `label` du champ.
- Vérif : `cd docd && bun run generate` → 0 erreur ; DOM relu : 6 démos sur la
  page (5 `demo-field` + 1 `demo-select-panel`), sélecteur de mode affichant
  « inline », `q-field__bottom` rendu, `<teleport>` en place.

## QSelect : `offset` + `position` (géométrie du popup inline) — 2026-09-10

`filename: packages/ui/components/QSelect.vue`

L'écart entre le champ et le popup inline était la constante `POPUP_GAP = 4`
(non configurable). Nom repris de notre propre famille `QBtnActions` /
`QBtnDropdown` (`offset`, en px) plutôt que de Quasar : `QSelect.json` n'expose
**aucun** prop d'offset (seul `menu-shrink` existe côté menu).

- Prop **`offset?: number`** (défaut **`8`**, ramené de `4` le même jour sur demande)
  - **`QSelectModeOptions.offset`** pour la
    surcharge par mode (`inline-options="{ offset: 8 }"`), via
    `popupOffset = computed(() => modeOptions?.offset ?? props.offset)`.
- La constante `POPUP_GAP` est **supprimée** (une seule source de vérité : le
  défaut de la prop) ; `popupOffset` sert au calcul du gap, au `popupTop`/
  `popupBottom` et au repli CSS (`calc(100% + Npx)`).
- L'écart reste un **point de départ** : il est borné par
  `clamp(0, offset, available - 96)`, donc il se réduit près d'un bord de fenêtre.
  `0` colle le popup au champ.
- **Doc corrigée** : l'exemple de `select.md` qui épinglait la position via
  `inline-options.style: { top: 'calc(100% + 2px)' }` était devenu **faux** depuis
  le passage à une position calculée en **px** (il réintroduisait l'ancre sur la
  racine, donc les ~28px). Remplacé par `offset` + note « le style passe après le
  style calculé, mais la position est en px : utilisez `offset` ».
- Démo `demo="offset"` ajoutée à `DnaxDemoSelect.vue` (3 champs : `offset 0`,
  `offset 8 (default)`, `offset 16`) + sous-section `### Offset` dans `select.md`.
  Le défaut de `offset` (8px) est aussi celui du repli CSS
  `.q-select__popup { top: calc(100% + 8px) }` — garder les deux alignés.
- Vérif : `cd docd && bun run generate` → 0 erreur ; 7 démos sur la page ;
  `offset` présent dans la table d'API ; logique compilée relue
  (`popupOffset = modeOptions?.offset ?? props.offset`) ; `diagnostics` sur
  `QSelect.vue` → 0 erreur / 0 warning ; `bun test packages/ui/lib` → 41/41.

### `position` — direction forcée (vocabulaire `DropdownPosition`) — 2026-09-10

Ajout de **`position?: SelectPopupPosition`** (défaut `"auto"`) +
**`QSelectModeOptions.position`** (`inline-options="{ position: 'top' }"`), résolu
par `popupPlacement = modeOptions?.position ?? props.position`. Type exporté depuis
le bloc `<script lang="ts">` de `QSelect.vue` :

```ts
export type SelectPopupPosition =
  | "auto"
  | "bottom"
  | "bottom-start"
  | "bottom-end"
  | "top"
  | "top-start"
  | "top-end";
```

- Même vocabulaire que `DropdownPosition` (QBtnActions) **moins les placements
  latéraux** (`left`/`right`/`left-end`…) : un popup de sélection s'ouvre toujours
  au-dessus ou au-dessous de son champ.
- `auto` = comportement précédent (bascule selon la place). `top`/`bottom`
  **forcent** le côté : `down = !placement.startsWith("top")`, donc **pas de
  bascule** ; si la place manque, c'est le `max-height` qui se réduit (la liste
  scrolle) — un côté forcé ne se retourne jamais.
- Suffixes `-start` / `-end` = **ancre horizontale**. Le popup garde par défaut la
  largeur du champ (`width: 100%`), donc `-start`/`-end` sont alors sans effet
  visible ; ils deviennent utiles dès qu'on donne une largeur au popup
  (`inline-options.width`, jusqu'ici **ignoré** pour le mode inline — corrigé au
  passage) : `left: 0` (start) ou `right: 0` (end).
- Un `watch([popupPlacement, popupOffset], onPopupViewportChange)` repositionne le
  popup immédiatement si la valeur change pendant qu'il est ouvert.
- Docs : `select.md` → sous-section `### Direction` (tableau des valeurs + démo
  `demo="direction"` avec sélecteur de placement et `inline-options.width: '240px'`
  pour rendre l'ancrage visible).
- Vérif : `cd docd && bun run generate` → 0 erreur ; 8 démos sur la page
  (`demo-field` ×5, `demo-select-panel` ×2, `demo-select-offset` ×1) ; `position`
  dans la table d'API ; logique compilée relue (`placement === "auto" ? (below >=
96 || below >= above) : !placement.startsWith("top")`).

## QTable : réordonnancement des lignes (`reorderableRows`) — 2026-09-10

`filename: packages/ui/components/QTable.vue` (+ `styles/main.css`)

Nouvelle prop **`reorderableRows`** : une gouttière (28px) apparaît à gauche, avec une
poignée à glisser. Le déplacement **agit sur `rows`** → émet `update:rows`
(compatible `v-model:rows`, convention déjà utilisée par `QSpreadsheet`) **et**
`row-reorder` (`{ rows, row, from, to }`, indices **source**).

- **Identité d'objet, pas de clé** : `sourceIndexOf(row) = props.rows.indexOf(row)`.
  `sortedRows` (`[...rows].sort`) et `pagedRows` (`slice`) conservent les mêmes
  références → le déplacement marche sans `rowKey` unique, sous tri, avec
  pagination et en virtual scroll. La cible est la ligne survolée : insertion
  **avant** ou **après** selon la moitié haute/basse (`dropTargetAt`).
- **Drag & drop** : `pointerdown` sur la poignée → `elementFromPoint` +
  `closest("tr[data-qrow]")` (les `<tr>` portent `:data-qrow="index visible"`).
  Indicateurs : `.q-table__row--dragging` (source) et `--drop-before` /
  `--drop-after` (ligne d'insertion en `box-shadow: inset`). `touch-action: none`
  sur la poignée pour que le geste ne devienne pas un scroll tactile.
- **Clavier** : `@keydown.alt.up` / `.alt.down` sur la poignée → `nudgeRow(±1)`
  (le handle est un `<button>` avec `title` + `aria-label`).
- **Colonne épinglée** : la gouttière est posée AVANT la colonne de sélection, donc
  `pinnedLeftOffset = gutterW + (selection ? 36 : 0)`, la colonne de sélection
  reçoit `selectionPinnedStyle` (`left: gutterW`) et `colspan` inclut la gouttière.
- **API exposée** : `reorderRows(from, to)` (indices source) via `defineExpose` —
  pour des boutons « monter / descendre ».
- **Fix attenant** : le `<thead>` n'avait pas de `<th>` pour `selection="single"` →
  en-tête décalé d'une colonne ; ajouté (même classes + `selectionPinnedStyle`).
- Docs : `table.md` → section `### Reorderable rows` + démo `demo="reorder"`
  (`DnaxDemoTable.vue`, tableau `rows` PROPRE à la démo pour ne pas perturber les
  autres variantes) ; `reorderableRows` + `update:rows` / `row-reorder` visibles
  dans les tables d'API.
- Vérif : `cd docd && bun run generate` → 0 erreur ; DOM relu (en-tête : `th`
  gouttière puis colonnes ; lignes : `tr[data-qrow]` + `td` poignée + cellules) ;
  handlers compilés relus (`withKeys(withModifiers(fn, ["alt","prevent","stop"]),
["up"|"down"])`) ; `diagnostics` sur `QTable.vue` → 0 erreur / 0 warning ;
  `bun test packages/ui/lib` → 41/41.

## QSpreadsheet : clé de ligne `_key` injectée automatiquement — 2026-09-10

`filename: packages/ui/components/QSpreadsheet.vue`

Chaque ligne reçoit une propriété **`_key`** (uuid) si elle n'en a pas : identité
stable à travers tri, filtre, réorganisation, édition (toutes ces opérations
passent par des copies `{ ...row }`), snapshots undo/redo et aller-retour
`toJSON()` → `loadDocument()` (les clés exportées sont réutilisées telles quelles).

- **`ROW_KEY = "_key"`** + `newRowKey()` (`globalThis.crypto.randomUUID()` si
  disponible — https/localhost — sinon repli `row-<base36>-<random>` pour le SSR ou
  un http non sécurisé) + `ensureRowKeys(rows)` (mutatif : injecte `_key` uniquement
  si elle est absente — `undefined` / `null` / `""` — et **conserve toute valeur déjà
  présente**, même un nombre ou un identifiant métier ; aucun dédoublonnage).
- **Points d'entrée couverts** : watcher de `props.rows` (avant la copie interne →
  parent ET état partagent les mêmes clés, sans emit supplémentaire),
  `loadSheetIntoEngine` (donc `sheets` + `loadDocument`), `importCsv`, et
  `blankRow()` (donc `addRow` / `insertRowAt` / nouvelle feuille via la toolbar).
  Les autres `state.value = …` sont dérivés de lignes déjà clées (spread/copie).
- **Hors export** : CSV (`getCsv`) et presse-papiers (`copySelection`/`pasteValues`)
  n'itèrent que sur les colonnes déclarées → `_key` n'y apparaît jamais ; en
  revanche `buildDocument` sérialise les lignes telles quelles, donc `_key` est dans
  le JSON exporté (voulu : identité stable après rechargement).
- **SSR/hydratation** : l'injection tourne aussi côté serveur → clefs différentes
  entre SSR et client. Sans impact sur le rendu du tableur, mais si le consommateur
  **affiche** une `_key`, il doit l'entourer d'un `<ClientOnly>` (fait dans la démo
  `inline` de `DnaxDemoSpreadsheet.vue`) sous peine d'écart d'hydratation.
- Docs : `spreadsheet.md` → sous-section `#### Row key — _key` dans « Rows — how
  values are stored » + ligne « Injected row key » dans la démo `inline` (sous
  `ClientOnly`).
- Vérif : `cd docd && bun run generate` → 0 erreur ; logique compilée relue
  (`lr="_key"`, `ur()` → `randomUUID` sinon repli, `dr(e)` → injecte si absent,
  `watch(props.rows)` → `dr(e)` puis copie) ; aucun `_key` injecté dans le HTML
  prérendu (seuls le `buildId` de Nuxt et l'exemple de la doc contiennent un uuid) ;
  `diagnostics` sur `QSpreadsheet.vue` → 0 erreur / 0 warning ; `bun test
packages/ui/lib` → 41/41.

## QSpreadsheet : badge « + » sur les icônes d'ajout de ligne / colonne — 2026-09-10

`filename: packages/ui/components/QSpreadsheet.vue`, `packages/ui/styles/main.css`

**Retour** : `lucide:rows-3` seul (bouton « Add row » de la toolbar) n'est pas
parlant — il se lit comme « des lignes existantes », pas comme « ajouter une
ligne ».

**Choix** : garder les glyphes `rows-3` / `columns-3` (ils donnent l'**axe**) et
ajouter un **badge `plus`** en bas à droite (il donne l'**action**) — plutôt que de
changer d'icône, car les candidats Lucide sont trompeurs :

- `table-rows-split` / `table-columns-split` = icônes Lucide de **scission** d'une
  ligne/colonne (action d'éditeur) → sémantique fausse ;
- `between-horizontal-end` / `between-vertical-end` = famille « espacement » (deux
  blocs + un écart + flèche d'espacement) → se lit comme un réglage de marge ;
- `list-plus` = « ajouter un item de liste » (pas de pendant vertical) ;
- `grid-2x2-plus` = ajout générique (ne distingue pas ligne / colonne) ;
- `arrow-down-to-line` / `arrow-right-to-line` = « insérer une ligne en dessous /
  à droite » (fidèle au comportement `addRow()` / `addColumn()` qui ajoutent en
  fin) mais ne dit pas _quoi_ on ajoute.

**Implémentation** : un second `<Icon :icon="icons.plus"
class="q-spreadsheet__tool-badge">` dans les deux boutons ;
`.q-spreadsheet__tool { position: relative }` et
`.q-spreadsheet__tool .q-spreadsheet__tool-badge { position: absolute; right/bottom:
1px; font-size: 11px; padding: 1px; border-radius: 50%; background:
var(--q-spreadsheet-bg, #fff); color: var(--primary); box-shadow: 0 0 0 1px
var(--q-spreadsheet-border) }`. ⚠️ La règle doit venir **après**
`.q-spreadsheet__tool .iconify { font-size: 17px }` (même spécificité `0,2,0` →
l'ordre dans le fichier tranche). `background: var(--q-spreadsheet-bg)` couvre le
clair (`#fff`) et le sombre (`var(--card)`, redéfini par `.q-spreadsheet--dark` et
`.dark .q-spreadsheet`).

Vérif : `bun run generate` → 0 erreur ; 2 `<svg>` par bouton d'ajout (glyphe +
badge) et 26 badges sur la page démo ; CSS du bundle relu. Les boutons de
SUPPRESSION (`minus` / `x`) n'ont pas été touchés (hors demande).

## Fermeture au clic extérieur : listeners en phase de CAPTURE — 2026-09-10

`filename: packages/ui/components/{QBtnActions,QSelect,QAutocomplete,QDatePicker,QCountryPicker,QNavMenu,QFab,QSwipeCell,QSpreadsheet,QTiptap (supprimé le 2026-09-28)}.vue`

Demande : « si on clique outside le popup ou le bouton ça doit fermer » pour
`q-btn-actions` / `q-btn-dropdown`, `q-select`, `q-autocomplete`, `q-date-picker`
(inline). Ces composants avaient **déjà** le listener `document.addEventListener(
"mousedown", …)` : le problème était ailleurs (cf. warnings « Popup qui ne se ferme
pas au clic extérieur » → `@mousedown.stop` sur `.q-dialog__content`).

Décision : **tous les listeners « extérieur → fermer » passent en phase de capture**
(3ᵉ argument `true`, add ET remove) : la capture descend de `window` vers la cible
avant les `stopPropagation` de la bulle, donc la fermeture fonctionne aussi dans un
`<q-dialog>`, un `QDataGrid`, un éditeur, etc. Les listeners clavier restent en bulle.

Ops concernés (de nature identique, traités en un lot) : `QBtnActions` (→
`QBtnDropdown`), `QSelect`, `QAutocomplete`, `QDatePicker`, `QCountryPicker`,
`QNavMenu`, `QFab`, `QSwipeCell`, `QSpreadsheet` (menu contextuel / filtre /
suggestions) et `QTiptap` (supprimé le 2026-09-28 ; palette de couleurs).

Vérif : `bun run generate` → 0 erreur ; `diagnostics` projet → 0 erreur /
0 warning ; `bun test packages/ui/lib` → 41/41. Le comportement (fermeture) se
vérifie à la souris, pas au prerender.

## `QSpreadsheetCellOption.label` accepte les nombres — 2026-09-10

`filename: packages/ui/components/QSpreadsheet.vue`

Le type déclarait `label: string` alors que le runtime doit accepter un nombre :
`options: [{ value: 1, label: 1 }]` (note, niveau, priorité…) est un usage courant,
et c'est exactement ce qui a produit les deux crashes `.trim()` / `toLowerCase()`
(cf. warnings). Le linter l'a confirmé : la démo `rating` (labels numériques),
ajoutée comme garde-fou, remontait « Type 'number' is not assignable to type
'string' ».

**Décision** : élargir à `label: string | number` (API publique) et normaliser côté
composant — **toutes** les lectures de `opt.label` passent par `String(...)`
(`cellTitle`, `cellContent` via `cellText`, `badgeOf`, `copySelection`, `findTextOf`,
`filterValueItems`, `sortByColumn`, `selectOptions`, `coerceValue`, `pickOption`,
`startEdit`). L'alternative (interdire les labels numériques et forcer
`String(o.value)`) a été écartée : elle aurait cassé des usages légitimes et
contraint le consommateur à normaliser lui-même.

Vérif : `diagnostics` → 0 erreur / 0 warning ; colonne `Rating` rendue dans la démo ;
`bun run generate` → 0 erreur.

## Démo Nav Menu : sous-menu « Charts » (Line / Bar) — 2026-09-10

`filename: docd/app/components/demos/DnaxDemoNavMenu.vue`, `docd/content/docs/4.components/nav-menu.md`

Demande : « un menu Charts avec un sous-menu Line, Bar ». Le seul pattern du repo qui
fait **menu + sous-menu** est `q-nav-menu` : `<q-nav-menu-trigger>` = le groupe (avec
`name` unique, `label`, `icon`), `<q-nav-menu-content>` = le panneau déroulant,
`<q-nav-menu-item>` = une entrée (`label`, `icon`, `active`). Ajouté à la démo
`dropdowns` (trigger `name="charts"`, `icon="lucide:chart-line"`, items `Line` et
`Bar`, entre `Products` et `Resources`) + au `#code` de la page avec un commentaire
expliquant le mapping trigger/content.

Alternative écartée : un groupe « Charts » dans la **sidebar** (`q-sidebar-menu`) —
`QSidebarMenuItem` est un simple `<li>` et les démos sidebar sont plates : il n'y a
pas de sous-menu natif (il faudrait une primitive repliable type `q-collapse`).

Vérif : `bun run generate` → 0 erreur ; DOM relu (trigger `Charts` avec son icône +
`content` contenant `Line` puis `Bar`) ; `#code` présent dans `_payload.json` ;
`bun test packages/ui/lib` → 41/41.

**Correction (même jour)** : la demande portait sur la **doc**, pas la démo — « je ne
vois le menu Charts, ça doit venir components ». Section `Charts` créée **dans
Components** :

- `docd/content/docs/4.components/charts/.navigation.yml` (`title: Charts`,
  `icon: lucide:chart-line`) → le groupe apparaît dans la barre latérale **entre
  Carousel et Checkbox** (tri alphabétique du dossier, comme les pages) ;
- `index.md` (page du groupe, route `/docs/components/charts`) + `1.line.md` +
  `2.bar.md` (préfixes numériques → ordre Line puis Bar ; routes
  `/docs/components/charts/{line,bar}`). Pages **minimales** (« Documentation coming
  soon ») : aucun composant de chart créé (consigne explicite : « crée juste le menu
  et laisse comme ça »).
- L'ajout à la démo nav-menu est conservé (inoffensif) — à retirer si besoin.

> **Suivi (2026-09-14)** : cette section imbriquée a été **promue en section de
> premier niveau** (`5.charts/`, routes `/docs/charts/*`) — voir l'entrée
> « Doc : « Charts » promu en section de premier niveau » plus bas.

## QChart : graphique ECharts piloté par des marks « Observable Plot » — 2026-09-14

`filename: packages/ui/components/QChart.vue`, `packages/ui/lib/plot.ts`

Demande : « utilise echart pour faire q-chart avec props marks=[] qui suit les mêmes
API qu'Observable Plot ».

- **`lib/plot.ts`** : fabriques `barY/barX/lineY/lineX/areaY/areaX/dot/ruleY/ruleX/text`
  - namespace `Plot` (`Plot.barY(data, { x, y })`, comme Plot) et `plotToECharts()` qui
    traduit les marks en option ECharts. Canaux : `x/y/x1/x2/y1/y2/fill/stroke/
strokeWidth/opacity/r/title/text/name/z/stack`. Les 3 formes de Plot sont gérées
    (nom de champ, valeurs explicites, fonction d'accès) **plus** l'identité pour les
    données primitives (`Plot.ruleY([0])`). Une chaîne de `fill`/`stroke` est une
    couleur si elle en a l'air, sinon un nom de champ.
- **`QChart.vue`** : props `marks`, `x`, `y`, `height`, `title`, `colors`, `legend`,
  `tooltip` + `options` (fusion ECharts brute en dernier). ECharts est chargé
  **dynamiquement** dans `onMounted` (`echarts/core` + charts/components/renderers,
  `use()` une seule fois) → **rien d'ECharts en SSR** ; le conteneur (hauteur +
  `aria-label`) sort dès le prerender, le canvas arrive à l'hydratation. Tokens CSS
  relus via `getComputedStyle` à chaque rendu + `MutationObserver` sur
  `<html class|data-theme>` → le mode sombre suit ; `ResizeObserver` pour le
  responsive ; instance exposée (`defineExpose({ chart, refresh })`).
- **Choix** : `z` = une série + une entrée de légende par valeur (plutôt qu'un `name`
  par série) ; orientation imposée par la première marque (`barX`/`lineX`/`areaX`
  inversent les axes) ; `stack` → `stack: "total"` ; paires `[catégorie, valeur]`
  (inversées si horizontal) → compatibles axe catégorie **et** axe valeur.
- **ECharts plutôt que Highcharts** : `highcharts-vue` traîne en orphelin dans
  `packages/ui/node_modules` (absent de `package.json` et de `bun.lock`) et Highcharts
  est sous licence CC BY-NC (payant en usage commercial) ; `echarts@^6.1.0` est déclaré
  et sous Apache-2.0.
- Docs : `charts/line` + `charts/bar` remplis (démo `DnaxDemoChart`, `#code`, `## API`).
- Vérif : traducteur testé hors navigateur (`bun .tmp-plot-check.ts`) — line+dot+ruleY :
  séries `line/scatter` + `markLine [{yAxis: 0}]`, axe `category` `["Jan","Feb"]`,
  données `[["Jan",42]]` ; `z` + `stack` : 2 séries empilées `boundaryGap: true`,
  `yMin: 0` ; `barX` : axes inversés (`xAxis: value`, `yAxis: category`) et données
  `[[20,"Jan"]]`. Build docd 0 erreur, `q-chart` + `aria-label` dans le prerender,
  ECharts bundlé en chunks, `diagnostics` 0 erreur, `bun test packages/ui/lib` 41/41.

> **Suivi (même jour)** : l'API `Plot.*` décrite ci-dessus a été **remplacée** par des
> marks littéraux `{ type: 'line', … }` — voir l'entrée « QChart : marks = objets
> littéraux » plus bas.

## Doc : « Charts » promu en section de premier niveau (2026-09-14)

tag: `decisions` — `namespace: dnax.ui` — `worktree: /Volumes/D/PKG/dnax.ui` —
`filename: docd/content/docs/5.charts/`

Demande : « C'est mieux de sortir charts du menu Components et créer un menu spécial
Charts avec ses sous-items Line, Bar, comme pour Styles. »

- Le menu de docd est **piloté par la structure des dossiers** (pas de config de
  navigation) : un dossier de premier niveau sous `docd/content/docs/` = une section
  dans la barre latérale ; le préfixe numérique `N.` donne l'**ordre** et est **retiré
  de la route** ; `.navigation.yml` (`title`, `icon`) fournit titre + icône.
- Move : `4.components/charts/` → **`5.charts/`** (garde son `.navigation.yml`
  `title: Charts` / `icon: lucide:chart-line` et son `index.md`), puis renumérotation
  `5.plugins` → `6.plugins` et `6.directives` → `7.directives` (sans impact sur les
  routes, le préfixe étant ignoré).
- Routes : `/docs/charts`, `/docs/charts/line`, `/docs/charts/bar` (les anciennes
  `/docs/components/charts/*` disparaissent). Liens internes mis à jour dans
  `5.charts/index.md` et `5.charts/2.bar.md`.
- Ordre final de la barre latérale : Getting Started, Layouts, Styles, **Components,
  Charts**, Plugins, Directives.
- Vérif : `bun run generate` → EXIT 0, **459 routes prerendues**, 0 `[404]`/`[500]` ;
  routes `charts{,/line,/bar}` présentes et anciennes absentes du log ; HTML de
  `/docs/charts` relu → entrée `Charts` (icône `chart-line`) entre `Components` et
  `Plugins`.

## QChart : marks = objets littéraux `{ type, … }` (fin de l'API Plot) — 2026-09-14

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/lib/chart.ts`

Demande : « je veux pas de plot dans marks. On doit avoir par exemple `[{type:'line'}]`
et les autres éléments. »

- **Une marque est un objet littéral plat** : `{ type, data, x, y, fill, … }`. Fini
  les fabriques `Plot.lineY(data, { … })` et le namespace `Plot` (supprimés, avec
  `barY/barX/lineY/lineX/areaY/areaX/dot/ruleY/ruleX/text`). Rien à importer pour
  écrire un graphique.
- **`lib/plot.ts` → `lib/chart.ts`** (renommage) : `plotToECharts` →`chartToECharts`,
  types `PlotMark/PlotAxis/PlotChannel/PlotChartConfig` → `QChartMark/QChartAxis/
QChartChannel/QChartConfig` (+ `QChartMarkType`, `QChartOrientation`, `COLOR_TOKENS`).
- **Types de marques** : `line`, `area`, `bar`, `dot`, `text`, `rule` (l'orientation
  n'est plus dans le nom du type). `orientation: 'horizontal'` inverse les axes ; les
  canaux gardent le **même sens** (`x` = abscisse/catégorie, `y` = mesure) — c'était
  l'inverse avant (`barX` attendait la mesure en `x`), d'où un axe catégorie perdu en
  horizontal. `{ type: 'rule', y: [0] }` = repère horizontal, `{ y: … }` absent →
  repère vertical sur `x`.
- **Couleurs** : `COLOR_TOKENS` = `primary secondary accent info positive warning
negative dark`. `QChart` relit ces 8 tokens sur l'élément (`getComputedStyle`) et
  les passe à `chartToECharts({ tokens })` → `stroke: 'primary'` donne la couleur du
  **thème hôte** (avant, la chaîne `'primary'` partait telle quelle dans ECharts,
  qui ne sait pas la résoudre : les couleurs des séries étaient perdues). Repli
  `TOKEN_FALLBACKS` si l'hôte ne définit pas le token.
- **Canal couleur** : ordre de résolution désormais **token → champ de données →
  couleur littérale** (avant : « ressemble à une couleur » → traité comme un nom de
  champ, donc `stroke: 'primary'` renvoyait `undefined` sur des lignes objets).
  Un champ de données donne une couleur **par point**.
- **Vérif** : `chartToECharts` exercé hors navigateur (line+dot+rule, `z`+`stack`,
  horizontal, repli de tokens, couleurs par point, primitives, `text`, `area`) →
  options conformes ; `bun test packages/ui/lib` 41/41 ; build docd EXIT 0.

## QChart : style de l'info-bulle « carte de verre » — 2026-09-14

tag: `decisions` — `filename: packages/ui/lib/chart.ts`

Demande : appliquer un style d'info-bulle translucide (`backgroundColor: rgba(255,
255,255,.7)`, `textStyle #333`, bordure `rgba(0,0,0,.1)`, `border-radius: 3px`,
`backdrop-filter: blur(10px)`, ombre `0 4px 20px rgba(0,0,0,.1)`, `padding: 8px 12px`).

- Le _style_ est repris tel quel via `tooltipStyle(theme)` : `borderWidth: 1`, les
  `extraCssText` (blur + `-webkit-` + radius + shadow + padding), et les couleurs
  fournies en **repli** (`#333`, `rgba(0,0,0,.1)`).
- **Couleurs rendues dépendantes du thème** : fond
  `color-mix(in srgb, var(--card, #ffffff) 70%, transparent)` — `var()` est résolu au
  calcul sur le nœud DOM de la bulle (ECharts écrit la chaîne telle quelle dans
  `style.backgroundColor`), donc le mode sombre suit sans parsing de `oklch()` en JS ;
  bordure = `theme.grid` (`--border`), texte = `theme.text` (`--foreground`).
- **`trigger: 'axis'` conservé** (le snippet proposait `'item'`) : avec plusieurs
  séries / `z`, l'axe montre toutes les séries d'une catégorie. Passer à `'item'` =
  une ligne (`trigger`), ou surcharge complète via la prop `options`.
- Vérif : options générées relues hors navigateur (avec/sans thème, `tooltip: false`)
  ; `bun test packages/ui/lib` 41/41 ; build docd EXIT 0, 0 `[404]`/`[500]`.

## Skill `echarts` — référence ECharts pour les agents — 2026-09-14

tag: `decisions` — `filename: .agents/skills/echarts/SKILL.md`

Demande : « écris-moi le skill de echarts » (https://echarts.apache.org/en/index.html).

- Fichier de 370 lignes (frontmatter `name` + `description` riches, puis 8 sections) :
  1. le **contrat dnax.ui** (fichiers, API de `<q-chart>`, marks littéraux, 6 règles d'or) ;
  2. l'**import tree-shaké** (`echarts/core` + `use([...])` **avant** `init()`) avec ce qui
     est déjà enregistré et un tableau « besoin → import à ajouter » ;
  3. la table **marque → série ECharts** produite par `chartToECharts` ;
  4. le cycle de vie (`init`/`setOption`/`resize`/`dispose`/`setTheme`) ;
  5. sept **recettes** (nouvelle marque, famille hors axes, option ponctuelle, événement,
     export image, aria, SVG) ;
  6. dix **pièges** ; 7. la **méthode de vérification** ; 8. les **ressources**.
- Choix : documenter l'**API réelle du projet** (marks littéraux, tokens, `notMerge`,
  MutationObserver de thème) plutôt qu'un tutoriel ECharts générique, et renvoyer vers
  l'**index Markdown officiel `https://echarts.apache.org/en/llms.txt`**
  (`llms-documents/option-parts/option.series-bar.md`, `api-parts/api.echartsInstance.md`…)
  — bien plus court et fiable que le site HTML pour un agent.
- Les faits d'API cités viennent de la doc officielle relue (handbook import/SSR/aria/
  canvas-vs-svg/dataset/event/chart-size, guide de migration v5→v6, `api.echarts.md`,
  `api.echartsInstance.md`) : `init(dom, theme?, opts?)`, `use()` avant `init()`,
  `setOption(option, { notMerge, replaceMerge, lazyUpdate, silent })`, `setTheme()` (v6),
  `getDataURL({ type: 'png'|'jpg'|'svg', pixelRatio, backgroundColor })`, `on(evt, query, h)`,
  `dispatchAction`, `getZr()`, `AriaComponent` + `aria.show`, `renderToSVGString()`
  (SSR, `ssr: true` + `renderer: 'svg'` + taille obligatoire).
- Point de vigilance v6 consigné : **thème par défaut changé** et **légende par défaut
  en bas** → notre traducteur fixe `legend.top/left`, à ne pas retirer.
- `.agents/` est **gitignoré** (`.gitignore`) : le skill reste local, non versionné.
- Reste : `name: echarts-skill` alors que les autres skills ont `name` = nom du dossier
  (`danxui`, `quasar`, `shadcnvue`) — harmonisable en `echarts`.
- Vérif : frontmatter parsé avec `yaml` (cf. avertissement `: ` → YAML invalide) ;
  `grep -c '^```'` pair (blocs de code tous fermés) ; 8 sections.

## QChart : palette de séries en tokens `--chart-N` — 2026-09-14

tag: `decisions` — `filename: packages/ui/lib/chart.ts`, `packages/ui/styles/main.css`

Bug remonté : « en dark et light, quand je survole un chart line, on ne voit plus la
line » (cf. l'avertissement « un token de SURFACE n'est pas une couleur de série »).

- **La palette** (`DEFAULT_COLORS`, utilisée par les marks sans couleur et par le canal
  `z`) n'est plus `primary/secondary/accent/info/positive/warning` mais
  **`chart-1 … chart-6`** : convention `--chart-N` de shadcn, définie par les thèmes de
  `docd` **et** désormais par dnax (`styles/main.css`, `@layer dnax-tokens`, valeurs de
  la palette Material). Un hôte qui définit `--chart-N` pilote donc les séries ; sinon
  les valeurs Material servent de repli (`TOKEN_FALLBACKS`).
- **`COLOR_TOKENS`** (tokens relus par `QChart`) = `primary`, `info`, `positive`,
  `warning`, `negative`, `dark`, `chart-1…6` — **`secondary` et `accent` en sont exclus** :
  chez un hôte shadcn-vue ce sont des **surfaces** (`--secondary` ≈ blanc en clair, ≈ noir
  en sombre), pas des couleurs ; une série de leur couleur serait invisible. Ils gardent
  la valeur Material de dnax (teal / violet) et restent utilisables dans `stroke`/`fill`.
- Conséquence assumée : dans `docd`, `<q-btn color="secondary">` prend la surface du thème
  Docd (gris clair) alors qu'un `stroke: 'secondary'` de graphique prend le teal Material.
  C'est le prix du conflit de noms ; la recommandation documentée est d'utiliser
  **`primary`** (couleur de marque chez les deux) ou **`chart-N`** (couleurs de séries).
- Doc mise à jour : `5.charts/1.line.md` gagne une section **Series colors** (table des
  tokens), `2.bar.md` renvoie à la palette, la démo `DnaxDemoChart` passe la 2ᵉ courbe à
  `stroke: 'chart-2'`.
- Vérif : `chartToECharts` exercé hors navigateur avec un **hôte hostile** (`secondary` =
  `oklch(96.7%…)`) → `primary` suit l'hôte, `secondary` = `#26a69a`, `chart-2` suit
  l'hôte, `chart-3` non défini retombe sur `#9c27b0`, palette auto = `--chart-1/-2` de
  l'hôte ; `bun test packages/ui/lib` 41/41 ; build docd EXIT 0.

## Doc : la page d'accueil `5.charts/index.md` documente `<q-chart>` — 2026-09-14

tag: `decisions` — `filename: docd/content/docs/5.charts/index.md`

Demande : « c'est ici que tu dois parler de q-chart et de l'API QChart (marks) avec les
props `options` » — la page d'index ne contenait qu'un « Charts. » + deux liens.

- La page est devenue la **vue d'ensemble du composant** : lead (marks = données, pas
  d'arbre de composants, rendu canvas client-only) + démo live, table des **marks**,
  canaux (3 formes), table des **props** (`marks`, `x`/`y`, `height`, `title`, `colors`,
  `legend`, `tooltip`, `options`), événement `ready` / `chart` / `refresh()`,
  section « The `options` escape hatch » (`options` fusionné **en dernier**, exemple
  `dataZoom`, callout `warning` sur les modules ECharts à enregistrer), `:dnax-api`,
  puis deux `::prose-card` vers Line et Bar.
- Callout important : les props `x`/`y`/`title` configurent le **graphique** (axes, titre)
  alors que, dans une marque, `x`/`y`/`title` sont des **canaux** (mapping, info-bulle).
- Nouvelle démo `demo="overview"` dans `DnaxDemoChart.vue` (bar + line + rule, trois
  marques qui se superposent) — les pages Line et Bar gardent leurs démos dédiées.
- Vérif : `bun run generate` → EXIT 0, 0 `[404]`/`[500]` ; HTML relu : h2 Marks/Props/
  « The options escape hatch »/API/Chart types, table des props (`QChartMark[]`,
  `--chart-1…6`, « Raw ECharts options »), 2 callouts, 4 cartes, canvas `q-chart` présent.

## QChart : normalisation des couleurs relues sur le DOM — 2026-09-14

tag: `decisions` — `filename: packages/ui/components/QChart.vue`, `packages/ui/lib/chart.ts`

Suite du bug « au survol l'élément disparaît » (cf. l'avertissement « zrender ne sait pas
relire `oklch()` ») :

- `QChart.vue` expose `normalizeColor(value)` — un canvas 2D mémoïsé convertit **toute**
  couleur CSS (`oklch()`, `color-mix()`, `rgb(0 0 0 / .5)`) en `#rrggbb`/`rgba()`, la forme
  que le parseur de zrender accepte (deux sentinelles `#010203`/`#040506` pour détecter une
  valeur invalide). `themeOf()` l'applique aux 3 couleurs de thème et à chaque token.
- `chartToECharts` reçoit `normalizeColor` (optionnel) et l'applique à **toutes** les
  couleurs qu'il écrit : tokens résolus, palette (`DEFAULT_COLORS`/`colors`), couleurs
  littérales des marks (`stroke: 'oklch(…)'`), axes/labels/grille, `markLine`. Hors
  navigateur l'option est absente → couleurs telles quelles (SSR et tests inchangés).
- Effet : au survol ECharts reçoit de nouveau une couleur qu'il peut éclaircir
  (`liftColor` → +10 %) → la barre/la ligne reste visible et se met en valeur.
- Vérif : stub de normalisation en bun → série, palette, littéraux et thème normalisés ;
  sans normalizer → valeurs brutes (non-régression) ; `liftColor('oklch(…)')` = `undefined`
  vs `liftColor('#123456')` = `rgba(19,57,94,1)` ; `bun test packages/ui/lib` 41/41 ;
  build docd EXIT 0, 0 `[404]`/`[500]`.

## Doc : page « Rule » (repères) + sémantique horizontale par défaut — 2026-09-14

tag: `decisions` — `filename: docd/content/docs/5.charts/3.rule.md`,
`packages/ui/lib/chart.ts`

Demande : « après Line, Bar écris la page charts “rule” ».

- **Nouvelle page `3.rule.md`** (route `/docs/charts/rule` ; ordre de la barre latérale
  Line → Bar → Rule, donné par les préfixes numériques) : lead (« un `rule` n'est pas une
  série » — dessiné au-dessus des autres marques, absent de la légende), démo live
  `demo="rule"`, formes horizontales (`y: 50`, `y: [0, 25, 50]`, `data: [...]`),
  verticales (`x: [0]`, **nom de catégorie** `x: ['Apr']`), table de style (`stroke`,
  `strokeWidth`, clés ignorées), `:dnax-api{name="QChart"}`.
- Carte « Rule » ajoutée aux cartes _Chart types_ de `index.md` (`lucide:minus`).
- **Sémantique clarifiée** dans `chartToECharts` :
  `vertical = m.x !== undefined && m.y === undefined`. Un repère est donc **horizontal
  par défaut** (valeurs sur l'axe Y, comme `Plot.ruleY`) au lieu de `m.y === undefined`,
  qui rendait `{ type: 'rule', data: [25] }` vertical par accident. Aucun usage existant
  n'en dépendait (toutes les occurrences du repo passent `y` explicitement).
- `strokeWidth` est maintenant appliqué aux repères (canal partagé qui était ignoré).
- Vérif hors navigateur : options produites pour les 7 formes (`y` scalaire/tableau,
  `data`, `x` index/catégorie, `stroke` + `strokeWidth`) ; **rendu SVG** (`ssr: true`) :
  repère horizontal y=50 tracé à `M29.4 74.5` (axe 0→80 → correct) et repère vertical
  `x: ['Apr']` à `x=178`, soit le centre de la bande d'avril (centres de bandes =
  29.4 + (i+0.5)×42.4) → ECharts **résout bien le nom de catégorie** ; `bun test
`packages/ui/lib`41/41 ; build docd EXIT 0,`/docs/charts/rule` prerendue, ordre
  Line → Bar → Rule et 3 cartes confirmés dans le HTML.

## Doc : page « Dot » (nuages de points & bulles) — 2026-09-14

tag: `decisions` — `filename: docd/content/docs/5.charts/4.dot.md`,
`packages/ui/lib/chart.ts`

Demande : « Fait type “dot” » avec la référence https://observablehq.com/plot/marks/dot
(la page Plot est derrière un checkpoint Vercel — API reprise de la connaissance de Plot :
`x`, `y`, `r`, `fill`, `stroke`, `strokeWidth`, `symbol`, `title`, `z`).

- **Nouvelle page `4.dot.md`** (route `/docs/charts/dot` ; ordre Line → Bar → Rule → Dot) :
  lead (un point par ligne, deux axes de valeurs, info-bulle par point), démo
  `demo="dot"` (graphique à bulles), sections _Radius — bubbles_, _Colour and outline_,
  _Shape_, _Tooltips_, `:dnax-api{name="QChart"}`.
- **Mark `dot` enrichi** dans `chartToECharts`, aligné sur Plot :
  - `r` devient **par point** (`item.symbolSize`, `r * 2 + 2`) quand c'est un canal →
    graphique à bulles (avant : le rayon était lu sur le premier point du groupe) ;
  - `symbol` (nouveau) : forme des points (`circle` par défaut, `rect`, `triangle`,
    `diamond`, `pin`, `none`…) ;
  - `fill` = remplissage, `stroke` + `strokeWidth` = **contour** — appliqué seulement si
    `fill` est aussi donné ; un `stroke` seul continue de colorer le point
    (rétrocompatible : aucun usage existant de `stroke` sur un `dot`) ;
  - `title` par point alimente l'info-bulle.
- **Info-bulle** : `trigger` = `'axis'` dès qu'une série `line`/`bar` existe, sinon
  `'item'`. Sans cette règle, un graphique de points restait en `axis` et le `title` par
  point n'était jamais affiché.
- Carte « Dot » (`lucide:chart-scatter`) ajoutée à l'index ; tables des marks mises à jour
  (`index.md`, `1.line.md`).
- Vérif hors navigateur : options produites (bulles `symbolSize` 18 puis 30, `symbol:
diamond`, `borderColor`/`borderWidth`, `stroke` seul → couleur du point, `trigger`
  selon les séries : points → `item`, avec ligne/barre → `axis`) ; `bun test
packages/ui/lib` 41/41 ; build docd EXIT 0, `/docs/charts/dot` prerendue, ordre
  Line → Bar → Rule → Dot et 4 cartes confirmés dans le HTML.

## Doc : page « Image » (une image par point) — 2026-09-14

tag: `decisions` — `filename: docd/content/docs/5.charts/5.image.md`,
`packages/ui/lib/chart.ts`

Demande : « tu fais “image” » avec la référence https://observablehq.github.io/plot/marks/image
(page accessible, contrairement à observablehq.com).

- **Nouvelle marque `image`** : `{ type: 'image', data, x, y, src, width, height, r,
rotate, title }` → série `scatter` avec `symbol: 'image://<url>'`,
  `symbolKeepAspect: true`, `symbolSize: [w, h]` (défaut 16, ou `2r`), `symbolRotate`,
  `opacity` par défaut à **1** (les 0.8 par défaut de `scatter` délavaient les images).
- Règles reprises de Plot : `src` est **constante** si elle commence par `.`, `/` ou un
  protocole, sinon c'est un **canal** (un champ de données → une image par point) ;
  `width` xor `height` → l'autre suit ; taille ≤ 0 → non dessiné ; `r` = raccourci carré.
- **Écart assumé avec Plot** : `r` ne découpe **pas** l'image en cercle. ECharts ne sait
  pas clipper un symbole ; la voie pattern (`symbol: 'circle'` +
  `itemStyle.color.image`) a été essayée et échoue (zrender exige une position/taille
  explicites par point, que l'option ne connaît pas : erreur « Image width/height must
  been given explictly in svg-ssr renderer »). Documenté : utiliser une image déjà ronde.
  Idem `preserveAspectRatio`/`imageRendering` : sans équivalent.
- Sécurité du survol : `createSymbol` passe par `graphic.makeImage` qui produit un
  **`ZRImage`** (et non un `Path`) — `createEmphasisDefaultState` (`states.js`) ne
  s'applique qu'aux `Path` → pas de `liftColor` sur les images, donc pas de risque de
  disparition au survol (contrairement aux séries colorées).
- Démo `demo="image"` : **5 photos Unsplash** fournies par l'utilisateur (ids conservés).
  Les URLs sont livrées en **carré 200×200 centré sur les visages**
  (`?q=80&w=200&h=200&fit=crop&crop=faces&auto=format`) au lieu du `w=1470` d'origine :
  une page de doc ne doit pas charger plusieurs Mo pour des vignettes de 44 px.
  Vérifié en HTTP : les 5 répondent `200 image/jpeg`, ~9–11 Ko, **200×200** (donc pas de
  letterboxing, l'aspect étant préservé par `symbolKeepAspect`). Une des photos vit sur
  `plus.unsplash.com` (premium) → URL complète dans la démo, les autres via un helper
  `photo(id)`. Le carré servi est aussi le conseil donné dans la page (_Size_), puisque
  `symbolKeepAspect` fait tenir l'image dans la boîte au lieu de la rogner.
- Vérif hors navigateur : `src` en canal → `data[i].symbol` par point et **3 `<image>`**
  dans le SVG SSR (taille `2 × 2` mise à l'échelle par `matrix(18,0,0,18,…)` = 36 px pour
  `r: 18`, `symbolKeepAspect` actif) ; `src` constante → `symbol` au niveau de la série ;
  `width`/`height`/`rotate` appliqués ; `bun test packages/ui/lib` 41/41 ; build docd
  EXIT 0, `/docs/charts/image` prerendue, ordre Line → Bar → Rule → Dot → Image et
  5 cartes confirmés.

## Doc : marque `text` (Plot.text) + couleurs oklch normalisées par lecture de pixel — 2026-09-15

tag: `decisions` — `filename: packages/ui/lib/chart.ts`, `packages/ui/lib/color.ts`,
`docd/content/docs/5.charts/6.text.md`

Demande : « dans charts components ajoute text comme https://observablehq.github.io/plot/marks/text ».

- **Marque `text` complète** (elle existait mais ne dessinait qu'un `label.position: 'top'`
  sans contenu par défaut) : `text` (canal ; défaut = la ligne si primitive, sinon l'index,
  comme Plot), `textAnchor` (`start|middle|center|end` → `label.align`) et `lineAnchor`
  (`top|middle|bottom` → `label.verticalAlign`), **centré par défaut**, `dx`/`dy` (canaux),
  `fontSize` (11 par défaut, canal), `fontWeight`/`fontFamily`/`fontStyle`/`lineHeight`,
  `lineWidth` (ems → `width` + `overflow: 'break'`), `textOverflow` (`ellipsis` → « … »,
  `clip` → coupe net), `rotate` (horaire : **signe inversé**, `label.rotate` d'ECharts est
  anti-horaire), `fill` = couleur du texte, `fill` + `stroke` + `strokeWidth` (3 par défaut)
  = **halo** (`label.textBorderColor`), `title` = info-bulle par point.
- Le point d'ancrage est un symbole `size 1` transparent avec **`itemStyle.opacity: 1`** :
  sinon le label hérite des 0.8 par défaut d'une série `scatter`
  (`defaultOpacity` du symbole, `lib/chart/helper/Symbol.js`) et le texte sort délavé.
- **Données en paires** `[[x, y], …]` quand ni `x` ni `y` n'est donné (raccourci Plot,
  utile à `text` comme à `dot`/`line`).
- **Correctif du bug de survol** (voir `.memory/warnings.md`) : `lib/color.ts` peint la
  couleur sur un canvas 1×1 et relit le pixel (`getImageData`) — `ctx.fillStyle` conservant
  l'espace colorimétrique, l'ancienne normalisation laissait passer les `oklch()` du thème
  docd, donc `liftColor()` → `undefined` → marque qui disparaît au survol. Reproduit et
  vérifié en Chromium headless (barre survolée : `fill="none"` avant, `rgb(255,81,0)` après).
- Tests : `packages/ui/lib/chart.test.ts` (marque `text`, 13 cas) et `color.test.ts`
  (6 cas, dont la conservation d'oklch) → **62/62**. Champs `x1/x2/y1/y2` de `QChartMark`
  supprimés : jamais lus par le traducteur (et retirés des listes de canaux de la doc).
- Docs : page `6.text.md` (position, ancres, contenu, police, wrap/troncature, couleur et
  halo, tooltips, écarts avec Plot), démo `demo="text"` (barres étiquetées), `index.md`
  (ligne + carte), `1.line.md`. Build docd EXIT 0, 475 routes prerendues.

## Doc : l'API de chaque marque en plus de celle de `<q-chart>` — 2026-09-15

tag: `rules` — `filename: packages/ui/lib/chart.ts`, `docd/scripts/mark-parse.ts`,
`docd/app/components/DnaxMarkApi.vue`

Demande : « chaque mark doit avoir son api et ses options en plus de l'api q-chart comme rappel ».

- **`MARK_OPTIONS`** dans `lib/chart.ts` = **source de vérité** des options acceptées par
  chaque marque (`line`, `area`, `bar`, `dot`, `image`, `text`, `rule`), contrainte par
  `satisfies Record<QChartMarkType, readonly (keyof QChartMark)[]>`.
- `docd/scripts/mark-parse.ts` l'analyse au build (comme `component-parse.ts` pour les SFC)
  avec le **JSDoc de `QChartMark`** (type + description + valeurs littérales) → export `marks`
  du module virtuel `#build/dnax-ui-meta.mjs` → `markMeta()` (`useComponentDocs.ts`) →
  composant **`DnaxMarkApi.vue`**, utilisé dans les pages via `:dnax-mark-api{mark="bar"}`.
- Chaque page `/docs/charts/<marque>` se termine par **`## <Mark> options`** (Line options,
  Bar options, Rule options, Dot options, Image options, Text options) suivi de
  `:dnax-mark-api{mark="<marque>"}`. Précision apportée ensuite : l'API de `<q-chart>`
  (props/events/methods) est **retirée** des pages de marque — elle ne vit que sur
  `5.charts/index.md`, avec un lien depuis chaque page.
- Conséquences : un canal sans JSDoc s'affiche sans description, et une option absente de
  `MARK_OPTIONS` n'apparaît pas → les deux se mettent à jour **dans `chart.ts`** (aucune
  table manuelle en markdown à maintenir).

## Marques `pie` et `heatmap` + légende positionnable — 2026-09-15

tag: `decisions` — `filename: packages/ui/lib/chart.ts`, `packages/ui/components/QChart.vue`,
`docd/content/docs/5.charts/{7.pie,8.heatmap}.md`

Demandes : « crée la mark pie », « implémente heatmap », puis « dans les charts les légendes
sont proches de la chart il faut mettre un offset et aussi on doit pouvoir mettre la
position où doit se trouver les légendes ».

- **`pie`** (camembert / anneau) : `x` = libellé de la part, `y` = valeur, une part par
  ligne ; `radius` (défaut `70%`), `innerRadius` (→ anneau), `startAngle`, `labels`
  (`name` défaut / `value` / `percent` / `name-value` / `name-percent` / `false`), `fill`
  (couleur constante ou canal), `title` (info-bulle par part), `name` (légende = les parts).
  **Famille hors axes** : le traducteur n'émet `grid`/`xAxis`/`yAxis` que si une série
  cartésienne existe (`bar`/`line`/`scatter`/`heatmap`) — sinon ECharts laissait un cadre
  fantôme et décalait le titre. `charts.PieChart` ajouté à `use([...])`.
- **`heatmap`** (carte de chaleur) : `x` = colonne, `y` = ligne — **deux axes catégories**
  (nouveaux `rowCategories` + `yAxis` catégorie + `splitArea`), `fill` = la **valeur** de la
  cellule (canal numérique → rampe = palette ; couleur → rampe dégénérée cachée), `labels:
true` → valeur imprimée dans la cellule, `title`/`opacity`/`name`. ECharts **exige** un
  `visualMap` (cf. `warnings.md`) : il est toujours émis, visible seulement si la valeur est
  numérique (30 px réservés sous l'axe). Une carte de chaleur ne se mélange pas à une
  série à axe de valeurs (`line`/`bar`/`dot`) — documenté.
- **Légende** : la prop `legend` accepte `boolean | { position, offset, align }`
  (`QChartLegend`). La **place est réservée dans le `grid`** : `grid.top = 26 (titre) + 14 +
offset` quand elle est en haut, `grid.bottom += 14 + offset` en bas (+ 30 px si une
  échelle de couleurs visible), `grid.left/right += 90 + offset` sur les côtés (légende
  verticale). Avant : `top: 0` avec `grid.top: 16` → légende collée au graphique.
- Docs : pages `7.pie.md` / `8.heatmap.md` (+ démos `demo="pie"` et `demo="heatmap"`),
  lignes et cartes dans `index.md`, section « Legend » dans `index.md`.
- Vérifications : **76/76** tests (`chart.test.ts` : 7 cas `pie`, 5 `heatmap`, 2 légende) ;
  rendu SVG SSR (cellules colorées par la rampe, valeurs imprimées `12/21/26…`, anneau,
  visualMap) ; pages servies en dev (`table:1`, 0 mot français) et **captures Chromium** de
  `/docs/charts/{bar,pie,heatmap}` relues : légende détachée du graphique, donut + %,
  carte de chaleur alignée avec son échelle de couleurs.

## Marque `image` : option `round` (pastilles rondes) — 2026-09-15

tag: `decisions` — `filename: packages/ui/lib/chart.ts`,
`docd/content/docs/5.charts/5.image.md`

Demande : « pour la mark image ajoute des exemple avec image avec border radius tout en rond ».

- **`round: true`** sur la marque `image` : l'image est peinte **en motif**
  (`itemStyle.color = { image: src, repeat: 'no-repeat' }`, posé **par point** puisqu'un
  `src` peut être un canal) dans un symbole `circle` — zrender ne sait pas découper un
  symbole, c'est le seul rendu circulaire possible. `image://` (défaut) reste inchangé :
  symbole image, `symbolKeepAspect`, pas de découpe.
- **Anneau** : `stroke` + `strokeWidth` (2 px par défaut) → `borderColor`/`borderWidth` de
  l'`itemStyle`. `fill` retiré des options documentées de la marque (inerte sur une image).
- **Contrainte vérifiée** : le motif est peint à la **taille native** de l'image, ancré en
  haut à gauche du marqueur → servir l'image **carrée, au format du marqueur**
  (`r: 22` → `&w=44&h=44&fit=crop`) ; une source plus grande est rognée sur son coin
  haut-gauche (vérifié : une source 200 px dans une pastille de 44 px ne montre qu'un
  fragment zoomé). Les options `width`/`height` du motif (documentées pour
  `label.backgroundColor`) **n'ont aucun effet** sur `itemStyle.color.image` (captures
  byte-identiques).
- **Doc** : section « Round markers » dans `5.image.md` (démo live + code + tableau des
  deux contraintes), démo `demo="image-round"` dans `DnaxDemoChart.vue` (les mêmes
  portraits servis en 44 px), note « `image://` ne découpe pas » corrigée pour renvoyer vers
  `round`.
- **Vérifications** : 80/80 tests (`chart.test.ts` : 4 cas `image`, dont pastille ronde +
  anneau) ; rendu réel en Chromium (canvas, vraies photos Unsplash) : pastilles rondes avec
  anneau bleu, cadrage correct quand la source fait la taille du marqueur, rognage constaté
  sinon — captures relues à l'œil.

## Interaction : trois primitives (`group`, `@pick`, `selected`) plutôt qu'un orchestreur

Décision : ne pas créer de composant « dashboard » qui coordonnerait les charts. `<q-chart>`
expose trois primitives indépendantes, et l'application les compose.

- `group="…"` — liaison native (`echarts.connect`) : survol/curseur d'axe, info-bulle et les
  autres actions partageables. Zéro code applicatif ; chaque chart garde ses marks et options.
- `@pick` — clic sur un élément → payload normalisé `QChartPick`
  (`pickFromEvent()` dans `lib/chart.ts`, fonction pure testée) : `{ name, value, seriesName,
seriesIndex, seriesType, dataIndex, componentType }`, clés absentes omises pour rester
  comparable/sérialisable. C'est l'**intention**, pas le comportement.
- `selected` — l'**état** sélectionné (`QChartPick | null`) : le chart met en évidence
  (`highlight`) tous les éléments portant ce `name`, dans toutes ses séries. Indispensable car
  `highlight` n'est pas une action partageable (cf. warnings.md) ; et un chart piloté par
  `selected` suit un autre chart même **sans** partager son groupe (chart ↔ tableau, filtre…).

Corollaire d'API : `group`, `selected` et `@pick` vivent sur `<q-chart>` — pas de props
globales, pas de store interne, pas de dépendance de l'app envers un contexte de dashboard.

## Cross-filtering : jointure déclarée par mark (`link` + `selection`)

Décision : le filtrage entre graphiques n'est **pas** un composant orchestrateur ni un store —
c'est une **jointure déclarée par marque**, façon Mongo (`localField`/`foreignField`), appliquée
dans le traducteur.

- **`mark.link`** : `'month'` (raccourci de `{ localField: 'month' }`) ou
  `{ localField, foreignField }` quand les deux graphiques nomment leurs champs autrement.
- **`QChartConfig.selection`** : la sélection partagée (le `@pick` d'un graphique, ou un état
  applicatif). `QChart` y passe `props.selected`.
- **Résolution de la clé** (`linkValue`) : `pick.data[foreignField]` → `pick[foreignField]` →
  `pick.name` → scalaire. D'où `QChartPick.data` (la ligne brute) dans le payload.
- **Point d'application unique** : `dataOf(m)` = `linkedRows(m.data, chartLink(m.link), selection)`
  → toutes les familles de marques en héritent sans code par marque.
- **Garde-fous** : sans sélection → tout est affiché ; si aucune ligne ne porte le `localField`
  → la marque garde ses données (une clé mal orthographiée ne vide pas un graphique).
- **L'axe est l'union des marques** : une marque liée seule garde l'axe complet (une seule
  barre) ; il faut lier **toutes** les marques pour que le graphique rétrécisse à la clé.
- **`legend.action: 'select'`** : un clic sur la légende émet `@pick` au lieu de masquer la
  série (ECharts bascule la visibilité et n'émet aucun clic de graphique sur la légende). Le
  composant rétablit l'état puis émet ; un second clic sur le même nom émet `null` (efface).

## Re-clic = désélection, la même règle pour la légende et pour les éléments

Décision : cliquer **deux fois** sur le même élément (`sameSelection`) relâche la sélection —
donc les filtres croisés — exactement comme un re-clic sur une entrée de légende.

- `sameSelection(current, candidate)` compare d'abord le **`name`** (la clé partagée entre
  graphiques : re-cliquer « Fév » dans une autre marque, c'est la même sélection), sinon la
  **position** (`markIndex` + `dataIndex`).
- Les deux signaux partent ensemble : `@unpick` porte l'élément lâché, `@pick` porte l'état
  (`null`) — un seul drapeau aurait obligé chaque application à l'interpréter.
- `@unpick` n'est **jamais** émis quand c'est l'application qui remet `selected` à `null`
  (pas d'écho, pas de boucle).
- Un clic qui ne vise aucune donnée (fond du graphique, axe) n'émet **rien**.

## `pick.data` est toujours VOTRE ligne, jamais la forme interne du moteur

Mesuré au navigateur : sur un clic d'élément, le moteur transmet
`value: ['Jan', 42]` (la paire) et `data: { value: ['Jan', 42] }` — donc **pas** la ligne
d'origine `{ month: 'Jan', revenue: 42 }`, ce qui cassait silencieusement les jointures
`link.foreignField` (documentées comme lisant la ligne).

Correctif : le composant relit la ligne dans `props.marks` par son **nom** (`legendPickOf`,
avec l'index de marque du clic en indice) et recompose le pick champ par champ — `origin` reste
celui du moteur (`mark`), `value` devient la vraie valeur (42), `data` la ligne d'origine.
Règle : la fusion se fait **explicitement**, jamais par `{ ...a, ...b }` (l'ordre des spreads a
déjà écrasé `origin: 'mark'` en `'legend'`).

## Marque `table` : une marque comme les autres, rendue en HTML

Décision : la table est une **marque** (`{ type: 'table', data, columns, link }`), pas un
composant `QTable` à côté — mêmes `data`, même `link`, même `selected`, même `@pick`, même
`@unpick`. C'est ce qui la rend pilotable et pilotante dans l'interaction (`chart ↔ table`).

- `columns` : `'month'` ou `{ field, label, align, format }` ; **déduites des clés des lignes**
  si absent (ordre d'apparition).
- `tableModel(mark, selection)` (pure, testée, `lib/chart.ts`) : lignes **jointes** via
  `linkedRows` (la table filtre exactement comme un graphique lié) + colonnes résolues.
- Clé de ligne = le `link.localField`, sinon le **premier champ de la première colonne** : une
  ligne se désigne donc par le **même `name`** que les autres marques (sélection partagée,
  `highlight`, re-clic qui désélectionne).
- `chartToECharts` **ignore** les marques `table` (aucune série) et la déduction d'orientation /
  de catégories les saute : une table ne produit rien sur le canvas.
- Rendu côté composant : `<div class="q-chart q-chart--table">` + `<table>` (en-tête collant,
  `font-variant-numeric: tabular-nums`, ligne sélectionnée marquée par un liseré `--primary`) et
  `height` devient un **`max-height`** (la table défile).
- Une table **remplace le tracé** de son `<q-chart>` : ne pas mélanger avec une marque de série
  dans le même composant (documenté + garde dans `render()` : l'instance est libérée).

## Cross-filter : deux rendus possibles, `filter` (défaut) ou `dim`

Décision : la **réaction** à la sélection est configurable par une prop de **chart**, tandis que
la **jointure** reste par **mark** (`link`) — deux questions différentes.

- `<q-chart link-mode="filter" | "dim" dim-opacity="0.25">` (props) → `QChartConfig.linkMode`
  / `dimOpacity`. Défaut `filter` = comportement historique (non cassant).
- `filter` : les lignes non jointes sont **retirées**, l'axe se recale sur la sélection.
- `dim` : tout est **dessiné**, les éléments non liés passent à `dimOpacity`.
- Implémentation `dim` (aucun masque par point, donc aucun risque de désynchronisation avec les
  branches du traducteur) : en fin de `chartToECharts`, chaque série reçoit
  `selectedMode: 'single'`, `itemStyle.opacity = dimOpacity` (+ `lineStyle.opacity` pour les
  traits), et `select.itemStyle.opacity = 1`. ECharts n'a pas d'« état non sélectionné » : on
  baisse le **style par défaut** et l'état `select` relève la sélection.
- Conséquence côté composant : en mode `dim`, `applySelection()` pilote **`select`/`unselect`**
  (au lieu de `highlight`/`downplay`) — l'emphase et l'estompage sont le même mécanisme.
- Piège TDZ reproduit au passage (encore !) : `instance.dispatchAction({ type: dim ? … })` écrit
  **avant** `const dim = …` → déclarer les locales avant tout usage.

## Marque `table` : séparateurs, et suivi du mode `dim` — 2026-09-15

`filename: packages/ui/lib/chart.ts, packages/ui/components/QChart.vue`

- Nouvelle option **par marque** : `separator: 'horizontal' | 'vertical' | 'grid' | 'none'`
  (défaut `horizontal`). Elle vit dans `MARK_OPTIONS.table` → elle apparaît **seule** dans la table
  d'API générée de la page Table (rien à écrire à la main).
- Rendue par une classe sur le `<table>` (`is-horizontal`…) + le CSS scoped du composant ; le `td`
  générique ne porte plus de bordure (elle vient du mode) et l'en-tête garde son trait.
- `tableModel(mark, selection, mode)` accepte le **mode de liaison** : `filter` (défaut — lignes non
  jointes retirées) ou `dim` (toutes les lignes conservées, c'est le rendu qui estompe les autres).
  Le composant passe `props.linkMode` : la table se comporte donc exactement comme une série.
- Lignes : `is-selected` pour la ligne choisie, `is-dimmed` + `opacity: dimOpacity` en style inline
  pour les autres (aucune variable CSS à propager).

## Tooltip : `trigger: 'axis'` par défaut sur tout graphique cartésien — 2026-09-15

`filename: packages/ui/lib/chart.ts`

- `axis` dès qu'une série `bar`/`line` existe (c'était **déjà** le cas, mesuré) **et** désormais
  pour un graphique de points seuls **sans** `title`. On reste en `item` si une marque déclare un
  `title` (il ne s'afficherait jamais dans un tooltip d'axe), pour un graphique d'étiquettes
  (`text`), une heatmap (cellule par cellule) et un camembert.
- Le prédicat **n'utilise pas** `cartesian` : celui-ci inclut la heatmap (il sert au `grid`).
- `axisPointer` rendu **explicite** : `{ type: 'shadow' }` dès qu'une barre est présente (bandeau
  sous la catégorie survolée), `{ type: 'line' }` sinon (curseur vertical).

## Lisibilité : marge des nombres de l'axe des ordonnées — 2026-09-15

- `axisLabel.margin` passe de 8 (défaut moteur) à **16** sur l'axe des valeurs, et devient réglable
  par axe (`QChartAxis.margin`, ex. `:y="{ margin: 24 }"`). Aucun ajustement du `grid` :
  `containLabel: true` réserve la place tout seul.

## QEditorJs supprimé du design system — 2026-09-17

`filename: packages/ui/components/QEditorJs.vue, packages/ui/index.ts, packages/ui/package.json, packages/ui/styles/main.css, docd/content/docs/4.components/editor-js.md, scripts/gen-menu.ts`

- Le composant **éditeur par blocs Editor.js** est retiré (demande utilisateur) : `QTiptap`
  couvre déjà l'édition riche dans le même design system, deux éditeurs faisaient doublon.
- Suppressions, toutes dans la même passe : `packages/ui/components/QEditorJs.vue`, l'export
  `QEditorJs` de `packages/ui/index.ts`, le bloc CSS `/* ===== QEditorJs … ===== */` de
  `packages/ui/styles/main.css` (94 lignes, rien d'autre ne référence `q-editor-js`),
  la page `docd/content/docs/4.components/editor-js.md` (route `/docs/components/editor-js`),
  la surcharge `QEditorJs: "Editor.js"` de `TITLE_OVERRIDES` dans `scripts/gen-menu.ts`, et
  les **8 dépendances `@editorjs/*`** de `packages/ui/package.json` (`bun install` régénère
  le lockfile — vérifier ensuite `grep -c editorjs bun.lock` = 0).
- À ne pas réintroduire sans demande : les données Editor.js sont du **JSON**
  (`{ time?, blocks: [{ type, data }], version? }`), pas du HTML — incompatible avec le
  `v-model` HTML de `QTiptap`, et le seul composant qui portait ce format.
  Mise à jour (2026-09-28) : QTiptap lui-même a été supprimé — le design system ne propose plus d'éditeur riche (voir l'entrée dédiée).

## QDatePicker : mode `popover` (+ `today-btn`, `month-dropdown`) — 2026-09-17

`filename: packages/ui/components/QDatePicker.vue, packages/ui/components/internal/QDateCalendar.vue, packages/ui/lib/datePicker.ts, packages/ui/styles/main.css`

- **5ᵉ mode** `mode="popover"` : panneau ancré sous le champ, **sans voile, sans scroll
  lock, sans retour navigateur** (les trois restent réservés à sheet/modal/dialog via un
  `isOverlayMode` distinct de `isPanelMode`). Il suit le champ (scroll/resize), bascule
  au-dessus quand la place manque, se recadre dans la fenêtre et se ferme au clic
  extérieur / Échap.
- **Placement = helper pur** `lib/datePicker.ts` (`placePopover`, exporté + 10 tests) :
  le SFC ne fait que mesurer (`getBoundingClientRect` du champ, pas de la racine — le
  `.q-field__bottom` réserve ~24px même vide) et sérialiser en `position: fixed`. Mêmes
  règles que le popup `inline` de QSelect : bascule, écart rogné, hauteur bornée.
- **La flèche (caret) est portée par le voile, pas par le panneau** : `.q-date-picker__sheet`
  est en `overflow: hidden` et rognerait un pseudo-élément débordant. Position en variable
  CSS `--q-date-picker-caret` (calculée par `placePopover`), peinte avant le panneau → seule
  la moitié dépassante reste visible.
- **Mesure après rendu** : le panneau est téléporté et sa largeur peut être en `%`/`vw`, donc
  `positionPopover()` n'est appelé qu'après `await nextTick()` ; tant qu'aucun placement
  n'existe, le style du voile est `visibility: hidden` (pas de flash au coin haut-gauche) et
  le dernier placement est **conservé à la fermeture** pour que l'animation de sortie ait un
  emplacement à animer.
- `today-btn` (raccourci « Today », désactivé si aujourd'hui est hors bornes/`disabled-dates`)
  et `month-dropdown` (libellé d'en-tête cliquable → pas-à-pas d'année + grille de 12 mois,
  qui remplace la grille des jours) vivent dans **QDateCalendar** mais valent pour **tous les
  modes** — démo et page : `date-picker.md` § Popover, `DnaxDemoDatePicker` branche `popover`.

## Alias Nuxt déclarés dans le tsconfig **racine** — 2026-09-23

tag: `decisions` — `filename: tsconfig.json`

Suite au build de production cassé (`Failed to resolve import source "#app"`, cf. l'avertissement
détaillé dans `warnings.md`) : le tsconfig racine porte désormais les `paths`
`"#app"` / `"#app/*"` → `./docui/node_modules/nuxt/dist/app(/ *)`, avec repli
`./node_modules/nuxt/dist/app(/ *)` (les deux layouts de hoisting bun). Corrigé le 2026-09-29 :
après le renommage `docd` → `docui`, le chemin `./docd/…` d'origine était périmé.

- Pourquoi **là** et pas dans `docd/tsconfig.json` : `@vue/compiler-sfc` résout les types avec
  `ts.findConfigFile(fichierCompilé)` ; les composants de la couche sont dans `node_modules`, donc le
  seul tsconfig atteignable en remontant est celui de la racine. Un `paths` dans `docd/` n'aurait
  aucun effet.
- Choix assumé plutôt que « épingler `@baybreezy/docd` » : `bun.lock` **n'est pas versionné** dans ce
  repo (`.gitignore`), la version résolue varie donc d'une machine à l'autre (`latest`) — la
  correction doit être robuste à la version, pas dépendante.
- Vérif : `ts.resolveModuleName` depuis le `realpath` d'un composant du layer → `index.d.ts` ;
  `bun run build` **EXIT 0** (0 erreur), `bun run generate` EXIT 0.

## Suppression de QVideo et de `@videojs/html` — 2026-09-23

tag: `decisions` — `filename: packages/ui/components/QVideo.vue`

Retrait **définitif** du composant **QVideo** et de sa dépendance **`@videojs/html`**
(framework HTML Video.js v10, qui embarque le custom element `mux-video`) : le design
system n'expose plus de lecteur vidéo. Aucun autre usage dans le repo.

- `packages/ui/components/QVideo.vue` supprimé + export `QVideo` retiré de
  `packages/ui/index.ts`.
- `packages/ui/module.ts` : la liste `VIDEOJS_CUSTOM_ELEMENTS` (`video-player`,
  `video-skin`, `youtube-video`, `hlsjs-video`, `mux-video`) et le hook
  `nuxt.options.vue.compilerOptions.isCustomElement` sont **supprimés** — ils
  n'existaient que pour QVideo (plus aucune balise non-Vue dans les composants).
- `packages/ui/package.json` : dépendance `@videojs/html` retirée. `bun.lock` n'étant
  pas versionné, la purge de `node_modules` se fera au prochain `bun install`
  (aucun `bun install` lancé ici, pas de build spontané — règle projet).
- Docs : `docd/content/docs/4.components/video.md` + `docd/app/components/demos/DnaxDemoVideo.vue`
  supprimés. Navigation MDC et `llms.txt` sont **générés depuis le contenu** → aucune
  liste à éditer ; `docd/.output/public/llms.txt` est un artefact **gitignoré**
  (régénéré au build). Le catalogue de la skill `.agents/skills/quasar/SKILL.md`
  n'est **pas** touché : il documente Quasar (où `QVideo` existe), pas dnax.ui.
- Vérif : `grep` de contrôle → 0 occurrence restante de `q-video`/`QVideo`/`videojs`/
  `mux-video` dans les sources (hors musique `.memory` historique et skill Quasar) ;
  `diagnostics` projet → 0 erreur.

## docui — docs migrées de `docd/`, section Layouts réordonnée + page App Layout — 2026-09-24

tag: `decisions` — `filename: docui/nuxt.config.ts`, `docui/content/docs/2.layouts/`

Le site de documentation vit maintenant dans **`docui/`** (copie du starter Docd, contenu
porté depuis `docd/`) ; le dossier `docd/` a été supprimé du disque.

- `docui/nuxt.config.ts` : `extends: ["@baybreezy/docd"]` + `modules: ["@dnax/ui",
`./scripts/dnax-ui-meta"]`(cf.`warnings.md`), `components: [{ path: "~~/components",
  pathPrefix: false }]`(les démos MDC sont appelées en kebab-case sans préfixe de
dossier :`<dnax-demo-…>`, `<dnax-api>`), `css: ["~~/assets/css/main.css"]`, port 2009.
- **Section Layouts** (`content/docs/2.layouts/`) : nouvelle page **App Layout**
  (`2.app-layout.md`) placée juste après Config Provider. Elle décrit la coquille
  assemblée (config provider → barres → tiroir → page) et le choix entre les deux
  shells : `<q-layout view="hHh LpR fFf">` (grille 3×3) vs `<q-app>` + barres `fixed`.
- Les pages suivantes ont été **renumérotées** : page → `3.`, header → `4.`, footer →
  `5.`, sidebar → `6.`, qlayout → `7.` Le préfixe numérique ne pilote que l'ordre de la
  sidebar et est retiré de l'URL → les routes `/docs/layouts/*` restent identiques
  (vérifié : les 7 routes répondent 200).
- Démo : `docui/app/components/demos/DnaxDemoAppLayout.vue` — `demo="shell"` (grille
  `container` + tiroir statique, `:breakpoint="0"`) et `demo="drawer"` (tiroir
  offcanvas ouvert par un `☰` du header : sans `show-if-above`, le panneau sort de la
  grille et recouvre la page).
- Vérif : serveur de dev déjà lancé sur 2009 → ordre sidebar Layouts = Config Provider →
  App Layout → Page → Header → Footer → Sidebar → QLayout ; les deux démos rendues en
  SSR (`class="q-layout"`, `q-sidebar--offcanvas` + backdrop).

## QPage — prop `padding` (modifier = 14px, valeur CSS) — 2026-09-24

tag: `decisions` — `filename: packages/ui/components/QPage.vue`, `packages/ui/lib/pagePadding.ts`

QPage accepte désormais un padding utilisateur : `<q-page padding>` (modifier, comme dans
Quasar) applique **14px** — 16px chez Quasar, valeur alignée ici sur le pas du design
system — et toute longueur CSS est acceptée : `padding="12px"`, `padding="2rem"`,
`padding="24px"` ; un nombre nu reçoit son unité (`padding="12"` → `12px`, sinon le
`calc()` de composition serait invalide).

- Type : `padding?: boolean | string | number` (défaut `false`) ; aucune valeur énumérée
  → rien à maintenir dans la table API auto-générée.
- Normalisation pure dans `packages/ui/lib/pagePadding.ts` (`resolvePagePadding`,
  `PAGE_PADDING = "14px"`), testée par `lib/pagePadding.test.ts`.
- Le composant pose la longueur en variable CSS `--q-page-padding` (inline, donc rendue en
  SSR) ; la composition avec les offsets de barres `fixed` et la safe-area est décrite
  dans `knowledges.md` (« `.q-page` — composer 3 paddings »).
- Docs : section « Padding » + `docui/app/components/demos/DnaxDemoPage.vue`
  (`demo="padding"` = 14px, `demo="custom"` = `padding="24px"`) sur la page
  `docui/content/docs/2.layouts/3.page.md`.
- Vérif : `bun test packages/ui/lib` → 162 pass / 0 fail (dont 5 nouveaux) ;
  `curl /docs/layouts/page` → 200 avec `--q-page-padding:14px` et `--q-page-padding:24px`
  dans le HTML SSR ; `diagnostics` QPage → 0 erreur.

## QPageContainer — structure Quasar `q-layout > q-page-container > q-page` — 2026-09-24

tag: `decisions` — `filename: packages/ui/components/QPageContainer.vue`, `packages/ui/styles/main.css`

Ajout du conteneur de page Quasar, pour que le markup Quasar fonctionne tel quel :

```vue
<q-layout view="hHh LpR fFf">
  <q-header>…</q-header>
  <q-sidebar side="left" show-if-above>…</q-sidebar>
  <q-page-container>
    <router-view />        <!-- la page rendue : <q-page padding>…</q-page> -->
  </q-page-container>
  <q-footer>…</q-footer>
</q-layout>
```

- **Aucun prop** (comme Quasar) : un `div.q-page-container` + `$attrs`. Il occupe la
  cellule « page » du QLayout via la règle existante `.q-layout > *` et sert de colonne
  flex (`display:flex; flex-direction:column; flex:1 1 auto; min-height:0`), donc le
  `<q-page>` qu'il contient remplit la cellule.
- **Optionnel dans dnax.ui** : `<q-page>` directement dans le layout continue de marcher
  (toutes les démos existantes) ; le conteneur devient utile dès que la cellule contient
  un `<router-view />` ou une page échangée à l'exécution.
- **Pas de `pageContainerKey`** (la clé Quasar qui interdit à QPage de vivre hors
  conteneur) : dnax.ui autorise `<q-page>` dans la coquille `<q-app>` + barres `fixed`,
  la contrainte Quasar n'a donc pas lieu d'être.
- **Non repris de Quasar** : la racine `<main>` de QPage (risque de `<main>` imbriqués
  dans un site qui a le sien) et le `min-height` calculé inline (dnax.ui remplit déjà la
  zone par la rangée `1fr` du QLayout et `flex: 1 1 auto` — forcer `100dvh` casserait les
  démos en mode `container` embarqué).
- Docs : section « Page container » dans `docui/content/docs/2.layouts/3.page.md` (démo
  `:dnax-demo-page{demo="container"}`) ; la coquille complète de la page App Layout
  utilise désormais le conteneur.
- Vérif : `bun run generate` → 140 exports (QPageContainer ajouté) ; `bun test
packages/ui/lib` 162/162 ; `curl /docs/layouts/page` et `/docs/layouts/app-layout` →
  `class="q-page-container"` rendu (aucune balise non résolue) ; `diagnostics`
  QPageContainer → 0 erreur.

## QMap — cartes MapTiler, section docs « Maps » — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QMap.vue`, `packages/ui/lib/map.ts`

Nouveau composant **`<q-map>`** : carte interactive basée sur le **SDK JS MapTiler v4**
(MapLibre GL JS), sur le modèle de `<q-chart>` (props → helpers purs → instance).

- **API** : `provider` (`maptiler` par défaut, `openstreetmap` = raster sans clé — alias
  `osm` / `openstreet` résolus par `providerOf`, valeur inconnue → `maptiler` + avertissement
  `isKnownProvider`), `api-key`,
  `map-style` (nom court `streets`, `dataviz`, `outdoor`… → `MapStyle.<KEY>` + variante
  `.DARK`), `center` (`[lng, lat]`, `"lng,lat"` ou `{ lng, lat }`), `zoom`, `height`
  (nombre = px), `marks`, contrôles (`navigation`, `geolocate`, `scale`, `fullscreen`),
  `terrain`, `projection`, `dark`, `label`, `options` (options brutes du SDK, fusionnées
  en **dernier**). Events `ready`, `pick`, `error` ; expose `map` + `refresh()`.
- **Marks** = objets littéraux plats (comme les marks de `<q-chart>`) : `type`
  `marker` | `popup`, `position`/`lng`+`lat`, `label` (échappé) ou `html` (brut),
  `color` (token dnax ou couleur CSS, normalisée par `lib/color.ts`), `open`, `offset`,
  `draggable`. Une marque sans position valide est ignorée.
- **Clé d'API** : prop `api-key` ou globalement `componentProps.QMap.apiKey` du
  `QConfigProvider` ; sans clé, repli **assumé** sur le raster OpenStreetMap +
  `console.warn` (le cadre n'est jamais vide) ; la doc utilise
  `NUXT_PUBLIC_MAPTILER_API_KEY` (déclarée dans `runtimeConfig.public` de `docui`).
- **Thème** : variante sombre du style suivie via la classe `.dark` du document
  (MutationObserver), bulles et contrôles rethémés par les tokens dans
  `styles/main.css` (`.q-map__popup .maplibregl-popup-content`, les 8 ancrages de la
  pointe, `.maplibregl-ctrl-group`, icônes SVG inversées en sombre).
- **CSS du SDK** : `@import "@maptiler/sdk/style.css"` en tête de `styles/main.css`
  (inliné au build — choisi plutôt qu'un `import()` dynamique de CSS, non vérifiable ici).
- **Docs** : nouvelle section `docui/content/docs/6.maps/` (`index.md` + `.navigation.yml`)
  → `6.plugins` devient `7.plugins` et `7.directives` devient `8.directives` (les routes
  `/docs/plugins/*`, `/docs/directives/*` sont inchangées, seul l'ordre change) ; démo
  `docui/app/components/demos/DnaxDemoMap.vue` (`basic`, `marks`). **Écart assumé** avec la
  règle des charts : la table des marques est écrite à la main dans `index.md` (pas de
  `mark-parse`/`:dnax-mark-api` généralisé pour un seul composant).
- Dépendance : `@maptiler/sdk@^4.1.0` (`bun install` racine **nécessaire** : `maplibre-gl`
  et `@maptiler/client` ont été résolus à l'installation).
- Vérif : `bun run generate` → 141 exports ; `bun test packages/ui/lib` 181/181 ;
  `diagnostics` QMap → 0 erreur ; **rendu réel** en Chromium headless (cf.
  `knowledges.md`) → `maplibregl-canvas`, 4 `maplibregl-marker`, 2 bulles
  `q-map__popup` ouvertes, attribution « OpenStreetMap », aucune surcouche d'erreur,
  aucun `[q-map]` dans la console.

## Maps — sous-menu par fournisseur + clé MapTiler de la doc — 2026-09-25

tag: `decisions` — `filename: docui/content/docs/6.maps/`, `docui/nuxt.config.ts`

La section **Maps** devient un menu à sous-pages, une par fournisseur :

- `6.maps/index.md` (vue d'ensemble : `q-map`, marks, deux cartes `::prose-card` vers les
  fournisseurs, styles/dark en résumé, API) ;
- `6.maps/01.maptiler.md` → **MapTiler** (fournisseur par défaut) : clé d'API et usage par
  session, tableau complet des styles nommés + variantes, styles personnalisés (ID/URL),
  terrain 3D et projection globe **réactifs**, contrôles, APIs clientes du SDK ;
- `6.maps/02.openstreetmap.md` → **OpenStreetMap** (`provider="openstreetmap"`, sans clé,
  repli automatique) : ce qu'on perd, l'attribution et la politique d'usage des tuiles.
- Démos ajoutées dans `DnaxDemoMap.vue` : `styles` (bascule live du style), `terrain`
  (terrain + globe), `openstreetmap`.

**Clé d'API** : `runtimeConfig.public.maptilerApiKey` de `docui/nuxt.config.ts` porte la clé
de démo (surchargée par `NUXT_PUBLIC_MAPTILER_API_KEY`). C'est une clé de **navigateur** :
elle part dans chaque requête de tuiles, donc dans le bundle client quoi qu'il arrive → à
restreindre par domaine dans la console MapTiler plutôt qu'à cacher (documenté dans
01.maptiler.md). `docui/.gitignore` couvre désormais `.env` (le dépôt ne suivait que
`.env.example`).

- Vérif : `/docs/maps`, `/docs/maps/maptiler`, `/docs/maps/openstreetmap` → 200 ; sous-menu
  présent dans la sidebar (Maps → MapTiler → OpenStreetMap) ; Chromium headless : les deux
  démos de la page MapTiler chargent le style MapTiler (`© MapTiler` ×2, canvas, 0 erreur
  console) ; `bun test packages/ui/lib` 181/181 ; `diagnostics` QMap / DnaxDemoMap → 0 erreur.
- **`map-style` et non `style`** : la prop de style de carte a été renommée après un échec
  de vérification de types (`style` est un attribut réservé par Vue — cf. `warnings.md`).
  L'option du SDK garde son nom (`style`) dans `lib/map.ts`.

## QMap — moteurs interchangeables : MapTiler + Leaflet, props `tiles` — 2026-09-25

tag: `decisions` — `filename: packages/ui/lib/mapEngine.ts`, `packages/ui/lib/mapLeaflet.ts`

`<q-map>` devient multi-moteurs : `provider` choisit un **moteur** derrière un contrat
commun (`lib/mapEngine.ts`), et le composant ne connaît plus que ce contrat.

- Contrat `MapEngine` : `native`, `setView`, `setStyle(style, dark?)`, `setRaster?`,
  `setMarks`, `setTerrain`, `setProjection`, `resize`, `destroy`, `onReady`. Ce qu'un
  moteur ne sait pas faire est un **no-op** (Leaflet : pas de style vectoriel, de relief
  ni de projection).
- Moteurs : `lib/mapMaptiler.ts` (SDK MapTiler v4 — sert `maptiler` **et**
  `openstreetmap` ; c'est lui qui résout les noms courts en `MapStyle`, variante `.DARK`
  comprise) et `lib/mapLeaflet.ts` (Leaflet 1.9). `createMapEngine()` importe le moteur
  **à la demande** : une carte Leaflet ne charge jamais le SDK MapTiler, et inversement.
- Dépendance : `leaflet@^1.9.4` (+ CSS `leaflet/dist/leaflet.css` en `@import` de
  `styles/main.css`). Le paquet ne publie pas de types → `declare module "leaflet"` dans
  `shims.d.ts` (le moteur le manipule en `any`, comme le SDK MapTiler).
- Nouveaux props **`tiles`** (gabarit XYZ) et **`attribution`** : utiles aux deux
  fournisseurs raster (`openstreetmap` et `leaflet`), défaut = tuiles OpenStreetMap.
- Leaflet : coordonnées en **`[lat, lng]`** converties par le moteur (`toLeaflet`),
  épingles en `divIcon` **SVG** (`q-map__pin`) pour honorer `color` (l'icône par défaut
  est une image), `options` → `L.map()`, `options.tileLayer` → `L.tileLayer()`.
- Robustesse (constatée au navigateur) : une erreur signalée **par le moteur** en cours de
  route (tuile manquante, quota…) n'affiche plus « Carte indisponible » — elle est
  journalisée (première seulement) et émise via `@error` ; la surcouche « Chargement… »
  tombe au plus tard après 8 s (`READY_TIMEOUT`) pour ne jamais bloquer un cadre. Seul
  l'échec de **construction** passe par la surcouche d'erreur.
- Docs : `6.maps/03.leaflet.md` + carte `::prose-card` dans `index.md` + démo
  `demo="leaflet"` ; `tiles`/`attribution` documentés dans `02.openstreetmap.md`.
- Vérif : `bun test packages/ui/lib` 194/194 ; `diagnostics` 0 erreur (hors
  `lib/chart.ts`, pré-existant) ; Chromium headless sur les 3 pages → aucune surcouche
  bloquée, `© MapTiler` sur la page MapTiler, tuiles + **3 épingles SVG** + bulle
  `q-map__popup` sur la page Leaflet, un seul avertissement console (non fatal) côté
  OpenStreetMap.

## QMap — provider `maplibre` (MapLibre GL JS seul) — 2026-09-25

tag: `decisions` — `filename: packages/ui/lib/mapMaplibre.ts`

Quatrième moteur : `provider="maplibre"` monte **MapLibre GL JS** directement
(`maplibre-gl@^5.24.0` en dépendance directe de `packages/ui` — même version que celle
amenée par le SDK MapTiler, donc un seul exemplaire installé).

- **Styles** : ni catalogue ni clé → `map-style` accepte `demotiles` (défaut, style de
  démonstration MapLibre), `openstreetmap` (le raster d'`osmStyle()`, `tiles`/`attribution`
  compris), une URL de style ou un objet ; un nom court inconnu (`topo`…) retombe sur le
  style de démo **avec un avertissement** (`maplibreStyle()` renvoie `known: false`), tandis
  que `streets` (défaut du design system) y retombe sans bruit.
- **Contrôles** : MapLibre n'en monte aucun de lui-même → le moteur les ajoute depuis
  `input.controls` (`navigation` et `geolocate` par défaut, `scale`/`fullscreen` sur
  demande). C'est pourquoi `MapEngineInput` porte désormais `controls`, avec
  `controlPosition()` partagé (`lib/mapEngine.ts`).
- **Partage de code** : `buildMapLibreMarks()` (`lib/mapEngine.ts`) construit les marques —
  le SDK MapTiler et `maplibre-gl` exposent les mêmes `Marker`/`Popup` : les deux moteurs
  l'utilisent (plus de duplication).
- **Capacités** : `projection` → `setProjection({ type })` ✔ ; `terrain` sans effet (pas de
  source DEM par défaut : `options.terrain` au constructeur). Les moteurs décident
  maintenant eux-mêmes de ce qu'ils savent faire (`setTerrain`/`setProjection` des moteurs
  raster sont des no-op) et le composant les appelle sans condition.
- **CSS** : pas de second `@import` — `@maptiler/sdk/style.css` **concatène déjà**
  `maplibre-gl/dist/maplibre-gl.css` (mêmes classes `.maplibregl-*`, même version).
- Docs : `6.maps/04.maplibre.md` + carte dans l'index + démo `demo="maplibre"` (globe +
  style de démonstration).
- Vérif : `bun test packages/ui/lib` 200/200 ; `tsc --noEmit` (packages/ui) → aucune erreur
  dans `lib/mapMaplibre.ts` / `mapEngine.ts` / `mapLeaflet.ts` ; Chromium headless sur
  `/docs/maps/maplibre` → canvas MapLibre, 24 groupes de contrôles, marqueur, attributions
  « MapLibre »/« OpenStreetMap », **aucune erreur console** (le `load` du style de démo peut
  être lent en headless : la surcouche tombe alors par `READY_TIMEOUT`, comportement prévu).

## QBottomSheet — points d'ancrage (`breakpoints`, style Ionic) — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QBottomSheet.vue`, `packages/ui/lib/bottomSheet.ts`

Le panneau peut se poser sur **plusieurs hauteurs** : `:breakpoints="[0.25, 0.5, 0.75]"`
(fractions de la hauteur de vue, comme le sheet modal d'Ionic), avec
`v-model:breakpoint` pour le point d'ancrage courant.

- Calculs purs dans `lib/bottomSheet.ts` (+ `bottomSheet.test.ts`, 16 tests) :
  `normalizeBreakpoints` (trie, dédoublonne, écarte `0` et le hors-bornes, accepte aussi
  `"0.25,0.5"`), `nearestBreakpoint`, `stepBreakpoint`, `clampRatio`,
  `ratioFromDrag(start, dy, hauteurDeVue)`, `releaseBreakpoint(ratio, liste, seuil)`.
- **On pilote la hauteur, pas un `translateY`** : le drag écrit la fraction courante
  (`--q-bs-breakpoint` → `height: calc(var(--q-bs-breakpoint) * 100dvh)`), le contenu se
  réagence et **reste défilable à chaque point d'ancrage** (c'est le `expandToScroll:
false` d'Ionic — seul comportement ici, donc pas de prop). Le drag n'agit que sur la
  **poignée** : le scroll ne déplace jamais le panneau.
- Le mode historique (sans `breakpoints`) est **inchangé** : `translateY` + fermeture
  au-delà de `drag-threshold`. `height` est ignoré en mode breakpoints.
- Fermeture : relâché à `0`, ou à plus de `dragThreshold` px sous le plus bas point
  d'ancrage → le panneau se ferme (Ionic, lui, désactive le swipe-to-close quand `0` n'est
  pas dans la liste — écart assumé, documenté).
- `v-model:breakpoint` passe par `applyBreakpoint()`, qui ne réémet que si la valeur
  **communiquée** change (`committedRatio`) — sans ça, un drag tombant pile sur un point
  d'ancrage ne prévenait pas le parent (bug trouvé au test navigateur).
- Poignée accessible quand `breakpoints` est utilisé : `role="button"`, `tabindex`,
  Entrée/Espace (Maj = cran précédent) ; `setBreakpoint()`, `stepBreakpoint()` et
  `breakpoint` sont exposés.
- `setPointerCapture` est tenté dans un **try/catch** (un pointeur déjà relâché faisait
  jeter le gestionnaire).
- Docs : `4.components/bottom-sheet.md` (§ Breakpoints) + démo `demo="breakpoints"`
  (liste longue, pour montrer le scroll à chaque point d'ancrage).
- Vérif : `bun test packages/ui/lib` 216/216 ; **pilotage CDP** (chrome-headless-shell +
  WebSocket bun, cf. `knowledges.md`) sur `/docs/components/bottom-sheet` : ouverture à
  0.25 (250 px pour 1000 px de vue), drag → hauteur qui suit le doigt (500 px), snap 0.5
  puis 0.75, description du parent suivant `v-model:breakpoint`, drag sous le plus bas →
  panneau fermé.

## QBottomSheet — prop `seamless` (panneau sans backdrop) — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QBottomSheet.vue`

`seamless` rend le panneau **sans backdrop** : `background-color: transparent` sur
l'overlay et `pointer-events: none` (le panneau repasse en `auto`). Le fond n'est donc ni
assombri ni bloqué, et — conséquence logique — **le clic à côté ne ferme plus** le
panneau : le `@click` de l'overlay est neutralisé par la prop. Échap, le bouton « retour »
(via `useOverlayBack`), le `v-model` et le bouton de fermeture restent les moyens de le
fermer (combinable avec `persistent`).

C'est le panneau **non modal** : barre de recherche, mini-lecteur, formulaire posé sur une
carte — à combiner avec `breakpoints` pour un panneau redimensionnable pendant que la page
reste vivante.

- Docs : paragraphe « Seamless (no backdrop) » + démo `demo="seamless"` (pleine largeur,
  coins carrés, `q-input` dans le corps).
- Vérif : `bun test packages/ui/lib` 216/216 ; **CDP** sur la page bottom-sheet →
  seamless : `background: rgba(0, 0, 0, 0)`, `pointer-events: none`, hit-test renvoyant un
  élément de la page (`hitIsOverlay: false`), panneau **toujours ouvert** après un clic
  extérieur ; témoin (mode normal) : `rgba(0, 0, 0, 0.5)`, hit-test sur l'overlay, panneau
  **fermé** par le même clic.

## QImagePicker — exemples « réels » de la doc + prop `capture` — 2026-09-25

tag: `decisions` — `filename: docui/content/docs/4.components/image-picker.md`,
`docui/app/components/demos/DnaxDemoImagePicker.vue`

La page Image Picker n'avait **qu'un exemple statique sans `v-model`** : on pouvait choisir
un fichier, rien ne s'affichait (le champ ne conserve rien par lui-même). Elle est refaite
autour de cinq démos vivantes et d'une section « Recipes » :

- **Single image (avatar)** — `v-model` simple + aperçu (URL d'objet créée/révoquée côté
  app), valeur du modèle affichée, `avatar = null` pour vider.
- **Gallery (multiple)** — `max-files`, compteur, `@add` / `@remove` / `@rejected` dans un
  journal, et vignettes cliquables ouvrant `$q.imagePreview` (les vignettes du champ ne sont
  pas cliquables : la visionneuse se construit à côté).
- **Validation** — `max-file-size` + `accept` + `max-files` : le refus n'entre jamais dans le
  modèle, il apparaît en message interne **et** via `@rejected (file, reason)`.
- **Camera (mobile)** — `capture="environment" | "user"`.
- **States** — `readonly` / `disable` avec un modèle pré-rempli de `File` fabriqués en SVG.
- **Recipes** — envoi `FormData`, images déjà en ligne (URLs) à afficher à côté du champ,
  règle « une URL d'objet, un propriétaire ».

Composant, deux ajouts que ces exemples rendaient nécessaires :

- **prop `capture`** (`boolean | "user" | "environment"`) → attribut `capture` de l'input
  (appareil photo sur mobile) ;
- **garde-fou** : si aucun `v-model` ni écouteur `@update:model-value` n'est fourni
  (`getCurrentInstance().vnode.props`), un `console.warn` explique que les fichiers choisis
  ne seront pas conservés — c'est exactement le piège de l'ancien exemple.

Vérif : `bun test packages/ui/lib` 216/216 ; `bun run generate` 141 exports ; **CDP** (dépôt
réel de fichiers dans les inputs, cf. `knowledges.md`) → avatar (1 vignette, `pixel.png ·
70 B`), galerie (`2/5 selected`, journal, 2 vignettes cliquables), validation (0 vignette,
« Type de fichier non accepté » + refus journalisés pour `.txt` et 1,4 Mo), capture
(`environment` → `user` après bascule), états (`readonly` : 2 vignettes, 0 bouton de
retrait ; `disable` : champ atténué, pas de tuile d'ajout).

## QInputCurrency — champ montant formaté, `v-model` numérique — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QInputCurrency.vue`,
`packages/ui/lib/currency.ts`, `docui/content/docs/4.components/input-currency.md`

Nouveau champ **`<q-input-currency>`** : le montant est formaté à la volée (groupement des
milliers, séparateur et décimales de la locale) et le `v-model` porte un **nombre**
(`number | null`) — jamais la chaîne affichée, jamais de parsing côté application.

- Calculs purs dans `lib/currency.ts` (+ `currency.test.ts`, 21 tests) :
  `currencyFormat` (séparateurs, décimale de la devise via `Intl`, **place du symbole** par
  `formatToParts`), `parseAmount` (brouillon : signe/entiers/décimales, l'autre séparateur
  accepté s'il est sans ambiguïté — coller `"$1,234.56"` en fr-FR ou `"1.234,56 €"` en en-US
  donne le bon montant), `draftValue`, `draftFromValue`, `formatDraft` (conserve le
  séparateur final pendant la frappe), `formatAmount`, `roundTo` (arrondi par exposant
  décimal — `1.005 → 1.01`), `applyLimits`, `stepValue`, `digitCountBefore` /
  `caretForDigitCount`.
- **Locale** : celle de la langue de `QConfigProvider` par défaut (`fr` → `fr-FR`,
  `en` → `en-US`) ; `currency` par défaut `"EUR"` ; `decimals` par défaut : celles de la
  devise (JPY → 0).
- **Le symbole est un décor** (`.q-field__currency--before|after`) : la valeur reste
  éditable et la place du symbole suit le marché (« 9 999,50 € », « $US 9 999,50 » en
  français, « €1,234.56 » en anglais).
- Bornes `min`/`max` et arrondi appliqués **au blur** (la frappe n'est jamais interrompue) ;
  `↑`/`↓` avancent de `step` (Maj ×10) ; `allow-negative` ouvre les avoirs.
- Un `name` ajoute un **input caché** avec la valeur brute : le formulaire envoie un nombre
  (`FormData.get("amount") === "49.9"`), pas un montant formaté.
- Docs : page `4.components/input-currency.md` (4 démos : basic, devise/locale, bornes,
  formulaire & états) + `DnaxDemoInputCurrency.vue`.
- Vérif : `bun test packages/ui/lib` 237/237 ; `bun run generate` 142 exports ; **CDP** →
  frappe `9876.54` → « 9,876.54 » (curseur après le 6ᵉ chiffre), `12abc3456` → 123456,
  `-12.34567` en 3 décimales → -12.345, ✕ → `null`, `5000` non borné pendant la frappe puis
  `1 000,00` au blur, `↓` → 990, USD → « $US » (convention fr-FR), JPY → « 10 000 » + modèle
  ramené à 10 000, FormData `amount = "49.9"`, états readonly/disable/error corrects.

## QBottomSheet — ombre paramétrable, adoucie en `seamless` — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QBottomSheet.vue`

Sans backdrop, l'ombre par défaut du panneau (`0 -4px 24px rgb(0 0 0 / 0.2)`) dessinait une
bande sombre sous la feuille : en `seamless` elle passe à `0 -2px 12px rgb(0 0 0 / 0.08)`.

- Nouvelle prop **`shadow`** (même forme que `rounded`) : `true` (défaut — le CSS choisit
  normal ou adouci selon `seamless`), `false` (aucune ombre), ou une valeur CSS telle quelle.
- Elle est posée en variable **`--q-bs-shadow`** (inline, avant `contentStyle` — surchargeable
  par l'application, en prop ou en CSS) et consommée par `box-shadow: var(--q-bs-shadow,
<défaut>)` ; le défaut « seamless » vit donc dans une seule règle CSS.
- Docs : la section « Seamless (no backdrop) » explique l'adoucissement et la prop, et la
  démo `demo="seamless"` propose **default / softer / none / strong**.
- Vérif : CDP sur `/docs/components/bottom-sheet` → seamless défaut
  `rgba(0,0,0,0.08) 0px -2px 12px`, `:shadow="false"` → `none`, valeur CSS → appliquée,
  panneau normal → `rgba(0,0,0,0.2) 0px -4px 24px` (défaut conservé).

## QQrcode — code QR en SVG, export PNG/SVG — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QQrcode.vue`, `packages/ui/lib/qrcode.ts`,
`docui/content/docs/4.components/qrcode.md`

Nouveau composant **`<q-qrcode>`** : encode n'importe quelle chaîne (URL, texte, vCard, wifi)
et la rend en **un seul chemin SVG**, encodable côté serveur.

- **Aucune dépendance ajoutée** : `qrcode@1.5.4` était déjà dans `packages/ui` (inutilisée) —
  elle fournit `create()` (matrice de modules, synchrone) et **rien d'autre** : le rendu, la
  mise à l'échelle, les couleurs et l'export sont ceux de dnax.ui. Types absents →
  `declare module "qrcode"` dans `shims.d.ts` (même situation que Leaflet).
- Pur dans `lib/qrcode.ts` (+ `qrcode.test.ts`, 12 tests) : `encodeQr` (jamais d'exception →
  `undefined`), `isDark`, `qrPath` (une sous-forme par plage horizontale), `qrTotalSize`,
  `qrViewBox`, `qrSize`, `svgEscape`, `qrSvg` (SVG sérialisé).
- Props : `value`, `size` (nombre → px, ou longueur CSS), `ecc` (`L|M|Q|H`, défaut `M`),
  `margin` (zone de silence en modules, **4** par défaut), `color` (`#000`), `background`
  (`#fff` — un QR doit être sombre sur clair), `label` (a11y, `role="img"`). Valeur vide ou
  trop longue → rien n'est rendu (+ `console.warn`).
- Expose **`svg()`** (markup complet : téléchargement, presse-papier, `img src`) et
  **`toDataURL({ pixelSize })`** (PNG dessiné depuis la matrice, navigateur uniquement).
- Docs : page `4.components/qrcode.md` (5 démos : contenu, tailles/zone de silence, couleurs,
  correction d'erreur + logo au centre, export) + `DnaxDemoQrcode.vue`, et une section
  « Recipes » (vCard/wifi, valeur réactive, a11y, impression).
- Vérif : `bun test packages/ui/lib` 249/249 ; `bun run generate` 143 exports ; **CDP** →
  `viewBox 0 0 33 33` pour un QR version 3 avec `margin=4`, rendu à exactement 160 px,
  `role="img"` + `aria-label`, 162 sous-formes, `fill` calculé au clic d'une couleur, `svg()`
  de 2 409 caractères, `toDataURL({ pixelSize: 4 })` → PNG **132 × 132** (IHDR relu) et
  l'aperçu `<img>` du SVG à 33 px de côté.

## QBottomSheet — prop `glass` (et `translucent` réparé) — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QBottomSheet.vue`

`glass` applique la recette glassmorphism du design system (celle de `q-header` / `q-footer` /
`q-card`) au panneau : fond `rgb(255 255 255 / 0.14)`, flou **20px** `saturate(1.6)` et
bordure claire `rgb(255 255 255 / 0.22)` (3 côtés — le bas de la feuille touche l'écran) ;
variante sombre `rgb(255 255 255 / 0.07)` + bordure `0.12`.

- Elle **prime sur `translucent`** (ordre des règles dans la section bottom-sheet) ; les
  deux sont réglables en CSS (`--q-glass-bg`, `--q-glass-blur`, `--q-translucent-bg`,
  `--q-translucent-blur`) — via `content-style`, puisque le panneau est téléporté.
- **`translucent` était cassé** : sa règle vivait dans le bloc partagé du haut de feuille,
  donc écrasée par `.q-bottom-sheet__panel { background-color: #fff }` (cf. `warnings.md`).
  Corrigé pour le bottom sheet **et** le `q-country-picker` (même piège).
- Docs : la section « Sizing & look » documente les trois surfaces (plain / translucent /
  glass) ; la démo `demo="variants"` propose un sélecteur plain / translucent / glass.
- Vérif : CDP sur `/docs/components/bottom-sheet` → plain `rgb(255,255,255)` + `backdrop: none` ;
  translucent `color(srgb 1 1 1 / 0.7)` + `blur(12px) saturate(1.4)` (donc **appliqué**) ;
  glass `rgba(255,255,255,0.14)` + `blur(20px) saturate(1.6)` + bordure `1px rgba(255,255,255,0.22)`.

## QNumericKeyboard — pavé numérique à l'écran — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QNumericKeyboard.vue`,
`packages/ui/lib/numericKeyboard.ts`, `docui/content/docs/4.components/numeric-keyboard.md`

Nouveau composant **`<q-numeric-keyboard>`** : pavé 3 × 4 (configurable) pour un code PIN, un
montant ou un numéro. La `v-model` est une **chaîne** — c'est ce qui garde les zéros de tête
d'un code (`0406`) et évite les arrondis flottants d'un montant ; l'affichage reste à
l'application (points d'un code, montant formaté…).

- Pur dans `lib/numericKeyboard.ts` (+ `numericKeyboard.test.ts`, 18 tests) : `keypadLayout`
  (les 12 touches, avec la case libre, la touche `C` ou le séparateur), `pressKey`/`pressKeys`
  (règles de saisie), `digitCount`, `decimalCount`.
- **Règles** : `maxLength` compte les **chiffres** (le séparateur ne compte pas) ;
  `maxDecimals` borne l'après-séparateur ; le séparateur ne s'insère qu'une fois (et « 0, »
  sur un champ vide, jamais en mode `numeric`) ; un `0` seul est **conservé** en `numeric`
  (code, téléphone) mais **remplacé** en `decimal` (façon calculatrice).
- Props : `modelValue`, `mode` (`numeric` | `decimal`), `maxLength`, `maxDecimals`,
  `decimalSeparator`, `clearable`, `columns`, `dense`, `dark`, `disable`, `label` (a11y).
  Events : `update:modelValue`, `press(key)` (chiffre, `separator`, `backspace`, `clear`),
  `complete(value)` (déclenché quand `maxLength` est atteint — validation automatique d'un
  code). Expose `press()`, `backspace()`, `clear()`, `value` (pour brancher un clavier
  physique ou une saisie programmée).
- `columns` passe par la variable `--q-nk-columns` (grid) ; les touches sont de vrais
  boutons (focus visible, état pressé, `touch-action: manipulation`, `aria-label` sur ⌫ et
  C) ; icône `backspace` ajoutée à `lib/icons.ts` (`lucide:delete`).
- La touche « tout effacer » n'apparaît que si une case est libre : en mode `decimal` le
  séparateur l'occupe (documenté — utiliser `clear()` ou un bouton à côté de l'affichage).
- Docs : page `4.components/numeric-keyboard.md` (3 démos : code PIN avec points et
  `@complete`, montant avec affichage `Intl`, variantes colonnes/dense/dark/disable) + une
  section Recipes (clavier physique via `press()`, accessibilité, touches mélangées).
- Vérif : `bun test packages/ui/lib` 267/267 ; `bun run generate` 144 exports ; **CDP** →
  6 touches → `040612` (zéro de tête conservé) + `@complete` « Code complet : 040612 », 7e
  touche ignorée, `1 2 , 5 0` → `12,50` (+ `⌫` → `12,5`), 4 colonnes → grille de 4 et la
  touche C vide la valeur, `dense` 42 px / normal 52 px, `dark` `rgb(31,31,31)`,
  `disable` → toutes les touches désactivées, séparateur « . ».

## QNumericKeyboard — points de progression (`show-dots`) & disposition aléatoire — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QNumericKeyboard.vue`,
`packages/ui/lib/numericKeyboard.ts`, `docui/content/docs/4.components/numeric-keyboard.md`

Deux ajouts au pavé :

- **`show-dots`** : rangée de points **au-dessus des touches** (dans la grille, `grid-column:
1 / -1`). Le total vient de, dans l'ordre : `dots` (nombre explicite) → `maxLength` → le
  nombre de chiffres saisis (« champ masqué » qui grandit). Chaque point qui se remplit joue
  un « pop » (classe `--pop` appliquée par un `watch` sur le remplissage, retirée après
  340 ms ; `prefers-reduced-motion` la neutralise). Les points sont `aria-hidden` ; une
  région `aria-live` (`.q-numeric-keyboard__sr`, masquée à l'œil) annonce « 3 sur 6 ».
- **`random`** : disposition aléatoire des **chiffres** — les touches d'édition (`separator`,
  `C`, `⌫`) ne bougent pas ; chaque touche insère toujours le chiffre qu'elle affiche.
  L'ordre est tiré **au montage côté client** et reste **stable** (jamais re-tiré à chaque
  touche, sinon la saisie serait impossible) ; `shuffle()` (exposé) en retire un nouveau
  (pattern : après `@complete` ou un bouton). Pur dans `lib/numericKeyboard.ts` :
  `shuffledDigits(rng?)` (Fisher–Yates, `rng` injectable) + `applyDigitOrder(keys, order)`.
- Variables CSS : `--q-nk-dot-size` (12 px, 10 px en `dense`) ; styles ajoutés **dans la
  section QNumericKeyboard** de `main.css` (pas de bloc partagé — cf. `warnings`).
- Docs : la page passe à 5 démos (`pin`, `dots`, `random`, `amount`, `states`) ; la recette
  « Shuffled keys » (qui disait « le composant n'a pas de prop `random` ») est remplacée par
  « Fresh layout per attempt » (`shuffle()`).
- Vérif : `bun test packages/ui/lib` **272/272** (+5 tests `disposition aléatoire`) ;
  **CDP** → 4 rangées de points (6 / 4 rempli 2 / 4 rempli 4 / 4 rempli 0) ; pavé `random`
  → `4687930215` (permutation, case 9 `empty`, case 11 `backspace`) ; « Mélanger » →
  ordre changé ; 4 touches → `@complete` → **ordre re-tiré** + annonce « 4 sur 4 » ; 3 clics
  sur le PIN → 3 points remplis + `--pop` ×3 + « 3 sur 6 » ; `aria-live=polite`, points
  `aria-hidden`, `sr` `clip-path: inset(50%)`, taille de point 12 px.

## QSpreadsheet — type `multiselect` (choix multiples, en plus de `select`) — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QSpreadsheet.vue`,
`docui/content/docs/4.components/spreadsheet.md`,
`docui/app/components/demos/DnaxDemoSpreadsheet.vue`

`QSpreadsheetCellType` gagne **`multiselect`** à côté de `select`. Réponses aux questions
récurrentes : « le `select`, c'est quoi ? » → **choix unique** rendu par une liste d'`options`
(éventuellement en badges `chip`) ; « comment sont stockées les valeurs ? » → dans la ligne,
clé = `column.name`, et la **forme dépend du `type`** :

| Type                                | Valeur stockée                                                              |
| ----------------------------------- | --------------------------------------------------------------------------- |
| `string` / `text` / `email` / `url` | string                                                                      |
| `number` / `integer`                | number (entier tronqué pour `integer`)                                      |
| `boolean`                           | true / false                                                                |
| `date` / `datetime`                 | ISO `YYYY-MM-DD` / `YYYY-MM-DDTHH:mm`                                       |
| `select`                            | le **`value`** d'une option (jamais le libellé) — `"high"`                  |
| `multiselect`                       | un **tableau** de `value`s — `["design","backend"]`, `[]` si vide           |
| toute                               | la **source** de la formule si elle commence par `=` (affichage = résultat) |

- Décision : `multiselect` stocke un **tableau** (et non une chaîne séparée par des virgules)
  → tableau vide = « vide » (pour `clearCell` / `clearSelection` / `required`), et le filtre
  peut compter **une valeur par élément** (ligne retenue si au moins une est autorisée).
- Lecture unique des libellés par `choiceText(col, raw)` + `multiValues` / `multiLabels` :
  copie (TSV), export CSV, find/replace, tri, `title`, filtre et affichage restent cohérents
  et montrent toujours les **libellés**, jamais les `value`s stockés.
- Édition : réutilise le panneau de `select` (`--select` + `--multi`) mais **chaque clic coche
  et écrit tout de suite** (l'éditeur reste ouvert, un `cell-change` par bascule) ;
  `commitEdit` **ne re-coerce pas** un `multiselect` (le champ n'est qu'une recherche).
- Docs : nouvelle section « Single & multiple choice » (démo `choice` : `select` + `multiselect`
  avec chip + `multiselect` sans chip) et tableaux « Data model » complétés.
- Vérif : `bun test packages/ui/lib` 272/272 (aucun test unitaire ajouté — le composant n'en a
  pas) ; **CDP** → voir `knowledges.md` (badges, coche/décoche live, `Enter`, scalaire du
  `select`, filtre par valeur).

## QNumericKeyboard — `dots-size`, `error` / `error-message`, retour à l'état initial — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QNumericKeyboard.vue`,
`docui/content/docs/4.components/numeric-keyboard.md`,
`docui/app/components/demos/DnaxDemoNumericKeyboard.vue`

- **`dots-size`** : nombre → px, chaîne prise telle quelle (`"1.2rem"`), publiée en
  `--q-nk-dot-size` **en style inline sur la racine** → prioritaire sur `dense` (qui pose 10 px
  par classe), le défaut (12 px) restant en CSS. `rootStyle` remplace l'ancien `:style` inline.
- **`error` + `error-message`** : classe `--error` sur la racine + `aria-invalid="true"`, points
  pleins en `var(--negative)` (bordures des points vides : `color-mix(negative 45%, transparent)`)
  et message en `role="alert"` **sous** le pavé (`grid-column: 1 / -1`, `color: var(--negative)`).
  Les règles d'erreur sont déclarées **après** les variantes `--dark` : à spécificité égale
  (0,2,0), l'ordre du fichier décide — l'erreur doit gagner (cf. `warnings`).
- **Retour à l'état initial** : l'erreur est remise à zéro **quand l'utilisateur vide le pavé**
  (`next === ""` dans `onKey`, donc aussi via `backspace()` / `clear()` exposés) → `errorReset`
  masque points rouges + message **sans dépendre du parent**, et `update:error(false)` est émis
  pour `v-model:error`. Une **nouvelle** erreur (la prop repasse à vrai) remet `errorReset` à faux.
  Décision : le reset se fait sur l'**effacement par l'utilisateur**, pas sur un changement de
  `modelValue` — un parent qui pose `error = true` **et** vide la valeur dans le même tick ne voit
  donc pas son erreur disparaître aussitôt.
- Docs : section « Error state » (démo `error` avec `v-model:error`) + `dots-size` documenté dans
  « Progress dots » ; la page passe à **6 démos**.
- Vérif : `bun test packages/ui/lib` 272/272 (le composant n'a pas de test unitaire) ; **CDP** →
  largeurs de points observées 12 / 18 / 10 (dense) / 16 px ; mauvais code → `--error`,
  `aria-invalid="true"`, message `role="alert"`, points `rgb(193, 0, 21)` (= `--negative`) ;
  tout effacer → plus de `--error`, message absent, `error = false` (via `v-model:error`) ;
  2ᵉ erreur → re-affichée ; `123456` → aucune erreur.

## Doc QSpreadsheet — tableau exhaustif des « Cell types » en tête de page — 2026-09-25

tag: `decisions` — `filename: docui/content/docs/4.components/spreadsheet.md`

Consigne utilisateur : « les cell types doivent être **tous** listés dans un tableau **avant** de
passer aux exemples ».

- La section `## Cell types` a été **remontée juste après l'intro** (elle est désormais la 1ʳᵉ
  section H2 de la page) et commence par un **tableau exhaustif** des 11 valeurs de
  `QSpreadsheetCellType` : `type` · **Editor** · **Stored value** · **Rendering / notes**.
  Deux règles transverses le suivent (valeur `=` = formule sauf `boolean` / `select` /
  `multiselect` ; cellule vide = `null`, `multiselect` vide = `[]`), puis la démo `types`
  d'origine, **déplacée avec la section** (un seul `demo="types"` dans la page).
- Le tableau « Column type | Stored value | Example » de « Data model → Rows » a été
  **supprimé** au profit d'un renvoi au tableau des types : une seule table de référence, pas de
  doublon (règle : une info, un endroit). Idem dans « Single & multiple choice » : son petit
  tableau redondant a été remplacé par deux puces qui apportent l'info **complémentaire** —
  l'éditeur (`select` : filtre + `Entrée` choisit et ferme ; `multiselect` : cases à cocher,
  écriture immédiate, `Entrée` ferme si le filtre est vide).
- L'intro n'énumère plus les types (elle renvoie au tableau) ; la ligne `type` du schéma des
  colonnes y renvoie aussi ; la doc de validation précise que sur un `multiselect` les règles
  s'appliquent **par valeur** et que `[]` vaut vide.
- Vérif (CDP, page réelle) : H2 dans l'ordre — Cell types, Inline editing, …, API ;
  `cellTypesIsFirstSection: true` ; en-têtes du tableau = `type, Editor, Stored value,
Rendering / notes` ; **11 lignes** = string, text, number, integer, email, url, boolean, date,
  datetime, select, multiselect ; la démo suit le tableau (10 colonnes) ; **aucune erreur
  console`. MDC équilibré (15 `::prose-show-case`/ 15`::`) ; le seul `<table>` restant dans la
  section « Single & multiple choice » est celui de la **grille** (QSpreadsheet est un tableau
  HTML) — aucun tableau Markdown.

## QSpreadsheet — suivi des modifications (`dirty` + `changes`) — 2026-09-25

tag: `decisions` — `filename: packages/ui/components/QSpreadsheet.vue`,
`packages/ui/lib/spreadsheetChanges.ts`, `docui/content/docs/4.components/spreadsheet.md`

**Concept** : un **delta** entre un état de **référence** (« chargé / enregistré ») et l'état
courant — `v-model:dirty` (l'indicateur) + `v-model:changes` (le détail, organisé en lignes et
feuilles ajoutées / modifiées / supprimées).

- **Architecture : diff de deux photographies, jamais un journal d'opérations.** Le composant
  photographie le document avec `buildDocument()` (exactement ce que renvoie `toJSON()`) et
  `diffDocuments()` (pur, `lib/spreadsheetChanges.ts`, 23 tests) le compare à la référence.
  Conséquences voulues : juste quels que soient les chemins de mutation (édition, collage,
  recopie, tri, réordonnancement, import CSV, `loadDocument`…) ; état **net** rapporté (retaper la
  valeur d'origine ⇒ rien) ; et « modifié » = littéralement « `toJSON()` a changé ».
- **Organisation par niveau** (comme le modèle de données) : `rows` (identité = `_key`) et
  `sheets` (identité = `key`), chacun en `added` / `updated` / `deleted`, plus `extras`
  (`formats`, `widths`, `rowHeights`, `filters`, `rules`, `merges`, `hiddenRows`, `hiddenCols`).
  Une feuille ajoutée **emporte ses lignes** dans `sheets.added` (pas de doublon dans `rows`) ;
  `active` (onglet courant) et `version` sont ignorés ; `count` = lignes + feuilles, **+1** si
  `extras` (l'indicateur reste parlant pour une mise en forme seule).
- **Règles de comparaison** : `null` / `undefined` / `""` équivalents (« vide ») ⇒ ajouter une
  colonne vide ne marque aucune ligne ; seules les colonnes du **schéma courant** sont comparées
  ⇒ supprimer une colonne ne produit pas une modification par ligne (c'est
  `sheets.updated[].changed = ["columns"]`) ; les tableaux (`multiselect`) sont comparés élément
  par élément.
- **Cycle de vie de la référence** : posée à `onMounted` ; **reposée** quand `rows` / `columns` /
  `sheets` sont remplacés **de l'extérieur** (le test d'écho existant `v !== state.value`,
  `v !== cols.value`, `v === localSheets.value` distingue un nouveau document de notre propre
  emit) et après `loadDocument()`. Méthodes exposées : `acceptChanges()` (nouvelle référence,
  après un save), `revertChanges()` (revient à la référence via `loadDocument` — l'historique
  undo/redo est donc réinitialisé), `getChanges()`.
- **Déclencheur** : un `watch` à `flush: "post"` sur `[state, cols, localSheets, cellFmt,
colWidths, rowHeights, filters, condRules, merges, hiddenRows, hiddenCols]` (tous **remplacés**,
  jamais mutés en place) ⇒ un seul diff par cycle, même pour un collage de 100 cellules. Le
  renommage de feuille (`s.name = …`, mutation en place) appelle `recomputeChanges()`
  explicitement. ⚠ `sheetMeta` est volontairement **hors** de la liste : `buildDocument()` le
  réécrit (`sheetMeta.value = {…}`) ⇒ boucle infinie sinon.
- Props `showChanges` (défaut **true** — indicateur dans la barre d'état), `dirty`, `changes` ;
  events `update:dirty` / `update:changes` ; i18n `modified` / `rowsAdded|Updated|Deleted` /
  `sheetsAdded|Updated|Deleted` / `formatted`. Types ré-exportés par le SFC et par
  `packages/ui/index.ts`.
- Vérif : `bun test packages/ui/lib` **295/295** (+23) ; **CDP** → édition → « 1 modified » /
  « 1 row(s) updated » ; retaper la valeur d'origine → éteint (état net) ; gras →
  `extras: ["formats"]` + « 1 modified » ; `acceptChanges()` → éteint ; éditer puis
  `revertChanges()` → valeur restaurée + éteint ; classeur → +1 feuille « 1 sheet(s) added »,
  renommage « · 1 sheet(s) updated », suppression « 1 sheet(s) updated » (aucun faux positif) ;
  aucune erreur console.

## Doc Heatmap — trois exemples (dont un `visualMap` personnalisé) — 2026-09-28

tag: `decisions` — `namespace: dnax.ui` — `filename: docui/content/docs/5.charts/08.heatmap.md`,
`docui/app/components/demos/DnaxDemoChart.vue`

Demande : « pour la heatmap fait 3 exemples dans la doc ».

- La démo `demo="heatmap"` devient un empilement `demo-chart demo-stack` de **3 cartes** (même jeu
  `temps`), reflété à l'identique dans le bloc `#code` de `08.heatmap.md` :
  1. `fill` numérique (`'temp'`) + `labels: true` → rampe = palette des séries, valeur imprimée ;
  2. `fill` constant (`'primary'`) → grille unie (`visualMap` caché), la valeur passe par un canal
     `title` (`(d) => \`${d.temp} °C\``) ;
  3. échelle personnalisée via l'échappatoire `:options="{ visualMap: […] }"`.
- La section « The value — `fill` » précise désormais que l'échappatoire `options` **remplace**
  l'échelle émise (fusion superficielle — voir `warnings.md`) et que la mise en page complète doit
  être fournie. Une phrase sous la démo annonce les trois variantes.
- Piège associé : le commentaire du composant de démo ne doit pas nommer le moteur de rendu
  (règle « vocabulaire de la doc ») — un « ECharts » y avait fui, corrigé en « le moteur de rendu ».
- **4ᵉ exemple dédié** : « A contribution calendar » (`demo="heatmap-github"`) — 20 semaines ×
  7 jours, `visualMap` `piecewise` à 5 paliers façon GitHub, tooltip par cellule. Données
  **déterministes** (hash entier — pas de `Math.random()` au rendu, cf. `warnings.md`) : même
  rendu serveur/client. Colonnes = lundi de chaque semaine ; `QChartAxis` n'ayant pas d'option
  pour masquer les libellés, l'axe les élague via `hideOverlap`.

## Doc Dot — nuage de points + droite de régression — 2026-09-28

tag: `decisions` — `namespace: dnax.ui` — `filename: docui/content/docs/5.charts/04.dot.md`,
`docui/app/components/demos/DnaxDemoChart.vue`

Demande : « dans dot ajoute aussi un exemple de type scatter pour une régression linéaire ».

- Nouvelle démo `demo="dot-trend"` + section « A trend line » dans `04.dot.md` : un `dot`
  (scatter, `r: 4`) et un second mark `line` (deux points = les extrémités de la droite),
  ajustement **moindres carrés** calculé dans le script.
- Données **déterministes** (hash entier `noise`, pas de `Math.random()`) — cf. `warnings.md`.
- Piège documenté : dès qu'un mark `line` est présent, l'info-bulle devient **d'axe**
  (`axisTooltip` dans `chart.ts`), donc le `title` par point d'un `dot` n'est pas utilisé — les
  séries sont nommées (`name`) pour la légende.
- À savoir : le mark `line` dessine ses **extrémités** comme marqueurs (`symbolSize` 5, non
  débrayable) — visible sur une droite de régression à deux points.

## QTime — champ heure (`v-model`), panneau `placePopover` — 2026-09-28

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/components/QTime.vue`,
`docui/app/components/demos/DnaxDemoTime.vue`, `docui/content/docs/4.components/time.md`

Nouveau composant `QTime` (absent du catalogue jusqu'ici, cf. `knowledges.md`
« Inventaire composants »), à l'API Quasar `<q-time v-model="t" format24h now-btn />`.

- **Format de valeur = toujours 24 h** : `"HH:MM"`, ou `"HH:MM:SS"` si `withSeconds`.
  `format24h` (défaut `true`) ne change **que** l'affichage et la saisie (`h:mm AM/PM`) —
  comme Quasar. Un suffixe AM/PM tapé (`2:30 PM`) ou présent dans `modelValue` est converti.
- **Placement = `lib/datePicker.ts` (`placePopover`)**, comme le mode `popover` de
  QDatePicker ; mesure `getBoundingClientRect` (ancre = bas du **champ**, pas de la racine,
  pour ignorer la zone hint/erreur) + `window.innerWidth/Height`, appelé **après** `nextTick`
  (largeur réelle), repositionné sur `resize` / `scroll` (capture).
- `position` (`bottom-start` | `bottom-end` | `top-start` | `top-end`, défaut `bottom-start`) :
  le côté demandé est honoré quand la place le permet (≥ 120 px), sinon la **bascule
  automatique** du helper reprend la main (contrairement à QSelect où `top`/`bottom` forcent
  sans bascule) ; le suffixe `-start`/`-end` règle l'ancrage **horizontal** du panneau.
  Dernier emplacement conservé à la fermeture (l'animation de sortie en dépend).
- **Colonnes** : heures (`hourStep`) / minutes (`minuteStep`) / secondes (si `withSeconds`).
  Pas de 4ᵉ colonne meridian : en 12 h la colonne heures liste **1–12** et un basculeur
  **AM/PM** vit dans le pied du panneau (la spec demandait exactement 3 colonnes).
  Les **secondes suivent `minuteStep`** (aucune prop `second-step` dans l'API demandée).
  Item courant `aria-selected="true"`, colonne remise sur l'item courant
  (`scrollIntoView({ block: "nearest" })`) à l'ouverture et après chaque sélection.
- **Fermeture** : clic extérieur en **phase de CAPTURE** + `Échap` (cf. `decisions.md`).
  Choix documenté : **la sélection d'un item NE ferme PAS le panneau** (l'utilisateur règle
  heures puis minutes avant de cliquer dehors) ; `Entrée` valide la saisie **et** ferme.
  Le panneau porte `@mousedown.prevent` pour ne pas voler le focus du champ.
- **Saisie clavier** : parseur tolérant (`9:5`, `09:05`, `09h05`, `9.5`, `9 05`, `2:30 PM`) —
  valeurs **bornées** (`h` 0–23, `m`/`s` 0–59) ; une saisie illisible est **ignorée** (retour à
  la valeur courante). Flèches ↑/↓ (champ focus, panneau **fermé**) : ± `minuteStep`, ± 1 h
  avec `Shift` (rebouclage 24 h).
- `disable`/`readonly` : ni ouverture ni modification ; `aria-haspopup="dialog"`,
  `aria-expanded`, `aria-disabled`. Emits `update:modelValue` / `open` / `close` ; méthodes
  exposées `show` / `hide` / `toggle` ; slot unique `#label`.
- **Sombre** : `--dark` sur la racine **et** ancêtre `.dark` (`.dark .q-time__x` en scoped).
  Le panneau est **téléporté** → il porte sa propre classe `q-time__panel--dark`.
- **Survol des items = `var(--muted)`**, pas `var(--accent)` : le thème des docs
  (`docui/app/assets/css/main.css`) ne définit pas `--accent`, qui vaut donc le **violet
  Material** de dnax.ui (`#9c27b0`) — exactement le piège déjà noté dans `main.css`
  (« `--accent` ≠ surface de survol shadcn »).
- **À FAIRE (hors périmètre de la tâche)** : `bun run generate` pour exporter `QTime` dans
  `packages/ui/index.ts` — sinon l'onglet **Props** de `<dnax-api name="QTime">` reste vide
  (le runtime ne résout pas `QTime`). Le module Nuxt auto-importe en revanche `<q-time>`
  (scan du dossier `components`), donc la démo fonctionne sans ce build.
- Vérif : `diagnostics` sur `QTime.vue` et `DnaxDemoTime.vue` → **0 erreur / 0 warning**.
  Les erreurs restantes du projet (`chart.ts`, `DnaxDemoChart.vue`, `QDatePicker.vue`,
  `tsconfig.json`) sont **préexistantes**, non touchées.

## QTimeline + QTimelineEntry — frise chronologique verticale — 2026-09-28

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/components/QTimeline.vue`,
`packages/ui/components/QTimelineEntry.vue`

Famille ajoutée (lacune du catalogue, cf. `knowledges.md`). Deux composants,
conventions shadcn-vue / API Quasar.

- **QTimeline** = conteneur `tag` (défaut `ul`, `role="list"`) : `color` (défaut `primary`),
  `dark`, `layout` (`dense|comfortable|loose`, défaut `comfortable`). Il **dessine le rail**
  (`::before` 1px, centré à 50 %) et pose les variables CSS `--q-timeline-color`,
  `--q-timeline-color-foreground`, `--q-timeline-gap`.
- **QTimelineEntry** = `li` (`role="listitem"`) : `heading`, `tag`, `side`, `icon`, `avatar`
  (`avatar` > `icon`), `title`, `subtitle`, `color`, `dark`. Slots `#default`, `#title`,
  `#subtitle`, `#icon` (remplace le **contenu** de la pastille, le cercle est conservé).
- **Alternance automatique** : sans `side`, l'entrée reçoit `q-timeline__entry--auto` et le CSS
  de **son propre** `<style scoped>` la place à gauche sur `:nth-child(odd)`, à droite sur
  `:nth-child(even)` (impair → gauche). Un `heading` (aussi `li`) **compte** dans l'alternance,
  comme Quasar. `side="left|right"` fige le côté (classe `--left`/`--right`).
- **Couleur héritée** : `QTimeline` pose `--q-timeline-color` sur sa racine ; la pastille de
  l'entrée la lit (`background: var(--q-timeline-color, var(--primary))`). En plus du CSS,
  `provide`/`inject` d'une clé **locale** `qTimelineKey` (`Symbol("q-timeline")`) transmet
  `{ color, layout }` (un `ComputedRef<TimelineContext>`) — repli `color ?? "primary"`,
  `layout ?? "comfortable"` si l'entrée est hors conteneur. Le `layout` pilote `--q-timeline-gap`
  (12/26/42 px).
- **`dark`** : pose des variables (`--q-timeline-fg`/`-muted`/`-surface`) en **inline**, donc
  héritées à travers la frontière de slot (un style `scoped` du conteneur ne peut pas cibler le
  contenu du slot) ; le mode sombre **ambiant** est déjà couvert par les jetons.
- **Suivi** : les deux composants **ne sont pas encore exportés** par `packages/ui/index.ts`
  (interdit dans cette tâche) → lancer `bun run generate` (ou `cd packages/ui && bun run generate`)
  pour que `@dnax/ui/runtime` les expose (nécessaire à la table Props de `:dnax-api`).
  Les démos et l'auto-import Nuxt (scan du dossier `components/`) fonctionnent sans ça.
- Docs : `docui/content/docs/4.components/timeline.md` (+ `DnaxDemoTimeline.vue` : `basic`,
  `heading`, `icons`). Diagnostics propres (aucun build lancé).

## QPopupProxy — panneau ancré ↔ dialogue selon la largeur — 2026-09-28

tag: `decisions` — `namespace: dnax.ui` — `filename:
packages/ui/components/QPopupProxy.vue`, `docui/content/docs/4.components/popup-proxy.md`,
`docui/app/components/demos/DnaxDemoPopupProxy.vue`

Demande : créer `QPopupProxy` (proxy de popup à la Quasar) : **même contenu, même API**,
rendu en **panneau ancré au parent** (`position: fixed`, téléporté dans `<body>`) sur grand
écran, et dans un **`QDialog` centré** sous `breakpoint` (défaut `599`).

- **Pas de déclencheur propre** : comme `QTooltip`, une ancre `<span>` invisible
  (`display:none`, `aria-hidden`) est rendue DANS la cible ; `anchorEl.value.parentElement`
  retrouve l'élément parent même après le Teleport (qui couperait le lien DOM). Ouverture
  programmatique via `show()` / `hide()` / `toggle()` (`defineExpose`).
- **`v-model` optionnel** : détecté par `getCurrentInstance()?.vnode.props` (une prop Boolean
  non passée vaut `false`, pas `undefined` — cf. `QTooltip`) ; sinon état interne.
- **Positionnement** : reprise de `placePanel` de `QBtnActions` (point d'ancrage +
  `translate` en %, cf. `knowledges.md`), avec clamp viewport calculé sur `offsetWidth/Height`
  mesurés (2ᵉ passage après `nextTick`).
- **Bascule live** : `windowWidth` initialisé à `1024` (identique serveur/client → aucun
  mismatch d'hydratation, cf. `warnings.md`) puis mis à jour au montage ; `isWide =
windowWidth >= breakpoint` choisit le rendu, un `watch(isWide)` re-ancre et re-focus.
- **Focus** : premier élément focusable (ou le panneau `tabindex="-1"`) à l'ouverture,
  restauration du focus de départ à la fermeture.
- **Fermeture** : `mousedown` document en **phase de CAPTURE** (cf. `decisions.md` — sinon un
  `@mousedown.stop` parent bloque) + `Échap`, sauf `persistent` ; en mode étroit c'est
  `QDialog` qui gère backdrop/Échap (`persistent` transmis).
- **Styles scoped** dans le SFC (pas de `main.css`) : `--card`/`--border`/`--foreground`,
  `--q-z-menu` (3200), `--radius`/`--q-radius` ; dark via `.dark .q-popup-proxy__panel` et
  `.q-popup-proxy__panel.dark` (panneau téléporté hors du conteneur du provider).
- **Hors périmètre (assumé)** : `packages/ui/index.ts` non modifié (consigne) — la page
  `:dnax-api{name="QPopupProxy"}` n'aura donc pas l'onglet **Props** tant que l'export n'est
  pas ajouté (`bun scripts/generate-exports.ts`) ; les onglets Slots/Events/Methods, eux,
  viennent de l'analyse statique du SFC (`docui/scripts/dnax-ui-meta.ts`).

## QTiptap supprimé du design system — 2026-09-28

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/index.ts`

Demande : « supprime q-tiptap ». L'éditeur de texte riche est retiré (déjà plus fourni du
tout : `QEditorJs` avait été supprimé le 2026-09-17). Aucun remplacement.

- Fichiers supprimés : `components/QTiptap.vue`, `components/internal/QTiptap{Table,TaskItem}View.vue`,
  `lib/tiptap-{table,task-list}.ts`, `docui/.../demos/DnaxDemoTiptap.vue`,
  `docui/content/docs/4.components/tiptap.md`.
- `packages/ui/index.ts` régénéré (`bun scripts/generate-exports.ts`) ; toutes les dépendances
  `@tiptap/*` retirées de `packages/ui/package.json` ; règles `.q-tiptap*` retirées de
  `styles/main.css`.
- Pièges à ne pas réintroduire : `EditorContent` v3 ne propage pas les attributs (d'où le
  conteneur `.q-tiptap__editor` + `min-height: inherit`) ; l'extension `FontSize` doit être
  **enregistrée** (`@tiptap/extension-text-style`) sinon `setFontSize` échoue en silence ;
  `isActive("table")` est faux au curseur dans une cellule (remonter les ancêtres `$from.node(depth)`).

## QInputChat — composer de chat (textarea, options, fichiers, menu « + ») — 2026-09-28

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/components/QInputChat.vue`

Champ « chat » : textarea multiligne auto-extensible, bouton d'envoi intégré, pastilles
d'options activables (`v-model:options`), bouton « + » à menu (actions + pièce jointe) et
fichiers joints (`v-model:files`). Périmètre : composant, démo `DnaxDemoInputChat.vue`, page
`4.components/input-chat.md`.

- Racine `.q-input-chat` + modifiers `q-field--outlined|filled|borderless|dense|error|rounded`
  (modèle QInputTag) ; à l'intérieur `.q-field__control` / `.q-field__native` /
  `.q-field__bottom`, textarea `class="q-field__native q-input-chat__native"` ; styles
  **scoped dans le composant** (jamais `styles/main.css`).
- Types exportés (bloc `<script lang="ts">`, comme QTimeline) : `ChatOption` (`label`
  requis, `icon?`, `value?`, `_id?`, `active?`, `disable?`) et `ChatAction` (`label?`,
  `icon?`, `iconRight?`, `value?`, `disable?`, `separator?`, `title?`, `onClick?` — mêmes
  champs que `BtnAction` de `QBtnActions`, mappage direct). **`side` et `active` retirés de
  `ChatAction`** : la sélection est le rôle d'`options`, les actions vivent dans le menu du
  « + ».
- Props : message, placeholder, label, hint, error, errorMessage, counter, maxlength,
  rows (1), maxRows (6), autogrow (true), sendIcon, sendLabel (`Send`), sendColor,
  sendOnEnter (true), clearOnSend (true), disableSendWhenEmpty (true), loading,
  **options** ([]), **actions** ([]), **actionsIcon** (`lucide:plus`), **actionsLabel**
  (`More actions`), **files** ([]), **accept**, **multiple** (true), **attach**
  (`true|string` ; défaut effectif = activé si `accept` fourni, libellé `Add file`),
  **showFiles** (true), padding, outlined/filled/borderless/dense, radius, dark, disable,
  readonly, safeArea (true → safe-area basse, chaîne 0 → constant() → env()).
- Emits : `update:message`, `update:options` (**nouveau tableau**), `update:files`,
  `option` (`{ option, active }`), `send` (texte trimé), `clear`, `action`
  (`{ action, value }`), `focus`, `blur`.
- Slots : `prepend`/`append` (inline), `options` (remplace les pastilles), `files`
  (remplace les chips de fichiers), `actions` (remplace le « + » et son menu), `tools`
  (droite, avant l'envoi), `send`, `hint`, `error`.
- **Options** : état interne `localOptions` synchronisé sur la prop par `watch` (fonctionne
  **avec ou sans** `v-model:options`) ; au clic, `map` + toggle de `active` (option retrouvée
  par `_id`, sinon par index), puis `update:options` (nouveau tableau) + `option`.
  `disable` → ignoré.
- **Fichiers** : `<input type="file" hidden :accept :multiple>` interne ; l'entrée
  « joindre » du menu du « + » l'ouvre. Au `change`, ajout aux fichiers courants avec
  déduplication `name+size+lastModified`, puis `input.value = ''` (re-choisir le même
  fichier) ; émission `update:files`. Chips retirables (nom + taille Ko/Mo, ✕ → retire).
  État interne `localFiles` synchronisé (`watch`).
- **Menu du « + »** : `<q-btn-actions>` (`flat`, `dense`, `round`, `no-caps`,
  `dropdownIcon` chevron-bas) ; `:actions` = [entrée attach (si activée) + actions mappées].
  Entrée attach marquée par une **valeur sentinelle** (`ATTACH_VALUE`) ; les entrées portent
  une référence `__chatAction` pour retrouver le `ChatAction` d'origine au `@select-action`
  (QBtnActions renvoie `value`, sinon l'entrée elle-même). `onClick` local puis
  `emit('action', …)`.
- Barre (`.q-input-chat__toolbar`) rendue si `options.length || #options || actions.length ||
#actions || #tools || attach` : options à gauche, puis le « + » ; à droite `#tools` +
  envoi. Sans barre, le bouton d'envoi reste inline dans le contrôle.
- Prop `padding?: string` : valeur CSS posée en `--q-input-chat-padding` sur le contrôle.
- Prop `paddingOptions?: string` (`padding-options`) : valeur CSS posée en
  `--q-input-chat-options-padding`, lue en `padding-inline` (gauche/droite) de
  `.q-input-chat__toolbar`.
- **Hauteur d'une ligne du textarea** : variables `--q-input-chat-field-height` /
  `--q-input-chat-field-padding` sur la racine — 44px/12px par défaut (champ « basic » plus haut
  qu'un champ simple), 38px/9px si `padding` fourni (`q-input-chat--custom-padding`), 32px/6px en
  `dense`.
- **Envoi inline (mode basic / autogrow)** : `.q-input-chat__control .q-input-chat__send`
  à 30px (`--q-btn-h`) + `font-size: 12px`, `flex: none`, `align-self: flex-start` +
  `margin-top` = demi-différence avec la ligne → centré sur une ligne, **en haut à droite**
  quand le textarea grandit. La **copie de la barre** (`.q-input-chat__tools .q-input-chat__send`)
  est aussi à 30px (alignée sur les pastilles/outils), sans marge.
- Methods (`defineExpose` forme explicite) : `focus`, `blur`, `clear`, `send`. Bouton
  d'envoi = `<q-btn round type="button">`, désactivé si disable/readonly/loading ou
  (`disableSendWhenEmpty` && trim vide).
- Démo `DnaxDemoInputChat.vue` : `options`, `files`, `actions`, `deepseek`, `vibe`, `tools`
  (+ `basic`/`variants`/`states`/`slots`/`autogrow`) ; maquettes DeepSeek/Vibe sur conteneur
  arrondi sombre (classe `dark`) + composer `borderless` (le « + » vient du composant ;
  `#append` porte le menu « Rapide ⌄ » + micro pour Vibe).
- **Hors périmètre (assumé)** : `styles/main.css` non modifié ; `QInputChat` exporté par
  `packages/ui/index.ts`. `docs/public/llms.txt` et `docui/app/data/menu.ts`
  (`bun scripts/gen-menu.ts`) restent à mettre à jour.

## QSelect `use-search` — comportement de la recherche + section doc — 2026-09-29

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/components/QSelect.vue`,
`docui/content/docs/4.components/select.md`, `docui/app/components/demos/DnaxDemoSelect.vue`

Demande : il n'y avait pas d'exemple de `<q-select use-search>`, et le champ de recherche
devait s'effacer (1) à la sélection d'un élément et (2) au clic extérieur sans sélection.

- **Comportement** : dans `select()` (branche simple), après `closePopup()` la `query` est
  vidée (`query=""` + `emit("update:inputValue", "")`) → le champ d'affichage reprend le label
  de la sélection, plus le filtre. Dans `closePopup()`, si `query !== ""` **et** `!hasValue`,
  la recherche est abandonnée (clic extérieur, backdrop, Échap, ×) — garde `!hasValue` pour
  ne pas toucher au cas « on change une valeur déjà sélectionnée » (là c'est la branche
  `select()` qui nettoie, car `props.modelValue` n'est pas encore à jour dans le même tick).
  En `multiple`, la recherche **reste** (on continue de filtrer pour sélectionner d'autres).
- **Doc** : nouvelle section « Search (`use-search`) » dans `select.md` + démo
  `demo="search"` de `DnaxDemoSelect.vue` (liste de villes, fuzzy fuse.js). Le `ref<string>`
  de la démo `direction` était un `SelectPopupPosition` → typé explicitement (erreur TS
  préexistante corrigée au passage).

## QDatePicker popover — cercles de dates plus petits, calendrier resserré — 2026-09-29

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/styles/main.css`,
`packages/ui/lib/datePicker.ts`

Demande : en mode `popover`, trop d'espace entre les dates et cercles trop gros.

- **Cause racine** : `.q-date-calendar__day` est `width: 100%` + `aspect-ratio: 1` dans une
  grille `repeat(7, 1fr)` → le cercle grandit avec la largeur du panneau (popover 360px →
  cercles ~46px). Correction : **plafond `max-width: 34px`** + `justify-self: center` — la
  pastille ne dépend plus de la largeur (protège aussi le mode `inline` sur conteneur large).
- `.q-date-calendar` : `padding` 12→10px, `gap` 8→6px. `.q-date-calendar__weekdays` reçoit le
  même `gap: 2px` que les semaines (les libellés s'alignent sur les colonnes des jours).
- Panneau popover : `width` 360→**300px** (`.q-date-picker__sheet--popover`) et
  `POPOVER_FALLBACK_WIDTH` 360→**300** (largeur de repli du 1er rendu, `lib/datePicker.ts`).
- Vérif : `bun test lib/datePicker.test.ts lib/chart.test.ts` → **90 pass / 0 fail**
  (le test de repli utilise la constante, pas la valeur). Diagnostics propres. Aucun build lancé.

## Entrées du package @dnax/ui : `./runtime` (léger) vs `./registry` (barrel) vs `.` — 2026-09-29

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/package.json`, `packages/ui/runtime.ts`,
`packages/ui/module.ts`

Contrat des sous-entrées, après le bug « `/runtime` = barrel → `qrcode` au boot » (cf. `warnings.md`) :

- **`"."` → `index.ts`** — le barrel complet (tous les composants). Entrée des **consommateurs**
  (`import { QBtn } from "@dnax/ui"`). ⚠️ **Interdite en interne** : Nuxt bloque l'import de l'entrée
  d'un module depuis le code de l'app (`null:import-protection` / impound).
- **`"./runtime"` → `runtime.ts`** — entrée **légère** des **plugins/directives** : API
  overlay/directive, composables `$q` (`usePlugin`, `useDialogPluginComponent`…), et les **providers**
  `$q` montés au boot. **Ne réexporte jamais `index.ts`.** C'est ce qu'importent les templates de
  `module.ts` et les plugins de l'app hôte.
- **`"./registry"` → `index.ts`** — le barrel en accès **explicite/opt-in**, pour le code qui résout un
  composant **par son nom** (`docui` : `DnaxApi.vue`, `useComponentDocs.ts`). Contourne la protection
  d'import sans affaiblir `./runtime`.
- **`"./module"` → `module.ts`** — le module Nuxt.

Règle générale : **une sous-entrée _runtime/plugin_ ne doit jamais pointer sur `index.ts`** ; si du
code a besoin du barrel, il prend `"./registry"` en connaissance de cause (coût : tout le graphe).

## Thème : tokens de champ `--q-field-bg*`, `theme.vars`, et avertissement `componentProps` — 2026-09-29

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/styles/main.css`,
`packages/ui/lib/{config,themeVars}.ts`, `packages/ui/components/QConfigProvider.vue`

Demande : pouvoir donner une couleur de fond aux champs via le thème, et arrêter le piège de
`componentProps` (clés silencieusement ignorées). Trois changements liés :

1. **Tokens CSS** — `.q-field__control` lit désormais `var(--q-field-bg, …)` (fallbacks = valeurs
   historiques : `#fff`, sombre `var(--muted)`, `outlined`/`borderless` `transparent`) et la variante
   `filled` lit `var(--q-field-bg-filled, rgb(0 0 0 / 0.05))`. Un seul token re-skine **tous** les
   champs (le contrôle est partagé par QInput/QSelect/QAutocomplete/QDatePicker/QInputTag…).
2. **`theme.vars`** — nouveau champ `QTheme.vars?: Record<string, string>` : variables CSS libres
   posées avec le thème (clé avec ou sans `--`), **en dernier** (elles peuvent surcharger `colors`).
   Logique extraite dans le **pur** `lib/themeVars.ts` → `themeVars(theme)` (testé) +
   `themeVarsStyle(computed)` (inchangé), partagé par `QConfigProvider.themeStyle` (qui perd son
   `textColorFor` dupliqué) et les providers d'overlays téléportés.
3. **Avertissement dev** — `QConfigProvider` `console.warn` (une fois par signature, client
   uniquement) les clés de `componentProps.<Nom>` non lues. Registre : `EXTRA_COMPONENT_PROP_KEYS`
   (`QMap: ["apiKey"]`) + `radius` générique.

- **Choix assumé** : ne PAS câbler `componentProps.<Nom>.style` (spread générique) — ça ne
  résoudrait pas les parties internes (racine ≠ `.q-field__control`) et ferait fuiter les clés
  inconnues en attributs DOM. Une seule voie pour le style : **tokens CSS**.
- **Doc** : `2.layouts/1.config-provider.md` (tableau des clés de `:theme` + section `vars` + démo
  `vars`), `4.components/input.md` (section « Background & CSS variables » + démo `background`).
- **Vérif** : `bun test lib` → **302 pass / 0 fail** (dont 7 nouveaux sur `themeVars`) ;
  `cd docui && bun run build` → **EXIT 0** ; équilibre MDC 3/3 et 11/11 sur les deux pages ;
  diagnostics propres. Aucun navigateur (règle projet).

## QSpreadsheet : `validation` accepte une **expression ArkType directe** — 2026-09-29

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/lib/spreadsheetValidation.ts`,
`packages/ui/components/QSpreadsheet.vue`

Demande : pouvoir écrire la contrainte **directement sur la colonne**, du type `"number < 4"`,
au lieu d'un objet `{ min, max }`.

- **API** : `QSpreadsheetColumn.validation` (et `QSpreadsheetRangeValidator.validation`) accepte
  désormais `QSpreadsheetValidationRule = QSpreadsheetValidation | string`. Une **chaîne** est une
  expression ArkType, c'est-à-dire le raccourci de `{ schema: "…" }` ; les deux formes se combinent
  (`{ required: true, schema: "number < 4" }`).
- **Source unique** : les types + la logique vivent dans `lib/spreadsheetValidation.ts` (pur,
  **testé sans navigateur**), ré-exportés par le bloc `<script lang="ts">` du SFC (même pattern que
  `lib/spreadsheetChanges.ts`). Le composant n'a plus qu'à fournir le pont ArkType :
  `checkValidation(rule, value, arkCheck)` avec `arkCheck` injecté (`ArkCheck`) → testable avec un
  faux ArkType (16 tests, dont l'ordonnancement des règles).
- **Ordre** inchangé : `required` → vide toléré → `list` → `integer` → `min`/`max` → `pattern` →
  `schema` ; `message` surcharge la règle qui échoue.
- **Doc** : `4.components/spreadsheet.md` — section Validation (les 4 écritures + l'ordre des règles
  - `Invalid ArkType schema`), **nouvelle sous-section `### ArkType expressions`** (tableau des
    expressions vérifiées avec leur message d'échec, le piège du `&`, le comportement des cellules
    vides, l'import à la demande), tableau des colonnes complété (`required`, `list`, `schema`) ; démo
    `layout` (`DnaxDemoSpreadsheet.vue` : colonne `priority` en `validation: "number < 4"`).
- **Vérif des expressions documentées** (ArkType installé, `arktype@2.2.6`), messages réels :
  `"number < 4"` → `must be less than 4 (was 4)` ; `"number.integer & number >= 0 & number <= 100"`
  → `must be at most 100 (was 150)` ; `"string.email"` → `must be an email address (was "nope")` ;
  `"string >= 3"` → `must be at least length 3 (was 2)`. Toutes valides ; seul
  `"… & >= 0"` (l'ancien exemple de la JSDoc) jette un `ParseError`.
- **Vérif** : `bun test lib` → **323 pass / 0 fail** ; `cd docui && bun run build` → **EXIT 0** ;
  équilibre MDC 16/16 ; diagnostics propres.

## QSpreadsheet : `options` brutes d'API via `optionLabel` / `optionValue` — 2026-09-29

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/lib/spreadsheetOptions.ts`,
`packages/ui/components/QSpreadsheet.vue`

Demande : utiliser directement des objets d'API (`{ _id, name }`, `{ _id, name, value }`) en
options d'une colonne `select` / `multiselect`, sans mapping manuel.

- **API** : `QSpreadsheetColumn.optionLabel?` / `optionValue?: QSpreadsheetOptionAccessor`
  (`string | ((opt) => any)`) — vocabulaire **identique à `<q-select>`**. Défauts `"label"` /
  `"value"` → une colonne déjà écrite `{ value, label, color? }` n'est **pas** modifiée
  (rétro-compatible). `QSpreadsheetColumn.options` passe à `any[]` (n'importe quelle forme — un
  `interface` utilisateur n'est pas assignable à `Record<string, any>`, d'où le `any[]`).
- **Normalisation unique** — le point de conception décisif : `lib/spreadsheetOptions.ts` (pur,
  testé) expose `normalizeCellOptions(options, optionLabel, optionValue)` → `{ value, label,
color? }[]` (garde `Array.isArray`, primitives acceptées, repli label → `String(value)`,
  `color` transmis tel quel). Le composant la met en cache **par nom de colonne** (`cellOptionsOf`,
  cache déclaré dans `<script setup>` donc **par instance** — jamais au niveau module, sinon
  collision entre deux grilles) et les 8 sites (`multiLabels`, `choiceText`, `startEdit`,
  `coerceValue` ×2, `selectOptions`, `badgeOf`, `multiBadges`) lisent la forme normalisée.
  ⚠️ **Ne pas appliquer les accesseurs site par site** : badge `_id` + tooltip « Ada » — le tri,
  le filtre, le CSV et les info-bulles passent tous par `choiceText`.
- **Qui lit quoi** (vérifié) : `label` → cellule, badge, tooltip, éditeur, **tri, filtre,
  copier/coller + CSV** (`choiceText`) ; `value` → `rows` / `toJSON()` uniquement. Stocker un
  `_id` n'apparaît donc **jamais** dans l'UI ni dans le CSV exporté.
- **Contraintes** : `optionValue` **primitive et unique** (comparaison `===`, sérialisation
  `toJSON`), `label` absent → repli `String(value)`, `color` décoré côté app (pas d'`optionColor` :
  la couleur est une décision de présentation). La saisie/collage matche le **label ou la valeur**
  → taper « Ada Lovelace » stocke `u_8f3a`. `canonicalColumns` (feuilles) préserve les accesseurs
  via `{ ...c }`.
- **Doc** : `4.components/spreadsheet.md` — sous-section « Options from an API — `option-label` /
  `option-value` » (tableau « qui lit quoi », les 3 règles, exemple), lignes `optionLabel` /
  `optionValue` ajoutées au tableau du schéma de colonne, renvoi depuis les types
  `select`/`multiselect` ; démo `rawOptions` (`DnaxDemoSpreadsheet.vue`, forme `{ _id, name, value }`).
- **Vérif** : `bun test lib` → **335 pass / 0 fail** (12 nouveaux) ; `cd docui && bun run build`
  → **EXIT 0** ; équilibre MDC 17/17 ; diagnostics propres (`QSpreadsheet.vue`, démo, lib) ;
  `grep col.options` → ne reste que le helper `cellOptionsOf`.

## QSpreadsheet : verrouillage de cellules (`cellReadonly` + `lockedRanges`) — 2026-09-29

tag: `decisions` — `namespace: dnax.ui` — `filename: packages/ui/components/QSpreadsheet.vue`,
`packages/ui/styles/main.css`

Demande : pouvoir verrouiller des cellules en lecture seule — **avec ou sans valeur**.

- **API** (du plus large au plus fin) : `readonly` / `disable` (grille) → `columns[].editable:
false` (colonne, préexistant) → **`columns[].cellReadonly(val, row, rowIndex): boolean`** (par
  cellule, reçoit la valeur **et** la ligne **et l'index de ligne** — 3ᵉ argument ajouté après
  retour utilisateur pour éviter d'avoir à compter des colonnes : `(_v, _r, i) => i === 0`.
  ⚠️ Signature à 3 arguments, contrairement à `cellClass` / `cellBackground` qui n'en ont que 2) →
  **`lockedRanges`** (verrous par coordonnées).
- **`lockedRanges` : forme LISIBLE, en noms de colonnes** (revu le 2026-09-29 après un retour
  utilisateur — la première version `{ r0, c0, r1, c1 }` était illisible) :
  `{ row: 2, column: "total" }` (une cellule) · `{ row: 0 }` (toute la ligne) ·
  `{ column: "total" }` (toute la colonne) · `{ from: {...}, to: {...} }` (un bloc, bornes
  incluses, dans n'importe quel ordre). Une **borne absente = non bornée** (ligne → toutes les
  colonnes), un **nom inconnu est ignoré** (une faute de frappe ne verrouille jamais tout).
  Traduction en rectangles d'index par `lib/spreadsheetZones.ts` (**pur, testé**) :
  `lockRect()` / `lockRects()` / `inLockRect()` — la forme `{r0,c0,r1,c1}` est **abandonnée**
  (jamais publiée). Le composant garde un `computed lockRectsResolved`.
  Le bloc est ce qui verrouille des cellules **encore vides** (en-tête, zone de totaux).
- **Une seule porte** : `isCellLocked(row, column)` centralise les 4 mécanismes (+ `col` absent →
  `false` pour ne pas changer le comportement des colonnes non déclarées). Branchée sur **tous**
  les points de mutation, y compris ceux **oubliés** au premier passage : `startEdit` (+ raccourci
  de frappe au clavier), `clearCell`, `toggleBoolean`, `clearSelection`, `pasteClip`,
  `fillDownKey`, `fillRightKey`, `applyFill` (drag-fill), `pasteValues`, `pasteTransposed`,
  `findReplaceCurrent`, `findReplaceAll`, `toggleMultiOption`, `fxCanEdit` (barre de formule) et
  la case à cocher `boolean` (`:disabled`).
- **Affordance** : classe `q-spreadsheet__cell--locked` → `cursor: default` + hachures
  diagonales **via `background-image` seulement** (la `background-color` du formatage conditionnel
  / `cellBackground` reste intacte). Le verrou **global** (`readonly` / `disable`) ne hache rien
  (tout hacher serait illisible) : il garde `--readonly`.
- **Non gated volontairement** : les opérations **structurelles** (ajout/suppression de lignes ou
  colonnes, tri, import, feuilles, undo/redo) restent régies par `readonly` / `disable` — ce ne
  sont pas des éditions de cellule.
- **Sélection et copie restent possibles** sur une cellule verrouillée (lecture seule ≠ désactivée).
- **Doc** : `4.components/spreadsheet.md` — section « Locking cells » (tableau des 4 mécanismes,
  **tableau « You write… / What it locks »** pour `lockedRanges`, exemples prédicat + coordonnées,
  avertissement « UI guard, pas data guard »), ligne `cellReadonly` ajoutée au tableau du schéma de
  colonne ; démo `locked` (`DnaxDemoSpreadsheet.vue`, `lockedRanges = [{ row: 0 }]`).
- **Vérif** : `bun test lib` → **345 pass / 0 fail** (10 nouveaux sur `spreadsheetLocks`) ;
  `cd docui && bun run build` → **EXIT 0** ; équilibre MDC 18/18 ; diagnostics propres ;
  `grep 'editable === false'` → ne reste que `isCellLocked`.

## QSpreadsheet : préremplissage de zones (`prefill`) — 2026-10-02

Demande : « on doit pouvoir remplir aussi prefill des ligne ou colonne ou cellule ».

- **`lib/spreadsheetLocks.ts` → `lib/spreadsheetZones.ts`** (+ `.test.ts`) : le module sert
  désormais les **deux** usages (verrou **et** remplissage), le nom « locks » ne disait plus
  tout. Imports réécrits dans `QSpreadsheet.vue`.
- **API `prefill` — miroir exact de `lockedRanges`** : même vocabulaire (noms de colonnes,
  jamais d'index), bornes **incluses**, `{ row }` / `{ column }` / `{ row, column }` /
  `{ from, to }`, **plus** le contenu à écrire : `value` **et/ou** `fx`.
  `interface QSpreadsheetFill extends QSpreadsheetLock { value?: any | ((ctx) => any); fx?: QSpreadsheetFillFormula }`.
- **`value` = constante OU fonction `(ctx) => any`** (ajouté le 2026-10-02 après demande
  utilisateur : « on peut aussi appliquer des formules, par ex. toute la somme de la colonne
  effectif »). Contexte `QSpreadsheetFillContext` : `rowIndex`, `row` (réf. live), `column`,
  `columnIndex`, `letter` (A1), `rowCount` (taille du document au fill), `letterOf(name)`.
  ⚠️ Le moteur de formules n'accepte **pas** les colonnes entières `C:C` (`parseRefOnly` exige
  des chiffres) ni `=SUM(C2:C)` : la plage doit être computed via `rowCount`, ou large et
  « sûre » (`=SUM(C2:C1000)` — `SUM` ignore les vides).
- **`fx` = formule, PRIORITAIRE sur `value`** (ajouté le 2026-10-02 — « on peut laisser value
  et avoir fx qui applique/affiche sa dans la valeur de la cellule, le prefill fx est
  prioritaire ») : `QSpreadsheetFillFormula = string | ((ctx) => string)`. Une chaîne sans `=`
  initial est **normalisée** en `"=" + s` (`normalizeFormula` interne) → `fx: "SUM(B1:B2)"`
  suffit. Un `fx` vide (ou blanc) ou non-chaîne **retombe** sur `value` ; ni `fx` ni `value` →
  rien n'est posé. `prefill.ts` : `fillFormula(fill, ctx)` isole cette priorité.
- **Formule aussi possible **directement dans `value`** (retenu le 2026-10-02 — « on laisse fx,
  on peut appliquer la formule directement dans value ») : `value: "=SUM(B1:B2)"` ou une
  `value` fonction renvoyant une chaîne `"=…"` → écrite telle quelle, évaluée par le tableur.
  **Pas de normalisation du préfixe dans `value`** (contrairement à `fx`) : `value` peut être du
  texte littéral (`"SUM(B1:B2)"` reste du texte), le `=` y est **exigé** pour une formule.
- **Fonction pure `prefillForRow(fills, rowIndex, columnNames, env?) → Record<string, any>`** :
  chaque zone qui couvre la ligne fournit son contenu (`fx` sinon `value` ; l'un ou l'autre peut
  être une fonction appelée avec le contexte) ; le **dernier** gagne ; nom inconnu **ignoré** ;
  `{}` si rien à poser (testable hors navigateur). `env` = `{ row?, rowCount? }` fourni par le
  composant (`blankRow` : `rowCount = state.length + 1` ; `applyPrefill` : `rowCount = state.length`).
  `colLetter` vient de `lib/spreadsheet.ts` (import direct, pur, pas de cycle).
- **Deux applications** (révisé le 2026-10-02 — « il faut faire applyPrefill d'abord, est-ce
  qu'il y a moyen de apply de manière auto » → **l'auto est désormais le défaut**) :
  1. **Automatique** : `autoPrefill()` (prop **`autoPrefill`**, défaut `true` via
     `props.autoPrefill !== false`) est appelée **au montage** (dans `onMounted`, AVANT
     `trackReady = true; acceptChanges()` → les défauts ne comptent **pas** comme
     « modifié »), puis à chaque remplacement externe de `rows` / `columns`. Elle est
     **silencieuse** (`runPrefill(false)` → pas de `pushHistory`). Un `watch` sur `prefill`
     a été **écarté** (un tableau inline déclencherait à chaque rendu).
  2. **Ligne neuve** : `blankRow(at)` pose le préremplissage à la **naissance** (bouton « + »,
     insertion). `at` = index d'insertion → **les 2 appels** (`addRow`, `insertRowAt`) passent
     l'index, sinon le fill vise la mauvaise ligne.
  - **`applyPrefill()`** (méthode **exposée**) = appel **explicite** → `runPrefill(true)`
    (avec historique). Elle ne remplit que les cellules **vides** et **renvoie le nombre**
    rempli. Elle **n'écrase jamais** une valeur non vide (garde `isBlankValue`).
  - `runPrefill` / `applyPrefill` / `autoPrefill` sont des **fonctions déclarées** (hoistées) :
    les `watch` immédiats les référencent, et `autoPrefill` sort tôt tant que `prefillReady`
    (drapeau `let`, déclaré avant les watch) est `false` → aucun accès à `pushHistory` en TDZ.
- **Événement dédié `prefill`** (ajouté le 2026-10-02) : `emit("prefill", { count, mode })`
  juste après `update:rows` dans `runPrefill`, **seulement si `count > 0`** ; `mode` =
  `"auto"` (passe de chargement) | `"manual"` (`applyPrefill()`). Les **nouvelles lignes**
  préremplies ne l'émettent pas (elles sont déjà signalées par `structure-change`).
  `runPrefill(history)` est devenu `runPrefill(mode)` (l'historique se déduit de `mode`).
- **Gating** : `runPrefill` bloque sur `disable` (composant inactif) mais pas sur `readonly`
  (appel explicite du développeur). `autoPrefill` bloque en plus sur `props.autoPrefill === false`
  et sur `!prefillReady` (avant montage).
- **Doc** : section « Prefilling cells » (`4.components/spreadsheet.md`, après « Locking
  cells ») — tableau « You write… / What it fills », les 2 modes (auto par défaut +
  ligne neuve ; `applyPrefill()` explicite = avec undo), `:auto-prefill="false"`, la règle
  « jamais d'écrasement », **callout ⚠️ « Prefilling writes to `rows` »** (l'auto émet
  `update:rows` → utiliser `v-model:rows` ou écouter `@update:rows`, sinon la grille affiche
  les défauts mais **le tableau du parent garde les cellules vides** — comme toute édition non
  écoutée), **callout ℹ️ `@prefill`** (`{ count, mode }`), **sous-section « Values, formulas
  (`fx`) & dynamic values »** (tableau `value`/`fx` + priorité, tableau du contexte `ctx`,
  exemple somme de colonne, formule par ligne, notes « `value: "=…"` marche aussi » et
  « formules non live-update ») ; **section Events** mise à jour ; démos `prefill` (affiche
  `@prefill`) et `prefillFormula` **sans bouton** (l'auto se voit au chargement),
  (`DnaxDemoSpreadsheet.vue`).
- **Vérif** : `bun test lib` → **360 pass / 0 fail** ;
  `cd docui && bun run build` → **EXIT 0** ; équilibre MDC 20/20 ; diagnostics propres.

## QSpreadsheet : limites de lignes (`minRows` / `maxRows`) — 2026-10-02

Demande : « on doit pouvoir figer le nombre de lignes d'une sheet (ex. 1 ligne), après ça on ne
peut plus ajouter ».

- **Nouveau module pur `lib/spreadsheetRows.ts`** (+ `.test.ts`, 7 tests) : `rowRoom(current, max)`,
  `canAddRows(current, count, max)`, `removalsAllowed(current, min)`,
  `canRemoveRows(current, count, min)`, `clampRows(rows, max)` (renvoie la **même** référence si
  rien à couper). `max`/`min` non fournis ou non finis (`Infinity`/`NaN`) = **pas de limite**.
- **Props** `maxRows` / `minRows` (aucune limite par défaut). `maxRows` seul = plafond ; avec
  `minRows` à la **même** valeur = **figé**.
- **Périmètre = opérations UTILISATEUR** (même ligne que `readonly` / `disable`) :
  - `addRow` et `insertRowAt` → **early return** si `!canAddRow.value` ;
  - `removeSelectedRows` → **refus** (pas de suppression partielle) si
    `!canRemoveRows(state.length, indexes.size, props.minRows)` ; `pushHistory()` /
    `purgeMergesAndRules()` déplacés **après** les gardes ;
  - `importCsv` → `data = clampRows(data, props.maxRows)` (jamais au-dessus du plafond) ;
  - `loadDocument()` (programmatique) → **non borné**.
- **Déjà bornés par construction** (donc rien à faire) : `applyFill` (drag-fill) et les collages
  (`pasteClip` / `pasteValues` / `pasteTransposed`) — ils `continue`/`return` hors grille, ils
  **ne grandissent jamais** les lignes.
- **UI** : `computed canAddRow` / `canRemoveRow` ; désactivent le « + » et la corbeille de la
  **toolbar** et les items « Insérer une ligne au-dessus/en dessous » / « Supprimer les lignes »
  du **menu contextuel**.
- **Doc** : nouvelle section « Row limits (`maxRows` / `minRows`) »
  (`4.components/spreadsheet.md`, avant « Events ») + démo `rowLimit` (feuille figée à 1 ligne)
  dans `DnaxDemoSpreadsheet.vue`.
- **Vérif** : `bun test lib` → **367 pass / 0 fail** ;
  `cd docui && bun run build` → **EXIT 0** ; équilibre MDC 21/21 ; diagnostics propres.

## QSpreadsheet : nommage des feuilles & multi-feuilles (`v-model:sheets`) — 2026-10-02

Demande : « pas d'exemple où on met le **nom** de la feuille au lieu de _Sheet_/_Feuille_, et
avoir **plusieurs** feuilles ».

- La fonctionnalité **existait déjà** (`v-model:sheets`, onglets, renommage double-clic, `+`/`×`)
  mais deux bugs la rendaient trompeuse (cf. `warnings.md` : noms décalés de +1, libellés
  anglais codés en dur) → **corrigés**.
- **API retenue** (documentée) : `sheets: { key?, name?, columns?, rows? }[]`. `name` = libellé de
  l'onglet ; absent → **défaut localisé** `sheetName(n)` = « Sheet N » / « Feuille N » selon
  `lang`. `key` et `columns` optionnels (`columns` déduites des `rows`). Renommage en place par
  **double-clic** sur l'onglet (`commitSheetRename`).
- **Tabs + nommage ⇒ `sheets` obligatoire** ; en mode `rows` / `columns` il n'y a **qu'une**
  feuille sans nom (pas de barre d'onglets).
- **Doc** : section « Workbook (sheets) & export » enrichie — snippet **minimal** nommé
  (2 feuilles), puces explicites _Naming_ / _Several sheets_, callout « tabs require `sheets` »,
  commentaire du `#code` complété. Démo `sheets` (`wbSheets` = « Staff » / « Budget »).

## QChart : placement des **noms d'axes** (`nameLocation`) — 2026-10-02

Demande : « le nom de l'axe X est à la fin de l'axe (à droite, hors cadre), le nom Y est rogné
à gauche — corrige le placement ».

- **API retenue** (dans `lib/chart.ts`, `chartToECharts`) :
  - axe **horizontal** (celui qui porte `config.x`) : `nameLocation: "middle"`, `nameGap: 32`
    → nom **centré sous l'axe**, toujours dans le cadre ;
  - axe **vertical** (celui qui porte `config.y`) : `nameLocation: "end"` **+**
    `nameTextStyle.align: "left"` → nom **en haut, ancré à gauche sur la ligne d'axe**, donc il
    s'étend vers la droite : jamais rogné, jamais superposé aux nombres (quelle que soit leur
    largeur).
- **Espace réservé** : `grid.bottom += 22` quand `config.x.label`, `grid.top += 16` quand
  `config.y.label` (inchangé). Les bandeaux `axisNameTop` / `axisNameBottom` restent la source
  unique des marges.
- **`nameTextStyle`** : le nom de l'axe vertical surcharge `axisLabel` avec `align: "left"`
  (couleur `--muted` conservée).
- **Vérif** : `lib/chart.axis.test.ts` — **3 tests** qui rendent l'option en **SVG via l'SSR
  d'ECharts** (JS pur, sans navigateur) et vérifient que la boîte du nom tient dans le cadre
  (vertical / barres horizontales / petit canevas 300×160), que le nom X est centré sous la
  zone de tracé et le nom Y en haut. `bun test lib` → **370 pass / 0 fail** ;
  `cd docui && bun run build` → **EXIT 0**.

## Layout — contrat **épinglage vs collage** des barres (`barPin`) + fallback CSS — 2026-10-02

Suite au verdict sur QFooter (cf. `warnings.md`).

- **Contrat centralisé** : `lib/layout.ts` exporte `barPin(props, zoneFixed) → { fixed, sticky }`.
  - `fixed` = **seule** la prop `fixed` (position: fixed, hors flux) ;
  - `sticky` = prop `sticky` **ou** casse `F`/`H` de la zone (position: sticky).
  - **`zoneFixed` ne doit JAMAIS produire `fixed`** : pour la footer, `F` est un no-op (dernière
    rangée) ; le mapper serait _breaking_. C'est précisément ce contrat que le test fige.
- **Utilisé par `QHeader` et `QFooter`** (une seule source de vérité, comportement inchangé).
- **Warning** : `QFooter` avertit **une fois** (`console.warn('[q-footer] …')`, style du paquet :
  `[q-layout]` avertit sans gate) quand `view` contient `F` mais que `fixed` n'est pas posé
  (no-op silencieux).
- **CSS** : les fallbacks d'offset passent de `.q-app:has(…)` à
  `:is(.q-app, .q-config-provider, .q-layout):has(…)` (header **et** footer) → couvre
  l'installation recommandée ; le chemin mesuré (inline style) garde la priorité.
- **Docs** : JSDoc de `sticky` (QFooter) réécrite ; `2.layouts/5.footer.md` génère l'API depuis
  le runtime (donc la JSDoc corrigée suffit) ; `2.layouts/2.app-layout.md` corrigé (2 endroits :
  la phrase « the case of its letter is enough » et la ligne du tableau « Which shell? »).
- **Vérif** : `bun test lib` → **374 pass / 0 fail** ; `cd docui && bun run build` → **EXIT 0**.
  (Le no-op `F` et l'offset CSS ne sont pas testables sans navigateur — seul le contrat `barPin`
  l'est, et il l'est.)

## Tokens de thème — `--muted-foreground` + parité clair/sombre — 2026-10-02

Suite au bug dark mode (cf. `warnings.md`).

- **Token ajouté** à la couche `@layer dnax-tokens` : `--muted-foreground` dans `:root`
  (`rgb(0 0 0 / 0.6)` — **identique** au rendu clair d'avant) **et** en `.dark`
  (`rgb(255 255 255 / 0.62)`, contraste ≈ 7:1 sur `--card`). Source unique de tous les textes/
  icônes secondaires : descriptions dialog/sheet, label/prefix/suffix et devise de champ,
  flèches select/autocomplete, icône de date-picker, fil d'Ariane, overlay/popups de carte,
  clavier numérique.
- **Règle** : les tokens **sémantiques** de surface/texte (`--background`, `--foreground`,
  `--card`, `--muted`, `--muted-foreground`, `--border`) doivent exister dans **les deux** thèmes —
  un token présent d'un seul côté retombe sur le fallback de l'autre.
- **CSS dialog (dark)** : bordure des zones sticky → `var(--border)` ; survol du × →
  `rgb(255 255 255 / 0.08)` (convention des hovers sombres du paquet).
- **Vérif** : `lib/styleTokens.test.ts` **(nouveau, 5 tests)** qui lit `styles/main.css` (seule
  vérification possible sans navigateur) et verrouille : présence des deux blocs, **parité** des
  tokens sémantiques, `--muted-foreground` défini des deux côtés, les deux descriptions qui lisent
  le token, et l'absence de tout `color: rgb(0 0 0 / 0.6)` littéral.
  `bun test lib` → **379 pass / 0 fail** ; `cd docui && bun run build` → **EXIT 0**.

## En-têtes title + description : `padding-top` du titre — 2026-10-02

Demande : « si il y a une prop `description`, alors le title doit avoir un peu de padding top ».

- **Pourquoi** : `QDialogHeader` / `QBottomSheetHeader` enveloppent titre + description dans un
  `<q-toolbar>` (`min-height: 50px`, `align-items: center`). Sans description le titre est seul
  (bloc haut) ; **avec** description, le bloc grandit et la toolbar centrée **colle le titre au
  bord haut**.
- **Correctif** : classe modificateur `--with-description` posée sur le bloc texte quand une
  description existe (**prop** ou **slot** `#description`, via le `slotHasContent` existant),
  puis **deux** règles CSS :
  - `padding-top: 4px` sur le titre →
    `.q-dialog__header-text--with-description .q-dialog__title` et
    `.q-bottom-sheet__header-text--with-description .q-bottom-sheet__title` ;
  - `padding-bottom: 6px` sur le **bloc** (ajouté le 2026-10-02 après une capture) : le
    séparateur de l'en-tête est son `border-bottom`, donc sans ce padding le trait **colle
    au texte de la description** (« gpt-4o-mini ») →
    `.q-dialog__header-text--with-description`, `.q-bottom-sheet__header-text--with-description`.
    Le bloc étant le plus haut enfant de la toolbar (centrée), la toolbar grandit et le trait
    descend d'autant.
- **Les deux composants** sont traités (même structure, décrits comme « équivalent QHeader »).
- **Vérif** : `lib/styleTokens.test.ts` +2 tests **contrat composant ↔ CSS** (la classe doit être
  posée par le `.vue` **et** stylée par la feuille — une divergence des deux côtés serait un échec
  silencieux), +1 test « une description ajoute aussi de l'air AVANT le séparateur
  (`padding-bottom`) ». `bun test lib` → **389 pass / 0 fail** ; `cd docui && bun run build` → **EXIT 0**.
  (Le rendu lui-même n'est pas testable sans navigateur.)

## QBottomSheet — séparateur d'en-tête invisible en **thème** sombre — 2026-10-02

Même classe de bug que le checkbox : l'override de bordure n'existait que pour la variante
`--panel--dark` (surface sombre explicite), pas pour la classe `.dark` du `QConfigProvider`.

- `.q-bottom-sheet__header` / `__footer` portaient `border-*: 1px solid rgb(0 0 0 / 0.08)` ;
  en thème sombre le trait était donc **invisible**.
- **Correctif** : sélecteurs `.dark` ajoutés à la règle existante (`.dark .q-bottom-sheet__header,
.dark .q-bottom-sheet__footer`) + `.dark .q-bottom-sheet__close:hover`
  (`rgb(255 255 255 / 0.08)`, convention des hovers sombres) — symétrique du correctif dialog.

## QCollapse — prop `guide` (« tirets longs » / guide vertical) — 2026-10-02

Demande : « une prop qui permet d'avoir ces tirets longs à gauche dans les collapses »
(capture d'une arborescence : groupe + enfants indentés, trait vertical à gauche).

- **API** : `guide?: boolean` (défaut `false`) sur `QCollapse`. Pose la classe
  `q-collapse--guide` sur la racine ; la prop est **auto-documentée** dans l'API du site
  (les Props viennent du runtime, via `<dnax-api>`).
- **CSS** (une seule règle) : le trait est une `border-left` sur `.q-collapse__inner`, qui porte
  déjà le padding du contenu :
  ```css
  .q-collapse--guide .q-collapse__inner {
    margin-left: 25px; /* centre de l'icône du header : padding 16 + icône 18 / 2 */
    padding-left: 12px;
    border-left: 1px solid var(--border);
  }
  ```
  Aligné sous l'icône du header, contenu décalé d'autant. `--border` → **suit le thème** (clair et
  sombre) : aucune couleur codée en dur (leçon des correctifs dark précédents).
- **Usage typique** (démo `guide`) : `QCollapse` + `default-opened` + `icon-left`, enfants en
  `QList dense` de `QItem clickable` / `QItemSection avatar` (icône), dont un `active`.
- **Doc** : section « Guide line » avant l'API (`4.components/collapse.md`) + `"guide"` ajouté à
  l'union de `DnaxDemoCollapse.vue` ; équilibre MDC 6/6.
- **Vérif** : `lib/styleTokens.test.ts` — contrat **composant ↔ CSS** de `q-collapse--guide`
  ajouté (la classe doit être posée par le `.vue` **et** stylée par la feuille).
  `bun test lib` → **383 pass / 0 fail** ; `cd docui && bun run build` → **EXIT 0**.

## QSelect — prop `clearSearchOnClose` (vidage de la recherche à la fermeture) — 2026-10-02

Demande : « une prop qui permet de dire si au clic extérieur on vide l'input, car ce n'est pas
voulu dans tous les cas — et par défaut ce comportement doit être **désactivé** ».

- **Comportement précédent** : `closePopup()` vidait **toujours** la recherche saisie (quand
  aucune valeur n'était sélectionnée) sur **toutes** les fermetures sans sélection — clic
  extérieur (`onDocMousedown`), backdrop, Échap, ×, `blur`. Non configurable.
- **API** : `clearSearchOnClose?: boolean`, **défaut `false`** (⚠️ **changement de comportement
  assumé** : la recherche est désormais **conservée** par défaut à la fermeture). Même activée,
  elle n'efface que si aucune valeur n'est choisie (sinon le champ doit reprendre le label).
- **Logique extraite** dans le module partagé `lib/select.ts` → `shouldClearSearchOnClose(enabled,
query, hasValue)` (pur, testé) : la règle est au même endroit pour les deux composants de
  sélection, et le défaut est verrouillé par un test.
- **Non concerné (volontairement)** : la recherche est **toujours** vidée **après une sélection**
  (`select()`), pour laisser le champ d'affichage reprendre le label — ce n'est pas le cas visé.
  `QAutocomplete` ne vidait **déjà** rien à la fermeture : aucune prop ajoutée là-bas.
- **Doc** : `4.components/select.md` — la phrase « clicking outside … discards the typed text »
  était **devenue fausse** → réécrite (conservé par défaut, `clear-search-on-close` en opt-in).
  La prop apparaît aussi dans l'API auto-générée (`<dnax-api>`).
- **Vérif** : `lib/select.test.ts` +2 tests (désactivé → conserve ; activé → efface seulement
  sans valeur). `bun test lib` → **388 pass / 0 fail** ; `cd docui && bun run build` → **EXIT 0**.

## QTabs — prop `showArrows` (flèches de défilement, parité Quasar) — 2026-10-02

Demande : « nos q-tabs n'expose pas de `show-arrows` comme Quasar ».

- **Constat** : `QTabs` n'avait **ni** la prop **ni** le défilement — `.q-tabs__content` était un
  simple flex (`min-width: 0`) : les tabs qui débordaient étaient **coupés** sans pouvoir défiler.
- **API** : `showArrows?: boolean`, **défaut `true`** (défaut Quasar) → parité. `false` conserve
  l'ancien comportement (pas de défilement). Pose `q-tabs--arrows` sur la racine.
- **Comportement** (révisé le 2026-10-02 d'après une capture de référence) :
  `.q-tabs--arrows .q-tabs__content` devient `overflow: auto` (barre masquée —
  `scrollbar-width: none` + `::-webkit-scrollbar { display: none }`, `scroll-padding-inline: 48px`
  pour que focus / `scrollIntoView` ne collent pas un onglet sous une flèche). Les deux flèches
  sont des **boutons circulaires en surimpression** (`position: absolute`, 32 px, bordure
  `--border`, fond `--card`, ombre légère) : les onglets **défilent dessous**. Elles restent
  **visibles** tant que la rangée déborde (`scrollable = canScrollStart || canScrollEnd`) et
  celle du côté **bloqué est `disabled`** (opacité 0.35) — au lieu d'être masquée comme dans la
  1re version.
- **Calcul** : `lib/tabs.ts` → `tabArrowState(position, clientSize, scrollSize)` (tolérance 1 px
  pour les arrondis de sous-pixels). Un clic fait défiler d'un cran →
  `tabArrowStep(clientSize)` = `max(80, 60 % de la zone visible)`, `scrollBy({ behavior: "smooth" })`.
- **Les deux axes** : horizontal → chevrons gauche/droite (`left/right: 8px`) ; `vertical` →
  haut/bas, centrés horizontalement (`top/bottom: 8px`, `transform: translateX(-50%)`).
- **Suivi du débordement** : `scroll` sur le contenu + `ResizeObserver` sur le contenu (un conteneur
  peut rétrécir sans `resize` fenêtre : sidebar, flex) + re-mesure après changement d'onglets
  (`measure()` existant). Pas d'oscillation : la largeur des tabs ne dépend pas des flèches.
- **Piège flex corrigé au passage** : un conteneur `justify-content: center` qui déborde rend son
  **début inaccessible** au défilement → `.q-tabs--center` / `--right` reçoivent
  `justify-content: safe center` / `safe flex-end` (repli propre quand ça déborde ; l'ancienne
  déclaration reste en 1er pour les navigateurs sans `safe`).
- **Indicateur** : il reste en `position: absolute` **dans** le scroller → `offsetLeft` est
  indépendant du scroll, il glisse donc avec le contenu (rien à changer).
- **Fondu sous les flèches** (ajout du 2026-10-17) : chaque bord qui a encore du contenu à
  révéler **s'estompe** sous son bouton. Masque **alpha** sur le scroller
  (`transparent → #fff`), piloté par deux variables `--q-tabs-fade-start/end` (0 px ou 48 px)
  posées par les classes `q-tabs--scroll-start` / `q-tabs--scroll-end`, calculées depuis
  `tabArrowState` → le côté déjà entièrement visible ne fond **pas**. `#fff` est opaque en
  mode `alpha` **et** `luminance` (vieux WebKit) ; **aucune couleur de surface** n'est utilisée
  → rendu **identique en clair et en sombre** (un dégradé `--card` supposerait la couleur du
  parent). `vertical` → masque `to bottom`, largeur de fondu 40 px.
- **Doc** : section « Scroll arrows » (`4.components/tabs.md`) + démo `arrows`
  (`DnaxDemoTabs.vue`, conteneur 380 px volontairement étroit) ; équilibre MDC 10/10.
- **Vérif** : `lib/tabs.test.ts` (**6 tests** : pas de débordement / début / milieu / fin /
  tolérance 1 px / planche de déplacement) + contrats composant↔CSS `q-tabs--arrows`,
  `q-tabs--scroll-start`, `q-tabs--scroll-end` et 2 tests « fondu thème-agnostique » dans
  `styleTokens.test.ts`. `bun test lib` → **400 pass / 0 fail** ; `cd docui && bun run build` →
  **EXIT 0**. (Rendu non vérifié : règle projet sans navigateur.)

## $q.network — état de connexion réactif (`online` / `offline`) — 2026-10-17

Demande : « il nous faut un $q.network.online ».

- **API** : `$q.network.online` (booléen **lu sans `.value`**, réactif), `offline`
  (inverse), `refresh()`, `on("online" | "offline", cb)` (désabonnement retourné),
  `destroy()`. Le singleton est aussi exportable directement (`import { network } from
"@dnax/ui"`) et ajouté à la surface `runtime.ts` (démos / plugins de l'app hôte), sans
  évaluer le barrel.
- **Mise en œuvre** : `packages/ui/lib/network.ts` — `createNetwork({ navigator, target,
initial })` avec dépendances **injectables**. Les propriétés sont des **getters** sur un
  objet `reactive` lisant une `ref` interne : `$q.network.online` reste un **booléen** en
  template tout en étant réactif.
- **Piège évité** : exposer `online` comme `Ref` aurait été inutilisable — le déballage
  automatique de Vue ne s'applique qu'aux refs de **premier niveau** du setup, pas aux
  propriétés imbriquées (`{{ $q.network.online }}` afficherait l'objet Ref).
- **Source** : `navigator.onLine` + événements `online` / `offline` de `window`. Les
  callbacks ne partent que sur une **transition** réelle (événement redondant ignoré) et un
  abonné qui jette n'empêche pas les autres d'être notifiés.
- **SSR** : sans `window`, aucun écouteur n'est posé ; sans `navigator.onLine`, `online`
  vaut `true` (pas de bannière « hors ligne » fantôme au chargement). Côté client, l'état
  réel est lu à l'évaluation du module — même compromis que `useOnline` de VueUse : les
  deux rendus ne divergent que si l'appareil est réellement hors ligne au premier rendu.
- **Doc** : `docui/content/docs/7.plugins/network.md` + démo `DnaxDemoNetwork.vue`
  (statut live, événements simulés via `window.dispatchEvent`, `refresh()`).
  Page reprise automatiquement par Docd (menu + `llms.txt` générés au build).
- **Vérif** : `lib/network.test.ts` — **15 tests** (résolution SSR, transitions,
  réactivité prouvée par `effect`, dédoublonnage, `on()` ciblé + type inconnu ignoré,
  désabonnement, abonné en erreur, `refresh`, `destroy`). `bun test lib` → **427 pass /
  0 fail** ; `cd docui && bun run build` → **EXIT 0** ; `plugins/network` présent dans
  `.output/public/llms.txt`.

## $q.wakeLock — Screen Wake Lock (parité Quasar AppWakeLock) — 2026-10-17

Demande : « il nous faut ca aussi https://quasar.dev/quasar-plugins/app-wake-lock ».

- **API Quasar** : `$q.wakeLock.request()` / `release()` (Promises), `isActive`,
  `isCapable` ; singleton exportable directement (`import { wakeLock } from "@dnax/ui"`),
  équivalent du `AppWakeLock` de Quasar pour un usage hors composant.
- **Mise en œuvre** : `packages/ui/lib/wakeLock.ts` — fabrique
  `createWakeLock({ api, visibility, server, deferCapability })` à dépendances injectables ;
  helpers purs `isWakeLockCapable`, `isDocumentVisible`, `shouldReacquire`.
- **Relâchement par le navigateur** : page masquée → le navigateur relâche le sentinel
  (événement `release`), `isActive` retombe à `false`. La demande est **mémorisée**
  (`wanted`) et rejouée au prochain `visibilitychange` visible, tant que `release()` n'a
  pas été appelé. `shouldReacquire(wanted, visible, held)` centralise la décision.
- **Idempotence** : `request()` ne redemande pas un verrou déjà tenu ; un `release()`
  survenu pendant une demande en vol est honoré (le sentinel obtenu est relâché aussitôt
  au lieu d'être conservé).
- **Échecs doux** : refus du navigateur (`NotAllowedError`, économiseur de batterie,
  iframe sans Permissions-Policy) → la promesse rejette et `wanted` reste vrai pour un
  nouvel essai à la visibilité suivante. API absente → rejet `Not capable` ; au serveur →
  résolution sans effet.
- **SSR/hydratation** : `isCapable` démarre à `false` (serveur **et** premier rendu
  client) puis est révélé au tick suivant (`setTimeout(0)`) — sinon un `v-if` / `:disable`
  dépendant de la capacité divergerait du HTML SSR. `isActive` est `false` avant toute
  demande (aucun décalage).
- **Écoute de visibilité** posée à la création du singleton, retirée par `destroy()`
  (tests / instances jetables).
- **Doc** : `7.plugins/wake-lock.md` + démo `DnaxDemoWakeLock.vue` (statut, bascule
  `request()` / `release()`, `isCapable` affiché).
- **Vérif** : `lib/wakeLock.test.ts` — **12 tests** (helpers, serveur, non supporté,
  idempotence, release, relâchement navigateur + ré-acquisition, arrêt après release,
  refus propagé, destroy, révélation différée de `isCapable`). `bun test lib` →
  **425 pass / 0 fail** ; `cd docui && bun run build` → **EXIT 0** ; « App Wake Lock »
  présent dans `.output/public/llms.txt`.

## QDatePicker / QDateCalendar — localisation pilotée par `lang` — 2026-10-17

Cause : `lang` du provider fourni mais jamais lu par le calendrier (cf. `warnings.md`,
même date). Décision pour tous les composants de date :

- **Module** `lib/dateI18n.ts` : `dateLocale(lang)` (`fr-FR` / `en-US` — jamais
  `undefined`, pour un rendu serveur/client déterministe), `dateLabels(lang)`
  (`today`, navigation, `selectDate`, `clear`, `close`), `weekdayShortNames(locale,
firstDayOfWeek)`, `monthShortNames(locale)`, `monthYearLabel(locale, year, month)`.
- **Consommation** : `QDateCalendar` et `QDatePicker` lisent `useConfigLang()` (le
  provider reste la seule source) ; le `format` par défaut du champ et tous les
  `aria-label` suivent la langue.
- **Rendu** : abréviations normalisées (point final retiré, initiale en majuscule :
  `dim.` → `Dim`) ; `firstDayOfWeek` tourne le tableau, il ne dépend pas de la locale.
- **Vérif** : `lib/dateI18n.test.ts` (**9 tests**) ; `bun test lib` → **436 pass /
  0 fail** ; `cd docui && bun run build` → **EXIT 0**.

## QTable — pagination : QSelect au lieu du `<select>` natif — 2026-10-17

Demande : « dans les q-table en bas le select d'élément à afficher utilise nos q-select et
non le select natif ».

- **Correctif** : le footer (`q-table__bottom`) garde « Rows per page » en texte (un
  `<label>` sans contrôle natif n'a plus de sens) et rend
  `<q-select v-model="rowsPerPage" :options="rowsPerPageOptions" :option-label="…"
emit-value dense>`. On passe **la prop publique telle quelle** (aucun tableau
  intermédiaire) ; `option-label` mappe `0 → "All"` (QSelect normalise chaque primitive
  en `{ value, label }`, le callback reçoit donc l'option normalisée).
- **Pourquoi `emit-value`** : `rowsPerPage` est un computed à setter (patch de
  pagination) ; QSelect renvoie alors le **nombre** et non l'objet option.
- **Import explicite** `import QSelect from "./QSelect.vue"` — convention du paquet : les
  SFC importent leurs voisins, pas d'auto-import implicite (cf. QBtnActions, QDatePicker).
- **CSS** : `.q-table__rows-field` — largeur 72 px, `q-field__control` à 28 px (aligné sur
  les boutons de navigation), `q-field__bottom` masqué (le footer n'a pas de place pour
  hint/error) ; variante `.q-table--dark` → fond `#1d1d1d`, bordure `--q-table-border`.
  Les règles `.q-table__rows-select select` (natif) sont supprimées.
- **Vérif** : contrats dans `styleTokens.test.ts` (« QSelect, pas de `<select>` natif » +
  classe `.q-table__rows-field` composant↔CSS). `bun test lib` → **438 pass / 0 fail** ;
  `cd docui && bun run build` → **EXIT 0**.

## QSpreadsheet — extension du moteur de formules (fonctions invisibles + lots 1 & 2) — 2026-10-17

Demande : « corrige les fonctions invisibles (lot 1, lot 2) ».

- **Fonctions invisibles** : `XLOOKUP`, `WEEKDAY`, `EOMONTH`, `DATEDIF` et `TEXT` étaient
  **implémentées** mais absentes de `FORMULA_FNS` (autocomplétion) → ajoutées. Contrat
  verrouillé par un test : `FORMULA_FUNCTION_NAMES` (export du moteur) doit être couvert
  par les suggestions de `QSpreadsheet.vue` (alias `AVG` / `CEIL` / `POW` exceptés).
- **VLOOKUP** : la signature annonçait `[approx]` alors que l'implémentation fait une
  correspondance **exacte** → signature corrigée (`key, range, col`).
- **Lot 1** — agrégats à **plages multiples**, traités dans `evalCall` (le dispatch
  générique aplatit les arguments et perdrait l'alignement) : `SUMIF(S)`, `COUNTIF(S)`,
  `AVERAGEIF(S)`, `SUMPRODUCT`, `MEDIAN`, `INDEX`, `MATCH`, `ISERROR` / `ISERR` / `ISNA` /
  `NA`, `TEXTJOIN`. Les critères passent par `criteriaMatcher()` (exporté, testé) :
  nombre ou texte insensible à la casse, opérateurs `= <> > < >= <=`, jokers `*` / `?`,
  `""` / `"<>"` pour vide / non vide.
- **Lot 2** : `LARGE`, `SMALL`, `RANK`, `STDEV` / `STDEVP`, `VAR` / `VARP`, `WORKDAY`,
  `NETWORKDAYS`, `WEEKNUM`, `ISOWEEKNUM`, `DAYS`, `SEARCH`, `PROPER`, `EXACT`.
- **Littéraux `TRUE` / `FALSE`** : le parseur ne les connaissait pas (l'exemple
  `IFS(…, TRUE, …)` de la doc renvoyait `#NAME?`) → nouveau nœud `bool` (et fonctions
  `TRUE()` / `FALSE()`) ; un identifiant plus long (`TRUE1`) reste une référence.
- **Dates** : calculs en **UTC** (clé de jour, itération des jours ouvrés) pour ignorer
  fuseau/DST ; `WORKDAY` renvoie une date ISO, `NETWORKDAYS` un nombre signé.
- **Doc** : tableau des fonctions de `4.components/spreadsheet.md` complété ; la mention
  « `XLOOKUP` non implémenté » était **fausse** → retirée.
- **Vérif** : `lib/formula.test.ts` — **46 tests** (critères, stats, lookup, erreurs,
  texte, dates, booléens, parité moteur ↔ suggestions) ; `bun test lib` → **456 pass /
  0 fail** ; `cd docui && bun run build` → **EXIT 0**.

## QSpreadsheet — barre fx : aperçu live + suggestions au curseur — 2026-10-17

Suite de l'audit formules (point 6).

- **Aperçu live** : `fxPreview` évalue le brouillon de la barre fx dans le contexte de la
  ligne sélectionnée (références par nom de colonne **et** A1) et affiche le résultat, ou
  le code d'erreur en rouge (`#ERROR!` → infobulle « Erreur de syntaxe », clé i18n
  `fxSyntax`). Masqué pendant l'édition en cellule (la grille montre déjà le résultat) et
  pour les colonnes non éditables (`boolean` / `select` / `multiselect`).
- **Suggestions au curseur** : `functionQueryAt(text, caret)` (pur, dans
  `lib/spreadsheet.ts`) remplace la regex de fin de chaîne — ignore les littéraux
  (`'…'` / `"…"`, guillemets doublés), exige un **début de token** (`=`, `(`, `,`, `;`,
  opérateur, espace), écarte les références en cours (`A` devant `1`) et les plages
  (`A1:B`). `acceptFx` remplace l'identifiant **au curseur** (et non en fin de chaîne) puis
  replace le caret après la parenthèse.
- **Carets** : `fxCaret` (barre fx) et `editCaret` (éditeur de cellule) suivis sur
  `input` / `keyup` / `click` ; sans caret connu, repli en fin de texte.
- **i18n** : `fxSyntax`, `fxEmpty` (en + fr).
- **CSS** : `.q-spreadsheet__fx-preview(--error)` + variantes `.dark` / `--dark`.
- **Doc** : paragraphe « suggestions » de `4.components/spreadsheet.md` mis à jour.
- **Vérif** : `lib/spreadsheet.test.ts` +4 tests `functionQueryAt` ; `bun test lib` →
  **463 pass / 0 fail** ; `cd docui && bun run build` → **EXIT 0**.

## QSpreadsheet — autocomplétion : colonnes, fuzzy, aide à l'argument — 2026-10-17

Suite du point 6 (demande : « vas y »).

- **Colonnes dans les suggestions** : en plus des 89 fonctions, `fxSuggestions` propose les
  **colonnes de la feuille** (`=pri` → `price`), avec un libellé discret (`col.label` sinon
  i18n `fxColumn`). Accepter une colonne insère son **nom sans parenthèse** (`insert`
  diffère de celui d'une fonction).
- **Matching élargi** : `rankSuggestions(items, query, limit)` (pur, testé) classe
  **égalité > préfixe > sous-chaîne > sous-séquence**, puis nom le plus court, puis ordre
  d'origine. Ex. `=sm` → `SUM`, `=edian` → `MEDIAN`. Limites : 8 fonctions + 4 colonnes.
- **Aide à l'argument** : `functionCallAt(text, caret, known)` (pur) remonte la fonction
  **la plus interne** dont les parenthèses contiennent le curseur et l'index de l'argument
  (virgules comptées par niveau, chaînes ignorées). `fxHint` affiche la signature
  (`signatureArgs`) avec l'argument courant **surligné** — dans la barre fx et sous
  l'éditeur de cellule (masquée quand la liste de suggestions est ouverte).
- **i18n** : `fxColumn` (« column » / « colonne »).
- **CSS** : `.q-spreadsheet__fxhint(--editor)`, `.q-spreadsheet__fxhint-arg--on`,
  `.q-spreadsheet__fnsug-kind` (+ variantes dark).
- **Vérif** : `lib/spreadsheet.test.ts` +8 tests (`rankSuggestions`, `functionCallAt`,
  `signatureArgs`) ; `bun test lib` → **471 pass / 0 fail** ; build → **EXIT 0**.

## QChart — extensions BI / PKI (P0 + P1) — 2026-10-26

`filename: packages/ui/lib/chart.ts`, `lib/chartFormat.ts`, `lib/chartStats.ts`,
`components/QChart.vue`, `docui/content/docs/5.charts/*`

Nouvelle surface du traducteur, sans casser l'existant (aucun `format` = aucun changement) :

- **Axe secondaire** : `QChartMark.yAxis: "left" | "right"` → `series.yAxisIndex = 1` ;
  `QChartConfig.yRight` construit le second axe (`yAxis: [gauche, droite]`). En orientation
  `horizontal`, `yAxis: "right"` est ignoré.
- **Formatage Intl** (`lib/chartFormat.ts`, pur) : `QChartFormat` = chaîne (`compact`,
  `percent`, `currency`, `date`…), objet (`locale`, `currency`, `timeZone`, digits,
  `dateStyle`, `prefix`/`suffix`) ou fonction `(value, ctx) => string`. Locale par défaut
  `fr-FR` (côté `QChart`, celle du provider : `fr` → `fr-FR`, sinon `en-US`). Appliqué aux
  axes (`QChartAxis.format`), étiquettes (`labelFormat`), info-bulles et tableaux.
  `percent` attend une valeur **déjà en pourcentage** (`42` → « 42 % ») ; `currency`
  défaut `XOF` → « F CFA ».
- **Empilement 100 %** : `stack: "percent"` — ECharts ne normalise pas, le traducteur
  calcule les totaux par catégorie (`categoryTotals`) et convertit les valeurs en parts
  (0→100). Une chaîne autre que `percent` nomme un groupe d'empilement.
- **Barres flottantes** : canal `base` — ECharts n'accepte pas `[cat, [y0, y1]]` ; on émet
  une **série de base invisible** (`silent`, `__base`) + le delta visible dans le même
  groupe d'empilement.
- **Étiquettes de données** : `labels` + `labelPosition` + `labelFormat` sur `bar`, `line`,
  `area` (et déjà `pie`/`heatmap`). `labels: "percent"` = part de la catégorie dans le
  graphique (ou dans le groupe d'empilement).
- **Bandes de seuil** : nouvelle marque `band` (`y0`/`y1`, ou `x0`/`x1`) → `markArea` ;
  `rule` accepte `label` + `labelPosition` (annotation sur la ligne).
- **Seuils de couleur** : `thresholds: [{ value, op, color }]` (première règle gagnante),
  appliqués par point sur `bar`, `line`, `area`, `dot`.
- **Table BI** : `tableModel(mark, selection, mode, view)` — tri (`sortBy`, `sortDesc`,
  interactif au clic), pagination (`pageSize`, `page`), totaux (`totals`, `summary` par
  colonne), largeurs (`column.width`), export `tableCsv()` (toutes les lignes, RFC 4180).
  `columns[].sortable: false` désactive le tri d'une colonne. `QChart` garde l'état de vue
  en local et le réinitialise quand les données changent.
- **Mode compact** : `compact` → marges ~2 px, libellés/axes/légende masqués, `splitLine`
  seulement si `axis.grid === true`.
- **États** : props `loading` / `error` / `empty` + slots `loading` / `error` / `empty`,
  textes i18n (`fr`/`en`) via `useConfigLang`, surchargés par `texts`. Le canvas reste
  monté, la surimpression est un calque.
- **Info-bulle** : `tooltip: boolean | { formatter, valueFormatter, nameFormatter,
sortDesc }` ; `QChartMark.tooltip(params, value)` pour une marque.
- **Marques P1** : `gauge` (bandes + cible dans le `detail`), `funnel`, `radar`
  (indicateurs déduits de `x`, une série par `z`), `treemap`/`sunburst` (`parent`),
  `sankey` (`source`/`target`/`value`), `boxplot` (`values` bruts ou `stats`),
  `histogram` (`bins`, `domain`), `waterfall` (cumul + connecteurs). `dot` gagne
  `trend` (régression) et une échelle de couleurs quand `fill` est numérique
  (`visualMap.dimension = 2`). `line`/`area` gagnent `connectNulls` et `smooth`.
- **Testabilité** : tout le calcul reste dans `lib/` (`chartFormat`, `chartStats`), le
  traducteur reste **pur** (ni DOM ni `getComputedStyle`).
- **Vérif** : `bun test lib` → **540 pass / 0 fail** (29 fichiers, dont
  `chart.bi.test.ts` = 60 tests et `chart.modules.test.ts` = rendu SVG tree-shaké) ;
  `cd docui && bun run build` → **EXIT 0** ; pages `11.band` … `21.dashboards` +
  `llms.txt` régénéré.

## QChart table — micro-visualisations de cellule (Power BI) — 2026-10-26

`filename: packages/ui/lib/chartTable.ts` (nouveau), `lib/chart.ts`, `components/QChart.vue`

Les colonnes d'une marque `table` acceptent `cell` :
`bar` (barre de données ancrée à gauche), `delta` (barre divergente depuis 50 %, ▲/▼,
valeur absolue par défaut), `heat` (barre pleine largeur dont l'opacité suit la valeur) et
`sparkline` (SVG inline, `field`/`values`, point `last`/`first`/`high`/`low`).
`cell: true` = `{ type: "bar" }`.

- **Géométrie pure** : `lib/chartTable.ts` — `cellScale` (bornes par colonne, `min`/`max`
  explicites possibles), `cellBarGeometry` (largeur/gauche en %, `ratio`, `diverging`,
  `sign`), `sparklineGeometry` (tracé + surface + point, `viewBox` 100×24, valeurs
  constantes centrées), `cellVisualOf` (normalise `true` → barre).
- **Modèle** : `tableModel` expose `cellScales` (colonnes visualisées, jamais les
  sparklines) et `totalValues` (agrégats **bruts**), en plus de `totals` (texte formaté).
  Le pied de table réutilise les mêmes barres avec ces valeurs brutes.
- **Rendu** : `QChart.vue` calcule une `RenderedCell` par cellule (`renderCell`) — le
  template ne fait plus que poser les styles. `tokenCss()` (exporté) transforme un token
  (`primary`, `chart-1`, `muted-foreground`…) en `var(--token, fallback)`.
- **Défauts** : opacité `bar` 0.18, `delta` 0.85, `heat` = ratio ; `delta` colore le texte
  (positif = `color`, négatif = `negativeColor`) ; une colonne `sparkline` n'est **pas
  triable** par défaut (tableaux non comparables).
- **Doc/démo** : section « In-cell visualisations » de `09.table.md` + démo
  `table-cell-visuals` (barres grises, delta bleu/rose, sparklines avec point rose).
- **Vérif** : `lib/chartTable.test.ts` (**13 tests**) ; `bun test lib` → **553 pass /
  0 fail** ; `cd docui && bun run build` → **EXIT 0**.

## QSpreadsheet — type de cellule `time` (heure) — 2026-10-26

`filename: packages/ui/components/QSpreadsheet.vue`, `lib/spreadsheet.ts`

Nouveau type `time` dans `QSpreadsheetCellType` :

- **Éditeur** : `input[type="time"]` (`editorInputType`), comme `date` / `datetime`.
- **Valeur stockée** : chaîne `HH:MM` — `HH:MM:SS` **seulement** si les secondes sont non
  nulles. Aucune conversion de fuseau : c'est une heure de la journée, pas un instant.
- **Normalisation** (`lib/spreadsheet.ts`, pur) : `parseTimeOfDay` accepte `9`, `9:5`,
  `09:30`, `9h30`, `09:30:15` ; refuse `24:00`, `9:75`, etc. `normalizeTime` produit la
  forme canonique (`null` = vide, `undefined` = invalide → l'ancienne valeur est gardée).
- **Application** : `coerceValue` (saisie, collage, import), `startEdit` (le picker natif
  n'accepte que `HH:MM`) et `cellText` (affichage des données anciennes/importées).
- **Auto-remplissage** : deux cellules d'heure créent une **série** (pas 09:00, 10:00 →
  11:00, 12:00…) via `timeToSeconds` / `secondsToTime`, avec passage à 24 h modulo
  (`23:00 + 2 h` → `01:00`). Vers le bas et vers la droite, comme les nombres et les dates.
- **Doc/démo** : ligne `time` dans le tableau des types de `4.components/spreadsheet.md`,
  colonnes `opensAt` (démo `types`) et `kickoff` (démo autofill), plus une démo **dédiée
  `demo="time"`** (planning _Starts_ / _Ends_ + valeurs stockées affichées) dans
  `DnaxDemoSpreadsheet.vue`.
- **Vérif** : `lib/spreadsheet.test.ts` +4 tests ; `bun test lib` → **557 pass / 0 fail** ;
  `cd docui && bun run build` → **EXIT 0**.

## QInputTextarea + mode multiligne de QInput — 2026-11-01

`filename: components/QInputTextarea.vue`, `components/QInput.vue`, `lib/textarea.ts`,
`lib/useTextareaAutosize.ts`, `styles/main.css`

**Constat** : il n'existait **pas** de `QTextarea`. Le seul textarea était le mode
`autogrow` de `QInput` — avec `rows="1"` codé en dur, aucun plafond (`maxRows`), un
`height` mesuré seulement au `watch(value)` (donc une valeur multiligne **pré-remplie
était tronquée** au premier rendu), et `type` + `mask` appliqués à un `<textarea>`.

**Décision** : deux niveaux, pas de duplication de vocabulaire de champ.

1. `QInput` gagne `rows`, `maxRows`, `resize`, `autocomplete`. Le champ devient un
   textarea dès que `autogrow || rows > 1 || resize !== "none"` (`isTextarea`) — les
   formulaires existants ne changent pas (défauts : `rows: 1`, `resize: "none"`).
   `mask` est **ignoré** en mode textarea (il supprime les retours à la ligne) ;
   `type` n'est plus transmis au `<textarea>` (attribut invalide).
2. `QInputTextarea` — composant **dédié** (textarea seul) : `rows` (défaut 3),
   `max-rows`, `autogrow`, `resize`, `counter`, `maxlength`, `autocomplete`,
   `spellcheck`, états + variantes + affixes, `#prepend`/`#append`/`#error`/`#hint`,
   méthodes exposées `focus()` / `blur()` / `resize()`.

**Logique pure** : `lib/textarea.ts` — `textareaMetrics` (résout `line-height: normal`
→ `fontSize × 1.4`), `textareaCap` (px pour `maxRows`, `Infinity` si `<= 0`),
`textareaSizing` (`scrollHeight` → hauteur plafonnée + `overflow-y: auto|hidden`).
Le DOM est branché par `useTextareaAutosize` (mesure au montage, au changement de
valeur, au resize fenêtre, et par `ResizeObserver` **filtré sur la largeur** — sinon
il reboucle sur notre propre écriture de `style.height`).

**Style** : `.q-input-textarea .q-field__control { align-items: flex-start; padding:
10px 12px }` — ancre le texte **en haut** (10px + 20px de ligne = 40px, la hauteur
exacte du champ simple). `QInput` garde son contrôle centré (aucune régression visuelle).

**Doc** : nouvelle page `4.components/input-textarea.md` (basic / rows / autogrow /
resize / counter / variants / states + tableau « q-input ou q-input-textarea »), démo
`DnaxDemoInputTextarea.vue`, section _Autogrow textarea_ de `input.md` étoffée
(`max-rows`, `rows`, `resize`, renvoi vers le nouveau composant).

**Vérif** : `lib/textarea.test.ts` (**11 tests**) ; `bun test lib` → **568 pass / 0 fail** ;
`cd docui && bun run build` → **EXIT 0** ; page servie en 200 par `.output/server` avec
`rows="1"|"3"|"6"`, `style="resize:vertical"`, `q-input-textarea--autogrow` et l'API
générée (`<q-input-textarea>`, `maxRows`, `resize`).

## Icônes embarquées dans le bundle (offline + SSR) — 2026-11-01

`filename: packages/ui/lib/iconSet.ts` (généré), `lib/registerIcons.ts`,
`scripts/gen-icon-set.ts`, `module.ts`

> **Superseded en partie par le scan automatique** (voir la mise à jour en fin d'entrée) :
> le fichier généré et le plugin manuel côté `docui` ne sont plus le chemin normal.

**Constat** : `@iconify/vue` résout chaque icône **au runtime** sur `api.iconify.design`.
Conséquences mesurées dans le HTML du build docs : `<svg class="iconify iconify--lucide"
width="1em" height="1em" viewBox="0 0 24 24">` **vide** — les `<path>` n'arrivent
qu'après le fetch client, et hors ligne il n'y a aucune icône. Aucun paquet
`@iconify-json/*` n'était installé.

**Décision** : embarquer un **sous-ensemble** de `lucide` (uniquement les noms
réellement référencés), pas la collection complète (644 Ko / 2095 icônes).

- `packages/ui/scripts/gen-icon-set.ts` — scanne récursivement `.vue|.ts|.js|.mjs|.md`
  (`lucide:[a-z0-9-]+`), résout les **alias** (+ embarque la parente), écrit un module TS
  typé `IconSetJson`. Arguments : `--out`, `--src` (répétable), `--type-import`.
  Signale les noms inexistants (fautes de frappe).
- `packages/ui/lib/iconSet.ts` — **généré**, 68 icônes + 4 alias (18 Ko brut, ~5 Ko gzip),
  commande dans l'en-tête : `bun run gen:icons` (script de `packages/ui/package.json`).
- `lib/registerIcons.ts` — `registerIcons()` (idempotent, `addCollection`),
  `iconsRegistered()`, `registerIconSet(set)` pour les extras d'une app.
  `addCollection` **fusionne** (il écrit dans `storage.icons`) : plusieurs appels avec le
  même préfixe `lucide` sont sans danger.
- `module.ts` — option **`icons`** par défaut → `addPluginTemplate` **universel**
  (serveur **et** client, sinon le SSR ne rend que des coquilles). Opt-out :
  `dnaxUi: { icons: false }`. Sans Nuxt : `import { registerIcons } from "@dnax/ui"`.
  _(Le scan automatique remplace cette mécanique — voir la mise à jour plus bas.)_
- `docui` — **à l'origine** : `app/iconSet.ts` généré depuis `./app` + `./content` et
  enregistré par `app/plugins/dnax-icons.ts` — **supprimés depuis**, le scan du module
  couvre ces sources.

**Garde-fou** : `lib/iconSet.test.ts` (4 tests) échoue si un composant référence un
`lucide:` absent du set généré, ou si un alias n'a pas sa parente. `bun test lib` →
**572 pass / 0 fail**.

**Bugs trouvés par le générateur** (noms **inexistants** dans lucide → icône invisible,
elles passaient par l'API qui renvoyait 404) : `lucide:photo` (commentaire `QGridItem.vue`
→ `lucide:image`), `lucide:panels-bottom` (`bottom-sheet.md` + démo → `lucide:panel-bottom`),
`lucide:chart-waterfall` (`5.charts/19.waterfall.md` + carte de l'index → `lucide:chart-column-stacked`).

**Vérif (sans navigateur)** : build docs → EXIT 0 ; `curl` sur `.output/server` :
`/docs/components/icon` 130 icônes / **0 svg vide**, `/docs/getting-started/setup` 36/0,
`/docs/components/input-textarea` 123/0, `/docs/charts/waterfall` 49/0 — les `<path>` sont
dans le HTML **serveur**.

**Doc** : section « Offline & SSR » dans `1.getting-started/2.setup.md` et
« Bundling (offline & SSR) » dans `4.components/icon.md` (commandes + opt-out + extras).

### Mise à jour — scan **automatique** au build (2026-11-01, même jour)

Le fonctionnement manuel ci-dessus (fichier généré + plugin dans l'app) a été remplacé
par un scan **au build** dans le module Nuxt, **activé par défaut** :

- `module.ts` → option `icons?: boolean | { scan?: boolean; dirs?: string[] }`,
  défaut `{ scan: true }`. Il scanne `rootDir` (récursif, `node_modules`/`.nuxt`/
  `.output`/`.data`/`dist`/`public` exclus), fusionne avec `lib/iconSet.ts`, puis injecte
  le JSON dans le plugin virtuel `dnax-ui-icons.mjs` (`registerIconSet`, universel).
- Helpers partagés dans `lib/iconSetScrape.ts` (**Node only**, jamais réexporté par
  `index.ts`) : `iconNamesIn`, `textFilesUnder`, `scrapeIconNames`, `buildIconSet`
  (résolution des alias + parente), `mergeIconSets`. `scripts/gen-icon-set.ts` les
  réutilise (aucune duplication de la regex ni du parcours).
- `@iconify-json/lucide` a été déplacé de `devDependencies` → **`dependencies`** :
  le module le lit au build chez le consommateur (résolution via `createRequire`, repli
  sur `rootDir/package.json`). Si introuvable → warning + sous-ensemble du design
  system seulement (dégradation, pas rupture).
- `builder:watch` régénère le plugin en dev quand un `.vue|.ts|.js|.mjs|.md` change.
- **`docui` simplifié** : `app/iconSet.ts` et `app/plugins/dnax-icons.ts` **supprimés**,
  script `gen:icons` retiré, `build` redevenu `nuxt build`. Le scan par défaut couvre
  `app/` **et** `content/`.
- Dev : un nom `lucide:` inconnu trouvé dans les sources est signalé (warning dev) —
  c'est ce qui a révélé `lucide:photo`, `lucide:panels-bottom`, `lucide:chart-waterfall`.

**Vérif** : build docs EXIT 0 sans warning ; set client embarqué = **207 icônes**
(chunk 128 Ko brut) contenant `folder-kanban`/`sparkles` (docui) **et** `trash-2` (design
system), sans `a-arrow-down` (non utilisé) ; `curl` SSR → `/docs/components/icon` 130
icônes / **0 svg vide**, `setup` 36/0 (avec les `<path>` de `download` et `rocket`,
icônes présentes seulement dans `content/`), `input-textarea` 123/0, `waterfall` 49/0 ;
`bun test lib` → 572 pass / 0 fail.

## Radius — `componentProps.default.radius` et le booléen `radius: true` — 2026-11-01

`filename: lib/useComponentProps.ts`, `components/QCard.vue`, `QDialog.vue`,
`QSyntax.vue`, `QTable.vue`, `QImg.vue`, `QInputOtp.vue`, `QBtnDropdown.vue`

**Question posée** : les `QCard` suivent-ils `componentProps: { default: { radius: "md" } }` ?

**Vérifié** : **oui**, chaîne complète `componentProps.default` → `useComponentProps` →
`useRadius` → `radiusStyle` → `--q-radius: 8px` → `.q-card { border-radius: var(--q-radius) }`.
`square` écrase (0) ; la surcharge `componentProps.QCard.radius` gagne sur `default`.

**Trou trouvé** : `radiusValue(true)` renvoie `undefined` (par design : `true` = « forme
native ») mais **QCard, QDialog, QSyntax, QTable documentaient « true = md »** et
**QImg, QInputOtp « true = pilule »** sans aucune classe de repli → `<q-card radius>`
donnait une carte **carrée**, silencieusement.

**Correctifs** :

- `radiusStyleNative(radius, scale = "md")` (`lib/useComponentProps.ts`) : `true` → échelle
  donnée. Utilisé par QCard / QDialog / QSyntax / QTable. `radiusStyle` reste **inchangé**
  (`true` → `undefined`) pour ne pas injecter un `--q-radius` global qui fuirait aux
  enfants des champs/boutons.
- `QImg` : `true` → classe `.q-img--rounded` (9999px).
- `QInputOtp` : `true` → classe `.q-input-otp--rounded` (20px sur les cases, même
  intention que `.q-field--rounded`).
- `QBtnDropdown` : passe par `useRadius("QBtnDropdown", …)` et transmet la valeur
  **résolue** à `QBtnActions` — sinon `componentProps.QBtnDropdown.radius` était ignoré
  (`default.radius` fonctionnait déjà via le moteur interne).

**Sémantique à retenir** : `true` = forme native du composant, variable par famille
(`md` pour les surfaces, pilule pour les champs/boutons/images). Dans un défaut global,
préférer une **échelle** (`"md"`).

**Vérif** : `lib/useComponentProps.test.ts` (**12 tests**, les 5 existants préservés) ;
`bun test lib` → **579 pass / 0 fail** ; build docs EXIT 0 ; CSS compilé contient
`.q-img--rounded{…9999px}` et `.q-input-otp--rounded .q-input-otp__box{…20px}` ;
`/docs/layouts/config-provider` → 200 avec la nouvelle section et `--q-radius:8px` rendu en
SSR. Doc : tableau « one boolean, several native shapes » dans
`2.layouts/1.config-provider.md`.

## QSpreadsheet — type `attachment` + slots `#cell-<nom>` / `#head-<nom>` — 2026-11-01

`filename: packages/ui/components/QSpreadsheet.vue`, `lib/fileList.ts`,
`docui/content/docs/4.components/spreadsheet.md`

**Type de cellule `attachment`** (`QSpreadsheetCellType`) :

- Colonne : `accept?: string` (syntaxe de `<input type=file>` : `image/*`, `application/pdf`,
  `.pdf,.docx`), `multiple?: boolean`, `maxFiles?: number`, `maxFileSize?: number`.
- **Valeur stockée** : `QSpreadsheetAttachment[]` = `{ id, name, size, type, url? }` —
  **jamais** le `File` (non sérialisable, casserait `toJSON`/sheets/undo/change tracking).
  Un tableau vide → `null`.
- **Événement `files`** : `{ row, column, rowIndex, files, attachments, rejected }`. `files`
  = binaires **ajoutés** (à uploader), `attachments` = état complet de la cellule,
  `rejected` = refusés (`type` | `size` | `count`). L'app réinjecte ensuite ses URLs
  d'upload dans `url` → vignette/téléchargement.
- **Événement `attachment-click`** : clic sur une **puce** → `{ row, column, attachment,
attachments, value, rowData, event }`. Le composant n'ouvre **rien** lui-même (il ne
  connaît pas la visionneuse de l'app) : l'app ouvre son modal avec la cellule **et** la
  ligne complète. La puce est `role="button"` + `cursor: pointer` (hover) ; `@dblclick.stop`
  évite d'ouvrir le sélecteur par accident, et le `×` (`.stop`) ne déclenche pas l'événement.
- **Règles** : `accept`, taille et quota sont validés **en code** (`selectFiles`), pas
  seulement par le navigateur. Mono-fichier par défaut (le nouveau remplace l'ancien) ;
  `multiple` (ou `maxFiles > 1`) empile.
- **Interactions** : Entrée / double-clic / puce `+` ouvrent le sélecteur — une **frappe**
  de caractère n'ouvre rien (pas de `startEdit`), `coerceValue` ignore le texte, le collage
  et l'import ne produisent jamais d'attachment.
- **Rendu** : une puce par fichier (vignette si `type` image + `url`, sinon icône typée
  `image|video|audio|archive|spreadsheet|code|text`), `×` de retrait, bouton `+`.
  `cellText` = noms joints (find/CSV/copie/tri), `filterValuesOf` = noms, tri = noms.
- **Object URLs** : créés par le composant, suivis dans un `Set` et **révoqués** au retrait,
  au remplacement, à l'effacement de sélection et au démontage. Une `url` fournie par l'app
  n'est jamais révoquée.

**Slots dynamiques** (le nom porte le `name` de la colonne) :

- `#cell-<nom>` (prioritaire), `#cell` (toutes les colonnes), `#head-<nom>` (en-tête).
- Props : `row`, `rowIndex`, `column`, `columnIndex`, `value` (stockée), `text` (affichée,
  formatée), `setValue(next)` — qui passe par l'historique + `cell-change` + `update:rows`.
  Fabriqué par `cellSlotProps(row, col, ci)` (une fermeture, pas d'arrow typée dans le
  template : Volar signalait `Parameter 'next' implicitly has an 'any' type`).
- Le slot ne remplace que le **contenu rendu** : sélection, clavier, poignée de
  remplissage, filtres, tri et export continuent. L'en-tête garde le bouton filtre, la
  poignée de redimensionnement et le drag de colonne.

**Helpers partagés** (`lib/fileList.ts`, pur, testé) : `acceptsFile`, `fileIconKind`,
`formatFileSize`, `selectFiles` (type → taille → quota, dans cet ordre), `isAttachment`,
`attachmentsOf`. `QFilePicker` **réutilise** ces helpers (plus de doublons regex/formatSize).

**Vérif** : `lib/fileList.test.ts` (**14 tests**) ; `bun test lib` → **593 pass / 0 fail** ;
build docs EXIT 0 ; `curl /docs/components/spreadsheet` → 200 avec les puces
(`q-spreadsheet__attachment`, `nda-2026.pdf`, `login.png`), le bouton `+` et les deux démos
`attachment` / `slots` (`demo-status--doing`, `demo-progress__bar`) rendues en SSR ;
`attachment-click` (12 occurrences), section « Opening a file » et `role="button"` sur les
3 puces du demo.

## QSpreadsheet — pagination distante (`page-size`, `v-model:page`, `page-change`) — 2026-11-01

`filename: packages/ui/components/QSpreadsheet.vue`, `lib/pagination.ts`

**Besoin** : limiter l'affichage (ex. 400 lignes), naviguer précédent/suivant, **charger** les
données à chaque changement de page, et numéroter les lignes **globalement** (page 2 → 401).

**Décision : pagination distante uniquement** — le tableau ne découpe **jamais** `rows` :
`rows` contient la page courante. Découper en interne aurait cassé les index partout
(sélection, `focusCell` via `data-row`, poignée de remplissage, undo/redo, `update:rows`).

- Props : `pageSize` (0 = off, défaut), `page` (`v-model:page`, 1-based), `totalRows`
  (total distant ; défaut = `rows.length`).
- Événements : `update:page` + **`page-change`** `{ page, previousPage, pageSize, offset,
totalRows, pageCount }` — `offset` est l'index global 0-based, prêt pour l'API.
- **Repli d'état** : `props.page ?? localPage` — la pagination fonctionne sans `v-model:page`
  (l'état est interne), et reste pilotée dès qu'on lie `page`.
- **Numérotation** : `rowOffset = (page - 1) * pageSize` ajouté à `{{ ri + 1 }}`, à
  `selLabel` (`A401`) et au titre du menu contextuel (« Row 401 »).
- **Pager** dans la barre d'état : `‹ Rows 401–800 of 12 000 · 2 / 30 ›`, flèches désactivées
  aux bornes, libellés i18n `pagePrev`/`pageNext`/`pageRange`/`pageLabel` (nombres formatés
  par `Intl.NumberFormat(lang)`).
- **Garde-fou dev** : si `rows.length > pageSize`, `console.warn` (l'app n'a pas découpé) —
  on ne tronque pas silencieusement.
- **Calculs purs** (`lib/pagination.ts`) : `pageInfo({ page, pageSize, total, loaded })` →
  `{ page (bornée), pageCount, offset, from, to }`. `loaded` gère une page partielle ;
  sans pagination (`pageSize: 0`) `loaded` vaut `total` (tout est affiché) ; total nul →
  `from/to = 0`.
- **Limites documentées** : filtres/tri/undo/export portent sur la page chargée ; les
  événements du tableau gardent l'index **local à la page** → absolu = `offset + row`
  (mentionné dans la doc).

**Vérif** : `lib/pagination.test.ts` (**8 tests** : bornes, page partielle, total qui
rétrécit, `pageSize: 0`, total nul, `loaded` incohérent) ; `bun test lib` → **601 pass /
0 fail** ; build docs EXIT 0 ; `curl /docs/components/spreadsheet` → 200 avec
`q-spreadsheet__pager`, `Rows 1–50 of 2,400`, `1 / 48`, flèche « Previous page » désactivée
en page 1, démo `pagination` (2 400 lignes, 50/page) et numérotation repartant à 1.

### État de chargement (`loading`) — même jour

`filename: packages/ui/components/QSpreadsheet.vue`, `styles/main.css`

Ajout de `loading?: boolean` + `loadingLabel?: string` : quand une page est en cours de
récupération, un voile recouvre la carte.

- **Implémentation** : `QInnerLoading` (composant existant, fondu inclus) avec un **spinner
  de repli** dans le slot (`<slot name="loading">` → `q-spinner-ring` + label i18n
  `loading: "Loading…"` / `"Chargement…"`). `#loading` remplace spinner + libellé.
- **Placement** : à la racine `.q-spreadsheet` (déjà `position: relative; overflow: hidden`),
  **jamais dans `.q-spreadsheet__viewport`** — un `absolute` dans un conteneur scrollable
  défile avec le contenu : le voile sortait du cadre dès qu'on avait scrollé.
  `z-index: 40` (`> .q-inner-loading`) pour passer au-dessus de l'éditeur (20).
- **Effets** : `aria-busy="true"` sur le viewport, clavier neutralisé (`onKeydown` et
  `startEdit` sortent si `loading`), flèches du pager désactivées, tout le reste étant de
  toute façon sous le voile (il capte les clics → pas de double navigation).
- **Dark** : `.dark .q-inner-loading` ajouté (le fond blanc 0.7 codé en dur éblouissait) —
  correctif global du composant, pas seulement du tableur.
- Indépendant de la pagination (vaut aussi pour un simple rechargement).
- **Complément (demande produit)** : `loading` pilote **aussi** un **liseré de progression
  indéterminé** de 2 px collé au bord haut de la carte (style NProgress), qui laisse les
  données lisibles — c'est le signal principal, le voile reste pour bloquer les clics.
  Markup : `.q-linear-progress.q-linear-progress--indeterminate.q-spreadsheet__progress`
  (l'animation vient de `QLinearProgress`, on ne surcharge que l'épaisseur, la couleur
  `--primary` et un léger halo), `role="progressbar"`, `aria-label` = `loading-label` ou i18n
  `loading`. `z-index: 45` pour rester visible **au-dessus** du voile (40),
  `pointer-events: none`, et `prefers-reduced-motion` ralentit l'animation. Démo
  `demo="loading"` (bouton « Reload the page » → 900 ms de `loading`).

**Vérif (sans navigateur)** : `loading` forcé à `true` dans la démo → build + `curl` :
`q-inner-loading` (3), `aria-busy="true"` (1), `q-spreadsheet__loader` (1), « Loading… » (3),
`role="progressbar"` (1), `class="q-linear-progress q-linear-progress--indeterminate
q-spreadsheet__progress"` (1), `.q-spreadsheet__progress` (4 règles dans le CSS compilé) ;
démo remise à `false` → build + `curl` : overlay 0, barre 0, `aria-busy` 0, pager présent,
0 `[object Object]`. `bun test lib` → 617 pass / 0 fail ; diagnostics propres.

### Taille des cellules (`sizeCell`) — même jour

`filename: packages/ui/components/QSpreadsheet.vue`, `lib/cellSize.ts`

**Prop** `sizeCell?: "sm" | "md" | "lg" | number` : une **seule** échelle pilote la hauteur de
ligne, la largeur de colonne par défaut **et** la police des cellules (une cellule de 66px avec
une police de 13px paraît vide).

| `sizeCell`    | ligne | largeur défaut | police       |
| ------------- | ----- | -------------- | ------------ |
| `sm`          | 28    | 140            | 11           |
| `md` (défaut) | 32    | 160            | 13           |
| `lg`          | 40    | 200            | 16           |
| `48`          | 48    | 240            | 19           |
| `66`          | 66    | 330            | 20 (plafond) |

- **Ratio 5:1** hauteur → largeur (cohérent avec le couple historique 32/160) ;
- police ≈ 40 % de la hauteur, bornée **11–20 px** ; nombre borné `[20, 120]` ;
- **priorité** : `rowHeight`, `defaultColWidth` et le `width` d'une colonne gagnent —
  `sizeCell` ne fixe que les **défauts** (`rowHeight`/`defaultColWidth` sont passés à
  `undefined` par défaut pour distinguer « fourni » de « non fourni ») ;
- implémentation : `cellHeightPx` / `cellWidthPx` / `cellFontPx` (calculs purs dans
  `lib/cellSize.ts`), variables CSS posées sur la racine (`--q-spreadsheet-font`,
  `--q-spreadsheet-row-height`) et `.q-spreadsheet__table { font-size: var(--q-spreadsheet-font, 13px) }` ;
  le `13px` de repli garantit **zéro régression** sans `sizeCell`.

**Vérif** : `lib/cellSize.test.ts` (**6 tests** : md = 32/160/13, presets, bornes, ratio,
plafond de police) ; `bun test lib` → **607 pass / 0 fail** ; build docs EXIT 0 ; `curl` :
`--q-spreadsheet-row-height` à `28/32/40/66px` (1/27/1/1 occurrences) et
`--q-spreadsheet-font` à `11/13/16/20px`, `<tr style="height:28|32|40|66px">` — les grilles
sans `sizeCell` restent à **32 px / 13 px**. Doc : section « Cell size » + démo `demo="size"`
(4 grilles sm/md/lg/66).

#### En-têtes accordés aux cellules (`headerMetricsFor`) — même jour

Suite de `sizeCell` : la ligne d'en-tête restait figée (28 px, libellé 11.5, gouttière 34) — une
cellule de 66 px avec un en-tête de 28 px jurait.

- `lib/cellSize.ts` → `headerMetricsFor(cellHeightPx)` : `{ height, gutter, labelFont,
letterFont, rowFont }`, dérivés de la police des cellules (arrondi **au demi-px** pour que
  `md` retombe pile sur 11.5) et plafonnés (hauteur 56, libellé 16, lettre 13, gouttière 56).
- **Aucune régression** : à `md` (32 px) les cinq valeurs sont **exactement** l'historique
  (28 / 34 / 11.5 / 9.5 / 11) — vérifié par test.
- Le composant pose 5 variables CSS sur la racine : `--q-spreadsheet-head-height`,
  `--q-spreadsheet-head-font`, `--q-spreadsheet-head-letter-font`,
  `--q-spreadsheet-row-font`, `--q-spreadsheet-gutter-width` ; le CSS les consomme avec les
  anciennes valeurs en **fallback**.
- `gutterW` / `headH` (JS : offsets sticky, `frozenLeftOf`, scroll virtuel) sont maintenant
  calculés depuis **les mêmes** métriques — JS et CSS ne peuvent plus divergér.

**Vérif** : `lib/cellSize.test.ts` → **10 tests** ; `bun test lib` → **617 pass / 0 fail** ;
build docs EXIT 0 ; `curl` : `--q-spreadsheet-head-height` à `25px` (sm) · `28px` (×27,
défauts) · `35px` (lg) · `56px` (66), `--q-spreadsheet-gutter-width` à `28px` / `41px`,
`--q-spreadsheet-head-font` à `9.5px` / `14px` ; CSS compilé :
`height:var(--q-spreadsheet-head-height,28px)`, `font-size:var(--q-spreadsheet-head-font,11.5px)`,
`width:var(--q-spreadsheet-gutter-width,34px)`, `font-size:var(--q-spreadsheet-row-font,11px)`.

#### `sizeCell` **réactif** : les largeurs de colonnes suivent aussi — même jour

`filename: packages/ui/components/QSpreadsheet.vue`

`colWidths` n'était synchronisé que sur `cols` (`watch(cols, syncColWidths)`) : changer
`sizeCell` **à l'exécution** (sélecteur de taille, prop liée) faisait grandir la hauteur de
ligne et les polices (donc les en-têtes) mais **pas** les largeurs de colonnes → grille
incohérente. Le watcher observe désormais `[cols, cellWidthPx]` (`immediate: true, deep: true`) :
les colonnes **sans `width` explicite** reprennent la largeur dérivée du nouveau `sizeCell` ;
celles qui déclarent un `width` restent telles quelles (et un changement de `sizeCell`
réinitialise les largeurs par défaut, donc un redimensionnement manuel antérieur est perdu —
c'est le comportement attendu d'un changement d'échelle).

**Vérif** : `bun test lib` → **617 pass / 0 fail** ; build docs EXIT 0 ; `curl` sur
`/docs/components/spreadsheet` : `--q-spreadsheet-row-height` 28/32/40/66 px,
`--q-spreadsheet-head-height` 25/28/35/56 px.

**Doc pagination (structure, pour s'y retrouver)** : `4.components/spreadsheet.md` →
`## Pagination (remote)` (juste après **Row limits**) avec trois sous-sections :
`### Events` (tableau `page-change` / `update:page` + payload commenté + note de bornage),
`### Local data — slice it yourself` (computed **writable** qui réécrit la page éditée dans le
tableau complet — le cas « limiter à 400 sans API »), `### Loading state` (`loading` +
`try/finally` + slot). Les events apparaissent aussi dans l'onglet **API** du `<dnax-api>` :
`docs/scripts/component-parse.ts` extrait 17 events de `QSpreadsheet` (`page-change`,
`update:page`, `files`, `attachment-click` compris) — vérifié en exécutant `emitsOf()`.

## QSpreadsheet — détail d'une erreur de formule au clic — 2026-11-10

`namespace: "dnax.ui"`, `worktree: /Volumes/D/PKG/dnax.ui`,
`filename: packages/ui/components/QSpreadsheet.vue`, `lib/formula.ts`, `styles/main.css`

**Besoin** : une cellule en erreur n'affichait que `#ERROR!` / `#DIV/0!` — impossible de
savoir _pourquoi_ sans rouvrir la formule et deviner.

**Décision : l'erreur porte son explication, le grid la montre.**

1. `lib/formula.ts` — `FormulaError` gagne un `detail?: string` (**jamais affiché dans la
   cellule**, `toString()` inchangé → aucune régression, tous les tests de code passent).
   `err(code, detail?)` alimente les sites utiles : `#NAME?` (`Unknown column "x"`,
   `Unknown function NOPE()`), `#REF!` (`Reference Z99 is outside the grid`), `#DIV/0!`
   (`Division by zero`), `#VALUE!` (`Expected a number, got the text "abc"`), `#ERROR!`
   (message du parseur **avec la position** : `Unexpected character "*" at position 4`,
   `Expected ")" at position 8`, `Invalid range — expected e.g. A1:B5`). `Parser` expose
   `position` et ses `throw` sont devenus des phrases complètes.
2. Composant — `#CYCLE!` / `#REF!` (hors grille) reçoivent aussi un détail.
   - `tdTitle()` : `title` natif = `CODE — détail` + la formule source (survol, sans clic).
   - **Clic simple** sur la cellule → panneau téléporté `.q-spreadsheet__errpop` (code, réf.
     A1, explication, formule), positionné par `placePop` (même moteur que les menus) ;
     fermé par `Échap`, un clic hors de la grille/du panneau, le scroll du viewport, ou
     l'ouverture de l'éditeur. `e.detail > 1` ignore le 2e clic d'un double-clic (édition).
   - Repli par code (`ERR_HINTS` → clés i18n `errDiv`/`errName`/… ) quand le moteur n'a pas
     de message ; `errTitle`/`errFormula` pour le panneau (EN + FR).
   - La **barre fx** profite du détail : l'aperçu affiche le code et son `title` devient
     `FormulaError.detail` (au lieu du code répété).
3. Styles : `.q-spreadsheet__errpop*` (carte, `position: fixed`, `z-index: var(--q-z-menu,
3200)`), cellule en erreur en `cursor: help` (affordance « cliquer pour le détail »).

**Pièges**

- Une expression de **template** n'accepte pas la syntaxe TS : `errPop!.x` casse la
  compilation → exposer `x`/`y` dans le `computed` (`errPopInfo`) et binder dessus.
- L'icône doit exister dans `lib/icons.ts` **et** dans le sous-ensemble embarqué :
  `info` était dans `iconSet.ts` mais pas dans `icons` → ajout de `info: "lucide:info"`
  (sinon l'icône part en requête Iconify / ne rend rien en SSR).
- Le panneau est en coordonnées **écran** : il ne suit ni le scroll ni les remises en page →
  `onViewportScroll()` le ferme.

**Vérif** : `lib/formula.test.ts` → **7 tests** de `detail` (le code affiché ne change pas) ;
`bun test lib` → **624 pass / 0 fail** ; build docs **EXIT 0** ; `curl` sur
`/docs/components/spreadsheet` (démo `errors`) : `title="#DIV/0! — Division by zero"`,
`#NAME? — Unknown column "missing"`, `#NAME? — Unknown function NOPE()`,
`#ERROR! — Unexpected character "*" at position 4`, `#CYCLE! — Circular reference…`,
0 `[object Object]` ; CSS compilé : 7 sélecteurs `.q-spreadsheet__errpop*`.

### Événement `error` : capturer les erreurs de formule — même jour

`filename: packages/ui/components/QSpreadsheet.vue`, `lib/formula.ts`

**Besoin** : pouvoir journaliser/remonter les `#DIV/0!`, `#NAME?`… côté app (validation avant
envoi, bannière « 3 cellules à corriger »), sans scruter le DOM.

**Décision** : l'erreur est **un événement**, pas seulement un rendu.

- **Calcul pur** (`lib/formula.ts`) : `collectFormulaErrors(values, columns, rows)` parcourt la
  grille **déjà évaluée** → `FormulaErrorReport { row, column, code, detail?, formula }` ;
  `formulaErrorKey(e)` = `row:column:code:detail:formula` (signature de **diff**).
- **Événement `error`** (donc `@error`) : payload `QSpreadsheetFormulaError` —
  `{ code, message, detail, formula, row, absoluteRow, column, columnIndex, columnLetter, ref,
  rowData }`. `message` = détail moteur sinon repli i18n ; `row` = page locale, `absoluteRow` /
  `ref` incluent l'offset de pagination ; `rowData` = ligne complète.
- **Anti-spam** : un `Set` de signatures déjà émises → une **nouvelle** erreur (ou une erreur
  qui change de code/message/formule) émet ; un recalcul, un rendu ou l'édition d'une autre
  cellule n'émettent rien. Corriger puis re-casser → ré-émet.
- **SSR** : pas de `watch(..., { immediate: true })` (il appellerait le listener **côté
  serveur**) → `watch` simple + `onMounted(emitNewFormulaErrors)` pour l'état initial client.
- **`getFormulaErrors()`** exposée (`defineExpose`) : même payload, liste **complète** à tout
  moment (l'événement, lui, ne pousse que les nouveautés). Périmètre : feuille active / page
  chargée, comme les autres événements.

**Vérif** : `lib/formula.test.ts` → **5 tests** (`collectFormulaErrors` : ligne/colonne/code/
détail/formule, aucune erreur, colonne sans formule stockée ; clé stable et sensible à la
formule/ligne) ; `bun test lib` → **629 pass / 0 fail** ; `emitsOf()` (parser de l'API docs) →
**18 events**, `error` avec payload `QSpreadsheetFormulaError` ; build docs EXIT 0 ; `curl`
sur la page Spreadsheet : `@error`, `getFormulaErrors()`, `QSpreadsheetFormulaError` présents ;
`/llms-full.txt` toujours 404.

### Colonnes calculées — `auto-formula` (calcul automatique dès la saisie) — 2026-11-10

`filename: packages/ui/components/QSpreadsheet.vue`, `lib/formulaColumn.ts`

**Besoin** : « quand on renseigne une ligne qui a des colonnes formule, le calcul doit se faire
automatiquement si les colonnes concernées sont renseignées ». Sans ça, une ligne neuve laisse
la colonne de formule **vide** : il faut retaper `=B7*C7` (ou copier la cellule).

**Décision : une cellule de formule est un modèle pour sa colonne.**

- **Pur** (`lib/formulaColumn.ts`, testé) :
  - `sameRowRefs(formula, row, columns)` → colonnes référencées **de la même ligne**
    (A1 non absolues en ligne + refs par nom de champ ; ignore `$B$5`, les plages
    inter-lignes, les noms de fonctions et les littéraux de chaîne) ;
  - `withAutoFormulas(rows, columns, { onlyRow? })` → **nouvelle** liste de lignes (ou `null`
    si rien à faire). Remplit une cellule de formule **vide** seulement si **toutes** ses
    références de ligne sont renseignées ; la formule vient de la ligne la plus proche
    **au-dessus** (sinon en dessous) et `shiftFormulaRefs` recale les A1 de
    `row - sourceRow` ; une formule auto-référente (sa propre colonne) est ignorée (sinon
    `#CYCLE!`).
- **Composant** : prop `autoFormula` (défaut **actif**, `:auto-formula="false"` pour couper),
  méthode exposée `applyAutoFormula(onlyRow?)`. Silencieux (pas de `pushHistory`, pas de
  marquage « modifié ») mais **écrit `rows`** (`update:rows`) : la grille reste la source de
  vérité, comme `autoPrefill`.
- **Points d'appel** : `setCellValue` (funnel unique de toutes les écritures : édition,
  collage, remplissage, effacement) avec `onlyRow` pour ne traiter que la ligne saisie ;
  watchers `rows` / `columns` (document ou schéma remplacé) ; `onMounted` **avant**
  `trackReady = true` pour que la formule auto-posée ne compte pas comme une modification.
- **SSR** : `autoFormulaReady = false` jusqu'au montage (même règle que `prefillReady`) →
  aucun `emit` pendant le rendu serveur, donc pas de divergence d'hydratation.
- Piège évité : la variable `autoFormulaReady` est déclarée **avant** le watcher `rows` qui
  appelle `applyAutoFormula` (sinon zone morte temporelle, `Function` hoistée mais `let` non).

**Vérif** : `lib/formulaColumn.test.ts` → **14 tests** (refs A1/absolues/plages/noms de champs,
littéraux, propagation vers le bas, insertion au-dessus, `onlyRow`, non-écrasement, auto-
référence, total de colonne non propagé) ; `bun test lib` → **643 pass / 0 fail** ; build docs
EXIT 0 ; `curl` sur la page Spreadsheet (démo `autocalc`) : colonne `Total (auto)` rendue,
`$9.00` / `$4.80` calculés, `Cherries` (prix vide) et ligne neuve laissées vides.

### Persistance de la mise en forme — `layout-change` / `getLayout()` / `applyLayout()` — 2026-11-10

`filename: packages/ui/components/QSpreadsheet.vue`, `styles/main.css`

**Besoin** : les largeurs de colonnes, hauteurs, formats de cellules, règles conditionnelles,
fusions, filtres et lignes/colonnes masquées ne sont pas dans `rows` — **rien ne signalait**
quand les sauvegarder (aucun event sur `startResize`/`patchFormatSelection`/`addCondRule`…), et
`toJSON()` obligeait à persister les données avec.

**Décision : un « layout » séparé de la donnée.**

- Type public `QSpreadsheetLayout` = `{ widths, rowHeights, formats, rules, merges, filters,
  hiddenRows, hiddenCols }` (+ `QSpreadsheetCellFormat`, `QSpreadsheetMerge`,
  `QSpreadsheetCondRule` exportés ; les types internes `CellFormat`/`MergeRange`/`CondRule`
  sont dorénavant des alias de ces types → une seule source).
- **`layout-change`** : émis par un `watch` sur un `computed` qui agrège les 8 refs de
  présentation → **aucun chemin n'est oublié** (resize, format, règle, fusion, filtre, masquage,
  undo/redo, changement de feuille). **Regroupé 120 ms** (un glisser de colonne n'émet qu'une
  fois). Pas d'emit `immediate` (SSR), et pas d'écho après `applyLayout()` (flag `layoutSkip`).
- **`getLayout()`** : même payload à la demande. **`applyLayout(partial)`** : n'écrase que les
  clés fournies, sans réémettre (évite la boucle save → load → save).
- `toJSON()` / `loadDocument()` restent la voie « document complet » (données + toutes les
  feuilles) ; le layout est la « vue » légère (par utilisateur/appareil).
- Nouvelle option **`columns[].background`** : couleur de fond de **toutes les cellules** de la
  colonne, insérée dans `cellInlineStyle` après `cellBackground()` et avant le fond des cellules
  gelées (priorité : format > sélection > `cellBackground()` > `background` > gel). L'en-tête se
  style via `headerStyle` (déjà existant).

**Pièges**
- Ne pas émettre depuis les actions (« fin de resize »…) : il y a ~15 points d'écriture ; le
  watcher agrégé est exhaustif et évite d'en oublier un.
- `applyLayout` doit poser son flag **après** les affectations, dans le même tick : les watchers
  Vue sont pré-flush, donc le flag est consommé avant l'emit différé.
- Le payload décrit la **feuille active** ; les largeurs/filtres/colonnes masquées sont indexés
  par **nom de colonne**, les hauteurs/lignes masquées par **index de ligne** (à ré-appliquer si
  l'ordre des lignes change).

**Vérif** : `bun test lib` → **647 pass / 0 fail** ; `emitsOf()` → **19 events** dont
`layout-change: QSpreadsheetLayout` ; build docs EXIT 0 ; `curl` sur la page Spreadsheet : démo
`persist` rendue avec `style="…;background-color:#eef2ff;"` sur les cellules de la colonne
`owner`, sections « Saving the formatting », `getLayout()`, `applyLayout(` présentes ;
`/llms-full.txt` toujours 404 ; 0 `[object Object]`.

**Suite — prop déclarative `layout` (+ `v-model:layout`)** : `layout?: Partial<QSpreadsheetLayout> | null`
est appliquée **au setup** (donc aussi en SSR : c'est une entrée, le rendu serveur est déjà
correct) puis à chaque changement (`watch` deep). `update:layout` est émis en même temps que
`layout-change` — sauf quand le changement vient de la prop : `applyLayout` est silencieux
(`layoutSkip`), donc aucune boucle `v-model`. Ses `widths` sont prioritaires dans
`syncColWidths` (`fromLayout?.[c.name] ?? c.width ?? cellWidthPx`) pour survivre à un
changement de `columns`. Vérifié : `curl` de la page Spreadsheet → props table
`layout any —`, events `layout-change` / `update:layout` en `QSpreadsheetLayout`, 3 cellules
`background-color:#eef2ff`, 647 tests, build EXIT 0.

## Panneaux ancrés — bascule automatique + hauteur bornée (menus, autocomplete) — 2026-11-10

`filename: packages/ui/components/QBtnActions.vue`, `QAutocomplete.vue`,
`lib/anchoredPosition.ts`, `styles/main.css`

**Symptôme** : un menu ouvert en bas de fenêtre est **coupé** par le bord (capture :
« Filtrer / Trier » et le reste invisible, sans barre de défilement ni bord bas).

**Cause racine** : `QBtnActions` (moteur de `QBtnDropdown`) positionne son panneau en
`position: fixed` d'après `placement` + `translate`, **sans jamais regarder la fenêtre** : ni
bascule, ni `max-height`, ni `overflow`. Un `bottom-end` près du bas déborde donc
silencieusement. `QAutocomplete` (inline) avait un `max-height: 240px` mais aucune bascule :
près du bas, il sortait de l'écran. `QSelect` était déjà correct (sa propre logique,
`POPUP_MIN_SPACE = 96`), et `QPopupProxy` borne déjà par clamp (pas de bascule).

**Correctif**

- `lib/anchoredPosition.ts` (pur, **15 tests**) : `spaceBelow` / `spaceAbove` (écart + marge
  déduits, jamais négatifs), `pickSide` (bascule seulement si ça ne tient pas du côté demandé
  **et** que l'autre est plus généreux ; sans hauteur mesurée → côté demandé, pas de saut au
  1er rendu), `maxHeightFor`, `clampLeft` (bornage horizontal).
- `QBtnActions` : prop **`flip`** (défaut `true`), bascule verticale via `pickSide`, bornage
  horizontal via `clampLeft`, `max-height` = espace réel du côté retenu, panneau en
  `overflow-y: auto`. `panelSize` est **mémorisé** entre deux ouvertures (bon côté dès la
  1re frame) et `placePanel()` est rappelé après `nextTick()` dans `openMenu()` (mesure
  réelle, avant le paint → pas de saut). Panneaux latéraux (`left`/`right`) : `max-height`
  = fenêtre.
- `QAutocomplete` (inline) : `positionPopup()` (bascule + `max-height` borné à 240),
  appelé à l'ouverture, après filtrage (`nextTick`), et sur resize/scroll tant que la liste
  est ouverte (listeners ajoutés/retirés par un `watch(open)`).
- Docs : nouvelle section « Inline popup placement » (autocomplete), note de bascule dans
  `btn-dropdown` / `btn-actions`.

**Vérif** : `bun test lib` → **662 pass / 0 fail** ; build docs EXIT 0 ; `/docs/components/
btn-dropdown`, `/btn-actions`, `/autocomplete` → 200 avec les notes de bascule ; CSS compilé :
`.q-btn-actions__panel{…overflow-y:auto;position:fixed…}` ; `/llms-full.txt` 404.

**Suite (revue externe sur `@dnax/ui@0.0.81`)** : la revue listait les manques du popup
(calcul unique à l'ouverture, pas de `innerHeight`, pas de bascule, pas de clamp, pas de
`max-height`, pas de `watch` sur `position`). Tout est couvert **dans le dépôt** — le paquet
publié 0.0.81 est simplement antérieur au correctif. Compléments ajoutés depuis :
- `watch([placement, offset, flip], placePanel)` → changer `position` **menu ouvert** replace
  immédiatement ;
- **`ResizeObserver`** sur le panneau pendant l'ouverture (contenu dont la hauteur change →
  re-mesure, comme `autoUpdate` de Floating UI) ; déconnecté à la fermeture/unmount ;
- **bascule latérale** `right ↔ left` (même règle : si ça ne tient pas du côté demandé et que
  l'autre a plus de place) + **bornage vertical** des panneaux latéraux (`clampEdge`) ;
- filet CSS `.q-btn-actions__panel { max-height: calc(100dvh - 16px); overflow-y: auto }`
  (le `max-height` inline, plus serré, reste prioritaire) ;
- `QBtnDropdown` expose **`flip`** et le transmet au moteur.

Vérif : 662 tests, build docs EXIT 0, CSS compilé
`.q-btn-actions__panel{…max-height:calc(100dvh - 16px);position:fixed;overflow-y:auto}`.

## « Retour » mobile (Android/Capacitor) — fermer le dernier overlay, pas l'app — 2026-11-10

`filename: packages/ui/lib/overlayBack.ts`, `lib/overlayStack.ts`, `module.ts`

**Besoin** (comportement Quasar) : sur mobile, le **bouton back matériel** doit fermer le
dernier overlay ouvert (dialog, sheet, select en panneau…) au lieu de quitter la page/l'app —
indispensable pour une app Capacitor.

**État avant** : la pile LIFO + `useOverlayBack` + `installOverlayBackHandler` existaient déjà
(11 composants les utilisent, le module Nuxt les installe), **mais aucun marqueur d'historique
n'était poussé** : sur la première page (aucun historique), le back Android n'émet aucun
`popstate` → Capacitor ferme l'app et le dialog reste affiché.

**Décision**

- `lib/overlayStack.ts` (pur, **7 tests**) : `createOverlayStack()` → `push` (désenregistreur
  idempotent), `remove`, `top`, `size`, `closeTop` (retire **avant** d'appeler `close` →
  ré-entrance sûre), `clear`, et un `onChange(size)`.
- `lib/overlayBack.ts` : la pile est créée avec `onChange → syncMarker()`. **Invariant : un
  marqueur `pushState` (même URL) tant qu'un overlay est ouvert** ; retiré par `history.back()`
  quand le dernier se ferme « par l'UI » (avec un flag `ignorePop` pour ne pas traiter ce
  popstate-là).
- `popstate` (capture, avant vue-router) : `markerPending = false` **avant** `closeTop()` (sinon
  le désenregistrement du composant retirerait un marqueur déjà consommé), puis on repose un
  marqueur s'il reste des overlays. `consumedPop` + garde `router.beforeEach → false` pour
  annuler la navigation.
- **Nouveaux exports** : `requestOverlayBack()` (helper Capacitor : ferme le dernier overlay,
  `false` sinon → l'app décide `App.exitApp()`), `overlayCount()`.
- Documentation : section « Back button (Android / iOS) » dans `4.components/dialog.md`
  (auto-install Nuxt `dnaxUi.overlayBack`, install manuelle, snippet Capacitor, tableau des
  helpers).

**Pièges**
- Sans marqueur, la 1re page ne produit **aucun** popstate : c'est la cause racine du « l'app se
  ferme au lieu de fermer le dialog ».
- `history.back()` sur une entrée de **même document** (URL identique) ne recharge rien ; il ne
  faut donc pas hésiter à nettoyer le marqueur à la fermeture.
- Toujours mettre le listener en **capture** : un `@pointerdown.stop`/listener bubble du router
  pourrait sinon consommer l'événement avant nous.

**Vérif** : `bun test lib` → **669 pass / 0 fail** ; build docs EXIT 0 ; `/docs/components/dialog`
→ 200 avec la section « Back button (Android / iOS) », `requestOverlayBack`, `overlayCount`,
`installOverlayBackHandler` ; `/llms-full.txt` 404.

**Suite — « back = fermer l'overlay, jamais un `router.back()` »** : le marqueur porte un **id**
(`state.__dnaxOverlay = n`) et `dropMarker()` ne fait `history.back()` **que si l'entrée courante
est bien la nôtre**. Si l'app a navigué entre-temps (le routeur a empilé une vraie entrée), on
laisse le marqueur en place : la fermeture par l'UI ne provoque alors **aucun** retour de page.
`requestOverlayBack()` / le désinstallateur appliquent la même vérification (`isCurrentMarker()`).

Cycle « pop par l'utilisateur » : `popstate` (capture) → `consumedPop = true` → `markerPending =
false` / `markerId = 0` → `closeTop()` → s'il reste des overlays, nouveau marqueur ; la garde
`router.beforeEach` renvoie `false` une fois (navigation annulée), puis laisse passer.

**Vérif dédiée** : `lib/overlayBack.test.ts` (**7 tests**) avec un **faux navigateur** (piles
`history` + `popstate` synchrones + fausse garde de router) : marqueur posé à l'ouverture, un
back = un overlay fermé (LIFO), URL inchangée, garde = `false` (pas de navigation), fermeture
UI qui retire l'entrée, fermeture après navigation **sans** `history.back()`,
`requestOverlayBack()`, et close() ré-entrant qui ne dépile pas deux fois. `afterAll` supprime
le `window` factice pour ne pas influencer les autres fichiers. Total : **676 pass / 0 fail**.

## QSpreadsheet — type `textarea` (notes multi-lignes + dialogue de lecture) — 2026-12-03

**Demande** : un champ multi-lignes (`Shift+Entrée`), replié sur **une** ligne avec « … » dès
qu'on quitte l'édition, et un dialogue de lecture du texte complet au clic en mode lecture.

**Implémentation**

- `packages/ui/lib/textareaField.ts` (pur, **13 tests**) : `textareaRows(configured, text)`
  (défaut 3, bornes 2–12, agrandi par le nombre de lignes) et `textareaStats(text)`
  (`{ lines, chars }` — CRLF normalisé, un emoji = 1 point de code).
- `QSpreadsheet.vue` : `"textarea"` dans `QSpreadsheetCellType`, config `column.textarea.rows`,
  `editingIsTextarea` / `editingIsArea` (formule **ou** textarea) → même `<textarea>` d'édition :
  `Shift+Entrée` = saut de ligne, `Entrée` = valider + descendre, `Échap` = annuler, `blur` = commit.
- **Aperçu replié garanti** : `cellTextWrapClass` renvoie toujours `undefined` pour un `textarea`
  (même si le format `wrap` est actif) et `rowContentHeight` l'ignore → une ligne + `…` (les `\n`
  sont rendus comme des espaces par `white-space: nowrap`). La **valeur** garde ses `\n`
  (`coerceValue` renvoie le texte brut non trimé).
- **Lecture** : `onCellClick` (remplace l'appel direct à `openError`) ouvre le dialogue quand la
  cellule est **verrouillée** (`readonly` / `disable` / `editable: false` / `cellReadonly` /
  `lockedRanges`). `e.detail > 1` est ignoré pour laisser le double-clic **éditer**. Menu
  contextuel → « Lire le texte complet » couvre le mode écriture.
- **Dialogue = `QDialog`** (pas un panneau maison) : focus, Échap, verrou de scroll **et fermeture
  par le bouton retour Android** (`useOverlayBack`). En-tête (libellé · réf. A1 · « n lignes ·
  n caractères »), corps `white-space: pre-wrap` scrollable, boutons Copier / Fermer. La
  visibilité (`previewVisible`) est **séparée** des données : le contenu reste pendant l'animation
  de sortie.
- i18n : `previewTitle`, `previewRead`, `previewStats`, `previewCopied` (en + fr).

**Pièges**

- Ne **jamais** ouvrir le dialogue au clic en mode écriture : la sélection (glisser, Delete,
  frappe directe) deviendrait inutilisable sur ces colonnes. Clic = lecture seule uniquement.
- `textareaStats` compte les points de code et normalise `\r\n` (sinon `chars` +1 par ligne).

**Bug pré-existant corrigé** : les libellés EN `noValues` / `noColsYet` valaient
`"{{ t('noValues') }}"` (auto-interpolation) → remplacés par `"No values"` /
`"Add a column with the toolbar (+) or right-click to start."`.

**Vérif** : `bun test lib` → **699 pass / 0 fail** (42 fichiers) ; `docui` build EXIT 0 ;
`/docs/components/spreadsheet` → **200** avec « Multi-line notes », `demo="textarea"` et les
classes `q-spreadsheet__cell--textarea` / `--textarea-preview` dans le HTML SSR ; la modale n'est
pas rendue à l'état fermé.

## QSpreadsheet — `random` : compteur incrémental (`increment`) — 2026-12-03

**Demande** : des références séquentielles (`REG-001`, `REG-002`…) en plus de la partie
aléatoire, avec préfixe **ou** suffixe et zéro-remplissage (`padStart`), numéro basé sur la
**position du document** dans le tableau.

**API** (`lib/randomValue.ts`, pur, **24 tests** au total) :

```ts
random: {
  length: 0,                                   // 0 = séquence pure (autorisé **avec** increment)
  prefix: "REG-",                              // texte fixe (existant)
  increment: { position: "prefix", from: 1, step: 1, pad: 3, separator: "-" },
}
```

- `position` : `"prefix"` (défaut, `REG-001-K4M9`) ou `"suffix"` (`K4M9-001`) ;
- `from`/`step` : numéro de la **première ligne** et pas ; `pad` : zéros à gauche
  (`padStart`, borné 0–20) ; `separator` : entre compteur et partie aléatoire (`""` = collé,
  jamais de séparateur orphelin quand une partie est vide) ;
- `randomLength({ length: 0 })` reste **1** (compat) ; `0` n'est accepté qu'avec `increment`.

**Fonctions pures** : `incrementValue(index, options, used)` (`from + index*step`, avancé par
`step` tant que le numéro est pris — insertion au milieu sans doublon), `formatIncrement`,
`randomValueFor` / `randomValueUniqueFor` (compteur + tirage), `usedIncrements(values, options)`
(relit les numéros existants : tête pour `prefix`/séquence pure, queue après le **séparateur**
pour `suffix` — une valeur étrangère n'alimente pas le compteur).

**SFC** : `randomForColumn(col, index, extra?, skipRows?)` reçoit la position **document**
(`rowOffset.value + rowIndex`, pagination comprise). `generateRandom()` exclut les lignes ciblées
du calcul des numéros pris (`skipRows`) pour ne pas décaler le compteur quand on regénère.

**Pièges**
- Ne pas laisser `length: 0` produire **zéro** caractère sans `increment` (régression : les
  colonnes `random` existantes deviendraient vides).
- Pour `position: "suffix"`, exiger le **séparateur** lors de la relecture des numéros : sinon
  n'importe quelle valeur numérique de la colonne (42) serait comptée comme compteur.

**Vérif** : `bun test lib` → **713 pass / 0 fail** (42 fichiers) ; docs build EXIT 0 ;
`/docs/components/spreadsheet` 200 avec « Sequential numbers (`increment`) » et la démo
`REG-001`/`REG-002` rendue en SSR.

## `radius` : QCheckbox et QRadio alignés sur `componentProps` — 2026-12-03

**Symptôme** : dans `QTable` (sélection multiple = checkboxes, sélection simple = radios), les
contrôles gardaient leur rayon **codé en dur** (3px carré / 50% rond) alors que `QConfigProvider`
appliquait `componentProps.default.radius` (ou `<Nom>.radius`) partout ailleurs (`--q-radius` pour
les champs/panneaux, `useRadius` pour QCard/QDialog/QBtn/QInput…).

**Correctif** : `QCheckbox` et `QRadio` exposent désormais la prop `radius?: RadiusProp`
(échelle `none|xs|sm|md|lg` ou `true` = forme native) et la résolvent avec
`useRadius("QCheckbox" | "QRadio", () => props.radius)` — même précédence que les autres
composants : prop → `componentProps.<Nom>.radius` → `componentProps.default.radius`.

- `QCheckbox` : `border-radius` inline sur `.q-checkbox__box` uniquement quand une **échelle**
  est configurée (`radiusValue` ≠ undefined) ; `true`/absent → 3px natif (aucun changement).
- `QRadio` : rayon inline sur `.q-radio__circle` **et** `.q-radio__dot` (un rond « carré » garde
  un point cohérent) ; `true`/absent → 50% natif. Un `default.radius` global rend donc les
  radios « squircle » — pour les garder rondes : `componentProps: { QRadio: { radius: true } }`.
- Aucune modification de `QTable` : les `q-checkbox` / `q-radio` de la colonne de sélection
  résolvent eux-mêmes la config (l'injection traverse le composant).

**Pièges**
- Ne **pas** remplacer les rayons natifs par `var(--q-radius, 3px)` : `--q-radius` vaut toujours
  `0px` à `:root` (donc le fallback ne joue jamais) → tous les contrôles deviendraient carrés par
  défaut. Le motif correct du projet = `useRadius` + style inline **seulement si configuré**.
- `radius: true` = **forme native**, jamais une échelle (cf. `radiusValue(true) === undefined`).

**Docs** : tableau `radius: true` de `2.layouts/1.config-provider.md` (familles QCheckbox/QRadio),
sections **Radius** dans `4.components/checkbox.md` et `radio.md`, démo « theme » enrichie d'une
checkbox.

**Vérif** : `bun test lib` → 713 pass / 0 fail ; diagnostics 0 ; build docs EXIT 0 ;
`/docs/layouts/config-provider`, `/docs/components/checkbox`, `/docs/components/radio` → 200 avec
les sections/tableaux attendus.

## Champs — placement du label (`label-placement`, placeholder flottant Material) — 2026-12-03

**Demande** : pouvoir afficher le label **dans** le contrôle (au lieu d'au-dessus) sur
`q-input`, `q-select`, `q-autocomplete` — label sur la bordure (`outlined`) ou en haut du fond
(`filled`), comme les champs Material des captures fournies.

**API** : `labelPlacement?: "outside" | "inside"` (kebab `label-placement`, défaut
`"outside"`) sur **les 10 champs à surface de contrôle** : `QInput`, `QSelect`, `QAutocomplete`,
`QInputTextarea`, `QDatePicker` (modes panneau), `QCountryPicker`, `QInputTag`,
`QInputCurrency`, `QInputChat` (+ `QInputPassword`, wrapper qui transmet `$props`).
**Exclus** : `QInputOtp` (rangée de cases, pas de surface de champ), `QFilePicker` /
`QImagePicker` (liste/grille + bouton, pas de surface) — un label « dedans » n'y a rien où
s'asseoir ; leur label au-dessus est le seul placement pertinent.
Le placement `inside` sert de placeholder tant que le label n'est pas remonté
(`placeholderText` → `undefined` si `!floatActive`) ; il remonte au focus, à l'**ouverture du
popup** (`QSelect`/`QAutocomplete`) ou dès qu'une valeur existe.
`stackLabel` (conservé) n'est **plus** déprécié : il ne pilote **que l'état** (label toujours
remonté, parité Quasar) et n'a d'effet qu'avec `label-placement="inside"`. Les deux axes sont
**orthogonaux** — `labelInside = computed(() => placement === "inside")` et `floatActive` ajoute
`|| stackLabel` — plus d'implication (`stack-label` seul ne change rien) ni de combinaison
contradictoire (`outside` + `stack-label` est simplement sans effet).

> Historique : l'implémentation initiale était un booléen `label-inside` ; renommée **avant
> publication** (0.0.82 non publié) en `label-placement`, plus extensible (`"left"`, `"right"`…).

**CSS** (`.q-field--label-inside`, `styles/main.css`) :
- le CSS `.q-field__label` (absolu dans `.q-field__control`) existait déjà mais était **mort** :
  aucun composant ne le rendait → réutilisé ;
- `outlined` / variante par défaut : label posé sur la bordure (`top: 0`,
  `translateY(-50%)`, `padding: 0 4px`, `margin-left: -4px`) avec une **encoche**
  `--q-field-notch-bg` ;
- `filled` : `padding-top: 16px` sur le contrôle (+ `min-height: 52px` ; dense 12/44) et label
  flottant à `top: 6px` — la valeur reste en bas ;
- `borderless` : label remonté au-dessus du texte, sans fond ;
- état : `--primary` au focus, `--negative` en erreur ; dark = blanc translucide.

**Alignement du label (icône / `#prepend`)** : le label absolu ne doit pas se poser sur une
icône de tête. `lib/fieldLabel.ts` (pur + testé : `labelInsetFromRects`, 4 tests) fournit
`useLabelInset(controlEl)` — mesure la position du **premier contenu** du contrôle
(`LABEL_CONTENT_SELECTOR` : `.q-field__native`, `.q-select__display`, `.q-select__chip`,
`.q-input-tag__chip`, `.q-country-picker__label`), bordure gauche exclue, ResizeObserver +
watch des props — et `labelStyle(inset)` donne le style du label (`left` + `maxWidth`).
Aucune mesure côté serveur (valeur par défaut 12px → SSR/hydratation stables).

⚠️ Le label **épouse son texte** (shrink-to-fit, **pas de `right`**) : c'est son `background`
qui crée l'encoche en masquant la bordure. Avec `right: 12px` (essayé), la boîte s'étirait sur
toute la largeur et le fond **effaçait la bordure supérieure du champ entier** (visible dès
qu'un `label-placement="inside"` passait au-dessus). `maxWidth` inline = `100% - (inset + 12px)`
borne la troncature sans déborder à droite.
**Transition** : `top` / `transform` / `font-size` sur `200ms cubic-bezier(0.4, 0, 0.2, 1)`
(remontée + rétrécissement simultanés, comme Material), `color` / `background-color` sur 160ms ;
`right: 12px` remplace `max-width` pour que la troncature suive le décalage gauche.

**Pièges**
- Ne mettre un `background` sur le label **que** dans l'état remonté : sinon il masque la
  bordure au centre du champ.
- Le label doit s'aligner sur le **contenu** (`LABEL_CONTENT_SELECTOR`), jamais sur le bord du
  contrôle : `QDatePicker` (icône calendrier) et `QCountryPicker` (drapeau) étaient les cas
  visibles, en plus de `icon-left` / `#prepend`.
- Ne **jamais** donner de `right` (ou une largeur pleine) au label flottant : le fond de l'encoche
  doit rester de la largeur du texte.
- `QInputChat` : son `.q-field__control.q-input-chat__control` est en `<style scoped>` (padding
  en shorthand, spécificité + attribut) → les règles globales `--label-inside` perdent ; ajouter
  localement `padding-top: 18px` (14 en dense) pour `filled`.
- `--q-field-notch-bg` dépend de la variante : le contrôle `outlined` est **transparent**
  (→ `--background`), la variante par défaut a un fond opaque (→ `--q-field-bg` / `#fff`,
  `--muted` en dark). Sur une carte en dark, surcharger `--q-field-notch-bg: var(--card)`.
- L'ancienne règle `.q-input.q-field--float .q-field__label { top: 6px }` ne s'appliquait à
  rien (label jamais rendu) ; remplacée par les règles scoped `--label-inside`.

**Docs** : sections « Label inside (floating) » sur 9 pages (`input`, `select`, `autocomplete`,
`input-textarea`, `date-picker`, `country-picker`, `input-tag`, `input-currency`, `input-chat`)
avec `label-placement="inside"` + `stack-label`, démos `demo="labelInside"` (ids inchangés).
Tests : `lib/styleTokens.test.ts` vérifie les 10 composants (`labelPlacement`), la classe
`q-field--label-inside`, l'**absence d'implication** `stack-label ⇒ inside` (axes séparés) et les
3 sélecteurs CSS.

**Vérif** : `bun test lib` → 726 pass / 0 fail ; diagnostics 0 ; build docs EXIT 0 ;
`/docs/components/{input,select,autocomplete,input-textarea,date-picker,country-picker,input-tag,input-currency,input-chat}`
→ 200, chaque page avec sa section et ses champs `q-field--label-inside` +
`<label class="q-field__label">` dans le HTML SSR.

## QTable — footer/pagination compact, sélecteur natif (`rows per page`) — 2026-12-03

**Symptôme** : footer trop haut et « rows per page » mal aligné — un `QSelect` dans le footer
rendait la structure de champ complète (`.q-field__control` + `.q-field__bottom` réservé),
d'où une rangée plus haute que la pagination.

**Correctif**
- Le `QSelect` est remplacé par un **`<select>` natif stylé** (`.q-table__rows-native`) :
  `appearance: none`, hauteur 30px, `border-radius: var(--q-radius)` (suit le thème),
  padding droit pour un chevron Iconify superposé (`.q-table__rows-chevron`), focus
  `--primary`, options colorées pour le dark. Wrappé dans `<label>` (+ texte) pour l'a11y.
- `QSelect` n'est plus importé par `QTable` ; `rowsPerPageOptionLabel(value: number)` simplifié
  (0 → « All »).
Footer : `min-height: 44px` (au lieu de 48), `padding: 6px 16px`, `gap: 6px 12px`,
  `flex-wrap` (mobile), pagination idem.
- Boutons de nav : **ghost** 30×30 (`border: 0`, hover `rgb(0 0 0 / .06)` / blanc 10 % en dark)
  et icônes `lucide:chevron-left/right` au lieu des glyphes `‹`/`›`.
- `rangeLabel` : tiret demi-cadratin (`1–20 of 1000`), `0 of 0` si vide, `first` borné (plus de
  plage inversée si la page dépasse le total).
- Nettoyage CSS : suppression de `.q-table__rows-field` (+ `.q-field__control`/`.q-field__bottom`
  associés), ajout des overrides `.dark` du sélecteur.

**Piège** : ne pas remettre un composant de champ (QSelect/QInput) dans le footer — ses rangées
(label au-dessus, hint en dessous, hauteur de contrôle) cassent l'alignement et la hauteur.

**Contrat de test renversé** : `lib/styleTokens.test.ts` verrouillait « le sélecteur lignes/page
est un QSelect, pas un `<select>` natif » (décision précédente). Sur demande explicite de
l'utilisateur, le test vérifie désormais un `<select>` natif, la classe `q-table__rows-native`
posée **et** stylée, et l'absence de `<q-select` dans `QTable`. Le contrat de classes pointe sur
`q-table__rows-native` (l'ancien `q-table__rows-field` est supprimé).

**Vérif** : `bun test lib` → 713 pass / 0 fail ; build docs EXIT 0 ; `/docs/components/table` → 200, 17 `q-table__rows-native`,
0 `q-table__rows-field`, chevrons SVG dans les boutons ; libellé `1–3 of 5`.

## QActionSheet — prop `swipeable` (swipe-to-dismiss) — 2026-12-18

`QActionSheet` (`packages/ui/components/QActionSheet.vue`) gagne deux props :
`swipeable` (boolean, défaut `false`) et `dragThreshold` (px, défaut `80`, nom aligné sur `QBottomSheet`).

- **Activation** : `swipeable` affiche une poignée en haut du panneau
  (`.q-action-sheet__handle` + `.q-action-sheet__handle-bar`, 36×4, même dessin que le
  bottom sheet) et active le drag par pointer events sur **tout le panneau** (pas
  seulement la poignée) — `setPointerCapture` sur le panneau.
- **Décision au relâchement** : `dy > dragThreshold` → `dismiss()` (émet `@cancel`, même
  chemin que backdrop / Échap / Annuler) ; sinon le panneau revient en place
  (`transition: transform .25s ease`, coupée pendant le drag par `--dragging`).
- **Désactivé si `persistent`** — comme le backdrop et Échap.
- **Anti-déclenchement d'option** : un déplacement > 4 px arme `suppressClick` ; le
  click qui suit le pointerup est avalé par `@click.capture` sur le panneau (reset au
  tour suivant par `setTimeout 0`). Sans ça, relâcher un swipe avorté sur une option
  la sélectionnait.
- **CSS** (`.q-action-sheet__panel--swipeable`) : `touch-action: none` + `user-select: none`
  (le panneau n'est pas défilable, le drag vertical n'est donc pas à arbitrer avec un scroll).
- **Docs** : démo `swipe` dans `docui/app/components/demos/DnaxDemoActionSheet.vue` +
  section « Swipe to dismiss » dans `docui/content/docs/4.components/action-sheet.md`.

**Vérif** : `bun test packages/ui/lib` → 731 pass ; `@vue/compiler-sfc` compile les 2 SFC sans erreur.

## QDialog — prop `swipeable` (swipe-to-dismiss par poignée) — 2026-12-18

`QDialog` (`packages/ui/components/QDialog.vue`) gagne `swipeable` (boolean, défaut `false`)
et `dragThreshold` (px, défaut `80`), comme `QActionSheet`.

- **Sens de fermeture = `position`** : `bottom`/`standard` → vers le bas, `top` → vers le
  haut, `left` → vers la gauche, `right` → vers la droite. Logique pure dans
  `packages/ui/lib/dialogSwipe.ts` (`dialogSwipeSpec`, `dialogSwipeOffset`,
  `dialogSwipeTransform`, `dialogSwipeCloses`) + `dialogSwipe.test.ts` (6 tests).
- **Poignée** `.q-dialog__handle` (barre 36×4, `touch-action: none`) rendue sur le bord
  intérieur : premier enfant du flex (haut) pour down/standard/bottom, `order: 1` pour
  `top` (en bas), `position: absolute` sur le bord intérieur (22 px) pour `left`/`right`.
  Classes modificateurs `q-dialog__content--swipeable` + `--swipe-{down|up|left|right}`,
  `--dragging` pendant le geste (coupe la transition).
- **Drag uniquement depuis la poignée** (pas tout le panneau, contrairement à
  QActionSheet) : `.q-dialog__content` a `overflow: auto` ; le handle seul a
  `touch-action: none` → le scroll du contenu reste intact (même convention que
  QBottomSheet).
- **Relâchement** : `offset > dragThreshold` → `open = false` sans effacer le
  `transform` inline — la keyframe implicite « from » de l'animation de sortie
  (`q-dialog-out-*`) reprend le transform inline (slide depuis la position atteinte) ;
  sinon on remet `transform: ""` et la transition CSS `transform .25s ease` ramène le
  panneau. Désactivé si `persistent` (comme backdrop / Échap).
- **Docs** : démo `swipe` dans `docui/app/components/demos/DnaxDemoDialog.vue` +
  section « Swipe to dismiss » dans `docui/content/docs/4.components/dialog.md`.

**Vérif** : `bun test packages/ui/lib` → 737 pass ; `@vue/compiler-sfc` compile les 2 SFC sans erreur.

## Docs QIcon — jeux d'icônes & préfixes Iconify — 2026-12-18

`docui/content/docs/4.components/icon.md` gagne une section « Icon sets & prefixes »
(en tête, avant « Sizes ») + une démo live `sets` dans `DnaxDemoIcon.vue`.

- **Format du nom** : `prefix:icon-name` (préfixe = jeu d'icônes Iconify). Sources :
  catalogue https://icon-sets.iconify.design/ (une page par jeu, `/?search=…` pour
  chercher), règles de nommage https://iconify.design/docs/icons/icon-basics.html.
- **Table des préfixes courants** (noms vérifiés via `api.iconify.design/<prefix>.json`)
  : `lucide`, `mdi`, `mdi-light`, `ph` (suffixes thin/light/''/bold/fill/duotone),
  `tabler`, `heroicons` (`heart` / `heart-solid` / `-16-solid` / `-20-solid`), `bi`,
  `solar` (bold/linear/outline/broken/bold-duotone/line-duotone), `ri` (`-fill`/`-line`),
  `fluent` (`heart-24-filled`/`-24-regular`), `material-symbols` (`favorite`, `-outline`,
  `-rounded`, `-sharp`), `carbon` (`favorite`), `ic` (`round-favorite`).
- **Piège documenté** : le nom est propre au jeu (`mdi:heart` ≠ `ph:heart-fill` ≠
  `material-symbols:favorite`) — copier le `prefix:name` complet du catalogue.
- **Couleur** : seule une icône monochrome se teinte via `color` ; les jeux à palette
  fixe (twemoji, noto, flat-color-icons) gardent leurs couleurs.
- **Bundling** *(mis à jour le 2026-12-18 — voir l'entrée « multi-préfixes » plus bas)* :
  tout préfixe dont le paquet `@iconify-json/<prefix>` est installé est embarqué
  (seuls les noms cités dans les sources) ; sinon API runtime `api.iconify.design`.
- **Vérif** : `bun test packages/ui/lib` → 737 pass ; SFC de démo compile (0 erreur).


## Icônes embarquées multi-préfixes (`mdi:`, `ph:`…) + QIcon SSR — 2026-12-18

Demande : « tout se charge en ligne et non offline ? on peut embarquer ? ».
Avant : seul `lucide` était embarqué (scan regex `lucide:` en dur) ; tout autre préfixe
partait sur `api.iconify.design` au runtime, et QIcon ne rendait **jamais** de `<path>`
en SSR (`@iconify/vue` ne rend que si `ssr` est passé — `rendering = ref(!!props.ssr)`).

- **`lib/iconSetScrape.ts`** : `iconSpecsIn(text, prefixes)` + `scrapeIconSpecs(dirs,
  prefixes)` (toute icône `prefix:nom` restreinte aux préfixes autorisés — évite
  `https:`, `key:value`, `.demo-x:last-child`). `scrapeIconNames` (lucide) conservé pour
  `scripts/gen-icon-set.ts`. Tests : `lib/iconSetScrape.test.ts` (6).
- **`module.ts`** : `discoverIconPrefixes(rootDir)` lit les `node_modules/@iconify-json`
  (rootDir + parents + celui de `@dnax/ui`) ; `loadCollection(prefix)` résout
  `@iconify-json/<prefix>/icons.json` (cache par chemin — ne re-parse pas ~50 Mo à chaque
  rebuild du watch). Pour chaque préfixe installé, `buildIconSet` ne garde que les noms
  cités dans les sources (jamais la collection entière). Option `icons.prefixes` pour
  forcer la liste ; `icons.scan: false` → design system seul. Template généré : tableau
  `ICON_SETS` + boucle `registerIconSet(set)`. Préfixe sans paquet → ignoré (API).
- **`QIcon.vue`** : `<Icon … ssr />` — sinon aucun `<path>` au SSR même avec la
  collection enregistrée (la doc disait l'inverse). Vérifié par curl SSR :
  `class="iconify iconify--mdi q-icon"` avec `<path …>` pour les 12 préfixes.
- **`docui`** : 11 devDeps `@iconify-json/{mdi,ph,tabler,heroicons,bi,solar,ri,fluent,
  material-symbols,carbon,ic}` (~55 Mo) pour que la démo `icon → sets` soit offline.
  ⚠ `@nuxt/icon` (layer Docd) auto-détecte ces paquets → `docui/nuxt.config.ts` :
  `icon: { serverBundle: { collections: ["lucide"] } }` (sinon ~55 Mo dans le bundle
  Nitro ; il ne reste que `require('@iconify-json/lucide/icons.json')`).
- **Doc** `icon.md` : section « Bundling » réécrite (embarque tout préfixe dont le paquet
  est installé ; `prefixes` ; note @nuxt/icon).
  Vérif : `bun test packages/ui/lib` → 743 pass ; `nuxt prepare` OK ; curl SSR
  `/docs/components/icon` → 200, 27 SVG `q-icon` avec `<path>`, les 12 préfixes présents.

## Jeux d'icônes embarqués restreints à lucide + mdi + ph + solar + bi + gcp — 2026-12-18

Sur demande : « je veux seulement lucide mdi ph solar bi gcp ».

- **`docui/package.json`** : devDeps `@iconify-json/{mdi,ph,solar,bi,gcp}` (+ `lucide` via
  `@dnax/ui`). Les 7 autres (`tabler`, `heroicons`, `ri`, `fluent`, `material-symbols`,
  `carbon`, `ic`) désinstallés.
- **`gcp`** = Google Cloud Icons : 221 icônes **à palette fixe** (couleurs Google) —
  donc non teintables par `color`. Doc : `gcp:cloud-generic` (démo), exemples
  `bigquery`, `cloud-functions`.
- **`docui/content/docs/4.components/icon.md`** : tableau des préfixes réduit aux 6,
  démo `sets` (6 items), front-matter et exemples de bundling alignés.
- **Bug corrigé au passage** : `discoverIconPrefixes` (module.ts) filtrait
  `entry.isDirectory()` → sous bun/pnpm un paquet de `node_modules` est un **symlink**
  (isDirectory() = false) → découverte vide. Remplacé par
  `listIconCollectionPrefixes(dir)` (iconSetScrape.ts) qui teste l'existence de
  `icons.json` (suit le lien). Test ajouté (cas symlink) → 744 pass.
- **Vérif** : `bun test packages/ui/lib` → 744 pass ; curl SSR dev temporaire :
  `/docs/components/icon` → 200, démo `sets` = 6 SVG avec `<path>` et classes
  `iconify--{lucide,mdi,ph,solar,bi,gcp}`. Compte : lucide 193 scannés (docui) + 68 ds,
  mdi 2, ph 2, solar 1, bi 1, gcp 3.

## QCamera + plugin `$q.camera.open` — 2026-12-18

Demande : « un design q-camera avec son plugin $q.camera.open tout ce qui est bon » (maquette
fournie : overlay plein écran noir, titre « PICTURE » centré, × à gauche, engrenage à droite,
colonne de droite flash / bascule / zoom « 1× » / mode vidéo, obturateur blanc + disque gris ;
écran résultat avec × à gauche et actions à droite).

- **`packages/ui/lib/camera.ts`** (pur, testé — `lib/camera.test.ts`, 15 tests) :
  `cameraConstraints` (facingMode/dimensions/frameRate en `ideal`, `audio:false`),
  `zoomCrop` (recadrage centré du zoom numérique), `normalizeZoomLevels` / `nextZoom`
  (cycle 1→2→1), `formatDuration` (`m:ss`), `cameraFileName` (`photo-20261218-081504.jpg`),
  `pickVideoMimeType` (vp9→vp8→webm→mp4) / `videoExtension`, `cameraErrorInfo`
  (NotAllowedError→denied, NotFound→not-found, NotReadable→busy, …). Types `CameraResult`,
  `CameraErrorInfo`.
- **`components/QCamera.vue`** : `<q-camera v-model="open" @capture @cancel @error>`.
  Props : `mode` (v-model:mode), `facingMode` (v-model:facing-mode), `flash`
  (v-model:flash), `audio` (défaut true, piste micro demandée seulement en vidéo → le flux
  est rouvert au passage en mode vidéo), `mirror` (`"auto"` = miroir si frontale),
  `grid`, `timer` (0|3|10), `quality` (0.92), `maxDuration`, `zoomLevels` ([1,2]),
  `title` (défaut PICTURE / VIDEO), `settings` (engrenage).
  Photo : canvas → `toBlob('image/jpeg', quality)` + miroir via `ctx.scale(-1,1)` + crop
  zoom ; vidéo : `MediaRecorder` (chunks → Blob → File), titre = chrono pendant l'enregistrement.
  Zoom : matériel si `track.getCapabilities().zoom` (applyConstraints `advanced: [{zoom}]`),
  sinon numérique (CSS `scale()` sur la vidéo + `zoomCrop` à la capture). Torche :
  `advanced: [{torch}]` seulement si `capabilities.torch`. Flux : `streamToken` pour
  ignorer un getUserMedia périmé (bascule/fermeture rapide).
  Écran résultat : × (reprendre), télécharger (a[download]), partager (Web Share avec
  fichiers, repli téléchargement), ✓ (confirme → `capture` puis ferme). `capture` n'est
  émis qu'à la validation ; `cancel` si fermé sans valider (×, Échap, retour).
  Clavier : Échap ferme, Espace/Entrée = obturateur (ignoré si focus sur un bouton).
  `useOverlayBack`, verrou du scroll body, safe-area (top/bottom).
- **`components/QCameraProvider.vue`** + pile dans `lib/q.ts` (`cameraStack`, `closeCamera`)
  + `$q.camera.open(opts)` où `opts = { mode, facingMode, flash, audio, mirror, grid,
  timer, quality, maxDuration, zoomLevels, title, settings, onCapture, onDismiss,
  onError }` et le controller expose `close()`. `_captured` : `onDismiss` n'est PAS
  appelé après une capture validée. Provider enregistré dans `QConfigProvider`,
  `runtime.ts`, `docui/app/plugins/dnax-providers.client.ts`, `index.ts`
  (`cameraStack, closeCamera` + types `CameraOptions, CameraController` + helpers lib).
- **Icônes** : `lib/icons.ts` += camera, cameraOff, video, videoOff, zap, zapOff,
  switchCamera, settings, download, share, check, timer, rotateCcw, grid3x3 →
  **régénérer `lib/iconSet.ts`** (sinon `iconSet.test.ts` échoue) : 68 → 78 icônes.
- **CSS** : bloc `/* ===== QCamera ===== */` en fin de `styles/main.css` (z-index 10000,
  overlay noir, `.q-camera__round` 46px, colonne `.q-camera__side`, panneau
  `.q-camera__settings` + switch/chips, `.q-camera__shutter` 78px, grille, countdown,
  états, `.q-camera__result*`, transition `q-camera-fade`).
- **Docs** : `4.components/camera.md`, `4.components/camera-provider.md`,
  `7.plugins/camera.md` + démo `DnaxDemoCamera.vue` (demos `basic`, `plugin`, `video`).

**Vérif** : `bun test packages/ui/lib` → 760 pass / 0 fail ; SSR dev (curl, arrêté) :
`/docs/components/camera`, `/docs/components/camera-provider`, `/docs/plugins/camera`
→ 200, table API QCamera rendue (facingMode, zoomLevels…), pages présentes dans les menus.

## QSectionRail — rail de sections (barres → liste) pour window / div / QScrollArea — 2026-12-18

Demande : « comme panelui.dev/docs/components/section-rail — des section rail dans les
q-scroll ou div etc, ce que tu trouves bon à faire ».

- **`lib/sectionRail.ts`** (pur, testé — `lib/sectionRail.test.ts`, 23 tests) :
  `normalizeSectionRailItems` (chaîne = id, dédoublonne, level entier ≥ 0, libellé = id
  par défaut), `sectionRailBarState` (active / near ±1 / rest), `sectionRailBarWidth`
  (rest 10, near 16, active 24, −4 px par niveau, min 6), `pickActiveSectionIndex`
  (dernière section au-dessus de la ligne de lecture ; `atEnd` → dernière ; Infinity
  ignorée), `isScrolledToBottom` (false si pas de débordement), `sectionRailScrollTop`
  (même formule fenêtre/conteneur, bornée [0, maxScroll]), `sectionRailBox` (partie
  visible du conteneur ∩ viewport, moins `edges` ; null si < 88px).
- **`components/QSectionRail.vue`** : `<q-section-rail v-model="active"
  :sections="[{ id, label?, level? }]" />`.
  - **Position** : Teleport dans `<body>` + `position: fixed`; la boîte est calée sur la
    partie visible de `target` (rect du conteneur ∩ viewport, moins `edges`) →
    fonctionne pour la fenêtre comme pour un div/QScrollArea. Sous ce cadre, la barre
    est ancrée par `placement` (right|left) + `align` (center|bottom|top) via
    justify-content. Une ancre `<span class="q-section-rail__anchor">` (display:none)
    reste dans le flux pour que `target="auto"` trouve l'ancêtre scrollable
    (`overflow-y` auto|scroll|overlay) ou retombe sur window.
  - **Scroll spy** : rAF-throttlé, écoute scroll (cible) + resize + ResizeObserver
    (documentElement ou la cible). Ligne de lecture = 0.33 × hauteur visible. Muet
    pendant 700 ms après un clic (sinon l'actif traverse les sections en défilant).
  - **Options** : `target` ("auto" | "window" | sélecteur | HTMLElement), `placement`,
    `align`, `offset` (12), `edges` {top,bottom}, `readingLine` (0.33), `scrollOffset`
    (12), `behavior` (smooth), `hover` (true — survol souris seulement), `manual`
    (true → ne pas défiler, le parent gère @navigate), `ariaLabel`.
  - **Liste** : ouverte au clic (toggle) ou au survol (`pointerover`/`pointerout` +
    relatedTarget — la racine a pointer-events:none) ; fermée au clic extérieur
    (pointerdown capture), Échap (focus rendu au déclencheur), après sélection.
    `panelId` = useId() pour aria-controls.
  - **A11y** : `<nav aria-label>`, trigger `<button aria-expanded aria-controls>`,
    items `<button aria-current="true">`, slot `#item="{ item, index, active }"`.
  - **CSS** : bloc au début du fichier `/* ===== QSectionRail ===== */` — z-index
    `var(--q-section-rail-z, 900)` (sous popups/overlays), trigger pilule
    `color-mix(card 82%)` + blur, barres `currentColor` (opacité .28/.52/1),
    panneau max 320px / 70vh avec `translate: 0 -50%` pour centrer (le `transform` reste
    libre pour la transition translateX ±10px), `prefers-reduced-motion`.
- **Exports** : `index.ts` (générateur) + bloc manuel sectionRail. `runtime.ts` : pas
  besoin (pas un provider/overlay).
- **Docs** : `4.components/section-rail.md` + démo `DnaxDemoSectionRail.vue`
  (`scroller` = div overflow auto, `levels` = `<q-scroll-area>` + placement left /
  align bottom + niveaux imbriqués).

**Vérif** : `bun test packages/ui/lib` → 783 pass ; SFC compile ; SSR curl
`/docs/components/section-rail` → 200, table API rendue (readingLine, scrollOffset…),
lien présent dans le menu composants. Pas de navigateur (règle projet).

## QIndexBar + QIndexAnchor — barre d'index type Vant (liste A–Z + barre latérale) — 2026-12-18

Demande : « je veux avoir ça aussi https://vant-ui.github.io/vant/#/en-US/index-bar ».
Référence lue : source Vant `IndexBar.tsx` / `IndexAnchor.tsx` + `index.less` + README.

- **`lib/indexBar.ts`** (pur, 23 tests — `lib/indexBar.test.ts`) :
  `defaultIndexList` (A–Z), `indexKey` (String().trim()), `normalizeIndexList`
  (undefined/null → A–Z, [] → [], dédoublonne, trims, nombres acceptés),
  `pickIndexAnchor(tops, reachTop, atEnd)` (dernière ancre au-dessus de la ligne
  d'accroche ; atEnd → dernière ; Infinity ignorée ; aucune → -1),
  `indexBarIndexAtY(rects, y)` (entrée sous le doigt, clamp première/dernière, interstice
  → suivante), `indexBarScrollTop` (même formule fenêtre/conteneur, bornée),
  `indexBarSidebarPosition(rect, viewport, placement, offset)` → `{ top (centre), height,
  right|left }` (intersection rect ∩ viewport ; null si < 72px).
- **`QIndexBar.vue`** (contexte `qIndexBarKey` exporté dans `<script lang="ts">` comme
  QAccordion : `sticky()`, `stickyOffsetTop()`, `activeKey()`, `highlightColor()`,
  `register`, `unregister`).
  - Props : `indexList` (défaut A–Z), `sticky` true, `stickyOffsetTop` 0,
    `highlightColor` "", `teleport` (string | HTMLElement → `<Teleport :to="teleport ||
    'body'" :disabled="!teleport">`), `zIndex`, `target` ("auto" | "window" | sélecteur |
    élément), `placement` right|left, `behavior` smooth, `sidebarLabel` "Index".
  - Emits `select` (index choisi) / `change` (index actif changé) ; expose `scrollTo`
    en **paires `nom: valeur`** (le parseur docui de l'API ne lit pas les raccourcis —
    `defineExpose({ scrollTo: scrollTo })` pour que l'onglet Methods existe).
  - Sidebar : `position: fixed` recalée sur la **partie visible du conteneur**
    (rect ∩ viewport) et centrée dessus, `maxHeight` = hauteur visible (le sidebar
    défile si trop de lettres) ; `pointerdown/move/up` + capture pour l'appui-glissé
    (rects des items, pas elementFromPoint → clamp si le doigt sort) ; boutons clavier
    (click detail 0 → scrollTo). `touch-action: none`.
  - Ancres : enregistrées par QIndexAnchor, triées par `compareDocumentPosition`
    (constante 4 en dur — pas de `Node` au SSR), `shallowRef`.
  - Sticky **en CSS pur** (pas le transform JS de Vant) : `.q-index-anchor--sticky {
    position: sticky; top: var(--q-index-anchor-offset) }` — les ancres sont des enfants
    directs de `.q-index-bar` (containing block = la barre) → la suivante recouvre la
    précédente (fond opaque) ; l'actif prend la couleur de highlight.
  - `suppressUntil` 700 ms après un scrollTo (l'actif ne traverse pas les sections).
  - **window scroll écouté en plus du scroller** (conteneur div/QScrollArea dans une page
    qui défile) — même correctif appliqué à **QSectionRail** (le rail est `fixed`).
- **`QIndexAnchor.vue`** : `index` requis, s'enregistre onMounted / se ré-enregistre si
  l'index change / se retire onBeforeUnmount ; slot par défaut = l'index ; classes
  `--sticky` / `--active`.
- **CSS** : bloc en fin de `styles/main.css` (`.q-index-bar`, `__sidebar`,
  `__index[--active]`, `.q-index-anchor[--sticky|--active]`, vars
  `--q-index-bar-highlight`, `--q-index-anchor-offset`, `--q-index-anchor-sticky-bg`,
  `--q-index-anchor-z`).
- **Exports** : générateur (`QIndexAnchor`, `QIndexBar`) + bloc manuel (helpers +
  types `IndexValue`, `IndexBarScrollArgs`, `IndexBarSidebarPosition`,
  `IndexBarContext`, `IndexAnchorEntry`).
- **Docs** : `4.components/index-bar.md` (icône `lucide:a-large-small`) + démo
  `DnaxDemoIndexBar.vue` (`contacts` : A–Z, `custom` : index numériques + sticky-offset
  ­44 + header collant + highlight + boutons scrollTo).

**Vérif** : `bun test packages/ui/lib` → 806 pass ; SFC compilent ; SSR curl
`/docs/components/index-bar` → 200, 2 démos rendues, onglets Props/Slots/Events/Methods
(jusqu'à l'ajout de `scrollTo: scrollTo`), lien dans le menu composants.

## QHeatmap — calendrier de contribution type Naive UI — 2026-12-18

Demande : « une autre heatmap comme ça https://www.naiveui.com/en-US/components/heatmap »
(screenshot : thèmes intégrés green/blue/orange/purple/red, mois en haut, jours à gauche
Tue/Thu/Sat, indicateur « less → more »). Distinct de `QChart` (marque `heatmap` = matrice
2 axes catégories, ECharts) — QHeatmap = calendrier jour par jour, 0 dépendance.
Référence lue : source Naive UI `src/heatmap/*` (Heatmap.tsx, theme.ts, utils/index.ts,
styles/light.ts : rectSize 10/11/12, gaps 2/3/3, rayon 2).

- **`lib/heatmap.ts`** (pur, 37 tests — `lib/heatmap.test.ts`) :
  - `HEATMAP_COLOR_THEMES` (green `#c6e48b…#196127`, blue, orange, purple, red — les
    mêmes que Naive), `heatmapPalette({colorTheme, activeColors, minimumColor})` →
    `{empty?, active[]}` (`activeColors` prime ; pas de `empty` si pas de minimumColor
    → le CSS décide).
  - dates locales : `heatmapDayStart`, `heatmapDayDiff` (UTC normalisé → DST-safe),
    `heatmapAddDays`, `heatmapStartOfWeek/EndOfWeek` (firstDayOfWeek, défaut 1 = lundi
    comme QDatePicker).
  - `completeHeatmapData` (port de Naive) : jours manquants dans [premier, dernier] → 0 ;
    jours hors plage de la 1re/dernière semaine → `null` (cases vides) ;
    `fillCalendarLeading` → 0 aussi avant ; dédoublonne par jour (dernier gagnant), tri.
  - `heatmapColorFor` : `ceil(valeur/max × 4)` borné, ≤0/null → empty ;
    `heatmapMaxValue`, `buildHeatmap` → `{cells[{timestamp,value,color?,rowIndex,colIndex}],
    columns, maxValue, palette}` ; `createLoadingHeatmap(cols=53)` (7×53).
  - `heatmapMonthLabels(cells, cols, locale, minWeeks=3)` : colonne → mois de sa première
    case non vide ; mois < 3 colonnes non étiquetés ; `{label, start, span}`.
    `heatmapLoadingMonthLabels(locale)` (12 mois, spans 5,4,5… = 53).
    `heatmapWeekdayLabels(locale, firstDayOfWeek)` : lignes 1/3/5 seulement
    (Mar/Jeu/Sam en lundi-premier — comme la capture).
  - `heatmapLabels(lang)` (less/more/total/empty en/fr), `heatmapDateText`,
    `heatmapTooltipText` ("18 déc. 2026 — 12"), `heatmapTotal`, `heatmapRange`.
- **`components/QHeatmap.vue`** : props `data` (`{timestamp, value?}[]`), `colorTheme`
  (green défaut), `activeColors`, `minimumColor`, `firstDayOfWeek` (1), `fillCalendarLeading`,
  `size` small|medium|large, `xGap`/`yGap` (px|CSS → vars CSS), `showMonthLabels`,
  `showWeekLabels`, `showColorIndicator`, `loading`, `tooltip` (true), `ariaLabel`.
  Emits `select({timestamp,value})` au clic ; slots `tooltip` (`{cell,text}`), `footer`,
  `indicator`, `indicator-leading-text`, `indicator-trailing-text`.
  - **Grille CSS** (pas de <table>) : `grid-template-columns: [max-content] repeat(cols,
    var(--q-heatmap-cell))` ; `grid-template-rows: auto repeat(7, var(--q-heatmap-cell))` ;
    chaque case en inline `grid-row: rowBase + rowIndex`, `grid-column: colBase + colIndex`
    avec `rowBase = 1 + (showMonthLabels ? 1 : 0)`, `colBase = 1 + (showWeekLabels ? 1 : 0)`
    (⚠️ base 1 du CSS grid — c'était le bug : sans le +1, la 1re ligne de cases écrasait
    la ligne des mois).
  - largeur : `.q-heatmap__content { overflow-x: auto }` (53 semaines défilent sur mobile).
  - **Infobulle** maison (pas de QTooltip par case) : état `tip {left, top, cell}`,
    Teleport body, `position: fixed`, `translate(-50%, calc(-100% - 6px))`, z-index 9999,
    même look que `.q-tooltip` ; masquée au scroll/resize (listeners window capture).
    Ignorée sur pointeur tactile ; pas d'infobulle si `loading` ou case `null`.
  - Résumé `aria-label` par défaut : `Total: 1 234 · 18 déc. 2025 → 18 déc. 2026`
    (role="img" sur la racine, cases non focalisables).
  - `loading` → grille 53×7 animée (`q-heatmap-loading` pulse) + labels de mois fixes.
  - `useConfigLang()` + `dateLocale()` : mois/jours suivent `lang` du QConfigProvider.
- **CSS** : bloc en fin de `main.css` (`.q-heatmap` vars `--q-heatmap-cell/gap-x/gap-y/
  radius/font/empty` ; `--q-heatmap-empty` = rgb(0 0 0 / 0.07) clair, 0.08 blanc en `.dark` ;
  hover `scale(1.25)` + outline ; `prefers-reduced-motion`).
- **Exports** : générateur (QHeatmap) + bloc manuel (helpers + types).
- **Docs** : `4.components/heatmap.md` (icône `lucide:grid-3x3`) + `DnaxDemoHeatmap.vue`
  (demos `themes` = 5 thèmes, `basic` = tooltip/select, `loading`, `custom` =
  activeColors + firstDayOfWeek 0 + size large + fillCalendarLeading).
  Données de démo **déterministes** (LCG à graine) → SSR == client.

**Vérif** : `bun test packages/ui/lib` → 843 pass ; SSR dev curl (arrêté) :
`/docs/components/heatmap` → 200 (8 heatmaps, 2968 cases, mois « Dec…Nov », jours
Tue/Thu/Sat) ; build `bun run generate` → exit 0, page + llms.txt présents.

## QPki + QPkiGroup — carte de métrique (type PanelUI Kpi) — 2026-12-18

Demande : « Je veux un QPki comme ça https://panelui.dev/docs/components/kpi ».
Référence lue : docs panelui `/docs/components/kpi` + `/docs/web/components/kpi`, sources
`packages/web/src/components/kpi/index.tsx` (605 l.) et `packages/panelui/src/components/kpi/index.tsx`,
aperçus `apps/docs/public/previews/kpi*.jpg`.

- **Décision d'API** : pas de famille de 13 sous-composants (le compound React ne se transpose
  pas) → **un composant piloté par props** `QPki` (le cas courant tient en 5 props) + slots
  par partie (`icon`, `title`, `value`, `trend`, `actions`, `chart`, `footer`) + `QPkiGroup`
  (filets entre enfants, orientation horizontal|vertical, surface). Noms kebab : `<q-pki>`,
  `<q-pki-group>`.
- **`lib/kpi.ts`** (pur, 21 tests — `lib/kpi.test.ts`) : `kpiTrendState(value, goodDirection,
  threshold)` → `{flat, rising, tone: good|bad|flat|neutral}` (goodDirection up par défaut,
  `down` pour churn/latence/coût, `none` → neutral, |v|≤threshold → flat) ;
  `kpiTrendText` (signe `+`/`−` U+2212, 1 décimale, `%` ; fr : virgule + espace insécable) ;
  `kpiTrendSpoken` (phrase lecteur d'écran « Up 7.8 percent, last 30d » / « En hausse de
  7,8 %, … ») ; `kpiLabels`, `kpiDecimal` ; `kpiProgress(value, max)` → `{share, percent}` ;
  `kpiSparkline(values, {width:100,height:40,padding:3})` → `{path, areaPath, points, min,
  max}` (courbe cubique lissée, points de contrôle au tiers, ligne plate si valeurs égales,
  1 point centré) ; `kpiLastValue`.
- **`components/QPki.vue`** : props title, icon, iconTone (neutral|good|bad|flat),
  value (string | number → Intl.NumberFormat selon la langue de l'app), trend (nombre signé),
  trendVariant (text|badge), trendCaption, trendFormat(v), goodDirection, threshold,
  color (primary|info|positive|warning|negative|hex → var CSS `--q-pki-color` via
  colorValue), data, filled, chartHeight (56), layout (below|inline), progress,
  progressMax, progressLabel, showProgressLabel, surface (true défaut), footer, ariaLabel.
  - **Structure** : si `icon` ou slot `actions` → en-tête (tuile icône teintée 32px radius
    10 + titre + actions) ; sinon le titre est empilé dans le bloc stat au-dessus de la
    valeur (forme des aperçus). `layout="inline"` : svg 128px fixe à droite du stat
    (alignement des tracés en colonne) ; `below` : svg pleine largeur sous tout.
  - **Icônes via `QIcon`** (et PAS `<Icon>` de @iconify/vue directement) : QIcon passe
    `ssr` → le `<path>` sort au SSR (sans ça, coquille vide `viewBox 0 0 16 16`).
  - SVG sparkline : `viewBox="0 0 100 40" preserveAspectRatio="none"`,
    `vector-effect: non-scaling-stroke`, aire `opacity .12`, `role="img" aria-label="Trend"`.
  - Tendance : `role="img" :aria-label="spoken"` sur l'élément ; badge = flèche 12px
    (icons.arrowUp/arrowDown/minus) + pastille `color-mix(... 14%, transparent)`.
  - Progression : `role="progressbar"` aria-valuemin/max/now, piste 8px arrondie teintée 16 %.
- **`components/QPkiGroup.vue`** : props orientation (horizontal défaut | vertical),
  surface (false). CSS : `> * + *` porte le filet + padding, `> *:not(:last-child)` l'autre
  padding → jamais de trait après le dernier ; horizontal : `> * { flex: 1 1 0; min-width: 0 }`.
  Dans un groupe → `:surface="false"` sur les cartes (comme la réf).
- **CSS** : bloc en fin de main.css (`.q-pki`, `--surface` (padding 20, border, radius
  `--q-radius-lg`), `__header`, `__icon[--tone]`, `__title`, `__actions`, `__content[--inline]`,
  `__stat`, `__value` (24px/700/tabular-nums), `__trend[--tone][--badge]`, `__caption`
  (margin-left 4px — ⚠️ l'espace en tête du `<span>` est supprimé par le compilateur Vue),
  `__chart[--inline]`, `__chart-line`, `__chart-area`, `__progress*`, `__footer`,
  `.q-pki-group*`).
- **Icônes** : `lib/iconSet.ts` régénéré (le JSDoc de QPki cite `lucide:dollar-sign`, scanné
  par `iconSet.test.ts`) → 78 → 79 icônes + 4 alias.
- **Exports** : générateur (QPki, QPkiGroup) + bloc manuel lib/kpi (8 fns + 7 types).
- **Docs** : `4.components/pki.md` (titre « PKI », icône `lucide:chart-line`) + démo
  `DnaxDemoPki.vue` (demos `overview` (panneau + groupe vertical), `inline`, `trends`
  (badge, down, none, threshold/flat, nombre 12480), `progress`, `group` (horizontal)).

**Vérif** : `bun test packages/ui/lib` → 864 pass / 0 fail ; SSR dev curl (arrêté) :
`/docs/components/pki` → 200 (q-pki×250, tons good/bad/neutral/flat, badge + flèche,
chemins d'icône rendus, `12480 → 12,480`) ; build `bun run generate` exit 0 (page + llms.txt).

## Dialog — démo `swipe` étoffée : un exemple par position — 2026-12-18

La section « Swipe to dismiss » existait déjà dans `4.components/dialog.md` (démo
`demo="swipe"` de `DnaxDemoDialog.vue`) mais ne montrait qu'un seul cas (position
bottom). Elle est passée à **5 boutons** — Bottom (drag down), Top (drag up), Left (drag
left), Right (drag right), Standard (drag down) — qui ouvrent tous le même `<q-dialog>`
avec `position` dynamique (`swipePos`), `swipeable`, titre/description par position et
un log `hide (bottom|…)`. Le snippet de la doc montre le `:position` dynamique.
Vérifié en dev (SSR : demo-swipe__buttons + 5 libellés) et dans le build.

## Camera — pages docs fusionnées (camera-provider supprimé) — 2026-12-18

Demande : « camera-provider doit être dans camera, pas besoin de deux pages ».
`4.components/camera-provider.md` supprimé ; son contenu (rôle du provider, montage
autonome, exemple `<q-camera-provider>`) vit en section **« $q.camera — programmatic
camera »** de `4.components/camera.md`, avec son bloc d'API `<dnax-api
name="QCameraProvider">` à la suite (`API — QCameraProvider`, puis `API — QCamera`).
Le lien vers `/docs/plugins/camera` reste. Vérifié en dev + build : plus de route
`/docs/components/camera-provider` (404), plus de ligne dans llms.txt, la page camera
rend les 2 tables API.

## Doc — thème par défaut : sombre + palette zinc (comme ui-thing) — 2026-12-18

Demande : « le thème par défaut doit être dark avec la color zinc de uithing par défaut ».

- **`docui/app/app.config.ts`** : `docd.ui.colorMode: "dark"` → la layer Docd force
  `nuxt.options.colorMode = { preference: "dark", fallback: "dark" }` (module `config`)
  et le middleware global `colorMode.global.ts` pose `to.meta.colorMode = "dark"` →
  `data-color-mode-forced="dark"` sur `<html>` (le script inline de @nuxtjs/color-mode
  ajoute la classe `dark` avant le premier paint).
- **`docui/nuxt.config.ts`** : `app.head.htmlAttrs.class: "theme-zinc"` → la classe de
  thème Docd est posée dès le SSR. (Docd n'applique `theme-*` qu'au montage client :
  `theme-restore.client.ts` depuis `localStorage` ou le customizer — sinon le `:root`
  de `tailwind.css` sert, proche de zinc mais pas exactement : `--ring`, `--chart-*`…)
- Les tokens zinc sombre viennent de `theme.css` de Docd (`.theme-zinc.dark`) :
  `--background: oklch(0.141 0.005 285.823)`, `--card: oklch(0.21 0.006 285.885)`, etc.
  Le toggler de Docd continue de fonctionner (il bascule la classe `dark` à la main).

**Vérif** : dev + build → `<html class="theme-zinc" data-color-mode-forced="dark">`,
script inline color-mode présent (`r = forced → "dark"`), `theme-zinc.dark` dans le CSS
du bundle.

## QActionSheet — mode sombre (classe `.dark`) manquant dans le CSS — 2026-12-18

Bug signalé : « qaction sheet ne bénéficie pas du mode dark, il reste toujours en light ».

**Cause** : `styles/main.css` ne stylait QActionSheet que via son modificateur
`.q-action-sheet__panel--dark` (prop `dark`), jamais via la classe `.dark` posée sur
`<html>` par QConfigProvider / le colorMode de la doc — contrairement à dialog, bottom
sheet, select… (groupe `.dark .q-… { background: var(--card); color: var(--foreground) }`).
Le panneau restait donc blanc (`#fff` en dur) en thème sombre.

**Correctif** (bloc QActionSheet de `main.css`, aucune API changée) :
- `.dark .q-action-sheet__panel { background-color: var(--card); color: var(--foreground); }`
- `.dark .q-action-sheet__panel .q-action-sheet__title` (blanc 55 %) et `__handle-bar`
  (blanc 30 %) — ajoutés aux sélecteurs `--dark` existants ;
- `__options` et `__cancel` → `rgb(255 255 255 / 0.08)`, `__option:hover` 8 %,
  `__cancel:hover` 14 % (mêmes valeurs que `--dark`).
- Au passage : `panelClasses` ne répète plus `q-action-sheet__panel` (le template porte
  déjà la classe → `class="… q-action-sheet__panel q-action-sheet__panel"`).

**Vérif** : `bun test packages/ui/lib` → 864 pass ; CSS du build :
`.dark .q-action-sheet__panel{background-color:var(--card);color:var(--foreground)}`.

## QActionSheet — radius : suit le `q-config-provider` (+ prop `radius`) — 2026-12-18

Suite du correctif dark. Le panneau avait `border-radius: 16px 16px 0 0` en dur : il
ignorait le radius configuré dans `q-config-provider` (contrairement à QCard/QDialog qui
passent par `useRadius`).

- `QActionSheet.vue` : prop `radius?: RadiusProp` (true = md ; échelle
  none|xs|sm|md|lg). `effectiveRadius = useRadius("QActionSheet", () => props.radius)` →
  prop > `componentProps.QActionSheet.radius` > `componentProps.default.radius`
  (= le radius « des cards »). `radiusStyleNative(effectiveRadius)` → posé inline en
  `--q-action-sheet-radius` sur le panneau. Sans valeur → pas de style inline → CSS 16px
  (forme iOS conservée par défaut).
- `main.css` : `.q-action-sheet__panel { border-radius:
  var(--q-action-sheet-radius, 16px) var(--q-action-sheet-radius, 16px) 0 0; }`.
- `4.components/action-sheet.md` : section « Radius » ajoutée.
- Vérif : 864 tests pass ; SSR page action-sheet 200 (prop `radius` dans l'API, section
  rendue) ; CSS de prod : `border-radius:var(--q-action-sheet-radius,16px) …`.

## QDatePicker — jours de la semaine illisibles en mode sombre — 2026-12-18

Bug signalé (capture) : « en mode dark j'ai des textes en noir pour q-date ».

**Cause** : `.q-date-calendar__weekday { color: rgb(0 0 0 / 0.55) }` en dur dans
`styles/main.css`, sans règle `.dark` — le libellé « Mon Tue Wed… » restait noir sur le
panneau sombre. Idem pour les survols/bordures pensés pour le clair (noir translucide
`rgb(0 0 0 / .06)` / `.08`) : invisibles en sombre.

**Correctif** (`styles/main.css`) :
- `.q-date-calendar__weekday` → `color: var(--muted-foreground, rgb(0 0 0 / 0.55))`
  (token : blanc translucide en sombre, gris en clair).
- Bloc `.dark` ajouté avant QCountryPicker : bordures `__sheet-header` /
  `__calendar__footer` → `rgb(255 255 255 / 0.1)` ; survols (nav-label button / open,
  nav-btn, picker-month, day:hover:not(:disabled), sheet-close) →
  `rgb(255 255 255 / 0.08)` ; `__today:hover` → `0.06`.
- Le panneau sombre lui-même était déjà couvert (`.dark .q-date-picker__sheet` dans le
  groupe « Surfaces des composants » → `--card` / `--foreground`).

**Vérif** : `bun test packages/ui/lib` → 864 pass ; build : le CSS de prod contient
`.q-date-calendar__weekday{…color:var(--muted-foreground,#0000008c)…}`.

## QDateTimePicker — QDatePicker + heures / minutes / secondes — 2026-12-18

Demande : « en te référant à q-date-picker créer qdatetime picker, les mêmes éléments
jusque-là, on peut ajouter les heures, min, et ss, et la possibilité de désactiver les
secondes ».

- **Nom** : `QDateTimePicker.vue` → tag auto-importé `<q-date-time-picker>` (kebab du
  PascalCase, comme QDatePicker→q-date-picker ; pas de `<q-datetime-picker>`).
- **`lib/dateTimePicker.ts`** (pur, 19 tests — `lib/dateTimePicker.test.ts`) :
  `TimeParts` {h,m,s}, `pad2`, `normalizeTimeParts(parts, withSeconds)` (borne 0–23 /
  0–59 ; s toujours 0 si withSeconds false), `timePartsOf(date|null)`,
  `mergeDateTime(day, parts, withSeconds)` (nouveau Date, ne mute pas `day`),
  `startOfDay`, `timeStepValues(count, step, current)` (+ valeur courante hors pas
  ajoutée pour le `<select>`), `hourValues/minuteValues/secondValues`,
  `formatDateTime(date, {locale, withSeconds})` (Intl, hourCycle h23 → « Dec 18, 2026
  at 14:30 » / « 18 déc. 2026 à 14:30 »).
- **`lib/dateI18n.ts`** : nouveaux libellés `selectDateTime`, `hours`, `minutes`,
  `seconds`, `done` (OK), `now` (en/fr).
- **`components/internal/QTimeRow.vue`** (non exporté) : rangée
  `q-datetime-picker__time` — 3 `<select class="q-datetime-picker__select">`
  (heures / minutes / secondes si `showSeconds`) avec `option :selected` (SSR
  déterministe), séparateurs `:` (`__sep`), bouton `__now` si `nowBtn`. Émet
  `change(part, value)` / `now`.
- **`components/QDateTimePicker.vue`** : copie de QDatePicker (mêmes 5 modes, mêmes
  classes de panneau `q-date-picker__overlay/__sheet/__sheet-body` réutilisées) +
  props `withSeconds` (défaut **true** — « désactiver » = `:with-seconds="false"`),
  `hourStep`, `minuteStep` (secondes au même pas que les minutes, comme QTime),
  `nowBtn` (date+heure = maintenant), icône de champ `icons.calendarClock`
  (`lucide:calendar-clock` ajouté à `lib/icons.ts` → iconSet régénéré, 80 icônes).
  - `time` = `normalizeTimeParts(timePartsOf(modelValue), withSeconds)`.
  - `onSelect(day)` → `mergeDateTime(day, time)` — **ne ferme pas le panneau** en mode
    panneau (l'heure reste à régler) ; `onTimeChange(part, v)` → même jour (ou
    aujourd'hui si null) + nouvelle heure ; `onNow` → maintenant.
  - **Bouton OK** (`.q-datetime-picker__done`, `labels.done`) en pied du corps des modes
    panneau (popover compris) → `closePopup()` ; Échap / clic extérieur / backdrop
    ferment aussi. Titre par défaut : `labels.selectDateTime`.
  - `todayBtn` réutilise le raccourci du calendrier (garde l'heure courante).
  - Styles : bloc `/* ===== QDateTimePicker ===== */` avant QCountryPicker dans
    `main.css` (rangée, selects natifs, séparateur, now, footer, done, dark) ;
    `.q-date-calendar:has(.q-date-calendar__footer) + .q-datetime-picker__time` retire
    le double filet.
- **Exports** : générateur (QDateTimePicker) + lib dateTimePicker dans le bloc manuel.
- **Docs** : `4.components/date-time-picker.md` (6 démos : inline, popover, sheet,
  no-seconds, steps, modal) + `DnaxDemoDateTimePicker.vue` ; lien depuis la page
  date-picker. Contrats `styleTokens.test.ts` : `q-datetime-picker__select/time/done`.
- **Vérif** : `bun test packages/ui/lib` → 886 pass / 0 fail ; SSR dev : page 200
  (calendrier + 3 selects, aria-label Hours, API avec withSeconds/hourStep/minuteStep/
  nowBtn) ; build `bun run generate` exit 0 (page + llms.txt).

## $q.dialog / $q.bottomSheet — composant réactif + listeners legacy — 2026-12-18

Trois avertissements Vue signalés côté mobile (PAAOFF) au lancement d'un `$q.dialog` :

1. **« Vue received a Component that was made a reactive object »** (DeviceRequestDialog) —
   la pile `dialogs` (et `bottomSheets`) de `lib/q.ts` est un `ref([])` **profond** :
   `ctrl._opts.component` devenait un Proxy réactif du SFC. **Fix** : `rawComponent()`
   (`markRaw` pour un composant, chaîne laissée telle quelle) appliqué dans `openDialog`
   et `openBottomSheet` (`_opts: { ...opts, component: rawComponent(opts.component) }`).
2. **« Extraneous non-emits event listeners (ok, cancel, dismiss, close) »** —
   `QDialogHost` / `QBottomSheetHost` posaient les 4 listeners legacy sur le composant
   rendu ; s'il ne les déclare pas (`emits`), ils tombent dans ses attrs de repli et,
   sa racine (`QDialog` / `QBottomSheet`) rendant un fragment, Vue avertit.
   **Fix** : `declaredEmits` (lit `component.emits`, tableau ou objet) + `innerProps`
   computed — on ne pose `onOk/onCancel/onDismiss/onClose` que si déclarés (DemoShareSheet
   déclare ok/cancel/dismiss → il reçoit toujours ses listeners).
   Les props passent par `v-bind="innerProps"` (fusion `componentProps` + listeners).
3. **`onBeforeUnmount is called when there is no active component instance`** —
   `mobile/app/composables/useConnectivity.ts` (PAAOFF) : `onBeforeUnmount` était appelé
   **après les `await`** dans `onMounted`. **Fix** (côté mobile) : le nettoyage est stocké
   dans `cleanup` et `onBeforeUnmount` est déclaré au setup ; le listener Capacitor
   `Network` est retiré aussi.

**Vérif** : `bun test packages/ui/lib` → 886 pass ; les 2 hosts compilent (compiler-sfc) ;
les fixes dnax.ui demandent une nouvelle version de `@dnax/ui` pour atteindre le mobile
(installé en 0.1.2 depuis npm, pas lié au workspace).

## Audit 2026-12-26 — badge de version, composants `_` privés, trous de mode sombre — 2026-12-26

Trois familles de défauts corrigées pendant un passage sur le dépôt :

- **Badge de version de la landing** : `docui/content/index.md` était resté à `v0.1.2`
  alors que `packages/ui/package.json` est en `0.1.3` (le dernier commit avait monté le
  badge à 0.1.2 ET le paquet à 0.1.3 → désync d'un cran). Passé à `v0.1.3`.
- **Fichiers privés `_*.vue` auto-importés par le module Nuxt** : `addComponentsDir` du
  module n'ignorait que `**/internal/**`. `_QBtnActionsLegacy.vue` (copie temporaire de
  harnais, jamais utilisée, depuis 2026-09-10) était enregistré comme `<q-btn-actions-legacy>`.
  Ajout de `"**/_*.vue"` à `ignore` (même convention que `generate-exports.ts`, qui
  exclut les fichiers `_` de `index.ts`). Vérifié par `nuxt prepare` : plus de trace dans
  `docui/.nuxt/components.d.ts`. (Le fichier lui-même est du code mort — à supprimer.)
- **Mode sombre — trous restants** (même classe que QActionSheet/QDatePicker du 18/12) :
  `.dark .q-field__counter`, `.dark .q-autocomplete__search-input::placeholder`,
  `.dark .q-autocomplete__sheet` (ajouté au groupe des surfaces), `.dark .q-file-picker__size`,
  `.dark .q-infinite-scroll__loading`, `.dark .q-pagination__btn` (fond blanc + hover),
  `.dark .q-data-grid__editor`, `.dark .q-spreadsheet__cell--editing` ;
  **QInputOtp** : les cases étaient `background: #fff` avec `color: var(--foreground)` →
  texte blanc sur blanc en sombre (`__box`, `--filled`, `__separator`, variante `--filled`).
  Tous ajoutés dans le bloc « Compléments sombre » du début de `main.css`.

**Vérif** : `bun test packages/ui/lib` → 886 pass ; `nuxt prepare` (docui) OK.

## Tableaux : l'alignement de colonne s'applique aussi à l'en-tête — 2026-12-26

Question owner : « au niveau des table, les entêtes et les valeurs de ligne sont bien text left
par défaut et le header où c'est quoi ».

- **Défaut** : `th` et `td` sont à gauche (`.q-table__table th { text-align: left }` ; les `td`
  n'ont pas de `text-align` → `start`). Idem QDataGrid (`.q-data-grid__table th`) et QSpreadsheet
  (`.q-spreadsheet__colhead`, `.q-spreadsheet__cell`).
- **Bug (QTable)** : la colonne `align: "right"` / `"center"` posait bien `q-table__cell--align-*`
  sur le `th` ET le `td`, mais `.q-table__table th` (0,1,1) battait `.q-table__cell--align-right`
  (0,1,0) → l'en-tête restait à gauche, les valeurs à droite.
  Correctif : les règles d'alignement sont doublées d'un sélecteur porté par le tableau
  `.q-table__table .q-table__cell--align-{left,center,right}` (0,2,0) + nouvelle classe
  `--align-left` (pour qu'un `align: "left"` sur colonne numérique gagne aussi).
- **QDataGrid** : l'en-tête ne recevait AUCUNE classe d'alignement. Ajout de `colAlign(col)`
  (`align` explicite > `right` pour `type: "number"` > `left`) et `alignClass(col)`, posée sur le
  `th` et dans `cellClasses` (le `td`). Une colonne numérique a donc son en-tête à droite, comme
  ses valeurs ; un `align: "left"` explicite l'emporte désormais sur le `right` automatique.
- **QSpreadsheet** : inchangé — l'en-tête de colonne (lettre + libellé) reste à gauche,
  convention tableur ; les cellules suivent `align` / `type: number`.
- Doc `table.md` : description de `align` précisée (« header cell **and** body cells »).
- Test : `styleTokens.test.ts` → « alignement des colonnes de tableau » (sélecteurs + QDataGrid).

**Vérif** : `bun test packages/ui/lib` → 888 pass / 0 fail.

## QBottomSheet : swipe tactile par défaut — 2026-12-26

Demande owner : « sur mobile les q-bottom-sheet doit être swipeable par défaut ».

Avant : seul le drag par la **poignée** (pointer events, `touch-action: none`) fermait le
panneau — il fallait viser la barre de 36×4.

- Nouvelle prop **`swipeable`** (défaut **`true`**) : sur tactile on peut tirer le panneau
  vers le bas depuis n'importe où (`@touchstart/@touchmove/@touchend/@touchcancel` sur
  `.q-bottom-sheet__panel`). `:swipeable="false"` désactive le swipe global ; la poignée
  reste glissable.
- Le geste n'est capté que : contenu remonté en haut (ancêtre scrollable `.scrollTop === 0`,
  sinon le scroll natif gagne), mouvement plutôt vertical vers le bas (> 6 px et |dy| ≥ |dx|),
  cible hors `input/textarea/select/[contenteditable]` et hors poignée (qui garde son drag
  pointer). `touchmove` non-passif → `preventDefault()` pendant le drag (coupe le rebond iOS).
- Le drag poignée et le swipe partagent `beginDrag(clientY)` / `moveDrag(dy)` / `endDrag()`
  (mêmes breakpoints, même `dragThreshold`, même retour en place si sous le seuil).
- Même comportement en mode `breakpoints` (la hauteur suit le doigt, seuil → point d'ancrage
  ou fermeture).
- Doc `bottom-sheet.md` : paragraphe « whole panel is swipeable by default ».
- Test : `styleTokens.test.ts` → « QBottomSheet : swipe tactile par défaut ».

**Vérif** : `bun test packages/ui/lib` → 889 pass / 0 fail ; SFC compile (parse 0 / template 0).

## QBottomSheet : coins hauts alignés sur le radius de q-config-provider — 2026-12-26

Demande owner : « le border du bottom sheet est aligné avec defaut radius dans q-config-provider »
(même règle que QActionSheet, décidée le 18/12).

- Nouvelle prop **`radius`** (`RadiusProp` : `true` = md, ou `none|xs|sm|md|lg`) résolue par
  `useRadius("QBottomSheet", () => props.radius)` → `componentProps.QBottomSheet.radius` >
  `componentProps.default.radius` (le radius du q-config-provider) > rien. Style inline
  `--q-bottom-sheet-radius` via `radiusStyleNative()` (comme QActionSheet : `--q-action-sheet-radius`).
- CSS `.q-bottom-sheet__panel` : `border-radius: var(--q-bottom-sheet-radius, 16px) var(--q-bottom-sheet-radius, 16px) 0 0`
  → sans radius configuré, le panneau garde ses 16px (forme iOS).
- La prop **`rounded`** reste prioritaire : `false` = carré (`borderRadius: 0`), chaîne CSS
  (`"24px"`, `"0"`) = telle quelle ; `true` (défaut) → radius du config.
- Doc : `bottom-sheet.md` section « Radius » ; `1.config-provider.md` ajoute `QActionSheet`,
  `QBottomSheet` à la famille `radiusStyleNative()`.
- Test : `styleTokens.test.ts` → « QBottomSheet : radius aligné sur q-config-provider ».

**Vérif** : `bun test packages/ui/lib` → 891 pass / 0 fail ; SFC compile (parse 0 / template 0).

## $q.notify — refonte : design carte, progress, promesse, anti-doublon, fermer — 2026-12-26

Demande owner : « je veux des q-notify avec feature (Progress, no duplicate, type promise,
show-close-btn) inspiré de Notivue, avec un meilleur design ».

- **Rendu** : `QNotifyToast.vue` refait — carte (`--card` / `--foreground` / `--border`, donc
  clair + sombre sans `.dark`), pastille d'icône ronde teintée par la sévérité, titre 600 +
  légende `--muted-foreground`, actions en pastilles, bouton ×, barre de progression 3 px
  collée en bas. Couleur de sévérité = `--q-notify-accent` (inline).
- **Un seul chemin de rendu** : tout `$q.notify` passe par `toast.custom(QNotifyToast)` (avant,
  seuls les `color` custom y passaient ; les autres utilisaient les toasts vue-sonner stylés).
- **Minuteur maison** : vue-sonner ne relance pas son minuteur quand un toast est mis à jour
  en place (`remainingTime` initialisé au montage, jamais réinitialisé) → on passe toujours
  `duration: Infinity` et `QNotifyToast` gère sa durée (ticker 80 ms, pause via la prop
  `isPaused` de sonner : survol / dépliage / onglet caché). La barre « temps restant » lit le
  même état (`notifyTimerPercent`). `nonce` (incrémenté à chaque appel) relance le minuteur
  sur mise à jour à id égal.
- **Progress** : `progress: 0–100` (barre déterminée, `controller.update({ progress })`),
  `progress: true` ou `loading: true` (indéterminée), `progress: false` (aucune), absent →
  temps restant.
- **Anti-doublon** : `dedupe` par défaut **true** — clé `notifyKey()` = `id` explicite sinon
  `sévérité|message|caption` ; même clé → le toast est mis à jour en place (minuteur relancé).
  `id` manuel pour une famille (ex. un toast par upload), `dedupe: false` pour empiler.
- **`$q.notify.promise(promise, { loading, success, error })`** : toast de chargement
  (spinner + barre indéterminée, `timeout: 0`), puis **le même toast** passe en succès/erreur
  via `controller.update`. `success`/`error` acceptent chaîne, objet partiel ou fonction
  (valeur résolue / raison du rejet). Le contrôleur expose `id`, `dismiss`, `update`, `promise`.
  `tracked.catch(() => {})` pour ne pas laisser un rejet non géré.
- **showCloseButton** (défaut true) par toast ; `dismissible: false` bloque fermeture/glissement.
- **`NotifyController`** gagne `id` et `update(patch)` ; **`NotifyOptions`** gagne `progress`,
  `showCloseButton`, `id`, `dedupe`, `loading`, `dismissible`.
- **Logique pure** dans `lib/notify.ts` (+ `notify.test.ts`, 17 tests) : `notifySeverity`
  (positive→success, negative→error), `notifyIcon`, `notifyAccent` (tokens `--positive`,
  `--negative`, `--warning`, `--info`, `--primary`), `notifyProgressMode`,
  `clampNotifyProgress`, `notifyTimerPercent`, `notifyKey`, `resolveNotifyMessage`.
- Icônes ajoutées à `lib/icons.ts` (circle-check, circle-x, triangle-alert, bell) → `bun run
  gen:icons` relancé.
- `QNotifyToast` : `width: 380px; max-width: 100%` (sonner pose une pile de 356 px) ; plus de
  `calc(100vw - 24px)`.
- Docs : `7.plugins/notify.md` réécrite (tableau des options, Progress, Promises, No duplicates,
  Actions) + démo `features` dans `DnaxDemoNotify.vue`. Structure, tokens, index exports :
  `NotifyPromiseOptions/Controller`, `NotifyMessageSpec`, `NotifySeverity/Type/ProgressMode`.
- Contrats : `styleTokens.test.ts` → classes `q-notify*` présentes des deux côtés, carte lit
  `--card`/`--foreground`/`--border`, légende sur `--muted-foreground`.

**Vérif** : `bun test packages/ui/lib` → 912 pass / 0 fail ; SFC compile ; /docs/plugins/notify → 200.

### Complément doc notify — 2026-12-26

Question owner : « la doc est à jour avec le plugin q.notify ? ». Vérifié sur
`docui/content/docs/7.plugins/notify.md` (200 sur le dev 2009) et complété :
- alias `$q.notify(opts)` ≡ `$q.notify.show(opts)` + forme du contrôleur
  (`{ id, dismiss(), update(patch) }`) et liste des 6 positions ;
- ligne `dismissible` ajoutée au tableau des options (elle manquait) ;
- snippet de la démo `features` complété (progress + promise + anti-doublon) ;
- aucune mention « vue-sonner » dans la doc (le moteur de rendu ne se documente pas).
`llms.txt` (dans `.output`, ignoré par git) reprend la nouvelle description au prochain build.

### $q.notify : thèmes (system | highlight | pastel | material | dark | slate) — 2026-12-26

Demande owner : « avec les différents types de thème à appliquer pour le notify
(highlight, pastel, material, dark, slate) … mais par défaut le thème du system ».

- **`system` (défaut)** : la carte garde les tokens de `q-config-provider` (`--card`,
  `--foreground`, `--border`, `--muted-foreground`) → suit clair/sombre sans réglage.
- **Thèmes explicites** via la classe `q-notify--theme-<nom>` (posée par QNotifyToast) et
  des variables `--q-notify-*` redéfinies dans `styles/main.css` :
  - `highlight` : carte du thème + bord gauche 4px accent, contour accent, pastille pleine ;
  - `pastel` : fond `color-mix(accent 14%, card)` + bord/teinte accent ;
  - `material` : fond plein `var(--q-notify-accent)` + texte `--q-notify-accent-fg` (contrasté :
    `var(--<token>-foreground)` pour un token, `contrastText()` pour un hex) ;
  - `dark` : `#1d1d1d` / `#fff` fixes ; `slate` : `#28313f` / `#f1f5f9` fixes.
- Le CSS est passé en variables : `--q-notify-{bg,fg,border,muted,badge-bg,badge-fg,
  action-bg,action-bg-hover,action-border,action-fg,bar,close-fg,close-hover-bg,
  close-hover-fg,shadow}` + `--q-notify-accent` / `--q-notify-accent-fg` (inline).
- **API** : `$q.notify({ theme })` par toast ; prop `notifyTheme` sur `QNotifyProvider`
  (défaut `system`) **et** sur `QConfigProvider` (relayée au provider auto-monté) ;
  `$q.notify.setTheme(theme)` à l'exécution (ref partagée `notifyThemeSetting` dans
  `lib/notify.ts`, normalisée par `normalizeNotifyTheme`). `NOTIFY_THEMES` liste les 6.
- QNotifyToast : `accentSource` (color explicite ou token de sévérité) → `--q-notify-accent`
  + `--q-notify-accent-fg` via `foregroundFor` (colors.ts).
- Docs `7.plugins/notify.md` : section « Themes » (tableau + exemples provider/config/
  setTheme/per-toast) + ligne `theme` dans le tableau des options ; démo `themes`
  (6 boutons) dans `DnaxDemoNotify.vue`.
- Tests : `styleTokens.test.ts` → bloc thèmes (classes CSS, défauts, material/dark/slate/pastel/
  highlight, provider + config-provider + setTheme).

**Vérif** : `bun test packages/ui/lib` → 919 pass / 0 fail ; SFC compilent ;
/docs/plugins/notify 200 (section Themes + démo) ; CSS servi contient les 5 thèmes.

### $q.notify : radius du toast aligné sur q-config-provider — 2026-12-26

Demande owner : « aussi aligner sur les border radius de q-config-provider ».
- `QNotifyToast.vue` : prop `radius?: RadiusProp`, résolue par
  `useRadius("QNotifyToast", () => props.radius)` → `componentProps.QNotifyToast.radius` >
  `componentProps.default.radius`, puis `radiusStyleNative()` → inline
  `--q-notify-radius` (même schéma que QActionSheet / QBottomSheet).
- CSS `.q-notify` : `border-radius: var(--q-notify-radius, 14px);` → sans radius configuré
  la carte garde ses 14px.
- `NotifyOptions.radius` (par toast), passé dans `componentProps` par `showNotify`
  (avec `current.radius ?? radius` pour survivre aux `update()`).
- Docs : ligne `radius` au tableau des options + section « Radius » dans `7.plugins/notify.md` ;
  `QNotifyToast` ajouté à la famille `radiusStyleNative()` de `1.config-provider.md`.
- Test : `styleTokens.test.ts` → « le radius suit le q-config-provider via
  `--q-notify-radius` (fallback 14px) ».

**Vérif** : `bun test packages/ui/lib` → 920 pass / 0 fail ; SFC compile ; section Radius
présente sur /docs/plugins/notify ; CSS servi contient `--q-notify-radius`.

### $q.notify : `progress` à false par défaut + exemples de doc enrichis — 2026-12-26

Demande owner : « progress doit être false par défaut et enrichir les exemples dans la doc ».

- `notifyProgressMode()` (lib/notify.ts) : **aucune barre si `progress` est absent** (avant :
  barre « temps restant » dès que `timeout > 0`). Nouvelle sémantique :
  - absent / `false` → `none` (défaut) ;
  - nombre 0–100 → `determinate` ;
  - `true` → `timer` (barre du temps restant, se vide avec `timeout`) ;
  - `"indeterminate"` → `indeterminate` ; `loading: true` sans `progress` → `indeterminate`
    aussi (une valeur explicite reste prioritaire sur `loading`).
  Type exporté : `NotifyProgress = number | boolean | "indeterminate"` (remplace
  `number | boolean` dans NotifyOptions, QNotifyToast, index.ts).
- `$q.notify.promise` : le toast de chargement passe `progress: "indeterminate"` (il passait
  `progress: true`, qui veut désormais dire « timer »).
- Docs `7.plugins/notify.md` réécrite/enrichie : Quick start + contrôleur (`update/dismiss`),
  tableau des options (ligne `progress` : `false` par défaut), section **Progress** (tableau
  des 4 modes + 4 exemples : déterminée, timer, indéterminée, toast simple), **Promises**
  (3 exemples dont `await ctrl.promise`), **No duplicates** (3 cas), **Actions & close**
  (avec `dismissible: false`), nouvelle section **Recipes** (copier, supprimer avec Undo,
  import CSV avec barre pilotée, erreur API), Radius, Themes, Live demo (snippet complété).
- Démo `features` : 2 boutons de plus — « Progress (timer) » et « Progress (indeterminate) » —
  et le texte d'aide précise « aucune barre par défaut ».
- Tests `notify.test.ts` : bloc progress réécrit (défaut `none`, `true` = timer,
  `"indeterminate"`/`loading` = indéterminée, valeur explicite prioritaire).

**Vérif** : `bun test packages/ui/lib` → 920 pass / 0 fail ; SFC compilent ;
/docs/plugins/notify 200 (section Recipes + boutons timer/indeterminate présents).

## docui : nouvelle page d'accueil (landing) — 2026-12-31

Demande owner : « Fait moi une belle page index de docui ».

La page `/` (collection `landing`, `content/index.md` rendue via le template docd
`landing.vue` → `ContentRenderer`, layout `default`, donc sans wrapper `prose`) ne contenait
que `::landing-hero` avec un iframe vers `/docs/components/btn`. Réécrite en landing complète :

- `content/index.md` : hero (badge v0.1.3, headline, description, 2 CTA, 4 navLinks —
  `Charts` ajouté) puis blocs `::landing-*`. L'iframe a été retirée.
- 7 composants dans `docui/app/components/landing/` (auto-importés globalement, utilisables
  dans le markdown en `::nom-kebab` — ⚠️ MDC kebab → PascalCase simple : `LandingQuickstart`,
  pas `LandingQuickStart`) :
  - `LandingStats.vue` — 4 chiffres clés (159 composants, 10 plugins $q, 19 marks, 7 directives),
    valeurs tenues à la main (à recaler après un ajout).
  - `LandingShowcase.vue` — vitrine **live** : q-btn / q-badge / q-chip / q-linear-progress /
    q-circular-progress / q-input / q-select / q-rating / q-avatar dans des cartes + carte
    « Try it » qui déclenche `$q.notify.show(...)` (usePlugin).
  - `LandingFeatures.vue` — 6 cartes (API Quasar, tokens CSS, dark/system, Reka UI, Iconify,
    module Nuxt).
  - `LandingFamilies.vue` — 9 cartes-liens vers les familles de docs (input, btn, dialog,
    table, tabs, app-layout, charts, maps, badge).
  - `LandingPlugins.vue` — les 10 plugins `$q.*` avec lien vers `/docs/plugins/<slug>`.
  - `LandingQuickstart.vue` — 3 étapes (install / module / usage) + 2 boutons vers
    `/docs/getting-started/{installation,setup}`.
  - `LandingFooter.vue` — CTA finale + pied de page 4 colonnes (version `v0.1.3` à garder en
    phase avec `packages/ui/package.json`, comme le badge).
- Style : Tailwind + tokens docd (`bg-card/40`, `border-border/60`, `text-muted-foreground`,
  `text-primary`), icônes `<Icon name="lucide:…">` (@nuxt/icon, collection lucide embarquée).
- ⚠️ Piège : les composants copiés dans le markdown doivent matcher la casse PascalCase
  produite par MDC (`landing-quickstart` → `LandingQuickstart`) — sinon « Failed to resolve
  component » silencieux et bloc invisible.

**Vérif** (curl sur le dev 2009, jamais de navigateur — règle AGENTS.md) : `/` → 200,
toutes les sections présentes (Live, not screenshots / Find your way around / Imperative APIs /
Three lines / Start building), composants q-* rendus en SSR, classes Tailwind générées
(`size-4.5`, `hover:border-primary/50`), 0 erreur dans le log dev. Serveur arrêté après.

## docui : scène isométrique three.js sur la landing — 2026-12-31

Demande owner : « Installe three js et fait une page index bien beau avec de l'isométrie ».

- **`three@0.188.0`** + **`@types/three@0.188.0`** ajoutés à `docui` (devDep pour les types ;
  three 0.188 n'embarque plus ses `.d.ts`).
- **`docui/app/utils/isoScene.ts`** — géométrie pure (aucun DOM / WebGL, testée) :
  `ISO_COLS/ROWS=9`, `ISO_SPACING=1.16`, `ISO_STEP=0.25`, `ISO_MAX_HEIGHT=5` ;
  `isoHeight(i, j, t)` = îlot (retombée radiale `1 - r*0.9`) × houle croisée
  `sin(i*0.78 + t*0.62) * cos(j*0.78 - t*0.5)`, quantifiée au pas de 0.25, bornée
  [0.25, 5] ; `isoAccentMix(h)` (0 sous 1.4 → 1 à 5) ; `isoGridSegments()` (segments xyz
  de la grille au sol, cols+rows segments) ; `isoX/isoZ`.
- **`docui/app/components/landing/LandingIso.vue`** — la scène :
  - WebGLRenderer (`alpha`, antialias, DPR ≤ 2, clear transparent), scene + group,
    `OrthographicCamera` positionnée en (20,20,20) → direction (1,1,1) = azimuth 45° /
    élévation 35.264° (isométrie vraie), `lookAt(0,0,0)` ;
  - 81 cubes : `EdgesGeometry(BoxGeometry(1,1,1))` partagée + `LineSegments` par cube
    (1 `LineBasicMaterial` par cube pour l'opacité par hauteur) + face supérieure
    `PlaneGeometry(0.94)` rotée -π/2, `MeshBasicMaterial` accent translucide (opacity
    0.03 → 0.25 selon `isoAccentMix`, `depthWrite:false`, DoubleSide) ;
  - grille du sol : un seul `LineSegments` (`isoGridSegments`) → une seule couleur ;
  - cadrage : ortho frustum `view = max(11.5, 16.8 / aspect)` → la scène projetée
    (14.54 × 8.8, vérifié par calcul de projection) tient avec marge en desktop et mobile ;
  - animation : houle lente t += dt, oscillation `group.rotation.y = sin(t*0.18)*0.16`
    + parallaxe pointeur (`pointermove` sur le host, ±0.22 rad et caméra y ±2.4, lissée) ;
  - pause hors viewport (`IntersectionObserver`), `prefers-reduced-motion` → frame statique
    (`renderStill`), `ResizeObserver`, `MutationObserver` sur `<html class>` pour recolorer
    au changement de thème clair/sombre (palette lue sur `documentElement.classList.contains("dark")`,
    que le script inline de @nuxtjs/color-mode pose avant l'hydratation — `data-color-mode-forced`) ;
  - cleanup complet dans `onBeforeUnmount` (rAF, observers, listeners, dispose geo/mat/renderer, canvas retiré) ;
  - import dynamique `await import("three")` dans `onMounted` → three n'est pas dans le SSR.
- **`docui/content/index.md`** : `::landing-iso` ajouté juste après `::landing-hero`.
- **`docui/tests/isoScene.test.ts`** : 6 tests (bornes + pas de quantification, centre plus
  haut que les coins, variation temporelle, accent, centrage, grille dans le plan du sol).
- Styles : section avec halo radial (bleu 18 % + cyan 12 %), `mask-image` haut/bas pour
  fondre la scène dans la page, stage 340 px (500 px ≥ sm).

**Vérif** : `bun test docui/tests/isoScene.test.ts` → 6 pass ; `bun test packages/ui/lib` →
920 pass ; SFC compile (parse 0 / template 0) ; `/` → 200 sur le dev avec la section
« An isometric view of the design system » présente, 0 erreur dans le log ; `three` s'importe
sous Bun (REVISION 188) ; cadrage vérifié par script de projection. Serveur dev arrêté après.

## QSwitch — interrupteur binaire (nouveau composant) — 2026-12-31

Demande owner : « Implement our QSwitch ». `QToggle` (Quasar) était listé comme manquant
dans `knowledges.md` ; il est livré sous le nom **QSwitch** (nom demandé par l'owner).

- **`packages/ui/components/QSwitch.vue`** — `<button role="switch">` avec `aria-checked` ;
  API calquée sur `QCheckbox` : `modelValue`, `trueValue` (défaut true), `falseValue`
  (défaut false), `color`, `keepColor`, `checkedIcon`, `uncheckedIcon`, `size` (sm|md|lg),
  `dense`, `dark`, `disable`, `readonly`, `label`, `leftLabel` ; émet `update:modelValue`,
  `focus`, `blur`, `keyup`, `keydown`. Espace / Entrée gérés par le `<button>` natif.
  - `readonly` **ne pose pas** `disabled` (pas de grisaillement) : il pose `aria-disabled="true"`
    et bloque le clic — distinct de `disable` (qui grise via `:disabled`), contrairement à
    QCheckbox où les deux grisent.
  - La classe racine n'est **pas** dupliquée (le template n'a plus de `class="q-switch"`
    statique en plus de `rootClasses`, contrairement à QCheckbox → `q-checkbox q-checkbox`).
- **`packages/ui/lib/switch.ts`** — métrique pure (testable) : `SWITCH_SIZES` (sm 30×18,
  md 38×22, lg 48×28), `SWITCH_DENSE_SCALE = 0.84`, `isSwitchSize`, `switchMetrics(size, dense)`
  → `{ width, height, pad, thumb, travel }` ; `thumb = height - 2*pad`, `travel = width - height`
  (le pouce occupe la hauteur de la piste moins les marges). Taille inconnue → `md` ; `dense`
  gagne sur `size` (84 % de la base de `size`). Exporté par `index.ts`.
- **CSS** (`styles/main.css`, bloc après QCheckbox/QRadio) : variables `--q-switch-w/h/pad/
  thumb/travel/color` posées inline par le composant + fallbacks `md`, et `--q-switch-off-bg`
  (piste éteinte) — `.dark .q-switch` et `.q-switch--dark` ne changent QUE cette variable,
  donc l'état allumé (`--q-switch-color`) reste intact. `keepColor` = piste teintée
  `color-mix(color 32%, transparent)`. Pouce blanc avec icône `color` en allumé. Focus-visible
  = outline 2px `--q-switch-color`. `prefers-reduced-motion` coupe les transitions.
- **`QSkeleton`** : `type="QSwitch"` ajouté (+ `.q-skeleton--QSwitch`, même forme que `QToggle`).
- **Docs** : `docui/content/docs/4.components/switch.md` (basic, colors, sizes & dense, layout
  & label, icons, disabled & readonly, custom values, theming table, API `dnax-api`), démo
  `docui/app/components/demos/DnaxDemoSwitch.vue` (demos `simple|colors|sizes|layout|icons|states`).
  Nav = contenu (rien à générer). Landing : compteur 159 → **160 composants** (Stats + Footer).
- **Tests** : `packages/ui/lib/switch.test.ts` (6 tests métrique) + bloc « QSwitch » dans
  `styleTokens.test.ts` (variables/CSS, état allumé/éteint, dark, focus, reduced-motion,
  rôle switch + variables inline, API, export barrel + skeleton) + 6 entrées `CONTRACTS`.

**Vérif** : `bun test packages/ui/lib` → 939 pass / 0 fail ; SFC compilent (QSwitch + démo) ;
`/docs/components/switch` 200 avec 19 `role="switch"` SSR, widths inline 30/32/38/48 px,
`keep-color`, icônes, `aria-disabled` sur readonly, table API (`checkedIcon`, `keepColor`),
CSS servi contient `.q-switch*`, 0 erreur dans le log dev. Serveur arrêté après.

### QSwitch : pouce allumé en `--q-switch-fg` (contraste en thème sombre) — 2026-12-31

Capture demandée par l'owner (« une capture q-switch ») → vérifié dans le navigateur intégré
(`alma iab`, page `/docs/components/switch`, desktop 1440 + mobile 390-420).

- **Défaut attrapé à l'écran** : dans docui (thème sombre, `--primary` = quasi blanc), la piste
  allumée est claire et le pouce blanc → pouce invisible (on ne voyait qu'un ovale blanc).
  En clair ça passait (primary foncé).
- **Correctif** : le pouce allumé prend le **foreground du token de couleur** —
  `--q-switch-fg` posé inline via `foregroundFor(props.color)` (colors.ts : `var(--<token>-foreground)`
  pour un token, `contrastText()` pour un hex), fallback CSS `var(--primary-foreground, #fff)`.
  `.q-switch--on .q-switch__thumb { background-color: var(--q-switch-fg); color: var(--q-switch-color) }`.
  → piste claire = pouce sombre, piste foncée = pouce blanc. Doc (tableau theming) + test
  `styleTokens.test.ts` mis à jour.
- Mesures live : piste 38×22 md / 30×18 sm / 48×28 lg / 32×18 dense ; pouce 18 px, translateX 16 px
  → marge droite 2 px (= pad), exact. Couleurs calculées : primary (docd dark) piste
  `oklch(0.92 …)` / pouce `oklch(0.21 …)` ; info piste cyan / pouce blanc ; éteint piste
  `rgb(255 255 255 / 0.28)` / pouce blanc. 0 débordement (doc 414 ≤ vw 420 en mobile).
- Captures envoyées au chat : Colors, Sizes, Icons (desktop) + Colors mobile.

### QSwitch : POC `variant="ios" | "md"` annulé (malentendu) — 2026-12-31

L'owner avait écrit « cest bon . » pour dire **« ça va »** (réponse à « tu vas bien ? »), pas
pour approuver le POC des variantes natives. Le POC (prop `variant`, `SWITCH_VARIANTS`,
`normalizeSwitchVariant`, blocs CSS `.q-switch--variant-ios/md`, `--q-switch-thumb-off`,
tests) a été **entièrement retiré** : `lib/switch.ts`, `QSwitch.vue`, `styles/main.css`,
`index.ts`, `switch.test.ts` et `styleTokens.test.ts` sont revenus à l'état livré
(QSwitch + correctif contraste `--q-switch-fg`).

**Leçon** : un « c'est bon » ambigu ne vaut pas accord — demander une confirmation
explicite avant de lancer un chantier (règle owner : proposition d'abord, accord explicite
ensuite). Suite : 939 pass / 0 fail.

## QChart — audit des marques (SVG SSR) : 9 défauts corrigés — 2026-12-31

Demande owner : « regarde tous nos éléments de chart de q-chart ? voir si ya pas de bug ou
d'anomalie, si oui corrige-les. Line, Bar etc. »

Méthode : rendu de **chaque marque** en SVG SSR (`echarts.init(null, null, { renderer: "svg",
ssr: true })` + `renderToSVGString()`), puis `rsvg-convert` en PNG et lecture des images —
aucun navigateur (règle AGENTS.md). ~50 cas : les 21 types de marques + variantes (horizontal,
négatifs, empilement %, axe droit, temps, seuils, bulles, trous, légendes, bandes, règles).

**Défauts corrigés (tous dans `lib/chart.ts`, sauf mention)** :
1. **`waterfall` cassé** — les barres étaient émises en `value: [min, max]` sur un axe
   catégorie : ECharts lit un couple `[abscisse, ordonnée]` → seules les paires dont
   l'abscisse tombait pile sur une catégorie sortaient (2 barres sur 5, empilées sur la 1re).
   Réécrit comme `bar` + `base` : série **base invisible** (`__base`, empilée, silencieuse)
   + série **delta** visible dans le même `stack` ; hauteur = `|total - base|` (toujours
   positive — un delta négatif empilé partirait sous zéro), la couleur porte le signe ; coins
   arrondis par point du côté libre (haut si ça monte, bas si ça descend ; droite/gauche en
   horizontal) ; connecteurs inversés en horizontal (`[total, catégorie]`).
2. **Barres négatives invisibles** — `valueAxis(axis, zero=true)` forçait `min: 0` dès qu'une
   série `bar` existait → toute barre négative sortait du cadre. `hasNegativeBar` (scan des
   valeurs `bar` < 0) désactive l'épinglage à 0 pour l'axe gauche, le droit et l'axe X
   horizontal.
3. **Labels de barres horizontales** — le formateur par défaut `"{c}"` imprimait « 42,Jan »
   (le couple `[valeur, catégorie]`). Remplacé par un formateur qui lit `ordinateOfPoint(p)`
   (la valeur, quelle que soit l'orientation) ; position par défaut `right` en horizontal.
4. **Coins arrondis des barres horizontales** — `borderRadius: [3,3,0,0]` restait « haut »
   même en horizontal (bouts plats côté valeur). `barCorner` suit l'orientation
   (`[0,3,3,0]` en horizontal) ; une barre négative reçoit `barCornerNeg` par point.
5. **Jauge : plages masquées** — la barre de progression (12 px) recouvrait les bandes de
   performance de l'anneau (les couleurs de `bands` devenaient invisibles au-dessus de la
   valeur). Les bandes restent sur l'anneau extérieur ; la progression passe sur un **second
   gauge concentrique** (`radius` − 10 %, `pointer/anchor/detail/title/axisLabel/axisTick/
   splitLine` masqués). Sans `bands`, un seul anneau (inchangé).
6. **Jauge : deux couleurs** — `colorFor(m.fill)` était appelé pour l'anneau ET pour la
   progression → la palette avançait deux fois et l'anneau (teal) divergeait de la
   progression (bleu). Une seule résolution `gaugeColor`.
7. **Sankey : libellés des nœuds terminaux coupés** — un nœud sans sortie est collé au bord
   droit, son label par défaut (à droite) sortait du cadre. `label: { position: "left" }` sur
   les nœuds sans flux sortant ; `right` 8 → 12.
8. **Funnel / sankey sous la légende** — ces familles n'ont pas de `grid`, la légende (top)
   recouvrait la première part / le premier nœud. Leur `top`/`bottom`/`left`/`right` sont
   décalés de la bande de légende (même calcul que le `grid`).
9. **Libellés d'histogramme** — `chartStats.ts` : `label` arrondi à 2 décimales
   (`Number(v.toFixed(2))`) → « 2.67 – 4.33 » au lieu de « 2.6666666666666665 – 4.33333333333 ».
10. **`rule` : libellé hors cadre / valeur parasite** — `position: "end"` écrivait le label
    sur la marge droite (rogné) : `insideEndTop` par défaut en horizontal (vertical : `end`).
    Et sans `label`, ECharts écrivait quand même la **valeur** au bout du trait → `label: {
    show: false }`.

**Non-bugs vérifiés au passage** (comportement normal) : treemap colorie par branche racine
(une couleur par nœud de niveau 1, ECharts), sunburst par anneau ; `text` avec
`textAnchor: "start"` au bord droit sort du cadre par construction ; les fuseaux temporels
et l'empilement 100 % sont bons.

**Tests** : bloc « audit 2026-12-31 : correctifs des marques » dans `chart.bi.test.ts` (10
tests) + mise à jour des tests waterfall (nouvelle structure base + delta) et labels
(formateur fonction au lieu de `"{c}"`). Suite **948 pass / 0 fail**.

**Vérif** : `bun test packages/ui/lib` → 948 pass ; pages `/docs/charts/*` → 200 sur le dev
(0 erreur dans le log) ; captures `alma iab` de `/docs/charts/waterfall` (cascade complète,
rouge sur les pertes, connecteurs) et `/docs/charts/gauge` (bandes extérieures + progression
intérieure) + mobile 390 (0 débordement : doc 414 ≤ vw 420) ; `docs/5.charts/{03.rule,12.gauge,index}.md`
mis à jour. Serveur dev arrêté après.

### QChart : titre et légende trop serrés (overview) — 2026-12-31

Retour owner (capture du graphe « Overview ») : « overview et les légendes trop coincé ».

- **Titre → légende** : `legendTop` valait 26 px alors que le titre en occupe 24 (fontSize 13 +
  padding interne 5) → 3 px d'écart. Nouveau `TITLE_BAND = 24` + `TITLE_GAP = 12` →
  `legendTop = 36`. `LEGEND_LINE` passe de 14 à 16 px (itemHeight 10 + respiration) pour la
  place réservée dans le `grid` (`grid.top` = 36 + 16 + 24 = 76 avec titre).
- **Entre entrées de légende** : `itemGap: 16` ajouté à `legendOption` (le défaut ECharts = 10,
  « Cost » et « Revenue » se touchaient presque).
- Tests ajustés (`chart.test.ts` légende/grille, `chart.bi.test.ts` funnel/sankey 52 px) +
  nouveau test « légende et titre : placement aéré ». Suite **949 pass / 0 fail**.
- Vérif : SVG SSR sur fond sombre + capture `alma iab` de `/docs/charts` (desktop 1440 +
  mobile 390, 0 débordement) ; capture envoyée à l'owner. Serveur dev arrêté.

## QFileFormat — marqueur de type de fichier (demande owner « ?ai besoin de ca aussi q-file-format ») — 2026-12-31

Inspiré de createui.co `FileFormat`, mais **sans table de couleurs de marque** (trop lourde,
casse en sombre) : la couleur et le glyphe viennent de notre famille (`fileFormatKind`).

- **`packages/ui/lib/fileFormat.ts`** (pur, 9 tests dans `fileFormat.test.ts`) :
  `fileFormatExtension` (dernier point, minuscules), `fileFormatLabel` (majuscules, borné à 6
  car. `FILE_FORMAT_MAX_LABEL`, `""` → `"FILE"`), `FILE_FORMAT_COLORS` / `FILE_FORMAT_GLYPHS`
  par famille (`pdf|document|spreadsheet|presentation|image|video|audio|archive|code|text|file`),
  `FILE_FORMAT_SIZES` `xs 18 / sm 28 / md 40 / lg 56 px`, `FILE_FORMAT_VARIANTS`
  `solid|soft|outline|neutral`, gardes `isFileFormatSize` / `isFileFormatVariant`.
- **`packages/ui/components/QFileFormat.vue`** : `format` / `name` / `label` / `icon` /
  `showIcon` / `showLabel` / `size` (nommé ou CSS) / `variant` / `color` ; racine `role="img"`
  `aria-label="«PDF» file"`, **non focusable**. Variables CSS posées inline : `--qff-size`,
  `--qff-accent`, `--qff-accent-fg` ; dérivées en CSS : `--qff-tone`, `--qff-page`,
  `--qff-stroke`, `--qff-ink`, `--qff-fold` (variantes `soft` 14 % / `outline` transparent).
- **Libellé dans le SVG** (`<text>` du viewBox 40×48, `font-size` en attribut =
  `Math.min(9.2, 26 / longueur)`): un `<span>` HTML aurait été plancheré par la **taille de
  police minimale du navigateur intégré (~20 px)** et se rognait sur la page (`overflow: hidden`)
  — attrapé à la capture. Le glyphe Iconify reste en HTML absolu (`width/height` CSS écrasent
  ses attributs `1em`).
- **Piège couleur** : `--accent` / `--secondary` / `--primary` sont des **surfaces shadcn** dans
  les thèmes docd (ex. `--accent = oklch(0.274 …)` en sombre) → la famille image/vidéo utilise
  un hex `#8b5cf6`, les autres les tokens Material (`--negative`, `--info`, `--positive`,
  `--warning`). La démo `Custom` utilise `color="info"`, pas `color="accent"`.
- **Branchement** : `QFilePicker` (ligne non-image), `QUploader` (tuile non-image),
  `QSpreadsheet` (pièce jointe) rendent `<q-file-format … size="sm|xs" variant="soft">` à la
  place des icônes lucide monochromes ; `ICON_BY_KIND` / `ATTACHMENT_ICONS` retirés, règles CSS
  mortes `q-file-picker__file-icon`, `q-uploader__file-icon`, `q-spreadsheet__attachment-icon`
  supprimées. `fileIconKind` reste exporté (API publique).
- **Doc** : `docui/content/docs/4.components/file-format.md` (6 démos
  `DnaxDemoFileFormat.vue`), `file-picker.md` passe à `DnaxDemoFilePicker.vue` (v-model
  attaché — sans `v-model` la sélection ne s'affiche pas). Landing : 161 composants.
- **Vérif** : `bun test packages/ui/lib` → **968 pass / 0 fail** ; pages `file-format`,
  `file-picker`, `uploader`, `spreadsheet` → 200 ; captures `alma iab` desktop 1440
  (formats/variants/sizes/custom/liste) + mobile 390 (doc 413 ≤ vw 419) ; sélection simulée de
  `nda-2026.pdf` + `budget.xlsx` dans QFilePicker → pastilles PDF/XLSX ; PDF dans QUploader →
  pastille. Dev arrêté.

### QFileFormat : radius du q-config-provider + FAILLE `useRadius` (false = non renseigné) — 2026-12-31

Demande owner : « j'espère les radius de q-config-provider prennent effet aussi dessus ».

- **`QFileFormat`** : prop `radius?: RadiusProp` → `useRadius("QFileFormat", () => props.radius)`
  → `radiusValue()` → `--q-radius` en px → **conversion en unités du viewBox** (page 40 × 48) par
  `fileFormatCornerUnits(size, px)` puis `fileFormatPagePath(units)` qui recalcule le `d` du SVG
  (`a{r} {r} 0 0 1` aux trois coins carrés, la diagonale du coin replié reste). Sans `radius` :
  coin d'origine (2 unités). `true` = `md`. Le radius est un px CSS **ramené à l'échelle de la
  page** (même `md` sur `size="sm"` et `size="lg"`), borné à `FILE_FORMAT_CORNER_MAX` (11) pour
  ne pas manger le coin replié. Exporté : `fileFormatPagePath`, `fileFormatCornerUnits`,
  `fileFormatSizePx`, `FILE_FORMAT_PAGE`, `FILE_FORMAT_CORNER`, `FILE_FORMAT_CORNER_MAX`.
- **FAILLE découverte en vérifiant le chemin config (touche TOUS les composants)** :
  `useRadius` faisait `toValue(own) ?? defaults.radius`. Or `radius?: RadiusProp` inclut
  `boolean` → Vue **caste toute prop booléenne absente en `false`** → `false ?? "md"` = `false`,
  donc `componentProps.QCard.radius` et `componentProps.default.radius` n'étaient **jamais lus**
  (le radius du config-provider ne marchait que sur les composants dont la prop n'est pas
  booléenne, ou jamais). Correctif : `resolveRadius(own, fallback)` — `own === undefined ||
  own === false ? fallback : own`. « Carré » = l'échelle `none` (0px), pas `false`. Test dans
  `useComponentProps.test.ts`.
- Doc : section **Radius** dans `4.components/file-format.md` (+ démo `radius`),
  `2.layouts/1.config-provider.md` : ligne `QFileFormat` dans le tableau `radius: true`,
  et `QFileFormat` ajouté à la scène démo du config-provider.
- Vérif : `bun test packages/ui/lib` → **976 pass / 0 fail** ; dans le navigateur intégré la
  pastille de la démo config-provider passe de `M8 2 … a2` (défaut) à `M14 2 … a8` (radius `md`
  hérité du provider) — mesuré sur le `d` du SVG ; captures radius none→lg + scène
  config-provider. Dev arrêté.

## QMap — audit et correctifs (2026-12-31)

Demande owner : « maintenant pour q-map audit et corrige les anomalies ».

1. **Tuiles raster vides en `provider="openstreetmap"` (et repli sans clé)** : `QMap` passait
   `tiles: ""` (default) et `map.ts` faisait `input.tiles ?? OSM_TILES` → `"" ?? …` = `""`,
   d'où un style `{ tiles: [""], attribution: "" }` : **aucune tuile, aucune attribution**.
   → helper `tileSource(value, fallback)` (chaîne vide/blanche = absent) pour `osmStyle` dans
   `mapOptionsOf` et `maplibreStyle`.
2. **`dark` jamais appliqué / contrôles éteints** : `dark?: boolean` et `navigation?: boolean|string`
   etc. sans `default` → Vue les castait en `false` → `props.dark ?? documentDark` toujours
   `false` (styles en clair sur thème sombre) et `navigationControl/geolocateControl: false`
   passés au SDK (aucun contrôle). → `withDefaults` : `dark: undefined`, `terrain: undefined`,
   `navigation: undefined`, `geolocate: undefined`, `scale: undefined`, `fullscreen: undefined`.
3. **Style OSM recréé à chaque zoom** : `styleForProvider` lisait `engineOptions`, qui dépend
   de `center` / `zoom` → nouvel objet de style → `setStyle()` (rechargement des tuiles) à
   chaque zoom. → computed dédié `osmRasterStyle` (ne dépend que de `tiles`/`attribution`).
4. **Raster rechargé au basculement clair/sombre** : le watcher `[styleForProvider, isDark]`
   rappelait `setStyle` pour le raster (carte claire fixe, variante DARK inexistante) →
   `nextDark = raster ? appliedDark : dark`.
5. **`stage` retiré de `MAP_STYLE_KEYS`** : absent de `MapStyle` du SDK v4 → passait en ID
   brut inconnu, carte vide. (Doc maptiler + index mises à jour.)
6. **Attribution MapLibre illisible** : héritait de `--foreground` (quasi blanc en sombre) sur
   fond blanc translucide → CSS `.q-map .maplibregl-ctrl-attrib` forcé `#333` sur
   `rgb(255 255 255 / .75)`, liens inclus, bouton « i » sans filtre.
7. **`component-props` inexistant dans la doc** : `:component-props="{ QMap: { apiKey } }"`
   → `:theme="{ componentProps: { QMap: { apiKey } } }"` (index + maptiler).
8. **Tokens de couleur des marques** : `mark.color` ne reconnaissait que `COLOR_TOKENS` de
   q-chart → `secondary`/`accent` passaient comme couleur CSS invalide. `MARK_TOKENS =
   [...COLOR_TOKENS, ...TOKEN_COLORS]`.
9. **Libellés i18n** : `label` par défaut `"Carte"` (fr en dur) → `""` + `useConfigLang()`
   (`Map` / `Carte`, `Loading the map…` / `Chargement de la carte…`).
10. **Type `provider`** élargi à `QMapProviderInput` (les alias `osm`, `map-libre`… étaient
    refusés par le type) ; warning « fournisseur inconnu » complété avec `maplibre`.

Tests : `map.test.ts` +5 (stage absent, tuiles vides, source personnalisée),
`booleanProps.test.ts` (3) ; suite **984 pass / 0 fail**. Vérifs navigateur : carte sombre
avec contrôles (`Streets Dark`), OSM avec tuiles + attribution lisible, MapLibre 2 groupes de
contrôles, changement de style `dataviz` → `Dataviz Dark`.

### QMap : type `map-style` aligné sur la doc — 2026-12-31 19:2x

`mapStyle?: string` refusait l'objet de style pourtant documenté (« a style object » —
`04.maplibre.md`) → `string | Record<string, any>`. Suite 984 pass. Vérif mobile 390 :
`doc 414 ≤ vw 419`, 2 groupes de contrôles, overlay retiré. Dev arrêté.

## QMap : styles gratuits OpenFreeMap + CARTO en noms courts (2027-01-01 00:2x)

Demande owner : « ya til d'autres map gratuite bien beau » → liste proposée (OpenFreeMap,
CARTO) puis « vas y et mets a jour la doc avec carto et openfreemap ».

- **`lib/map.ts`** : `MAPLIBRE_FREE_STYLES` (liberty | bright | positron → OpenFreeMap
  `https://tiles.openfreemap.org/styles/<id>` ; voyager | carto-positron | dark-matter →
  `https://basemaps.cartocdn.com/gl/<id>-gl-style/style.json`), `MAPLIBRE_FREE_ALIASES`
  (dark, darkmatter → dark-matter ; carto → carto-positron), `MAPLIBRE_DARK_STYLE` =
  dark-matter, `freeMaplibreStyle(key, dark)`. `maplibreStyle()` résout ces noms **avant**
  le repli URL → `known: true`, plus d'avertissement.
- **Mode sombre** : OpenFreeMap n'a QUE des styles clairs → `dark: true` bascule
  positron/liberty/bright sur `dark-matter` (sinon carte claire illisible en sombre).
  `QMapOptionsInput.dark` ajouté ; `QMap.vue` passe `dark: isDark.value` à
  `maplibreOptionsOf` ET le moteur MapLibre transmet `dark` à `setStyle`
  (`mapMaplibre.ts` : `maplibreStyle({ style, dark })`).
- **Démo** `free-styles` dans `DnaxDemoMap.vue` (5 boutons + carte `:dark="false"` pour
  montrer le style clair tel quel dans une doc sombre).
- **Doc** : `6.maps/04.maplibre.md` nouvelle section « Free styles — OpenFreeMap & CARTO »
  (table + démo + dark mode + attribution CARTO) ; `6.maps/index.md` : provider maplibre
  mentionne les two catalogues ; JSDoc de `mapStyle` dans QMap.vue.
- **Tests** : 6 nouveaux dans `map.test.ts` (noms courts, dark, alias, inconnu inchangé,
  maplibreOptionsOf dark, URLs https). Suite **990 pass / 0 fail**.
- **Vérif** : dev 2009, page /docs/maps/maplibre 200 ; dans le navigateur la carte de la
  démo charge `sources: ne2_shaded, openmaptiles` (positron) et dark-matter → `protomaps`
  (`Dark Matter (Protomaps)`), attribution « MapLibre | © OpenStreetMap contributors ©
  CARTO » lisible (#333 sur blanc 75%). ⚠️ l'émulation mobile iab n'a pas repris effet dans
  cette session (innerWidth reste 1547 malgré `viewport 390 844 --mobile`) — non revérifié
  en 390. Dev arrêté.

## QMap — marqueurs stylés : icône Iconify, image, formes (2027-01-01 00:3x–01:0x)

Demande owner : « pour les marker je veux des markers bien beaux et stylés et une API qui
nous permet d'ajouter des icons facilement, soit de Iconify, soit une image qu'on a, soit un
lien d'image URL ».

- **Nouveau `packages/ui/lib/mapMarker.ts`** (pur + 2 fonctions DOM) : `markerShapeOf`
  (`pin` défaut | `dot` | `square` | `avatar`), `markerSizeOf` (36 px, borne 16–96),
  `markerHeight` (épingle = 1,3125 × largeur), `markerAnchor` (pointe / centre),
  `markerPopupOffset`, `looksLikeImageSource`, `safeImageUrl` (https/http, blob:, data:image,
  chemins relatifs ; javascript:/vbscript:/data:text refusés), `markerImageOf`,
  `markerIconNameOf` (préfixe `lucide:` implicite), `markerBadgeOf` (4 car. max),
  `synchronousIcon` (getIcon + buildIcon + replaceIDs), `loadMarkerIcon` (loadIcon API),
  `markerIconMarkup`, `markerMarkup` (chaîne HTML), `createMarkerElement` (DOM) et
  `hydrateMarkerIcon` (remplit la tête dès que l'icône distante arrive).
- **Nouvelles clés de marque** (QMapMark) : `icon` (nom Iconify ou URL), `image`, `shape`,
  `size`, `badge`, `pulse`. `QMAP_MARK_SHAPES` / `isMapMarkShape` exportés.
- **Couleurs** : `MapEngineInput.color` → `colors()` qui renvoie `{ bg, fg }` — un token
  reste une variable CSS (`var(--primary)`, `var(--primary-foreground)`) pour suivre le
  thème sans reconstruire ; une couleur libre est normalisée + `contrastText`.
- **Moteurs** : `buildMapLibreMarks` pose `element` + `anchor` (mapMarker) et un décalage de
  bulle **vertical** `[0, -clearance]` (un rayon numérique faisait partir la bulle sur le
  côté : anchor-left/right). `mapLeaflet` : `divIcon` autour du même élément, tailles et
  ancres calculées ; ancien `pinIcon` SVG monochrome supprimé.
- **CSS** (bloc « Marqueurs stylés » avant le bloc Leaflet) : 4 formes, tête (icône/image/
  badge), point par défaut `:empty::after`, halo pulsant (+ prefers-reduced-motion), hover
  `scale(1.08)` sur `.q-map__marker-inner` (jamais de `position`/`transform` sur la racine :
  MapLibre y pose son transform).
- **2 pièges corrigés en vérifiant** :
  1. **Leaflet met `z-index: 200` sur tout `svg`** (`.leaflet-map-pane svg`) → la silhouette
     de l'épingle passait AU-DESSUS de la tête (icône/image/point invisibles). Correctif :
     `.q-map .q-map__marker-shape { z-index: 0 }` + `.q-map .q-map__marker-head { z-index: 1 }`.
  2. La tête vide (marqueur sans icône/image/badge) était un trou → point plein par défaut
     (`.q-map__marker-head:empty::after`).
- **Démo** `styled` (`DnaxDemoMap.vue`, centre `[2.33, 48.859]`, zoom 12.4) : 6 marqueurs
  (icône lucide:star 40 px, icône + chart-3, image data-URI, avatar photo URL, pastille
  badge 3, carré + pulse). Doc : section **Styled markers** (`6.maps/index.md`) + table des
  clés + `03.leaflet.md`.
- **Tests** : `mapMarker.test.ts` (21), 8 contrats dans `styleTokens.test.ts` (classes CSS,
  z-index, reduced-motion, moteurs) ; suite **1020 pass / 0 fail**. Vérif navigateur : 10
  marqueurs stylés sur /docs/maps, rendu des 4 formes + icône + point par défaut en Leaflet,
  bulle au-dessus du marqueur. Dev arrêté.

## Hauteur des contrôles — un seul token pour bouton et champs (2027-01-01 11:2x)

Demande owner : « en mode défaut il doit avoir la même taille, pareil pour les boutons, et en
mode dense tous les champs doivent avoir la même taille — q-select etc. ».

- **Tokens dans `:root`** : `--q-control-h: 36px` et `--q-control-h-dense: 30px`.
  `.q-btn` / `.q-btn--md` → `--q-btn-h: var(--q-control-h)` ; `.q-btn--dense` / `--sm` →
  `var(--q-control-h-dense)`. `.q-field__control` → `min-height: var(--q-control-h)`,
  `.q-field--dense .q-field__control` → `var(--q-control-h-dense)`.
- La base d'un champ était **40 px** (bouton 36) et dense **32** (bouton 30) : 4 px d'écart.
  Tous les champs composites passent par `.q-field__control` (`q-input`, `q-select`,
  `q-autocomplete`, `q-date-picker`, `q-country-picker`, `q-input-tag`, `q-input-currency`,
  `q-input-password`, `q-input-chat`, `q-datetime-picker`) → ils suivent automatiquement.
- **Champs retouchés en direct** : `.q-input .q-field__native` height `calc(v - 2px)`
  (34 px) ; `.q-field--dense.q-input .q-field__native` + `.q-field--dense .q-input .q-field__native`
  → 28 px (⚠️ `q-input` et `q-field--dense` sont sur le MÊME élément : écrire le composé
  `.q-field--dense.q-input`, pas seulement le descendant) ; textarea paddings 7/5 px ;
  `.q-field--label-inside` = `calc(--q-control-h + 12)` (48) et filled +16 (52), dense
  +10/44 → 40 et 44→40 ; `.q-input-tag__control` padding 4 px (dense 2) ; `QInputChat`
  (`--q-input-chat-field-height` = control−2, padding 7, dense 4) ; `QInputOtp` boxes
  `var(--q-control-h)` (36), sm = dense token (30), lg 48, + règle dense.
- **Vérif navigateur (2026-01-01)** : `bun test packages/ui/lib` → **1024 pass** (+4
  contrats `styleTokens.test.ts` : tokens présents, bouton/champ sur la même variable, plus
  de 40/38/32 px en dur, champs composites alignés). Mesures live 1440 : `q-input` 36,
  bouton md 36, sm 30, lg 48, xl 56 ; `q-select` / `q-autocomplete` /**dense** 30,
  label-inside 48/52 ; `q-input-tag` dense 30 ; otp 36. ⚠️ Le navigateur intégré avait un
  « minimum font size » (~24,6 px) qui étirait les champs à contenu texte (q-select 46 px) :
  artefact de l'état du navigateur (un `div` avec `font-size:14px` inline calculait 24,6 px),
  pas du CSS. Dev arrêté.
- **Docs** : `btn.md` (table explicite des hauteurs + échelle partagée), `input.md`
  (paragraphe « une hauteur pour tous les champs », override des deux tokens).

## label-inside : même hauteur que les autres champs (2027-01-01 11:50)

Owner : « et label inside ? avec les autres champs ».

- `label-inside` surbaute de **+12 px** (48 px) et **+16 px** en `filled` (52), dense +10/+14
  (40 / 44) : un champ à label flottant ne s'alignait donc plus sur les autres.
- **Nouvelle variable `--q-field-content-h`** (hauteur de *contenu*, hors bordure) posée sur
  `.q-field__control` = `calc(var(--q-control-h) - 2px)` (34) et dense
  `calc(var(--q-control-h-dense) - 2px)` (28). `.q-input .q-field__native` et
  `textarea.q-field__native` lisent cette variable (plus de `calc(--q-control-h - 2px)` en dur
  ni de règle dense dédiée au natif).
- **`label-inside`** : `min-height` redevenu `var(--q-control-h)` / dense — le label flottant
  ne consomme pas de hauteur (sur la bordure en outlined). En **filled** le label occupe le
  haut du fond : `padding-top: 12px` (dense 9) et `--q-field-content-h: calc(v - 14px)`
  (dense `- 12px`), label réduit (10 px, dense 9) à `top: 2px` (dense 1) → contrôle = 36 / 30.
- **QInputChat** : `label-inside + filled` → `--q-input-chat-field-height` = control−14
  (dense −12), padding top 12/9, `--q-input-chat-field-padding: 0`.
- **QInputTextarea** : `label-inside + filled` → padding top 12 / bottom 2 (dense 9/1),
  natif sans padding vertical.
- **Contrats** mis à jour dans `styleTokens.test.ts` (label-inside lit `--q-control-h`,
  filled pose `--q-field-content-h: calc(var(--q-control-h) - 14px)`, natif lit
  `var(--q-field-content-h)`). Suite **1024 pass**.
- **Mesures** (navigateur intégré, même passe) : `default` 39 = `label-inside` 39 ;
  `dense` 33 = `dense+label-inside` 33 ; `label-inside+filled` 39. ⚠️ Les valeurs absolues
  sont gonflées par un **facteur de police/bordure** du navigateur intégré dans cet état
  (un `div` en `font-size:14px` calculait 26,5 px, un `border:1px` → 2,94 px) : seule la
  comparaison relative est fiable. `q-select`, `q-date-picker` li : 36/36.

### Champs : le `line-height` de la page faussait la hauteur (2026-01-01 12:0x)

Question owner : « ya pas d'anomalie j'espère ? » → audit trouvé **un résidu** : `.q-field__control`
n'avait pas de `line-height` → les textes internes (`.q-select__display` des select/date-picker,
`.q-field__prefix`/`__suffix`) héritaient de celui de la page. Dans la doc (1,75), une ligne à
14 px fait **24,5 px** → en `filled` + `label-inside` (zone de contenu 22 px) le champ
regrandissait (~38 px). → `line-height: 1.25` sur `.q-field__control` (17,5 px à 14 px).
Contrat ajouté dans `styleTokens.test.ts`. Suite **1025 pass / 0 fail**.
⚠️ Le navigateur intégré reste en état « police/bordure gonflées » (14 px → 26,5 px, 1 px →
2,94 px) : seules les mesures **relatives** sont exploitables (ratio line-height 1,25 confirmé,
`label-inside` = `def`, `dense+li` = `dense`, `filled+li` = 36 dans l'état non gonflé vu avant).
Toutes les pages `/docs/components/*` → 200, 0 erreur dans le log. Dev arrêté.

## Landing : les 3 cartes « Quick start » colorées par Shiki (2027-01-01 12:4x)

Owner : « ce n'est pas coloré les syntaxes, tu peux utiliser shiki » (capture de la section
« Three lines and you're in »).

- **Cause** : `LandingQuickstart.vue` rendait `<pre><code>{{ step.code }}</code></pre>` en
  texte brut — la doc (MDC/docd) est colorée par Shiki, mais pas ces 3 cartes.
- **Correctif** : `useAsyncData("landing-quickstart-code", …)` → `codeToHtml(step.code, { lang,
  themes: { light: "github-light", dark: "github-dark" }, defaultColor: false })` dans
  `shiki` (import dynamique côté serveur → HTML coloré **au SSR**, aucun Shiki exécuté dans le
  navigateur pour cette section). Langages : `bash` (Terminal), `ts` (nuxt.config.ts), `vue`
  (app.vue). Rendu via `v-html="blocks[index]"` (HTML échappé par Shiki) avec repli
  `<pre><code>{{ step.code }}</code></pre>` tant que le bloc n'est pas prêt.
- **CSS** (`docui/app/assets/css/main.css`, bloc `.landing-code`) : `--shiki-light` /
  `--shiki-dark` sur chaque jeton, bascule via `html.dark` ; `pre.shiki` transparent (la
  surface reste celle de la carte), `p-4`, 13px, `line-height 1.625` ; `.line { display: inline }`.
- **Vérif** : HTML SSR de `/` contient 3 `pre.shiki.shiki-themes github-light github-dark` +
  7 `.line` ; en sombre un jeton → `rgb(225,228,232)` (`--shiki-dark`), en clair
  `rgb(36,41,46)` (`--shiki-light`) ; `bun test docui/tests` 6 pass ; aucun avertissement
  Shiki/hydratation dans le log dev. `docWidth ≤ innerWidth` (1662 ≤ 1668).
  ⚠️ L'émulation mobile de `alma iab` ne reprend pas effet (innerWidth bloqué), pas de
  vérif 390 — la grille est `grid-cols-1` et le code déjà en `overflow-x-auto`. Dev arrêté.

## Landing : réduction de la page sous « Why Dnax UI » (2027-01-01 12:47)

Owner : « Trop d'information sur la page accueil, merci de réduire après la section "Why Dnax UI —
The API you know, built the modern way" ».

Mesuré avant : page **8794 px** ; après « Why Dnax UI » **4173 px** (47 %) —
Documentation 1091, Plugins 1282, Quick start 910, Footer/CTA 890.

- **Section Documentation supprimée** (`::landing-families` retirée de `content/index.md`,
  `LandingFamilies.vue` supprimé) : 9 cartes-liens redondantes avec la sidebar des docs —
  **−1091 px**.
- **`LandingPlugins.vue` compacté** : la grille de 10 cartes (icône + nom + description) devient
  une **rangée de pastilles** (icône + nom, `rounded-full`), une seule ligne, plus de colonne
  descriptive (le détail reste sur la page de chaque plugin) ; section centrée — 1282 → **631 px**.
- **`LandingFooter.vue` compacté** : les 3 colonnes de liens (12 entrées) deviennent une seule
  rangée de 5 liens dans la barre de pied de page à côté du copyright — 890 → **508 px**.
- **Résultat** : page **8794 → 6672 px**, et sous « Why Dnax UI » **4173 → 2049 px (−51 %)**.
  Sections restantes : hero, iso, stats, showcase, features, plugins, quickstart, footer.
- Vérifs : `bun test docui/tests` 6 pass, `bun test packages/ui/lib` 1025 pass ; SSR de `/` → 8
  sections, « Find your way around » absent, 10 pastilles de plugins, 6 `pre.shiki` ; log dev 0
  erreur. ⚠️ Les captures `alma iab` sont sorties **noires** à partir de ce moment :
  `document.visibilityState === 'hidden'` (un autre navigateur intégré, localhost:3001, est au
  premier plan) — la page n'est plus peinte. Aucun rendu mobile/desktop vérifié à l'écran pour
  ce lot. Dev arrêté.

## QHeatmap : les configs bklit portées dans notre API (2027-01-01 13:0x)

Owner : « Je veux des heatmap de ce genre et avec les config de https://bklit.com/docs/components/heatmap-chart
adapté à la nôtre » (3 captures : grille annuelle, cases arrondies, légende Less→More, palette yellow
et violet).

- **Palettes** (`lib/heatmap.ts`) : `HEATMAP_COLOR_THEMES` gagne `yellow` (`#6d6137 #a08735 #caa82c #f5c910`)
  et `violet` (`#363a67 #424690 #5254c5 #625ff8`) — valeurs **échantillonnées sur les captures**.
- **Nouvelles props QHeatmap** (kebab-case, adaptées de bklit) : `level-colors` (5 niveaux
  `[vide, 1…4]`, prioritaire sur `minimum-color`/`active-colors`), `gap`, `cell-size`,
  `corner-radius`, `tick-filter` (`odd|even|all`), `label-format` (`full|initial`),
  `row-opacity` (nombre ou tableau de 7), `inactive-opacity` (atténuation au survol, défaut 1),
  `legend-variant` (`swatches|gradient`), `animate` (vague d'apparition, défaut true).
- **Logique pure** : `heatmapPalette` accepte `levelColors` ; `heatmapWeekdayLabels(locale,
  firstDayOfWeek, tickFilter, labelFormat)` (l'ancien booléen `everyOther` reste accepté) ;
  `weekdayNarrowNames()` ajouté dans `lib/dateI18n.ts` pour les initiales.
- **CSS** : `--q-heatmap-empty` sombre passé de 0.08 à **0.12** (lisibilité de référence) ;
  `.q-heatmap__gradient` (5 cases + 4 gouttières) ; opacité de ligne en **variable**
  `--q-heatmap-row-opacity` (jamais en `opacity` inline, sinon le survol ne peut pas la
  multiplier) ; `:has(.q-heatmap__cell:hover) .q-heatmap__cell:not(:hover)` multiplie
  `row × inactive` ; `@keyframes q-heatmap-in` en `backwards` (fill final écraserait le survol),
  coupé par `prefers-reduced-motion`.
- **Docs** : `4.components/heatmap.md` — thèmes yellow/violet, section **bklit-style options**,
  tableau des props complété, ligne weekday labels. Démo `DnaxDemoHeatmap` : `demo="scales"`
  + les 5 thèmes → 7.
- Vérifs : `bun test packages/ui/lib` → **1035 pass / 0 fail** (dont 6 tests nouveaux sur
  levelColors/tickFilter/labelFormat + 4 contrats CSS). Mesuré dans le navigateur intégré
  (DOM, onglet en arrière-plan → captures noires) : thèmes yellow/violet rendus aux bonnes
  couleurs, `corner-radius: 3`, `gap: 3`, `tick-filter="even"` + `label-format="initial"` →
  `M|W|F|S`, dégradé 67 px (5×11 + 4×3), `row-opacity` → 106 cases à 0.35 (2 lignes × 53),
  `scrollWidth 413 ≤ 419`. ⚠️ Le survol (`:has`) et l'animation n'ont pas pu être vus à
  l'écran : la règle CSS est chargée, `document.visibilityState` reste `hidden` (un autre
  onglet est au premier plan). Dev arrêté.

## QChoropleth — carte choroplèthe SVG, GeoJSON ou TopoJSON (2027-01-01 13:1x)

Owner : « avec ça aussi (bklit choropleth-chart) couplé à topojson ou on peut mettre nous-même les countries ».

- **Nouveau composant `QChoropleth.vue`** (SVG pur → rendu **SSR**), logique pure dans
  `lib/choropleth.ts` (aucune dépendance : TopoJSON décodé à la main).
- **Données** : `FeatureCollection` GeoJSON, **topologie TopoJSON** (`object` choisit l'objet ;
  décodage des arcs quantifiés `transform`, index négatif = arc inversé, jonction sautée) ou
  tableau de features. `Polygon` / `MultiPolygon` seulement.
- **Valeurs** : table `values` (clé = `properties[name-key]`, défaut `name`) ou propriété
  `value-key` des features. Seuils par défaut = **min positif + bornes de quartiles**
  (`quantile(i/4)`) — ⚠️ pas `quantile(1/4)` en premier : ça envoyait 25 % des régions
  valorisées dans la couleur « vide ». `thresholds` pour les fixer.
- **Couleurs** : même échelle que `QHeatmap` (`colorTheme`, `levelColors`, `minimumColor`) ;
  `--q-choropleth-empty` en variable (0.12 en sombre). La couleur d'une région passe par un
  **style inline** (`fill: …`), pas l'attribut `fill` : une règle de classe l'emporterait.
- **Projection** : Mercator maison (lat bornée ±85.05°), `fitProjection` ajuste l'emprise au
  cadre − `margin` ; `center` / `scale` imposés possibles. `geometryPath` : un sous-chemin par
  anneau, `fill-rule: evenodd` (trous = lacs/enclaves).
- **Antiméridien** : un anneau qui saute de ±180° (Russie, Fidji, Antarctique) est **déroulé**
  (`unwrapRingLongitudes`) puis **recoupé au fuseau** (Sutherland–Hodgman, `clipRingLongitude`)
  pour des décalages −360/0/+360 — sinon une traînée horizontale traverse la carte.
  `ringCrossesAntimeridian` détecte le cas.
- **Interactions** : infobulle (`#tooltip` slot), `faded-opacity` au survol des autres régions,
  `@select { feature, key, name, value, level }`, `zoom` (molette + glisser, `zoom-min/max`),
  `click-to-zoom` (vol vers la boîte de la région, second clic ou **Échap** = retour),
  `graticule` (`step`), `markers` (`circle|triangle|square|diamond|pin`, `size` en unités du
  viewBox, `pulse`, `show-label`), `legend` swatches, `loading`, `animate`.
- **Démo docui** : `DnaxDemoChoropleth.vue` (`world` = `~/assets/geo/world-110m.json` importé
  statiquement — ⚠️ un `useFetch("/geo/…")` dans `public/` renvoyait 404 en SSR ; `custom` =
  FeatureCollection écrite à la main ; `markers`). Doc `4.components/choropleth.md` ; compteur
  landing **162** composants.
- **Vérifs** : `bun test packages/ui/lib` → **1080 pass / 0 fail** (42 tests choropleth + 3
  contrats CSS) ; `bun test docui/tests` 6 pass ; `bun run build` docui OK (llms.txt contient la
  page). Rendu contrôlé en convertissant les `<svg>` du SSR par `rsvg-convert` (l'onglet
  `alma iab` reste `visibilityState: hidden` → captures noires) : traînées d'antiméridien
  disparues, 4 niveaux répartis, marqueurs visibles. Zoom molette mesuré (scale 1.15), clic-zoom
  mesuré (scale 8 puis Échap → retour), `scrollWidth 413 ≤ 419`. Dev arrêté.

## QGlobe — globe orthographique + carte plate (2027-01-01 13:3x)

Owner : « avec ça aussi (bklit globe-chart) » — après `QChoropleth`.

- **Nouveau composant `QGlobe.vue`** (SVG pur, rendu **SSR**), logique pure dans
  `lib/globe.ts` (~22 branches, 26 tests). Mêmes entrées que `QChoropleth` : GeoJSON,
  TopoJSON (`object`) ou tableau de features — `lib/choropleth.ts` réutilisé (décodage des
  arcs, palettes, seuils, `featureKeyOf`/`featureNameOf`/`featureValueOf`).
- **Projection orthographique** : `globeVector(lon, lat, center)` → sphère unité, visible
  si `z ≥ 0`. **Découpe à l'horizon** : anneaux rééchantillonnés (arc max 4°), coupés au
  changement de signe de `z` (dichotomie sur l'arc de grand cercle), morceau refermé par un
  arc de limbe (`A` SVG au rayon du globe). ⚠️ Réécrit une fois : la fusion fin/début dupliquait
  un morceau lorsque l'anneau revient par le début de la liste.
- **Vue plate** : 4 projections — `equirectangular` (défaut), `naturalEarth`, `equalEarth`,
  `mercator` (latitude bornée ±85.05° pour Mercator seulement ; ⚠️ `normalizeLon` replit 180
  en −180 → sur la carte plate on **borne** la longitude, sinon le bord droit du monde disparaît).
  `flatFit` projette l'outline du monde dans le cadre − marge.
- **Props** (kebab-case, adaptées de bklit) : `view` (`globe|flat`, contrôlable via
  `@update:view`), `flat-projection`, `rotate` (centre `[lon, lat]`), `draggable`,
  `auto-rotate` (deg/s), `globe-size` (0.9), `globe-offset`, `aspect-ratio`, `zoom` (molette
  **coopérative** : Ctrl/⌘ ou déjà zoomé), `zoom-min/max`, `click-to-zoom` (vol vers la région,
  Échap → retour), `graticule` (`step`), `markers` (`{ coordinates, label, value, size, color,
  pulse, showLabel }`), `view-toggle` (sélecteur Globe / Carte), `zoom-controls` (+/−/reset),
  `transition-duration`, `tooltip`, `show-color-indicator`, `loading`, `aria-label`.
  Plus `color-theme`/`level-colors`/`minimum-color`/`thresholds`/`fill`/`stroke`/`stroke-width`/
  `faded-opacity`/`name-key`/`value-key` — identiques à `QChoropleth`.
- **CSS** : bloc `.q-globe*` (sphère, régions, graticule, marqueurs, surimpressions toggle/zoom,
  infobulle, légende) + `.q-globe-fade-*` (Transition Vue globe ↔ carte). `--q-globe-transition`,
  `--q-globe-faded-opacity`, `--q-globe-stroke`, `--q-globe-empty` (0.12 en sombre).
- **Démo docui** : `DnaxDemoGlobe.vue` (`globe`, `morph`, `flat`, `markers`) ; doc
  `4.components/globe.md` ; compteur landing **163** ; barrel : `QGlobe` (163 composants) +
  exports `lib/globe` (28 fonctions, 7 types).
- **Vérifs** : `bun test packages/ui/lib` → **1109 pass / 0 fail** (26 globe + 3 contrats CSS) ;
  `bun test docui/tests` 6 pass ; `bun run build` OK (57,8 s) ; llms.txt contient la page.
  Rendu contrôlé par `rsvg-convert` des `<svg>` SSR (captures `alma iab` noires, onglet en
  arrière-plan) : globe (limbe propre, aucun débord), carte naturalEarth, marqueurs (5 visibles
  + Tokyo masqué sur la face cachée). Mesuré dans le DOM : 4 démos à 177 régions / 4 niveaux,
  `view-toggle` bascule bien en `--flat` (177 chemins), zoom bouton → `scale(1.5)`, glisser →
  centre −10° → −23,6°, `scrollWidth ≤ innerWidth`. Dev arrêté.

## QTrace + QTraceQueue — famille Trace et file de tâches d'agent (AI Elements) — 2027-01-01

Port de `Trace` (shadcn-svelte) et du pattern **Queue** (`/docs/ai-elements/queue`) demandés par
l'owner : « je veux ca aussi https://shadcn-svelte.com/docs/ai-elements/queue ».
`tag: decisions` — `namespace: dnax.ui` — `filename: packages/ui/components/QTrace.vue` (et sœurs).

- **Famille (8 composants)** : `QTrace` (racine, colonne gap 8px, style aussi les liens qui
  enveloppent une ligne) · `QTraceLine` (`<span>`, **pas** de tabindex ; `status` → `data-status`
  running | error | pending) · `QTraceIcon` (slot décoratif `aria-hidden`, normalise l'icône à
  16 px) · `QTraceTitle` (tronqué, scintille quand la ligne court) · `QTraceDescription` (texte
  secondaire, chiffres tabulaires, ne se tronque pas) · `QTraceCollapsible` (+ `Trigger`,
  `Content`). Noms de classes : `.q-trace*` → `main.css` (bloc en fin de feuille).
- **QTraceQueue** (pattern, pas un composant shadcn d'origine) : `todos` (`{ content, status?:
  pending|in_progress|completed, description? }` ou simple chaîne), `streaming`, `texts`,
  `default-open` (true). Deux sections `QTraceCollapsible` — « à faire » = tout ce qui n'est pas
  terminé (in_progress compris), « terminées » ; section vide non rendue. Tâche avec
  `description` → ligne repliable ; sans → simple ligne. `running` uniquement si `streaming`
  (`traceTodoLineStatus`).
- **Logique pure** `packages/ui/lib/trace.ts` (17 tests dans `lib/trace.test.ts`, dont les
  contrats CSS) : `normalizeTodos`, `splitTodos`, `traceTodoLineStatus`, `traceTodoIcon`,
  `TRACE_TODO_ICONS` / `TRACE_SECTION_ICONS`, `TRACE_QUEUE_I18N` (en `{n} to do` / `{n} completed`
  ; fr `{n} à faire` / `{n} terminé` accordé en `terminés` au pluriel), `traceQueueTexts`,
  `traceCountLabel`. Exportés par le barrel (bloc manuel) + types.
- **Icônes** ajoutées à `lib/icons.ts` : `circle`, `circleDot`, `listTodo`, `listChecks` ;
  `bun scripts/gen-icon-set.ts --out ./lib/iconSet.ts --src ./components --src ./lib` →
  90 icônes + 4 alias.
- **Shimmer** : CSS pur (`background-clip: text` + balayage `q-trace-shimmer` 2s), coupé sous
  `prefers-reduced-motion` (le titre reprend `currentColor`).
- **Docs / démos** : `docui/content/docs/4.components/trace.md` (famille, 5 démos) +
  `queue.md` (pattern, 2 démos) ; `DnaxDemoTrace.vue` (`basic|status|description|collapsible|link`),
  `DnaxDemoQueue.vue` (`queue|streaming`, rejeu automatique au montage en streaming).
  llms.txt est **généré** par nuxt-llms depuis content/dev : `/llms.txt` sert déjà Trace et Queue
  (pas de fichier à éditer à la main dans ce dépôt).
- **Vérifs** (sans navigateur, règle projet) : `bun test packages/ui/lib` → **1126 pass / 0 fail** ;
  SFC compilés via `@vue/compiler-sfc` (11 fichiers OK) ; docui dev : `/docs/components/trace` et
  `/docs/components/queue` 200, démos rendues au SSR (`q-trace__line` ×32, `data-status` running /
  error / pending, `3 to do` / `1 completed`), ids ARIA uniques (`useId()`), CSS servi contient
  `.q-trace__*` + `q-trace-shimmer`, 0 erreur dans le log dev. Dev arrêté.

## QBtnDropdown flip par défaut — 2027-01-02

`tag: decision` — `namespace: dnax.ui` — `filename: packages/ui/components/QBtnDropdown.vue`

`QBtnDropdown` doit se comporter comme `QBtnActions` : `flip: true` dans `withDefaults` + mesure de la
hauteur réelle du panneau via `scrollHeight` dans `placePanel()`. Sans les deux, un `q-btn-dropdown`
ouvert près du bord bas de la fenêtre (composer de Sky) s'ouvre vers le bas et se retrouve tronqué à
quelques pixels au lieu de passer au-dessus.

## Docui — sidebar en deux sections : Components (Basic) et Components (AI) — 2027-01-02

Demande : « dans la sidebar components mets components(basic) components (AI) et fait switcher tous
les components AI labas comme section rail, bubble chat etc ». `tag: decisions` — `namespace: dnax.ui`.

- **Structure** : `docui/content/docs/` → `4.components` (title `Components (Basic)`, icon
  `lucide:component`), nouveau `5.components-ai` (title `Components (AI)`, icon `lucide:sparkles`) ;
  renumérotation des suivants : `6.charts`, `7.maps`, `8.plugins`, `9.directives` (URLs inchangées en
  dehors des pages déplacées : le préfixe numérique est retiré du slug). Titres via `.navigation.yml`
  dans chaque dossier (même convention que `6.charts/.navigation.yml`).
- **Pages déplacées (6)** via `git mv` : `bubble`, `input-chat`, `message-scroller`, `queue`,
  `section-rail`, `trace` → URLs `/docs/components-ai/<slug>` (anciennes `/docs/components/<slug>` → 404).
  Liens croisés mis à jour dans `trace.md` (bubble, queue) et `queue.md` (trace).
- **Basic** reste avec 95 pages ; `llms.txt` (généré) suit automatiquement les nouveaux chemins.
- **Vérifs** (dev sur 2009, `curl`) : sidebar → ordre `Getting Started, Layouts, Styles,
  Components (Basic), Components (AI), Charts, Maps, Plugins, Directives` ; group Basic 95 liens, plus
  les 6 AI ; sur `/docs/components-ai/trace` la section AI (dépliée) liste bubble, input-chat,
  message-scroller, queue, section-rail, trace ; les 6 pages répondent 200 et rendent leurs démos
  (q-bubble, q-trace-queue, q-section-rail) ; `llms.txt` cite les 6 URLs `components-ai/*` ; dev arrêté.

## QPlan — famille Plan des AI components (panelui) — 2027-01-02

Demande : « implemente ca https://panelui.dev/docs/ai-components/plan ». `tag: decisions` —
`namespace: dnax.ui` — `filename: packages/ui/components/QPlan.vue` (12 composants + `lib/plan.ts`).

- **Source** : panelui.dev/docs/ai-components/plan (React Native/Expo) + le source
  `packages/panelui/src/components/plan/index.tsx` du repo `panel-ui/PanelUI` (653 l., lu).
- **Famille (12)** : `QPlan` (carte, contexte : isStreaming, open/setOpen, counts/reportCounts) ·
  `QPlanHeader` (trie ses enfants : QPlanIcon → bord d'attaque, QPlanAction → bord de fuite, le
  reste = colonne titre ; slots `#icon` / `#action` aussi) · `QPlanIcon` · `QPlanTitle` ·
  `QPlanDescription` · `QPlanAction` · `QPlanProgress` (« 2 of 4 », rien sans étapes) ·
  `QPlanTrigger` (aria-expanded + aria-label i18n, chevron 180°) · `QPlanContent` (repli par
  hauteur mesurée, contenu monté) · `QPlanSteps` (role=list, registre réactif + comptage) ·
  `QPlanStep` (status pending|active|done|skipped, `meta` chip mono, `description`, `last`) ·
  `QPlanFooter` (`layout` stretch|end). Classes `.q-plan*` en fin de `main.css`.
- **Statuts** : pending = anneau creux ; active = anneau 2px + point ; done = disque + coche,
  connecteur rempli (`--primary`) ; skipped = anneau pointillé + titre barré. `done` ET `skipped`
  comptent comme « réglées » (`isPlanStepSettled` / `countPlanSteps`).
- **Shimmer** : `q-plan__shimmer` (keyframes `q-shimmer`, background-clip: text) appliqué par
  QPlanTitle / QPlanDescription / la step active seulement si le contenu est du TEXTE simple
  (`isTextNode`) et `is-streaming` ; coupé sous prefers-reduced-motion.
- **i18n** `lib/plan.ts` : `PLAN_I18N` (en `{done} of {total}`, « Collapse plan »/« Expand plan » ;
  fr `2 sur 4`, « Réduire le plan »/« Développer le plan »), `planTexts(lang)`, `planProgressLabel`,
  `normalizePlanStatus` (inconnu → pending), `PLAN_STEP_STATUSES`. Exportés par le barrel.
- **Docs/démo** : `docui/content/docs/5.components-ai/plan.md` (Usage, Composition, 3 démos +
  tables de statuts, Notes, 12 blocs API) ; `DnaxDemoPlan.vue` (`rail | streaming | approval`).
  LandingStats 172 → **184** composants. Barrel régénéré (184 exports).
- **Vérifs** : `bun test packages/ui/lib` → **1148 pass / 0 fail** (22 plan) ; SFC compile (13) ;
  SSR `/docs/components-ai/plan` 200 ; navigateur intégré (alma iab) : 3 démos, `2 of 4`,
  statuts done,done,active,pending, pied stretch 130/130 px, repli 201→0→201 (aria + label
  basculés), replay streaming → titre + description + étape active en shimmer, Approve → 4 of 4
  + « Approved », Revise → retour à 2 of 4, `docW` 391 ≤ 397 (aucun débordement). Dev arrêté.

## QShimmer — Shimmer des AI components (panelui) — 2027-01-02

Demande : « implemente ca https://panelui.dev/docs/ai-components/shimmer ». `tag: decisions` —
`namespace: dnax.ui` — `filename: packages/ui/components/QShimmer.vue` + `lib/shimmer.ts`.

- **Source** : panelui.dev/docs/ai-components/shimmer + `packages/panelui/src/components/shimmer/index.tsx`
  (246 l., repo `panel-ui/PanelUI`) — RN : masked-view + gradient LinearGradient balayé.
- **Web, deux modes** :
  - `as="text"` (défaut) : dégradé base → accent → base découpé aux glyphes (`background-clip: text`,
    `-webkit-text-fill-color: transparent`) et balayé par `animation: q-shimmer-text` (background-position
    100% → 0). **Image de fond = (2 + spread) × la largeur du contenu** (`--q-shimmer-size`),
    demi-bande `50·spread/(2+spread)` % (`--q-shimmer-half`) : au repos et en fin de course la bande est
    entièrement hors cadre → le texte montre toujours la couleur de base (pas de morceau de bande).
  - `as="view"` : `::after` (bande `100% * spread`, masque horizontal dégradé) qui passe au-dessus du
    sous-arbre avec **`backdrop-filter: brightness(var(--q-shimmer-boost))`** → l'éclat ne touche que
    les pixels opaques dessous (≈ masked-view). `--q-shimmer-boost` : 0.55 en clair, **1.75 sous `.dark`**.
- **Props** (miroir panelui) : `as`, `duration` (2000 ms), `spread` (2, borné 0.25–10), `baseColor`,
  `shimmerColor`, `mode` (loop | ping-pong), `once`, `reverse`, `enabled`, `class` (+ `$attrs`).
  Variables CSS : `--q-shimmer-base`, `--q-shimmer-hi`, `--q-shimmer-duration`, `--q-shimmer-spread`,
  `--q-shimmer-boost`. `class` stylise la racine (pas de `text-class-name` séparé : en mode text la
  racine EST le texte).
- **État** en classes : `q-shimmer--text|view`, `--animate`, `--once` (iteration 1), `--reverse`,
  `--ping-pong` ; animation coupée sous prefers-reduced-motion (et `enabled: false` → pas de
  `--animate`, le texte rend la couleur de base).
- **Logique pure** `lib/shimmer.ts` (15 tests `lib/shimmer.test.ts` dont contrats CSS) : `shimmerBandGeometry`,
  `shimmerRun`, `normalizeShimmerDuration`, `normalizeShimmerSpread`, constantes. Exportée par le barrel.
- **Nommage** : keyframes `q-shimmer-text` / `q-shimmer-view` (le `@keyframes q-shimmer` de QPlan reste
  intact — pas de collision) ; classes `.q-shimmer*` en fin de `main.css`.
- **Docs/démo** : `docui/content/docs/5.components-ai/shimmer.md` (5 démos : thinking, view, tuning,
  colors, off) + `DnaxDemoShimmer.vue`. LandingStats → **185** composants. Barrel → 185 exports.
- **Vérifs** : `bun test packages/ui/lib` → **1163 pass / 0 fail** (15 shimmer) ; SFC compile ;
  `/docs/components-ai/shimmer` 200 (dans la sidebar AI et llms.txt) ; **alma iab** : computed du mode
  texte (color transparent, background-clip text, bg-size 400%, animation q-shimmer-text 2s), variantes
  (ping-pong → alternate, reverse → reverse, once → iteration 1, spread 4 → 600%), mode view (::after
  602px, backdrop-filter brightness(1.75), masque linéaire, animation), bouton « Finish the stream » →
  animation none + texte lisible, `docW` 391 ≤ 397 en 390/844. Captures /tmp/shimmer-*.png. Dev arrêté.
- ⚠️ Le test QPlan « reduced-motion » prenait le **dernier** bloc `@media (prefers-reduced-motion)` de
  la feuille : cassé dès qu'un composant ajoute le sien plus bas → corrigé (chercher le bloc qui
  contient `.q-plan__shimmer` avant celui de QShimmer).
- ⚠️ Démo : `q-skeleton` ne suit pas le thème (variante `dark` explicite) → démo view teintée avec
  `color-mix(var(--foreground) 14%, transparent)` ; « Neutral on dark » avec `#3f3f46` était illisible
  sur `#18181b` → passé à `#a1a1aa` / `#ffffff` (démo + doc).

## QTask — Task des AI components (panelui) : une étape d'agent et son détail — 2027-01-02

Demande : « implemente ca AI (https://panelui.dev/docs/ai-components/task) pour affichage des task
terminé en cours etc ». `tag: decisions` — `namespace: dnax.ui` — `filename: packages/ui/components/QTask.vue`.

- **Source** : panelui.dev/docs/ai-components/task + `packages/panelui/src/components/task/index.tsx`
  (329 l., repo `panel-ui/PanelUI`).
- **Famille (5)** : `QTask` (racine : contexte status + open/setOpen ; `data-status` ; défauts
  status `complete`, `default-open` true — les étapes SONT le compte rendu, on ne replie pas) ·
  `QTaskTrigger` (bouton : glyphe du statut, titre tronqué, chevron qui pivote 180°, aria-expanded ;
  `icon` (nom Iconify) remplace le glyphe, slot #icon aussi, slot défaut remplace la ligne) ·
  `QTaskContent` (repli hauteur mesurée, contenu monté, `height: auto` à la fin — même mécanique que
  QPlanContent) · `QTaskItem` (ligne flex wrap) · `QTaskFile` (chip bordé monospace, `icon` ou
  slot #icon avant le nom). Classes `.q-task*` en fin de `main.css`.
- **Statuts** : `pending` (cercle creux, titre estompé), `running` (loupe, titre passé par QShimmer
  → dégradé découpé aux glyphes), `complete` (cercle coché, `--positive`), `error` (triangle d'alerte,
  `--negative`, titre teinté). Correspondance SDK IA dans `lib/task.ts` :
  `input-streaming→pending`, `input-available→running`, `output-available→complete`,
  `output-error→error` (`taskStatusFromPartState`, `taskToolName("tool-x")→"x"`).
- **Logique pure** `lib/task.ts` (16 tests `lib/task.test.ts` dont contrats CSS) : `TASK_STATUSES`,
  `TASK_STATUS_DEFAULT`, `TASK_STATUS_ICONS`, `TASK_PART_STATE_STATUS`, `normalizeTaskStatus`,
  `taskStatusIcon`, `taskStatusFromPartState`, `taskToolName`. Exportée par le barrel.
- **Démos** : `DnaxDemoTask.vue` (`detail | statuses | file-icon | live` — la démo live joue
  pending → running → complete avec Replay). Doc : `5.components-ai/task.md` (4 sections + table des
  statuts + exemple partie d'outil + 5 blocs API). LandingStats → **190** composants ; barrel 190 exports.
- **Vérifs** : `bun test packages/ui/lib` → **1179 pass / 0 fail** ; SFC compile (5 + démo) ; SSR
  `/docs/components-ai/task` 200 ; **alma iab** : 7 tâches rendues, couleurs calculées (complete
  rgb(33,186,69), error rgb(193,0,21), pending estompé), running → `QShimmer` (background-clip text,
  400%, q-shimmer-text), filet 1px + padding 16 + margin 8 + gap 6, chip 1px mono 12px, repli
  50 → 0 → 50 avec `aria-expanded` + chevron `matrix(-1,0,0,-1,0,0)`, démo live pending→running→complete,
  thème clair OK, `docW` 391 ≤ 397. Dev arrêté.
- **Fix tests** : `reducedMotionBlocks()` ajouté dans `shimmer.test.ts`, `plan.test.ts`, `task.test.ts`
  — chercher le bloc `@media (prefers-reduced-motion)` qui contient le sélecteur visé, plus jamais
  `lastIndexOf` (le bloc QTask placé après QShimmer cassait le test shimmer).

## QThinking — ThinkingOrb des AI components (panelui) : orbite en pointillés, six états — 2027-01-02

Demande : « implemente ca (https://panelui.dev/docs/ai-components/thinking-orb) q-thinking state
="working" searching etc ». `tag: decisions` — `namespace: dnax.ui` — `filename:
packages/ui/components/QThinking.vue` + `lib/thinking.ts`.

- **Source** : panelui.dev/docs/ai-components/thinking-orb + `packages/panelui/src/components/
  thinking-orb/index.tsx` (792 l., repo `panel-ui/PanelUI`). Géométrie 3D portée **telle quelle** :
  points sur une sphère, rotation + basculement, projection orthographique ; 6 états, 2 échelles,
  8 niveaux d'encre.
- **API** : `<q-thinking state="working|searching|solving|listening|composing|shaping" size=64
  speed=1 paused color accessibility-label class />`. Défaut `working`, taille 64. `state` inconnu
  → working ; `speed` doit être un nombre fini > 0 ; `size` valide sinon 64. `color` → encre
  (défaut `var(--foreground)`), `accessibility-label` remplace le libellé d'état.
- **Rendu** : un `<span role="img">` de `size × size` avec un SVG `viewBox 0 0 size size` et
  **8 `<path>`** — un par niveau d'encre (fill-opacity (i+0.5)/8), du plus pâle au plus fort = du
  plus loin au plus près (l'ordre EST l'ordre de profondeur, aucun tri). Chaque point = deux
  demi-arcs (`M…a…a…`), jamais un `<Circle>` (un niveau = un nœud). Un point sous `MIN_INK` (0.03)
  n'est pas dessiné ; rayon plancher 0.3 ; rayons sous-linéaires `(size/300)^0.6`.
- **Six états** (`lib/thinking.ts`) : working (orbites inclinées + 3 particules + tracés pâles) ·
  searching (méridien de balayage, ondulation de TAILLE) · solving (quarts de tour en palindrome,
  cycle 2×10×0.42+1.2) · listening (2 ondes, anneaux de latitude) · composing (écharpe sur grand
  cercle + coque Fibonacci 70) · shaping (contour cercle→triangle→carré, morphing par fondu + 96
  échantillons réespacés). Réglages `THINKING_PROFILES[state][sm|md]` : sm ≤ 32 px (moins de points,
  plus gros, plus rapides) — deux dessins distincts, pas une échelle.
- **Animation** : `requestAnimationFrame` dans le composant, horloge cumulée (delta plafonné 48 ms)
  × `profile.speed` × `speed` → changer `speed` ne fait pas sauter l'orbite ; `paused` /
  `prefers-reduced-motion` → `thinkingStillFrame` (temps 2.4) — un orbite figé n'est pas vide.
  L'image initiale (SSR) est cette image fixe.
- **Logique pure** `lib/thinking.ts` : `THINKING_STATES`, `THINKING_LABELS` (en/fr), `THINKING_PROFILES`,
  `normalizeThinking*`, `thinkingProfile`, `thinkingFrame`, `thinkingStillFrame`,
  `thinkingBucketOpacity`, `hashD`, `angleDelta`, `thinkingRadiusScale`, constantes. 19 tests
  (`lib/thinking.test.ts`), exportée par le barrel.
- **CSS** : bloc `.q-thinking` / `.q-thinking__svg` seulement (inline-flex, line-height 0) —
  aucune animation CSS, tout est dans la géométrie.
- **Docs/démo** : `5.components-ai/thinking.md` (4 démos : states, inline, sizes, controls ;
  table des états + notes) + `DnaxDemoThinking.vue`. LandingStats → **191** ; barrel 191 exports.
- **Vérifs** : `bun test packages/ui/lib` → **1198 pass / 0 fail** (+19) ; SFC compile ; coût mesuré
  ~0.01–0.20 ms/image (6 états × 3 tailles) ; rendu géométrique contrôlé hors navigateur
  (`thinkingStillFrame` → SVG → `rsvg-convert` : six silhouettes distinctes, lisible à 20 px) ;
  SSR `/docs/components-ai/thinking` 200 ; **alma iab** : 15 orbes, 8 chemins, opacités
  0.0625→0.9375, `d` change en 0,6 s, Paused fige puis reprend, thème clair (fill oklch foncé),
  `docW` 391 ≤ 397. Dev arrêté.

## QTextAnimation + directive v-text-animation — TextAnimation (panelui) — 2027-01-02

Demande : « ca aussi q-text-animation https://panelui.dev/docs/components/text-animation avec
directive aussi pour ca ». `tag: decisions` — `namespace: dnax.ui` — `filename:
packages/ui/components/QTextAnimation.vue` (+ 5 parties) + `lib/textAnimation.ts` +
`lib/textAnimationDirective.ts`.

- **Source** : panelui.dev/docs/components/text-animation + `packages/panelui/src/components/
  text-animation/index.tsx` (1 095 l., repo `panel-ui/PanelUI`). Cinq façons dont un texte ou un
  nombre arrive : `typing` (frappe + curseur, tableau = cycle tapé/tenu/effacé), `rotating`
  (phrases qui se remplacent, haut/bas), `counting` (compte jusqu'à la valeur, Intl), `sliding`
  (odomètre : colonnes de dix, `--q-ta-shift` en % de la hauteur), `scrolling` (échelle qui défile :
  `around` valeurs autour, bande `highlight`, fondus `fadeColor`).
- **Racine** `QTextAnimation` : `duration` / `delay` / `loop` / `enabled` → défauts pour toutes les
  parties (contexte `qTextAnimationKey`) ; booléens **`undefined` par défaut** (piège Vue : sinon
  castés en false). Une partie surcharge la racine (`??` chaîne : part > racine > défaut).
- **5 composants** : `QTextAnimationTyping` (`text`, `duration` 55 ms/frappe, `hold` 1400, `loop`,
  `caret`, `caretClass`, `enabled`, emit `done`), `QTextAnimationRotating` (`text`, `duration`
  2200, `delay`, `enabled`), `QTextAnimationCounting` (`value`, `from` 0, `duration` 1200,
  `decimals`, `formatOptions`, `enabled`), `QTextAnimationSliding` (`value`, `decimals`,
  `padStart`, `thousandSeparator`, `decimalSeparator`, `textClass`, `delay`, `duration` 900,
  `enabled`), `QTextAnimationScrolling` (`value`, `step` 1, `around` 2, `duration` 1400, `delay`,
  `formatOptions`, `textClass`, `highlight`, `highlightClass`, `fadeColor` `--background`,
  `enabled`).
- **A11y** : counting/sliding/scrolling portent `aria-label` = valeur FINALE (un seul nombre, pas
  des colonnes) ; phrases rotating inactives `aria-hidden` ; curseur `aria-hidden`.
- **Directive `v-text-animation`** (`lib/textAnimationDirective.ts`, enregistrée par le module sous
  `text-animation`, exportée par `runtime.ts` et le barrel) : sans valeur → tape le texte de
  l'élément ; argument `:rotating` / `:counting` / `:sliding` / `:scrolling` ; valeur chaîne /
  tableau / nombre / objet `{ kind, text, value, …options }` ; `false` éteint (texte d'origine
  remis). Monte la partie via `h()` + `render()` dans l'élément ; SSR = no-op (le HTML porte le
  texte d'origine).
- **CSS** : bloc `.q-ta*` en fin de `main.css` (rangée `.q-ta`, grille 1 cellule pour rotating,
  `tabular-nums`, colonne odomètre en % + `--q-ta-shift`, bande, fondus `--q-ta-fade`,
  reduced-motion). Durée `--q-ta-duration`.
- **Logique pure** `lib/textAnimation.ts` (32 tests `lib/textAnimation.test.ts`) :
  `TA_DEFAULTS`, `TEXT_ANIMATION_KINDS`, `normalizeTextAnimationKind`, `textAnimationPhrases`,
  `textAnimationStill`, `easeOutCubic`, `countValue`, `formatCount`, `slidingParts`,
  `scrollingScale`, `resolveTextAnimationDirective`. Barrel régénéré (197 exports).
- **Docs/démo** : `4.components/text-animation.md` (8 démos) + `9.directives/text-animation.md` +
  `DnaxDemoTextAnimation.vue` (`typed|cycle|rotating|counting|odometer|price|scrolling|shared|directive`).
  LandingStats → **197**.
- **Vérifs** : `bun test packages/ui/lib` → **1230 pass / 0 fail** (+32) ; SFC compile ; SSR 200 sur
  les deux pages (les deux ont d'abord renvoyé 500 « requestAnimationFrame is not defined » : les
  watchers immédiats lançaient rAF/timers au serveur → **départ des animations gardé au montage**
  (`ready` + onMounted) et état SSR = état fini) ; **alma iab** : 11 parties montées, typing tape
  (Bonjour → Bonjour le monde), counting 2048 / 99,4 % (aria final), sliding 1,024 → +137 → 1,161
  avec décalages des colonnes, scrolling 5 rangs autour de 120 (bande 40 %/20 %, fondus 40 %),
  racine partagée 48of60, directive montée dans les `<p>` (typing observable, counting 2048,
  rotating), thème clair OK, mobile 443 ≤ 449. Dev arrêté.
- **⚠️ Démo** : `style: 'percent'` de l'Intl multiplie par 100 → `countB = ref(0.994)` (pas 99.4 :
  ça affichait 9 940 %).

## QSectionProgress + useScrollSections — SectionProgress (panelui) — 2027-01-02

Demande : « avec https://panelui.dev/docs/components/section-progress ». `tag: decisions` —
`namespace: dnax.ui` — `filename: packages/ui/components/QSectionProgress.vue` (+ Item,
`lib/sectionProgress.ts`, `lib/scrollSections.ts`).

- **Source** : panelui.dev/docs/components/section-progress + `packages/panelui/src/components/
  section-progress/index.tsx` (815 l.) + le hook `packages/panelui/src/hooks/use-scroll-sections.ts`
  (256 l., repo `panel-ui/PanelUI`).
- **Composants (2)** : `QSectionProgress` (pastille flottante : anneau 22 px / trait 2,5 rempli par
  `stroke-dasharray` sur la circonférence, libellé de la section lue ; pressée → carte unique bordée
  qui s'ouvre en liste `role=menu` ; `placement` 6 coins/bords, `offset` 16, `reveal-at` 64 (jamais
  re-cachée), `progress` 0..1 manuel, `scroll` (position de useScrollSections), `haptics`,
  `label`, `container` (web), `default-value`, `default-open`) + `QSectionProgressItem` (`value`,
  `color`, slot = titre affiché dans la liste ET dans la pastille repliée).
- **Couleurs** : `primary` → `--primary`, `success` → `--positive`, `warning` → `--warning`,
  `danger` → `--negative`, `info` → `--info`, `foreground` (défaut) → `--foreground`. Teinte sur
  l'anneau, le libellé, un voile `opacity .09` ; fondu CSS 240 ms entre sections.
- **Logique pure** `lib/sectionProgress.ts` (27 tests) : `progressFraction(offset, viewport, content)`
  (0 si content ≤ viewport), `progressPercent` (pas de 5), `ringDash`, `isAtScrollEnd` (la dernière
  section même si son haut n'atteint jamais la ligne), `pickScrollSection(ids, tops, line)`,
  `sectionProgressAriaLabel` (« Sections. Installation. 45% read. » / « 45 % lu. »),
  `SECTION_PROGRESS_TINTS`, placements. Barrel + runtime.
- **Composable** `useScrollSections({ ids, target, offset=120, endThreshold=24, scrollPadding,
  behavior })` → `{ active, scroll {offset, viewport, content}, progress, scrollTo, refresh }` ;
  `scrollTo` pose un garde `jumpingTo` (900 ms + `scrollend`) pour ne pas clignoter pendant le saut ;
  `target` : "window" | élément | sélecteur | getter/ref.
- **Web** : le `container` n'est pas un ancêtre DOM (la pastille peut être un frère) → la racine
  reste `position: fixed`, son rect est recopié sur celui du conteneur (getBoundingClientRect +
  écouteurs scroll/resize en capture + ResizeObserver), `--contained` → `overflow: hidden`. Sans
  `scroll` ni `progress`, la pastille suit le défilement de la page elle-même. Échap + clic
  extérieur + bouton retour (`useOverlayBack`) referment. Safe-area : paddings 0 → constant() → env().
- **Docs/démo** : `5.components-ai/section-progress.md` (4 démos) + `DnaxDemoSectionProgress.vue`
  (`basic|colors|top|progress`, boîtes défilantes ancrées). LandingStats → **199** ; barrel 199.
- **Vérifs** : `bun test packages/ui/lib` → **1257 pass / 0 fail** ; SFC compiles ; SSR 200 ;
  **alma iab** : 4 pastilles, anneau dash 0→100 %, pastille masquée avant reveal puis visible,
  libellés qui suivent le défilement (Introduction → Installation → Setup → « At the end »),
  liste ouverte avec item actif `aria-current` + surlignage, clic « Usage » → panneau fermé +
  saut à la boîte, couleurs de section (`--negative` rouge pour « At the end »), placement
  top-center au-dessus de la boîte, démo progress 35 % (dash 21/61), mobile 443 ≤ 449.
- **⚠️ Pièges rencontrés** : (1) importer `useScrollSections` depuis `@dnax/ui` dans une démo
  docui est bloqué par Nuxt (« Importing directly from module entry-points is not allowed ») —
  le passer par `@dnax/ui/runtime` ; (2) le `provide` du contexte items manquait (aucun item actif) ;
  (3) au `onMounted` de l'enfant la ref `container` du parent n'est pas encore posée — écouteurs
  globaux toujours posés + observation du conteneur via `watch(containerEl, …)`.
