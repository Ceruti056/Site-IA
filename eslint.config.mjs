import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

// Configuração direta dos plugins para manter ESLint 10 compatível.
export default defineConfig([
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "playwright-report/**", "test-results/**", "next-env.d.ts"]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { ...next.configs["core-web-vitals"], files: ["src/**/*.{ts,tsx}"] },
  { ...hooks.configs.flat.recommended, files: ["src/**/*.{ts,tsx}"] },
  { files: ["tests/**/*.mjs"], languageOptions: { globals: { URL: "readonly" } } },
  { files: ["tests/*.browser.mjs"], languageOptions: { globals: { window: "readonly", document: "readonly", location: "readonly", getComputedStyle: "readonly", console: "readonly" } } },
]);
