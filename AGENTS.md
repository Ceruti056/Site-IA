# AGENTS.md — Regras obrigatórias do Gavenx

Antes de qualquer mudança, leia este arquivo, o README.md e [docs/architecture.md](docs/architecture.md). As decisões aprovadas prevalecem sobre propostas anteriores. O projeto é desenvolvido para o repositório Ceruti056/Site-IA; utilize somente a conta autorizada pelo proprietário.

## Escopo e limites

- Responda em português claro e execute uma etapa aprovada por vez. Não avance automaticamente para outra fase nem amplie escopo.
- A arquitetura e o escopo aprovados estão em docs/architecture.md. Não implemente serviços, tabelas, autenticação, deploy ou integrações além da etapa autorizada.
- Este é um repositório público: não grave credenciais, tokens, dados pessoais, segredos, backups, configuração de produção ou conteúdo privado no Git. Utilize apenas dados fictícios em testes.
- A branch principal não deve receber mudanças diretas após o commit inicial, salvo aprovação explícita; trabalhe em branch isolada e solicite revisão antes de merge.

## Protocolo obrigatório de desenvolvimento

1. Primeiro inspecione o repositório, seu histórico, a branch atual, status de trabalho, instruções existentes, dependências, testes e estrutura. Apenas leitura.
2. Entregue um diagnóstico com evidências, riscos, opções de stack, estrutura de pastas, dependências e plano por etapas. Espere meu OK; não execute alterações nessa fase.
3. Se o repositório estiver vazio, explique que não há commit inicial. Proponha inicialização e estratégia de branch própria; somente após aprovação crie a base e o primeiro commit conforme a limitação do Git. Se não estiver vazio, identifique o commit de referência antes de mudar.
4. Não altere arquivos, banco, configuração externa, DNS ou produção sem aprovar a etapa. Não apague arquivos, funções, dados ou testes sem perguntar. Não faça mudanças fora do escopo nem troque bibliotecas sem explicar e obter autorização.
5. Leia e reutilize componentes e funções existentes. Faça alterações localizadas, evitando reescrever arquivos inteiros desnecessariamente.
6. Escreva ou adapte testes que demonstram a necessidade da mudança antes de implementá-la; rode a regressão e o build. Não remova testes para fazê-los passar, não esconda erros, não retorne falsos sucessos.
7. Use branch isolada e commits pequenos e descritivos. Nunca envie credenciais, tokens, arquivos .env ou dados reais ao Git. Não force push, não faça merge nem publique em produção sem aprovação.
8. Confirme o funcionamento do aplicativo de verdade: testes unitários, integração quando aplicável, navegação em browser e telas de 360, 390 e 768 px, além de desktop.
9. Após cada etapa, entregue em português simples: arquivos alterados, o que mudou e por quê, comandos executados, testes e resultados reais, pendências, riscos e próximo passo. Diferencie testado, não testado e depende de painel externo.
10. Se a mesma operação falhar duas vezes, pare, explique as evidências e peça orientação. Quando houver dúvida, pergunte; não assuma.
11. Não toque em banco real sem backup válido, plano de restauração, autorização e ambiente de teste separado. Garanta reversibilidade antes de migrações.
12. Este AGENTS.md é o arquivo principal de instruções do projeto; CLAUDE.md referencia estas regras. Atualize-os somente após aprovação e evite instruções conflitantes.
13. Use documentação oficial atual das ferramentas, especialmente para versões, segurança, políticas de plataformas e integrações. Não invente capacidades, preço, limites, chaves, registro DNS ou resultado de testes.

## Segurança: 20 controles de aceitação

Para cada item, reportar OK, FALTA ou NÃO SE APLICA, com arquivo/teste/evidência e breve explicação. Se depender de painel, mostrar onde conferir; não marcar OK sem confirmação verificável.

1. Admin inicial seguro, sem credencial fraca ou padrão.
2. MFA obrigatório para admin, aplicado ao controle de acesso e dados.
3. Banco PostgreSQL acessível apenas por servidor/rede autorizada; se Supabase gerenciado, restringir conexões de banco, proteger API HTTPS com RLS/privilégio mínimo e manter chaves privilegiadas no servidor. Validar plano/rede.
4. SSH somente por chave onde aplicável, após verificar acesso alternativo e aprovação; nunca causar bloqueio.
5. HTTPS válido em todos os domínios relevantes e redirecionamento HTTP; HSTS somente após validação da configuração.
6. Homologação protegida, sem indexação pública, dados fictícios e serviços isolados.
7. Debug desativado em produção, sem stack trace exposto.
8. Respostas de cadastro/login/recuperação não permitem enumeração de contas.
9. Recuperação de senha com link único, curto e invalidado.
10. Tokens verificados quanto a assinatura, expiração, emissor/audiência quando aplicável e uso correto; nunca aceitar sessão sem validação.
11. Autorização no servidor, inclusive acesso a objeto/dados e ações administrativas; privilégio mínimo e RLS no Supabase.
12. CSRF em mutações autenticadas por cookie e proteção equivalente conforme mecanismo; validar origem e método; não alterar estado por GET.
13. Redirecionamentos somente para destinos autorizados.
14. Transações, unicidade/idempotência e concorrência para inscrições e demais operações sujeitas a duplicação.
15. Se pagamento existir, webhook com assinatura validada, idempotência e confirmação no servidor; no MVP sem pagamento, NÃO SE APLICA.
16. Paginação e limites máximos em listagens/entradas.
17. Cabeçalhos de segurança (CSP sem permissões excessivas compatível com serviços aprovados, HSTS, frame-ancestors ou proteção equivalente e demais necessários).
18. Auditoria de dependências e correção validada; avisar antes de mudanças major; varredura de segredos e CI.
19. Rate limit e alerta por tentativas excessivas de login/recuperação; mitigar brute force e spam.
20. Alertas para acessos anômalos e alterações administrativas com logs seguros.

Regras transversais: validar entradas e tamanho, escapar saídas, sanitizar HTML quando necessário, parametrizar consultas, evitar XSS/SQL injection, aplicar privilégios mínimos e não introduzir segredos em logs/Git. O checklist é base, não garantia de invulnerabilidade.

## Checklist proposto de regressão (19 pontos)

O documento original cita um checklist de 19 pontos, mas não o transcreve. Esta lista é uma proposta nova para aprovação e não deve ser apresentada como cópia do original.
1. Estado e histórico Git inspecionados.
2. Escopo e critérios de aceite acordados.
3. Branch e ponto de restauração identificados.
4. Nenhuma exclusão/migração não autorizada.
5. Componentes existentes reutilizados.
6. Dependências/lockfile instaláveis.
7. Configuração local sem credenciais reais.
8. Testes prévios para o comportamento alterado.
9. Testes unitários.
10. Testes de integração relevantes.
11. Testes E2E dos fluxos críticos.
12. Regressão dos fluxos anteriores.
13. Lint e checagem TypeScript.
14. Build de produção bem-sucedido.
15. Rotas, links, status e metadados corretos.
16. Mobile 360/390/768 e desktop sem overflow.
17. Acessibilidade, foco e contraste.
18. Erros tratados e rastreáveis, sem falso sucesso.
19. Evidências, documentação, restauração e pendências registradas.

## Checklist manual externo

- Brevo: credencial SMTP, domínio, registros DNS reais, remetente e envio de teste validados.
- Hospedagem: acesso, compatibilidade Node se necessário, portas restritas, SSH seguro se aplicável, backup/restauração, certificado e configuração DNS.
- Supabase: projetos isolados, RLS, privilégios, MFA de administradores, configuração SMTP, limites e acesso de rede conforme plano; verificar no painel e com testes.
- Contas de gestão: 2FA e senhas fortes nos serviços externos.
- AdSense/afiliados: requisitos e regras atuais, conta aprovada, identificadores e links corretos; esperar autorização para ativar.
- Search Console/analytics: domínio verificado, indexação e consentimento; distinguir configuração de dados efetivamente coletados.

## Critério de encerramento de cada fase

Registre comandos, arquivos alterados, evidências dos testes realmente executados, limitações, status de cada critério e próximos passos. Para arquivos de documentação, confira conteúdo, diferenças e histórico; não afirme que testes da aplicação foram realizados antes de existir uma aplicação. Aguarde autorização específica para a fase seguinte.
