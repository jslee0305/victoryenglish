/* =============================================================
   빅토리영어학원 서버 (Cloudflare Worker + D1)
   - /api/ 로 시작하는 주소만 이 파일이 처리하고, 나머지는 public/ 파일을 그대로 보여 줍니다.
   - 방문자 통계: 각 페이지의 /js/hit.js 가 /api/hit 로 알려 주면 날짜·페이지별로 셉니다.
   - 방문 시각: 방문 한 번을 stat_visits 한 줄로 적습니다(시각·기기·유입경로·본 페이지). 90일 뒤 지웁니다.
   - 관리자 화면: /admin/ (비밀번호 = Cloudflare 비밀 변수 ADMIN_PASSWORD)
   - 개인정보는 저장하지 않습니다. 같은 사람 구분은 IP+브라우저를 하루짜리 비밀값으로 섞은 값(되돌릴 수 없음)만 씁니다.
   ============================================================= */

const ADMIN_HOURS = 12;
const VISIT_GAP_MIN = 30;   // 이 시간(분) 안에 이어서 본 페이지는 같은 방문으로 묶음
const VISIT_KEEP_DAYS = 90; // 방문 시각 기록 보관 기간
const VISIT_LIST_MAX = 200; // 관리자 화면에 보내는 최근 방문 줄 수
const PAGE_NAMES = {
  '/': '첫 화면(시간표)', '/about/': '학원소개', '/middle/': '중등부', '/high/': '고등부',
  '/reviews/': '수강후기', '/404.html': '없는 페이지'
};

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, member_id INTEGER NOT NULL, role TEXT NOT NULL, expires_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_fail (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS stat_pages (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path))`,
  `CREATE TABLE IF NOT EXISTS stat_days (day TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0, visitors INTEGER NOT NULL DEFAULT 0, mobile INTEGER NOT NULL DEFAULT 0, pc INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS stat_refs (day TEXT NOT NULL, source TEXT NOT NULL, visits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source))`,
  `CREATE TABLE IF NOT EXISTS stat_seen (day TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY (day, hash))`,
  `CREATE TABLE IF NOT EXISTS stat_salt (day TEXT PRIMARY KEY, salt TEXT NOT NULL)`,
  // at·last = 한국 시각 'YYYY-MM-DD HH:MM:SS', pages = 본 순서대로 '|'로 이은 주소, hash = 같은 방문 묶기용(이틀 뒤 비움)
  `CREATE TABLE IF NOT EXISTS stat_visits (id INTEGER PRIMARY KEY, at TEXT NOT NULL, last TEXT NOT NULL, mobile INTEGER NOT NULL, source TEXT NOT NULL, pages TEXT NOT NULL, hash TEXT)`,
  `CREATE INDEX IF NOT EXISTS stat_visits_at ON stat_visits(at)`,
  `CREATE INDEX IF NOT EXISTS stat_visits_hash ON stat_visits(hash, last)`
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
// 한국 날짜 (YYYY-MM-DD)
function kstDay(offsetDays = 0) { return new Date(Date.now() + 9 * 3600e3 - offsetDays * 86400e3).toISOString().slice(0, 10); }
// 한국 시각 (YYYY-MM-DD HH:MM:SS)
function kstTime(offsetMin = 0) { return new Date(Date.now() + 9 * 3600e3 - offsetMin * 60e3).toISOString().slice(0, 19).replace('T', ' '); }
async function sha256(s) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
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
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...headers } });
}
const err = (msg, status = 400) => json({ error: msg }, status);
const cookie = (name, value, maxAgeSec) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;
function getCookie(req, name) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + name + '=([^;]+)'));
  return m ? m[1] : null;
}
async function readBody(req) { try { return await req.json(); } catch { return {}; } }
async function session(env, req, role) {
  const token = getCookie(req, role === 'admin' ? 'va' : 'vs');
  if (!token) return null;
  const row = await env.DB.prepare('SELECT * FROM sessions WHERE token=? AND role=? AND expires_at>?').bind(token, role, now()).first();
  return row ? { token, memberId: row.member_id } : null;
}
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

/* ---------- 방문 기록 ---------- */
// 전용 주소 꼬리표 (?from=qr 처럼 붙여서 쓰면 그 이름으로 셉니다)
const TAGS = {
  qr: 'QR코드', place: '네이버 플레이스', map: '네이버 지도', blog: '네이버 블로그', kakao: '카카오톡 채널',
  insta: '인스타그램', flyer: '전단지', sms: '문자 안내', classup: '클래스업'
};
function sourceOf(ref, host, tag) {
  tag = String(tag || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30);
  if (tag) return TAGS[tag] || ('링크: ' + tag);
  if (!ref) return '직접 방문';
  let h; try { h = new URL(ref).hostname; } catch { return '기타'; }
  if (h === host || h.endsWith('.' + host) || h === 'victoryenglish.kr' || h === 'www.victoryenglish.kr') return null; // 사이트 안 이동
  if (/place\.naver|booking\.naver/.test(h)) return '네이버 플레이스';
  if (/map\.naver|naver\.me/.test(h)) return '네이버 지도';
  if (/blog\.naver/.test(h)) return '네이버 블로그';
  if (/cafe\.naver/.test(h)) return '네이버 카페';
  if (/search\.naver/.test(h)) return '네이버 검색';
  if (/naver/.test(h)) return '네이버 (기타)';
  if (/google/.test(h)) return '구글';
  if (/pf\.kakao/.test(h)) return '카카오톡 채널';
  if (/daum|kakao/.test(h)) return '다음·카카오';
  if (/instagram/.test(h)) return '인스타그램';
  if (/classup/.test(h)) return '클래스업';
  if (/bing/.test(h)) return '빙';
  return h.replace(/^www\./, '').slice(0, 60);
}
// 방문 시각 기록: 30분 안에 이어 보면 같은 줄에 페이지를 덧붙이고, 아니면(또는 다른 경로로 새로 들어오면) 새 줄
async function logVisit(env, hash, mobile, src, path) {
  const at = kstTime();
  const r = await env.DB.prepare(`UPDATE stat_visits SET last=?1, pages=CASE WHEN length(pages)<500 THEN pages||'|'||?2 ELSE pages END
    WHERE id=(SELECT id FROM stat_visits WHERE hash=?3 AND last>=?4 ORDER BY last DESC, id DESC LIMIT 1) AND (?5 IS NULL OR source=?5)`)
    .bind(at, path, hash, kstTime(VISIT_GAP_MIN), src === '직접 방문' ? null : src).run(); // 새로고침은 '직접 방문'으로 오므로 이어 붙임
  if (r.meta.changes) return;
  await env.DB.prepare('INSERT INTO stat_visits(at,last,mobile,source,pages,hash) VALUES(?,?,?,?,?,?)')
    .bind(at, at, mobile, src || '직접 방문', path, hash).run();
}
async function hit(env, req, ctx) {
  const b = await readBody(req);
  let path = String(b.p || '/').slice(0, 100);
  if (!/^\/[\w\-\/.]*$/.test(path)) return new Response(null, { status: 204 });
  if (path !== '/' && !path.endsWith('/') && !path.endsWith('.html')) path += '/';
  const ua = req.headers.get('user-agent') || '';
  if (/bot|crawl|spider|slurp|preview|headless|lighthouse/i.test(ua)) return new Response(null, { status: 204 });
  if (await session(env, req, 'admin')) return new Response(null, { status: 204 }); // 실장님 본인 방문은 빼기
  const day = kstDay();
  const mobile = /Mobi|Android|iPhone|iPad/i.test(ua) ? 1 : 0;
  // 하루짜리 비밀값 (다음 날이면 바뀌어서 날짜를 넘어 같은 사람을 추적하지 않음)
  let saltRow = await env.DB.prepare('SELECT salt FROM stat_salt WHERE day=?').bind(day).first();
  if (!saltRow) {
    await env.DB.prepare('INSERT OR IGNORE INTO stat_salt(day,salt) VALUES(?,?)').bind(day, randomHex(16)).run();
    saltRow = await env.DB.prepare('SELECT salt FROM stat_salt WHERE day=?').bind(day).first();
  }
  const ip = req.headers.get('cf-connecting-ip') || '';
  const hash = (await sha256(saltRow.salt + '|' + ip + '|' + ua)).slice(0, 24);
  const seen = await env.DB.prepare('INSERT OR IGNORE INTO stat_seen(day,hash) VALUES(?,?)').bind(day, hash).run();
  const isNew = seen.meta.changes ? 1 : 0;
  const src = sourceOf(b.r, new URL(req.url).hostname, b.t);
  const stmts = [
    env.DB.prepare('INSERT INTO stat_pages(day,path,views) VALUES(?,?,1) ON CONFLICT(day,path) DO UPDATE SET views=views+1').bind(day, path),
    env.DB.prepare(`INSERT INTO stat_days(day,views,visitors,mobile,pc) VALUES(?,1,?,?,?)
      ON CONFLICT(day) DO UPDATE SET views=views+1, visitors=visitors+excluded.visitors, mobile=mobile+excluded.mobile, pc=pc+excluded.pc`)
      .bind(day, isNew, isNew && mobile ? 1 : 0, isNew && !mobile ? 1 : 0)
  ];
  if (src) stmts.push(env.DB.prepare('INSERT INTO stat_refs(day,source,visits) VALUES(?,?,1) ON CONFLICT(day,source) DO UPDATE SET visits=visits+1').bind(day, src));
  await env.DB.batch(stmts);
  await logVisit(env, hash, mobile, src, path);
  // 지난 비밀값·방문 표시는 이틀 뒤, 방문 시각 기록은 90일 뒤 지움
  ctx.waitUntil(env.DB.batch([
    env.DB.prepare('DELETE FROM stat_seen WHERE day<?').bind(kstDay(2)),
    env.DB.prepare('DELETE FROM stat_salt WHERE day<?').bind(kstDay(2)),
    env.DB.prepare('UPDATE stat_visits SET hash=NULL WHERE hash IS NOT NULL AND last<?').bind(kstDay(2)),
    env.DB.prepare('DELETE FROM stat_visits WHERE at<?').bind(kstDay(VISIT_KEEP_DAYS))
  ]));
  return new Response(null, { status: 204 });
}

/* ---------- 관리자 ---------- */
async function adminLogin(env, req) {
  if (!env.ADMIN_PASSWORD) return err('관리자 비밀번호(ADMIN_PASSWORD)가 아직 설정되지 않았어요.', 500);
  if (await tooMany(env, 'admin')) return err('비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요.', 429);
  const b = await readBody(req);
  const a = await hashPassword(String(b.password || ''), '00'), c = await hashPassword(env.ADMIN_PASSWORD, '00');
  if (!safeEqual(a, c)) { await fail(env, 'admin'); return err('비밀번호가 맞지 않아요.', 401); }
  await clearFail(env, 'admin');
  const token = randomHex(32), ms = ADMIN_HOURS * 3600e3;
  await env.DB.prepare('INSERT INTO sessions(token,member_id,role,expires_at) VALUES(?,?,?,?)').bind(token, 0, 'admin', addMs(ms)).run();
  return json({ ok: true }, 200, { 'set-cookie': cookie('va', token, ms / 1000) });
}
async function adminLogout(env, req) {
  const s = await session(env, req, 'admin');
  if (s) await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(s.token).run();
  return json({ ok: true }, 200, { 'set-cookie': cookie('va', '', 0) });
}
async function adminStats(env, req) {
  if (!await session(env, req, 'admin')) return err('관리자 로그인이 필요해요.', 401);
  const url = new URL(req.url);
  const days = Math.min(Math.max(parseInt(url.searchParams.get('days')) || 30, 1), 365);
  const from = kstDay(days - 1);
  const [daily, pages, refs, total, hours, visits, visitsSince] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM stat_days WHERE day>=? ORDER BY day').bind(from),
    env.DB.prepare('SELECT path, SUM(views) views FROM stat_pages WHERE day>=? GROUP BY path ORDER BY views DESC').bind(from),
    env.DB.prepare('SELECT source, SUM(visits) visits FROM stat_refs WHERE day>=? GROUP BY source ORDER BY visits DESC LIMIT 15').bind(from),
    env.DB.prepare('SELECT SUM(views) views, SUM(visitors) visitors, MIN(day) since FROM stat_days'),
    env.DB.prepare('SELECT CAST(substr(at,12,2) AS INTEGER) hour, COUNT(*) visits FROM stat_visits WHERE at>=? GROUP BY hour').bind(from),
    env.DB.prepare('SELECT at, mobile, source, pages FROM stat_visits WHERE at>=? ORDER BY at DESC, id DESC LIMIT ?').bind(from, VISIT_LIST_MAX),
    env.DB.prepare('SELECT MIN(at) since FROM stat_visits')
  ]);
  return json({
    today: kstDay(), from, daily: daily.results,
    pages: pages.results.map(p => ({ ...p, name: PAGE_NAMES[p.path] || p.path })),
    refs: refs.results, total: total.results[0],
    hours: hours.results, visitsSince: visitsSince.results[0].since,
    visits: visits.results.map(v => ({
      at: v.at, mobile: v.mobile, source: v.source,
      pages: v.pages.split('|').filter((p, i, a) => p !== a[i - 1]).map(p => PAGE_NAMES[p] || p) // 새로고침은 한 번만
    }))
  });
}

/* ---------- 연결 ---------- */
const ROUTES = {
  'POST /api/hit': hit,
  'POST /api/admin/login': adminLogin, 'POST /api/admin/logout': adminLogout,
  'GET /api/admin/stats': adminStats
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const fn = ROUTES[req.method + ' ' + url.pathname];
    if (!fn) return err('없는 주소예요.', 404);
    const origin = req.headers.get('origin');
    if (req.method === 'POST' && origin && new URL(origin).host !== url.host) return err('허용되지 않은 요청이에요.', 403);
    try {
      await ensureSchema(env.DB);
      return await fn(env, req, ctx);
    } catch (e) {
      console.error(e);
      if (url.pathname === '/api/hit') return new Response(null, { status: 204 });
      return err('잠시 문제가 생겼어요. 다시 시도해 주세요.', 500);
    }
  }
};
