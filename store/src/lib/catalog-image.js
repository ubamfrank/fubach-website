/**
 * True only when the id belongs to a listed catalog item that has a picture.
 * The image route checks this before calling Zoho, so unknown ids never cost a Zoho API call.
 */
export function catalogHasImage(items, id) {
  if (typeof id !== 'string' || !/^\d+$/.test(id) || !Array.isArray(items)) return false;
  return items.some((item) => String(item?.item_id ?? item?.id) === id && Boolean(item?.image));
}
