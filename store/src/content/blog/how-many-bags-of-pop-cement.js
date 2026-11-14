import Link from 'next/link';
import { SITE } from '@/lib/site';
import { formatAmount, slugify } from '@/lib/utils';
import { pick } from './pick';

export const meta = {
  slug: 'how-many-bags-of-pop-cement',
  title: 'How Many Bags of POP Cement Do I Need? (Room-by-Room Guide)',
  description: 'A simple guide to how many 40kg bags of POP cement you need for a ceiling, by room size, plus what else to buy and how to avoid buying too much or too little.',
  published: '2026-10-18',
  faqs: () => [
    {
      q: 'How many bags of POP cement for a 12 by 12 room?',
      a: 'About 5 to 7 bags of 40kg POP cement for a plain ceiling, and about 8 to 10 bags if the ceiling has designs, drops or cornices.',
    },
    {
      q: 'How many square metres does one bag of POP cement cover?',
      a: 'For a plain POP ceiling, plan on roughly 2 to 3 square metres per 40kg bag. Designs, thicker boards and wastage use more.',
    },
    {
      q: 'How many bags of POP cement for a 3-bedroom flat?',
      a: 'For a flat with about 100 square metres of ceiling, plan on roughly 40 to 50 bags for plain ceilings and 55 to 65 bags with designs. Ask your installer to measure before you buy.',
    },
  ],
};

const ROWS = [
  { room: '10 ft × 10 ft (about 9 m²)', plain: '4–5', design: '5–7' },
  { room: '12 ft × 12 ft (about 13 m²)', plain: '5–7', design: '8–10' },
  { room: '14 ft × 14 ft (about 18 m²)', plain: '7–9', design: '10–12' },
  { room: 'Living room, 16 ft × 20 ft (about 30 m²)', plain: '12–15', design: '16–20' },
  { room: '3-bedroom flat (about 100 m² of ceiling)', plain: '40–50', design: '55–65' },
];

export default function Post({ catalog }) {
  const gips = pick(catalog, /white gips|pop cement/i);
  const filas = pick(catalog, /filas|fibre/i);
  const bond = pick(catalog, /metro bond/i);
  const link = (p) => `/products/${p.id}--${slugify(p.name)}`;

  return (
    <>
      <p>
        <strong>Short answer:</strong> for a plain POP ceiling, plan on roughly <strong>one 40kg bag for every 2 to 3 square metres</strong> of
        ceiling. A normal 12 ft × 12 ft bedroom takes about 5 to 7 bags; with designs, about 8 to 10.
      </p>
      <p>
        These are planning figures. The exact number depends on your design, board thickness and your installer&apos;s method, so always
        ask your POP installer to measure before you buy.
      </p>

      <h2>Bags of POP cement by room size</h2>
      <table>
        <thead><tr><th>Room</th><th>Plain ceiling</th><th>With designs</th></tr></thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.room}><td>{r.room}</td><td>{r.plain} bags</td><td>{r.design} bags</td></tr>
          ))}
        </tbody>
      </table>

      <h2>Work it out yourself in three steps</h2>
      <ol>
        <li><strong>Measure the ceiling.</strong> Length × width, in metres. (Feet ÷ 3.28 = metres.) Add up every room.</li>
        <li><strong>Divide by 2.5.</strong> That gives the number of bags for a plain ceiling.</li>
        <li><strong>Add for designs and wastage.</strong> Add about a third for drops, cornices and designs, and round up.</li>
      </ol>
      <p>
        Example: a room 4 m × 4 m is 16 m². 16 ÷ 2.5 = 6.4, so buy 7 bags for a plain ceiling, or about 9 with designs.
      </p>

      <h2>What else to buy with your POP cement</h2>
      <ul>
        <li>
          <strong>Fibre filas</strong>{' '}to reinforce the boards so they don&apos;t crack
          {filas ? <> (<Link href={link(filas)}>{filas.name}</Link>, ₦{formatAmount(filas.price)} per {filas.unit || 'unit'})</> : null}.
        </li>
        <li>
          <strong>Bonding agent</strong> if you are also screeding walls
          {bond ? <> (<Link href={link(bond)}>{bond.name}</Link>, ₦{formatAmount(bond.price)})</> : null}.
        </li>
        <li><strong>Screeding or POP paint</strong> to finish. See <Link href="/products?category=paints">our paints</Link>.</li>
      </ul>
      <p>Not sure of the quantities? Send your room sizes on WhatsApp and we will help you work it out.</p>

      <h2>Avoid these common mistakes</h2>
      <ul>
        <li><strong>Buying exactly the number you calculated.</strong> Boards break and some mix is wasted. Round up by one or two bags.</li>
        <li><strong>Buying too far ahead.</strong> POP cement absorbs moisture. Store bags off the floor, in a dry, covered place, and use them soon.</li>
        <li><strong>Mixing brands in one ceiling.</strong> Different gypsum can set differently. Buy all the bags for a job at once.</li>
      </ul>

      <h2>Buy POP cement in Ajah</h2>
      <p>
        {gips ? <><Link href={link(gips)}>{gips.name}</Link> is ₦{formatAmount(gips.price)} per bag today. </> : null}
        See <Link href="/blog/pop-cement-price-lagos">today&apos;s full POP price list</Link>, order <Link href="/products">online</Link>,
        or WhatsApp <a href={SITE.whatsapp}>{SITE.whatsappDisplay}</a>. Shop: {SITE.address}.
      </p>
    </>
  );
}
