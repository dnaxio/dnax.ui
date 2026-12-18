// Extraction d'icônes pour l'embarquement — **Node uniquement (build)**.
//
// Utilisé par :
//   - `module.ts` (module Nuxt) : scanne les sources de l'app hôte au build ;
//   - `scripts/gen-icon-set.ts` : produit `lib/iconSet.ts` (sous-ensemble figé) ;
//   - `lib/iconSet.test.ts` : garde-fou contre la dérive du fichier généré.
//
// ⚠️ Ne pas réexporter depuis `index.ts` : ce fichier importe `node:fs`, il n'a rien à
// faire dans un bundle client.
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { IconSetJson } from "./icons"

/** `lucide:arrow-down`, `lucide:table-cells-merge`… */
export const ICON_NAME_RE = /\blucide:[a-z0-9]+(?:-[a-z0-9]+)*/g

const PREFIX = "lucide:"

const TEXT_FILE_RE = /\.(vue|ts|js|mjs|md|mdx)$/

/** Dossiers techniques jamais scannés (le reste de l'arbre est parcouru). */
export const SKIP_DIRS = new Set([
  "node_modules",
  ".nuxt",
  ".output",
  ".data",
  ".git",
  "dist",
  "coverage",
  "public",
])

/** Noms d'icônes cités dans un texte, **sans** le préfixe (`arrow-down`). */
export const iconNamesIn = (text: string): string[] =>
  [...text.matchAll(ICON_NAME_RE)].map((match) => match[0].slice(PREFIX.length))

/** Sous-ensemble de `IconifyJSON` (collection officielle) dont on a besoin. */
export interface IconifySourceCollection {
  prefix: string
  width?: number
  height?: number
  icons: Record<string, { body: string; [key: string]: unknown }>
  aliases?: Record<string, { parent: string; [key: string]: unknown }>
}

export interface ScrapeOptions {
  /** Dossiers supplémentaires à ignorer (noms de base, pas des chemins) */
  skipDirs?: Iterable<string>
}

/** Fichiers texte (`.vue`, `.ts`, `.js`, `.mjs`, `.md`…) sous `dir`, récursivement. */
export const textFilesUnder = (dir: string, options: ScrapeOptions = {}): string[] => {
  const skip = new Set([...SKIP_DIRS, ...(options.skipDirs ?? [])])
  const found: string[] = []

  const walk = (current: string): void => {
    let entries
    try {
      entries = readdirSync(current, { withFileTypes: true })
    } catch {
      return // dossier absent ou illisible : on ignore
    }
    for (const entry of entries) {
      const path = join(current, entry.name)
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) walk(path)
        continue
      }
      // Les tests citent des noms d'icônes pour vérifier : rien à embarquer.
      if (!TEXT_FILE_RE.test(entry.name) || entry.name.endsWith(".test.ts")) continue
      found.push(path)
    }
  }

  walk(dir)
  return found
}

/** Noms d'icônes relevés dans un ensemble de dossiers (dédupliqués, triés). */
export const scrapeIconNames = (dirs: string[], options: ScrapeOptions = {}): string[] => {
  const names = new Set<string>()
  for (const dir of dirs) {
    for (const file of textFilesUnder(dir, options)) {
      for (const name of iconNamesIn(readFileSync(file, "utf8"))) names.add(name)
    }
  }
  return [...names].sort()
}

/**
 * Préfixes des collections `@iconify-json/*` installées dans un dossier
 * `node_modules/@iconify-json`. Teste `icons.json` (suit le symlink : sous bun/pnpm un
 * paquet de `node_modules` est un lien, `Dirent.isDirectory()` vaut false).
 */
export const listIconCollectionPrefixes = (iconifyDir: string): string[] => {
  const prefixes: string[] = []
  for (const entry of readdirSync(iconifyDir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || !ICON_PREFIX_RE.test(entry.name)) continue
    if (existsSync(join(iconifyDir, entry.name, "icons.json"))) prefixes.push(entry.name)
  }
  return prefixes.sort()
}

// — Multi-préfixes (`lucide:`, `mdi:`, `ph:`, `material-symbols:`…) ---------------------

/** Une icône citée dans un texte : son préfixe (jeu) et son nom dans ce jeu. */
export interface IconSpec {
  prefix: string
  name: string
}

/** Caractères valides d'un préfixe de collection Iconify (`material-symbols`) */
export const ICON_PREFIX_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** `prefix:nom` (préfixe et nom en kebab-case, sans `:`). */
const ICON_SPEC_RE = /\b([a-z][a-z0-9]*(?:-[a-z0-9]+)*):([a-z0-9]+(?:-[a-z0-9]+)*)/g

/**
 * Icônes citées dans un texte, **restreintes aux préfixes autorisés** (`prefixes`).
 * Le filtre est indispensable : sans lui `https:…`, `key:value` ou `propriété:valeur`
 * passeraient pour des icônes. L'ordre du texte est conservé, doublons compris.
 */
export const iconSpecsIn = (text: string, prefixes: Iterable<string>): IconSpec[] => {
  const allowed = new Set(prefixes)
  const specs: IconSpec[] = []
  for (const match of text.matchAll(ICON_SPEC_RE)) {
    const prefix = match[1]!
    if (!allowed.has(prefix)) continue
    specs.push({ prefix, name: match[2]! })
  }
  return specs
}

/** Icônes par préfixe relevées dans un ensemble de dossiers (noms dédupliqués, triés). */
export const scrapeIconSpecs = (
  dirs: string[],
  prefixes: Iterable<string>,
  options: ScrapeOptions = {},
): Map<string, string[]> => {
  const allowed = [...new Set(prefixes)]
  const found = new Map<string, Set<string>>()
  for (const dir of dirs) {
    for (const file of textFilesUnder(dir, options)) {
      for (const spec of iconSpecsIn(readFileSync(file, "utf8"), allowed)) {
        let names = found.get(spec.prefix)
        if (!names) found.set(spec.prefix, (names = new Set<string>()))
        names.add(spec.name)
      }
    }
  }
  const result = new Map<string, string[]>()
  for (const [prefix, names] of found) result.set(prefix, [...names].sort())
  return result
}

/** Construit une collection (alias résolus, parente incluse) à partir de noms nus. */
export const buildIconSet = (
  source: IconifySourceCollection,
  names: Iterable<string>,
): { set: IconSetJson; missing: string[] } => {
  const icons: IconSetJson["icons"] = {}
  const aliases: NonNullable<IconSetJson["aliases"]> = {}
  const missing: string[] = []

  const add = (name: string): void => {
    if (name in icons || name in aliases) return
    const icon = source.icons[name]
    if (icon) {
      icons[name] = { body: icon.body }
      return
    }
    const alias = source.aliases?.[name]
    if (alias) {
      aliases[name] = { parent: alias.parent }
      // Un alias ne rend rien sans sa parente : on l'embarque aussi.
      add(alias.parent)
      return
    }
    missing.push(name)
  }

  for (const name of [...names].sort()) add(name)

  const set: IconSetJson = {
    prefix: source.prefix,
    width: source.width ?? 24,
    height: source.height ?? 24,
    icons,
  }
  if (Object.keys(aliases).length) set.aliases = aliases
  return { set, missing }
}

/** Fusionne deux collections (les entrées de `extra` complètent `base`). */
export const mergeIconSets = (base: IconSetJson, extra: IconSetJson): IconSetJson => {
  const aliases = { ...base.aliases, ...extra.aliases }
  const merged: IconSetJson = {
    prefix: base.prefix,
    width: base.width ?? extra.width,
    height: base.height ?? extra.height,
    icons: { ...base.icons, ...extra.icons },
  }
  if (Object.keys(aliases).length) merged.aliases = aliases
  return merged
}
