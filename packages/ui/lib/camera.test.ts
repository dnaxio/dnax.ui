// Tests unitaires de la logique pure de QCamera (`lib/camera.ts`).
import { describe, expect, it } from "bun:test"
import {
  cameraConstraints,
  cameraErrorInfo,
  cameraFileName,
  formatDuration,
  nextZoom,
  normalizeZoomLevels,
  pickVideoMimeType,
  videoExtension,
  zoomCrop,
} from "./camera"

describe("cameraConstraints", () => {
  it("passe facingMode / dimensions / cadence en ideal, audio false", () => {
    expect(cameraConstraints({ facingMode: "environment" })).toEqual({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    })
    expect(cameraConstraints({ facingMode: "user", width: 1280, height: 720, frameRate: 30 })).toEqual({
      video: {
        facingMode: { ideal: "user" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
      audio: false,
    })
  })

  it("sans options ou avec des valeurs invalides → video: true", () => {
    expect(cameraConstraints()).toEqual({ video: true, audio: false })
    expect(cameraConstraints({ width: 0, height: -10 })).toEqual({ video: true, audio: false })
  })
})

describe("zoomCrop", () => {
  it("recadre au centre : zoom 2 → la moitié centrale", () => {
    expect(zoomCrop(1000, 800, 2)).toEqual({ sx: 250, sy: 200, sw: 500, sh: 400 })
  })

  it("zoom 1 (ou < 1, ou illisible) → cadre entier", () => {
    expect(zoomCrop(1000, 800, 1)).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 800 })
    expect(zoomCrop(1000, 800, 0.5)).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 800 })
    expect(zoomCrop(1000, 800, Number.NaN)).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 800 })
  })

  it("dimensions inutilisables → rect nul", () => {
    expect(zoomCrop(0, 800, 2)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 })
    expect(zoomCrop(1000, -1, 2)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 })
  })
})

describe("normalizeZoomLevels / nextZoom", () => {
  it("nettoie et trie les niveaux", () => {
    expect(normalizeZoomLevels([2, 1, 2, 0.5, Number.NaN, 4])).toEqual([1, 2, 4])
    expect(normalizeZoomLevels([])).toEqual([1])
    expect(normalizeZoomLevels(undefined)).toEqual([1])
  })

  it("cycle dans l'ordre puis revient au début", () => {
    expect(nextZoom([1, 2], 1)).toBe(2)
    expect(nextZoom([1, 2], 2)).toBe(1)
    expect(nextZoom([1, 2, 4], 1)).toBe(2)
    expect(nextZoom([1, 2, 4], 4)).toBe(1)
  })

  it("depuis une valeur hors liste → premier niveau supérieur, sinon le premier", () => {
    expect(nextZoom([1, 2, 4], 1.5)).toBe(2)
    expect(nextZoom([1, 2, 4], 9)).toBe(1)
  })
})

describe("formatDuration", () => {
  it("formate en m:ss (secondes sur 2 chiffres)", () => {
    expect(formatDuration(0)).toBe("0:00")
    expect(formatDuration(7000)).toBe("0:07")
    expect(formatDuration(65000)).toBe("1:05")
    expect(formatDuration(600000)).toBe("10:00")
  })

  it("valeurs négatives / illisibles → 0:00", () => {
    expect(formatDuration(-500)).toBe("0:00")
    expect(formatDuration(Number.NaN)).toBe("0:00")
  })
})

describe("cameraFileName", () => {
  it("horodate le nom (photo-YYYYMMDD-HHmmss.ext)", () => {
    const date = new Date(2026, 11, 18, 8, 15, 4)
    expect(cameraFileName("photo", date)).toBe("photo-20261218-081504.jpg")
    expect(cameraFileName("video", date)).toBe("video-20261218-081504.webm")
    expect(cameraFileName("video", date, "mp4")).toBe("video-20261218-081504.mp4")
  })
})

describe("pickVideoMimeType / videoExtension", () => {
  it("prend le premier codec accepté", () => {
    expect(pickVideoMimeType((m) => m === "video/webm")).toBe("video/webm")
    expect(pickVideoMimeType((m) => m.startsWith("video/webm;codecs=vp8"))).toBe("video/webm;codecs=vp8")
  })

  it("aucun codec accepté → undefined (défaut du navigateur)", () => {
    expect(pickVideoMimeType(() => false)).toBeUndefined()
    expect(pickVideoMimeType(() => { throw new Error("boom") })).toBeUndefined()
  })

  it("extension déduite du MIME", () => {
    expect(videoExtension("video/mp4;codecs=h264")).toBe("mp4")
    expect(videoExtension("video/webm;codecs=vp9")).toBe("webm")
    expect(videoExtension(undefined)).toBe("webm")
  })
})

describe("cameraErrorInfo", () => {
  it("mappe les erreurs navigateur en code + message", () => {
    expect(cameraErrorInfo({ name: "NotAllowedError" })).toEqual({ code: "denied", message: "Accès à la caméra refusé" })
    expect(cameraErrorInfo({ name: "NotFoundError" })).toEqual({ code: "not-found", message: "Aucune caméra détectée" })
    expect(cameraErrorInfo({ name: "NotReadableError" }).code).toBe("busy")
    expect(cameraErrorInfo({ name: "OverconstrainedError" }).code).toBe("constraints")
    expect(cameraErrorInfo({ name: "AbortError" }).code).toBe("abort")
    expect(cameraErrorInfo({ name: "TypeError" }).code).toBe("unsupported")
  })

  it("erreur inconnue → code error", () => {
    expect(cameraErrorInfo(new Error("x")).code).toBe("error")
    expect(cameraErrorInfo(null).code).toBe("error")
  })
})
