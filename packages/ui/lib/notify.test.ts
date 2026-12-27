// notify — logique pure de `$q.notify` (sévérité, icône, accent, barre de progression,
// clé anti-doublon, messages de promesse). Aucun DOM, comme les autres tests de lib.
import { describe, expect, it } from "bun:test"
import {
  clampNotifyProgress,
  NOTIFY_ACCENTS,
  NOTIFY_ICONS,
  notifyAccent,
  notifyIcon,
  notifyKey,
  notifyProgressMode,
  notifySeverity,
  notifyTimerPercent,
  resolveNotifyMessage,
} from "./notify"

describe("notify : sévérité, icône, accent", () => {
  it("ramène les alias Quasar aux sévérités canoniques", () => {
    expect(notifySeverity("positive")).toBe("success")
    expect(notifySeverity("negative")).toBe("error")
    expect(notifySeverity("warning")).toBe("warning")
    expect(notifySeverity("info")).toBe("info")
    expect(notifySeverity("success")).toBe("success")
  })

  it("un type absent ou inconnu retombe sur `default`", () => {
    expect(notifySeverity()).toBe("default")
    expect(notifySeverity("")).toBe("default")
    expect(notifySeverity("nope")).toBe("default")
    expect(notifySeverity(null)).toBe("default")
  })

  it("chaque sévérité a une icône et une couleur d'accent", () => {
    for (const s of ["default", "success", "error", "warning", "info"] as const) {
      expect(NOTIFY_ICONS[s]).toMatch(/^lucide:/)
      expect(NOTIFY_ACCENTS[s]).toMatch(/^var\(--/)
    }
  })

  it("l'icône explicite l'emporte, une chaîne vide retombe sur celle du type", () => {
    expect(notifyIcon("success", "lucide:rocket")).toBe("lucide:rocket")
    expect(notifyIcon("success")).toBe(NOTIFY_ICONS.success)
    expect(notifyIcon("error", "   ")).toBe(NOTIFY_ICONS.error)
  })

  it("la couleur explicite l'emporte sur l'accent du type", () => {
    expect(notifyAccent("success", "var(--warning)")).toBe("var(--warning)")
    expect(notifyAccent("success")).toBe(NOTIFY_ACCENTS.success)
    expect(notifyAccent("info", "")).toBe(NOTIFY_ACCENTS.info)
  })
})

describe("notify : barre de progression", () => {
  it("aucune barre par défaut (progress absent ou false)", () => {
    expect(notifyProgressMode()).toBe("none")
    expect(notifyProgressMode({ timeout: 4000 })).toBe("none")
    expect(notifyProgressMode({ progress: false, timeout: 4000 })).toBe("none")
  })

  it("un nombre → barre déterminée", () => {
    expect(notifyProgressMode({ progress: 0 })).toBe("determinate")
    expect(notifyProgressMode({ progress: 42, timeout: 4000 })).toBe("determinate")
    expect(notifyProgressMode({ progress: 100 })).toBe("determinate")
  })

  it("`true` → barre du temps restant", () => {
    expect(notifyProgressMode({ progress: true })).toBe("timer")
    expect(notifyProgressMode({ progress: true, timeout: 4000 })).toBe("timer")
  })

  it("`loading` ou `progress: \"indeterminate\"` → barre indéterminée", () => {
    expect(notifyProgressMode({ loading: true, timeout: 0 })).toBe("indeterminate")
    expect(notifyProgressMode({ progress: "indeterminate" })).toBe("indeterminate")
    // une valeur explicite reste prioritaire sur l'état de chargement
    expect(notifyProgressMode({ loading: true, progress: 10 })).toBe("determinate")
    expect(notifyProgressMode({ loading: true, progress: false })).toBe("none")
  })

  it("borne une progression à [0, 100]", () => {
    expect(clampNotifyProgress(42.4)).toBe(42)
    expect(clampNotifyProgress(150)).toBe(100)
    expect(clampNotifyProgress(-3)).toBe(0)
    expect(clampNotifyProgress(Number.NaN)).toBe(0)
  })

  it("la barre « temps restant » part de 100 % et arrive à 0 %", () => {
    expect(notifyTimerPercent(4000, 4000)).toBe(100)
    expect(notifyTimerPercent(2000, 4000)).toBe(50)
    expect(notifyTimerPercent(0, 4000)).toBe(0)
    expect(notifyTimerPercent(9999, 4000)).toBe(100) // borné
    expect(notifyTimerPercent(100, 0)).toBe(0) // durée nulle → pas de barre
  })
})

describe("notify : clé anti-doublon", () => {
  it("un `id` explicite est la clé", () => {
    expect(notifyKey({ id: "upload", message: "A", type: "info" })).toBe("upload")
    expect(notifyKey({ id: 7, message: "A" })).toBe("7")
  })

  it("sinon type + message + caption (alias Quasar normalisés)", () => {
    const a = notifyKey({ type: "positive", message: "Enregistré" })
    const b = notifyKey({ type: "success", message: "Enregistré" })
    expect(a).toBe(b)
    expect(notifyKey({ message: "Enregistré", caption: "x" })).not.toBe(
      notifyKey({ message: "Enregistré" }),
    )
    expect(notifyKey({ message: "A" })).not.toBe(notifyKey({ message: "B" }))
  })
})

describe("notify : messages d'une promesse", () => {
  it("une chaîne est le message, le type retombe sur celui donné en repli", () => {
    expect(resolveNotifyMessage("Enregistré", 1, { type: "success" })).toEqual({
      type: "success",
      message: "Enregistré",
    })
  })

  it("une fonction reçoit la valeur résolue (ou l'erreur)", () => {
    const spec = (v: { id: number }) => `Ligne ${v.id} créée`
    expect(resolveNotifyMessage(spec, { id: 12 }, { type: "success" })).toEqual({
      type: "success",
      message: "Ligne 12 créée",
    })
  })

  it("un objet partiel surcharge le repli (caption, icône, type, couleur)", () => {
    expect(
      resolveNotifyMessage(
        { caption: "3 fichiers", icon: "lucide:upload", type: "info" },
        null,
        { message: "Terminé", type: "success" },
      ),
    ).toEqual({ message: "Terminé", caption: "3 fichiers", icon: "lucide:upload", type: "info" })
  })

  it("un objet sans message garde le message de repli", () => {
    expect(resolveNotifyMessage({ caption: "x" }, null, { message: "Échec", type: "error" })).toEqual({
      message: "Échec",
      caption: "x",
      type: "error",
    })
  })
})
