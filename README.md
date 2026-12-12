# Controle de Entradas Fiscais

Aplicação web para controlar a entrada de mercadorias e conduzir a validação fiscal e operacional do recebimento, com rastreabilidade das etapas e indicadores por unidade.

<text>**Versão da baseline:** v2.5.0-r46</text>

## Fluxo operacional

O processo preserva as etapas de recebimento e conferência:

1. **Portaria:** registro da chegada, dados do veículo/motorista e documentos.
2. **Almoxarifado:** recebimento e controle do prazo de conferência.
3. **Compras:** tratativas e validações relacionadas ao pedido/fornecedor.
4. **Segundo check:** conferência final e encerramento do fluxo.
5. **Rastreabilidade:** consulta do histórico e das movimentações.
6. **Indicadores e relatórios:** acompanhamento de volumes, situações e tempos do processo.

## Funcionalidades

- Login por unidade e perfil.
- Perfis operacionais: Portaria, Almoxarifado, Compras e Fiscal.
- Controle de fluxo e situação dos recebimentos.
- Consulta e rastreabilidade de notas fiscais e documentos.
- Cadastro e validação de fornecedores, incluindo CNPJ.
- Cadastro/consulta de motoristas e documentos.
- Configuração de prazo de recebimento e parâmetros operacionais.
- Indicadores, gráficos e relatórios.
- Histórico de alterações e trilha de auditoria no estado local.
- Interface responsiva para desktop, tablet e celular.
- Sessão com encerramento por inatividade após 30 minutos.
- Vídeo e imagens de apoio na tela inicial.

## Tecnologias

- HTML5, CSS3 e JavaScript puro.
- Chart.js para indicadores.
- Lucide para ícones.
- Persistência local por `localStorage`.
- Recursos de mídia locais em `assets/`.

## Executar localmente

1. Clone ou extraia o repositório.
2. Copie `config.example.js` para `config.js`.
3. Defina uma senha para cada conta de demonstração no arquivo local.
4. Inicie um servidor estático:

```bash
python -m http.server 8000
```

5. Acesse `http://localhost:8000`.

O sistema é estático; não requer instalação de dependências Python ou Node.js. A biblioteca Chart.js e os ícones podem ser carregados por CDN, portanto a primeira abertura requer internet para esses recursos.

## Configuração de usuários

As contas de demonstração foram removidas do código versionado. Configure os usuários e senhas em `config.js`, utilizando `config.example.js` como modelo. O arquivo `config.js` é ignorado pelo Git.

**Limitação de segurança:** a autenticação é validada no JavaScript do navegador e os dados ficam no `localStorage`. Usuários podem inspecionar o código e a configuração cliente. Essa arquitetura não oferece autenticação server-side, segregação real de dados ou persistência multiusuário. Não utilize esta versão como sistema corporativo de produção para dados fiscais, pessoais ou financeiros sem implementar backend, autenticação/autorização no servidor, banco centralizado, auditoria e backup.

## Persistência e dados

A chave de estado local é `controle_entradas_fiscais_estado_v3` (schema version 3). Os dados permanecem no perfil/origem do navegador e não são sincronizados entre computadores ou usuários. Limpar os dados do navegador pode remover a base local.

Nenhuma base operacional, exportação de notas, registros de fornecedores ou dados de motoristas foi incluída no repositório.

## Estrutura

- `index.html`: interface, shell, login e carregamento dos módulos.
- `script.js`: regras de negócio, estado local, fluxos e serviços.
- `style.css`: identidade visual, temas e responsividade.
- `config.example.js`: modelo de usuários sem senhas.
- `config.js`: configuração local, não versionada.
- `assets/`: vídeo, poster e imagens de interface.
- `PROJECT_CONTEXT.md`: contexto técnico e histórico de decisões.
- `CHANGELOG.md`: histórico de versões.

## Limites

- A persistência é local e não compartilhada.
- As permissões por perfil são aplicadas no cliente; não equivalem a autorização segura no servidor.
- A trilha de auditoria fica vinculada ao estado local do navegador.
- A homologação funcional e visual em ambiente corporativo deve ser realizada separadamente desta importação.
