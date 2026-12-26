import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker, { unsubscribeURL } from "./index.mjs";

const origin = "https://company.example";
const base = origin + "/api/waitlist";
const email = "person@example.invalid";
const subscription = { email, list: "kinex", consent: "v1", website: "" };
const schema = readFileSync(
  new URL("./migrations/0001_waitlist.sql", import.meta.url),
  "utf8",
);

function setup(t) {
  let now = Date.UTC(2026, 11, 22);
  t.mock.method(Date, "now", () => now);
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  t.after(() => db.close());
  const outbox = [];
  const allowed = { limit: async () => ({ success: true }) };
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind: (...args) => ({
            run: () => ({ meta: db.prepare(sql).run(...args) }),
          }),
        };
      },
      batch(commands) {
        db.exec("BEGIN");
        try {
          const results = commands.map((command) => command.run());
          db.exec("COMMIT");
          return results;
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    },
    ENABLED: "true",
    ORIGINS: [origin, "https://product.example"],
    LINK_KEY: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString(
      "base64",
    ),
    IP_LIMIT: allowed,
    EMAIL_LIMIT: allowed,
    MAILER: {
      fetch: async (url, options) => {
        assert.equal(url, "https://mail.internal/transactional");
        outbox.push(JSON.parse(options.body));
        return new Response(null, { status: 202 });
      },
    },
  };
  const post = (url, data, headers = {}) =>
    worker.fetch(
      new Request(url, {
        method: "POST",
        headers: { "CF-Connecting-IP": "192.0.2.1", origin, ...headers },
        body: new URLSearchParams(data),
      }),
      env,
    );
  const last = () => outbox.at(-1).text.match(/https:\/\/[^\s]+/)[0];
  const follow = (link) => {
    const [target, token] = link.split("#");
    return post(target, { token });
  };
  return {
    env,
    db,
    outbox,
    post,
    last,
    follow,
    advance: (ms) => {
      now += ms;
    },
    members: () => db.prepare("SELECT * FROM subscribers").all(),
    pending: () => db.prepare("SELECT * FROM pending").all(),
  };
}

test("each list requires its own consent and a single-use link, no state change from link scans", async (t) => {
  const { db, post, outbox, last, follow, env, members, pending } = setup(t);
  for (const table of ["pending", "subscribers"]) {
    assert.deepEqual(
      db
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .map((x) => x.name),
      ["email", "list", "timestamp", "consent_version"],
    );
  }
  for (const list of ["kinex", "pro", "kbeacon-updates"]) {
    const count = members().length;
    const result = await post(
      base,
      { ...subscription, list },
      { Accept: "application/json" },
    );
    assert.equal(result.status, 202);
    assert.equal((await result.json()).message.includes(email), false);
    assert.equal(pending().length, 1);
    assert.equal(outbox.at(-1).to, email);
    const link = last();
    assert.equal(link.split("#")[0], base + "/confirm");
    assert.ok(!link.includes(email));
    const page = await worker.fetch(new Request(link.split("#")[0]), env);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("referrer-policy"), "no-referrer");
    assert.match(await page.text(), /Confirm subscription/);
    assert.equal(members().length, count);
    assert.equal((await follow(link)).status, 200);
    assert.equal(members().length, count + 1);
    assert.equal(pending().length, 0);
    assert.equal((await follow(link)).status, 400);
    assert.equal((await post(base, { ...subscription, list })).status, 202);
    assert.equal(outbox.length, count + 1);
  }
  assert.ok(
    members().every((x) => x.email === email && x.consent_version === "v1"),
  );
});

test("confirmation links expire, cannot change action or origin, and cron purges pending rows", async (t) => {
  const { post, env, follow, last, members, pending, advance } = setup(t);
  await post(base, subscription);
  const link = last();
  for (const altered of [
    link + "A",
    link.replace("confirm", "erase"),
    link.replace("confirm", "unsubscribe"),
  ]) {
    assert.equal((await follow(altered)).status, 400);
  }
  const product = "https://product.example";
  assert.equal(
    (
      await post(
        product + "/api/waitlist/confirm",
        { token: link.split("#")[1] },
        { origin: product },
      )
    ).status,
    400,
  );
  advance(86_400_000);
  assert.equal((await follow(link)).status, 400);
  assert.equal(pending().length, 1);
  await worker.scheduled({}, env);
  assert.equal(pending().length, 0);
  assert.equal(members().length, 0);
});

test("unsubscribing is scoped to one current subscription, deletion clears pending too", async (t) => {
  const { post, env, follow, last, members, pending, advance } = setup(t);
  for (const list of ["kinex", "pro"]) {
    await post(base, { ...subscription, list });
    await follow(last());
  }
  const remove = await unsubscribeURL(env, origin, members()[0]);
  advance(90 * 86_400_000);
  assert.equal((await follow(remove)).status, 200);
  assert.equal(members().length, 1);
  await post(base, subscription);
  await follow(last());
  await follow(remove);
  assert.equal(members().length, 2);
  await post(base, { ...subscription, list: "roslens-updates" });
  const oldLink = last();
  await post(base + "/delete", { email });
  const erase = last();
  assert.equal(members().length, 2);
  assert.equal(pending().length, 1);
  assert.equal((await follow(erase)).status, 200);
  assert.equal(members().length, 0);
  assert.equal(pending().length, 0);
  assert.equal((await follow(oldLink)).status, 400);
  advance(1000);
  await post(base, subscription);
  await follow(last());
  await follow(erase);
  assert.equal(members().length, 1);
});

test("invalid input, disallowed origins, disabled config and rate gates cannot enqueue mail", async (t) => {
  const { post, env, outbox, pending } = setup(t);
  for (const bad of [
    { email: "x\r\n@example.org" },
    { email: "name@example..org" },
    { list: "other" },
    { consent: "" },
    { consent: "v0" },
    { email: "a".repeat(2100) },
  ]) {
    assert.equal((await post(base, { ...subscription, ...bad })).status, 400);
  }
  assert.equal(
    (await post(base, [...Object.entries(subscription), ["consent", "v1"]]))
      .status,
    400,
  );
  assert.equal(
    (await post(base, subscription, { origin: "https://bad.example" })).status,
    403,
  );
  assert.equal((await post(base + "?secret=x", subscription)).status, 404);
  assert.equal(
    (await post(base, { ...subscription, website: "bot" })).status,
    202,
  );
  env.EMAIL_LIMIT = { limit: async () => ({ success: false }) };
  assert.equal((await post(base, subscription)).status, 202);
  env.IP_LIMIT = env.EMAIL_LIMIT;
  assert.equal((await post(base, subscription)).status, 429);
  env.ENABLED = "false";
  assert.equal((await post(base, subscription)).status, 503);
  assert.equal(pending().length, 0);
  assert.equal(outbox.length, 0);
});

test("a mail failure permits retry and duplicates do not invalidate the original", async (t) => {
  const { post, env, follow, last, pending, outbox } = setup(t);
  const mail = env.MAILER;
  env.MAILER = { fetch: async () => new Response("failed", { status: 500 }) };
  assert.equal((await post(base, subscription)).status, 503);
  assert.equal(pending().length, 0);
  env.MAILER = mail;
  await Promise.all([post(base, subscription), post(base, subscription)]);
  assert.equal(outbox.length, 1);
  assert.equal((await follow(last())).status, 200);
});
