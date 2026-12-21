# Gavenx

Portal de conteúdo em português sobre ferramentas de inteligência artificial, tutoriais, guias, avaliações e comparativos.

## Objetivo

Oferecer conteúdo original, útil e revisado para profissionais, estudantes e pequenas empresas. O MVP prevê leitura pública, contas de usuários, favoritos, newsletter com confirmação, SEO e estrutura de monetização por anúncios e afiliados.

## Stack aprovada

- Next.js (App Router) com TypeScript, Tailwind CSS e exportação estática;
- Markdown/MDX versionado no Git;
- HostGator Plano M para a publicação estática;
- Backend externo em TypeScript, com Supabase Edge Functions como candidata a uma prova de conceito;
- Supabase PostgreSQL e Auth;
- Brevo para e-mails e newsletter.

## Situação

Projeto em fase de fundação. A base estática está na branch `feat/foundation`. A interface de fundação possui um cabeçalho, menu responsivo, página editorial e rodapé. A navegação leva às seções da fundação e a um artigo fictício de demonstração. A leitura estática de Markdown/MDX está implementada; não há artigos reais publicados, páginas de categoria, conta ou newsletter. Nenhum site foi publicado por este repositório nem há banco de produção configurado.

O desenvolvimento será realizado em branches isoladas, com testes, documentação e revisão antes de merge ou publicação. A branch `feat/foundation` receberá a preparação técnica inicial.

## Desenvolvimento local

Use Node.js 24.x (versão de referência indicada em `.nvmrc`) e npm 11.21.3:

```bash
npm ci
npm run dev
```

Para validar a fundação, gerar o export estático e executar os testes de navegador:

```bash
npm run check
npx playwright install chromium
npm run test:e2e
```

O build de exportação estática gera o diretório `out/`, destinado futuramente ao document root do domínio na HostGator. Para inspecioná-lo sem depender do runtime Next.js, execute `npm run preview` (servidor de teste local em http://127.0.0.1:8097/). O Playwright inicia e encerra o servidor automaticamente; não execute preview em paralelo com os E2E. O módulo de autenticação e o backend serão implementados nas fases autorizadas.

A página de fundação usa metadados `noindex, nofollow`. Não publicar este artefato; a homologação exigirá controle de acesso separado.

## Conteúdo Markdown/MDX

Os arquivos ficam em `content/pt-BR/artigos/` e têm metadados YAML validados antes da exportação. O único artigo de demonstração está em `/artigos/exemplo-de-fundacao/`; rascunhos não geram páginas. Nenhuma rota é indexável na fundação. Consulte [docs/content-validation.md](docs/content-validation.md) para formato, segurança, testes, exemplos e regras editoriais.

## Validação visual

O Playwright executa a home e o artigo no Chromium em 360, 390, 768 e 1440 px. O Vitest valida unidades e arquivos estáticos. O workflow em `.github/workflows/ci.yml` valida pushes e pull requests para main, faz auditoria de dependências e varredura de segredos, e guarda artefatos de build e relatórios durante sete dias, sem publicação automática. Consulte [docs/ci-validation.md](docs/ci-validation.md) para os comandos, evidências e limitações.

## Backend experimental

A PoC TypeScript/Deno em `supabase/functions/gavenx-poc/` não integra o frontend e não é uma API de produção. Testes locais de sessão, origens HTTPS e RLS estão em [docs/backend-poc.md](docs/backend-poc.md). Execute `npm run test:poc:browser` (Chromium e OpenSSL). Validação hospedada e decisão definitiva do runtime ainda pendentes. Não aplicar a fixture SQL nem implantar a função em projeto real.

## Segurança

Nunca armazenar credenciais, dados pessoais ou tokens neste repositório. Configurações sensíveis deverão permanecer nos ambientes protegidos correspondentes.
