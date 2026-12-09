var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/worker.js
var SESSION_DAYS = 30;
var ADMIN_HOURS = 12;
var STATUSES = ["\uC2E0\uCCAD", "\uCCAD\uAD6C", "\uD655\uC815", "\uCDE8\uC18C"];
var SCHEMA = [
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
     status TEXT NOT NULL DEFAULT '\uC2E0\uCCAD', admin_note TEXT NOT NULL DEFAULT '',
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_fail (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until TEXT NOT NULL)`
];
var schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  schemaReady = true;
}
__name(ensureSchema, "ensureSchema");
var enc = new TextEncoder();
var hex = /* @__PURE__ */ __name((buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""), "hex");
var now = /* @__PURE__ */ __name(() => (/* @__PURE__ */ new Date()).toISOString(), "now");
var addMs = /* @__PURE__ */ __name((ms) => new Date(Date.now() + ms).toISOString(), "addMs");
function randomHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return hex(a);
}
__name(randomHex, "randomHex");
async function hashPassword(pw, saltHex) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 1e5 }, key, 256);
  return hex(bits);
}
__name(hashPassword, "hashPassword");
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
__name(safeEqual, "safeEqual");
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
}
__name(json, "json");
var err = /* @__PURE__ */ __name((msg, status = 400) => json({ error: msg }, status), "err");
function cookie(name, value, maxAgeSec) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;
}
__name(cookie, "cookie");
function getCookie(req, name) {
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|; )" + name + "=([^;]+)"));
  return m ? m[1] : null;
}
__name(getCookie, "getCookie");
var clean = /* @__PURE__ */ __name((v, max) => String(v == null ? "" : v).trim().slice(0, max), "clean");
var normPhone = /* @__PURE__ */ __name((v) => String(v || "").replace(/\D/g, ""), "normPhone");
async function readBody(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}
__name(readBody, "readBody");
async function session(env, req, role) {
  const token = getCookie(req, role === "admin" ? "va" : "vs");
  if (!token) return null;
  const row = await env.DB.prepare("SELECT * FROM sessions WHERE token=? AND role=? AND expires_at>?").bind(token, role, now()).first();
  return row ? { token, memberId: row.member_id } : null;
}
__name(session, "session");
async function tooMany(env, key) {
  const r = await env.DB.prepare("SELECT * FROM login_fail WHERE key=?").bind(key).first();
  return r && r.count >= 5 && r.until > now();
}
__name(tooMany, "tooMany");
async function fail(env, key) {
  const r = await env.DB.prepare("SELECT * FROM login_fail WHERE key=?").bind(key).first();
  const count = r && r.until > now() ? r.count + 1 : 1;
  await env.DB.prepare("INSERT OR REPLACE INTO login_fail(key,count,until) VALUES(?,?,?)").bind(key, count, addMs(10 * 6e4)).run();
}
__name(fail, "fail");
var clearFail = /* @__PURE__ */ __name((env, key) => env.DB.prepare("DELETE FROM login_fail WHERE key=?").bind(key).run(), "clearFail");
async function signup(env, req) {
  const b = await readBody(req);
  const m = {
    parent_name: clean(b.parent_name, 30),
    phone: normPhone(b.phone),
    password: String(b.password || ""),
    child_name: clean(b.child_name, 30),
    school: clean(b.school, 40),
    grade: clean(b.grade, 20)
  };
  if (!m.parent_name || !m.child_name || !m.school || !m.grade) return err("\uBE48 \uCE78\uC744 \uBAA8\uB450 \uCC44\uC6CC \uC8FC\uC138\uC694.");
  if (!/^01\d{8,9}$/.test(m.phone)) return err("\uD734\uB300\uD3F0 \uBC88\uD638\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.");
  if (m.password.length < 6 || m.password.length > 64) return err("\uBE44\uBC00\uBC88\uD638\uB294 6\uC790 \uC774\uC0C1\uC73C\uB85C \uC815\uD574 \uC8FC\uC138\uC694.");
  if (!b.agree) return err("\uAC1C\uC778\uC815\uBCF4 \uC218\uC9D1\xB7\uC774\uC6A9\uC5D0 \uB3D9\uC758\uD574 \uC8FC\uC138\uC694.");
  const exists = await env.DB.prepare("SELECT id FROM members WHERE phone=?").bind(m.phone).first();
  if (exists) return err("\uC774\uBBF8 \uAC00\uC785\uB41C \uD734\uB300\uD3F0 \uBC88\uD638\uC608\uC694. \uB85C\uADF8\uC778\uD574 \uC8FC\uC138\uC694.");
  const salt = randomHex(16);
  const hash = await hashPassword(m.password, salt);
  const t = now();
  const r = await env.DB.prepare(`INSERT INTO members(parent_name,phone,pw_hash,pw_salt,child_name,school,grade,agreed_at,created_at)
    VALUES(?,?,?,?,?,?,?,?,?)`).bind(m.parent_name, m.phone, hash, salt, m.child_name, m.school, m.grade, t, t).run();
  return startSession(env, r.meta.last_row_id, "member");
}
__name(signup, "signup");
async function startSession(env, memberId, role) {
  const token = randomHex(32);
  const ms = role === "admin" ? ADMIN_HOURS * 36e5 : SESSION_DAYS * 864e5;
  await env.DB.prepare("INSERT INTO sessions(token,member_id,role,expires_at) VALUES(?,?,?,?)").bind(token, memberId, role, addMs(ms)).run();
  return json({ ok: true }, 200, { "set-cookie": cookie(role === "admin" ? "va" : "vs", token, ms / 1e3) });
}
__name(startSession, "startSession");
async function login(env, req) {
  const b = await readBody(req);
  const phone = normPhone(b.phone);
  if (await tooMany(env, "m:" + phone)) return err("\uBE44\uBC00\uBC88\uD638\uB97C \uC5EC\uB7EC \uBC88 \uD2C0\uB838\uC5B4\uC694. 10\uBD84 \uB4A4\uC5D0 \uB2E4\uC2DC \uD574 \uC8FC\uC138\uC694.", 429);
  const m = await env.DB.prepare("SELECT * FROM members WHERE phone=?").bind(phone).first();
  if (!m || !safeEqual(await hashPassword(String(b.password || ""), m.pw_salt), m.pw_hash)) {
    await fail(env, "m:" + phone);
    return err("\uD734\uB300\uD3F0 \uBC88\uD638\uB098 \uBE44\uBC00\uBC88\uD638\uAC00 \uB9DE\uC9C0 \uC54A\uC544\uC694.", 401);
  }
  await clearFail(env, "m:" + phone);
  return startSession(env, m.id, "member");
}
__name(login, "login");
async function logout(env, req, role) {
  const s = await session(env, req, role);
  if (s) await env.DB.prepare("DELETE FROM sessions WHERE token=?").bind(s.token).run();
  return json({ ok: true }, 200, { "set-cookie": cookie(role === "admin" ? "va" : "vs", "", 0) });
}
__name(logout, "logout");
async function me(env, req) {
  const s = await session(env, req, "member");
  if (!s) return json({ member: null });
  const m = await env.DB.prepare("SELECT id,parent_name,phone,child_name,school,grade FROM members WHERE id=?").bind(s.memberId).first();
  const apps = await env.DB.prepare("SELECT id,student_name,school,grade,group_id,class_label,memo,status,created_at FROM applications WHERE member_id=? ORDER BY id DESC").bind(s.memberId).all();
  return json({ member: m, applications: apps.results });
}
__name(me, "me");
async function apply(env, req) {
  const s = await session(env, req, "member");
  if (!s) return err("\uB85C\uADF8\uC778\uC774 \uD544\uC694\uD574\uC694.", 401);
  const b = await readBody(req);
  const a = {
    student_name: clean(b.student_name, 30),
    school: clean(b.school, 40),
    grade: clean(b.grade, 20),
    group_id: clean(b.group_id, 20),
    class_label: clean(b.class_label, 120),
    memo: clean(b.memo, 500)
  };
  if (!a.student_name || !a.school || !a.grade || !a.group_id || !a.class_label) return err("\uD559\uC0DD \uC815\uBCF4\uC640 \uC2E0\uCCAD\uD560 \uBC18\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");
  const dup = await env.DB.prepare("SELECT id FROM applications WHERE member_id=? AND student_name=? AND class_label=? AND status!='\uCDE8\uC18C'").bind(s.memberId, a.student_name, a.class_label).first();
  if (dup) return err("\uC774\uBBF8 \uC2E0\uCCAD\uD55C \uBC18\uC774\uC5D0\uC694.");
  const t = now();
  await env.DB.prepare(`INSERT INTO applications(member_id,student_name,school,grade,group_id,class_label,memo,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?)`).bind(s.memberId, a.student_name, a.school, a.grade, a.group_id, a.class_label, a.memo, t, t).run();
  return json({ ok: true });
}
__name(apply, "apply");
async function cancelApply(env, req) {
  const s = await session(env, req, "member");
  if (!s) return err("\uB85C\uADF8\uC778\uC774 \uD544\uC694\uD574\uC694.", 401);
  const b = await readBody(req);
  const r = await env.DB.prepare("UPDATE applications SET status='\uCDE8\uC18C', updated_at=? WHERE id=? AND member_id=? AND status='\uC2E0\uCCAD'").bind(now(), Number(b.id) || 0, s.memberId).run();
  if (!r.meta.changes) return err("\uC774\uBBF8 \uCC98\uB9AC \uC911\uC778 \uC2E0\uCCAD\uC740 \uD559\uC6D0\uC73C\uB85C \uC5F0\uB77D\uD574 \uC8FC\uC138\uC694.");
  return json({ ok: true });
}
__name(cancelApply, "cancelApply");
async function withdraw(env, req) {
  const s = await session(env, req, "member");
  if (!s) return err("\uB85C\uADF8\uC778\uC774 \uD544\uC694\uD574\uC694.", 401);
  const b = await readBody(req);
  const m = await env.DB.prepare("SELECT * FROM members WHERE id=?").bind(s.memberId).first();
  if (!m || !safeEqual(await hashPassword(String(b.password || ""), m.pw_salt), m.pw_hash)) return err("\uBE44\uBC00\uBC88\uD638\uAC00 \uB9DE\uC9C0 \uC54A\uC544\uC694.", 401);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM applications WHERE member_id=?").bind(m.id),
    env.DB.prepare("DELETE FROM sessions WHERE member_id=? AND role=?").bind(m.id, "member"),
    env.DB.prepare("DELETE FROM members WHERE id=?").bind(m.id)
  ]);
  return json({ ok: true }, 200, { "set-cookie": cookie("vs", "", 0) });
}
__name(withdraw, "withdraw");
async function adminLogin(env, req) {
  if (!env.ADMIN_PASSWORD) return err("\uAD00\uB9AC\uC790 \uBE44\uBC00\uBC88\uD638(ADMIN_PASSWORD)\uAC00 \uC544\uC9C1 \uC124\uC815\uB418\uC9C0 \uC54A\uC558\uC5B4\uC694.", 500);
  if (await tooMany(env, "admin")) return err("\uBE44\uBC00\uBC88\uD638\uB97C \uC5EC\uB7EC \uBC88 \uD2C0\uB838\uC5B4\uC694. 10\uBD84 \uB4A4\uC5D0 \uB2E4\uC2DC \uD574 \uC8FC\uC138\uC694.", 429);
  const b = await readBody(req);
  const a = await hashPassword(String(b.password || ""), "00"), c = await hashPassword(env.ADMIN_PASSWORD, "00");
  if (!safeEqual(a, c)) {
    await fail(env, "admin");
    return err("\uBE44\uBC00\uBC88\uD638\uAC00 \uB9DE\uC9C0 \uC54A\uC544\uC694.", 401);
  }
  await clearFail(env, "admin");
  return startSession(env, 0, "admin");
}
__name(adminLogin, "adminLogin");
async function adminList(env, req) {
  if (!await session(env, req, "admin")) return err("\uAD00\uB9AC\uC790 \uB85C\uADF8\uC778\uC774 \uD544\uC694\uD574\uC694.", 401);
  const apps = await env.DB.prepare(`SELECT a.*, m.parent_name, m.phone FROM applications a JOIN members m ON m.id=a.member_id ORDER BY a.id DESC`).all();
  const members = await env.DB.prepare("SELECT id,parent_name,phone,child_name,school,grade,created_at FROM members ORDER BY id DESC").all();
  return json({ applications: apps.results, members: members.results, statuses: STATUSES });
}
__name(adminList, "adminList");
async function adminUpdate(env, req) {
  if (!await session(env, req, "admin")) return err("\uAD00\uB9AC\uC790 \uB85C\uADF8\uC778\uC774 \uD544\uC694\uD574\uC694.", 401);
  const b = await readBody(req);
  if (!STATUSES.includes(b.status)) return err("\uC0C1\uD0DC \uAC12\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC544\uC694.");
  await env.DB.prepare("UPDATE applications SET status=?, admin_note=?, updated_at=? WHERE id=?").bind(b.status, clean(b.admin_note, 300), now(), Number(b.id) || 0).run();
  return json({ ok: true });
}
__name(adminUpdate, "adminUpdate");
var ROUTES = {
  "POST /api/signup": signup,
  "POST /api/login": login,
  "POST /api/logout": /* @__PURE__ */ __name((e, r) => logout(e, r, "member"), "POST /api/logout"),
  "GET /api/me": me,
  "POST /api/apply": apply,
  "POST /api/apply/cancel": cancelApply,
  "POST /api/withdraw": withdraw,
  "POST /api/admin/login": adminLogin,
  "POST /api/admin/logout": /* @__PURE__ */ __name((e, r) => logout(e, r, "admin"), "POST /api/admin/logout"),
  "GET /api/admin/list": adminList,
  "POST /api/admin/update": adminUpdate
};
var worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    const fn = ROUTES[req.method + " " + url.pathname];
    if (!fn) return err("\uC5C6\uB294 \uC8FC\uC18C\uC608\uC694.", 404);
    const origin = req.headers.get("origin");
    if (req.method === "POST" && origin && new URL(origin).host !== url.host) return err("\uD5C8\uC6A9\uB418\uC9C0 \uC54A\uC740 \uC694\uCCAD\uC774\uC5D0\uC694.", 403);
    try {
      await ensureSchema(env.DB);
      return await fn(env, req);
    } catch (e) {
      console.error(e);
      return err("\uC7A0\uC2DC \uBB38\uC81C\uAC00 \uC0DD\uACBC\uC5B4\uC694. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.", 500);
    }
  }
};

// ../../../root/.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../root/.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-yzWGOF/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../root/.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-yzWGOF/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
