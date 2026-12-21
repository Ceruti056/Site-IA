import { UUID, type AuthPort, type Identity, type Tokens } from "./handler.ts";

type Settings = {
  url: string; publicKey: string; serviceRoleKey: string; issuer: string;
};
type Json = Record<string, unknown>;

// REST Auth e PostgREST: nenhuma chave, token ou payload devolvido ao navegador.
export function createSupabaseAuth(settings: Settings, request = fetch): AuthPort {
  const base = new URL(settings.url);
  if (base.protocol !== "https:" || base.origin !== settings.url || !settings.publicKey || !settings.serviceRoleKey) throw Error("Configuração Supabase inválida");
  const errors = [400, 401, 403, 404, 422];
  const call = async (path: string, key: string, bearer: string | null, method = "GET", data?: Json) => {
    const headers = new Headers({ apikey: key, "Content-Type": "application/json", "Accept": "application/json" });
    if (bearer) headers.set("Authorization", "Bearer " + bearer);
    const res = await request(new URL(path, base), {
      method, headers, redirect: "error", signal: AbortSignal.timeout(8000),
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
    if (res.ok) return res;
    if (errors.includes(res.status)) return null;
    throw Error("Provider unavailable");
  };
  const auth = (path: string, bearer: string | null, method = "GET", data?: Json) => call("/auth/v1/" + path, settings.publicKey, bearer, method, data);
  const rows = async (table: string, token: string, params: Record<string, string>) => {
    const response = await call("/rest/v1/" + table + "?" + new URLSearchParams(params), settings.publicKey, token);
    if (!response) throw Error("Data access denied");
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw Error("Invalid provider response");
    return data as Json[];
  };
  const service = (table: string, method: string, data?: Json) => call("/rest/v1/" + table, settings.serviceRoleKey, settings.serviceRoleKey, method, data);
  const parseTokens = async (res: Response | null): Promise<Tokens | null> => {
    if (!res) return null;
    const data = await res.json() as Json;
    if (typeof data.access_token !== "string" || typeof data.refresh_token !== "string" || typeof data.expires_in !== "number") return null;
    return { access: data.access_token, refresh: data.refresh_token, expiresIn: data.expires_in };
  };
  const identity = async (token: string): Promise<Identity | null> => {
    // Nunca confia em claims decodificadas antes de validar o próprio JWT no Auth.
    const res = await auth("user", token);
    if (!res) return null;
    const user = await res.json() as Json;
    try {
      const segments = token.split(".");
      if (segments.length !== 3) return null;
      const claims: Json = JSON.parse(atob(segments[1].replace(/-/g,"+").replace(/_/g,"/")));
      if (typeof claims.sub !== "string" || !UUID.test(claims.sub) || claims.sub !== user.id ||
          typeof claims.session_id !== "string" || !UUID.test(claims.session_id) ||
          typeof claims.exp !== "number" || claims.exp <= Date.now() / 1000 ||
          claims.iss !== settings.issuer || claims.aud !== "authenticated" || claims.role !== "authenticated" ||
          typeof user.email !== "string" || !/^poc-[a-z0-9-]{1,32}@example\.invalid$/.test(user.email) ||
          user.is_anonymous === true || !["aal1", "aal2"].includes(String(claims.aal))) return null;
      return { userId: claims.sub, sessionId: claims.session_id, aal: claims.aal as Identity["aal"] };
    } catch { return null; }
  };
  return {
    async signIn(email, password) { return parseTokens(await auth("token?grant_type=password", null, "POST", { email, password })); },
    async refresh(token) { return parseTokens(await auth("token?grant_type=refresh_token", null, "POST", { refresh_token: token })); },
    identity,
    async register(id) {
      if (!await service("poc_sessions", "POST", { id: id.sessionId, user_id: id.userId, expires_at: new Date(Date.now() + 3600_000).toISOString() })) throw Error("Marker failed");
    },
    async isActive(id, token) {
      const result = await rows("poc_sessions", token, { select: "id", id: "eq." + id.sessionId, user_id: "eq." + id.userId, limit: "1" });
      return result[0]?.id === id.sessionId;
    },
    async revoke(id, token) {
      // Remove autorização do PoC mesmo se um JWT emitido continuar criptograficamente válido.
      const query = new URLSearchParams({ id: "eq." + id.sessionId, user_id: "eq." + id.userId });
      if (!await service("poc_sessions?" + query, "DELETE")) throw Error("Revocation failed");
      const result = await auth("logout?scope=local", token, "POST");
      if (!result) throw Error("Auth logout failed");
    },
    async record(token, id) {
      const result = await rows("poc_records", token, { select: "id,label", id: "eq." + id, limit: "1" });
      return result[0]?.id === id && typeof result[0].label === "string" ? { id, label: result[0].label } : null;
    },
    async admin(token) {
      const result = await rows("poc_admins", token, { select: "user_id", limit: "1" });
      return result.length === 1;
    },
  };
}
