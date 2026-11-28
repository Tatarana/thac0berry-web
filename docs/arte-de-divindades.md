# Ilustrações de divindades e heróis

Uma imagem em paisagem (1536×1024) por registro de `deities.json` (434: divindades e os 48 heróis
mortais), mostrada no topo da ficha do Compêndio, com tela cheia e lápis de admin (mesmo
componente `SlotArt` dos monstros). Sem imagem, só o admin vê o lápis; os demais não veem moldura.

- Slot `deity/<id>` (o mesmo para herói e deus), tamanho em `slotSize`. Fora da lista geral de
  imagens do site (`refreshSiteImages`); `useDeityImage` busca todos os `deity/%` numa consulta
  só, em cache até a próxima troca.
- Publicar: `node scripts/add-site-art.mjs deity <id> <arquivo> [--dry-run] [--new-version]`.
  Valida o id em `thac0berry-data/data/deities.json` (`DATA_DIR` em worktree) e recusa slot que
  já tem versão, salvo `--new-version`, que ACRESCENTA outra (nada é apagado; a antiga fica no
  histórico). Mesmas credenciais de `~/.thac0berry/monster-art-upload.env`; o usuário IAM precisa
  gravar em `deity/*` (senão: "the upload user is not allowed to write deity/*").
- Monstro: `node scripts/add-site-art.mjs monster <id> <arquivo>`; `add-monster-image.mjs <id>
  <arquivo>` continua valendo (atalho). Trocar imagem publicada: `... monster <id> <arquivo> --new-version`.
- Fila dos heróis: `node scripts/hero-art-step.mjs next|ingest|skip|sheet|publish|wait ...` sobre
  `../forge-art/heroes/<bloco>.json` (mesmo formato dos blocos de monstros: id, subject, accuracy,
  scale, setting); ou `monster-art-step.mjs ... --dir <pasta> [--kind monster|deity]`.
- A Edge Function `site-image-upload` (lápis) precisa aceitar slots `deity/*` no backend.
## Divindades de Faerûn (2026-11-27)

As 79 divindades do panteão Faerûnian (Faiths & Avatars e Powers & Pantheons) estão publicadas
(versão 1). O bloco com cena, acurácia, escala e cenário de cada uma está em
`../forge-art/deities/block-fr.json`; os originais, em `../forge-art/deities/<id>.png`, com backup.
Cada cena segue a descrição do avatar no livro. Ressalvas leves aceitas: a roda dentada de Gond
(símbolo do livro, 4 raios) e o punho da espada de Helm lembram cruz; Garagos pode ter 5 ou 6
braços; o rosto de Savras não ficou cristalino.

## Divindades de Dragonlance (2026-11-28)

As 22 divindades do panteão de Krynn (Tales of the Lance) estão publicadas (versão 1). Bloco em
`../forge-art/deities/block-dl.json`; originais em `../forge-art/deities/<id>.png`, com backup.
Paladine aparece como Fizban, seu avatar do livro, com o dragão de platina ao fundo; para quem o
livro não descreve avatar (High God, Chislev, Zivilyn, Takhisis), a cena segue a descrição do
deus. Ressalva leve aceita: a espada de fogo de Sirrion lembra uma tocha.

## Divindades semi-humanas (2026-11-28)

As 38 divindades semi-humanas escolhíveis no Forge (Monster Mythology: drow, duergar, anões,
elfos, gnomos, halflings e svirfneblin) estão publicadas (versão 1). Bloco em
`../forge-art/deities/block-dh.json`; originais em `../forge-art/deities/<id>.png`, com backup.
Para Zinzerena e Arvoreen, sem avatar no livro, a cena segue a descrição da divindade.
Escudos (2026-11-28, pedido do usuário): escudo só existe se estiver preso ao antebraço e
seguro por esse braço; nada flutuando, na cintura ou nas costas; sem mão livre, sem escudo.
Moradin, Laduguer, Arvoreen (agora sem escudo), Kiri-Jolith e Valkur foram refeitos e estão na
versão 2. A regra entrou no sufixo fixo dos prompts (`mH` no localStorage do chatgpt.com).

## Deuses de monstros (2026-11-28)

As 90 divindades dos panteões de monstros de Monster Mythology (beholders, licantropos, derro,
dragões — inclui a Tiamat de MM, registro diferente da de Faerûn —, gigantes, goblinoides,
illithids, kobolds, Lost Gods, myconids, orcs, povos escamosos, do mar, do céu e silvanos) estão
publicadas (versão 1). Bloco em `../forge-art/deities/block-mg.json`; originais em
`../forge-art/deities/<id>.png`, com backup. Escudos conferidos de perto: todos presos ao braço.
Shekinester (naga, sem braços) ficou com o espelho apoiado numa pedra.

## Mitologias do mundo real (em andamento, 2026-11-28)

158 divindades de Legends & Lore (indígenas americanos, astecas, celtas, chineses, egípcios,
gregos, indianos, japoneses, Nehwon, nórdicos e africanos). Decisão do usuário: retratar com
respeito. Para as tradições ainda vivas (indígena americana, chinesa, hindu, xintoísta, africana),
o prompt segue a iconografia tradicional, com tom reverente, sem caricatura nem violência, e não
as descrições estranhas do livro (por exemplo Kali, Rudra, Shiva, Raiden e a ligação de Nyame com
beholders). Bloco em `../forge-art/deities/block-rw.json`.

56 publicadas (versão 1): indígenas americanos, astecas, celtas, chineses e 4 egípcias. O limite
diário de imagens do ChatGPT acabou; faltam 102, começando pelos egípcios (Anhur foi refeito no
prompt: saiu com cabeça de leão e dois braços; a imagem descartada está em `deities/rejeitadas/`).
