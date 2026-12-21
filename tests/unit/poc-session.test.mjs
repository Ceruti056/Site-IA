import { test } from "vitest";
import assert from "node:assert/strict";
import { createHandler } from "../../supabase/functions/gavenx-poc/handler.ts";
import { fixture, fixtureAuth } from "../fixtures/poc-auth.mjs";

const origin = "https://frontend.gavenx.test";
const base = "https://api.gavenx.test/functions/v1/gavenx-poc";
const credentials = (email = fixture.emailA) => ({ email, password: fixture.pass });
function setup(cookieMode = "Strict") {
  const auth = fixtureAuth();
  const handle = createHandler(auth, { origin, cookieMode });
  const req = (path, method = "GET", { headers = {}, body } = {}) => handle(new Request(base + path, {
    method,
    headers: { origin, ...(method === "POST" ? { "content-type": "application/json", "x-gavenx-poc": "1" } : {}), ...headers },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  }));
  return { req, auth };
}
const cookies = (r) => r.headers.getSetCookie().map(line => line.split(";")[0]).join("; ");
const login = async (s, email) => {
  const res = await s.req("/login", "POST", { body: credentials(email) });
  assert.equal(res.status, 200);
  return { res, cookie: cookies(res) };
};

test("preflight e CORS restritos, com credenciais e sem origem curinga", async () => {
  const s = setup();
  const headers = { "access-control-request-method": "POST", "access-control-request-headers": "content-type,x-gavenx-poc" };
  const good = await s.req("/login", "OPTIONS", { headers });
  assert.equal(good.status, 204);
  assert.equal(good.headers.get("access-control-allow-origin"), origin);
  assert.equal(good.headers.get("access-control-allow-credentials"), "true");
  const bad = await s.req("/login", "OPTIONS", { headers: { ...headers, origin: "https://fraude.invalid" } });
  assert.equal(bad.status, 403);
  assert.ok(!bad.headers.has("access-control-allow-origin"));
});
test("login não expõe tokens no JSON; cookies host-only HttpOnly Secure e SameSite", async () => {
  const s = setup();
  const { res, cookie } = await login(s);
  const payload = await res.json();
  assert.deepEqual(payload, { authenticated: true, userId: fixture.userA });
  assert.match(res.headers.get("cache-control"), /no-store/);
  for (const line of res.headers.getSetCookie()) {
    assert.match(line, /^__Host-gavenx-/);
    assert.match(line, /; Path=\/; HttpOnly; Secure; SameSite=Strict;/);
    assert.doesNotMatch(line, /Domain=/i);
  }
  assert.equal(res.headers.getSetCookie().length, 2);
  const session = await s.req("/session", "GET", { headers: { cookie } });
  assert.equal(session.status, 200);
  assert.deepEqual(await session.json(), payload);
  assert.equal((await s.req("/session")).status, 401);
});
test("CSRF: origem ausente/incorreta, formulário simples, cabeçalho ausente, GET de mutação", async () => {
  const s = setup();
  assert.equal((await s.req("/login", "POST", { headers: { origin: "" }, body: credentials() })).status, 403);
  assert.equal((await s.req("/login", "POST", { headers: { origin: "https://fraude.invalid" }, body: credentials() })).status, 403);
  assert.equal((await s.req("/login", "POST", { headers: { "x-gavenx-poc": "" }, body: credentials() })).status, 403);
  assert.equal((await s.req("/login", "POST", { headers: { "content-type": "text/plain" }, body: credentials() })).status, 415);
  assert.equal((await s.req("/logout")).status, 405);
});
test("credenciais inválidas, campos extras, corpo excessivo e UUID inválido rejeitados", async () => {
  const s = setup();
  assert.equal((await s.req("/login", "POST", { body: { ...credentials(), role: "admin" } })).status, 400);
  assert.equal((await s.req("/login", "POST", { body: { ...credentials(), password: "incorrect-password" } })).status, 401);
  assert.equal((await s.req("/login", "POST", { body: { ...credentials(), password: "a".repeat(3000) } })).status, 413);
  const { cookie } = await login(s);
  assert.equal((await s.req("/record?id=not-a-uuid", "GET", { headers: { cookie } })).status, 400);
});
test("autorização por identidade: A não lê registro B; administrador exige AAL2", async () => {
  const s = setup();
  const a = await login(s);
  const b = await login(s, fixture.emailB);
  assert.equal((await s.req("/record?id=" + fixture.recordA, "GET", { headers: { cookie: a.cookie } })).status, 200);
  assert.equal((await s.req("/record?id=" + fixture.recordB, "GET", { headers: { cookie: a.cookie } })).status, 404);
  assert.equal((await s.req("/admin", "GET", { headers: { cookie: b.cookie } })).status, 403);
  assert.equal((await s.req("/admin", "GET", { headers: { cookie: a.cookie } })).status, 200);
});
test("renovação gira cookies; logout revoga marcador, replay do acesso anterior falha", async () => {
  const s = setup("None");
  const { cookie } = await login(s);
  const renewal = await s.req("/refresh", "POST", { headers: { cookie }, body: {} });
  assert.equal(renewal.status, 200);
  assert.notEqual(cookies(renewal), cookie);
  assert.match(renewal.headers.getSetCookie()[0], /SameSite=None/);
  const updated = cookies(renewal);
  const logout = await s.req("/logout", "POST", { headers: { cookie: updated }, body: {} });
  assert.equal(logout.status, 204);
  assert.ok(logout.headers.getSetCookie().every(c => c.includes("Max-Age=0")));
  assert.equal((await s.req("/session", "GET", { headers: { cookie: updated } })).status, 401);
  assert.equal((await s.req("/session", "GET", { headers: { cookie } })).status, 401);
  assert.equal((await s.req("/refresh", "POST", { headers: { cookie: updated }, body: {} })).status, 401);
});
test("falha do provedor não concede sessão nem revela detalhes", async () => {
  const auth = fixtureAuth();
  auth.signIn = async () => { throw Error("internal-provider-detail"); };
  const handler = createHandler(auth, { origin, cookieMode:"Strict" });
  const response = await handler(new Request(base + "/login", { method:"POST", headers:{ origin, "content-type":"application/json", "x-gavenx-poc":"1" }, body:JSON.stringify(credentials()) }));
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /internal-provider-detail/);
});
