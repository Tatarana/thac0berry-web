# Dark Sun: a classe Gladiator

Classe de Dark Sun (Dark Sun Campaign Setting revisado, "Gladiator (DSC)"; Complete Gladiator's
Handbook, "Gladiator Abilities (CGH)"), **feita primeiro na web** como Anchorite e Gypsy
(`docs/ravenloft.md`): o iPad lê classe desconhecida como Fighter. Entrega de 2026-12-06 (web v0.195.0),
aprovada pelo usuário ("Gostei da proposta. Pode implementar").

## O que a classe é no app

- Grupo **Warrior**: d10, THAC0, saves e espaços de arma como o Fighter. A página do DSC não traz tabela
  própria; é uma **suposição documentada** (a mesma do dado: regra `dsc_ch02_gladiator`).
- XP da PHB Tabela 14 (a do paladino e do ranger), com +10% de XP com Força 16 ou mais (`primeRequisites`).
- Atributos mínimos: Força 13, Destreza 12, Constituição 15 (só aviso, `darkSunWarnings`). Qualquer alinhamento.
- Todas as raças podem; os **limites de nível** vêm do `races.json` (`classLevelLimits` com `Gladiator`): elfo 10,
  halfling 12, meio-gigante 14, pterran 14, thri-kreen 15, anão, meio-elfo, mul e humano sem limite. A
  Aarakocra não tem limite no dado: o app avisa que ela não pode (só aviso).
- Aparece no seletor de classe quando a campanha tem o cenário **Dark Sun** (`classCampaignSetting`); na ficha
  sempre, só avisa se a campanha não tem o cenário.
- Habilidades (`src/rules/darkSun.ts`): proficiente em todas as armas (sem penalidade de não proficiência),
  especialização em várias armas, já na criação (`specializationRule.multiple`); combate sem armas ±4;
  *armor optimization* +1 na CA a cada 5 níveis com armadura (`armorOptimizationBonus`; a ficha mostra o valor
  numa tabela "Gladiator abilities", sem somar à CA); seguidores no 9º nível.
- **Nunca multiclasse** (CGH): fora de `multiClassOptions` e com aviso se a ficha tiver outra classe.
- Os 7 kits do CGH (Arena Champion, Beast Trainer, Gladiatorial Slave, Jazst, Montare, Professional Gladiator,
  Reaver) deixaram de ser escondidos: `allowedClasses: ["Gladiator"]`.

## Dados (thac0berry-data, commit 4aeccc7)

`scripts/add_gladiator_dsc.py`: regra `dsc_ch02_gladiator`, os 7 kits e `Gladiator` no enum
`CharacterClass` do `library.schema.json` (tipos da web regenerados com `npm run types`).

## Fica de fora

- As novas perícias do CGH (Arena Acting, Dirty Tricks, Massage, Tactics, Taunting, Weakness
  Identification) e o custo de 1 espaço do Tumbling ainda não estão nos dados de perícias.
- Pontos de vida após o 9º nível, progressão de ataques por rodada: sem fonte no dump; vale o grupo Warrior.
- iPad: ler `Gladiator` como Fighter até a classe entrar lá (sincronizar com `Scripts/sync_data.py` no ciclo do iPad).

## Arte

20 imagens: `class-gladiator-male/female` e `combo-<raça>-gladiator-<gênero>` para as 9 raças de Dark Sun
com limite de nível (`forgeCombos`: 505 combos). Raças de outros mundos usam a genérica da classe.
Prompts em `docs/forge-arte.md` ("Gladiator de Dark Sun").
