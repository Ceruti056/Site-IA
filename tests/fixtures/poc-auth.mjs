// Apenas fixture local; nunca importada pela Edge Function.
import { randomUUID } from "node:crypto";

export const fixture = {
  emailA: "poc-a@example.invalid", emailB: "poc-b@example.invalid",
  pass: "somente-fixture-poc",
  userA: "a0000000-0000-4000-8000-000000000001",
  userB: "b0000000-0000-4000-8000-000000000001",
  recordA: "a0000000-0000-4000-8000-000000000002",
  recordB: "b0000000-0000-4000-8000-000000000002",
};

export function fixtureAuth() {
  const access = new Map(), refresh = new Map(), active = new Set();
  const pair = (identity) => {
    const a = randomUUID(), r = randomUUID();
    access.set(a, identity);
    refresh.set(r, identity);
    return { access: a, refresh: r, expiresIn: 600 };
  };
  return {
    async signIn(email, password) {
      if (password !== fixture.pass || ![fixture.emailA, fixture.emailB].includes(email)) return null;
      return pair({ userId: email === fixture.emailA ? fixture.userA : fixture.userB, sessionId: randomUUID(), aal: email === fixture.emailA ? "aal2" : "aal1" });
    },
    async refresh(token) {
      const identity = refresh.get(token);
      if (!identity) return null;
      refresh.delete(token);
      return pair(identity);
    },
    async identity(token) { return access.get(token) ?? null; },
    async register(identity) { active.add(identity.sessionId); },
    async isActive(identity) { return active.has(identity.sessionId); },
    async revoke(identity) {
      active.delete(identity.sessionId);
      // Simula JWT ainda válido até expiração: replay deve falhar pelo marcador.
      for (const [key, value] of refresh) if (value.sessionId === identity.sessionId) refresh.delete(key);
    },
    async record(token, id) {
      if (access.get(token)?.userId === fixture.userA && id === fixture.recordA) return { id, label: "Registro A" };
      if (access.get(token)?.userId === fixture.userB && id === fixture.recordB) return { id, label: "Registro B" };
      return null;
    },
    async admin(token) { return [fixture.userA, fixture.userB].includes(access.get(token)?.userId); },
  };
}
