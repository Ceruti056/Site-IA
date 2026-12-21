// Prova de conceito: não é implementação definitiva de autenticação.
export type Identity = { userId: string; sessionId: string; aal: "aal1" | "aal2" };
export type Tokens = { access: string; refresh: string; expiresIn: number };
export type RecordSummary = { id: string; label: string };
export interface AuthPort {
  signIn(email: string, password: string): Promise<Tokens | null>;
  refresh(token: string): Promise<Tokens | null>;
  identity(token: string): Promise<Identity | null>;
  register(identity: Identity): Promise<void>;
  isActive(identity: Identity, access: string): Promise<boolean>;
  revoke(identity: Identity, access: string): Promise<void>;
  record(token: string, id: string): Promise<RecordSummary | null>;
  admin(token: string): Promise<boolean>;
}
export type Config = { origin: string; cookieMode: "Strict" | "None" };
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const accessName = "__Host-gavenx-access";
const refreshName = "__Host-gavenx-refresh";
const validToken = (value: string) => /^[A-Za-z0-9._~-]{1,3500}$/.test(value);
const routes: Record<string, string> = { "/login": "POST", "/session": "GET", "/refresh": "POST", "/logout": "POST", "/record": "GET", "/admin": "GET" };
const prefix = "/functions/v1/gavenx-poc";
const limit = 2048;
class BadRequest extends Error {
  readonly status: number;
  constructor(status: number) { super("Invalid request"); this.status = status; }
}

async function body(req: Request): Promise<Record<string, unknown>> {
  if (!req.headers.get("content-type")?.toLowerCase().match(/^application\/json(?:\s*;|$)/)) throw new BadRequest(415);
  const declared = req.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) throw new BadRequest(413);
  const reader = req.body?.getReader();
  if (!reader) throw new BadRequest(400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const item = await reader.read();
    if (item.done) break;
    length += item.value.byteLength;
    if (length > limit) { await reader.cancel(); throw new BadRequest(413); }
    chunks.push(item.value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error();
    return value as Record<string, unknown>;
  } catch { throw new BadRequest(400); }
}

function readCookie(req: Request, name: string): string | null {
  const entries = (req.headers.get("cookie") ?? "").split(";").map(part => part.trim()).filter(part => part.startsWith(name + "="));
  if (entries.length !== 1) return null;
  const value = entries[0].slice(name.length + 1);
  return validToken(value) ? value : null;
}

export function createHandler(auth: AuthPort, config: Config) {
  const origin = new URL(config.origin);
  if (origin.protocol !== "https:" || origin.origin !== config.origin || !["Strict", "None"].includes(config.cookieMode)) throw new Error("Configuração PoC inválida");
  const cookie = (name: string, value: string, age: number) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=${config.cookieMode}; Max-Age=${age}`;
  const clear = () => [cookie(accessName, "", 0), cookie(refreshName, "", 0)];
  const tokenCookies = (tokens: Tokens) => {
    if (!validToken(tokens.access) || !validToken(tokens.refresh) || !Number.isFinite(tokens.expiresIn) || tokens.expiresIn < 1) throw new Error("Token inválido");
    return [cookie(accessName, tokens.access, Math.min(900, Math.floor(tokens.expiresIn))), cookie(refreshName, tokens.refresh, 3600)];
  };
  const verified = async (token: string | null) => {
    if (!token) return null;
    const identity = await auth.identity(token);
    return identity && await auth.isActive(identity, token) ? identity : null;
  };
  const session = (id: Identity) => ({ authenticated: true, userId: id.userId });
  return async (req: Request): Promise<Response> => {
    const allowed = req.headers.get("origin") === config.origin;
    const headers = new Headers({
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Vary": "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
    });
    if (allowed) {
      headers.set("Access-Control-Allow-Origin", config.origin);
      headers.set("Access-Control-Allow-Credentials", "true");
    }
    const send = (status: number, data: unknown = { error: "request_rejected" }, cookies: string[] = []) => {
      const final = new Headers(headers);
      for (const value of cookies) final.append("Set-Cookie", value);
      return new Response(status === 204 ? null : JSON.stringify(data), { status, headers: final });
    };
    if (!allowed) return send(403);
    const url = new URL(req.url);
    const path = url.pathname.startsWith(prefix + "/") ? url.pathname.slice(prefix.length) : url.pathname;
    if (!Object.hasOwn(routes, path)) return send(404);
    const method = routes[path];
    if (req.method === "OPTIONS") {
      const requested = (req.headers.get("access-control-request-headers") ?? "").split(",").map(h => h.trim().toLowerCase()).filter(Boolean);
      if (req.headers.get("access-control-request-method") !== method || requested.some(h => !["content-type", "x-gavenx-poc"].includes(h))) return send(403);
      headers.set("Access-Control-Allow-Methods", method);
      headers.set("Access-Control-Allow-Headers", "content-type, x-gavenx-poc");
      headers.set("Access-Control-Max-Age", "300");
      return send(204);
    }
    if (req.method !== method) { headers.set("Allow", method + ", OPTIONS"); return send(405); }
    try {
      if (method === "POST") {
        // Origem exata e cabeçalho não simples obrigam preflight; formulários externos não passam.
        if (req.headers.get("x-gavenx-poc") !== "1") return send(403);
        const data = await body(req);
        if (path === "/login") {
          const { email, password } = data;
          if (Object.keys(data).length !== 2 || typeof email !== "string" || typeof password !== "string" ||
              !/^poc-[a-z0-9-]{1,32}@example\.invalid$/.test(email) || password.length < 12 || password.length > 128) return send(400);
          const tokens = await auth.signIn(email, password);
          const id = tokens && await auth.identity(tokens.access);
          if (!tokens || !id) return send(401);
          const cookies = tokenCookies(tokens);
          await auth.register(id);
          return send(200, session(id), cookies);
        }
        if (Object.keys(data).length !== 0) return send(400);
        if (path === "/refresh") {
          const refresh = readCookie(req, refreshName);
          if (!refresh) return send(401, { error: "not_authenticated" }, clear());
          const tokens = await auth.refresh(refresh);
          const id = tokens && await verified(tokens.access);
          if (!tokens || !id) return send(401, { error: "not_authenticated" }, clear());
          return send(200, session(id), tokenCookies(tokens));
        }
        if (path === "/logout") {
          let token = readCookie(req, accessName);
          let id = await verified(token);
          if (!id) {
            const refresh = readCookie(req, refreshName);
            const tokens = refresh && await auth.refresh(refresh);
            if (tokens) { token = tokens.access; id = await verified(token); }
          }
          if (id && token) await auth.revoke(id, token);
          return send(204, null, clear());
        }
      }
      const token = readCookie(req, accessName);
      const id = await verified(token);
      if (!id || !token) return send(401, { error: "not_authenticated" });
      if (path === "/session") return send(200, session(id));
      if (path === "/record") {
        const requested = url.searchParams.getAll("id");
        if (requested.length !== 1 || !UUID.test(requested[0]) || [...url.searchParams.keys()].some(k => k !== "id")) return send(400);
        const record = await auth.record(token, requested[0]);
        return record ? send(200, record) : send(404);
      }
      if (path === "/admin") return id.aal === "aal2" && await auth.admin(token) ? send(200, { allowed: true }) : send(403);
      return send(404);
    } catch (error) {
      return send(error instanceof BadRequest ? error.status : 503);
    }
  };
}
