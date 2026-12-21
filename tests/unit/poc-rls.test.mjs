// PostgreSQL local via PGlite; Auth é emulado por claims do teste, não pelo gateway Supabase.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { fixture } from "../fixtures/poc-auth.mjs";

test("políticas SQL: identidade, sessão ativa, MFA, privilégio mínimo e acesso direto", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.jwt() returns jsonb language sql stable as
        'select coalesce(nullif(current_setting(''request.jwt.claims'', true), ''''), ''{}'')::jsonb';
      create function auth.uid() returns uuid language sql stable as 'select (auth.jwt()->>''sub'')::uuid';
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid(), auth.jwt() to authenticated;
    `);
    await db.exec(readFileSync(new URL("../../supabase/poc/rls.sql", import.meta.url), "utf8"));
    for (const u of [fixture.userA, fixture.userB]) {
      await db.query("insert into auth.users(id) values ($1)", [u]);
      await db.query("insert into public.poc_admins(user_id) values ($1)", [u]); // Ambos membros; só AAL2 passa.
    }
    const sessionA = "a0000000-0000-4000-8000-000000000003", sessionB = "b0000000-0000-4000-8000-000000000003";
    await db.query("insert into public.poc_sessions(id,user_id,expires_at) values ($1,$2,now()+interval '1 hour'),($3,$4,now()+interval '1 hour')",[sessionA,fixture.userA,sessionB,fixture.userB]);
    await db.query("insert into public.poc_records(id,user_id,label) values ($1,$2,'Registro A'),($3,$4,'Registro B')",[fixture.recordA,fixture.userA,fixture.recordB,fixture.userB]);
    const asUser = async (sub, session_id, aal) => {
      await db.exec("set role authenticated");
      await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({sub,session_id,aal})]);
    };
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from public.poc_records"), /permission denied/);
    await db.exec("reset role");
    await asUser(fixture.userA,sessionA,"aal1");
    assert.deepEqual((await db.query("select id from public.poc_records")).rows,[{id:fixture.recordA}]);
    assert.equal((await db.query("select id from public.poc_records where id=$1",[fixture.recordB])).rows.length,0);
    assert.equal((await db.query("select user_id from public.poc_admins")).rows.length,0);
    await assert.rejects(db.query("insert into public.poc_admins(user_id) values($1)",[fixture.userA]),/permission denied/);
    await assert.rejects(db.query("insert into public.poc_sessions(id,user_id,expires_at) values($1,$2,now()+interval '1 hour')",[sessionB,fixture.userA]),/permission denied/);
    await assert.rejects(db.query("update public.poc_records set user_id=$1",[fixture.userB]),/permission denied/);
    await assert.rejects(db.query("delete from public.poc_records"),/permission denied/);
    await asUser(fixture.userA,sessionA,"aal2");
    assert.deepEqual((await db.query("select user_id from public.poc_admins")).rows,[{user_id:fixture.userA}]);
    await db.exec("reset role");
    await db.query("delete from public.poc_admins where user_id=$1",[fixture.userB]);
    await asUser(fixture.userB,sessionB,"aal2");
    assert.equal((await db.query("select * from public.poc_admins")).rows.length,0);
    await asUser(fixture.userB,sessionB,"aal1");
    assert.deepEqual((await db.query("select id from public.poc_records")).rows,[{id:fixture.recordB}]);
    await asUser(fixture.userA,sessionB,"aal2"); // Sessão alheia não habilita nada.
    assert.equal((await db.query("select * from public.poc_records")).rows.length,0);
    await db.exec("reset role");
    await db.query("update public.poc_sessions set expires_at=now()-interval '1 second' where id=$1",[sessionB]);
    await asUser(fixture.userB,sessionB,"aal1");
    assert.equal((await db.query("select * from public.poc_records")).rows.length,0);
    await db.exec("reset role");
    await db.exec("set role service_role");
    await db.query("delete from public.poc_sessions where id=$1",[sessionA]);
    await db.exec("reset role");
    await asUser(fixture.userA,sessionA,"aal2");
    assert.equal((await db.query("select * from public.poc_records")).rows.length,0);
    assert.equal((await db.query("select * from public.poc_admins")).rows.length,0);
  } finally { await db.close(); }
}, 30000);
