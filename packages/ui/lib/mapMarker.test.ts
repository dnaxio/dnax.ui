// Tests des marqueurs stylés de `<q-map>` (`lib/mapMarker.ts`) : géométrie, contenu
// (icône Iconify, image, badge), balisage HTML — aucun DOM requis.
import { describe, expect, it } from "bun:test"
import { addCollection } from "@iconify/vue"
import { lucideIconSet } from "./iconSet"
import {
  createMarkerElement,
  looksLikeImageSource,
  MARKER_MAX_SIZE,
  MARKER_MIN_SIZE,
  MARKER_SIZE,
  markerAnchor,
  markerBadgeOf,
  markerHeight,
  markerIconNameOf,
  markerImageOf,
  markerMarkup,
  markerPopupOffset,
  markerShapeOf,
  markerSizeOf,
  PIN_HEAD,
  PIN_PATH,
  PIN_VIEWBOX,
  safeImageUrl,
  synchronousIcon,
} from "./mapMarker"

// Les icônes du design system sont enregistrées par `registerIcons()` au démarrage de
// l'app — ici on les charge nous-mêmes pour `synchronousIcon`.
addCollection(lucideIconSet)

const COLORS = { bg: "var(--primary)", fg: "var(--primary-foreground)" }

describe("marqueur : forme, taille, ancre", () => {
  it("la forme par défaut est l'épingle (et une forme inconnue y retombe)", () => {
    expect(markerShapeOf({})).toBe("pin")
    expect(markerShapeOf({ shape: "dot" })).toBe("dot")
    expect(markerShapeOf({ shape: "square" })).toBe("square")
    expect(markerShapeOf({ shape: "avatar" })).toBe("avatar")
    expect(markerShapeOf({ shape: "nope" as any })).toBe("pin")
  })

  it("taille : défaut 36 px, bornée 16–96", () => {
    expect(markerSizeOf({})).toBe(MARKER_SIZE)
    expect(markerSizeOf({ size: 48 })).toBe(48)
    expect(markerSizeOf({ size: 4 })).toBe(MARKER_MIN_SIZE)
    expect(markerSizeOf({ size: 999 })).toBe(MARKER_MAX_SIZE)
    expect(markerSizeOf({ size: Number.NaN })).toBe(MARKER_SIZE)
    expect(markerSizeOf({ size: "40" as any })).toBe(40)
  })

  it("l'épingle est 1,3125 fois plus haute que large ; les autres formes sont carrées", () => {
    expect(markerHeight({ shape: "pin", size: 32 })).toBe(42)
    expect(markerHeight({ shape: "dot", size: 32 })).toBe(32)
    expect(markerHeight({ size: 36 })).toBe(Math.round(36 * (42 / 32)))
  })

  it("l'ancre est la pointe de l'épingle, ou le centre des autres formes", () => {
    expect(markerAnchor({})).toBe("bottom")
    expect(markerAnchor({ shape: "dot" })).toBe("center")
    expect(markerAnchor({ shape: "avatar" })).toBe("center")
  })

  it("la bulle se pose au-dessus du marqueur entier", () => {
    expect(markerPopupOffset({ shape: "pin", size: 36 })).toBe(markerHeight({ size: 36 }))
    expect(markerPopupOffset({ shape: "dot", size: 36 })).toBe(22)
  })
})

describe("marqueur : icône, image, badge", () => {
  it("distingue un nom Iconify d'une URL d'image", () => {
    expect(looksLikeImageSource("lucide:store")).toBe(false)
    expect(looksLikeImageSource("mdi:home")).toBe(false)
    expect(looksLikeImageSource("store")).toBe(false)
    expect(looksLikeImageSource("https://cdn.test/logo.png")).toBe(true)
    expect(looksLikeImageSource("/logo.svg")).toBe(true)
    expect(looksLikeImageSource("./img/x.png")).toBe(true)
    expect(looksLikeImageSource("data:image/png;base64,AAA")).toBe(true)
    expect(looksLikeImageSource("blob:https://x/1")).toBe(true)
    expect(looksLikeImageSource("")).toBe(false)
    expect(looksLikeImageSource(undefined)).toBe(false)
  })

  it("refuse les schémas d'URL dangereux (javascript:, vbscript:, …)", () => {
    expect(safeImageUrl("https://cdn.test/a.png")).toBe("https://cdn.test/a.png")
    expect(safeImageUrl("/logo.svg")).toBe("/logo.svg")
    expect(safeImageUrl("data:image/svg+xml,<svg/>")).toBe("data:image/svg+xml,<svg/>")
    expect(safeImageUrl("javascript:alert(1)")).toBeUndefined()
    expect(safeImageUrl("vbscript:msgbox(1)")).toBeUndefined()
    expect(safeImageUrl("data:text/html,<script>")).toBeUndefined()
    expect(safeImageUrl("")).toBeUndefined()
  })

  it("`image` passe avant `icon`, et une URL dans `icon` vaut une image", () => {
    expect(markerImageOf({ image: "/a.png", icon: "lucide:store" })).toBe("/a.png")
    expect(markerImageOf({ icon: "https://x.test/b.jpg" })).toBe("https://x.test/b.jpg")
    expect(markerImageOf({ icon: "lucide:store" })).toBeUndefined()
    expect(markerImageOf({ icon: "javascript:alert(1)" })).toBeUndefined()
  })

  it("le nom d'icône reçoit le préfixe `lucide:` s'il n'a pas de préfixe", () => {
    expect(markerIconNameOf({ icon: "store" })).toBe("lucide:store")
    expect(markerIconNameOf({ icon: " lucide:store " })).toBe("lucide:store")
    expect(markerIconNameOf({ icon: "mdi:home" })).toBe("mdi:home")
    // une image n'est pas une icône
    expect(markerIconNameOf({ icon: "/logo.svg" })).toBeUndefined()
    expect(markerIconNameOf({ image: "/logo.svg" })).toBeUndefined()
    expect(markerIconNameOf({})).toBeUndefined()
  })

  it("le badge est un texte court (4 caractères maximum)", () => {
    expect(markerBadgeOf({ badge: 3 })).toBe("3")
    expect(markerBadgeOf({ badge: "  A  " })).toBe("A")
    expect(markerBadgeOf({ badge: "abcdef" })).toBe("abcd")
    expect(markerBadgeOf({ badge: "" })).toBeUndefined()
    expect(markerBadgeOf({})).toBeUndefined()
  })
})

describe("marqueur : balisage HTML", () => {
  it("l'épingle par défaut porte la classe, les variables et la silhouette SVG", () => {
    const html = markerMarkup({ mark: { type: "marker" }, colors: COLORS })
    expect(html).toContain('class="q-map__marker q-map__marker--pin"')
    expect(html).toContain("--q-map-marker-size:36px")
    expect(html).toContain("--q-map-marker-bg:var(--primary)")
    expect(html).toContain("--q-map-marker-fg:var(--primary-foreground)")
    expect(html).toContain(`viewBox="${PIN_VIEWBOX}"`)
    expect(html).toContain(`d="${PIN_PATH}"`)
    expect(html).toContain('class="q-map__marker-head"')
    expect(html).not.toContain("q-map__marker-pulse")
  })

  it("une icône Iconify embarquée est rendue dans la tête", () => {
    const icon = synchronousIcon("lucide:star")
    expect(icon).not.toBeNull()
    const html = markerMarkup({ mark: { type: "marker", icon: "lucide:star" }, colors: COLORS, icon })
    expect(html).toContain('class="q-map__marker-icon"')
    expect(html).toContain(`viewBox="${icon!.viewBox}"`)
    expect(html).toContain(String(icon!.body).slice(0, 20))
    // l'icône est dans la tête
    expect(html.indexOf("q-map__marker-head")).toBeLessThan(html.indexOf("q-map__marker-icon"))
  })

  it("une image est rendue en <img> dans la tête, avec son URL échappée", () => {
    const html = markerMarkup({
      mark: { type: "marker", image: 'https://cdn.test/logo.png?a=1&b="x"' },
      colors: COLORS,
    })
    expect(html).toContain('class="q-map__marker-img"')
    expect(html).toContain('src="https://cdn.test/logo.png?a=1&amp;b=&quot;x&quot;"')
    expect(html).not.toContain('class="q-map__marker-icon"')
  })

  it("une URL dans `icon` est traitée comme une image", () => {
    const html = markerMarkup({ mark: { type: "marker", icon: "/logo.svg" }, colors: COLORS })
    expect(html).toContain('class="q-map__marker-img"')
    expect(html).toContain('src="/logo.svg"')
  })

  it("une URL d'image refusée n'entre pas dans le balisage", () => {
    const html = markerMarkup({ mark: { type: "marker", image: "javascript:alert(1)" }, colors: COLORS })
    expect(html).not.toContain("javascript:")
    expect(html).not.toContain("q-map__marker-img")
  })

  it("le badge texte s'affiche quand il n'y a ni image ni icône", () => {
    const html = markerMarkup({ mark: { type: "marker", badge: 3 }, colors: COLORS })
    expect(html).toContain('class="q-map__marker-badge"')
    expect(html).toContain(">3<")
    // une icône l'emporte sur le badge
    const withIcon = markerMarkup({
      mark: { type: "marker", badge: 3, icon: "lucide:star" },
      colors: COLORS,
      icon: synchronousIcon("lucide:star"),
    })
    expect(withIcon).not.toContain("q-map__marker-badge")
  })

  it("les autres formes n'ont pas de silhouette SVG (la forme est le conteneur)", () => {
    for (const shape of ["dot", "square", "avatar"] as const) {
      const html = markerMarkup({ mark: { type: "marker", shape }, colors: COLORS })
      expect(html).toContain(`q-map__marker--${shape}`)
      expect(html).not.toContain("q-map__marker-shape")
    }
  })

  it("`pulse` ajoute le halo, en premier enfant (peint sous la forme)", () => {
    const html = markerMarkup({ mark: { type: "marker", pulse: true }, colors: COLORS })
    expect(html).toContain("q-map__marker--pulse")
    expect(html).toContain('class="q-map__marker-pulse"')
    expect(html.indexOf("q-map__marker-pulse")).toBeLessThan(html.indexOf("q-map__marker-shape"))
  })

  it("la taille personnalisée est posée en variable CSS", () => {
    const html = markerMarkup({ mark: { type: "marker", size: 48 }, colors: COLORS })
    expect(html).toContain("--q-map-marker-size:48px")
  })

  it("sans DOM, `createMarkerElement` renvoie null (SSR)", () => {
    const previous = (globalThis as any).document
    try {
      ;(globalThis as any).document = undefined
      expect(createMarkerElement({ type: "marker" }, COLORS)).toBeNull()
    } finally {
      ;(globalThis as any).document = previous
    }
  })
})

describe("marqueur : géométrie de l'épingle", () => {
  it("le tracé est celui du viewBox 32 × 42, la tête est un carré centré", () => {
    expect(PIN_VIEWBOX).toBe("0 0 32 42")
    expect(PIN_PATH.startsWith("M16 41.2")).toBe(true)
    // tête carrée : 78,75 % de 32 = 25,2 unités, et 60 % de 42 = 25,2 unités
    expect((32 * PIN_HEAD.size) / 100).toBeCloseTo((42 * 60) / 100, 5)
    // centrée horizontalement
    expect(PIN_HEAD.left + PIN_HEAD.size / 2).toBeCloseTo(50, 5)
  })
})
