import { test } from "@playwright/test";
import { validateLayout } from "../layout.browser.mjs";
import { validateContent } from "../content.browser.mjs";

test("home: responsividade, navegação, teclado e contraste", async ({ page, baseURL }) => {
  await validateLayout(page, page.viewportSize().width, baseURL);
});

test("artigo: leitura, tabela, metadados, 404 e segurança do export", async ({ page, baseURL }) => {
  await validateContent(page, page.viewportSize().width, baseURL);
});
