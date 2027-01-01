// File format — logique pure de `QFileFormat` (libellé, famille, tailles). Aucun DOM.
import { describe, expect, it } from "bun:test"
import {
  FILE_FORMAT_COLORS,
  FILE_FORMAT_CORNER_MAX,
  FILE_FORMAT_GLYPHS,
  FILE_FORMAT_MAX_LABEL,
  FILE_FORMAT_SIZES,
  FILE_FORMAT_VARIANTS,
  fileFormatCornerUnits,
  fileFormatExtension,
  fileFormatKind,
  fileFormatLabel,
  fileFormatPagePath,
  fileFormatSizePx,
  isFileFormatSize,
  isFileFormatVariant,
} from "./fileFormat"

describe("fileFormat : extension et libellé", () => {
  it("lit l'extension d'un nom de fichier (dernier point, minuscules)", () => {
    expect(fileFormatExtension("rapport.pdf")).toBe("pdf")
    expect(fileFormatExtension("Photo.JPG")).toBe("jpg")
    expect(fileFormatExtension("archive.tar.gz")).toBe("gz")
    expect(fileFormatExtension("/tmp/dossier/notes.md")).toBe("md")
    expect(fileFormatExtension("sans-extension")).toBe("")
    expect(fileFormatExtension("trailing.")).toBe("")
    expect(fileFormatExtension("")).toBe("")
    expect(fileFormatExtension(undefined)).toBe("")
  })

  it("imprime le format en majuscules depuis un nom ou un format nu", () => {
    expect(fileFormatLabel("rapport.pdf")).toBe("PDF")
    expect(fileFormatLabel("archive.tar.gz")).toBe("GZ")
    expect(fileFormatLabel("PDF")).toBe("PDF")
    expect(fileFormatLabel("xlsx")).toBe("XLSX")
    expect(fileFormatLabel("")).toBe("FILE")
    expect(fileFormatLabel(null)).toBe("FILE")
  })

  it("borne le libellé à FILE_FORMAT_MAX_LABEL caractères", () => {
    expect(FILE_FORMAT_MAX_LABEL).toBe(6)
    expect(fileFormatLabel("un-très-long-format")).toBe("UN-TRÈ")
    expect(fileFormatLabel("averylongextension.ooood")).toBe("OOOOD")
  })
})

describe("fileFormat : famille (couleur + glyphe)", () => {
  it("classe les formats courants", () => {
    expect(fileFormatKind("rapport.pdf")).toBe("pdf")
    expect(fileFormatKind("lettre.docx")).toBe("document")
    expect(fileFormatKind("budget.xlsx")).toBe("spreadsheet")
    expect(fileFormatKind("deck.pptx")).toBe("presentation")
    expect(fileFormatKind("photo.jpeg")).toBe("image")
    expect(fileFormatKind("clip.mp4")).toBe("video")
    expect(fileFormatKind("annonce.mp3")).toBe("audio")
    expect(fileFormatKind("backup.zip")).toBe("archive")
    expect(fileFormatKind("data.json")).toBe("code")
    expect(fileFormatKind("notes.txt")).toBe("text")
  })

  it("accepte aussi un format seul, sans extension", () => {
    expect(fileFormatKind("PDF")).toBe("pdf")
    expect(fileFormatKind("mp4")).toBe("video")
  })

  it("reste `file` pour l'inconnu ou le vide", () => {
    expect(fileFormatKind("mystere.xyz")).toBe("file")
    expect(fileFormatKind("")).toBe("file")
    expect(fileFormatKind(undefined)).toBe("file")
  })

  it("chaque famille a une couleur (token CSS ou hex) et un glyphe Iconify", () => {
    for (const kind of Object.keys(FILE_FORMAT_COLORS) as (keyof typeof FILE_FORMAT_COLORS)[]) {
      expect(FILE_FORMAT_COLORS[kind].color).toMatch(/^(var\(--|#)/)
      expect(FILE_FORMAT_COLORS[kind].foreground).toMatch(/^(var\(--|#)/)
      expect(FILE_FORMAT_GLYPHS[kind]).toMatch(/^lucide:/)
    }
  })
})

describe("fileFormat : tailles et variantes", () => {
  it("reconnaît les tailles nommées et les variantes", () => {
    expect(isFileFormatSize("md")).toBe(true)
    expect(isFileFormatSize("xl")).toBe(false)
    expect(isFileFormatVariant("soft")).toBe(true)
    expect(isFileFormatVariant("ghost")).toBe(false)
    expect(FILE_FORMAT_VARIANTS).toEqual(["solid", "soft", "outline", "neutral"])
  })

  it("les tailles croissent de xs à lg", () => {
    const w = (s: keyof typeof FILE_FORMAT_SIZES) => Number.parseInt(FILE_FORMAT_SIZES[s])
    expect(w("xs")).toBeLessThan(w("sm"))
    expect(w("sm")).toBeLessThan(w("md"))
    expect(w("md")).toBeLessThan(w("lg"))
  })
})

describe("fileFormat : géométrie des coins (radius)", () => {
  it("le chemin par défaut est la page à coin replié, coins de 2 unités", () => {
    const d = fileFormatPagePath()
    expect(d).toBe("M8 2 H28 L38 12 V44 a2 2 0 0 1 -2 2 H8 a2 2 0 0 1 -2 -2 V4 a2 2 0 0 1 2 -2 Z")
    // la diagonale du coin replié reste : (28,2) → (38,12)
    expect(d).toContain("L38 12")
    expect(d.startsWith("M8 2")).toBe(true)
  })

  it("radius 0 = coins carrés (aucun arc)", () => {
    const d = fileFormatPagePath(0)
    expect(d).toBe("M6 2 H28 L38 12 V46 H6 Z")
    expect(d).not.toContain("a")
  })

  it("un radius plus grand arrondit les trois coins (haut-gauche, bas-gauche, bas-droite)", () => {
    const d = fileFormatPagePath(8)
    expect(d.match(/a8 8 0 0 1/g)).toHaveLength(3)
    expect(d).toBe("M14 2 H28 L38 12 V38 a8 8 0 0 1 -8 8 H14 a8 8 0 0 1 -8 -8 V10 a8 8 0 0 1 8 -8 Z")
  })

  it("le rayon est borné pour ne pas manger le coin replié", () => {
    expect(fileFormatPagePath(99)).toBe(fileFormatPagePath(FILE_FORMAT_CORNER_MAX))
    expect(fileFormatPagePath(-5)).toBe(fileFormatPagePath(0))
    expect(fileFormatPagePath(Number.NaN)).toBe(fileFormatPagePath(0))
  })

  it("convertit un radius CSS px en unités du viewBox, à l'échelle de la page", () => {
    expect(fileFormatSizePx("40px")).toBe(40)
    expect(fileFormatSizePx("2rem")).toBe(40) // unité inconnue → repli sur md
    expect(fileFormatCornerUnits("40px", 8)).toBe(8)
    expect(fileFormatCornerUnits("80px", 8)).toBe(4) // même 8 px sur une page 2× plus large
    expect(fileFormatCornerUnits("20px", 4)).toBe(8)
    expect(fileFormatCornerUnits("40px", 0)).toBe(0)
    expect(fileFormatCornerUnits("40px", 200)).toBe(FILE_FORMAT_CORNER_MAX)
  })
})
