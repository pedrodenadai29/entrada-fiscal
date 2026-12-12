## 2026-12-12 — Importação no GitHub e saneamento de credenciais

- Importados frontend, CSS, vídeo/poster de abertura e imagens de interface.
- Criados README, PROJECT_CONTEXT, CHANGELOG, .gitignore, config.example.js e documentação de configuração local.
- Removidas as senhas fixas das doze contas de demonstração do JavaScript; a lista de usuários passou a ser configurada localmente.
- Os dados e a sessão continuam armazenados no navegador; não foi introduzido backend ou banco centralizado.

---

## v2.5.0-r46 — 2026-10-02

### Abertura mobile sem scrollbar
- A abertura em celular passa a ocupar exatamente `100dvh`, sem `overflow-y: auto`.
- Título, descrição, quatro cards e autenticação são redimensionados conforme a altura disponível.
- Em telas altas, tipografia e espaçamentos crescem para preencher melhor a viewport.
- Em telas baixas, o conjunto compacta proporcionalmente sem ocultar os quatro cards.
- O enquadramento do vídeo da r45 foi preservado.
- Nenhuma regra de negócio ou JavaScript foi alterada.

### Arquivos alterados
- `style.css`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

---

## v2.5.0-r45 — 2026-10-02

### Abertura mobile
- Recalibrado o uso da altura da viewport em celulares para reduzir sobras no topo e no rodapé.
- Título **Controle de entrada de mercadorias e validação fiscal** aumentado em telas com altura suficiente.
- Descrição, quatro cards informativos e bloco de autenticação ganharam escala e padding proporcionais.
- Os quatro cards continuam obrigatoriamente visíveis; em celulares baixos permanece a rolagem de segurança.
- Enquadramento do vídeo invertido em relação ao ajuste anterior: `object-position` mobile passa para `76% center`, exibindo mais da região direita do vídeo para centralizar melhor os dois colaboradores.
- Tablet e desktop não receberam alteração nesta revisão.

### Arquivos alterados
- `style.css`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Preservações
- `index.html`, `script.js` e assets preservados.
- Ajuste mobile do SLA do Almoxarifado da r43 preservado.
- Nenhuma regra de negócio, persistência ou permissão alterada.

---

## v2.5.0-r44 — 2026-10-02

### Correção — abertura mobile com quatro cards
- Corrigido conflito de CSS histórico que ainda ocultava o 3º e o 4º card em celulares.
- **Entrada de mercadorias**, **Validação fiscal**, **Integração entre áreas** e **Indicadores e históricos** passam a ser sempre exibidos.
- Grade mobile mantida em 2×2, agora com os quatro itens efetivamente renderizados.
- Título, descrição, cards, espaçamento entre blocos e autenticação foram recalibrados considerando o conjunto completo.
- Em aparelhos de pouca altura, a abertura usa rolagem vertical em vez de remover conteúdo.
- Ajustes do vídeo e do SLA do Almoxarifado introduzidos na r43 foram preservados.

### Arquivos alterados
- `style.css`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Preservações
- `index.html`, `script.js` e assets sem alteração funcional nesta revisão.
- Nenhuma regra de negócio, persistência ou permissão alterada.

---

## v2.5.0-r43 — 2026-10-02

### 1. Abertura mobile
- Vídeo reposicionado um pouco mais para a esquerda em tablet/celular.
- Os quatro cards informativos passam a permanecer visíveis em celulares por meio de grade 2x2 compacta.
- A abertura permite rolagem vertical somente quando a altura da tela não comporta todo o conteúdo, evitando desaparecimento de **Integração entre áreas** e **Indicadores e histórico**.
- Regras antigas de viewport baixa que ocultavam informações foram neutralizadas para celular.

### 2. Almoxarifado — Prazo de recebimento
- Campo de minutos e botão **Salvar** permanecem na mesma linha no mobile.
- A unidade `min` passa para dentro do campo numérico como sufixo visual.
- Nenhuma regra de SLA ou permissão foi alterada.

### Arquivos alterados
- `style.css`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Preservações
- `index.html` e `script.js` inalterados em relação à r42.
- Dados, permissões, regras fiscais e assets preservados.

---

## v2.5.0-r42 — 2026-10-02

### Correções
- Removidos da abertura o ícone/brand histórico, `Controle de Entradas Fiscais / Recebimento e rastreabilidade` e o eyebrow `CONTROLE DE ENTRADAS FISCAIS`.
- Coluna explicativa passa a conter somente título, descrição e os quatro cards solicitados.
- Recalibrados largura, tipografia, gaps e alinhamento vertical das duas colunas para manter proporção sem vazios artificiais.
- Removido o deslocamento lateral da coluna de autenticação no desktop.
- Corrigida a causa raiz da sidebar mobile: `sidebarBackdrop` foi movido para dentro de `#appShell`, abaixo da sidebar no mesmo stacking context.
- Menu lateral permanece clicável enquanto o backdrop escurece somente o conteúdo atrás dele.

### Arquivos alterados
- `index.html`
- `style.css`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Preservações
- `script.js` e assets sem alteração.
- Regras de negócio, autenticação, permissões, persistência e fluxos operacionais preservados.

---

## v2.5.0-r41 — 2026-10-02

### Objetivo
- Reformular o bloco informativo principal da abertura conforme a nova referência visual enviada pelo usuário.
- Revisar a responsividade do sistema com foco em tablet e celular, preservando a estratégia desktop first.

### 1. Tela inicial — novo bloco explicativo
- O título principal da abertura passou a comunicar diretamente o propósito do sistema: **controle de entrada de mercadorias e validação fiscal**.
- A descrição foi reescrita para explicar o uso corporativo do sistema no fluxo entre Portaria, Almoxarifado e Compras.
- Os quatro cards informativos foram mantidos, porém com novo conteúdo e hierarquia mais próxima do layout de referência.
- O fluxo linear inferior foi retirado do destaque visual para não competir com o conjunto título + descrição + cards.

### 2. Tela inicial — distribuição em mobile/tablet
- Em tablet e celular, o bloco informativo e o bloco de acesso agora ficam empilhados com espaçamento mais consistente e contraste melhor sobre o vídeo.
- O vídeo de fundo recebeu novo enquadramento em telas menores para aproximar o foco visual dos dois colaboradores no centro útil da tela.
- Os cards informativos passam para coluna única no celular, preservando leitura e evitando compressão excessiva.

### 3. Cabeçalho interno — organização mobile
- O cabeçalho passou a usar três faixas lógicas em mobile/tablet: identidade + ações, busca e seletor de unidade.
- O conjunto de ações foi compactado para remover espaço ocioso ao lado do botão de tema.
- Em celular, o gatilho do usuário/logoff foi simplificado visualmente com avatar + ícone, reduzindo desalinhamentos e excesso de texto na linha.

### 4. Sidebar móvel
- A sidebar recebeu reforço de `z-index` e backdrop mais leve para garantir abertura acima da camada escurecida.
- A largura do drawer foi ajustada para melhor encaixe em telas pequenas.
- A seleção das abas permanece funcional sem a sensação de bloqueio causada pelo overlay escuro.

### 5. Preservações
- Nenhuma regra de negócio, permissão, persistência ou fluxo operacional foi alterado.
- `script.js` permaneceu sem alteração nesta revisão.
- Assets existentes foram preservados.

### Arquivos alterados
- `index.html`
- `style.css`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Validação
- `node --check script.js` executado.
- IDs HTML revisados quanto a duplicidade.
- CSS revisado quanto a balanceamento de chaves.
- Integridade do ZIP verificada após empacotamento.
- Não é declarada validação visual end-to-end automatizada no ambiente atual.

---

# CHANGELOG — Controle de Entradas Fiscais

## v2.5.0-r40 — 2026-10-02

### Base
- Baseline: **v2.5.0-r39**.
- Escopo: estabilizar a abertura da aba Indicadores, melhorar a nitidez tipográfica dos gráficos e padronizar o cursor do seletor de arquivo em Configurações.

### 1. Indicadores sem deslocamento na abertura
- A aba **Indicadores** deixa de usar transformação vertical na animação de entrada.
- `analytics-summary` e `analytics-grid` deixam de aplicar `transform`, `will-change` e transição durante `ui-soft-refresh`.
- Os seis cards de resumo permanecem estáveis enquanto os valores são atualizados.

### 2. Tipografia mais nítida nos gráficos
- Os gráficos passam a usar explicitamente a mesma família tipográfica da interface.
- Rótulos e legendas do canvas passaram de 11px/400 para 12px/600.
- Tooltips usam a mesma família, com pesos 700 no título e 500 no corpo.
- O `devicePixelRatio` do Chart.js fica alinhado à densidade real da tela para preservar nitidez.
- A grade analítica não permanece promovida para camada transformada após a renderização.

### 3. Configurações — cursor do botão Selecionar
- O `label` que aciona o upload de fornecedores passa a exibir `cursor: pointer` quando habilitado, igual aos demais botões de ação.
- Quando sem permissão, o estado `button--disabled` continua preservando `not-allowed`.

### Arquivos alterados
- `style.css`
- `script.js`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Validação executada
- `node --check script.js`: aprovado.
- Revisão estática confirmou a remoção de transforms/`will-change` na superfície de Indicadores.
- Revisão estática confirmou família, tamanho e peso tipográfico nos eixos/legendas do Chart.js.
- IDs HTML, referências de `Dom.cache()` e balanceamento CSS revisados.
- ZIP validado após empacotamento.

---

## v2.5.0-r39 — 2026-10-02

### Base
- Baseline: **v2.5.0-r38**.
- Escopo: facilitar a digitação de CNPJ, remover informação fixa desnecessária da importação em lote e preservar integralmente o anel azul de foco nos formulários de Configurações.

### 1. CNPJ com máscara automática
- O campo de CNPJ do Cadastro de fornecedores passa a aceitar apenas os dígitos relevantes e aplicar progressivamente o padrão `00.000.000/0000-00`.
- O usuário pode digitar somente números; pontos, barra e hífen são inseridos automaticamente.
- Colagens com ou sem pontuação também são normalizadas para o mesmo formato.
- A validação matemática existente continua operando sobre os 14 dígitos, sem alteração da regra de CNPJ válido.

### 2. CPF/RG preservado sem máscara automática
- Nenhuma máscara foi adicionada aos campos CPF/RG da Portaria ou de Configurações.
- A correlação continua usando a chave alfanumérica normalizada do documento, ignorando separadores; assim, versões com ou sem pontos/hífens continuam equivalentes.
- RG com letras continua compatível com a regra existente.

### 3. Importação em lote mais compacta
- Removida a mensagem fixa `Arquivos .xlsx, .xls ou .csv. Total cadastrado: ...`.
- O espaço de feedback fica oculto por padrão e só aparece durante processamento, conclusão ou erro de uma importação real.
- A função de importação e o modelo de planilha foram preservados.

### 4. Foco sem recorte lateral
- Adicionada folga interna lateral aos conteúdos dos três cartões da aba Configurações.
- A folga absorve os `0.2rem` do `--focus-ring`, evitando o corte do contorno azul quando inputs e pesquisas recebem foco.
- O ajuste é restrito a Configurações e não altera a largura externa dos três cartões.

### Arquivos alterados
- `index.html`
- `style.css`
- `script.js`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Validação executada
- `node --check script.js`: aprovado.
- Máscara progressiva de CNPJ testada com entrada numérica e colagem pontuada.
- Confirmada equivalência da chave CPF/RG com e sem pontuação.
- Mensagem fixa `Total cadastrado` removida do código ativo.
- IDs HTML, referências de `Dom.cache()` e balanceamento CSS revisados.
- ZIP validado após empacotamento.

---

## v2.5.0-r38 — 2026-10-02

### Base
- Baseline: **v2.5.0-r37**.
- Escopo: corrigir a montagem inicial da tela de acesso, restaurar a transição escurecida/translúcida sem preto sólido e padronizar a aba Configurações com busca nas três listas.

### 1. Abertura inicial montada em uma única etapa
- A tela inicial deixa de ocultar o bloco de login enquanto o vídeo é preparado.
- Poster/vídeo, bloco **Controle de Entradas Fiscais** e bloco **Identificação do usuário** passam a nascer juntos desde a primeira pintura.
- A primeira abertura não dispara uma segunda animação de revelação dos blocos quando o vídeo fica disponível.
- O poster continua como fallback até o primeiro frame do MP4, sem trocar a composição visual.
- O elemento raiz e o `body` recebem fundo crítico escuro antes do stylesheet principal para reduzir o risco de flash branco em abertura/F5.

### 2. Login / logout / F5 — transição visual restaurada e sincronizada
- Removido o preto quase opaco introduzido na r37.
- O overlay volta a escurecer de forma translúcida a tela real que está por baixo.
- Fundo escurecido e símbolo central usam o mesmo fade do elemento pai durante o fechamento.
- O símbolo não possui fade independente na saída, portanto não permanece visível depois do fundo.
- Em restauração de sessão, o fundo crítico utiliza o background do sistema em vez de uma tela preta isolada.

### 3. Configurações — padrão único para os três cadastros
- **Fornecedores**, **Motoristas** e **Tipos de ocorrência** passam a seguir a mesma sequência visual: `Onde é utilizado → campos → adicionar → pesquisar → lista`.
- Removido o informativo **Correlação direta por CPF / RG** do cadastro de motoristas.
- O texto de uso do motorista foi movido para o início do cartão e alinhado ao padrão de Tipos de ocorrência.
- Campos administrativos de motorista deixam de forçar digitação em caixa alta; ao salvar, apenas o primeiro caractere do nome é garantido em maiúsculo sem transformar toda a entrada.

### 4. Configurações — dimensionamento e listas
- Removida a altura rígida que podia fazer os três cartões ultrapassarem a área útil e serem recortados na parte inferior.
- A aba mantém altura mínima compatível com a viewport, mas pode crescer quando o conteúdo exigir.
- Os três cartões continuam alinhados na mesma linha e com a mesma altura estrutural no desktop.
- O excesso de registros permanece contido em listas com scrollbar vertical interno.

### 5. Pesquisa dos cadastros
- Fornecedores: pesquisa por nome ou CNPJ.
- Motoristas: pesquisa por nome, CPF/RG ou veículo.
- Tipos de ocorrência: pesquisa pela descrição.
- As pesquisas não alteram persistência nem cadastro; apenas filtram a lista exibida.

### 6. Importação de fornecedores compactada
- O bloco **Importação em lote** recebeu menos altura, texto resumido e botões lado a lado no desktop.
- O espaço recuperado fica disponível para a pesquisa e para a visualização da lista de fornecedores.

### Arquivos alterados
- `index.html`
- `style.css`
- `script.js`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Validação executada
- `node --check script.js`: aprovado.
- 174 IDs HTML, todos únicos.
- 151 referências declaradas em `Dom.cache()`, sem IDs ausentes.
- CSS com chaves balanceadas e sem alteração da estrutura de persistência.
- Confirmada por revisão estática a presença dos três campos de pesquisa e das três listas com overflow vertical.
- Tentativa de captura dinâmica com Chromium headless continuou bloqueada pelo ambiente DBus/zygote; não é declarada validação visual end-to-end.

---

## v2.5.0-r37 — 2026-10-02

### Base
- Baseline: **v2.5.0-r36**.
- Escopo: eliminação do flash branco na primeira pintura, sincronização exata do overlay de processo, melhoria do contexto de identificação e otimizações de carregamento/execução sem alterar regras fiscais.

### 1. Primeira pintura sem flash branco
- Adicionado CSS crítico diretamente no `<head>` antes do stylesheet principal.
- Enquanto a tela de login é preparada, o navegador já pinta imediatamente o mesmo fundo escuro com o poster da abertura, evitando o quadro branco transitório.
- Em restauração de sessão válida, a primeira pintura usa fundo escuro até a camada de processo assumir a viewport.
- O próprio `#loginScreen` ganhou o poster como fallback de background para cobrir falha/atraso do primeiro frame do vídeo.

### 2. Poster de abertura otimizado
- `assets/login-background-poster.png` foi convertido para `assets/login-background-poster.webp`.
- Resolução preservada em **1280×720**.
- Tamanho reduzido de aproximadamente **1,07 MiB para 73 KiB**, diminuindo o custo da primeira pintura e do carregamento inicial.
- Preload do poster recebeu `fetchpriority="high"`.

### 3. Login / F5 / logout — fundo e símbolo sincronizados
- O fundo escuro e o símbolo central agora desaparecem pelo mesmo fade do elemento pai.
- Removido o fade independente do símbolo durante o fechamento.
- O background permanece constante durante o fechamento; somente a opacidade do conjunto é interpolada.
- A lógica da r35 que aguarda o término real das animações da tela de destino foi preservada.

### 4. Identificação do usuário — contexto melhor aproveitado
- A mensagem curta foi substituída por uma composição de duas linhas.
- Estado inicial: **Defina o contexto de acesso** + orientação para escolher unidade e carregar os perfis.
- Após escolher unidade, o bloco informa a unidade e pede o perfil.
- Após escolher perfil, o bloco confirma perfil e unidade da sessão.
- Tipografia foi ampliada discretamente para ocupar o espaço com informação útil sem aumentar a altura do bloco.

### 5. Otimizações seguras de runtime
- Formatadores `Intl.DateTimeFormat` passaram a ser reutilizados, evitando novas instâncias a cada atualização do relógio e em formatações recorrentes.
- Relógio deixa de atualizar o DOM enquanto a aba está oculta e é sincronizado novamente ao retornar.
- Vídeo de login é pausado quando a aba fica em segundo plano e retomado somente se a tela de login estiver realmente visível.
- Persistência, estados de NF-e, permissões e regras operacionais não foram alterados.

### Arquivos alterados
- `index.html`
- `style.css`
- `script.js`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`
- `assets/login-background-poster.webp` (novo formato otimizado)
- removido `assets/login-background-poster.png`

### Validação
- `node --check script.js`: aprovado.
- Estrutura HTML, unicidade de IDs e referências de `Dom.cache()` revisadas.
- CSS revisado quanto a balanceamento de chaves e ausência de `!important`.
- Referências ao poster antigo removidas do código ativo.
- Integridade do pacote e hashes gerados após empacotamento.
- Chromium headless foi tentado para validação visual dinâmica, mas o ambiente continuou bloqueando a execução; não é declarada validação visual end-to-end.

---

## v2.5.0-r36 — 2026-10-02

### Base
- Baseline: **v2.5.0-r35**.
- Escopo: identificação de motoristas exclusivamente por CPF/RG e administração completa dos três cadastros em Configurações.

### 1. Portaria — CPF/RG como chave do motorista
- Removidas as listas de seleção (`datalist`) de nome e documento do motorista.
- A ordem de preenchimento passa a ser **CPF ou RG → Motorista → Veículo/placa**.
- O sistema procura o motorista exclusivamente pelo documento normalizado.
- Quando o CPF/RG já está cadastrado, o nome é preenchido automaticamente e fica somente leitura na Portaria, evitando alteração acidental da correlação.
- Ao trocar para um documento não cadastrado, o preenchimento automático anterior é limpo e o campo de nome volta a ser editável.
- Para documento novo, a primeira entrada continua podendo memorizar a correlação sem quebrar o fluxo operacional existente.

### 2. Configurações — cadastro completo de motoristas
- O cartão central passa a ser **Cadastro de motoristas**.
- Novo formulário exclusivo para quem possui `settings_manage` (Fiscal): **CPF/RG**, **Nome** e **Veículo/placa opcional**.
- CPF/RG é a chave única: salvar um documento existente atualiza o vínculo; documento novo cria um registro.
- Ao digitar um documento já cadastrado no formulário, nome e último veículo são recuperados automaticamente para edição.
- Cada motorista exibido na lista possui ação **Excluir**, com confirmação.
- A exclusão remove apenas o cadastro reutilizável; dados históricos já gravados nas NF-e são preservados.

### 3. Configurações — rolagem dos três cadastros
- Fornecedores, Motoristas e Tipos de ocorrência passam a ter listas com rolagem vertical interna quando o conteúdo exceder a área disponível.
- Em desktop, os três cartões permanecem alinhados em uma linha e recebem altura estrutural comum; o cabeçalho permanece estável e a lista absorve o excesso de registros.
- Em tablet/celular, a composição continua responsiva e cada lista mantém limite próprio de altura.
- Os três cadastros possuem inclusão e exclusão: fornecedores (já existente), motoristas (novo) e tipos de ocorrência (já existente).

### 4. Preservações
- Estrutura de persistência continua em `schemaVersion: 3`; não foi criada chave paralela.
- `settings.drivers` continua sendo a única fonte do diretório de motoristas.
- Histórico de NF-e, fornecedores, ocorrências, autenticação, animações de sessão e permissões existentes foram preservados.

### Arquivos alterados
- `index.html`
- `style.css`
- `script.js`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Validação
- `node --check script.js`: aprovado.
- 171 IDs HTML, todos únicos.
- 149 referências de `Dom.cache()`, nenhuma ausente.
- Remoção das duas `datalist` de motoristas confirmada.
- Ordem CPF/RG antes do nome confirmada no DOM.
- Inclusão/exclusão de Motoristas e ações equivalentes de Fornecedores/Ocorrências verificadas estruturalmente.
- CSS com 1.630 chaves de abertura/fechamento balanceadas e zero `!important`.
- Chromium headless foi tentado para validação dinâmica, mas o ambiente voltou a bloquear a execução por DBus/zygote; não é declarada validação visual end-to-end.

---

## v2.5.0-r35 — 2026-10-02

### Base
- Baseline: **v2.5.0-r34**.
- Escopo: diretório visual de motoristas em Configurações e sincronização das transições de sessão.

### 1. Configurações — terceiro bloco de Motoristas
- A grade de Configurações passa de dois para **três cartões alinhados lado a lado** no desktop.
- Novo cartão **Motoristas cadastrados** usa a base já existente `settings.drivers`.
- Cada registro apresenta **Motorista**, **CPF/RG** e último **Veículo/placa** quando disponível.
- O total memorizado é exibido no topo do cartão.
- O cadastro permanece automático pela Portaria; não foi criada uma segunda fonte manual para motoristas.
- Em tablet/celular, os cartões continuam responsivos em uma coluna.

### 2. Login / atualização / logout — animação sincronizada
- Removidas esperas artificiais fixas usadas para decidir quando a transição deveria terminar.
- Adicionado `MotionController.waitForElementMotion()`, que aguarda o término real de animações e transições CSS finitas da interface de destino.
- **Login:** o indicador fecha somente depois da aplicação estar visualmente pronta.
- **F5 com sessão válida:** a animação de restauração permanece até o término da revelação da aplicação.
- **Logout:** a animação permanece enquanto a tela de login, vídeo e componentes visuais são preparados e revelados.
- O fechamento do próprio overlay também passa a aguardar sua transição CSS real.
- `prefers-reduced-motion` foi preservado.

### 3. Preservações
- Fluxo operacional de NF-e, estados, checks, permissões e persistência não foram alterados.
- A base de motoristas continua sendo alimentada por `DriverDirectory.saveCurrent()`.
- Assets de vídeo/imagem permanecem idênticos à r34.

### Arquivos alterados
- `index.html`
- `style.css`
- `script.js`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Validação
- Sintaxe JavaScript validada com `node --check`.
- IDs HTML e referências de `Dom.cache()` verificados.
- Três cartões de Configurações confirmados estruturalmente.
- CSS verificado quanto a chaves balanceadas e `!important`.
- Integridade do ZIP e hashes dos assets preservados verificados.
- Chromium headless foi tentado, mas permaneceu bloqueado por DBus/zygote; não é declarada validação visual end-to-end.

---

## v2.5.0-r34 — 2026-10-02

### Base
- Baseline: **v2.5.0-r33**.
- Escopo: fechamento do equilíbrio visual da abertura e reforço da hierarquia operacional da Portaria.

### 1. Tela inicial — quarto destaque informativo
A grade de recursos da coluna explicativa passa a ter quatro itens, completando a composição 2x2:
- **Rastreabilidade por NF-e** — status, responsáveis e horários por etapa;
- **Integração entre áreas** — Portaria, Almoxarifado e Compras no mesmo fluxo;
- **Indicadores operacionais** — pendências, tempos e conclusão para acompanhamento;
- **Relatórios e histórico** — consultas e exportações para auditoria e acompanhamento da operação.

O quarto item utiliza funcionalidade já existente no sistema e não cria nova regra de negócio.

### 2. Tela inicial — identificação do usuário proporcional à coluna esquerda
- Em desktop com altura suficiente, a coluna de acesso passa a distribuir seus grupos ao longo da mesma altura visual da coluna informativa.
- Campos e botão receberam aumento discreto de altura para reforçar a proporcionalidade sem alterar IDs, fluxo ou validações.
- Em mobile e viewports baixas, permanecem os tratamentos compactos já existentes para evitar rolagem na abertura.

### 3. Portaria — leitura da NF-e como ação principal
- Campo **Chave de acesso da NF-e** ampliado e destacado com borda, foco e hierarquia visual mais fortes.
- Identificação visual **AÇÃO PRINCIPAL** adicionada ao rótulo do campo.
- Botões **Processar** e **Limpar campo** ampliados para acompanhar a importância operacional da leitura.
- O feedback de leitura pode absorver parte da altura excedente do cartão em desktop, evitando área vazia sem afastar o texto de ajuda.

### 4. Portaria — Dados do transporte com prioridade visual
- Bloco ganhou borda e fundo de maior contraste, mantendo a paleta do sistema.
- Adicionado o informativo **Obrigatório na 1ª leitura**, coerente com a validação já existente em `DriverDirectory.validateCurrent()`.
- Campos de Motorista, CPF/RG e Veículo/placa receberam maior altura e foco mais evidente.

### 5. Preservações
- Nenhuma regra de autenticação, sessão, permissões, primeiro check, segundo check, Almoxarifado, Compras, Rastreabilidade, Indicadores ou Relatórios foi alterada.
- `script.js` permanece inalterado em relação à r33.
- Vídeo, poster e demais assets permanecem inalterados.

### Arquivos alterados
- `index.html`
- `style.css`
- `PROJECT_CONTEXT.md`
- `CHANGELOG.md`

### Validação
- `node --check script.js` executado.
- IDs HTML revisados quanto a duplicidade.
- Referências de DOM do cache verificadas contra o HTML.
- CSS revisado quanto a balanceamento de chaves.
- Integridade do ZIP verificada após empacotamento.
- A tentativa de captura do documento completo em Chromium headless continuou limitada por DBus/zygote; não é declarada validação visual end-to-end.

---

## v2.5.0-r33 — 2026-10-02

### Principais evoluções herdadas
- Três destaques informativos adicionados à abertura.
- Espaçamento entre o texto de ajuda da leitura e `Aguardando leitura` padronizado na Portaria.
- Lógica operacional e `script.js` preservados.

---

## v2.5.0-r32 — 2026-10-02

### Principais correções herdadas
- Remoção do grande vazio artificial entre a descrição e o fluxo da coluna informativa.
- Correção da ocultação efetiva da tela de login após autenticação.
- Preservação da restauração de sessão válida após F5.
