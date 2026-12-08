# GAMESTANCY RPC — configuração beta
O Worker existente hospeda o callback OAuth, as ações do painel /rpc e a renovação por cron. Nenhum servidor adicional é necessário. D1 usa as chaves rpc_cloud:* e rpc_studio:* em bot_settings; não altera moedas, cartas ou partidas.

## Discord Developer Portal
Use uma aplicação Discord própria com a permissão Social SDK habilitada e autorização para o uso de Rich Presence. Cadastre a redirect URI exata:
https://futstancy.likeparaopeixe.workers.dev/rpc/callback
Se o domínio de produção for outro, use o domínio real, sempre HTTPS e /rpc/callback.
O endpoint de headless sessions é documentado pela comunidade, não é uma API pública estável. Confirme com o Discord que o aplicativo pode usá-lo antes de habilitar o beta. O escopo sdk.social_layer_presence inclui permissões de relacionamentos; este módulo não as utiliza. Se o Discord conceder activities.write à aplicação, use RPC_SCOPE=activities.write para menor privilégio.
Documentação oficial: https://discord.com/developers/docs/social-sdk/index.html
Referência comunitária: https://docs.discord.foundation/resources/presence

## Cloudflare Workers — Settings > Variables and Secrets
No Worker futstancy, configure:
- RPC_CLIENT_SECRET: Client Secret OAuth2 da aplicação (Secret, não token do bot).
- RPC_ENCRYPTION_KEY: 32 bytes aleatórios em base64 (Secret, gere com openssl rand -base64 32; guarde uma cópia segura).
- RPC_CLIENT_ID: opcional, se diferente de DISCORD_APPLICATION_ID.
- RPC_REDIRECT_URI: URL exata cadastrada acima.
- RPC_TEST_USERS: IDs de até 10 contas de teste separados por vírgulas.
- RPC_ENABLED: true, apenas depois de configurar as demais variáveis.
- RPC_SCOPE: opcional activities.write, apenas com concessão específica.
Não coloque segredos no GitHub, mensagens ou parâmetros de URL. Não use tokens pessoais. Não mude o token do bot, D1 ou configurações de jogos. A chave precisa ser preservada entre deploys. Sem configuração, o editor continua disponível, mas os botões de publicação ficam desativados.

## Teste de aceitação
Após deploy, /sincronizar (admin) ou registro automático, /rpc, Vincular Discord, aceitar apenas se concordar com permissões, Atualizar painel. Configure nome, textos, tipo e imagem previamente cadastrada; Ativar RPC. Confira a atividade em outro perfil autorizado a visualizá-la. O painel indica somente aceitação da API/renovação, não garante visibilidade. Teste após 20 minutos e após fechar o aplicativo. Desative, confira a remoção, depois desvincule e confirme a revogação em Configurações do Discord > Aplicativos autorizados.
Em caso de falha de remoção, a renovação é interrompida; revogue manualmente no Discord. Sessões não renovadas expiram segundo a referência comunitária. Antes de remover contas da lista de testes ou desligar RPC_ENABLED, desvincule as contas e revogue no Discord. Não altere RPC_ENCRYPTION_KEY enquanto houver contas vinculadas. Modelo de atividade fica salvo após desvinculação, credenciais são excluídas.
