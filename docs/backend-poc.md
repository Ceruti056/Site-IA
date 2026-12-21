# Etapa 1.7 — PoC do backend externo em TypeScript

Referência de partida: commit `4283f2a1345f64d629cbbaf49622ee42f54e4b6a` da branch `feat/foundation`. Esta prova de conceito não é a implementação definitiva de contas/favoritos e não deve ser publicada.

## Escopo implementado

- Edge Function experimental `supabase/functions/gavenx-poc/`, escrita com APIs Web e TypeScript/Deno, sem dependência de runtime Next.js. `index.ts` exige habilitação explícita, origem sintética HTTPS `frontend.gavenx.test`, modo de cookie e configuração do projeto; sem essas variáveis, falha fechada. Não contém IDs de projetos, chaves, credenciais reais ou valores de implantação.
- Dois cookies host-only `__Host-`, HttpOnly, Secure, Path=/, sem Domain. Modo Strict representa API e frontend do mesmo site; None é apenas para o experimento cross-site. Os tokens ficam nos cookies da API, nunca em JSON, localStorage, sessionStorage ou JavaScript do frontend.
- CORS restrito a uma origem exata e credenciais; preflight com métodos/headers limitados. Toda mutação exige origem válida, header não simples e JSON limitado a 2 KiB; GET não muta. Erros genéricos; cache desativado; nenhum log de token.
- Rota experimental: POST /login, GET /session, POST /refresh, POST /logout, GET /record?id=UUID e GET /admin. Login aceita exclusivamente endereços sintéticos `poc-*@example.invalid`; não cadastra contas nem envia e-mail. Verifica o JWT no Auth antes de usar claims e confere ID, sessão, expiração, issuer, audiência, role e AAL. Sessão precisa também de marcador PostgreSQL válido. Server-side emite e revoga marcadores; o acesso permanece limitado mesmo durante validade residual do JWT. Renovação não recria marcador revogado. A duração máxima do marcador é uma hora; definição definitiva de TTL, concorrência de refresh, limpeza e revogação externa ainda exige homologação.
- `verify_jwt=false` exclusivamente na Edge Function do experimento, porque o navegador não fornece bearer acessível ao JS; o handler exige autenticação própria nas rotas privadas. Não executar mutação privada sem essa validação. A camada de gateway hospedada ainda precisa ser testada.
- `supabase/poc/rls.sql` é uma **fixture de SQL**, não migração de produção: tabelas mínimas de sessões, registros e membresia admin. Usuário não possui grants de escrita, anon não possui acesso a dados. Políticas SELECT exigem proprietário, sessão da própria identidade não expirada, e AAL2 para membresia administrativa. Contexto de usuário nas leituras do PostgREST; service role somente para registrar/remover os marcadores. O SQL não cria ou manipula usuários/Auth e não será aplicado fora de ambiente de testes exclusivo.
- O frontend Next.js e o build permanecem inalterados. Não há link público, formulário de login ou dependência do PoC no site.

## Reproduzir e interpretar

```bash
npm ci
npm audit --audit-level=moderate
npm run check
npx playwright install chromium
npm run test:e2e
npm run test:poc:browser
deno check supabase/functions/gavenx-poc/index.ts
```

O último comando requer Deno (verificado em 2.9.9). `test:poc:browser` requer OpenSSL disponível na linha de comando. O teste cria certificado temporário autoassinado somente em loopback, resolve os nomes .test para 127.0.0.1 no próprio navegador e usa exceção de certificado exclusivamente nesse contexto local. Não altera DNS, não acessa API externa, não desativa validação TLS de nenhum serviço real. O CI roda as regressões e a PoC local, sem deploy.

Vitest inclui 7 cenários unitários do handler, 2 testes de contrato de comunicação com serviços Supabase (HTTP e claims simulados), e 1 teste de políticas SQL usando PostgreSQL local em WASM/PGlite 0.6.3. Este último executa RLS e grants **reais no PostgreSQL local** com funções Auth/JWT emuladas, não valida assinatura de JWT no Supabase. Dados fictícios e descartáveis em memória. Cobertura V8 da etapa 1.6 ainda mede somente o módulo editorial, não o backend.

Chromium verifica três cenários reais de navegador com Auth simulado:

| Origem do frontend | Origem da API | Cookies terceiros | Resultado esperado/observado local |
|---|---|---|---|
| frontend.gavenx.test | api.gavenx.test | Bloqueados | Sessão HTTP 200, login/refresh/logout funcionam com Strict |
| frontend.gavenx.test | api.external.test | Permitidos | Sessão HTTP 200 com None |
| frontend.gavenx.test | api.external.test | Bloqueados | Login HTTP 200, sessão HTTP 401 (cookie ausente), mesmo com None |

No browser, Set-Cookie não fica legível por JS; cookies HttpOnly/Secure/host-only, rotação, remoção no logout e ausência de storage foram verificados. A rota de sessão só recebeu cookies nos cenários permitidos. Isso comprova a limitação **de política do navegador**, não o comportamento do gateway hospedado. Não é homologação de outros navegadores/ambientes.

## Critérios eliminatórios da arquitetura (status)

| Critério | Evidência local e pendência |
|---|---|
| Sessão | Cookie, renovação, logout, replay rejeitado e bloqueio de terceiros demonstrados; falta testar headers e cookies no gateway hospedado com Supabase Auth de verdade. |
| CORS / CSRF | Preflight, origem não autorizada, JSON e headers de mutação verificados em teste local. Falta validar gateway e domínio definitivo. |
| Auth | Handler e contrato REST testados com fixture; falta validar JWT assinado, refresh e revogação no serviço real, incluindo sessões terminadas externamente. Não tratar a PoC como autenticação de produção. |
| Permissões / MFA | RLS e grants executados em PostgreSQL local, propriedade e AAL1/AAL2 verificados; falta criar fixtures Auth reais, enrolar fator TOTP, verificar claims autênticas e chamadas diretas ao Data API hospedado. |
| Dados | UUID estrito, corpo limitado, queries PostgREST com parâmetros, privilégio mínimo e erros genéricos; sem dados reais. Rate limit, alertas, paginação de listas e concorrência ficam pendentes. |
| E-mail | Avaliação documental: Auth pode utilizar SMTP customizado Brevo; Edge Functions não podem abrir portas 25/587. Integração e envio não foram configurados. |
| Plano / ambiente | Domínio personalizado do Supabase é adicional pago (US$10/mês conforme documentação consultada em 21/12/2026, além do plano pago e de uso/compute). URL padrão supabase.co é cross-site com gavenx.com; não depender de cookies de terceiros. Sem contratação, DNS ou projeto real alterado. |
| Deploy / rollback | Contrato é isolado e testado em CI local; falta testar implantação, compatibilidade e restauração de versão em projeto exclusivo. |

## Decisão técnica provisória

**Edge Functions é candidata condicional, não aprovada para produção nesta etapa.** Para manter a decisão de cookies HttpOnly/Secure e cliente estático, a API precisa estar no mesmo site (por exemplo, api.gavenx.com e gavenx.com, ambos HTTPS). No domínio padrão do Supabase, a sessão baseada em cookies cross-site não é confiável quando terceiros são bloqueados. Não resolver expondo tokens à aplicação frontend. Avaliar opção de domínio personalizado pago, ou outro runtime TypeScript com subdomínio próprio e Supabase Auth independente, sem decidir nem contratar até a autorização do proprietário.

O conector disponível não permitiu confirmar acesso à organização pessoal alternativa indicada pelo proprietário. Nenhum ambiente Supabase foi alterado, nenhum projeto novo criado, nenhuma tabela remota criada. Ao confirmar acesso e custo zero para um projeto exclusivo:
1. Confirmar identidade do projeto/ambiente e ausência de dados reais antes de qualquer mutação.
2. Preparar fixture SQL, usuários sintéticos exclusivamente via Auth Admin em ambiente isolado sem envio de e-mail, e testar MFA TOTP. Não gravar credenciais/test tokens no Git.
3. Configurar `GAVENX_POC_ENABLED=true`, `GAVENX_POC_ALLOWED_ORIGIN=https://frontend.gavenx.test:<PORTA-LOCAL>`, `GAVENX_POC_COOKIE_MODE=None` somente para teste cross-site e `GAVENX_POC_JWT_ISSUER` conforme URL/claims reais do projeto. As variáveis Supabase são disponibilizadas ao runtime, nunca ao frontend. Não publicar para origem de produção.
4. Testar a função real, RLS via Data API com JWTs autênticos, revogação, MFA, browser com restrições de cookies e compatibilidade/rollback. Registrar evidência e decidir runtime com o proprietário. Limpeza do projeto/fixtures exigirá confirmação.

Referências oficiais verificadas: https://supabase.com/changelog.md, https://supabase.com/docs/guides/functions/auth-headers, https://supabase.com/docs/guides/functions/cors, https://supabase.com/docs/guides/functions/limits, https://supabase.com/docs/guides/auth/sessions, https://supabase.com/docs/guides/auth/auth-mfa, https://supabase.com/docs/guides/platform/custom-domains e https://supabase.com/docs/guides/platform/manage-your-usage/custom-domains.
