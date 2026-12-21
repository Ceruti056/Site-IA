# Etapa 1.6 — Testes automatizados e integração contínua

Referência: commit `a12d32a4de100c379ec3ceeb12846fda76db343f` de `feat/foundation` (etapa 1.5). Sem merge, deploy ou alterações em serviços externos.

## Como executar

Node 24.24.0 e npm 11.21.3, conforme a base do projeto:

```bash
npm ci
npm audit --audit-level=moderate
npm run check
npx playwright install chromium
npm run test:e2e
```

- `npm run test:unit`: Vitest 5.1.2, seis testes de conteúdo e uma verificação da configuração do CI. Cobertura V8 de `src/lib/content/**/*.ts` (não do portal inteiro); mínimo inicial de 80% em linhas, instruções, funções e branches.
- `npm run test:integration`: dez regressões de fundação e conteúdo exportado; requer build prévio. `test:foundation` e `test:content` foram preservados como comandos de regressão.
- `npm run check`: lint, typecheck, unitários/cobertura, exportação e integração, nesta ordem.
- `npm run test:e2e`: Playwright 1.66.1 roda o export em Chromium, 360/390/768/1440 px, duas verificações por viewport, sem retries. Inicia `scripts/serve-static.mjs` automaticamente (127.0.0.1:8097, apenas GET/HEAD e arquivos dentro de out/; respostas 404 reais). Não é servidor de produção. Para depuração, `npm run preview` inicia o servidor sozinho, devendo ser encerrado antes dos E2E.
- `GAVENX_CHROMIUM_PATH` permite indicar Chromium local compatível quando necessário. O CI instala o navegador correspondente à versão Playwright.
- Relatórios locais: `coverage/`, `playwright-report/`, `test-results/` (traces e capturas em falhas); todos fora do Git.

## Pipeline

`.github/workflows/ci.yml` dispara em pushes de branches, PRs para main e disparo manual (quando disponível no GitHub). Job Ubuntu, token somente leitura, checkout sem persistência de credenciais e histórico completo; sem `pull_request_target`, credenciais de produção, alterações de branch ou deploy. Actions fixadas por SHA, Gitleaks 8.30.1 baixado de release oficial com hash SHA-256 verificado. Gitleaks examina o histórico local do checkout com saída redigida. A auditoria npm bloqueia vulnerabilidades moderadas ou superiores; revisar também as baixas quando houver. Falhas interrompem a validação. Somente após aprovar as verificações o export `out/` é armazenado como artefato, e os relatórios são guardados quando disponíveis, por sete dias. Artefatos são para validação, não publicação. Repositório público: apenas fixtures fictícias.

## Evidências locais

- Teste da configuração do CI escrito antes do workflow: falhou com ENOENT esperado. Depois da implementação, 7 unitários + 10 integrações aprovados, preservando os 16 testes originais. Build estático aprovado.
- Cobertura V8 do módulo de conteúdo: linhas 93,25%, instruções 83,76%, funções 91,66%, branches 81,65%.
- Navegador: 8/8 E2E aprovados no Chromium 158.0.8127.0 disponível localmente, em quatro viewports. Contraste mínimo dos pares testados: home 5,15:1; artigo 4,81:1. Testes abrangem navegação, foco, menu, metadados, rascunho não exportado, 404, recarga, tabelas e ausência de requisições externas e overflow de página. Não representa certificação integral de acessibilidade.
- Instalação limpa, lint, TypeScript e npm audit aprovados; zero vulnerabilidades conhecidas detectadas na consulta realizada.
- Gitleaks 8.30.1: binário verificado pelo SHA-256 da release, sem vazamentos detectados na árvore candidata e no export local. A tentativa de clonar o histórico via HTTPS encontrou problema de certificado no ambiente local; não desabilitamos a verificação TLS. A varredura de histórico completo permanece para o runner do GitHub.
- Validação remota: consultar a aba Actions e o commit correspondente, não presumir execução apenas porque o YAML existe. O histórico do Git no runner e os artefatos só estarão comprovados após a execução no GitHub.

## Limitações e próxima etapa

Chromium desktop com viewports simulados; não implica teste em dispositivo físico, Safari, Firefox ou leitor de tela. Homologação protegida, TLS, cabeçalhos na HostGator, SEO de produção e controles do backend ainda pendentes. Varredura e auditoria automatizadas não garantem ausência de vulnerabilidades. Não modificar permissões de branch, serviços, banco ou hospedagem nesta etapa. A PoC de backend isolado (1.7) exige autorização específica.

Referências oficiais: https://vitest.dev/guide/coverage.html, https://playwright.dev/docs/ci, https://docs.github.com/actions, https://github.com/gitleaks/gitleaks .
