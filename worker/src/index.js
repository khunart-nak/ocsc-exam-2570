// ตัวกลางระหว่างเว็บสนามซ้อม ก.พ. กับ Gemini: เก็บคีย์ไว้ฝั่งเซิร์ฟเวอร์ จำกัดจำนวนคำถาม และจำคำตอบที่ถามซ้ำ
import { account, User } from './account.js';
export { User };
const RULES = `คุณเป็นติวเตอร์สอบ ก.พ. ภาค ก ผู้เรียนบางคนเป็นผู้สูงอายุ ตอบภาษาไทยง่าย ๆ ประโยคสั้น ตรงคำถาม ไม่เกินราว 200 คำ
เริ่มจากคำตอบหรือจุดที่น่าจะติด แล้วอธิบายทีละขั้น คิดทวนเฉลยที่ให้มาด้วยตัวเอง ถ้าเห็นว่าผิดให้บอกตรง ๆ
เรื่องกฎหมาย ถ้าไม่แน่ใจเลขมาตรา จำนวนวัน หรือการแก้ไขล่าสุด ให้บอกว่าไม่แน่ใจและให้ตรวจตัวบท ห้ามแต่งข้อมูล ห้ามอ้างว่ารู้ข้อสอบจริง
ตอบเฉพาะเรื่องการเรียนและการเตรียมสอบ ถ้าถามเรื่องอื่นให้ชวนกลับมาอย่างสุภาพ
ตอบเป็นข้อความธรรมดา ขึ้นบรรทัดใหม่ได้ ไม่ใช้ markdown ไม่ใช้ตาราง ไม่ใช้ LaTeX พูดสุภาพโดยใช้คำว่า ครับ เท่าที่จำเป็น
หลักที่ต้องยึดเมื่อถามเรื่องกฎหมาย:
- คำสั่งทางปกครองมีผลเฉพาะรายหรือเฉพาะกรณี ส่วนกฎมีผลเป็นการทั่วไป ได้แก่ พระราชกฤษฎีกา กฎกระทรวง ประกาศกระทรวง ข้อบัญญัติท้องถิ่น ระเบียบ ข้อบังคับ หรือบทบัญญัติอื่นที่มีผลทั่วไป พระราชบัญญัติไม่ใช่ “กฎ” ตามกฎหมายวิธีปฏิบัติราชการทางปกครอง
- รักษาราชการแทน ใช้เมื่อไม่มีผู้ดำรงตำแหน่งหรือปฏิบัติราชการไม่ได้ ส่วนปฏิบัติราชการแทน เกิดจากการมอบอำนาจเป็นหนังสือ
- จังหวัดเป็นนิติบุคคล อำเภอไม่เป็น กรุงเทพมหานครเป็นราชการส่วนท้องถิ่นรูปแบบพิเศษ`;
const API = 'https://generativelanguage.googleapis.com/v1beta/';
const PER_NETWORK = 30, PER_DAY = 400, KEEP = 60 * 60 * 24 * 30;

const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const str = (x, n) => typeof x === 'string' ? x.trim().slice(0, n) : '';
const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); // วันที่ตามเวลาไทย

// นับแบบประมาณ: KV ไม่ได้ล็อก คำถามที่มาพร้อมกันอาจนับขาดไปบ้าง
async function bump(kv, key, max) {
  const n = +(await kv.get(key)) || 0;
  if (n >= max) return false;
  try { await kv.put(key, String(n + 1), { expirationTtl: 172800 }); } catch {}
  return true;
}

async function gemini(env, contents) {
  const models = (env.MODELS || 'gemini-flash-latest,gemini-flash-lite-latest').split(',').map(s => s.trim()).filter(Boolean);
  let quota = false;
  for (const [i, m] of models.entries()) {
    let r;
    try {
      r = await fetch(`${API}models/${m}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(i < models.length - 1 ? 15000 : 30000) /* ตัวแรกช้าให้ข้ามไปตัวถัดไป */,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: RULES }] }, contents, generationConfig: { maxOutputTokens: 4096 } })
      });
    } catch { continue; }
    if (r.status === 429) { quota = true; continue; }
    if (r.status === 400 || r.status === 401 || r.status === 403) { console.error(m, r.status, (await r.text()).slice(0, 300)); return { error: 'setup' }; }
    if (!r.ok) continue;
    const c = (await r.json()).candidates?.[0];
    const text = (c?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('').trim().replace(/ครับ(\s*ครับ)+/g, 'ครับ');
    if (text) return { text, truncated: c.finishReason === 'MAX_TOKENS' };
  }
  return { error: quota ? 'quota' : 'busy' };
}

async function status(env) {
  let key = 'ยังไม่ได้ใส่คีย์ Gemini ✗';
  if (env.GEMINI_KEY) {
    try { const r = await fetch(API + 'models?pageSize=1', { headers: { 'x-goog-api-key': env.GEMINI_KEY }, signal: AbortSignal.timeout(10000) }); key = r.ok ? 'คีย์ Gemini ใช้ได้ ✓' : `คีย์ Gemini ใช้ไม่ได้ (รหัส ${r.status}) ✗`; }
    catch { key = 'ติดต่อ Gemini ไม่ได้ ลองเปิดหน้านี้ใหม่'; }
  }
  return new Response(`ตัวกลางช่องถาม สนามซ้อม ก.พ.\n\n${key}\n${env.LIMIT ? 'ตัวนับจำนวนคำถามพร้อม ✓' : 'ยังไม่ได้ผูกตัวนับ KV ชื่อ LIMIT ✗'}\n${env.GOOGLE_CLIENT_ID && env.USERS ? 'ล็อกอินด้วย Google ตั้งค่าแล้ว' : 'ล็อกอินด้วย Google ยังไม่ได้ตั้งค่า'}\n\nถ้าขึ้น ✓ ทั้งสองบรรทัด ช่องถามพร้อมใช้\n`, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '', ok = (env.ORIGINS || '').split(',').map(s => s.trim()).includes(origin);
    const cors = ok ? { 'access-control-allow-origin': origin, vary: 'origin' } : {};
    const send = (body, code = 200) => Response.json(body, { status: code, headers: cors });
    const path = new URL(req.url).pathname;
    if (req.method === 'GET' && path === '/') return status(env);
    if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: { ...cors, 'access-control-allow-methods': 'GET, POST, PUT, DELETE', 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '86400' } });
    if (!ok) return send({ error: 'forbidden' }, 403);
    if (path !== '/') return account(path, req, env, send);
    if (req.method !== 'POST') return send({ error: 'forbidden' }, 403);
    if (!env.GEMINI_KEY || !env.LIMIT) return send({ error: 'setup' }, 500);

    let b;
    try { const raw = await req.text(); if (raw.length > 30000) return send({ error: 'too_long' }, 413); b = JSON.parse(raw); } catch { return send({ error: 'bad' }, 400); }
    const question = str(b?.question, 1000), context = str(b?.context, 4000);
    const history = (Array.isArray(b?.history) ? b.history : []).slice(-3).map(h => ({ q: str(h?.q, 1000), a: str(h?.a, 2500) })).filter(h => h.q && h.a);
    if (!question) return send({ error: 'bad' }, 400);

    const saved = history.length ? null : 'a:' + await sha(RULES + '\n' + context + '\n' + question);
    if (saved) { const hit = await env.LIMIT.get(saved, 'json'); if (hit) return send(hit); }

    const d = today(), who = await sha(d + (req.headers.get('cf-connecting-ip') || ''));
    if (!await bump(env.LIMIT, `n:${d}:${who.slice(0, 24)}`, PER_NETWORK)) return send({ error: 'limit' }, 429);
    if (!await bump(env.LIMIT, `t:${d}`, PER_DAY)) return send({ error: 'quota' }, 429);

    const contents = [...history.flatMap(h => [{ role: 'user', parts: [{ text: h.q }] }, { role: 'model', parts: [{ text: h.a }] }]),
      { role: 'user', parts: [{ text: (context ? context + '\n\n' : '') + 'คำถามของผู้เรียน: ' + question }] }];
    const out = await gemini(env, contents);
    if (out.error) return send(out, out.error === 'quota' ? 429 : 502);
    if (saved && !out.truncated) try { await env.LIMIT.put(saved, JSON.stringify(out), { expirationTtl: KEEP }); } catch {}
    return send(out);
  }
};
