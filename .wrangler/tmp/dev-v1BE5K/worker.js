var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/worker.js
var ADMIN_HOURS = 12;
var PAGE_NAMES = {
  "/": "\uCCAB \uD654\uBA74(\uC2DC\uAC04\uD45C)",
  "/about/": "\uD559\uC6D0\uC18C\uAC1C",
  "/middle/": "\uC911\uB4F1\uBD80",
  "/high/": "\uACE0\uB4F1\uBD80",
  "/reviews/": "\uC218\uAC15\uD6C4\uAE30",
  "/404.html": "\uC5C6\uB294 \uD398\uC774\uC9C0"
};
var SCHEMA = [
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, member_id INTEGER NOT NULL, role TEXT NOT NULL, expires_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_fail (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS stat_pages (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path))`,
  `CREATE TABLE IF NOT EXISTS stat_days (day TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0, visitors INTEGER NOT NULL DEFAULT 0, mobile INTEGER NOT NULL DEFAULT 0, pc INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS stat_refs (day TEXT NOT NULL, source TEXT NOT NULL, visits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source))`,
  `CREATE TABLE IF NOT EXISTS stat_seen (day TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY (day, hash))`,
  `CREATE TABLE IF NOT EXISTS stat_salt (day TEXT PRIMARY KEY, salt TEXT NOT NULL)`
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
function kstDay(offsetDays = 0) {
  return new Date(Date.now() + 9 * 36e5 - offsetDays * 864e5).toISOString().slice(0, 10);
}
__name(kstDay, "kstDay");
async function sha256(s) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}
__name(sha256, "sha256");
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
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", ...headers } });
}
__name(json, "json");
var err = /* @__PURE__ */ __name((msg, status = 400) => json({ error: msg }, status), "err");
var cookie = /* @__PURE__ */ __name((name, value, maxAgeSec) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`, "cookie");
function getCookie(req, name) {
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|; )" + name + "=([^;]+)"));
  return m ? m[1] : null;
}
__name(getCookie, "getCookie");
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
function sourceOf(ref, host) {
  if (!ref) return "\uC9C1\uC811 \uBC29\uBB38";
  let h;
  try {
    h = new URL(ref).hostname;
  } catch {
    return "\uAE30\uD0C0";
  }
  if (h === host || h.endsWith("." + host) || h === "victoryenglish.kr" || h === "www.victoryenglish.kr") return null;
  if (/blog\.naver/.test(h)) return "\uB124\uC774\uBC84 \uBE14\uB85C\uADF8";
  if (/naver/.test(h)) return "\uB124\uC774\uBC84";
  if (/google/.test(h)) return "\uAD6C\uAE00";
  if (/daum|kakao/.test(h)) return "\uB2E4\uC74C\xB7\uCE74\uCE74\uC624";
  if (/instagram/.test(h)) return "\uC778\uC2A4\uD0C0\uADF8\uB7A8";
  if (/bing/.test(h)) return "\uBE59";
  return h.replace(/^www\./, "").slice(0, 60);
}
__name(sourceOf, "sourceOf");
async function hit(env, req, ctx) {
  const b = await readBody(req);
  let path = String(b.p || "/").slice(0, 100);
  if (!/^\/[\w\-\/.]*$/.test(path)) return new Response(null, { status: 204 });
  if (path !== "/" && !path.endsWith("/") && !path.endsWith(".html")) path += "/";
  const ua = req.headers.get("user-agent") || "";
  if (/bot|crawl|spider|slurp|preview|headless|lighthouse/i.test(ua)) return new Response(null, { status: 204 });
  if (await session(env, req, "admin")) return new Response(null, { status: 204 });
  const day = kstDay();
  const mobile = /Mobi|Android|iPhone|iPad/i.test(ua) ? 1 : 0;
  let saltRow = await env.DB.prepare("SELECT salt FROM stat_salt WHERE day=?").bind(day).first();
  if (!saltRow) {
    await env.DB.prepare("INSERT OR IGNORE INTO stat_salt(day,salt) VALUES(?,?)").bind(day, randomHex(16)).run();
    saltRow = await env.DB.prepare("SELECT salt FROM stat_salt WHERE day=?").bind(day).first();
  }
  const ip = req.headers.get("cf-connecting-ip") || "";
  const hash = (await sha256(saltRow.salt + "|" + ip + "|" + ua)).slice(0, 24);
  const seen = await env.DB.prepare("INSERT OR IGNORE INTO stat_seen(day,hash) VALUES(?,?)").bind(day, hash).run();
  const isNew = seen.meta.changes ? 1 : 0;
  const src = sourceOf(b.r, new URL(req.url).hostname);
  const stmts = [
    env.DB.prepare("INSERT INTO stat_pages(day,path,views) VALUES(?,?,1) ON CONFLICT(day,path) DO UPDATE SET views=views+1").bind(day, path),
    env.DB.prepare(`INSERT INTO stat_days(day,views,visitors,mobile,pc) VALUES(?,1,?,?,?)
      ON CONFLICT(day) DO UPDATE SET views=views+1, visitors=visitors+excluded.visitors, mobile=mobile+excluded.mobile, pc=pc+excluded.pc`).bind(day, isNew, isNew && mobile ? 1 : 0, isNew && !mobile ? 1 : 0)
  ];
  if (src) stmts.push(env.DB.prepare("INSERT INTO stat_refs(day,source,visits) VALUES(?,?,1) ON CONFLICT(day,source) DO UPDATE SET visits=visits+1").bind(day, src));
  await env.DB.batch(stmts);
  ctx.waitUntil(env.DB.batch([
    env.DB.prepare("DELETE FROM stat_seen WHERE day<?").bind(kstDay(2)),
    env.DB.prepare("DELETE FROM stat_salt WHERE day<?").bind(kstDay(2))
  ]));
  return new Response(null, { status: 204 });
}
__name(hit, "hit");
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
  const token = randomHex(32), ms = ADMIN_HOURS * 36e5;
  await env.DB.prepare("INSERT INTO sessions(token,member_id,role,expires_at) VALUES(?,?,?,?)").bind(token, 0, "admin", addMs(ms)).run();
  return json({ ok: true }, 200, { "set-cookie": cookie("va", token, ms / 1e3) });
}
__name(adminLogin, "adminLogin");
async function adminLogout(env, req) {
  const s = await session(env, req, "admin");
  if (s) await env.DB.prepare("DELETE FROM sessions WHERE token=?").bind(s.token).run();
  return json({ ok: true }, 200, { "set-cookie": cookie("va", "", 0) });
}
__name(adminLogout, "adminLogout");
async function adminStats(env, req) {
  if (!await session(env, req, "admin")) return err("\uAD00\uB9AC\uC790 \uB85C\uADF8\uC778\uC774 \uD544\uC694\uD574\uC694.", 401);
  const url = new URL(req.url);
  const days = Math.min(Math.max(parseInt(url.searchParams.get("days")) || 30, 1), 365);
  const from = kstDay(days - 1);
  const [daily, pages, refs, total] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM stat_days WHERE day>=? ORDER BY day").bind(from),
    env.DB.prepare("SELECT path, SUM(views) views FROM stat_pages WHERE day>=? GROUP BY path ORDER BY views DESC").bind(from),
    env.DB.prepare("SELECT source, SUM(visits) visits FROM stat_refs WHERE day>=? GROUP BY source ORDER BY visits DESC LIMIT 15").bind(from),
    env.DB.prepare("SELECT SUM(views) views, SUM(visitors) visitors, MIN(day) since FROM stat_days")
  ]);
  return json({
    today: kstDay(),
    from,
    daily: daily.results,
    pages: pages.results.map((p) => ({ ...p, name: PAGE_NAMES[p.path] || p.path })),
    refs: refs.results,
    total: total.results[0]
  });
}
__name(adminStats, "adminStats");
var ROUTES = {
  "POST /api/hit": hit,
  "POST /api/admin/login": adminLogin,
  "POST /api/admin/logout": adminLogout,
  "GET /api/admin/stats": adminStats
};
var worker_default = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    const fn = ROUTES[req.method + " " + url.pathname];
    if (!fn) return err("\uC5C6\uB294 \uC8FC\uC18C\uC608\uC694.", 404);
    const origin = req.headers.get("origin");
    if (req.method === "POST" && origin && new URL(origin).host !== url.host) return err("\uD5C8\uC6A9\uB418\uC9C0 \uC54A\uC740 \uC694\uCCAD\uC774\uC5D0\uC694.", 403);
    try {
      await ensureSchema(env.DB);
      return await fn(env, req, ctx);
    } catch (e) {
      console.error(e);
      if (url.pathname === "/api/hit") return new Response(null, { status: 204 });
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

// .wrangler/tmp/bundle-xzEKus/middleware-insertion-facade.js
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

// .wrangler/tmp/bundle-xzEKus/middleware-loader.entry.ts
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
