# Controle de Entradas Fiscais

**Demonstração:** Protótipo web local; configure contas fictícias para demonstrar o fluxo. · **Versão de referência:** v2.5.0-r46

**Validações:** [GitHub Actions](https://github.com/pedrodenadai29/goods-receiving-fiscal-validation/actions)

## Visão geral

Aplicação web para controlar a entrada de mercadorias e conduzir a validação fiscal e operacional do recebimento, com rastreabilidade das etapas e indicadores por unidade.

## Demonstração visual

![Prévia real da aplicação](docs/demo-preview.jpg)

Interface de acesso da demonstração local. Nenhuma credencial ou registro operacional é exibido.

## Funcionalidades

- Fluxo de Portaria, Almoxarifado, Compras e Segundo Check.
- Login local por unidade e perfil de demonstração.
- Controle de situação, prazos, notas fiscais e documentos.
- Cadastro/consulta de fornecedores e motoristas.
- Indicadores, gráficos, relatórios e histórico local.
- Interface responsiva para desktop, tablet e celular.
- Encerramento de sessão por inatividade após 30 minutos.

## Tecnologias e arquitetura

HTML5, CSS3 e JavaScript puro; Chart.js e Lucide; localStorage; recursos de mídia locais em `assets/`. Não foi identificada persistência centralizada ou backend nesta baseline.

## Requisitos e execução

Requer navegador moderno. Copie `config.example.js` para `config.js`, configure usuários de demonstração e inicie um servidor estático. O comando abaixo requer Python 3 instalado:

```bash
python -m http.server 8000
```

Acesse `http://localhost:8000`. O aplicativo é HTML/CSS/JavaScript; Python é utilizado apenas como servidor estático neste exemplo, sem dependências adicionais. Node.js não é necessário. Alguns recursos CDN exigem internet.

## Configuração de acesso

As contas de demonstração foram removidas do código versionado. Configure usuários e senhas em `config.js`, que é ignorado pelo Git. A autenticação é validada no JavaScript do navegador; não equivale a autenticação server-side.

## Dados, segurança e limitações

A persistência usa `localStorage` (chave `controle_entradas_fiscais_estado_v3`, schema version 3) e é limitada à origem/perfil do navegador. Não há sincronização entre computadores ou usuários. Dados fiscais, pessoais ou financeiros reais não devem ser utilizados nesta arquitetura sem backend, autorização no servidor, banco centralizado, auditoria e backup. Nenhuma base operacional foi incluída no repositório.

## Testes e documentação

Consulte `PROJECT_CONTEXT.md` e `CHANGELOG.md`. A homologação funcional/visual no ambiente corporativo deve ser registrada separadamente.

## Estrutura principal

- `index.html`: interface, login e inicialização.
- `script.js`: estado local, fluxos e regras.
- `style.css`: identidade visual e responsividade.
- `config.example.js`: modelo de configuração sem senhas.
- `assets/`: vídeo, poster e imagens.
