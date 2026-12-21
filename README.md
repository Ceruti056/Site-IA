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

Projeto em fase de fundação. Ainda não há aplicação executável, banco de produção configurado nem site publicado por este repositório.

O desenvolvimento será realizado em branches isoladas, com testes, documentação e revisão antes de merge ou publicação. A branch `feat/foundation` receberá a preparação técnica inicial.

## Segurança

Nunca armazenar credenciais, dados pessoais ou tokens neste repositório. Configurações sensíveis deverão permanecer nos ambientes protegidos correspondentes.
