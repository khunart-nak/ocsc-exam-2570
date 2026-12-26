// บัญชีผู้ใช้: ล็อกอินด้วย Google แล้วเก็บความคืบหน้าแยกคนละที่เก็บ ไม่เก็บอีเมลหรือชื่อไว้บนเซิร์ฟเวอร์
const CERTS = 'https://www.googleapis.com/oauth2/v3/certs', DAYS = 180 * 864e5, MAX = 900000;
const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const part = s => JSON.parse(new TextDecoder().decode(raw(s)));

let keys = { at: 0, list: [] };
async function keyFor(kid) {
  const find = () => keys.list.find(k => k.kid === kid);
  const age = Date.now() - keys.at;
  if (age > 36e5 || (!find() && age > 6e4)) {
    const r = await fetch(CERTS, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw Error('certs');
    keys = { at: Date.now(), list: (await r.json()).keys || [] };
  }
  return find();
}

// คืนข้อมูลผู้ใช้เมื่อบัตรผ่านของ Google ถูกต้องจริง ไม่เช่นนั้นคืน null
export async function verify(jwt, aud) {
  let h, p, sig, body;
  try { const a = String(jwt).split('.'); if (a.length !== 3) return null; h = part(a[0]); p = part(a[1]); sig = raw(a[2]); body = enc.encode(a[0] + '.' + a[1]); } catch { return null; }
  if (h.alg !== 'RS256' || p.aud !== aud || !['https://accounts.google.com', 'accounts.google.com'].includes(p.iss) || !p.sub || !(p.exp * 1000 > Date.now() - 6e4)) return null;
  const k = await keyFor(h.kid);
  if (!k) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, body) ? p : null;
}

const call = async (env, uid, op, data) => (await env.USERS.get(env.USERS.idFromName(uid)).fetch('https://user/', { method: 'POST', body: JSON.stringify({ op, ...data }) })).json();

export async function account(path, req, env, send) {
  if (!env.USERS || !env.GOOGLE_CLIENT_ID) return send({ error: 'setup' }, 500);
  const text = req.method === 'GET' ? '' : await req.text();
  if (text.length > MAX) return send({ error: 'too_long' }, 413);
  let b = {};
  if (text) try { b = JSON.parse(text) || {}; } catch { return send({ error: 'bad' }, 400); }

  if (path === '/login' && req.method === 'POST') {
    let p;
    try { p = await verify(b.credential, env.GOOGLE_CLIENT_ID); } catch { return send({ error: 'busy' }, 502); }
    if (!p) return send({ error: 'auth' }, 401);
    const uid = await sha('google:' + p.sub), secret = hex(crypto.getRandomValues(new Uint8Array(32)));
    await call(env, uid, 'login', { hash: await sha(secret) });
    return send({ token: uid + '.' + secret, id: uid.slice(0, 16), name: String(p.name || 'ผู้ใช้').slice(0, 80) });
  }
  const [, uid, secret] = (req.headers.get('authorization') || '').match(/^Bearer ([0-9a-f]{64})\.([0-9a-f]{64})$/) || [];
  if (!uid) return send({ error: 'auth' }, 401);
  const op = path === '/logout' && req.method === 'POST' ? 'logout' : path === '/me' ? { GET: 'read', PUT: 'write', DELETE: 'erase' }[req.method] : null;
  if (!op) return send({ error: 'bad' }, 404);
  if (op === 'write' && !(b.S && typeof b.S === 'object' && b.S.v === 1 && Number.isInteger(b.rev))) return send({ error: 'bad' }, 400);
  const r = await call(env, uid, op, { hash: await sha(secret), S: b.S, rev: b.rev });
  return send(r, r.error === 'auth' ? 401 : r.error === 'conflict' ? 409 : 200);
}

// หนึ่งคนต่อหนึ่งที่เก็บ rev กันเครื่องหนึ่งเขียนทับอีกเครื่อง
export class User {
  constructor(state) { this.db = state.storage; this.state = state; }
  fetch(req) {
    return this.state.blockConcurrencyWhile(async () => {
      const { op, hash, S, rev } = await req.json(), now = Date.now();
      let list = ((await this.db.get('sessions')) || []).filter(s => s.until > now);
      if (op === 'login') { await this.db.put('sessions', [...list, { hash, until: now + DAYS }].slice(-10)); return Response.json({ ok: 1 }); }
      if (!list.some(s => s.hash === hash)) return Response.json({ error: 'auth' });
      if (op === 'logout') { await this.db.put('sessions', list.filter(s => s.hash !== hash)); return Response.json({ ok: 1 }); }
      if (op === 'erase') { await this.db.deleteAll(); return Response.json({ ok: 1 }); }
      const d = (await this.db.get('data')) || { rev: 0, S: null };
      if (op === 'read') return Response.json(d);
      if (rev !== d.rev) return Response.json({ error: 'conflict', ...d });
      await this.db.put('data', { rev: rev + 1, S });
      return Response.json({ rev: rev + 1 });
    });
  }
}
