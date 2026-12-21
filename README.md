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

Projeto em fase de fundação. A base estática está na branch `feat/foundation`. A interface inicial é apenas uma página de verificação técnica, ainda não é o portal completo. Nenhum site foi publicado por este repositório nem há banco de produção configurado.

O desenvolvimento será realizado em branches isoladas, com testes, documentação e revisão antes de merge ou publicação. A branch `feat/foundation` receberá a preparação técnica inicial.

## Desenvolvimento local

Use Node.js 24.x (versão de referência indicada em `.nvmrc`) e npm 11.21.3:

```bash
npm ci
npm run dev
```

Para validar a fundação e gerar os arquivos estáticos:

```bash
npm run check
```

O build de exportação estática gera o diretório `out/`, destinado futuramente ao document root do domínio na HostGator. Para inspecioná-lo sem depender do runtime Next.js, sirva esse diretório com um servidor HTTP estático local. O módulo de autenticação, o backend e o conteúdo MDX serão implementados nas fases autorizadas.

A página de fundação usa metadados `noindex, nofollow`. Não publicar este artefato; a homologação exigirá controle de acesso separado.

## Segurança

Nunca armazenar credenciais, dados pessoais ou tokens neste repositório. Configurações sensíveis deverão permanecer nos ambientes protegidos correspondentes.
