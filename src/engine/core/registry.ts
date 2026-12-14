/**
 * Registro inmutable de variantes. Es genérico sobre la unión de variantes concretas
 * (`KlondikeRules | SpiderRules | …`), así `get` devuelve tipos exactos sin `any`.
 */
export interface VariantRegistry<V extends { readonly id: string }> {
  readonly ids: readonly V['id'][];
  get(id: string): V | undefined;
}

/** Crea un registro. Rechaza ids repetidos. */
export function createRegistry<V extends { readonly id: string }>(
  variants: readonly V[],
): VariantRegistry<V> {
  const byId = new Map<string, V>();
  for (const variant of variants) {
    if (byId.has(variant.id)) {
      throw new Error(`Variante registrada dos veces: ${variant.id}`);
    }
    byId.set(variant.id, variant);
  }
  const ids: readonly V['id'][] = Object.freeze(variants.map((v) => v.id));
  return { ids, get: (id) => byId.get(id) };
}
