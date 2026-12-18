import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';
export const sql = neon(process.env.DATABASE_URL || process.env.POSTGRES_URL);
let ready;
export function init() {
  return (ready ||= (async () => {
    await sql`create table if not exists users(id serial primary key, email text unique not null, pw text not null, created timestamptz default now())`;
    await sql`create table if not exists sessions(th text primary key, user_id int not null references users(id) on delete cascade, exp timestamptz not null)`;
    await sql`create table if not exists menus(id serial primary key, user_id int unique not null references users(id) on delete cascade, slug text unique not null, biz text not null, data jsonb not null default '[]'::jsonb, updated timestamptz default now())`;
  })().catch(e => { ready = null; throw e; }));
}
export const sha = s => crypto.createHash('sha256').update(s).digest('hex');
export const getCookie = (req, n) => { const m = (req.headers.cookie || '').match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? m[1] : null; };
export async function currentUser(req) {
  await init();
  const t = getCookie(req, 'sm'); if (!t) return null;
  const r = await sql`select u.id, u.email from sessions s join users u on u.id = s.user_id where s.th = ${sha(t)} and s.exp > now()`;
  return r[0] || null;
}
