// Executa HTTPS real em loopback e origens .test simuladas; não altera DNS.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { createServer } from "node:https";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import console from "node:console";
import { once } from "node:events";
import { createHandler } from "../../supabase/functions/gavenx-poc/handler.ts";
import { fixture, fixtureAuth } from "../fixtures/poc-auth.mjs";

const dir = mkdtempSync(join(tmpdir(),"gavenx-poc-tls-"));
let server, browser;
try {
  const key = join(dir,"key.pem"), cert = join(dir,"cert.pem");
  execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-keyout",key,"-out",cert,"-subj","/CN=frontend.gavenx.test","-addext","subjectAltName=DNS:frontend.gavenx.test,DNS:api.gavenx.test,DNS:api.external.test"],{stdio:"ignore"});
  let origin, sameHandler, crossHandler;
  const seen = [];
  server = createServer({key:readFileSync(key),cert:readFileSync(cert)}, async (incoming,outgoing)=>{
    try {
      const host = incoming.headers.host;
      if(host?.startsWith("frontend.gavenx.test:")) {
        outgoing.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"});
        outgoing.end("<!doctype html><html lang='pt-BR'><title>PoC local</title><body><main>Fixture de sessão</main></body></html>");
        return;
      }
      if(!sameHandler||!crossHandler||!host) {outgoing.writeHead(503).end();return;}
      const handler = host.startsWith("api.gavenx.test:") ? sameHandler : host.startsWith("api.external.test:") ? crossHandler : null;
      if(!handler) {outgoing.writeHead(404).end();return;}
      const chunks=[];
      for await(const chunk of incoming) chunks.push(chunk);
      const req = new Request("https://"+host+incoming.url,{method:incoming.method,headers:incoming.headers,...(chunks.length?{body:chunks.map(chunk=>chunk.toString()).join("")}:{})});
      const response = await handler(req);
      seen.push({host,path:new URL(req.url).pathname,status:response.status,cookie:!!incoming.headers.cookie});
      const headers = Object.fromEntries(response.headers);
      delete headers["set-cookie"];
      if(response.headers.getSetCookie().length) headers["set-cookie"]=response.headers.getSetCookie();
      outgoing.writeHead(response.status,headers);
      outgoing.end(await response.text());
    } catch {outgoing.writeHead(500).end();}
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const port = server.address().port;
  origin = "https://frontend.gavenx.test:"+port;
  sameHandler=createHandler(fixtureAuth(),{origin,cookieMode:"Strict"});
  crossHandler=createHandler(fixtureAuth(),{origin,cookieMode:"None"});
  const api = "https://api.gavenx.test:"+port+"/functions/v1/gavenx-poc";
  const cross = "https://api.external.test:"+port+"/functions/v1/gavenx-poc";
  browser=await chromium.launch({
    ...(process.env.GAVENX_CHROMIUM_PATH?{executablePath:process.env.GAVENX_CHROMIUM_PATH}:{}),
    args:["--no-proxy-server","--proxy-server=direct://","--host-resolver-rules=MAP frontend.gavenx.test 127.0.0.1, MAP api.gavenx.test 127.0.0.1, MAP api.external.test 127.0.0.1"],
  });
  async function scenario(apiURL, blockThirdParty, expected, cookieMode) {
    // Certificado temporário local; não use ignoreHTTPSErrors com serviços externos.
    const context=await browser.newContext({ignoreHTTPSErrors:true});
    try {
      const page=await context.newPage();
      const cdp=await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCookieControls",{enableThirdPartyCookieRestriction:blockThirdParty,disableThirdPartyCookieMetadata:true,disableThirdPartyCookieHeuristics:true});
      await page.goto(origin);
      await page.reload();
      async function call(path,method="GET",data) {
        return page.evaluate(async ({url,method,data})=>{
          const res=await fetch(url,{method,credentials:"include",...(method==="POST"?{headers:{"Content-Type":"application/json","x-gavenx-poc":"1"},body:JSON.stringify(data)}:{})});
          return {status:res.status,body:await res.text(),readableCookie:res.headers.get("set-cookie"),visibleCookies:document.cookie,localStorage:localStorage.length,sessionStorage:sessionStorage.length};
        },{url:apiURL+path,method,data});
      }
      const signed=await call("/login","POST",{email:fixture.emailA,password:fixture.pass});
      assert.equal(signed.status,200);
      assert.equal(signed.readableCookie,null);
      assert.equal(signed.visibleCookies,"");
      assert.equal(signed.localStorage,0);
      assert.equal(signed.sessionStorage,0);
      assert.deepEqual(JSON.parse(signed.body),{authenticated:true,userId:fixture.userA});
      const session=await call("/session");
      assert.equal(session.status,expected);
      if(expected===200) {
        const cookies=await context.cookies(apiURL);
        assert.equal(cookies.length,2);
        for(const c of cookies) { assert.ok(c.httpOnly&&c.secure);assert.equal(c.sameSite,cookieMode);assert.equal(c.domain,new URL(apiURL).hostname); }
        assert.ok(!(await context.cookies(origin)).length);
        const before = cookies.map(c=>c.value).sort();
        assert.equal((await call("/refresh","POST",{})).status,200);
        assert.notDeepEqual((await context.cookies(apiURL)).map(c=>c.value).sort(),before);
        assert.equal((await call("/logout","POST",{})).status,204);
        assert.equal((await call("/session")).status,401);
        assert.equal((await context.cookies(apiURL)).length,0);
      } else {
        assert.equal(seen.at(-1).cookie,false,"sessão cross-site sem cookie");
      }
      console.log("PASS " + new URL(apiURL).hostname + " | restrição cookies terceiros=" + blockThirdParty + " | sessão HTTP " + session.status);
    } finally { await context.close(); }
  }
  await scenario(api,true,200,"Strict");
  await scenario(cross,false,200,"None");
  await scenario(cross,true,401,"None");
  console.log("3 cenários de navegador aprovados; ambiente HTTPS sintético.");
} finally {
  await browser?.close();
  if(server) await new Promise(resolve=>server.close(resolve));
  rmSync(dir,{recursive:true,force:true});
}
