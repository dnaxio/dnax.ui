// Tests unitaires du relevé d'icônes multi-préfixes (`lucide:`, `mdi:`, `ph:`…).
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "bun:test"
import { iconSpecsIn, listIconCollectionPrefixes, scrapeIconSpecs } from "./iconSetScrape"

describe("iconSpecsIn", () => {
  it("relève préfixe + nom et ne garde que les préfixes autorisés", () => {
    const text = `<q-icon name="lucide:star" /> <q-icon name="ph:heart-fill" />`
    expect(iconSpecsIn(text, ["lucide", "ph"])).toEqual([
      { prefix: "lucide", name: "star" },
      { prefix: "ph", name: "heart-fill" },
    ])
    expect(iconSpecsIn(text, ["lucide"])).toEqual([{ prefix: "lucide", name: "star" }])
  })

  it("gère les préfixes et noms composés (tirets)", () => {
    expect(iconSpecsIn(`name="material-symbols:favorite-outline"`, ["material-symbols"])).toEqual([
      { prefix: "material-symbols", name: "favorite-outline" },
    ])
  })

  it("ignore ce qui n'est pas une icône (https:, clé:valeur, préfixe inconnu)", () => {
    const text = `https://iconify.design key:value foo:bar "lucide:check"`
    expect(iconSpecsIn(text, ["lucide", "mdi"])).toEqual([{ prefix: "lucide", name: "check" }])
  })

  it("n'est pas sensible à la frontière de mot d'un préfixe inclus dans un autre", () => {
    // `ri` ne doit pas capter le `ri:` de `solar:...` ni un morceau de mot
    expect(iconSpecsIn(`solar:heart-bold ri:heart-fill`, ["ri"])).toEqual([
      { prefix: "ri", name: "heart-fill" },
    ])
  })
})

describe("scrapeIconSpecs", () => {
  const dirs: string[] = []
  const tmp = () => {
    const dir = mkdtempSync(join(tmpdir(), "dnax-icons-"))
    dirs.push(dir)
    return dir
  }
  afterEach(() => {
    while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true })
  })

  it("regroupe par préfixe, dédoublonne et trie, en ignorant les tests", () => {
    const dir = tmp()
    writeFileSync(join(dir, "app.vue"), `<q-icon name="mdi:home" /><q-icon name="mdi:heart" />`)
    writeFileSync(join(dir, "page.md"), "mdi:home et lucide:star")
    writeFileSync(join(dir, "skip.test.ts"), `"mdi:ghost"`)
    mkdirSync(join(dir, "sub"))
    writeFileSync(join(dir, "sub", "c.ts"), `const i = "ph:heart-fill"`)

    const result = scrapeIconSpecs([dir], ["lucide", "mdi", "ph"])
    expect([...result.keys()].sort()).toEqual(["lucide", "mdi", "ph"])
    expect(result.get("mdi")).toEqual(["heart", "home"])
    expect(result.get("lucide")).toEqual(["star"])
    expect(result.get("ph")).toEqual(["heart-fill"])
  })

  it("omet les préfixes sans aucune icône trouvée", () => {
    const dir = tmp()
    writeFileSync(join(dir, "a.vue"), `<q-icon name="lucide:star" />`)
    const result = scrapeIconSpecs([dir], ["lucide", "mdi"])
    expect([...result.keys()]).toEqual(["lucide"])
  })
})

describe("listIconCollectionPrefixes", () => {
  const dirs: string[] = []
  const tmp = () => {
    const dir = mkdtempSync(join(tmpdir(), "dnax-icon-pkgs-"))
    dirs.push(dir)
    return dir
  }
  afterEach(() => {
    while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true })
  })

  it("liste les collections qui ont un icons.json (dossier ou symlink)", () => {
    const root = tmp()
    const iconifyDir = join(root, "node_modules", "@iconify-json")
    mkdirSync(join(iconifyDir, "mdi"), { recursive: true })
    writeFileSync(join(iconifyDir, "mdi", "icons.json"), "{}")
    // paquet lié (bun / pnpm) : Dirent.isDirectory() vaut false
    const store = join(root, "store", "ph")
    mkdirSync(store, { recursive: true })
    writeFileSync(join(store, "icons.json"), "{}")
    symlinkSync(store, join(iconifyDir, "ph"), "dir")
    // sans icons.json (paquet cassé / autre chose) et entrée cachée : ignorés
    mkdirSync(join(iconifyDir, "nope"), { recursive: true })
    mkdirSync(join(iconifyDir, ".hidden"), { recursive: true })

    expect(listIconCollectionPrefixes(iconifyDir)).toEqual(["mdi", "ph"])
  })
})
