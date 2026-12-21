// HTTP simulado: verifica contrato e uso de privilégio, não a assinatura JWT real.
import { test } from "vitest";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { createSupabaseAuth } from "../../supabase/functions/gavenx-poc/supabase.ts";
import { fixture } from "../fixtures/poc-auth.mjs";
const url = "https://project.example.invalid", issuer = url + "/auth/v1";
const settings = { url, issuer, publicKey: "fixture-public", serviceRoleKey: "fixture-service" };
const sid = "a0000000-0000-4000-8000-000000000003";
const claims = {sub:fixture.userA, session_id:sid,exp:Date.now()/1000+600,iss:issuer,aud:"authenticated",role:"authenticated",aal:"aal2"};
const jwt = (overrides={}) => "fixture." + Buffer.from(JSON.stringify({...claims,...overrides})).toString("base64url") + ".fixture";

test("valida identidade no serviço Auth antes de ler claims e rejeita claims incompatíveis", async () => {
  let calls = 0;
  const api = createSupabaseAuth(settings, async (url, opts) => {
    calls++;
    assert.equal(url.pathname,"/auth/v1/user");
    assert.equal(opts.headers.get("apikey"),settings.publicKey);
    assert.match(opts.headers.get("authorization"),/^Bearer /);
    return Response.json({id:fixture.userA,email:fixture.emailA});
  });
  assert.deepEqual(await api.identity(jwt()), {userId:fixture.userA,sessionId:sid,aal:"aal2"});
  for (const wrong of [{sub:fixture.userB},{exp:0},{iss:"https://invalid.test"},{aud:"other"},{role:"anon"},{session_id:"invalid"},{aal:"none"}]) {
    assert.equal(await api.identity(jwt(wrong)),null);
  }
  assert.equal(calls,8);
  const denied = createSupabaseAuth(settings,async()=>new Response(null,{status:401}));
  assert.equal(await denied.identity(jwt()),null);
});

test("leituras usam token do usuário; somente registro/revogação usam service role", async () => {
  const token = jwt(), trace = [];
  const api = createSupabaseAuth(settings, async (url,opts) => {
    trace.push({path:url.pathname,query:url.searchParams,method:opts.method,key:opts.headers.get("apikey"),bearer:opts.headers.get("authorization")});
    if(opts.method==="GET") return Response.json(url.pathname.endsWith("poc_sessions") ? [{id:sid}] : url.pathname.endsWith("poc_records") ? [{id:fixture.recordA,label:"Registro A"}] : [{user_id:fixture.userA}]);
    return new Response(null,{status:204});
  });
  const id = {userId:fixture.userA,sessionId:sid,aal:"aal2"};
  await api.register(id);
  assert.ok(await api.isActive(id,token));
  assert.deepEqual(await api.record(token,fixture.recordA),{id:fixture.recordA,label:"Registro A"});
  assert.ok(await api.admin(token));
  await api.revoke(id,token);
  assert.deepEqual(trace.map(t=>t.method),["POST","GET","GET","GET","DELETE","POST"]);
  for(const t of trace.slice(1,4)) {
    assert.equal(t.key,settings.publicKey);
    assert.equal(t.bearer,"Bearer "+token);
    assert.equal(t.query.get("limit"),"1");
  }
  for(const t of [trace[0],trace[4]]) assert.equal(t.key,settings.serviceRoleKey);
  assert.equal(trace[5].key,settings.publicKey);
  assert.equal(trace[5].query.get("scope"),"local");
});
