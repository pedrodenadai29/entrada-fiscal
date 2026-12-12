# PROJECT_CONTEXT — Controle de Entradas Fiscais v2.5.0-r46

## Identidade
- Sistema: **Controle de Entradas Fiscais**
- Versão: **v2.5.0-r46**
- Baseline desta revisão: **v2.5.0-r45**
- Stack: HTML5, CSS3 e JavaScript puro
- Persistência principal: `localStorage`, chave `controle_entradas_fiscais_estado_v3`, `schemaVersion: 3`

## Abertura mobile — aproveitamento vertical e novo enquadramento na r45
Em celulares com altura normal ou alta, a abertura passa a usar mais da viewport: o conjunto é centralizado verticalmente e título, descrição, quatro cards e bloco de autenticação recebem escala/padding moderadamente maiores. O objetivo é reduzir sobras perceptíveis no topo e no rodapé sem voltar a ocultar conteúdo. Em telas baixas, a compactação e a rolagem de segurança da r44 continuam preservadas.

O vídeo teve o ajuste horizontal invertido em relação à r43/r44. O `object-position` do celular passa para `76% center`, mostrando mais da região direita do vídeo e buscando centralizar melhor os dois colaboradores na área visível do telefone. Tablet e desktop permanecem inalterados.


## Ajustes da r43 — mobile e Almoxarifado
### Abertura mobile
- O enquadramento do vídeo foi deslocado para a esquerda em tablet/celular para manter homem e mulher mais próximos do centro visível.
- Os quatro cards informativos permanecem visíveis também em celular, organizados em grade 2x2 compacta.
- Em telas cuja altura não comporte a abertura completa, `#loginScreen` passa a permitir rolagem vertical em vez de ocultar conteúdo.
- Regras históricas de viewport baixa que escondiam descrição/destaques são neutralizadas no celular, preservando todas as informações.

### Almoxarifado — Prazo de recebimento
- `min` passa a ser renderizado visualmente como sufixo dentro do campo numérico.
- Em celular, campo e botão **Salvar** permanecem na mesma linha.
- A alteração é exclusivamente de layout; `slaMinutes`, limites 5–480 e `saveSla()` permanecem inalterados.

## Objetivo desta revisão
Corrigir duas regressões visuais da r41: retirar elementos redundantes da coluna explicativa da abertura e recuperar a proporcionalidade entre o bloco informativo e a autenticação; e corrigir definitivamente a sidebar mobile, cujo backdrop estava acima do menu por pertencer a outro contexto de empilhamento.


## Mobile — abertura sem scrollbar na r46
A tela inicial em celulares agora fica rigidamente contida em `100dvh`. O container de login não usa mais `overflow-y: auto`; título, descrição, quatro cards e autenticação são dimensionados por `clamp()` também em função da altura da viewport. Em aparelhos altos a composição cresce para aproveitar a área livre; em aparelhos baixos o mesmo conteúdo compacta proporcionalmente, sem esconder cards e sem criar scrollbar vertical.

O enquadramento de vídeo definido na r45 (`76% center`) foi preservado. A revisão não altera desktop, regras de autenticação, dados ou fluxos internos.

## Abertura mobile — quatro cards obrigatórios na r44
A revisão corrige um conflito de CSS herdado das r33/r34. Essas versões continham regras específicas para celular que ocultavam o terceiro e o quarto destaque da abertura (`nth-child(3)` e `nth-child(n + 3)`). Embora a r43 já tivesse preparado uma grade 2×2, as regras históricas continuavam vencendo para os próprios cards.

Na r44, os quatro destaques são explicitamente obrigatórios em mobile: **Entrada de mercadorias**, **Validação fiscal**, **Integração entre áreas** e **Indicadores e históricos**. A grade permanece 2×2, com título, descrição, cards, campos de autenticação e espaçamentos recalibrados considerando os quatro itens renderizados. Nenhum card é ocultado por altura; em aparelhos excepcionalmente baixos, a rolagem vertical da abertura absorve o excedente.

## Tela inicial — composição consolidada na r42
A coluna esquerda exibe somente o título **Controle de entrada de mercadorias e validação fiscal.**, sua descrição e os quatro cards **Entrada de mercadorias**, **Validação fiscal**, **Integração entre áreas** e **Indicadores e histórico**. O ícone/brand histórico, o texto `Controle de Entradas Fiscais / Recebimento e rastreabilidade` e o eyebrow redundante foram removidos do HTML.

Em desktop, as duas colunas são novamente dimensionadas em conjunto. A coluna explicativa teve título e cards compactados de forma controlada e a coluna de autenticação deixou de ser deslocada lateralmente; ambas usam alinhamento vertical central, sem distribuir espaços artificiais entre campos ou linhas. Em mobile/tablet permanecem empilhadas e adaptativas.

## Sidebar mobile — causa raiz corrigida
Na r41, `#appShell` usa `isolation: isolate`, criando um stacking context. O `#sidebarBackdrop` estava fora do `#appShell`, portanto seu `z-index` no contexto raiz ficava acima de toda a aplicação. O `z-index` elevado da sidebar não conseguia ultrapassar esse limite, fazendo o backdrop cobrir e interceptar o menu.

Na r42, `#sidebarBackdrop` foi movido para dentro de `#appShell`. Sidebar e backdrop passam a compartilhar o mesmo contexto: conteúdo da aplicação abaixo, backdrop em `z-index: 950` e sidebar em `z-index: 960`. Assim o escurecimento continua protegendo o conteúdo de fundo, enquanto as abas do menu permanecem nítidas e clicáveis.

## Abertura — bloco explicativo reformulado na r41
O primeiro bloco da tela inicial continua ocupando a área informativa da abertura, porém agora apresenta hierarquia mais clara: subtítulo curto, título principal maior e descritivo, texto explicando o propósito do sistema e quatro cards informativos logo abaixo. O foco deixou de ser uma frase genérica sobre rastreabilidade e passou a comunicar diretamente o escopo operacional: controle da entrada de mercadorias, validação fiscal, integração entre áreas e indicadores/histórico.

O fluxo linear com Portaria → Almoxarifado → Compras → 2º check foi preservado semanticamente no HTML, mas deixou de competir visualmente com a nova composição. Assim, a tela inicial fica mais próxima do layout de referência enviado pelo usuário: ênfase no assunto do sistema, descrição de contexto e quatro pequenos blocos de apoio.

## Responsividade — revisão mobile e tablet na r41
A abertura agora empilha o bloco informativo e o bloco de acesso em tablet/celular, com espaçamento, borda suave e contraste ajustado para leitura sobre o vídeo. O enquadramento do vídeo foi recalibrado para aproximar o centro visual dos dois colaboradores em telas menores, usando `object-position` específico para tablet e outro mais à direita para celular.

No shell interno, o cabeçalho passa a usar grade de três faixas em mobile/tablet: identidade e ações na primeira linha, busca na segunda e seletor de unidade na terceira. O conjunto de ações foi compactado, o espaço vazio à esquerda do botão de tema foi eliminado e o gatilho do usuário/logoff foi simplificado em celulares ocultando o texto longo e mantendo avatar + ícone.

A navegação lateral móvel recebeu reforço de empilhamento (`z-index`) e backdrop mais leve. Com isso, o drawer da sidebar permanece claramente acima do overlay e a seleção das abas não fica bloqueada pela camada escurecida. A largura do menu também foi ajustada para caber melhor em celulares e tablets.

## Escopo preservado
- regras de login, sessão e restauração de sessão;
- permissões por perfil;
- primeiro check, segundo check, Almoxarifado, Compras, Rastreabilidade, Indicadores, Relatórios e Configurações;
- dados persistidos em `localStorage`;
- assets existentes (vídeo, poster e demais imagens).

## Indicadores — estabilidade visual na r40
A navegação para `#analytics` não aplica mais a animação de entrada com `translate3d`. Dentro da aba, `analytics-summary` e `analytics-grid` não usam mais `transform`, `transition` ou `will-change` durante o refresh. Isso evita movimentação dos seis cards executivos e impede que a grade permaneça promovida para uma camada transformada depois da atualização.

Os gráficos baseados em Chart.js usam explicitamente `--font-family`, rótulos de 12px com peso 600 e `devicePixelRatio` alinhado à densidade real da tela. Eixos, legendas e tooltips ficam alinhados à tipografia da interface, melhorando a leitura nos blocos **Evolução**, **Tempo de ciclo**, **Situação** e **Janela operacional**. Os elementos HTML de legenda/centro do donut também permanecem sem transform/filter e usam a mesma família tipográfica.

## Configurações — cursor do upload
O `label[for="supplierFile"]` usa `cursor: pointer` quando habilitado. O estado sem permissão continua controlado por `.button--disabled`, mantendo o cursor de bloqueio e a regra de acesso existente.

## Cadastro de fornecedores — CNPJ na r39
O campo `supplierCnpj` usa `Format.cnpjInput()` durante o evento `input`. O usuário pode digitar ou colar apenas números e a interface aplica progressivamente `00.000.000/0000-00`. Antes de salvar, `SettingsController.saveSupplier()` continua removendo caracteres não numéricos e `NfeService.validateCnpj()` continua validando os dois dígitos verificadores; portanto a nova máscara é apenas de entrada/apresentação e não muda a regra de negócio.

O feedback de importação (`supplierImportFeedback`) fica oculto quando não há operação em andamento. `SettingsController.setSupplierImportFeedback()` o exibe apenas para processamento, conclusão ou erro da importação, liberando espaço permanente para a lista de fornecedores.

## CPF/RG — compatibilidade de escrita
Os campos de CPF/RG permanecem sem máscara. `DriverDirectory.documentKey()` remove qualquer caractere que não seja alfanumérico depois da normalização em caixa alta. Dessa forma, um CPF/RG digitado com pontos/hífen e o mesmo documento sem pontuação resolvem para a mesma chave. Letras de RG continuam aceitas.

## Configurações — foco e margens
Os conteúdos dos três cartões recebem `padding-inline: 0.28rem`. Como os cartões usam overflow controlado e o foco global aplica um ring externo de `0.2rem`, essa folga mantém o contorno azul integralmente visível sem alterar a largura externa da grade nem o alinhamento das três colunas.

## Abertura e transições — estado r38
### Primeira pintura da tela de acesso
O estado sem sessão válida recebe `login-booting` + `login-initial` ainda no `<head>`. Diferentemente da r37, `#loginScreen` não é ocultado enquanto o vídeo é preparado: poster/vídeo, bloco informativo e identificação do usuário já compõem a primeira pintura. `MotionController.revealLogin()` reconhece essa abertura inicial e não executa uma segunda revelação dos blocos quando o MP4 fica pronto.

O elemento `<html>` e o `body` possuem fundo crítico escuro, e o poster WebP continua sendo usado como fallback do vídeo. Em restauração de sessão válida, o background crítico passa a usar `assets/background-sistema.webp`, evitando uma tela preta isolada antes da aplicação.

### Sincronização do overlay
`ProcessTransition` continua aguardando a interface de destino através de `MotionController.waitForElementMotion()`. A r38 restaura o comportamento de overlay translúcido sobre a tela de origem/destino (`rgba(5, 24, 36, 0.36)`) e remove o preto quase opaco da r37. Durante o fechamento, o símbolo permanece internamente opaco e herda o mesmo fade do elemento pai; assim, fundo escurecido e símbolo desaparecem simultaneamente.

## Otimizações de runtime
- `DATE_FORMATTERS` mantém instâncias reutilizáveis de `Intl.DateTimeFormat`.
- `UI.updateClock()` utiliza esses formatadores em vez de instanciá-los continuamente.
- O intervalo do relógio evita manipulação do DOM enquanto `document.visibilityState !== 'visible'`.
- O vídeo da abertura pausa em aba oculta e só retoma quando a tela de login permanece visível.
- O preload do poster usa prioridade alta para acelerar a primeira composição visual.

Nenhuma dessas otimizações modifica persistência, estados de NF-e, cálculos, permissões ou regras de primeiro/segundo check.

## Motoristas — regra de negócio consolidada
### Fonte oficial
`AppState.data.settings.drivers` permanece como a única fonte do diretório reutilizável. Cada item contém:
- `document`: CPF ou RG informado;
- `name`: nome do motorista;
- `vehicle`: último veículo/placa conhecido, opcional no cadastro administrativo.

`DataFactory.normalizeDrivers()` continua deduplicando pela versão alfanumérica normalizada do documento, preservando compatibilidade com dados anteriores.

### Portaria
A sequência visual e operacional é:
1. **CPF ou RG**;
2. **Motorista**;
3. **Veículo / placa**.

Não existem mais `datalist` para nome ou documento. `DriverDirectory.findByDocument()` é o mecanismo de correlação.

Quando o documento digitado corresponde a um cadastro existente:
- o nome é preenchido automaticamente;
- o campo Nome fica `readOnly` na Portaria;
- o último veículo é sugerido quando o campo ainda está vazio;
- a mensagem de ajuda informa que o documento foi reconhecido.

Quando o documento deixa de corresponder ao cadastro, valores preenchidos automaticamente são limpos e o nome volta a ser editável. Para um documento novo, a primeira entrada continua podendo criar o vínculo via `DriverDirectory.saveCurrent()`.

### Configurações / Fiscal
O cartão **Cadastro de motoristas** contém:
- CPF/RG (primeiro campo);
- Nome;
- Veículo/placa opcional;
- ação para salvar/adicionar;
- lista de registros;
- ação Excluir por registro.

`SettingsController.saveDriver()` usa o documento como chave. Documento existente atualiza o vínculo; documento novo adiciona. `SettingsController.deleteDriver()` remove o cadastro somente após confirmação e não altera os dados já persistidos dentro das NF-e históricas.

Somente perfis com `settings_manage` podem adicionar, atualizar ou excluir. Na configuração atual, essa permissão pertence ao perfil **Fiscal**.

## Configurações — três cartões
A grade desktop mantém três colunas equivalentes:
1. **Cadastro de fornecedores**;
2. **Cadastro de motoristas**;
3. **Tipos de ocorrência**.

Todos seguem o mesmo fluxo visual: **Onde é utilizado → campos de cadastro → botão de adicionar → campo de pesquisa → lista cadastrada**.

As pesquisas são locais e não alteram persistência:
- fornecedores: nome ou CNPJ;
- motoristas: nome, CPF/RG ou veículo;
- ocorrências: descrição.

Os cartões não usam mais a altura rígida da r36/r37 que podia exceder o espaço útil e sofrer recorte inferior. No desktop a linha mantém cartões com a mesma altura; quando o conteúdo precisar de mais espaço, a aba pode crescer. As listas continuam usando `overflow-y: auto`, absorvendo grandes volumes dentro de cada cartão.

O bloco **Importação em lote** de fornecedores foi compactado para preservar mais área da lista.

## Fluxos preservados
- Primeiro check e segundo check da Portaria;
- validações obrigatórias de transporte em uma nova NF-e;
- Almoxarifado, Compras, Rastreabilidade, Indicadores e Relatórios;
- fornecedores e tipos de ocorrência existentes;
- perfis e permissões;
- animação sincronizada de login/F5/logout introduzida na r35;
- vídeo e demais assets; o poster foi apenas convertido de PNG para WebP na r37, preservando resolução e função visual.

## Arquivos críticos
- `index.html`: interface e formulários;
- `style.css`: layout, responsividade e overflow interno dos cadastros;
- `script.js`: estado, persistência, DriverDirectory, SettingsController, permissões e eventos;
- `assets/`: recursos visuais preservados.

## Validação executada
- Sintaxe JavaScript por `node --check`.
- Unicidade de IDs HTML.
- Correspondência entre IDs do `Dom.cache()` e o DOM.
- Ausência das antigas `datalist` de motorista.
- Ordem do documento antes do nome no HTML.
- Presença dos fluxos de salvar/excluir motorista e dos fluxos equivalentes nos outros dois cadastros.
- Verificação estática do overflow vertical nas três listas.
- Balanceamento das chaves CSS e ausência de `!important`.

## Limitação de validação visual
A execução Chromium headless foi tentada, mas o ambiente voltou a apresentar falhas de DBus/zygote e não gerou DOM/captura utilizável. Portanto, não é alegado teste visual end-to-end automatizado nesta revisão.


## Publicação no GitHub — 2026-12-12

As credenciais de demonstração anteriormente fixas no JavaScript foram removidas. A lista de usuários é carregada de `config.js`, ignorado pelo Git; `config.example.js` contém somente contas-modelo com senhas vazias. Sem configurar o arquivo local, o login não disponibiliza usuários. Esta alteração não cria autenticação server-side: a aplicação continua usando `localStorage` e validação no navegador.
