import assert from "node:assert/strict";
import { test } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("CI executa verificações e preserva o artefato estático sem permissões de escrita", () => {
  const workflow = parse(read(".github/workflows/ci.yml"));
  assert.deepEqual(workflow.permissions, { contents: "read" });
  assert.ok("push" in workflow.on);
  assert.ok("pull_request" in workflow.on);
  assert.ok(!("pull_request_target" in workflow.on));
  const steps = workflow.jobs.validate.steps;
  for (const step of steps.filter(step => step.uses)) {
    assert.match(step.uses, /^(actions\/checkout|actions\/setup-node|actions\/upload-artifact)@[0-9a-f]{40}$/);
  }
  assert.equal(steps.find(step => step.uses?.startsWith("actions/checkout@")).with["persist-credentials"], false);
  assert.equal(steps.find(step => step.uses?.startsWith("actions/checkout@")).with["fetch-depth"], 0);
  const commands = steps.map(step => step.run ?? "").join("\n");
  const required = ["gitleaks\" git", "npm ci", "npm audit", "npm run lint", "npm run typecheck", "npm run test:unit", "npm run build", "npm run test:integration", "npx playwright install --with-deps chromium", "npm run test:e2e", "npm run test:poc:browser"];
  let last = -1;
  for (const command of required) {
    const index = commands.indexOf(command);
    assert.ok(index > last, "Comando ausente ou fora de ordem: " + command);
    last = index;
  }
  assert.match(commands, /sha256sum --check/);
  const artifact = steps.find(step => step.with?.path === "out/");
  assert.ok(artifact?.uses?.startsWith("actions/upload-artifact@"));
  assert.equal(artifact.with["retention-days"], 7);
  assert.ok(!artifact.if || artifact.if === "success()");
  assert.doesNotMatch(commands, /\b(?:npm publish|git push|rsync|scp|ftp|supabase deploy|vercel deploy)\b/);
});
