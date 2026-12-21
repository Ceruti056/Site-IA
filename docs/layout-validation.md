# Etapa 1.4 — Layout e navegação

Referência: etapa 1.3, commit `a5a7e4a4c5b70b84e1f3c3235b88746a6902d0b1` em `feat/foundation`.

## Escopo

- Cabeçalho e rodapé compartilhados, marca tipográfica provisória, navegação centralizada em `src/config/navigation.ts`.
- Página de fundação em português com seção inicial, apresentação editorial e seção sobre o portal. Os destinos Início, Blog, Guias, Reviews, Comparativos e Sobre são âncoras existentes. Não são páginas de artigos nem categorias aprovadas. Não há conteúdo ou reviews apresentados como publicados.
- Menu em telas abaixo de 992px, com botão de abertura/fechamento, `aria-expanded`, `aria-controls`, Escape, foco visível, fechamento ao selecionar item/sair do menu e link de salto para o conteúdo. Links nativos de fragmento evitam depender do roteador e funcionam também a partir de 404.
- Paleta original preservada; tons auxiliares definidos para legibilidade. Ilustração abstrata original em CSS, sem fontes ou imagens externas. Não é logotipo definitivo.
- Exportação estática e noindex/nofollow mantidos. Nenhum serviço externo, domínio, banco, usuário, autenticação, favorito, campanha, anúncio, rastreador, newsletter ou operação de publicação foi criado.

## Reproduzir

```bash
npm ci
npm run check
python3 -m http.server 8097 --bind 127.0.0.1 --directory out
```

Em outro terminal, com Playwright e Chromium disponíveis (ferramentas de teste em ambiente isolado até a etapa 1.6):

```bash
PLAYWRIGHT_MODULE=/caminho/absoluto/para/playwright/index.js \
GAVENX_CHROMIUM_PATH=/caminho/para/chromium \
node tests/layout.browser.mjs
```

Se disponíveis na instalação local de Playwright, omita as duas variáveis. Opcionalmente use `GAVENX_SCREENSHOTS` para gerar capturas locais. O roteiro verifica que não há requisições HTTP a serviços externos durante o teste; o servidor é local e serve somente `out/`. O roteiro não instala dependências nem é executado automaticamente no CI.

## Evidências da etapa 1.4

- Antes da implementação, os dois novos testes da fundação falharam como esperado (5/7).
- Após implementação: lint, typecheck, build estático e 7/7 testes da fundação aprovados.
- O Chromium convencional não estava instalado; na etapa 1.3 o download pelo CDN retornou 403. Na 1.4 foi utilizado temporariamente o Chromium 158.0.8127.0, distribuído pelo pacote @sparticuz/chromium 158.0.1, fora do projeto. Playwright do ambiente foi utilizado sem modificar o lockfile.
- O primeiro teste de navegação encontrou falha de retorno ao início pelo rodapé; a correção usa links HTML nativos. A regressão cobre seis destinos, CTA, rodapé, retorno da página 404, teclado (Tab, Enter, Escape), presença de landmarks e foco, contraste das combinações de texto verificadas, fonte de corpo, texto longo, ausência de overflow/erros de console/rede e de requisições externas.
- Capturas de tela verificadas em 360, 390, 768 e 1440px; contraste mínimo das combinações testadas: 5,15:1. Verificação direcionada, não é certificação integral WCAG.

## Pendências para as próximas etapas

- Conteúdo MDX (1.5), testes formais Vitest/Playwright e CI (1.6); teste de tabelas de artigos na etapa de modelos/conteúdo.
- Validar Safari/Firefox, leitores de tela, textos e tabelas de artigos e configurações reais de hospedagem.
- RLS, MFA, sessões e demais controles backend; TLS, cabeçalhos de segurança, homologação protegida e configurações do painel; nenhuma afirmação de que a produção está segura. O controle de pagamentos não se aplica ao MVP. Auditoria de dependências não substitui auditoria completa, varredura de segredos ou CI.

Nenhum merge e nenhum deploy nesta etapa.
