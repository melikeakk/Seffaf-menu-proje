import crypto from 'node:crypto';
import { sql, init, sha, getCookie, currentUser } from '../lib/db.js';
const hash = (p, s = crypto.randomBytes(16).toString('hex')) => s + ':' + crypto.scryptSync(p, s, 32).toString('hex');
const same = (p, h) => { const [s, x] = h.split(':'); const y = crypto.scryptSync(p, s, 32).toString('hex'); return crypto.timingSafeEqual(Buffer.from(x), Buffer.from(y)); };
const slugify = s => s.toLowerCase().replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'menu';
async function startSession(res, id) {
  const t = crypto.randomBytes(32).toString('hex');
  await sql`insert into sessions(th, user_id, exp) values(${sha(t)}, ${id}, now() + interval '30 days')`;
  res.setHeader('Set-Cookie', `sm=${t}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`);
}
export default async function handler(req, res) {
  try {
    await init();
    if (req.method === 'GET') return res.status(200).json({ user: await currentUser(req) });
    if (req.method !== 'POST') return res.status(405).end();
    const a = req.query.a, b = req.body || {};
    if (a === 'logout') {
      const t = getCookie(req, 'sm'); if (t) await sql`delete from sessions where th = ${sha(t)}`;
      res.setHeader('Set-Cookie', 'sm=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');
      return res.status(200).json({ ok: true });
    }
    const email = String(b.email || '').trim().toLowerCase().slice(0, 120), pw = String(b.pw || '');
    if (!/^\S+@\S+\.\S+$/.test(email) || pw.length < 8 || pw.length > 100) return res.status(400).json({ error: 'Geçerli bir e-posta ve en az 8 karakterli şifre girin.' });
    if (a === 'register') {
      const r = await sql`insert into users(email, pw) values(${email}, ${hash(pw)}) on conflict(email) do nothing returning id`;
      if (!r.length) return res.status(409).json({ error: 'Bu e-posta zaten kayıtlı.' });
      const slug = slugify(email.split('@')[0]) + '-' + crypto.randomBytes(3).toString('hex');
      await sql`insert into menus(user_id, slug, biz) values(${r[0].id}, ${slug}, ${'İşletmem'})`;
      await startSession(res, r[0].id);
      return res.status(200).json({ ok: true });
    }
    if (a === 'login') {
      const r = await sql`select id, pw from users where email = ${email}`;
      if (!r.length || !same(pw, r[0].pw)) return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
      await startSession(res, r[0].id);
      return res.status(200).json({ ok: true });
    }
    res.status(400).json({ error: 'Geçersiz istek.' });
  } catch (e) { res.status(500).json({ error: 'Sunucu hatası.' }); }
}
