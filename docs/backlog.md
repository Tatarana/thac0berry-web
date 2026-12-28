# Backlog

Ideias e pendências aprovadas para depois. Cada item vira uma entrega própria
quando o usuário pedir.

## Visão geral do que está aberto (revisão de 2026-12-05)

Reúne também o que estava anotado só em outros arquivos. O detalhe fica no arquivo citado.

### iPad (pausado desde 2026-11-21, salvo dados e schema)
- Testar a v1.105 (v1.102: dados; v1.103: erros pendentes; v1.104: armaduras dos kits nos dados; v1.105: Table 18
  do Ranger; branch `data/v1.104-armaduras`, por cima de `fix/v1.103-erros` e `n3/imagem-do-desenho`) e juntar com a `main`
  (o `TODO.md` diverge).
- **Risco de perder dados:** campos e classes feitos na web que o iPad não conhece (companheiros, Psionicist vira
  Fighter, multiclasse e classe dupla, Anchorite e Gypsy, `kitSpellcasting`, `raceAbilityChoice`, itens criados...).
- Seções `PENDENTE iPad` do `TODO.md` da `main` de lá que ainda faltam (funcionalidades feitas primeiro na web):
  página 4, proficiências bônus com origem, itens criados, slots por Inteligência, itens que lançam magias,
  bônus de AC, Hit/Dmg Adj automático das armas (web v0.191.0: no iPad o campo vazio aparece vazio), caixa ARMOR (a caixa pode descontar o bônus mágico duas vezes), XP mínimo do nível.
- Erros corrigidos na v1.103 (2026-12-05, falta o teste no iPad): backup antigo descartado, ladrão Half-Elf,
  consequências apagando modificadores de save, troca de raça acumulando ajustes (também na web, v0.185.2),
  asteriscos no resumo das regras, lista de livros fixa e 3º círculo no 19º nível.
- App Store (CLAUDE.md de lá): ícone, política de privacidade, exclusão de conta no app, Apple Developer Program,
  "Entrar com Apple".

### Lembrar o usuário: testes no iPad (pedido em 2026-12-05, "não dá pra testar agora")
- **App iPad v1.105** (branch `data/v1.104-armaduras`, pacote `dist/THAC0berry-v1.105.zip`; inclui v1.102 a v1.104):
  abrir e ver os personagens; erros da v1.103 (backup antigo, ladrão Half-Elf, modificadores de save nas
  consequências, troca de raça repetida, asteriscos no resumo das regras, lista de livros, 3º círculo no 19º);
  kits abrem; "Table 18" no Ranger. Só então o merge na `main` do iPad (com o "ok").
- **Impressão da web no iPad** (v0.193.1): linhas cortadas ao meio na quebra de página, nas proficiências
  (print do usuário). Causa provável: o WebKit não quebra página dentro de coluna flex; a folha impressa passou a
  ser de blocos. Conferido só no Chrome: falta o usuário gerar o PDF no iPad.

### Tabelas citadas com consulta (aprovada em 2026-12-05)
- **Primeira entrega feita (v0.192.0): Forge e Wild Talent.** A citação vira link para uma janela só com a tabela,
  com a linha ou coluna do herói marcada e o link para a regra completa. No Wild Talent, o rótulo acima do dado
  abre a tabela e cada linha de "What the dice said" a abre com a faixa sorteada marcada. Registro das tabelas em
  `src/rules/tableRefs.ts`.
- Untutored One (decidido pelo usuário): fica como no livro (um talento aleatório, teto de três), com a opção de
  marcar os poderes na mão para quem rolou com dados reais (Forge e ficha).
- **Segunda entrega feita (v0.193.0): ficha e combate.** Salvamentos e consequências, painel psiônico, páginas de
  referência, Vistani, avisos de classe e raça, e no combate moral, surpresa, distância, reação, salvamento do
  monstro e XP. Citação sem o livro usa o da tela (`TableText book=...`).
- Tabela do Ranger corrigida nos dados para "Table 18" (2026-12-05); a cópia do iPad já foi sincronizada (v1.105).

### Multi-idioma (anotado em 2026-12-05; não implementar sem pedido)
- Descrições em inglês e português, com traduções privadas. Plano, decisões e custo em `multi-idioma.md`.

### Arte
- ~~Combinações de Dark Sun (118)~~ **feito (2026-12-06, v0.194.0)**; as 10 raças entraram em `forgeArtRaces`. Com isso, todas as combinações de raça × classe × gênero com prompt estão publicadas.
- Validação dos blocos de monstros pelo usuário (`arte-de-monstros.md`, "Pendências de validação").
- Refazer ou retocar o que está em "Imagens que exigem atenção" (mesmo arquivo).
- Monstros sem imagem: os genéricos (MC Annuals e Other Campaigns, pausados em 2026-11-26) e os incluídos no
  compêndio em 2026-12-04 (v0.180.1 e v0.181.1).
- Variantes que parecem outro monstro (Drider, Ogre Mage, Winter Wolf): pede imagem por variante no app.
- Confirmar a tela cheia nativa com um clique real.

### Regras e telas
- Ravenloft (`ravenloft.md`): esferas do Anchorite na página 4 não recalculam se o alinhamento mudar; Turn Undead
  do Anchorite (conferir no livro); pontos de ladrão do Gypsy por nível e regras centrais de Ravenloft (sem fonte).
- Kit com restrição de gênero como campo nos dados (`criacao-de-personagem.md`).
- **PDF da ficha, página 1** (relato do usuário, avaliado em 2026-11-30, voltou ao backlog): "quebra o layout". No
  Chrome não deu para reproduzir uma quebra: a página 1 sempre cabe numa folha. Mas quando passa da altura,
  `fitPages` (`PrintSheet.tsx`) aplica `zoom`, e o zoom também alarga a ficha antes de reduzir. Numa ficha cheia
  (multiclasse com kit, 8 armas, 14 perícias e ladrão), o zoom cai para 57%: a ficha é montada com uns 1250 px em vez
  de 718 px, a letra fica miúda, as grades de Ability Scores e Combat esticam e uns 10% do pé da folha ficam vazios.
  Proposta: fixar a largura da página em 190 mm ÷ zoom antes de medir, para manter o layout de 718 px e só reduzir.
  Falta o usuário dizer o navegador (Safari/iPad não foi testado) e mandar um print da quebra. Harness de teste: uma
  página Vite que monta o `PrintSheet` com uma ficha de exemplo e gera o PDF pelo Playwright (`page.pdf`).

### Conteúdo ainda não extraído (`thac0berry-data-mining/AUDITORIA_COBERTURA.md`, anterior a entregas recentes)
- NPCs das cartas (cerca de 1.000), módulo de classes, equipamento além do PHB, artigos "Heroes of X", capítulos
  de cenário (Planescape, Dark Sun, Dragonlance, Forgotten Realms, históricos).
- Qualidade: ids repetidos em magias de sacerdote, campos sempre vazios em itens mágicos, cartas em branco nos kits.

### Ideias citadas e nunca aprovadas como entrega
- Arte exclusiva para o banner da Home.
- Dados das raças não jogáveis em um módulo do mestre.
- Ferramentas do mestre otimizadas para celular (ficaram fora do M4).

## Pedidos de 2026-12-04 (aprovados, uma entrega por vez)

1. ~~Wounds no PDF e PSPs ao subir de nível~~ **Feito (v0.166.0)**: Wounds vira faixa na largura toda (impressão e
   telas < 760px); ao mudar de nível, PSPs atuais e máximo à mão seguem a Tabela 5 (`followPSPLevel`), e há o link
   "use Table 5". Em v0.167.0 o aviso verde ("What Changes") também lista o máximo e os atuais que mudaram.
2. ~~Descrição de proficiência a um clique na ficha~~ **Feito (v0.168.0)**: o nome na seção Proficiencies abre o
   `ProficiencyDetail` (por id ou nome, `proficiencyInCompendium`); sem correspondência na base, fica texto.
3. ~~Poderes psiônicos Original (CPsiH / Deck) x Revised (Skills & Powers)~~ **Feito (v0.170.0)**: seletor por
   personagem na aba Psionics (padrão Original, também nas fichas antigas), no compêndio e no Forge; `psionics.edition`
   declarado no schema (v0.171.0, gerador no repo do iPad, branch `n3/imagem-do-desenho`).
4. ~~Mapa de poderes psiônicos na ficha e no compêndio~~ **Feito (v0.171.0)**: `PsionicMap` (o do Forge); "power map"
   na aba Psionics (aprende e esquece pelas regras; esconder um livro não apaga poderes) e "List / Map" no compêndio,
   só consulta (Psionic Enhancements ficam só na lista).
5. ~~Modo visualização na web otimizado para celular, principalmente a ficha do personagem.~~ **Feito (M1 a M4,
   v0.177.0 a v0.183.0)**.
   Decisões (2026-12-04): foco em **consulta** (não é para jogar na mesa), só leitura; só a parte do jogador; no
   celular a ficha abre na consulta, com a ficha em papel a um toque.
   - ~~M1. Estrutura, Hero e Fight~~ **Feito (v0.177.0)**: `QuickView` até 640px (vitais fixos, abas embaixo, "quanto
     preciso tirar" contra a AC escolhida). Na ficha compartilhada, a coluna que dizia THAC0 nas armas era o ajuste de
     acerto: corrigida.
   - ~~M2. Magic (magias, grimório, psiônicos)~~ **Feito (v0.178.0)**: aba Magic com o dia escolhido, memorizadas
     por círculo (gastas riscadas, espaços vazios), magias de itens, esferas, grimório por nível, psiônicos e Wild
     Talent; tocar no nome abre a descrição. Corrigido em v0.178.1: magias memorizadas do catálogo (o slot guarda só
     o id) não apareciam aqui nem na ficha compartilhada.
   - ~~M3. Bag, More e a ficha compartilhada no celular~~ **Feito (v0.179.0)**: aba Bag (moedas, itens mágicos com
     descrição, posses, equipamento, carga), aba More (proficiências, idiomas e aliados, descrição, história,
     experiência, caderno), "Paper sheet" no alto; o link compartilhado usa a mesma consulta (sem Bag se o
     equipamento estiver oculto), com "Full sheet" no alto.
   - ~~M4. Ajustes nas outras telas (início, lista, compêndio, Forge)~~ **Feito (v0.183.0)**: até 640px, início com
     as três entradas em linha, compêndio em duas colunas, filtros dos compêndios atrás do botão "Filters"
     (`PhoneFilters`), alvos de toque maiores e a trilha da Forja numa linha só (nome só da etapa atual). No
     computador nada muda. As ferramentas do mestre ficaram de fora (só a parte do jogador).
6. Mecânica para comportar o **Wild Talent** (psiônico de quem não é Psionicist) e, depois, o kit **Untutored One**.
   Decisões (2026-12-04): tabelas do CPsiH; metade da chance para conjuradores arcanos e divinos (menos druida) e
   não humanos; automático em campanha de Dark Sun.
   - ~~A. Wild Talent na ficha~~ **Feito (v0.172.0)**: teste (chance explicada, dado do app ou digitado, riscos 97+),
     Tabelas 12 e 13 com pré-requisitos de graça, PSPs próprios (+4 por nível, no aviso verde), "Use" e detalhe
     (`src/rules/wildTalent.ts`, `WildTalentBlock`); campos `pspCurrent` e `edition` no schema.
   - ~~B. Etapa opcional de Wild Talent no Forge~~ **Feito (v0.173.0)**: etapa "The Latent Mind" para quem não é
     Psionicist (`ForgeWildStep`), depois do equipamento e das perícias de ladrão: pode seguir sem tentar; o que saiu
     nos dados fica guardado (voltar não rola de novo); o teste passo a passo agora é o mesmo da ficha
     (`wildProgress`). Os +4 PSPs por nível valem dos níveis ganhos depois do teste.
   - ~~C. Kit Untutored One~~ **Feito (v0.174.0)**: wild talent ao acaso (sem teste de chance), no máximo 3 poderes
     fora dos limites, PSPs somados ao poço psiônico (+4 por nível, junto com a Tabela 5); poder (ou pré-requisito) já
     escolhido vira "enhanced" (campo `enhanced` em `PsionicPowerEntry`); modos de defesa ocupam vaga de Telepatia.
     No Forge a etapa "The Wild Gift" vem depois dos poderes e é obrigatória; na ficha, "roll the wild talent".
   - ~~D. Tabelas revisadas do *The Will and the Way* (apêndice C), como opção~~ **Feito (v0.182.0)**: escolha
     "Power tables" no teste (ficha e Forge) antes da primeira rolagem; o padrão segue o CPsiH. Tabela I (disciplina),
     II a VI (devoções), VII (ciências), no máximo 3 talentos (`src/rules/wildTalentWatW.ts`). Corrigidos erros do
     texto minerado (nomes e as faixas sobrepostas da Tabela II); interpretação das notas: resultado fora do limite
     não vale e se rola de novo, e o limite de uma rolagem repetida passa à tabela indicada pela I.

7. **Compartilhar a ficha por link, sem login** (aprovado em 2026-12-04; o desenho para celular fica na entrega do
   item 5).
   - ~~A. Link, janela Share e a vista "Hero"~~ **Feito (v0.175.0)**: o dono liga e desliga o link (`#/s/<código>`),
     escolhe mostrar equipamento/dinheiro e história; o visitante vê o herói e abre as descrições; nunca saem caderno,
     campanha nem nome do jogador. Backend: tabela `character_share` e a função `shared-character` (precisam estar
     publicadas no Supabase). Publicado em 2026-12-04; em v0.175.1, sem retrato nem arte fica só a silhueta, e a etiqueta do poder usa a disciplina da ficha.
   - ~~B. Vista "Full sheet" (páginas oficiais só leitura + PDF) e QR~~ **Feito (v0.176.0)**: `SharedFullSheet`
     (ficha, dia de magias mais recente, psiônicos, grimório e Imprimir / PDF) e `QrCode` na janela Share
     (`qrcode-generator`, aprovado); com o equipamento oculto, os itens que entram na CA aparecem como "Hidden item".
   - C. Opcional, **adiado** (2026-12-04): prévia no WhatsApp com rosto e nome (função pequena na AWS).
8. ~~**Fate Link** como Clairsentience.~~ **Feito (2026-12-05, v0.185.1)**: a base estava certa (Telepathy, corrigida
   em 2026-11-02 com outros poderes; a categoria Clairsentience é sobra da wiki e a web não a usa). A ficha gravava
   disciplina e tipo no poder aprendido: agora, ao abrir (também a compartilhada), o poder acompanha a base
   (`syncPowerEntries`), e vai no próximo salvamento. Disciplinas assumidas não mudam: a ficha avisa, e poder de
   disciplina não assumida deixou de sumir da lista.

## Itens que lançam magias (power.uses), demais livros

Feito (2026-10-24): `power.uses` nos itens do DMG (Rods/Staves/Wands, anéis e
itens diversos; `scripts/add_magic_item_uses.py` no `thac0berry-data`). Os
itens dos outros livros (Encyclopedia Magica, revistas, cenários) foram feitos
nos lotes abaixo, **encerrados em 2026-11-29**. Item sem `power.uses` ainda entra
na spell sheet se tiver o `power.spell` antigo.

Lotes (curadoria em `thac0berry-data/scripts/magic_item_uses.json`, lista e dúvidas em
`thac0berry-data/docs/usos-de-itens-magicos.md`; leitura dividida entre subagentes e revisada):
- ~~Lote 1: Rods/Staves/Wands~~ **Feito (2026-11-28, v0.157.0)**: 260 itens, 839 funções; 54 de fora.
- ~~Lote 2: anéis~~ **Feito (2026-11-28, v0.158.0)**: 139 anéis, 251 funções; 129 de fora; 4 passivos com `[]`.
- ~~Lote 3: Miscellaneous, parte 1 (até "Crown of the Void")~~ **Feito (2026-11-28, v0.159.0)**: 388 itens, 583 funções;
  370 de fora.
- ~~Lote 4: Miscellaneous, parte 2~~ **Feito (2026-11-29, v0.160.0)**: 434 itens, 744 funções; 324 de fora.
- ~~Lote 5: Miscellaneous, parte 3~~ **Feito (2026-11-29, v0.161.0)**: 427 itens, 737 funções; 331 de fora.
- ~~Lote 6: Miscellaneous, parte 4~~ **Feito (2026-11-29, v0.162.0)**: 429 itens, 795 funções; 332 de fora.
  Miscellaneous fechados: 1.678 itens com funções nos lotes 3–6.
- ~~Lote 7: armas, armaduras e escudos~~ **Feito (2026-11-29, v0.163.0)**: 390 itens, 690 funções;
  761 de fora (passivos e efeitos de golpe). Poções e pergaminhos ficam de fora (gastos inteiros).
  Fim dos lotes: 2.471 itens com funções além dos 93 do DMG.

## ~~Bônus de AC dos itens mágicos, segunda etapa~~ Feito (2026-11-28, web v0.154.0)

Bracers of Defense (`src/rules/armorClass.ts`): reconhecidos pelo nome ("Bracers of Defense",
não os "of Defenselessness"); a CA deles vem do nome ("AC 4", "(AC2)", "6") ou é digitada na
linha de Magic Items (ali o campo guarda a CA, não um bônus). Sem armadura trocam a CA base
(caixa ARMOR sem o escudo ≥ 10) pela deles; somam com escudo (comum e mágico), anel e manto
(confirmado pelo usuário no DMG); com armadura (caixa abaixo de 10 sem o escudo, ou armadura
mágica nos itens) não valem e a ficha diz o motivo; dois pares: vale o melhor. Ficam fora do
aviso "contariam duas vezes". Testes em `tests/armorClass.test.ts`.

## Regras e kits do Complete Book of Elves e livros "Complete" (2026-11-16, web v0.140.0)

Feito: o `thac0berry-data` ganhou 202 regras (CBE, CWH, CBN, TOM; `scripts/add_mined_rulebooks.py`) e
30 kits (`scripts/add_elf_and_misc_kits.py`): os 11 do CBE no grupo novo **Demihuman** (subclass Elf,
só para elfos), mais kits de Rogues of the Realms, Elves of Athas, Planewalker's Handbook, Chronomancer
Book e Age of Heroes. Decisões do usuário: kit multiclasse aparece a quem tem qualquer classe dele
(`classEligibility.combination` avisa se a ficha não é essa multiclasse; só aviso); a regra "kit de
guerreiro/ladrão só classe única" vale só para kits dos Complete Handbooks. Testes: `tests/elfKits.test.ts`.
Compêndio: página `/compendium/kits/demihuman`; resumos de kit sem os `*` na tela.

### Kits da Dragon Magazine (v0.140.0)

119 kits (`scripts/add_dragon_magazine_kits.py` no `thac0berry-data`), incluindo o Spellarcher (Demihuman/Half-Elf,
Fighter/Mage). Os 12 do artigo "The Complete Half-Elf" vão para Demihuman/Half-Elf; os 6 anões e 2 avariel também.
Classe lida da página, não do `classGroup` minerado. 19 kits de fora (Masque of the Red Death, dragões, 9 ambíguos;
ver o README do `thac0berry-data`). `mechanics` quase vazio (requisitos e proficiências só no texto). Teste:
`tests/elfKits.test.ts` (inclui "todo kit aparece no compêndio"). ~~Pendências: decidir os 9 ambíguos; nome duplicado
"Forester" (CFH).~~ **Feito (2026-11-28, v0.156.0)**, ver "Kits que faltavam".

Pendências:
- ~~Ícone do tile "Demihuman Kits" do Compêndio~~ **Feito (2026-11-29, v0.164.0)**: medalhão de bússola como os
  outros kits (arco élfico, machado anão, escudos de elfo, anão e halfling/gnomo); original em `forge-art/icons`.
- ~~**Raças em dados**~~ **Feito (2026-11-20, v0.147.0)**, ver "Raças em dados" abaixo.
- iPad: dados sincronizados em 2026-12-05 (v1.102, branch `n3/imagem-do-desenho`, CI verde), **falta testar no
  iPad e juntar com a `main`**; o iPad ainda usa `bookOrder` fixo, então CWH/CBN/TOM/CBE não aparecem lá até isso
  mudar.
- ~~Os outros kits minerados fora do app~~ **Feito (2026-11-20, v0.148.0)**, ver "Kits que faltavam" abaixo.

## Raças em dados (2026-11-20, web v0.147.0)

Feito: `races.json` no `thac0berry-data` (schema `race.schema.json`; gerado por `scripts/build_races.py` a partir da
mineração + `scripts/race_curation.json`) substitui as tabelas fixas de `raceKit.ts`. Relatório das divergências e das
raças escondidas: `thac0berry-data/docs/racas-divergencias-2026-11.md`.

- **As 17 raças de antes** (6 PHB, 10 planares, Half-Vistani; o texto da ficha não mudou) têm os valores do app como
  verdade; o teste de não-regressão (`tests/raceKitSnapshot.test.ts` + fixture gerado com o código antigo) compara
  ~50 funções públicas de raça/multiclasse/combos para elas.
- **83 jogáveis** (17 de antes + 10 Dark Sun + 17 subraças Core dos Complete Books + Nathri e Nethling em Planescape +
  5 do Sea of Fallen Stars em Forgotten Realms + Half-Greyhawk Dragon + 22 dragões do Council of Wyrms + 9 do Spelljammer).
  Council of Wyrms e Spelljammer só não aparecem porque o cenário está em construção (`raceSelectable` o garante).
  Escondidas (`playable: false`): 30 humanoides, 18 de cenários fora do Forge (Dragonlance, Kara-Tur, Savage Coast, Celts,
  Vikings), 2 duplicatas e 26 "para decisão do usuário".
- **Carregamento:** `main.tsx` carrega `races.json` antes do primeiro render (`loadRaces()` em `src/data/races.ts`) e o
  entrega a `setRaceData` (registro em `raceKit.ts`); as funções seguem síncronas e com as mesmas assinaturas
  (`allRaces`, `singleClassBonus` e `demiBardKits` são objetos preenchidos no lugar). Nos testes, `tests/setup-races.ts`
  (`--import` no script `test`). O texto longo do livro vai para `races-content.json`, lido só no detalhe (`RaceDetail`).
- **Subraças (`baseRace`)** valem para kits (um kit "Elf" aceita Drow, Grey Elf, Athasian Elf; "Any except elf" as
  exclui), imagem do Forge (cai na da raça-base), "é humano?" (classe dupla do Athasian Human), Gypsy/Anchorite e a tabela
  de altura/peso/idade. Regras (bônus de CON nos testes, sono/charme do elfo, bônus de combate, Endurance, demi-bardo) só
  vêm da raça-base quando o texto da subraça traz "Standard <Raça> Abilities" (o script copia; Drow fica sem a resistência
  do elfo). Limites de nível, requisitos, ajustes e combinações são sempre os da própria raça.
- **Classes que o app não tem** (Defiler, Preserver, Shaman…) ficam no JSON e são ignoradas em limites e
  combinações; uma raça nova só combina com as 13 classes do app. O Gladiator entrou em 2026-12-06 (web v0.195.0,
  `docs/dark-sun-gladiator.md`); as perícias novas do CGH e o iPad ficam para depois.
- **Seletores:** o Forge e a troca de raça da ficha mostram só raças jogáveis do Core e dos cenários da campanha (a raça
  atual fica sempre), agrupadas por origem (Player's Handbook, Subraces, cada cenário). Isto muda a decisão de 2026-10-17
  para a ficha: antes a lista mostrava tudo e só avisava; agora a raça de cenário fora da campanha só aparece se a campanha
  não restringir cenários. Aviso de cenário (`raceSettingWarning`, `settingFit`) continua para fichas já existentes. Cada raça
  tem ⓘ/"About" com os dados e o texto do livro. Raça nova sem arte usa a imagem da raça-base ou o "Art coming".
- `forgeArtRaces` (forgeCombos.ts): as raças com arte de combinação (e que entram no banner da Home); a raça nova
  entra ali quando a arte vier.
- Pendências: o usuário decidir as "para decisão" (lista no relatório); `races.json` já está no iPad
  (v1.102), mas o app não o lê; regras especiais das raças novas ficam só em texto (drow, thri-kreen, mul…); arte das raças novas:
  ~~retratos das 17 subraças Core~~ **feito (2026-11-29)**, 34 imagens (prompts em `docs/forge-arte.md`); combinações raça × classe
  × gênero: ~~Planescape (Nathri, Nethling) e Greyhawk (Half-Greyhawk Dragon), 22~~ **feito (2026-11-29, v0.165.0)**, as
  três raças entraram em `forgeArtRaces` (e no banner da Home); ~~Core, 122~~ **feito (2026-12-05, v0.184.0)**, as 17 subraças
  entraram em `forgeArtRaces`; ~~Forgotten Realms, 52~~ **feito (2026-12-05, v0.185.0)**, as 5 raças do Sea of Fallen Stars; ~~Dark Sun, 118~~ **feito (2026-12-06, v0.194.0)**, as 10 raças entraram em `forgeArtRaces`.
- ~~Stout/Tallfellow Halfling "+1 DEX or CON/WIS"~~ **Feito (2026-11-28, v0.155.0)**: `abilityScoreAdjustmentChoice`
  no `races.json` (DEX é o padrão) e `raceAbilityChoice` na ficha; o jogador escolhe no Forge (etapa da raça) e na
  ficha, ao lado da Raça; trocar desfaz o +1 de antes (`setRaceAbilityChoice`). Ficha sem o campo = DEX. O iPad
  ignora o campo (se salvar por cima, a escolha se perde). Tallfellow: WIS mínimo 37 → 7.


## Kits que faltavam (2026-11-20, web v0.148.0)

Feito: 234 kits novos no `thac0berry-data` (`scripts/add_missing_kits_2026_11.py`; relatório em
`thac0berry-data/docs/kits-faltantes-2026-11.md`): 100 jogáveis (Skills & Powers, Complete Books de anões e de
gnomos/halflings, Sages & Specialists, Necromancers...), 58 de cenário em construção, 76 escondidos. Web:
- `kit.playable === false` (campo novo, `hiddenReason`, `note`) e os kits de cenário em construção saem do Forge e do
  seletor da ficha (`kitSelectable` em `src/rules/raceKit.ts`, como `raceSelectable`); o kit já escolhido continua à vista.
  Isto também esconde o `Dragon Psionicist` (Council of Wyrms), que aparecia em "todos os mundos".
- Compêndio mostra todos, com o cenário ao lado do livro e o aviso dos escondidos (`kitAvailabilityNote`);
  subclasses novas: Gnome, Halfling (Demihuman), Gladiator (Warrior), Tradesman (Rogue), Mystic (Priest).
- Testes: `tests/missingKits.test.ts`; `tests/elfKits.test.ts` ajustado (a regra "todo kit aparece no compêndio" vale
  também para os escondidos).

Pendências (decisão do usuário):
- ~~Os 11 kits `undecided` e a prateleira dos Skills & Powers~~ **Decidido (2026-11-28, v0.156.0)**: Skills & Powers
  fica como está (8 classes do PHB, prateleira por arquétipo). Jogáveis: Rogues of the Moonsea (aviso de NPC na nota),
  Mystery Man e Zande Witch Woman (Mage), Tribal Scout (Thief), Boszorkany (Cleric), Alakvalt e Sarkany (Ranger).
  Seguem escondidos: Manikin e Dragon PC/Sage/Ward (esperam dragão jogável). Tabela em
  `thac0berry-data/docs/kits-faltantes-2026-11.md`.
- Tirar do escondido, quando o usuário quiser: humanoides (precisa das raças jogáveis), Red Steel/Glory of Rome
  (precisam do cenário no Forge). ~~Gladiator de Dark Sun~~ **Feito (2026-12-06)**: classe e 7 kits jogáveis.
- ~~`Forester` duplicado~~ **Feito (2026-11-28)**: o do Demihumans of the Realms virou "Forester - Faerûn"; os 35 kits
  desse livro estavam marcados como Complete Handbooks e agora têm o livro certo e o cenário Forgotten Realms (com isso
  só aparecem no Forge em Forgotten Realms e perdem o aviso "só classe única" dos Complete Handbooks). Courier (avariel) escondido por raça enquanto Skywarden e Talon seguem visíveis.
9. **Animal Companions** (2026-12-04): no AD&D 2e não é habilidade de classe do druida; vem de Animal Friendship, Find
    Companion ou dos seguidores do ranger. Decisão: espaço sempre em Druida e Ranger; outras classes acrescentam.
    - ~~A1. Ficha em papel e consulta no celular~~ **Feito (v0.180.0)**: aba Animal Companions (pata), animal do
      compêndio de monstros (ou à mão), PV rolados, truques, limite de DV do Animal Friendship (avisa, não bloqueia).
      Campo `companions`, web primeiro (o iPad não o conhece: salvar a ficha no iPad o apaga).
    - ~~A2. Companheiros na ficha compartilhada e no PDF~~ **Feito (v0.181.0)**: quadro no link (computador e celular),
      parte própria na ficha completa do link e opção "Animal Companions" no Imprimir / PDF (druida e ranger; nas outras
      classes vão na página 2). Migração `20261204222829` aplicada em produção.
10. ~~Compêndio de monstros sem alguns animais comuns (urso, leão, cavalo, raposa...)~~ Feito (v0.180.1, 2026-12-04):
    os valores estavam numa tabela da página e o extrator as descartava; entraram 12 páginas (Bear, Great Cat, Horse,
    Camel, Elephant e os grupos de mamíferos). A escolha de companheiro também busca pelos apelidos.
    **Completado (v0.181.1):** as outras 113 páginas no mesmo formato (Dinosaur, Bird, Snake, Lizard, Spider, Beetle,
    Genie, Sprite, Slaad, Modron...); o compêndio passa a 2511 monstros. Ficam fora o quadro-resumo "Dragon (Mystara)"
    e as páginas de informação geral, que não trazem ficha. A mineração virou o repo `thac0berry-data-mining`.
11. **Conferir no livro o Stunjelly** (Ooze/Slime/Jelly I; anotado em 2026-12-04, o usuário vê depois): a wiki traz
    17 dados de vida; pelo THAC0 17 e XP 420, o provável é 4. Ficou como na wiki. Se corrigir: `MANUAL` em
    `thac0berry-data/scripts/build_monsters.py` (mudança de dados, com "ok").
12. ~~Druida sem folha de magias~~ **Feito (v0.181.2, 2026-12-04)**: a aba Spell Sheets aparece para quem tem magias
    mesmo sem folha; em campanha o "First day" nasce ao abrir a ficha (antes, só multiclasse); sem campanha, botão
    "start the first day" (folha sem sessão; no iPad a folha só nasce em campanha).
