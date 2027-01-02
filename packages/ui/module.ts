/**
 * Module Nuxt pour @dnax/ui.
 * Usage : `modules: ["@dnax/ui"]` dans nuxt.config.ts.
 *
 * - Auto-importe les composants Q* (balises kebab-case : <q-btn>, <q-header>…)
 * - Ajoute styles/main.css (safe-area, tokens, styles de tous les composants)
 * - **Embarque les icônes** : enregistre auprès d'Iconify (`addCollection`) un
 *   sous-ensemble `lucide` (design system) et, pour chaque préfixe dont le paquet
 *   `@iconify-json/<prefix>` est installé (`mdi`, `ph`, …), les icônes `prefix:…`
 *   trouvées dans les sources de l'app. Aucune requête vers l'API Iconify pour ces
 *   noms, et les `<path>` sont présents dès le SSR.
 *
 * Options (clé `dnaxUi`) :
 *   components: false            — désactive l'auto-import des composants
 *   css: false                   — désactive l'ajout de styles/main.css
 *   icons: false                 — n'embarque aucune icône (API Iconify à la demande)
 *   icons: { scan: false }       — n'embarque que le design system
 *   icons: { dirs: ["app"] }     — limite le scan (chemins relatifs à rootDir)
 *   icons: { prefixes: ["ph"] }  — préfixes à embarquer (défaut : tous les installés)
 */
import { addComponentsDir, addPluginTemplate, createResolver, defineNuxtModule, updateTemplates } from "@nuxt/kit"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join, resolve } from "node:path"
import { lucideIconSet } from "./lib/iconSet"
import {
  buildIconSet,
  listIconCollectionPrefixes,
  mergeIconSets,
  scrapeIconSpecs,
  type IconifySourceCollection,
} from "./lib/iconSetScrape"
import type { IconSetJson } from "./lib/icons"

export interface DnaxUiIconsOptions {
  /**
   * Scanne les sources de l'app au build pour embarquer aussi **ses** icônes
   * `lucide:` (défaut : true)
   */
  scan?: boolean
  /** Dossiers à scanner, résolus depuis `rootDir` (défaut : tout `rootDir`) */
  dirs?: string[]
  /**
   * Préfixes de collections à embarquer en plus de `lucide` (`["mdi", "ph"]`).
   * Par défaut : **tous** les paquets `@iconify-json/<prefix>` trouvés dans les
   * `node_modules` (racine de l'app et parents). Un préfixe demandé sans paquet
   * installé est ignoré (ses icônes passent par l'API Iconify).
   */
  prefixes?: string[]
}

export interface DnaxUiModuleOptions {
  /** Auto-importe les composants Q* (défaut : true) */
  components?: boolean
  /** Ajoute styles/main.css (défaut : true) */
  css?: boolean
  /** Installe le handler « retour » : ferme l'overlay ouvert au lieu de naviguer (défaut : true) */
  overlayBack?: boolean
  /**
   * Icônes : `false` = rien d'embarqué (API Iconify à la demande) ; objet = réglages
   * du scan. Par défaut : sous-ensemble du design system **+** scan des sources.
   */
  icons?: boolean | DnaxUiIconsOptions
}

/** Collection Iconify lue pour résoudre les noms (`@iconify-json/lucide`). */
const LUCIDE_COLLECTION = "@iconify-json/lucide/icons.json"

/** Collections déjà lues, par chemin absolu (évite de re-parser ~50 Mo à chaque rebuild). */
const collectionCache = new Map<string, IconifySourceCollection>()

/**
 * Charge la collection `@iconify-json/<prefix>/icons.json`. Elle vit dans les
 * dépendances de l'app hôte (ou de `@dnax/ui` pour `lucide`) ; on tente la résolution
 * depuis ce module, puis depuis l'app.
 */
const loadCollection = (prefix: string, rootDir: string): IconifySourceCollection | null => {
  const spec = `@iconify-json/${prefix}/icons.json`
  const resolvers = [
    () => createRequire(import.meta.url).resolve(spec),
    () => createRequire(join(rootDir, "package.json")).resolve(spec),
  ]
  for (const resolveSpec of resolvers) {
    try {
      const path = resolveSpec()
      const cached = collectionCache.get(path)
      if (cached) return cached
      const parsed = JSON.parse(readFileSync(path, "utf8")) as IconifySourceCollection
      collectionCache.set(path, parsed)
      return parsed
    } catch {
      // on passe au résolveur suivant
    }
  }
  return null
}

/**
 * Préfixes des collections installées : lis les dossiers `node_modules/@iconify-json`
 * de la racine de l'app et de ses parents (monorepo), plus celui de `@dnax/ui`.
 */
const discoverIconPrefixes = (rootDir: string): string[] => {
  const candidates: string[] = []
  let current = rootDir
  for (let depth = 0; depth < 6; depth++) {
    candidates.push(join(current, "node_modules", "@iconify-json"))
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  try {
    candidates.push(dirname(dirname(createRequire(import.meta.url).resolve(LUCIDE_COLLECTION))))
  } catch {
    // lucide introuvable depuis le module : rien à ajouter
  }

  const prefixes = new Set<string>()
  for (const dir of candidates) {
    try {
      for (const prefix of listIconCollectionPrefixes(dir)) prefixes.add(prefix)
    } catch {
      // dossier absent : on ignore
    }
  }
  return [...prefixes].sort()
}

export default defineNuxtModule<DnaxUiModuleOptions>({
  meta: {
    name: "@dnax/ui",
    configKey: "dnaxUi",
    compatibility: { nuxt: ">=3.12.0" },
  },
  defaults: {
    components: true,
    css: true,
    overlayBack: true,
    icons: { scan: true },
  },
  setup(options, nuxt) {
    const { resolve: resolvePath } = createResolver(import.meta.url)

    if (options.css) {
      const cssPath = resolvePath("./styles/main.css")
      if (!nuxt.options.css.includes(cssPath)) {
        nuxt.options.css.push(cssPath)
      }
    }

    if (options.components) {
      addComponentsDir({
        path: resolvePath("./components"),
        prefix: "", // pas de préfixe : QBtn.vue → <q-btn>
        pathPrefix: false, // pas de préfixe par sous-dossier
        // Internes non auto-importés + fichiers privés préfixés `_` (même convention que
        // `generate-exports.ts`, qui les exclut de `index.ts`)
        ignore: ["**/internal/**", "**/_*.vue"],
      })
    }

    // — Icônes embarquées ---------------------------------------------------------
    // Plugin **universel** : côté serveur aussi, sinon le SSR ne rend que des coquilles
    // `<svg class="iconify">`, les `<path>` n'arrivant qu'après le fetch client (et
    // jamais sans réseau). `addCollection` est purement local et **fusionne**.
    if (options.icons !== false) {
      const iconsOptions: DnaxUiIconsOptions =
        typeof options.icons === "object" ? options.icons : {}
      const scan = iconsOptions.scan !== false

      const dirs = iconsOptions.dirs?.length
        ? iconsOptions.dirs.map((dir) => resolve(nuxt.options.rootDir, dir))
        : [nuxt.options.rootDir]

      // Préfixes à embarquer : `lucide` (design system) + collections `@iconify-json/*`
      // installées (ou la liste explicite `prefixes`). Sans paquet installé, le préfixe
      // est ignoré → ses icônes passent par l'API Iconify (dégradation, pas rupture).
      const prefixes = new Set<string>(["lucide", ...(iconsOptions.prefixes ?? [])])
      if (scan && !iconsOptions.prefixes?.length) {
        for (const prefix of discoverIconPrefixes(nuxt.options.rootDir)) prefixes.add(prefix)
      }

      const collections = new Map<string, IconifySourceCollection>()
      if (scan) {
        for (const prefix of prefixes) {
          const collection = loadCollection(prefix, nuxt.options.rootDir)
          if (collection) collections.set(prefix, collection)
          else if (prefix === "lucide") {
            console.warn(
              "[@dnax/ui] `@iconify-json/lucide` introuvable : seules les icônes du design system sont embarquées. " +
                "Installez-le (`bun add -D @iconify-json/lucide`) pour scanner votre app.",
            )
          }
        }
      }

      addPluginTemplate({
        filename: "dnax-ui-icons.mjs",
        getContents: () => {
          const specs = scrapeIconSpecs(dirs, collections.keys())
          const sets: IconSetJson[] = []
          const counts: string[] = []

          // lucide : sous-ensemble du design system + icônes scannées
          let lucideSet = lucideIconSet
          const lucideCollection = collections.get("lucide")
          if (lucideCollection) {
            const { set: appSet, missing } = buildIconSet(lucideCollection, specs.get("lucide") ?? [])
            lucideSet = mergeIconSets(lucideIconSet, appSet)
            if (nuxt.options.dev && missing.length) {
              console.warn(
                `[@dnax/ui] icône(s) \`lucide:\` absente(s) de la collection (faute de frappe ?) : ${missing.join(", ")}`,
              )
            }
          }
          sets.push(lucideSet)
          counts.push(`lucide ${Object.keys(lucideSet.icons).length}`)

          // autres préfixes : uniquement les icônes réellement citées dans les sources
          for (const [prefix, collection] of collections) {
            if (prefix === "lucide") continue
            const { set, missing } = buildIconSet(collection, specs.get(prefix) ?? [])
            if (nuxt.options.dev && missing.length) {
              console.warn(
                `[@dnax/ui] icône(s) \`${prefix}:\` absente(s) de la collection (faute de frappe ?) : ${missing.join(", ")}`,
              )
            }
            if (Object.keys(set.icons).length === 0) continue
            sets.push(set)
            counts.push(`${prefix} ${Object.keys(set.icons).length}`)
          }

          return `
import { defineNuxtPlugin } from "#imports"
import { registerIconSet } from "@dnax/ui/runtime"

// Icônes embarquées (${counts.join(", ")}) : design system${scan ? " + sources de l'app" : ""}.
// Aucune requête vers l'API Iconify pour ces noms ; les autres retombent dessus
// (progressive enhancement).
const ICON_SETS = ${JSON.stringify(sets)}

export default defineNuxtPlugin(() => {
  for (const set of ICON_SETS) registerIconSet(set)
})
`
        },
      })

      // Dev : une icône ajoutée dans les sources régénère le module virtuel — sans ça
      // il faudrait redémarrer le serveur pour l'embarquer (en attendant, l'icône
      // s'affiche via l'API : dégradation, pas rupture).
      if (scan) {
        nuxt.hook("builder:watch", async (_event, watchedPath) => {
          if (!/\.(vue|ts|js|mjs|md|mdx)$/.test(String(watchedPath).replace(/\\/g, "/"))) return
          await updateTemplates({ filter: (template) => template.filename === "dnax-ui-icons.mjs" })
        })
      }
    }

    // Dépendances CJS sans export ESM `default` explicite : esbuild doit les pré-bundler
    // (interop) sinon, servies brutes, le navigateur échoue sur « does not provide an
    // export named 'default' ». `leaflet` (lib/mapLeaflet.ts) est dans ce cas ; le code
    // tolère déjà les deux formes (`default ?? module`), ceci est une ceinture-bretelles
    // côté hôte. Ne pas pointer une sous-entrée sur `index.ts` (cf. warnings en mémoire).
    nuxt.hook("vite:extendConfig", (config) => {
      const optimizeDeps = ((config as any).optimizeDeps ||= {})
      const include: string[] = (optimizeDeps.include ||= [])
      if (!include.includes("leaflet")) include.push("leaflet")
    })

    // « Retour » navigateur → ferme l'overlay ouvert (dialog, sheet, sidebar…)
    // addPluginTemplate : le template est compilé dans l'app (où #imports existe),
    // évitant une dépendance `nuxt` dans ce package pour les types du plugin.
    if (options.overlayBack) {
      addPluginTemplate({
        filename: "dnax-ui-overlay-back.mjs",
        mode: "client",
        getContents: () => `
import { defineNuxtPlugin } from "#imports"
import { installOverlayBackHandler } from "@dnax/ui/runtime"

export default defineNuxtPlugin((nuxtApp) => {
  installOverlayBackHandler(nuxtApp.$router)
})
`,
      })
    }

    // Directive globale v-close / v-ripple / v-touch-* / v-intersection :
    // <q-btn v-close>, <div v-ripple.center>…
    // Plugin UNIVERSEL (pas "client") : sans enregistrement côté serveur, tout
    // rendu SSR/SSG d'une page utilisant une directive crash (Vue SSR lit
    // `dir.getSSRProps` sur une directive non résolue → `undefined`).
    // Les directives n'ont pas de getSSRProps : en SSR elles rendent `{}` (no-op).
    addPluginTemplate({
      filename: "dnax-ui-directives.mjs",
      getContents: () => `
import { defineNuxtPlugin } from "#imports"
import { vClose } from "@dnax/ui/runtime"
import { vRipple } from "@dnax/ui/runtime"
import { vTouchPan } from "@dnax/ui/runtime"
import { vTouchHold } from "@dnax/ui/runtime"
import { vTouchSwipe } from "@dnax/ui/runtime"
import { vTouchRepeat } from "@dnax/ui/runtime"
import { vIntersection } from "@dnax/ui/runtime"
import { vTextAnimation } from "@dnax/ui/runtime"

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive("close", vClose)
  nuxtApp.vueApp.directive("ripple", vRipple)
  nuxtApp.vueApp.directive("touch-pan", vTouchPan)
  nuxtApp.vueApp.directive("touch-hold", vTouchHold)
  nuxtApp.vueApp.directive("touch-swipe", vTouchSwipe)
  nuxtApp.vueApp.directive("touch-repeat", vTouchRepeat)
  nuxtApp.vueApp.directive("intersection", vIntersection)
  nuxtApp.vueApp.directive("text-animation", vTextAnimation)
})
`,
    })
  },
})
