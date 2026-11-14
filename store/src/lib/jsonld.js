const LS = String.fromCharCode(0x2028);
const PS = String.fromCharCode(0x2029);
const BS = String.fromCharCode(92); // backslash, built at runtime so no tool can collapse it

/** Serialize JSON-LD for a <script> tag: escape <, U+2028 and U+2029 so catalog text can't break out. */
export function safeJsonLd(data) {
  return JSON.stringify(data)
    .split('<').join(BS + 'u003c')
    .split(LS).join(BS + 'u2028')
    .split(PS).join(BS + 'u2029');
}
