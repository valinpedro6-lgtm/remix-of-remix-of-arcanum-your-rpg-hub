# API Arcanum para Neon

Esta pasta contém uma API Cloudflare Worker que preserva os contratos atuais das funções `access-gate`, `user-data` e `shared-tabletop`, usando PostgreSQL/Neon por meio de um binding Hyperdrive. `src/lib/network.ts` usa `https://arcanum-neon-api.arcanumrpg.workers.dev` como endpoint padrão; `VITE_API_BASE_URL` pode substituí-lo no build.

## Estado desta preparação

- O código foi portado para consultas parametrizadas no PostgreSQL.
- O transporte Supabase legado permanece no código por compatibilidade, mas o endpoint padrão do Worker é usado quando `VITE_API_BASE_URL` não o substitui.
- Não há connection string, chave HMAC, ID Hyperdrive ou segredo de produção neste repositório.
- O código desta pasta não está implantado; não aponte Vercel para esta versão nem desative APIs existentes antes de concluir a migração e os testes no projeto Neon.

## Divergência com o Worker ativo

Em 2026-11-29, o bundle público do site foi conferido e usa o endpoint Cloudflare acima. O script ativo `arcanum-neon-api`, porém, ainda é a implementação antiga com binding D1; ele não corresponde ao Worker PostgreSQL/Neon desta pasta. Não implante `worker/` sobre o Worker D1 sem concluir e validar a migração de identidade e dados descrita abaixo.

Na mesma data, o handler D1 ativo recebeu um hotfix de exclusão: executa o `DELETE` mantendo o filtro `id` e `owner`, verifica `success` e `meta.changes`, e retorna erro quando nenhuma linha foi removida. Esse hotfix foi aplicado diretamente ao conteúdo do Worker Cloudflare; ele não é uma implantação do Worker Neon desta pasta.

Após a reprodução pública do erro de fichas sem identificador, o Worker D1 ativo foi atualizado separadamente: `create` agora gera `id` e `share_id` com UUID; `list` fornece `legacy-rowid:<rowid>` para linhas antigas com `id` nulo/vazio; e `update`/`delete` aceitam esse ID legado sempre com filtro de `owner`. O upload preservou e verificou os bindings existentes (`DB`, `HYPERDRIVE`, `ALLOWED_ORIGINS` e o segredo `OWNER_HMAC_SECRET`). Esta alteração também foi aplicada diretamente ao Worker ativo e não altera nem implanta o código Neon nesta pasta.

## Configuração local

1. Instale as dependências dentro de `worker/` com `npm install`.
2. Copie `.dev.vars.example` para `.dev.vars` e informe localmente uma connection string de teste e um segredo HMAC de teste. Não compartilhe nem versione esse arquivo.
3. Inicie o Vite e o Worker localmente. Para testes locais, permita `http://localhost:5173` em `ALLOWED_ORIGINS`.
4. Use `npm run typecheck` antes de qualquer deploy.

## Preparação de produção (ainda não realizada)

1. Criar o binding Hyperdrive para a instância Neon já existente e adicionar o ID retornado à configuração do Wrangler. Use uma role PostgreSQL exclusiva da API e mantenha a senha no painel da Cloudflare, nunca no Git.
2. Definir `OWNER_HMAC_SECRET` como secret do Worker. Para que contas por e-mail e o acesso de mestre continuem apontando para os hashes `owner` já migrados, esse valor precisa ser **idêntico** ao antigo segredo usado pelo Supabase Edge Function. Não o gere de novo nem o envie por mensagem; se não for possível recuperá-lo, pare antes do corte e planeje uma migração de identidade antes de trocar o backend.
3. Restringir `ALLOWED_ORIGINS` ao domínio público do site e, se necessário, ao domínio de Preview usado para validação.
4. Configurar somente então `VITE_API_BASE_URL` no Vercel para a origem do Worker, opcionalmente terminada em `/functions/v1`, criar um deploy de preview e testar o fluxo de mestre, acesso por código, criação/edição de ficha, criação/edição de mesa e links compartilhados.
5. O corte para produção e a desativação do Supabase são passos separados e reversíveis; não devem ocorrer antes da comparação de contagens e da validação funcional.

A camada atual da mesa compartilhada faz polling a cada 2 segundos e cada chamada consulta a versão no banco. O nível gratuito tem cotas finitas; portanto, esta arquitetura não promete disponibilidade ilimitada nem deve ser cortada para produção sem acompanhar o tráfego real e verificar limites.
