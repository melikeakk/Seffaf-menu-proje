import { sql, init, currentUser } from '../lib/db.js';
const AL = ["Gluten","Süt","Yumurta","Yer fıstığı","Kabuklu yemiş","Soya","Balık","Kabuklu deniz","Kereviz","Hardal","Susam","Sülfit","Acı bakla","Yumuşakça"];
const MEAT = ["", "dana", "kuzu", "kanatlı", "balık", "karışık"];
const cl = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
const items = a => (Array.isArray(a) ? a : []).slice(0, 300).map(x => ({
  c: cl(x.c, 40) || 'Menü', n: cl(x.n, 80), p: cl(x.p, 12), k: cl(x.k, 8), g: cl(x.g, 8),
  meat: MEAT.includes(x.meat) ? x.meat : '', i: cl(x.i, 400),
  a: (Array.isArray(x.a) ? x.a : []).filter(v => AL.includes(v)),
  alc: !!x.alc, pork: !!x.pork, out: !!x.out
})).filter(x => x.n);
export default async function handler(req, res) {
  try {
    await init();
    if (req.method === 'GET' && req.query.slug) {
      const r = await sql`select biz, data, updated from menus where slug = ${String(req.query.slug).toLowerCase()}`;
      if (!r.length) return res.status(404).json({ error: 'Menü bulunamadı' });
      res.setHeader('Cache-Control', 's-maxage=20, stale-while-revalidate=60');
      return res.status(200).json({ biz: r[0].biz, data: r[0].data });
    }
    const u = await currentUser(req);
    if (!u) return res.status(401).json({ error: 'Giriş gerekli' });
    if (req.method === 'GET') {
      const r = await sql`select slug, biz, data from menus where user_id = ${u.id}`;
      return res.status(200).json(r[0]);
    }
    if (req.method === 'PUT') {
      const b = req.body || {}, biz = cl(b.biz, 60) || 'İşletmem', data = JSON.stringify(items(b.items));
      const r = await sql`update menus set biz = ${biz}, data = ${data}::jsonb, updated = now() where user_id = ${u.id} returning slug`;
      return res.status(200).json({ slug: r[0].slug });
    }
    res.status(405).end();
  } catch (e) { res.status(500).json({ error: 'Sunucu hatası' }); }
}
