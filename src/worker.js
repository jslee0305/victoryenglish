/* =============================================================
   빅토리영어학원 회원·수강신청 서버 (Cloudflare Worker + D1)
   - /api/ 로 시작하는 주소만 이 파일이 처리하고, 나머지는 public/ 파일을 그대로 보여 줍니다.
   - 데이터베이스(D1) 이름: DB / 관리자 비밀번호: 비밀 변수 ADMIN_PASSWORD
   ============================================================= */

const SESSION_DAYS = 30;
const ADMIN_HOURS = 12;
const STATUSES = ['신청', '청구', '확정', '취소'];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS members (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     parent_name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE,
     pw_hash TEXT NOT NULL, pw_salt TEXT NOT NULL,
     child_name TEXT NOT NULL, school TEXT NOT NULL, grade TEXT NOT NULL,
     agreed_at TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token TEXT PRIMARY KEY, member_id INTEGER NOT NULL, role TEXT NOT NULL, expires_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS applications (
     id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INTEGER NOT NULL,
     student_name TEXT NOT NULL, school TEXT NOT NULL, grade TEXT NOT NULL,
     group_id TEXT NOT NULL, class_label TEXT NOT NULL, memo TEXT NOT NULL DEFAULT '',
     status TEXT NOT NULL DEFAULT '신청', admin_note TEXT NOT NULL DEFAULT '',
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_fail (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until TEXT NOT NULL)`
];
let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  schemaReady = true;
}

/* ---------- 도구 ---------- */
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const now = () => new Date().toISOString();
const addMs = ms => new Date(Date.now() + ms).toISOString();
function randomHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); }

async function hashPassword(pw, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return hex(bits);
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}
const err = (msg, status = 400) => json({ error: msg }, status);
function cookie(name, value, maxAgeSec) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;
}
function getCookie(req, name) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + name + '=([^;]+)'));
  return m ? m[1] : null;
}
const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const normPhone = v => String(v || '').replace(/\D/g, '');

async function readBody(req) {
  try { return await req.json(); } catch { return {}; }
}
async function session(env, req, role) {
  const token = getCookie(req, role === 'admin' ? 'va' : 'vs');
  if (!token) return null;
  const row = await env.DB.prepare('SELECT * FROM sessions WHERE token=? AND role=? AND expires_at>?').bind(token, role, now()).first();
  return row ? { token, memberId: row.member_id } : null;
}
// 로그인 실패 5번이면 10분 잠금
async function tooMany(env, key) {
  const r = await env.DB.prepare('SELECT * FROM login_fail WHERE key=?').bind(key).first();
  return r && r.count >= 5 && r.until > now();
}
async function fail(env, key) {
  const r = await env.DB.prepare('SELECT * FROM login_fail WHERE key=?').bind(key).first();
  const count = r && r.until > now() ? r.count + 1 : 1;
  await env.DB.prepare('INSERT OR REPLACE INTO login_fail(key,count,until) VALUES(?,?,?)').bind(key, count, addMs(10 * 60e3)).run();
}
const clearFail = (env, key) => env.DB.prepare('DELETE FROM login_fail WHERE key=?').bind(key).run();

/* ---------- 학부모 ---------- */
async function signup(env, req) {
  const b = await readBody(req);
  const m = {
    parent_name: clean(b.parent_name, 30), phone: normPhone(b.phone), password: String(b.password || ''),
    child_name: clean(b.child_name, 30), school: clean(b.school, 40), grade: clean(b.grade, 20)
  };
  if (!m.parent_name || !m.child_name || !m.school || !m.grade) return err('빈 칸을 모두 채워 주세요.');
  if (!/^01\d{8,9}$/.test(m.phone)) return err('휴대폰 번호를 확인해 주세요.');
  if (m.password.length < 6 || m.password.length > 64) return err('비밀번호는 6자 이상으로 정해 주세요.');
  if (!b.agree) return err('개인정보 수집·이용에 동의해 주세요.');
  const exists = await env.DB.prepare('SELECT id FROM members WHERE phone=?').bind(m.phone).first();
  if (exists) return err('이미 가입된 휴대폰 번호예요. 로그인해 주세요.');
  const salt = randomHex(16);
  const hash = await hashPassword(m.password, salt);
  const t = now();
  const r = await env.DB.prepare(`INSERT INTO members(parent_name,phone,pw_hash,pw_salt,child_name,school,grade,agreed_at,created_at)
    VALUES(?,?,?,?,?,?,?,?,?)`).bind(m.parent_name, m.phone, hash, salt, m.child_name, m.school, m.grade, t, t).run();
  return startSession(env, r.meta.last_row_id, 'member');
}
async function startSession(env, memberId, role) {
  const token = randomHex(32);
  const ms = role === 'admin' ? ADMIN_HOURS * 3600e3 : SESSION_DAYS * 86400e3;
  await env.DB.prepare('INSERT INTO sessions(token,member_id,role,expires_at) VALUES(?,?,?,?)').bind(token, memberId, role, addMs(ms)).run();
  return json({ ok: true }, 200, { 'set-cookie': cookie(role === 'admin' ? 'va' : 'vs', token, ms / 1000) });
}
async function login(env, req) {
  const b = await readBody(req);
  const phone = normPhone(b.phone);
  if (await tooMany(env, 'm:' + phone)) return err('비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요.', 429);
  const m = await env.DB.prepare('SELECT * FROM members WHERE phone=?').bind(phone).first();
  if (!m || !safeEqual(await hashPassword(String(b.password || ''), m.pw_salt), m.pw_hash)) {
    await fail(env, 'm:' + phone);
    return err('휴대폰 번호나 비밀번호가 맞지 않아요.', 401);
  }
  await clearFail(env, 'm:' + phone);
  return startSession(env, m.id, 'member');
}
async function logout(env, req, role) {
  const s = await session(env, req, role);
  if (s) await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(s.token).run();
  return json({ ok: true }, 200, { 'set-cookie': cookie(role === 'admin' ? 'va' : 'vs', '', 0) });
}
async function me(env, req) {
  const s = await session(env, req, 'member');
  if (!s) return json({ member: null });
  const m = await env.DB.prepare('SELECT id,parent_name,phone,child_name,school,grade FROM members WHERE id=?').bind(s.memberId).first();
  const apps = await env.DB.prepare('SELECT id,student_name,school,grade,group_id,class_label,memo,status,created_at FROM applications WHERE member_id=? ORDER BY id DESC').bind(s.memberId).all();
  return json({ member: m, applications: apps.results });
}
async function apply(env, req) {
  const s = await session(env, req, 'member');
  if (!s) return err('로그인이 필요해요.', 401);
  const b = await readBody(req);
  const a = {
    student_name: clean(b.student_name, 30), school: clean(b.school, 40), grade: clean(b.grade, 20),
    group_id: clean(b.group_id, 20), class_label: clean(b.class_label, 120), memo: clean(b.memo, 500)
  };
  if (!a.student_name || !a.school || !a.grade || !a.group_id || !a.class_label) return err('학생 정보와 신청할 반을 확인해 주세요.');
  const dup = await env.DB.prepare("SELECT id FROM applications WHERE member_id=? AND student_name=? AND class_label=? AND status!='취소'")
    .bind(s.memberId, a.student_name, a.class_label).first();
  if (dup) return err('이미 신청한 반이에요.');
  const t = now();
  await env.DB.prepare(`INSERT INTO applications(member_id,student_name,school,grade,group_id,class_label,memo,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?)`).bind(s.memberId, a.student_name, a.school, a.grade, a.group_id, a.class_label, a.memo, t, t).run();
  return json({ ok: true });
}
async function cancelApply(env, req) {
  const s = await session(env, req, 'member');
  if (!s) return err('로그인이 필요해요.', 401);
  const b = await readBody(req);
  const r = await env.DB.prepare("UPDATE applications SET status='취소', updated_at=? WHERE id=? AND member_id=? AND status='신청'")
    .bind(now(), Number(b.id) || 0, s.memberId).run();
  if (!r.meta.changes) return err('이미 처리 중인 신청은 학원으로 연락해 주세요.');
  return json({ ok: true });
}
async function withdraw(env, req) {
  const s = await session(env, req, 'member');
  if (!s) return err('로그인이 필요해요.', 401);
  const b = await readBody(req);
  const m = await env.DB.prepare('SELECT * FROM members WHERE id=?').bind(s.memberId).first();
  if (!m || !safeEqual(await hashPassword(String(b.password || ''), m.pw_salt), m.pw_hash)) return err('비밀번호가 맞지 않아요.', 401);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM applications WHERE member_id=?').bind(m.id),
    env.DB.prepare('DELETE FROM sessions WHERE member_id=? AND role=?').bind(m.id, 'member'),
    env.DB.prepare('DELETE FROM members WHERE id=?').bind(m.id)
  ]);
  return json({ ok: true }, 200, { 'set-cookie': cookie('vs', '', 0) });
}

/* ---------- 관리자 ---------- */
async function adminLogin(env, req) {
  if (!env.ADMIN_PASSWORD) return err('관리자 비밀번호(ADMIN_PASSWORD)가 아직 설정되지 않았어요.', 500);
  if (await tooMany(env, 'admin')) return err('비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요.', 429);
  const b = await readBody(req);
  const a = await hashPassword(String(b.password || ''), '00'), c = await hashPassword(env.ADMIN_PASSWORD, '00');
  if (!safeEqual(a, c)) { await fail(env, 'admin'); return err('비밀번호가 맞지 않아요.', 401); }
  await clearFail(env, 'admin');
  return startSession(env, 0, 'admin');
}
async function adminList(env, req) {
  if (!await session(env, req, 'admin')) return err('관리자 로그인이 필요해요.', 401);
  const apps = await env.DB.prepare(`SELECT a.*, m.parent_name, m.phone FROM applications a JOIN members m ON m.id=a.member_id ORDER BY a.id DESC`).all();
  const members = await env.DB.prepare('SELECT id,parent_name,phone,child_name,school,grade,created_at FROM members ORDER BY id DESC').all();
  return json({ applications: apps.results, members: members.results, statuses: STATUSES });
}
async function adminUpdate(env, req) {
  if (!await session(env, req, 'admin')) return err('관리자 로그인이 필요해요.', 401);
  const b = await readBody(req);
  if (!STATUSES.includes(b.status)) return err('상태 값이 올바르지 않아요.');
  await env.DB.prepare('UPDATE applications SET status=?, admin_note=?, updated_at=? WHERE id=?')
    .bind(b.status, clean(b.admin_note, 300), now(), Number(b.id) || 0).run();
  return json({ ok: true });
}

/* ---------- 연결 ---------- */
const ROUTES = {
  'POST /api/signup': signup, 'POST /api/login': login, 'POST /api/logout': (e, r) => logout(e, r, 'member'),
  'GET /api/me': me, 'POST /api/apply': apply, 'POST /api/apply/cancel': cancelApply, 'POST /api/withdraw': withdraw,
  'POST /api/admin/login': adminLogin, 'POST /api/admin/logout': (e, r) => logout(e, r, 'admin'),
  'GET /api/admin/list': adminList, 'POST /api/admin/update': adminUpdate
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const fn = ROUTES[req.method + ' ' + url.pathname];
    if (!fn) return err('없는 주소예요.', 404);
    // 다른 사이트에서 보낸 요청 막기
    const origin = req.headers.get('origin');
    if (req.method === 'POST' && origin && new URL(origin).host !== url.host) return err('허용되지 않은 요청이에요.', 403);
    try {
      await ensureSchema(env.DB);
      return await fn(env, req);
    } catch (e) {
      console.error(e);
      return err('잠시 문제가 생겼어요. 다시 시도해 주세요.', 500);
    }
  }
};
