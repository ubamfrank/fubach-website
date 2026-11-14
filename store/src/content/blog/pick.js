/** Find a catalog item by a name pattern, for linking products from articles. */
export function pick(catalog, pattern) {
  return catalog.find((p) => pattern.test(p.name) && p.price > 0);
}
