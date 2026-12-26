const VERSION = "v1";
const BASE = "/api/waitlist";
const DAY = 86_400_000;
const LISTS = new Map([
  ["kinex", "Kinex 01 notices"],
  ["pro", "KBeacon Pro availability notices"],
  ["roslens-updates", "KBeacon updates"],
]);
const ACTIONS = new Map([
  ["confirm", "Confirm subscription"],
  ["erase", "Delete all my subscriptions and requests"],
  ["unsubscribe", "Unsubscribe from this list"],
]);
const RECEIVED = "If eligible, you will receive an email with the next step.";
const INVALID = "This link is invalid or expired.";
const headers = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "content-security-policy":
    "default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

function response(request, message, status = 200, content = "") {
  if (request.headers.get("accept")?.includes("application/json")) {
    return Response.json({ message }, { status, headers });
  }
  // Only fixed worker text appears in markup.
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kinatrel subscriptions</title><main><h1>Kinatrel</h1><p>${message}</p>${content}</main></html>`,
    {
      status,
      headers: { ...headers, "content-type": "text/html; charset=utf-8" },
    },
  );
}

// Mail readers and link scanners must never mutate anything on GET.
function promptPage(request, action) {
  return response(
    request,
    "Review this request before continuing.",
    200,
    `<form method="post" action="${BASE}/${action}">
    <label id="manual">Without JavaScript, paste everything after the # in the email link.
    <input type="password" required name="token" autocomplete="off"></label>
    <button>${ACTIONS.get(action)}</button></form><script src="${BASE}/link.js"></script>`,
  );
}

const script = `const token = location.hash.slice(1);
if (token) {
  history.replaceState(null, "", location.pathname);
  document.querySelector("input").value = token;
  document.getElementById("manual").hidden = true;
}`;

function bytes(value) {
  return new TextEncoder().encode(value);
}

function encode(value) {
  return btoa(String.fromCharCode(...value))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function decode(value) {
  return Uint8Array.from(
    atob(value.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
}

function key(env) {
  const secret = decode(env.LINK_KEY);
  if (secret.length !== 32) throw new Error("Missing link key");
  return crypto.subtle.importKey("raw", secret, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

// Use opaque, authenticated fragments. No subscriber data goes in paths or queries.
async function link(env, origin, action, payload) {
  if (!env.ORIGINS.includes(origin)) throw new Error("Unknown origin");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const url = origin + BASE + "/" + action;
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: bytes(url) },
    await key(env),
    bytes(JSON.stringify(payload)),
  );
  return url + "#" + encode([...iv, ...new Uint8Array(encrypted)]);
}

// Called by the future sender only for a current, confirmed D1 row.
export function unsubscribeURL(env, origin, { email, list, timestamp }) {
  if (!LISTS.has(list) || !email || !Number.isSafeInteger(timestamp))
    throw new Error("Invalid row");
  return link(env, origin, "unsubscribe", { email, list, timestamp });
}

async function openLink(env, url, token) {
  if (!token || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const secret = await key(env);
  try {
    const data = decode(token);
    if (token !== encode(data)) return null;
    const result = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: data.slice(0, 12), additionalData: bytes(url) },
      secret,
      data.slice(12),
    );
    return JSON.parse(new TextDecoder().decode(result));
  } catch {
    return null;
  }
}

async function bodyFields(request) {
  if (
    request.headers.get("content-type")?.split(";")[0] !==
    "application/x-www-form-urlencoded"
  )
    return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const data = new Uint8Array(2048);
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (length + value.length > data.length) {
      await reader.cancel();
      return null;
    }
    data.set(value, length);
    length += value.length;
  }
  const fields = new URLSearchParams(
    new TextDecoder().decode(data.subarray(0, length)),
  );
  return fields.size === new Set(fields.keys()).size ? fields : null;
}

async function rate(binding, value) {
  const hash = await crypto.subtle.digest("SHA-256", bytes(value));
  return (await binding.limit({ key: encode(new Uint8Array(hash)) })).success;
}

function parseEmail(value) {
  const email = value?.trim().toLowerCase();
  if (!email || email.length > 254 || /[\r\n]/.test(value)) return null;
  const [local, domain, ...extra] = email.split("@");
  if (
    extra.length ||
    !domain?.includes(".") ||
    !local ||
    local.length > 64 ||
    !/^[a-z0-9_+.'%-]+$/.test(local) ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..")
  )
    return null;
  return domain
    .split(".")
    .every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
    ? email
    : null;
}

async function requestMail(request, env, origin, fields, erase) {
  const accepted = response(request, RECEIVED, 202);
  if (fields.get("website")) return accepted;
  const email = parseEmail(fields.get("email"));
  // Preserve existing D1 rows and outstanding confirmation and unsubscribe links.
  const requested = fields.get("list");
  const list = requested === "kbeacon-updates" ? "roslens-updates" : requested;
  if (
    !email ||
    (!erase && (!LISTS.has(list) || fields.get("consent") !== VERSION))
  ) {
    return response(
      request,
      "Check the email address and consent selection.",
      400,
    );
  }
  if (!(await rate(env.EMAIL_LIMIT, email))) return accepted;
  const timestamp = Date.now();
  const action = erase ? "erase" : "confirm";
  const url = await link(
    env,
    origin,
    action,
    erase ? { email, timestamp } : { email, list, timestamp, consent: VERSION },
  );
  if (!erase) {
    // Atomic reservation. Repeat submissions cannot revoke a still-valid link.
    const inserted = await env.DB.prepare(
      `INSERT INTO pending(email,list,timestamp,consent_version)
       SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM subscribers WHERE email=? AND list=?)
       ON CONFLICT(email,list) DO UPDATE SET timestamp=excluded.timestamp,
         consent_version=excluded.consent_version WHERE pending.timestamp <= ?`,
    )
      .bind(email, list, timestamp, VERSION, email, list, timestamp - DAY)
      .run();
    if (!inserted.meta.changes) return accepted;
  }
  const purpose = erase
    ? "delete all your Kinatrel email subscriptions and pending requests"
    : "receive " + LISTS.get(list);
  try {
    const result = await env.MAILER.fetch(
      "https://mail.internal/transactional",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          to: email,
          subject: "Kinatrel · " + ACTIONS.get(action),
          text: `You received a request to ${purpose}. Review the request and confirm within 24 hours.\n\n${url}\n\nIgnore this email if you did not request it. Do not forward this link.`,
        }),
      },
    );
    if (!result.ok) throw new Error("Mail unavailable");
  } catch (error) {
    if (!erase) {
      await env.DB.prepare(
        "DELETE FROM pending WHERE email=? AND list=? AND timestamp=?",
      )
        .bind(email, list, timestamp)
        .run();
    }
    throw error;
  }
  return accepted;
}

async function apply(request, env, action, token) {
  const payload = await openLink(env, request.url, token);
  const now = Date.now();
  if (
    !payload ||
    (action !== "unsubscribe" && now - payload.timestamp >= DAY)
  ) {
    return response(request, INVALID, 400);
  }
  const { email, list, timestamp } = payload;
  const sql = (text) => env.DB.prepare(text);
  if (action === "confirm") {
    if (payload.consent !== VERSION || !LISTS.has(list))
      return response(request, INVALID, 400);
    const [inserted] = await env.DB.batch([
      sql(`INSERT OR IGNORE INTO subscribers(email,list,timestamp,consent_version)
           SELECT email,list,?,consent_version FROM pending
           WHERE email=? AND list=? AND timestamp=? AND consent_version=?`).bind(
        now,
        email,
        list,
        timestamp,
        VERSION,
      ),
      sql("DELETE FROM pending WHERE email=? AND list=? AND timestamp=?").bind(
        email,
        list,
        timestamp,
      ),
    ]);
    if (!inserted.meta.changes) return response(request, INVALID, 400);
    return response(
      request,
      "Subscription confirmed. Every update will include an unsubscribe link.",
    );
  }
  if (action === "unsubscribe") {
    await sql(
      "DELETE FROM subscribers WHERE email=? AND list=? AND timestamp=?",
    )
      .bind(email, list, timestamp)
      .run();
    return response(request, "That subscription has been removed.");
  }
  await env.DB.batch([
    sql("DELETE FROM subscribers WHERE email=? AND timestamp<=?").bind(
      email,
      timestamp,
    ),
    sql("DELETE FROM pending WHERE email=? AND timestamp<=?").bind(
      email,
      timestamp,
    ),
  ]);
  return response(
    request,
    "Subscriptions and requests through the time of your deletion request have been removed.",
  );
}

async function route(request, env) {
  const { origin, pathname, search } = new URL(request.url);
  if (
    env.ENABLED !== "true" ||
    !origin.startsWith("https://") ||
    !Array.isArray(env.ORIGINS) ||
    !env.ORIGINS.includes(origin)
  )
    return response(request, "Unavailable", 503);
  if (
    search ||
    ![
      BASE,
      BASE + "/delete",
      BASE + "/link.js",
      ...Array.from(ACTIONS.keys(), (a) => BASE + "/" + a),
    ].includes(pathname)
  ) {
    return response(request, "Unknown request", 404);
  }
  const action = pathname.slice(BASE.length + 1);
  if (request.method === "GET" && action === "link.js") {
    return new Response(script, {
      headers: { ...headers, "content-type": "application/javascript" },
    });
  }
  if (request.method === "GET" && ACTIONS.has(action))
    return promptPage(request, action);
  if (request.method !== "POST" || action === "link.js")
    return response(request, "Unsupported method", 405);
  const ip = request.headers.get("CF-Connecting-IP");
  if (request.headers.get("origin") !== origin || !ip)
    return response(request, "Forbidden", 403);
  if (!(await rate(env.IP_LIMIT, ip)))
    return response(request, "Please retry in a minute.", 429);
  const fields = await bodyFields(request);
  if (!fields) return response(request, "Invalid form", 400);
  if (ACTIONS.has(action))
    return apply(request, env, action, fields.get("token"));
  return requestMail(request, env, origin, fields, action === "delete");
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch {
      return response(request, "Service unavailable. Please retry later.", 503);
    }
  },
  async scheduled(_event, env) {
    await env.DB.prepare("DELETE FROM pending WHERE timestamp<=?")
      .bind(Date.now() - DAY)
      .run();
  },
};
