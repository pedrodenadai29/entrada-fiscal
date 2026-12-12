# Configuração local de usuários

1. Copie `config.example.js` para `config.js`.
2. Defina uma senha individual para cada conta que será utilizada.
3. Não inclua `config.js` em commits, ZIPs ou compartilhamentos.
4. Abra a aplicação por servidor HTTP local.

A aplicação carrega os usuários de `window.CONTROLE_ENTRADAS_FISCAIS_CONFIG.users`. Contas com senha vazia são ignoradas.

**Limite de segurança:** esta configuração é carregada no navegador. Senhas em JavaScript podem ser inspecionadas por qualquer pessoa que tenha acesso aos arquivos. O login e as permissões são controles de interface, não autorização server-side. A persistência é localStorage; não há sincronização nem isolamento seguro entre usuários/dispositivos. Não utilizar esta arquitetura para operação corporativa multiusuário com dados fiscais reais sem backend, autenticação e autorização no servidor.
