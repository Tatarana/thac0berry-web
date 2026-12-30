# Criação de personagem guiada ("The Forge")

Plano e log de uma tela nova — um construtor de personagem passo a passo, separado da
ficha — para dar ao jogador uma experiência rica e visualmente bonita ao criar um
personagem novo, em vez de cair direto numa ficha em branco. Converse com o usuário em
português; texto de interface em inglês.

## Origem (2026-10-31)

Hoje "+ New character" (`src/pages/Characters.tsx`) cria um personagem em branco e abre
a ficha direto — tudo preenchido manualmente, aba por aba. O pedido foi uma experiência
guiada e "visualmente rica e prazerosa" para montar um personagem, aproveitando a
identidade visual que o app já tem (`index.css`: Ember — obsidiana/latão/Baskerville/
Caveat) de forma mais cinematográfica do que a ficha permite.

## Decisão

Um fluxo linear, tela cheia, por etapas — não mais uma aba da ficha — guardando um
`PlayerCharacter` rascunho em memória (nada grava no Supabase até o fim) e terminando na
ficha normal (`CharacterSheet`) para o que ainda não tem etapa própria. Reaproveita os
motores de regra já existentes (`src/rules/`) em vez de duplicar lógica; a ficha final
tem que ser indistinguível de uma criada e preenchida à mão.

### Etapas, na ordem

1. **Abilities** — rolar (3d6 em ordem; 4d6, descarta o menor, organiza como quiser) ou
   digitar os seis atributos. Motor: `rules/dice.ts`.
2. **Name & Gender** — nome e gênero (masculino ou feminino, gravado em `sex`) logo
   aqui, porque alguns kits são exclusivos de um gênero e isso precisa valer no filtro
   da etapa 4.
3. **Race** — galeria de cards (PHB/Planescape/Ravenloft agrupados), com o aviso
   "doesn't fit this campaign, choose anyway" já existente (`settingFit.ts`) em vez de
   esconder opção. Escolher ajusta os atributos na hora (`raceKit.ts`).
4. **Class / Kit** — galeria igual, com humano de classe dupla e semi-humano
   multiclasse como ramo natural (`multiclass.ts`). Filtra/avisa por gênero quando o kit
   exigir (ver gap abaixo) do mesmo jeito não-bloqueante do aviso de cenário.
5. **Starting point** — nível OU XP inicial (um deriva o outro via `xpRequired`/
   `xpNeededForNextLevel` de `rules.ts`); padrão nível 1 / 0 XP, idêntico ao
   comportamento de hoje. Acima do nível 1: rolar ou usar média de HP por nível
   (`hitDieType`), depois UMA passada pelo motor de consequências
   (`consequences.ts`/`raiseExperienceToLevel`) para acertar THAC0, saves e slots de
   perícia — nunca um caminho de nível paralelo ao que a ficha já calcula.
6. **Proficiencies** — gasto de slots (perícia de arma/não-arma) contra o compêndio real,
   slots conforme o nível da etapa 5.
7. **Equipment** — ouro inicial (ver gap abaixo) gasto contra arma/armadura/equipamento
   do compêndio.
8. **Spells / Psionics / Thieving skills** — só para a classe escolhida, reaproveitando
   `WizardSpellbook`, `PsionicsPanel`, etc.
9. **Description** — alinhamento, divindade (reaproveita a galeria do Deity Compendium),
   detalhes físicos, retrato.
10. **Reveal** — as páginas da ficha se montam em sequência; o personagem é criado de
    verdade e o jogador cai na `CharacterSheet` normal.

### Transversais

- **Ajuda sempre à mão**: o botão "?" que a ficha já usa (`RuleLink`) em cada etapa —
  regra de verdade quando existe, texto explicativo nos passos de sabor (gênero,
  divindade: "sem efeito mecânico — é só quem ele é").
- **Retrato**: um quadro vazio com moldura de latão aparece no painel de prévia (a ficha
  se montando ao lado, atualizada a cada etapa) desde a etapa 1, não só quando a
  Description chega nele. Upload é o mesmo da ficha hoje; de onde mais a imagem pode vir
  (banco de retratos, geração) fica para depois, de propósito.
- **Progresso**: trilha de contas de latão (como `PageBeads`), uma por etapa.

### Regras de design (obrigatórias — o usuário reprovou telas que as quebravam)

1. **Nada com cara de formulário.** Sem caixas de texto rotuladas em coluna,
   grades de cartões simples ou painéis laterais de campos. Cada etapa é uma
   tela de criação de personagem de jogo: composição central, objetos
   grandes e táteis (gemas-dado, medalhões, faixas, pergaminhos), movimento.
2. **Imagens, não ícones de linha — e personagens vivos.** Gênero, raça,
   classe e retrato são ilustrações de personagens vivos no seu mundo, no
   estilo de `public/images/mode_player.jpg` (traço a nanquim, aquarela, luz
   quente, expressivo). Nunca medalhões de latão, moedas ou relevos — esses
   são só os ícones das seções do app. Faltou arte: pedir ao usuário (ele
   produz) com o prompt exato, em vez de improvisar glifos.
3. **Dados simbólicos > texto explicativo** (gemas, estrelas, dados, selos).
4. **Padrões idênticos entre etapas.** Rodapé Back/Next, trilha de etapas,
   título e divisor são um componente só, usado igual em todas (no
   protótipo, `<dc-import>`; no app, um componente React). Mesmos estados
   de desabilitado/pronto em todas.
5. **Fidelidade ao protótipo aprovado.** Antes de dar por pronto, comparar
   app e protótipo lado a lado no navegador, item por item.
6. **Regras de AD&D 2e:** gênero é masculino ou feminino (duas opções, nunca
   texto livre); os seis números são "Ability Scores".

### Gaps no `thac0berry-data` (bloqueiam partes das etapas 4 e 7)

- Nenhum kit tem campo de restrição de gênero hoje (`kits.ts`/`raceKit.ts` conferidos,
  2026-10-31) — sem ele, a etapa 4 não tem o que avisar.
- Não existe tabela de dinheiro inicial por classe (nem o multiplicador por nível
  inicial, DMG) — sem ela, a etapa 7 não tem quanto ouro oferecer.

Essas duas entram como trabalho de dados antes das etapas que dependem delas (4 parcial,
7 completa); o resto de cada etapa não depende delas.

## Faseamento (uma entrega por vez)

- **B1** — Abilities + Name & Gender + Race + Class/Kit + Starting point. Ao final,
  cria o personagem (nível/XP/HP/THAC0/saves já corretos) e abre a `CharacterSheet`
  normal para o resto (perícias, equipamento, magias, descrição) — exatamente como hoje,
  só que chegando lá com mais coisa pronta.
- **B2** — Proficiencies + Equipment (inclui a tabela de ouro inicial por nível/classe).
- **B3** — Spellcasting/Psionics/Thieving skills.
- **B4** — Description completa (divindade, retrato) + passe de animação/polimento.

Entrada: um botão novo "Build a character" ao lado do "+ New character" existente em
`Characters.tsx` — aditivo, não substitui a criação em branco.

## Decisões assumidas (sem confirmação explícita do usuário ainda — revisar se ele redirecionar)

- O construtor **coexiste** com "+ New character" em vez de substituí-lo.
- Duas rotas de geração de atributos no v1 (3d6 em ordem; 4d6 descarta-o-menor,
  organiza livre), não uma lista maior.
- Multiclasse/classe dupla entram já no B1 (a etapa de Class/Kit já teria que suportar o
  ramo de qualquer forma).

## Pendências para o futuro

- Campo de restrição de gênero em kit (`thac0berry-data`).
- Tabela de dinheiro inicial por classe/nível (`thac0berry-data`).
- Como obter o retrato além de upload manual (banco de imagens? geração?) — decisão de
  produto, não só de dados.

## Log

- 2026-10-31: plano definido nesta conversa; B1 encomendado ao subagent
  `thac0berry-coder` (Sonnet, só este repo, nunca `thac0berry-ipad`).
- 2026-11-01: etapas 1 e 2 refeitas no visual do protótipo e publicadas
  (v0.116.0).
- 2026-11-01: etapas 3 a 6 no visual novo (ainda sem publicar, esperando a
  arte de raças e classes — `docs/forge-arte.md`). Raça: só as do sexo
  escolhido, imagem por gênero, troca sem acumular ajustes (`replaceRace`).
  Raça e classe: filtro pelos Campaign Settings (também nos kits e
  proficiências). Multiclasse com as ilustrações das classes. Nível/XP com
  multiclasse (XP dividido, PV somados e divididos). Etapa 6, Proficiencies:
  custo pela Tabela 37 (fora dos grupos da classe, +1 slot), bônus de raça e
  kit de graça e sincronizados com a escolha (`proficiencyCost.ts`), slots de
  arma e nonweapon como na ficha, especialização do Fighter. O personagem é
  criado ao fim da etapa 6. Próximas: magias (conjuradores) e equipamento.
- **Ajustes da etapa 6.** Armas agrupadas por proficiência (um arco é uma só,
  qualquer flecha; `weaponSlotsSpent`, também na ficha), em seções: de disparo,
  depois por tipo de dano (as de arremesso no seu tipo, com o alcance). Slots de
  arma do kit (`weaponProficiencySlots`) e armas exigidas/sugeridas pelo kit,
  lidas do texto. Bônus nonweapon do kit lidas do texto quando
  `proficiencies.bonus` vem vazio (~80 kits; pendência do thac0berry-data).
  Descrição das nonweapon ("about") com o `ProficiencyDetail` do compêndio.
- **Etapas 6 e 7 separadas.** Weapon Proficiencies (6) e Nonweapon
  Proficiencies (7) viraram páginas da jornada, para não sair sem escolher as
  nonweapon; cada uma avisa os slots que sobraram. Armas num carrossel por grupo
  (`ForgeCarousel`, com a ilustração do grupo ao fundo; prompts em
  `docs/forge-arte.md`). `ForgeSlotSockets` passou para o `ForgeParts`.
- **Etapa 8, Psionic Powers (só psionicistas, também multiclasse).** Mapa
  mental, como o protótipo aprovado no canvas: a mente no centro com as seis
  disciplinas e os modos de defesa; ao abrir uma, os poderes em árvore radial
  (cada um um anel além do poder que exige; `src/lib/psionicMap.ts`). Regras
  do CPH, cap. 1, em `src/rules/psionics.ts` (`learnVerdict`): Tabela 4,
  devoções ≥ 2× ciências por disciplina, nenhuma disciplina iguala a primária,
  pré-requisitos de poder e de nível. Fontes: CPH sempre, The Will and the Way
  (ligado) e Dragon Magazine; Dragon Kings fora (Psionic Enhancements, 21º+).
  Grava no mesmo bloco `psionics` da aba Psionics da ficha.
- **Etapa 8, ajustes.** Total de PSPs (CPH Tabela 5) ao lado do retrato;
  filtro All powers / Sciences / Devotions; pré-requisitos com "&" e "and"
  viram vários e "X or Y" fica a critério do jogador. Dados (thac0berry-data):
  disciplina e tipo de 33 poderes corrigidos (Metapsionics de 11 para 31) e os
  pré-requisitos de Static Discharge (Magnetize) e Teleport Lock.
- **Etapa de magias (mago, bardo, clérigo, druida; também multiclasse).** Vem
  depois dos poderes psiônicos, como o protótipo "Step 9 · Spells" do canvas.
  Mago: escola (especialista: +15%/−15% e escolas opostas lacradas; adivinhação
  menor aberta a todos) e um dos três jeitos do DMG cap. 7 de encher o
  grimório, à escolha do jogador (3d4 com Read/Detect Magic e o presente da
  escola; 6 sem rolar; escolha livre rolando). Acima do 1º nível, o jogador
  escolhe: uma magia por nível ou até o máximo da Inteligência por círculo.
  Bardo: 1d4 magias a partir do 2º nível. Cada magia rola a chance de aprender
  (PHB Tabela 4) com d100 na mesa; a que falha fica trancada até o próximo
  nível. Dados animados em `ForgeDice` (arremesso, quiques, tombo em 3D,
  sombra, assentar com brilho; relógio de segurança se a aba pausar a
  animação). Sacerdote: constelação das esferas da classe, ajustável para
  sacerdote especialista (Tome of Magic opcional). Regras em
  `src/rules/spellbook.ts`; grava `wizardSchool`, `wizardSpellbook` e
  `sphereAccess`. Só magias genéricas e dos cenários escolhidos na etapa 3.
- **Paladino na etapa de magias.** Mesma constelação, com as quatro esferas do
  PHB cap. 3 (Combat, Divination, Healing, Protection), fixas. Magias de
  sacerdote só a partir do 9º nível, pela Tabela 17 (até o 4º nível de magia;
  nível de conjuração = nível − 8; sem bônus de Sabedoria). Grava
  `sphereAccess`. A tabela de slots da ficha ainda não dá slots ao paladino.
- **Ranger na etapa de magias.** Como o paladino: esferas fixas Plant e Animal
  (PHB cap. 3), magias de sacerdote a partir do 8º nível pela Tabela 18 (até o
  3º nível de magia; nível de conjuração = nível − 7). As regras dos dois estão
  em `warriorCasters` (`src/rules/spellbook.ts`). Slots na ficha: ver o backlog.
- **Anchorite na etapa de magias.** Constelação de sacerdote com os slots do
  PHB (Tabela 24, com bônus de Sabedoria). As esferas vêm do alinhamento, pela
  Table 92 do Domains of Dread (passada pelo usuário em 2026-11-02): o jogador
  escolhe ali mesmo entre lawful good, lawful neutral e true neutral (grava
  `alignment` também). As esferas do Tome of Magic (Wards, Law, Chaos) ficam
  sempre à vista para o anchorite. A etapa refaz as esferas gravadas quando a
  classe (ou o alinhamento do anchorite) muda.
- **Etapa 4, alinhamento ("Weigh Your Soul").** Logo depois da raça, como o
  protótipo "Step 4 · Alignment" do canvas: cinco dilemas movem o retrato do
  herói por um tabuleiro 3×3 (Lei → Caos, Bem → Mal); no fim o Forge diz onde
  ele ficou, e o jogador aceita, toca outra casa ou pula as perguntas. O
  painel mostra o credo e as vocações que o alinhamento abre ou fecha. Regras
  em `src/rules/alignment.ts`: o que cada classe aceita (PHB, CPsiH, Ninja,
  Domains of Dread) e a leitura dos textos de alinhamento dos kits. Na etapa
  de classe, classe ou kit fora do alinhamento vira aviso "!" (não bloqueia).
  As etapas seguintes andaram um número (classe 5 … proficiências 8). O
  anchorite lê as esferas do alinhamento escolhido aqui.
- **Gypsy na etapa de magias ("Read the Signs").** A mesma tela do grimório,
  só com adivinhação (lesser e greater divination, Domains of Dread), slots da
  Table 104 limitados pelo círculo máximo da Inteligência. O jogador escolhe
  entre os três jeitos do DMG, como o mago (decisão do usuário, 2026-11-02):
  Detect Magic vem de graça no 3d4 e no "gift" (o gypsy não precisa de Read
  Magic); sem escola nem filtros de escola. Grava em `wizardSpellbook`, que a
  ficha mostra como "Known Spells". Gypsy multiclasse com mago ou bardo usa o
  grimório da outra classe.
- **Ranger na ficha (fora do Forge).** `hasSpellSheet` aceita o nível: o
  ranger tem folha de magias do 8º nível em diante, com slots divinos da
  Tabela 18 (`computedSpellSlotAllotments`), sem bônus de Sabedoria (a folha
  também não mostra o "(x+y)" do bônus) e nível de conjurador = nível − 7
  (`casterLevel`). Web primeiro; o teste de paridade com o iPad lista a
  diferença em `webAhead`.
- **Paladino e druida na ficha.** Como o ranger: o paladino tem folha de
  magias do 9º nível em diante (Tabela 17, sem bônus de Sabedoria, conjura como
  nível − 8). O druida, que não tinha folha nenhuma (web e iPad), ganhou a
  progressão do clérigo (Tabela 24, com bônus de Sabedoria). Corrigido junto:
  o contador de Turn Undead da folha aparecia para qualquer magia divina; agora
  só para o clérigo e o paladino do 3º nível em diante (ranger, druida e
  anchorite não expulsam). Web primeiro; as diferenças com o iPad estão em
  `webAhead` (`tests/rules.test.ts`).
- **Perícias de ladrão ("Tricks of the Trade").** Etapa 9 para ladrão, bardo,
  ninja e gypsy (também multiclasse), antes da psiônica e das magias, como o
  protótipo "Step 9 · Thieving Skills" do canvas: um estojo de couro com uma
  perícia por bolso (barra em camadas: base, raça, Destreza, treino,
  penalidade; linha do teto de 95% e do limite por perícia), a bolsa de pontos
  de treino (moedas de 5), atalhos (Cat Burglar, Cutpurse, Trapsmith, Even
  Hand) e "Try your hand", que rola o d100 na mesa (`ForgeDice`) e conta a
  cena. Regras em `src/rules/thievingPoints.ts`: ladrão e ninja, 60 pontos no
  1º nível e 30 por nível, até 30 numa perícia no 1º nível e 15 por nível
  depois; bardo, 20 e 15, sem limite por perícia; gypsy como o ladrão; nada
  passa de 95%. Grava `thievingSkills` com os valores finais. Trocar a classe
  ladina recomeça o treino. A armadura (PHB Tabela 29) fica para a etapa de
  equipamento.
- **Etapa 9, equipamento ("Fill Your Pack").** Para todas as classes, depois
  das proficiências (as etapas de classe — perícias de ladrão, psiônica,
  magias — vêm depois, 10 em diante), como o protótipo "Step 9 · Equipment"
  do canvas. A bolsa rola com os dados na mesa (`ForgeDice`, que ganhou o d6):
  PHB Tabela 43 pelo grupo da classe (psionicista: CPsiH), a faixa mais
  vantajosa na multiclasse, ou o `startingCash` do kit; o jogador soma à mão
  o ouro que o mestre der (acima do 1º nível, PHB). Trocar de classe ou kit
  depois de rolar pede outra rolagem. Quatro barracas (ferreiro, armeiro,
  armazém e, desde a v0.211, estábulo), com selos "Trained" (lista de proficiências) e "Kit"; munição à
  parte; uma armadura, um escudo e um elmo (comprar outro troca); pacotes
  prontos. Ao lado, o herói vestido: CA na hora, peso contra a Força
  (`strengthRow`), mochila. O sacerdote só recebe o aviso de devolver ao
  templo tudo menos 2 ou 3 po (decisão do usuário). Grava a armadura e o
  escudo na caixa de armadura (`setArmorPieces`), o resto na tabela de
  equipamento da página 2 (com local e peso; a lista de armas da ficha é a de
  proficiências e não muda) e o troco no tesouro. Regras em
  `src/rules/market.ts`. Dados: preço e peso das armas e a munição (PHB Table
  44) entraram no `weapons.json` do thac0berry-data
  (`scripts/add_weapon_costs.py`).
- **Última etapa, descrição ("Tell Your Tale").** Depois de todas as outras,
  como o protótipo "Last step · Description" do canvas (o título diz "Last
  Step", porque o número muda com a classe). O espelho com o retrato e três
  selos de cera — idade, altura e peso, com o dado da raça e do gênero (PHB
  Tabelas 10 e 11; PWH para as raças planares; o modron não envelhece) e
  ajuste ±; a fase da vida (Tabela 12) avisa quando a idade mexe nos
  atributos. Aparência em amostras de cor (cabelo, olhos, pele). O patrono:
  galeria das divindades (`deities.json`), filtrada por "até um passo do
  alinhamento", cenário e busca; o deus do kit já vem escolhido (decisão do
  usuário). Traços (até três, gravados em `personality`), terra natal e a
  história num pergaminho com "Spark an idea". O retrato escolhido sobe para
  o Storage no "Create character" e vai junto no insert (`createCharacter`
  ganhou `portraitAttachment`). Regras em `src/rules/description.ts`.
- **Fechamento ("Your hero is forged").** Depois do "Create character", como
  o protótipo "Finale · Reveal" do canvas: a cena de ~8 s (retrato e nome, os
  selos de raça, classe, alinhamento, nível e kit, os atributos cunhados, PV,
  CA, THAC0 e o melhor save, o pergaminho do que o herói leva e as páginas da
  ficha) roda enquanto o personagem é gravado. "Open your sheet" espera a
  gravação; se ela falhar, a cena mostra o erro com "Try again" e "Back to the
  Forge" (nada se perde). Com movimento reduzido, tudo aparece de uma vez.
  `src/components/ForgeReveal.tsx`.
- **Correção: THAC0 e saves no 1º nível.** A troca de classe marca o retrato
  das consequências, então um personagem de 1º nível não tinha consequência
  pendente e saía do Forge com os saves da ficha em branco (os de um homem
  comum, 16/18/17/20/19). `applyClassTables` (`src/rules/consequences.ts`)
  aplica as tabelas das classes ao criar, preservando os modificadores. Fichas
  já criadas pelo Forge no 1º nível continuam com os saves antigos até o
  jogador ajustar.

- **Imagens do Forge trocadas pelo admin (2026-11-03, v0.130.0).** Perfil Admin
  no backend (`app_admin`, `is_admin()`). Conta admin vê um lápis nos cards de
  gênero, raça e classe e nas faixas de armas, inclusive onde ainda não há arte.
  O painel mostra a imagem, as versões e "Make current"; "Bring new art" converte
  para WebP e recorta no tamanho do slot (896×1200; armas 1680×720; gênero 848×848,
  o tamanho das imagens atuais). Nenhuma versão se apaga. O mesmo componente serve
  ao Grimório. `scripts/seed-site-images.mjs` sobe as imagens do repo como versão 1.
