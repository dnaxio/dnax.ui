import { computed, inject, toValue } from "vue"
import type { ComputedRef, MaybeRefOrGetter } from "vue"
import { qConfigKey } from "./config"
import type { QAppLang } from "./config"

/** Échelle de rayon : none (carré) → lg (très arrondi) */
export type RadiusScale = "none" | "xs" | "sm" | "md" | "lg"

/** Prop `radius` : booléen (forme native du composant, ex. pilule) ou échelle */
export type RadiusProp = boolean | RadiusScale

export const RADIUS_VALUES: Record<RadiusScale, string> = {
  none: "0px",
  xs: "2px",
  sm: "4px",
  md: "8px",
  lg: "16px",
}

export const isRadiusScale = (v: unknown): v is RadiusScale =>
  v === "none" || v === "xs" || v === "sm" || v === "md" || v === "lg"

/** Langue d'application fournie par QConfigProvider ("en" par défaut). */
export function useConfigLang(): ComputedRef<QAppLang> {
  const config = inject(qConfigKey, null)
  return computed(() => config?.lang.value ?? "en")
}

/**
 * Props par défaut d'un composant depuis `theme.componentProps` :
 * `default` (appliqué à tous) puis `<Nom>` (spécifique, prioritaire).
 * Déjà fusionnés avec le parent par QConfigProvider — le plus proche gagne.
 */
export function useComponentProps(name: string): ComputedRef<Record<string, unknown>> {
  const config = inject(qConfigKey, null)
  return computed(() => {
    const all = config?.theme.value.componentProps ?? {}
    const base = all.default ?? {}
    const specific = all[name] ?? {}
    return { ...base, ...specific }
  })
}

/**
 * Prop `radius` effective : prop explicite > composantProps.<Nom> > composantProps.default > undefined.
 * `own` doit être un getter (() => props.radius) pour rester réactif quand la
 * prop change (cas des wrappers comme QInputPassword qui transmettent radius).
 * `undefined` = pas d'arrondi (hérite du `--q-radius` global, 0 par défaut).
 */
export function useRadius(
  name: string,
  own: MaybeRefOrGetter<RadiusProp | undefined> = undefined,
): ComputedRef<RadiusProp | undefined> {
  const defaults = useComponentProps(name)
  return computed(() => resolveRadius(toValue(own), defaults.value.radius as RadiusProp | undefined))
}

/**
 * Résout le radius effectif : la prop explicite (une échelle, ou `true` = forme native)
 * l'emporte sur le défaut du config.
 *
 * ⚠️ `false` = **non renseigné** : Vue caste en `false` toute prop booléenne absente
 * (`radius?: RadiusProp` inclut `boolean`), donc un `<q-card>` sans `radius` recevait
 * `props.radius === false` et `componentProps.QCard.radius` / `componentProps.default.radius`
 * n'étaient **jamais** lus. Pour « carré », c'est l'échelle `none` (0px) — pas `false`.
 */
export function resolveRadius(
  own: RadiusProp | undefined,
  fallback: RadiusProp | undefined,
): RadiusProp | undefined {
  return own === undefined || own === false ? fallback : own
}

/** Valeur CSS concrète d'une échelle de radius (`undefined` si `true` (forme native) ou absent) */
export function radiusValue(radius: RadiusProp | undefined): string | undefined {
  return isRadiusScale(radius) ? RADIUS_VALUES[radius] : undefined
}

/** Style `--q-radius` à poser sur la racine du composant pour une valeur d'échelle. */
export function radiusStyle(radius: RadiusProp | undefined): Record<string, string> | undefined {
  const value = radiusValue(radius)
  return value ? { "--q-radius": value } : undefined
}

/**
 * Style `--q-radius` des composants dont le booléen `radius` vaut une **échelle fixe**
 * (documenté « true = md ») : `true` → `scale`.
 *
 * Les composants à forme native « pilule » (champs, boutons) ne passent **pas** par ici :
 * ils posent leur propre classe (`.q-field--rounded`, `.q-btn--rounded`) — pour eux,
 * `true` ne doit surtout pas devenir un `--q-radius` global qui fuirait aux enfants.
 */
export function radiusStyleNative(
  radius: RadiusProp | undefined,
  scale: RadiusScale = "md",
): Record<string, string> | undefined {
  return radiusStyle(radius === true ? scale : radius)
}
