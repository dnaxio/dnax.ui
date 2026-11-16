// Tests de la pile d'overlays (LIFO) — bun test, sans navigateur.
import { describe, expect, it } from "bun:test"
import { createOverlayStack } from "./overlayStack"

const make = () => {
  const closed: string[] = []
  const stack = createOverlayStack<{ name: string; close: () => void }>()
  const open = (name: string) => {
    const item = { name, close: () => closed.push(name) }
    const dispose = stack.push(item)
    return { item, dispose }
  }
  return { stack, open, closed }
}

describe("createOverlayStack", () => {
  it("closeTop ferme le dernier ouvert (LIFO)", () => {
    const { stack, open, closed } = make()
    open("a")
    open("b")
    open("c")
    expect(stack.size).toBe(3)
    expect(stack.top()?.name).toBe("c")
    expect(stack.closeTop()).toBe(true)
    expect(closed).toEqual(["c"])
    expect(stack.top()?.name).toBe("b")
    expect(stack.closeTop()).toBe(true)
    expect(closed).toEqual(["c", "b"])
  })

  it("closeTop sur une pile vide → false", () => {
    const { stack, closed } = make()
    expect(stack.closeTop()).toBe(false)
    expect(closed).toEqual([])
  })

  it("le désenregistreur est idempotent et ne touche pas les autres", () => {
    const { stack, open, closed } = make()
    const a = open("a")
    open("b")
    a.dispose()
    a.dispose()
    expect(stack.size).toBe(1)
    expect(stack.has(a.item)).toBe(false)
    expect(closed).toEqual([]) // désenregistrer ne ferme pas
  })

  it("remove retire n'importe quel élément", () => {
    const { stack, open } = make()
    const a = open("a")
    const b = open("b")
    const c = open("c")
    expect(stack.remove(b.item)).toBe(true)
    expect(stack.remove(b.item)).toBe(false)
    expect(stack.size).toBe(2)
    expect(stack.top()?.name).toBe("c")
    expect(stack.has(a.item)).toBe(true)
    expect(stack.has(c.item)).toBe(true)
  })

  it("notifie à chaque variation", () => {
    const sizes: number[] = []
    const stack = createOverlayStack<{ close: () => void }>((n) => sizes.push(n))
    const a = { close: () => {} }
    const dispose = stack.push(a)
    dispose()
    stack.push(a)
    stack.closeTop()
    expect(sizes).toEqual([1, 0, 1, 0])
  })

  it("closeTop retire l'élément avant d'appeler close (ré-entrance)", () => {
    const closed: string[] = []
    let stack: ReturnType<typeof createOverlayStack<{ close: () => void }>>
    const dispose = () => {}
    const item = {
      close: () => {
        closed.push("x")
        // simule le watcher du composant qui se désenregistre pendant close()
        stack.remove(item)
      },
    }
    stack = createOverlayStack<{ close: () => void }>()
    void dispose
    stack.push(item)
    stack.closeTop()
    expect(closed).toEqual(["x"])
    expect(stack.size).toBe(0)
  })

  it("clear vide la pile sans fermer", () => {
    const { stack, open, closed } = make()
    open("a")
    open("b")
    stack.clear()
    expect(stack.size).toBe(0)
    expect(closed).toEqual([])
  })
})
