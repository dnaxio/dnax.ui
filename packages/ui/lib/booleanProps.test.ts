// Garde-fou du **cast booléen de Vue**.
//
// Vue caste en `false` toute prop booléenne (`boolean` ou `boolean | X`) **absente** quand
// elle n'a pas de `default`. Conséquence : `props.x ?? fallback`, `props.x === undefined`,
// `props.x !== false`, `props.x !== true`… deviennent toujours faux / toujours vrais, et le
// composant ne se comporte jamais comme son défaut annoncé.
//
// Règle : une prop booléenne lue de l'une de ces façons DOIT déclarer un `default`
// (`undefined` pour « non renseigné », ou la valeur documentée).
import { describe, expect, it } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const COMPONENTS_DIR = fileURLToPath(new URL("../components/", import.meta.url))

const files = readdirSync(COMPONENTS_DIR)
  .filter((f) => f.endsWith(".vue"))
  .sort()
const sources = new Map<string, string>(
  files.map((f) => [f, readFileSync(join(COMPONENTS_DIR, f), "utf8")] as const),
)

/** Booléens de `interface Props { … }` : `boolean` ou `boolean | …`. */
function booleanProps(source: string): string[] {
  const block = /interface Props \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? ""
  const out: string[] = []
  for (const m of block.matchAll(/^\s{2}([A-Za-z0-9_]+)\?:\s*([^\n]+)/gm)) {
    const type = m[2]!.replace(/\s*\/\/.*$/, "").trim()
    if (/^boolean(\s*\|\s*[A-Za-z0-9_]+)?$/.test(type)) out.push(m[1]!)
  }
  return out
}

/** Clés qui ont un `default` dans `withDefaults(defineProps<Props>(), { … })`. */
function defaultKeys(source: string): Set<string> {
  const at = source.indexOf("withDefaults(defineProps<Props>(), {")
  if (at === -1) return new Set()
  const open = source.indexOf("{", at)
  let depth = 0
  let end = source.length
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++
    else if (source[i] === "}" && --depth === 0) {
      end = i
      break
    }
  }
  const body = source.slice(open + 1, end)
  const keys = new Set<string>()
  for (const line of body.split("\n")) {
    const m = /^\s{2}([A-Za-z0-9_]+)\s*:/.exec(line)
    if (m) keys.add(m[1]!)
  }
  return keys
}

const scriptOf = (source: string) => source.split("<template>")[0] ?? source

/** Lecture qui suppose « absent = undefined » (ou « défaut true ») : cassée par le cast.
 *  `=== true` reste juste avec le cast (`false` = « pas activé ») — on ne le signale pas. */
function misuse(source: string, prop: string): boolean {
  const p = prop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const script = scriptOf(source)
  return [
    new RegExp(`props\\.${p}\\s*\\?\\?`),
    new RegExp(`props\\.${p}\\s*===?\\s*(undefined|false)`),
    new RegExp(`props\\.${p}\\s*!==\\s*(undefined|false)`),
    new RegExp(`props\\.${p}\\s*!==\\s*true`),
  ].some((re) => re.test(script))
}

describe("cast booléen de Vue : les props booléennes lues « non renseigné » ont un default", () => {
  it("aucune prop booléenne sans default n'est lue avec `??`, `=== undefined`, `!== false`…", () => {
    const offenders: string[] = []
    for (const [file, source] of sources) {
      const defaults = defaultKeys(source)
      for (const prop of booleanProps(source)) {
        if (defaults.has(prop)) continue
        if (misuse(source, prop)) offenders.push(`${file}: ${prop}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it("QMap : `dark`, `terrain` et les 4 contrôles sont `undefined` par défaut (sinon false)", () => {
    const src = sources.get("QMap.vue") ?? ""
    const defaults = defaultKeys(src)
    for (const prop of ["dark", "terrain", "navigation", "geolocate", "scale", "fullscreen"]) {
      expect({ prop, hasDefault: defaults.has(prop) }).toEqual({ prop, hasDefault: true })
    }
    expect(src).toContain("dark: undefined")
    expect(src).toContain("navigation: undefined")
  })

  it("les défauts documentés « true » sont explicites (QSpreadsheet, QBtnActions, QCollapse…)", () => {
    const sheet = sources.get("QSpreadsheet.vue") ?? ""
    expect(sheet).toContain("autoPrefill: true")
    expect(sheet).toContain("autoFormula: true")

    const actions = sources.get("QBtnActions.vue") ?? ""
    expect(actions).toContain("flip: true")

    // QBtnDropdown relaie `flip` à QBtnActions : sans défaut explicite, Vue caste
    // le booléen absent en `false` et la bascule haut/bas ne s'active jamais.
    const dropdown = sources.get("QBtnDropdown.vue") ?? ""
    expect(dropdown).toContain("flip: true")

    const chart = sources.get("QChart.vue") ?? ""
    expect(chart).toContain("empty: undefined")

    const collapse = sources.get("QCollapse.vue") ?? ""
    expect(collapse).toContain("modelValue: undefined")

    const chat = sources.get("QInputChat.vue") ?? ""
    expect(chat).toContain("attach: undefined")
  })
})
