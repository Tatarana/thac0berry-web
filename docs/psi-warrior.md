# Psi Warrior (classe HomeBrew)

Classe da mesa do usuário, entregue em 2026-12-31. Os valores abaixo são as respostas do
mestre; o texto que o jogador lê está no compêndio (`hb_ch01_psi_warrior`). Regras em
`src/rules/psiWarrior.ts`; testes em `tests/psiWarrior.test.ts`.

- Grupo Warrior. O que não está aqui é do Fighter (XP, ataques por rodada, Força
  excepcional, bônus de Constituição, especialização, vagas de proficiência, limite racial).
- Sem kits, multiclasse nem classe dupla. Aparece para todos, com o selo HomeBrew.
- Mínimos: STR 13, INT 12, WIS 15, CON 11. Requisitos primários: STR e WIS.
- Humanos e meio-elfos; as outras raças só mostram o aviso "DM's approval".
- PV: d8 até o 9º nível, depois +3 fixos.
- THAC0 e saves próprios (saves = o melhor entre Warrior e Psionicist em cada nível).
- Armadura até studded leather, e escudo; acima disso, só o aviso sobre os PSPs.
- Psionic Detection de graça (`grantedBy.kind = "class"`).
- Nonweapon dos grupos General, Warrior e Psionicist no custo normal (pedido do usuário, 2027-01-01).
- PSPs: Tabela 5 no 1º nível, depois 8 + modificador de Sabedoria.
- Poderes: só os 39 da lista (`exclusiveClasses`), em 4 disciplinas abertas, sem primária,
  pré-requisitos nem modos de defesa. O Psionicist e o wild talent não os alcançam.
- 20 no teste: gasta todos os PSPs do poder quando o texto do poder diz isso.

O iPad não conhece a classe e a lê como Fighter.
