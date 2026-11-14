/**
 * Server-side order pricing. The browser sends only { item_id, quantity };
 * every price and the total are computed here from the catalog.
 * Delivery is NOT charged online: it is agreed with the customer on WhatsApp after payment,
 * and is free within Ajah on orders of FREE_DELIVERY_FROM or more.
 * Pure functions (no framework imports) so they can be unit tested with `npm test`.
 */

export const FREE_DELIVERY_FROM = 1000000;
export const FREE_DELIVERY_AREA = 'Ajah';

/** True when the delivery address (or city) says Ajah. Whole word, any case. */
export function isInFreeDeliveryArea(customer) {
  const text = `${customer?.address ?? ''} ${customer?.city ?? ''}`;
  return /\bajah\b/i.test(text);
}

/** Free delivery only within Ajah on orders of FREE_DELIVERY_FROM or more. Used for messaging; it never changes the amount charged. */
export function qualifiesForFreeDelivery(subtotal, customer) {
  return customer?.fulfilment === 'delivery' && subtotal >= FREE_DELIVERY_FROM && isInFreeDeliveryArea(customer);
}

export const MAX_LINE_QUANTITY = 999;

/** @returns {{lines, subtotal, total, totalKobo, freeDelivery}} or throws Error with a customer-safe message */
export function priceOrder(requested, catalog, customer = null) {
  if (!Array.isArray(requested) || requested.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const byId = new Map(catalog.map((item) => [String(item.item_id), item]));
  const merged = new Map();

  for (const entry of requested) {
    const id = String(entry?.item_id ?? '');
    const quantity = entry?.quantity;

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) {
      throw new Error(`Invalid quantity for item ${id || '(missing id)'}.`);
    }
    const item = byId.get(id);
    if (!item) throw new Error(`Unknown item ${id}. Please refresh your cart.`);
    if (!item.available) throw new Error(`${item.name} is out of stock.`);

    merged.set(id, (merged.get(id) || 0) + quantity);
  }

  const lines = [...merged].map(([id, quantity]) => {
    const item = byId.get(id);
    if (quantity > MAX_LINE_QUANTITY) throw new Error(`Invalid quantity for item ${id}.`);
    return {
      item_id: id,
      name: item.name,
      description: item.description || '',
      price: item.price,
      quantity,
    };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const total = subtotal; // products only: delivery is agreed on WhatsApp, not charged here

  return {
    lines,
    subtotal,
    total,
    totalKobo: Math.round(total * 100),
    freeDelivery: qualifiesForFreeDelivery(subtotal, customer),
  };
}

export const FULFILMENT = ['pickup', 'delivery'];

/** A phone number with 10 to 15 digits (spaces, dashes and a leading + allowed). */
export function isPhoneNumber(value) {
  const digits = String(value ?? '').replace(/[\s()-]/g, '').replace(/^\+/, '');
  return /^\d{10,15}$/.test(digits);
}

/**
 * Trim and check the customer details.
 * Pickup: name, email, phone. Delivery: also an address and a WhatsApp number,
 * because the delivery price is agreed on WhatsApp and paid to the driver on delivery.
 */
export function validateCustomer(input) {
  if (!input || typeof input !== 'object') throw new Error('Missing customer details.');
  const s = (v) => (typeof v === 'string' ? v.trim() : '');

  const fulfilment = s(input.fulfilment);
  if (!FULFILMENT.includes(fulfilment)) throw new Error('Please choose pick up or delivery.');
  const delivery = fulfilment === 'delivery';

  const customer = {
    name: s(input.name),
    email: s(input.email),
    phone: s(input.phone),
    fulfilment,
    address: delivery ? s(input.address) : '',
    city: delivery ? s(input.city) || 'Lagos' : '',
    whatsapp: delivery ? s(input.whatsapp) : '',
  };

  if (!customer.name) throw new Error('Please enter your full name.');
  if (!customer.email.includes('@')) throw new Error('Please enter a valid email.');
  if (!isPhoneNumber(customer.phone)) throw new Error('Please enter a valid phone number.');
  if (delivery && !customer.address) throw new Error('Please enter your delivery address.');
  if (delivery && !isPhoneNumber(customer.whatsapp)) throw new Error('Please enter a valid WhatsApp number for delivery.');
  return customer;
}
