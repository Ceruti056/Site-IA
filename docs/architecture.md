# Gavenx — Arquitetura e fundação técnica

Decisões consolidadas em 21/12/2026. Este documento registra as definições aprovadas do Gavenx; AGENTS.md contém as regras operacionais obrigatórias. Propostas de esquema e runtime são condicionadas à validação técnica e aprovação de sua etapa.

## 1. Decisões aprovadas

- HostGator compartilhada, Plano M confirmado pelo proprietário; gavenx.com (pt-BR); gavenx.online reservado para versão inglesa futura.
- O desenvolvimento ocorre em branches isoladas e sob aprovação do proprietário do repositório.
- Next.js App Router, TypeScript, Tailwind CSS e exportação estática; Node.js apenas no desenvolvimento/build, não como processo permanente na HostGator.
- Artigos Markdown/MDX versionados no Git, sem CMS editorial no MVP.
- Backend externo em TypeScript; Supabase Edge Functions é a primeira opção para avaliação, não uma contratação definitiva.
- Supabase PostgreSQL e Supabase Auth; Brevo para e-mails.
- Cadastro de visitantes e administradores, confirmação, login, logout, recuperação/troca de senha, perfil, favoritos e 2FA obrigatório para administradores.
- Leitura pública sem conta; newsletter independente com double opt-in.
- AdSense, afiliados, SEO, privacidade, acessibilidade e testes conforme prompt mestre.
- Sem e-commerce, cobrança, assinatura, tradução publicada ou publicação automatizada no MVP.

## 2. Responsabilidades

| Camada | Responsabilidade |
|---|---|
| GitHub / Antigravity | Código, conteúdo, revisão, testes, CI |
| Next.js estático | HTML, CSS, JS, páginas públicas, interface de conta e favoritos |
| HostGator (Plano M) | Servir artefatos estáticos, domínio principal, TLS, cPanel e configuração web compatível |
| Backend TypeScript | Sessões, autorização, validação, CSRF, rate limit, API e integrações |
| Supabase Auth | Identidade, senhas com hash, confirmação, recuperação, MFA, tokens |
| PostgreSQL | Perfil, catálogo mínimo dos artigos, favoritos, consentimentos |
| Brevo | SMTP do Supabase Auth e API HTTPS para e-mails adicionais/newsletter |
| n8n | Automação futura após aprovação |

A área de conta e administração pode ser HTML/JS estático, mas sua existência não concede acesso a dados. A autorização é aplicada a cada operação da API e no banco. Não incorporar dados pessoais ou segredos ao build, JS público, URL, sitemap ou páginas pré-geradas.

### HostGator Plano M e exportação estática

O Plano M é hospedagem compartilhada com cPanel, SSL e suporte a domínios/subdomínios. Ao homologar, conferir os recursos efetivamente ativos no painel do proprietário. Como não há runtime Node.js compatível na hospedagem compartilhada, manter o Node.js restrito ao ambiente de desenvolvimento/build e publicar o conteúdo de out/ no document root correto do domínio. O banco e o backend dinâmico ficam externos; não será necessário usar o MySQL da HostGator. Não configurar domínio, DNS, cPanel ou upload até autorização.

Configurar output: 'export' e gerar out/. Enumerar rotas de artigos/categorias no build com generateStaticParams. Gerar sitemap, robots, canonical, metadata, HTML dos artigos. Otimizar imagens previamente ou usar loader compatível. Verificar barras finais, redirects, erros e cabeçalhos no ambiente de homologação da HostGator. Não usar recursos que exijam o runtime Next.js, como Server Actions, handlers dinâmicos, cookies de servidor, ISR, proxy ou otimização de imagens do runtime. Todo recurso dinâmico passa pelo backend.

## 3. Prova de conceito do backend (validação local; homologação remota pendente)

Candidata: Supabase Edge Functions em TypeScript/Deno; API em subdomínio próprio, por exemplo api.gavenx.com. Domínio personalizado Supabase requer plano pago e adicional. Não contratar nem alterar DNS durante a preparação.

Critérios eliminatórios:
1. Sessão: API cria cookie host-only HttpOnly, Secure, SameSite adequado, sem tokens disponíveis ao JavaScript. Confirmar Set-Cookie, credentials, renovação, logout, revogação e comportamento em navegadores com restrições de cookies de terceiros.
2. CORS: permitir somente origens autorizadas (staging e produção separadas), com credenciais e OPTIONS corretos. Nunca wildcard com credenciais. Validar origem e proteção CSRF para mutações.
3. Auth: validar identidade e sessão em todas as operações privadas. Não confiar em user_id ou role do navegador. Se usar cookie em vez do Authorization do gateway, comprovar que a função é alcançável e que as verificações da aplicação ocorrem antes de qualquer operação sensível. Não desabilitar proteção sem equivalente demonstrado.
4. Permissões: MFA de admin verificada na API e políticas de dados; usuário A não acessa dados B, inclusive por chamada direta.
5. Dados: validar entradas, limitar tamanho/paginação, queries parametrizadas, privilégio mínimo, sem chaves privilegiadas no browser.
6. E-mail: Supabase Auth utiliza SMTP customizado Brevo. Edge Functions não tentam SMTP nas portas 25/587, bloqueadas; outros envios utilizam API HTTPS exclusivamente no servidor.
7. Plano e ambiente: avaliar custo, domínio, limites e possibilidade de integração; usar somente projeto isolado e dados fictícios, após autorização.
8. Deploy: testar compatibilidade entre versões do site e da API e rollback.

A etapa 1.7 tem uma PoC local isolada, incluindo RLS PostgreSQL com Auth emulado e teste de cookies em Chromium: sessão same-site funciona sob bloqueio de cookies de terceiros; cross-site no domínio incongruente falha. O runtime é candidato condicional; a verificação real do gateway, Supabase Auth, MFA e rollback continua pendente. Consulte [backend-poc.md](backend-poc.md) para evidências e limitações. Nenhum projeto real foi modificado.

Se a candidata não atender os critérios de sessão/segurança, manter o backend externo em TypeScript e recomendar outro runtime compatível com subdomínio e cookies protegidos. Supabase Auth independe do runtime do backend.

## 4. Modelo de dados proposto (nenhum SQL executado)

| Entidade | Campos conceituais | Restrições |
|---|---|---|
| auth.users | Identidade gerenciada pelo Supabase Auth | Não duplicar senhas ou tokens |
| profiles | user_id, nome de exibição opcional, created_at, updated_at | PK/FK user_id; perfil próprio |
| article_catalog | article_id UUID estável, locale, slug, published, updated_at | Unicidade locale+slug; só metadados mínimos |
| favorites | user_id, article_id, created_at | PK composta user_id+article_id; FKs; propriedade do usuário |
| terms_acceptances | user_id, document_version, accepted_at | Aceite versionado e restrito |
| newsletter_subscriptions | email normalizado, status, consent_at, confirmed_at, unsubscribed_at, id Brevo se necessário | E-mail único; acesso backend; operações idempotentes |
| admin_memberships | user_id, status, granted_at | Concessão/revogação protegida |
| security_events | id, event_type, timestamp, identificador técnico mínimo, resultado | Acesso restrito, retenção definida; sem credenciais ou PII desnecessária |

MDX continua fonte de verdade editorial. O catálogo técnico contém IDs estáveis para integridade dos favoritos; não replica conteúdo. O ID não muda com o slug. Artigos despublicados ficam indisponíveis sem expor rascunhos. Testar sincronização do catálogo antes de publicação. Sessões e rate limiting podem exigir armazenamento privado adicional, conforme PoC.

### Controle de acesso

- Separar tabelas expostas e privadas; RLS e grants explícitos. Anon sem dados privados; authenticated conforme propriedade e finalidade.
- Favoritos: combinação única evita duplicatas concorrentes; usuário derivado da sessão, jamais livremente do payload. Índices para consultas e FKs.
- Alteração de perfil não pode modificar papel admin. Não usar user_metadata para autorização; verificar revogação e MFA, inclusive JWT possivelmente desatualizado.
- Chaves secret/service_role somente no servidor, em operações autorizadas que realmente exigem privilégio. Usar contexto do usuário e políticas de dados sempre que possível.
- Testar cada permissão SELECT, INSERT, UPDATE, DELETE, especialmente negativas (usuário A tentando acessar dados B).
- Exportação/exclusão devem considerar perfil, favoritos, consentimento, sessões e Brevo; retenção a validar profissionalmente.
- Projetos de teste e produção separados; nenhuma migração real sem autorização, backup, teste e rollback.

## 5. Rotas e contratos propostos

Públicas: /, /blog/, /artigos/[slug]/, /categorias/[slug]/, /reviews/, /comparativos/, /guias/, /sobre/, /contato/, /privacidade/, /termos/.

Conta: /cadastro/, /login/, /confirmar/, /recuperar-senha/, /redefinir-senha/, /minha-conta/, /favoritos/. Área /admin/ com interface protegida e funções administrativas que forem especificadas e aprovadas. Não é CMS nem concede permissão no GitHub.

API (nomes indicativos):
- POST /auth/register, /auth/login, /auth/logout, /auth/recover, /auth/reset, /auth/refresh.
- GET /session; GET/PATCH /profile.
- GET /favorites; PUT/DELETE /favorites/:articleId idempotentes.
- POST /newsletter/subscribe, /newsletter/confirm, /newsletter/unsubscribe conforme fluxo escolhido.
- Rotas administrativas somente após especificação de cada ação e verificação de MFA.

Não executar mutações via GET; páginas de confirmação devem realizar a operação apropriada após validação do fluxo do provedor. Não expor tokens ou informações privadas em erros e logs. Links de descadastro devem atender aos mecanismos de e-mail aplicáveis.

## 6. Estrutura proposta

    Site-IA/
    ├── AGENTS.md
    ├── CLAUDE.md
    ├── README.md
    ├── .gitignore
    ├── .env.example
    ├── .github/workflows/ci.yml
    ├── src/
    │   ├── app/                  # rotas estáticas e layouts
    │   ├── components/           # UI, layout, conta, conteúdo, monetização
    │   ├── config/               # locale, domínio, taxonomia
    │   ├── lib/                  # conteúdo, SEO, validação, cliente API
    │   └── styles/               # tokens e estilos
    ├── content/pt-BR/artigos/    # MDX com ID estável
    ├── public/
    ├── supabase/
    │   ├── functions/            # candidata, se PoC aprovada
    │   └── migrations/           # fase de banco, após aprovação
    ├── tests/
    │   ├── unit/
    │   ├── integration/
    │   └── e2e/
    └── docs/
        ├── architecture.md
        ├── security-checklist.md
        └── release-checklist.md

Não criar pastas vazias sem necessidade. Usar lockfile e versões estáveis compatíveis, fixadas no início da implementação.

## 7. Fase 1 — Fundação

| Passo | Entrega | Critério de aceite |
|---|---|---|
| 1.1 | Verificar escrita no GitHub e estado real | Repositório acessível e primeiro commit autorizado |
| 1.2 | Commit inicial no repositório vazio (README e regras mínimas), depois branch feat/foundation | Histórico e branch própria; nenhum segredo |
| 1.3 | Base Next.js/TypeScript/Tailwind estática, .env.example, lockfile, tokens | Lint, typecheck, build e out/ |
| 1.4 | Layout responsivo, cabeçalho, rodapé, navegação e página de fundação | Navegação validada em 360/390/768 px e desktop |
| 1.5 | Leitura MDX e artigo fictício, sem publicar | HTML, rota estática, metadata; rascunho fora do sitemap |
| 1.6 | Vitest, Playwright e CI GitHub Actions, sem deploy automático | Testes, regressão e artefatos de build verificáveis |
| 1.7 | PoC backend isolada, quando autorizada | Critérios da seção 3 com evidências e decisão de runtime |
| 1.8 | Relatório e PR para revisão | Arquivos, testes, resultados reais e pendências; aprovação antes de merge |

A Fase 1 não cadastra usuários reais, não envia marketing, não executa SQL em produção, não altera DNS e não publica site. Contas, favoritos e administração entram na próxima fase, após validação técnica e aprovação.

## 8. Estado de partida

O repositório foi inicializado com README.md na branch main. A branch feat/foundation deriva desse commit inicial. A fase 1.2 registra AGENTS.md, CLAUDE.md e esta documentação técnica, sem implementação de aplicação, alterações externas ou publicação. As etapas seguintes dependem de autorização e testes.

## 9. Requisitos de produto do MVP

### Produto, conteúdo e experiência

Páginas: Home, Blog, Categorias, Reviews, Comparativos, Guias, Sobre, Contato, Política de Privacidade e Termos de Uso; páginas de cadastro, login, confirmação, recuperação e conta quando aprovadas.

Categorias iniciais propostas para aprovação (3 a 5): ferramentas de IA, tutoriais, prompts, automações e comparativos. Não confunda categoria editorial com tipo de artigo. Defina uma taxonomia sem duplicação de páginas ou URLs concorrentes.

Tipos de artigo: tutorial, review, comparativo com tabela, guia completo e lista de ferramentas. Cada modelo deve admitir blocos de anúncio com espaço reservado, indicação de produto afiliado, CTA e newsletter sem comprometer a leitura.

Para cada artigo, incluir título, slug, descrição, autor/revisor, publicação e atualização, categoria, tipo, fontes verificáveis, evidências/testes quando aplicáveis, links internos e informações comerciais verificadas. Fornecer no final: posições sugeridas de anúncios, 3–5 possíveis tipos de produto/serviço afiliado, possível produto próprio e links internos recomendados. Marcar dados incertos, preço, comissão, disponibilidade, vínculo ou especificação com [VERIFICAR]. Não inventar experiência, review, notas, resultados, links, estoque ou preço. Assuntos técnicos, financeiros, jurídicos e de saúde necessitam revisão humana adequada. Cumprir licenças de imagens e fontes.

Planejamento dos 30 primeiros artigos: 15 informacionais, 5 tutoriais, 5 comparativos, 5 comerciais (classificação principal sem contagem dupla). Produzir individualmente, após pedido. Primeiras sementes: resumir textos com IA; ferramentas de IA para pequenas empresas; automatizar tarefas repetitivas; alternativas e comparações. Agrupar por assunto, buscar resolver problemas concretos e interligar páginas relevantes.

SEO: URLs estáveis e legíveis, título e descrição específicos, canonical, sitemap.xml apenas para URLs públicas indexáveis, robots.txt, Open Graph, Article e BreadcrumbList válidos; FAQ somente quando realmente pertinente, sem garantir rich results. Links internos relevantes, imagens otimizadas com dimensões/alt, boa performance, navegação e HTML semântico. Preparar Search Console e analytics; área de teste, rotas de autenticação e conteúdo rascunho não devem ser indexáveis; noindex não substitui autenticação. Testar metadados e sitemap. Não gerar páginas vazias para atrair busca.

Design mobile-first com tokens:
- primário #6D4AFF
- secundário #14112B
- destaque #22D3EE
- fundo #F7F6FF
- texto #15122B
Usar estética editorial moderna, legível e própria; não copiar interfaces proprietárias. Corpo >=16px, contrastes WCAG AA (4,5:1 para texto normal), foco visível, teclado, navegação acessível, controles confortáveis para toque, sem overflow horizontal. Ajustar combinações de cores quando necessário, documentando. Testar larguras 360, 390, 768 px e desktop, incluindo texto longo, tabela e estados de erro.

### Monetização e mensuração

- AdSense: espaços responsivos que reservam altura e evitam instabilidade visual; carregar scripts somente após consentimento conforme a política adotada e habilitar apenas com conta/configuração aprovada. Criar ads.txt sem ID inventado e preencher com valores reais do painel. Usar CMP certificada pelo Google e compatível com TCF onde exigida. Nunca simular cliques nem prometer aprovação.
- Afiliados: componente único com aviso visível de possível comissão, rel="sponsored noopener" e links reais administrados/configurados por idioma e programa. Não alterar destinos automaticamente sem validação. Separar publicidade de recomendação editorial.
- Newsletter: formulário independente, aceite específico e double opt-in com confirmação real, status de inscrição, descadastro em todo envio de marketing e respeito à revogação. Não inscrever usuário por criar conta. Não importar contatos reais para testes.
- Analytics: somente após consentimento; medir aquisição orgânica, desempenho, cliques em afiliados, inscrição confirmada e taxa de conversão sem colocar dados pessoais em URLs/eventos.
- Futuro: bibliotecas de prompts, treinamentos, diretório/avaliador de ferramentas, cursos, assinaturas e oportunidades via Hotmart/Kiwify; não implementar agora.

### Contas, autenticação e e-mail

Funcionalidades aprovadas; implementar somente na etapa autorizada:
- Cadastro: e-mail, senha e aceite de termos versionados, ativação somente após confirmação.
- Confirmação e recuperação: links de uso único, expiração curta e invalidação após uso; alvo de 24h para confirmação e 30–60min para recuperação, confirmar capacidade de configuração do provedor. Use mecanismos do provedor; não duplique emissão ou armazene tokens brutos. E-mail de boas-vindas após ativação, idempotente.
- Login, logout, troca de senha, recuperação e renovação de sessões. Valide assinatura, expiração e permissões no servidor. Adote sessão com cookies HttpOnly, Secure e SameSite adequados em arquitetura server-only/BFF, ou documente limitações e proponha alternativa segura antes de implementar. Não exponha tokens/refresh token desnecessariamente ao JavaScript.
- Em cadastro, login e recuperação, use mensagem genérica em cada fluxo independentemente da existência do e-mail. Teste também código HTTP, redirecionamentos e diferenças de comportamento. Login válido deve autenticar normalmente.
- Armazenar senhas somente por hash mantido pelo provedor (bcrypt adequado ou Argon2id, conforme arquitetura aprovada). Exigir política forte, bloquear senhas comuns/vazadas; se proteção do provedor depender de plano, verificar e apresentar alternativa sem enviar a senha crua a terceiros. Reautenticação para ações sensíveis.
- Primeiro admin via processo seguro explícito, nunca credencial de fábrica. 2FA obrigatório e verificado em autorização no servidor e políticas de dados para rotas/ações administrativas. Não confiar em papéis fornecidos pelo navegador.
- Rate limit servidor/gateway e do provedor por IP e por identidade, prevenção de abuso e bloqueio temporário proporcional. Evitar depender de contadores voláteis em produção.

Brevo:
- Confirmar host/porta/TLS e credenciais no painel. Referência: smtp-relay.brevo.com, porta 587 STARTTLS, quando compatível.
- Segredos no servidor ou configuração segura do fornecedor, nunca no Git; .env.example somente nomes e valores fictícios. Exemplo: BREVO_SMTP_HOST, BREVO_SMTP_PORT, BREVO_SMTP_USER, BREVO_SMTP_KEY, MAIL_FROM. Se Supabase Auth usar SMTP customizado, não duplicar o envio.
- Centralizar integrações transacionais, templates pt-BR + texto simples; separar marketing de mensagens obrigatórias de conta. Logs sanitizados sem senhas, chaves, e-mails pessoais ou tokens. Falhas devem ser visíveis operacionalmente, sem expor detalhes ao usuário. Proteger contra envio abusivo.
- Ensinar configuração no Brevo e provedor DNS: conta, credencial SMTP, domínio remetente, registro de verificação e DKIM/DMARC; conferir SPF existente e instrução específica do provedor, evitando registros duplicados. Copiar valores reais do painel, não inventar registros DNS. Confirmar entrega e cabeçalhos em ambiente de teste antes de aprovar produção.

### Privacidade e LGPD

Redigir termos e política completos pt-BR para revisão profissional antes da publicação. Declarar serviços realmente usados, finalidades, dados coletados, retenção, direitos e contato; não inventar responsável ou endereço. Consentimento de anúncios e analytics com aceitar, recusar, granularidade e revogação; não disparar rastreadores antes do consentimento quando assim previsto. Newsletter separada e consentimento específico. A coleta deve ser mínima: oferecer processo verificável de exportação e exclusão de dados/conta/lista, respeitando obrigações de retenção a validar com profissional. Não registrar senhas/tokens ou dados pessoais em logs. Avisos claros de anúncios e afiliados. A revisão técnica não substitui a validação jurídica da LGPD.

## Referências oficiais verificadas

- https://suporte.hostgator.com.br/hc/pt-br/articles/30808550507027-Plano-M-Recursos-e-funcionalidades
- https://suporte.hostgator.com.br/hc/pt-br/articles/30811116692115-Quais-s%C3%A3o-as-compatibilidades-da-HostGator
- https://nextjs.org/docs/app/guides/static-exports
- https://supabase.com/docs/guides/functions
- https://supabase.com/docs/guides/functions/limits
- https://supabase.com/docs/guides/platform/custom-domains
- https://supabase.com/docs/guides/functions/auth
- https://supabase.com/docs/guides/auth/auth-smtp
- https://developers.brevo.com/docs/send-a-transactional-email
- https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet
