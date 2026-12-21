# Etapa 1.5 — Conteúdo Markdown/MDX

Referência de partida: merge do PR #1, `67255218fa485e79422b976a11ee344716fe7caa` (mesma árvore da etapa 1.4). Implementação isolada, sem merge, sem publicação e sem serviços externos.

## Estrutura e metadados

O catálogo lê arquivos `.md` e `.mdx` versionados na pasta `content/pt-BR/artigos/`, em build time. O nome do arquivo corresponde ao slug. O ID UUID é independente do slug, permanece estável e servirá futuramente ao catálogo/favoritos. Locale: pt-BR. O campo categoria recebe um slug; não define ainda a taxonomia editorial definitiva.

Exemplo fictício:
```yaml
---
id: "9d550c8b-d07b-4c68-988f-31224a7a3cf7"
locale: "pt-BR"
slug: "exemplo-de-fundacao"
title: "Como será a leitura dos artigos no Gavenx"
description: "Demonstração técnica fictícia de um artigo em MDX."
author: "Equipe Gavenx (exemplo)"
reviewer: null
category: "fundacao"
type: "guia"
status: "exemplo"
publishedAt: null
updatedAt: "2026-12-21"
sources: []
---
```

- `status: rascunho`: excluído das rotas de exportação e do sitemap. O arquivo de teste não contém dados reais; como o repositório é público, nunca coloque rascunhos confidenciais nele.
- `status: exemplo`: exclusivamente o slug reservado `exemplo-de-fundacao`, que gera uma demonstração marcada como não publicada, noindex/nofollow. Não pode ser promovido a publicado.
- `status: publicado`: previsto para conteúdo revisado em etapas futuras. Requer data de publicação, revisor e ao menos uma fonte HTTPS. Atualmente não existe nenhum artigo real neste estado; o campo é um estado editorial, não autorização de deploy. Para publicação efetiva, revisar fontes, direitos, dados comerciais, evidência, conteúdo e aprovação humana.
- Datas no formato YYYY-MM-DD, datas reais, atualização não anterior à publicação. Slugs e UUIDs únicos, campos obrigatórios e sem extras. Limites: 96 KiB por arquivo, 500 artigos, 30 fontes. Erros de metadados interrompem o build.

## Renderização e segurança

`src/lib/content/articles.ts` usa YAML e Zod para metadados, unified/remark para parse de Markdown e MDX e rehype-sanitize para permitir somente HTML seguro. A pipeline não avalia MDX como JavaScript. O componente MDX permitido nesta etapa é `<Nota>` (isolado em bloco, sem atributos), convertido para um bloco de destaque estático. GFM inclui tabelas, listas e formatação; links HTTPS e caminhos internos são validados. Footnotes, imagens, HTML bruto, import/export, expressões, componentes arbitrários, atributos e H1 no corpo são rejeitados. Código em cercas permanece texto escapado. Novos componentes/imagens exigem avaliação em etapa própria.

O modelo de página mantém um H1 gerado pelo título, metadados de descrição/Open Graph/noindex, autor e datas. Fontes são exibidas quando fornecidas. As tabelas possuem região de rolagem horizontal focável; a página não transborda. Nenhum código de anúncio, newsletter, analytics, rede externa, autenticação ou integração foi adicionado.

`generateStaticParams` enumera apenas estados exportáveis; não há rota de rascunho. O site inteiro ainda tem `noindex, nofollow`; `robots.txt` bloqueia rastreio e `sitemap.xml` é um artefato de fundação vazio, não destinado a submissão. A indexação efetiva será habilitada em etapa aprovada; canonical, dados estruturados reais e sitemap completo de produção são pendentes. O exemplo é acessível localmente via link explícito na home e não deve ser hospedado publicamente; retirar ou isolar a fixture antes da publicação. Deve haver pelo menos uma rota de artigo na exportação enquanto `/artigos/[slug]` existir.

## Reproduzir

```bash
npm ci
npm run check
npm audit
python3 -m http.server 8097 --bind 127.0.0.1 --directory out
```

Em outro terminal, com Playwright e Chromium disponíveis:
```bash
PLAYWRIGHT_MODULE=/caminho/absoluto/playwright/index.js \
GAVENX_CHROMIUM_PATH=/caminho/para/chromium \
node tests/layout.browser.mjs

PLAYWRIGHT_MODULE=/caminho/absoluto/playwright/index.js \
GAVENX_CHROMIUM_PATH=/caminho/para/chromium \
node tests/content.browser.mjs
```

Use as variáveis apenas se necessárias. Playwright formal, Vitest e GitHub Actions permanecem na etapa 1.6. O roteiro de conteúdo verifica quatro viewports, metadata, rotas, resposta 404 para rascunho e desconhecido, recarga direta, nota, tabela com rolagem pelo teclado, contraste de combinações selecionadas e ausência de overflow/erros/requisições externas. A regressão estática verifica todos os arquivos de `out/` contra marcadores fictícios de rascunho.

## Evidências observadas

- Teste inicial de conteúdo falhou antes da implementação (módulo ainda inexistente). Uma verificação posteriormente encontrou a codificação hexadecimal de caracteres HTML; o teste passou a aceitar as representações de escape equivalentes, mantendo a exigência de ausência de uma tag script.
- Instalação limpa com `npm ci`, lint, typecheck e build estático aprovados. Regressão anterior preservada: 7 testes; conteúdo: 6 unitários + 3 verificações dos artefatos = 9. Total: 16/16.
- Rota de demonstração gerada, sitemap sem URLs, robots bloqueando rastreio. Rascunho e rota desconhecida retornaram 404 no servidor local (nenhum arquivo do rascunho em out/). Varredura de todos os artefatos verificou slug, título e marcador de corpo fictícios, inclusive payloads.
- Chromium 158.0.8127.0: home e artigo aprovados em 360, 390, 768 e 1440 px; rolagem horizontal restrita à tabela em mobile; foco e teclado; sem erros de página/console/rede. Capturas inspecionadas. Contraste mínimo dos pares testados: 4,81:1 no artigo e 5,15:1 na home.
- `npm audit`: zero vulnerabilidades conhecidas detectadas nesta execução. Node emite aviso não impeditivo de detecção de módulo ES ao importar TypeScript no teste nativo; npm emite aviso de configuração de proxy do ambiente. Nenhum erro de lint.
- Pendentes: testes formais no CI, varredura de segredos, navegadores adicionais/leitores de tela, revisão editorial, SEO completo e homologação de hospedagem. Controles de autenticação, banco, TLS, cookies, headers, rate limit e alertas permanecem fora do escopo desta etapa. Pagamentos não se aplicam ao MVP.
