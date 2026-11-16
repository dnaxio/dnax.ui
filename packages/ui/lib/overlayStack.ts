// Pile LIFO d'overlays (dialog, bottom sheet, action sheet, select en mode panneau…).
//
// Logique **pure** (aucun DOM), testée hors navigateur : c'est le cœur du « bouton retour
// ferme le dernier overlay » (`lib/overlayBack.ts` branche l'historique et le router).

export interface OverlayStackItem {
  /** Ferme l'overlay (v-model=false, close(), dismiss()…) */
  close: () => void
}

export interface OverlayStack<T extends OverlayStackItem> {
  /** Ajoute un overlay au sommet — retourne un désenregistreur **idempotent** */
  push: (item: T) => () => void
  /** Retire un overlay (n'importe où dans la pile) — `true` s'il y était */
  remove: (item: T) => boolean
  has: (item: T) => boolean
  /** Overlay du sommet (le dernier ouvert) */
  top: () => T | undefined
  /** Nombre d'overlays ouverts */
  readonly size: number
  /** Ferme **le dernier ouvert** — `true` si un overlay a été fermé */
  closeTop: () => boolean
  /** Vide la pile **sans** fermer les overlays (démontage, reset de test) */
  clear: () => void
}

/**
 * Crée une pile d'overlays. `onChange` est appelé à chaque variation du nombre d'overlays
 * (le gestionnaire d'historique s'en sert pour poser/retirer son marqueur).
 */
export const createOverlayStack = <T extends OverlayStackItem>(
  onChange?: (size: number) => void,
): OverlayStack<T> => {
  const items: T[] = []

  const notify = () => onChange?.(items.length)

  const remove = (item: T): boolean => {
    const i = items.indexOf(item)
    if (i === -1) return false
    items.splice(i, 1)
    notify()
    return true
  }

  return {
    push(item) {
      items.push(item)
      notify()
      let disposed = false
      return () => {
        if (disposed) return
        disposed = true
        remove(item)
      }
    },
    remove,
    has: (item) => items.includes(item),
    top: () => items[items.length - 1],
    get size() {
      return items.length
    },
    closeTop() {
      const item = items[items.length - 1]
      if (!item) return false
      // Retiré **avant** `close()` : un `close` qui déclenche lui-même le désenregistrement
      // (watcher du composant) ne doit pas dépiler deux fois, et la pile doit progresser
      // même si l'overlay se ferme de façon asynchrone.
      items.pop()
      notify()
      item.close()
      return true
    },
    clear() {
      if (!items.length) return
      items.length = 0
      notify()
    },
  }
}
