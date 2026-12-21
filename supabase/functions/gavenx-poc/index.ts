import { createHandler } from "./handler.ts";
import { createSupabaseAuth } from "./supabase.ts";

// Sem configuração explícita de ambiente isolado, o PoC não inicia.
const required = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Configuração PoC ausente: " + name);
  return value;
};
if (required("GAVENX_POC_ENABLED") !== "true") throw new Error("PoC desabilitada");
const origin = required("GAVENX_POC_ALLOWED_ORIGIN");
if (!/^https:\/\/frontend\.gavenx\.test(?::\d+)?$/.test(origin)) throw new Error("Apenas origem sintética");
const mode = required("GAVENX_POC_COOKIE_MODE");
if (mode !== "Strict" && mode !== "None") throw new Error("Modo de cookie inválido");
const url = required("SUPABASE_URL");
Deno.serve(createHandler(createSupabaseAuth({
  url,
  publicKey: required("SUPABASE_ANON_KEY"),
  serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
  issuer: required("GAVENX_POC_JWT_ISSUER"),
}), { origin, cookieMode: mode }));
