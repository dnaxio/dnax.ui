// Tests du « bouton retour » des overlays — avec un **faux navigateur** (history + popstate).
// Objectif : back = fermeture du dernier overlay, **jamais** un retour de page.
import { afterAll, describe, expect, it } from "bun:test"

// ─── Faux `window` / `history` (le module n'y touche qu'à l'exécution) ───
interface Entry {
  state: any
  url: string
}
const entries: Entry[] = [{ state: null, url: "/page" }]
let idx = 0
let backCalls = 0
const popListeners: (() => void)[] = []
/** Résultat de la dernière garde `beforeEach` (false = navigation annulée) */
let guard: (() => boolean | void) | undefined
let lastGuard: boolean | undefined

const dispatchPop = () => {
  for (const fn of popListeners.slice()) fn()
  // vue-router écoute aussi `popstate` (bubble) : il déclenche ses gardes juste après
  if (guard) lastGuard = guard() === false ? false : true
}

const history = {
  get state() {
    return entries[idx]!.state
  },
  pushState(state: any, _title: string, url?: string | null) {
    entries.splice(idx + 1)
    entries.push({ state, url: url || entries[idx]!.url })
    idx = entries.length - 1
  },
  back() {
    backCalls += 1
    if (idx > 0) {
      idx -= 1
      dispatchPop()
    }
  },
  get length() {
    return entries.length
  },
}

const win = {
  history,
  location: { href: "/page" },
  innerWidth: 1024,
  innerHeight: 768,
  addEventListener(type: string, fn: () => void) {
    if (type === "popstate") popListeners.push(fn)
  },
  removeEventListener(type: string, fn: () => void) {
    if (type !== "popstate") return
    const i = popListeners.indexOf(fn)
    if (i !== -1) popListeners.splice(i, 1)
  },
}

;(globalThis as any).window = win

const mod = await import("./overlayBack")

// Installé une fois, avec un faux router pour observer la garde de navigation
const uninstall = mod.installOverlayBackHandler({
  beforeEach: (fn: () => boolean | void) => {
    guard = fn
    return () => {}
  },
} as any)

// Le faux `window` est global au process de test : on le retire pour ne pas influencer
// les autres fichiers (libs qui testent `typeof window`).
afterAll(() => {
  uninstall()
  delete (globalThis as any).window
})

const open = (name: string, closed: string[]) => {
  const item = { close: () => closed.push(name), label: name }
  return { item, dispose: mod.registerOverlay(item) }
}

describe("overlayBack — le back ferme l'overlay, pas la page", () => {
  it("ouvre un marqueur d'historique et le referme au back", () => {
    const closed: string[] = []
    const before = history.length
    open("A", closed)
    expect(history.length).toBe(before + 1) // marqueur poussé (même URL)
    expect(mod.overlayCount()).toBe(1)

    history.back() // bouton back matériel

    expect(closed).toEqual(["A"])
    expect(mod.hasOpenOverlays()).toBe(false)
    expect(history.state?.__dnaxOverlay).toBeUndefined() // entrée d'origine restaurée
    expect(entries[idx]!.url).toBe("/page") // on n'a pas quitté la page
    // La navigation est annulée : la garde du router a refusé la navigation
    expect(lastGuard).toBe(false)
    // … et seulement pour ce pop-là
    expect(guard?.()).toBe(true)
  })

  it("un back par overlay, du plus récent au plus ancien", () => {
    const closed: string[] = []
    open("A", closed)
    open("B", closed)
    expect(mod.overlayCount()).toBe(2)

    history.back()
    expect(closed).toEqual(["B"])
    expect(lastGuard).toBe(false) // navigation annulée, on reste sur la page
    expect(mod.overlayCount()).toBe(1)
    // Il reste A : un marqueur est reposé pour le back suivant
    expect(history.state?.__dnaxOverlay).toBeDefined()

    history.back()
    expect(closed).toEqual(["B", "A"])
    expect(lastGuard).toBe(false)
    expect(mod.hasOpenOverlays()).toBe(false)
    expect(entries[idx]!.url).toBe("/page")
  })

  it("fermer par l'UI ne laisse pas d'entrée et ne navigue pas", () => {
    const closed: string[] = []
    const a = open("A", closed)
    const callsBefore = backCalls

    a.dispose() // fermé par l'app (bouton, v-model=false…)

    expect(closed).toEqual([]) // ce n'est pas le handler qui l'a fermé
    expect(backCalls).toBe(callsBefore + 1) // l'entrée marqueur a été retirée
    expect(history.state?.__dnaxOverlay).toBeUndefined()
    expect(entries[idx]!.url).toBe("/page")
    expect(mod.hasOpenOverlays()).toBe(false)
  })

  it("après une navigation pendant l'ouverture, la fermeture NE fait PAS de router.back", () => {
    const closed: string[] = []
    const a = open("A", closed)
    // Le routeur pousse une vraie entrée (l'URL change) tant que l'overlay est ouvert
    history.pushState({ route: "/next" }, "", "/next")
    const callsBefore = backCalls
    const idxBefore = idx

    a.dispose()

    expect(backCalls).toBe(callsBefore) // aucun history.back()
    expect(idx).toBe(idxBefore) // on est resté sur /next
    expect(entries[idx]!.url).toBe("/next")
    expect(mod.hasOpenOverlays()).toBe(false)
  })

  it("sans overlay ouvert, la garde laisse passer la navigation", () => {
    expect(guard?.()).toBe(true)
  })

  it("requestOverlayBack ferme le dernier overlay puis renvoie false", () => {
    const closed: string[] = []
    open("A", closed)
    expect(mod.requestOverlayBack()).toBe(true)
    expect(closed).toEqual(["A"])
    expect(mod.requestOverlayBack()).toBe(false)
  })

  it("un overlay qui se ferme tout seul pendant le back ne dépile pas deux fois", () => {
    const closed: string[] = []
    const other = { close: () => closed.push("other"), label: "other" }
    // Overlay du dessus : se **désenregistre lui-même** dans close() (cas d'un watcher)
    const selfClosing = {
      close: () => {
        closed.push("self")
        mod.unregisterOverlay(selfClosing)
      },
    }
    mod.registerOverlay(other)
    mod.registerOverlay(selfClosing)

    history.back()
    expect(closed).toEqual(["self"])
    expect(mod.overlayCount()).toBe(1) // « other » n'a pas été emporté
    expect(mod.closeTopmostOverlay()).toBe(true)
    expect(closed).toEqual(["self", "other"])
  })
})
