// Bloco psiônico (src/rules/psionics.ts), CPsiH cap. 1.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as P from '../src/rules/psionics.ts'

test('Tabela 4: progressão', () => {
  assert.deepEqual(P.progression(1), { disciplines: 1, sciences: 1, devotions: 3, defenseModes: 1 })
  assert.deepEqual(P.progression(9), { disciplines: 3, sciences: 5, devotions: 14, defenseModes: 5 })
  assert.deepEqual(P.progression(25), P.progression(20))
})

test('Tabela 5: exemplo do livro (Rowina, Wis 17, Con 16, Int 12)', () => {
  const rowina = { wisdom: 17, constitution: 16, intelligence: 12 }
  assert.equal(P.pspMaximum(1, rowina), 25)
  // A cada nível, 10 + modificador de Sabedoria (+2): 12.
  assert.equal(P.pspMaximum(2, rowina), 37)
})

test('Tabela 5 não cobre: fica para o jogador', () => {
  assert.equal(P.pspMaximum(1, { wisdom: 14, constitution: 10, intelligence: 10 }), null)
  assert.equal(P.pspMaximum(1, { wisdom: 19, constitution: 10, intelligence: 10 }), null)
  assert.equal(P.pspMax({ pspMaxOverride: 40 }, null), 40)
  assert.equal(P.pspMax(null, 25), 25)
})

test('power score do personagem e alcance curto', () => {
  const abilities = { strength: 10, dexterity: 14, constitution: 15, intelligence: 16, wisdom: 17, charisma: 12 }
  assert.deepEqual(P.powerScoreFor({ raw: 'Int -3', baseAbility: 'Intelligence', modifier: -3 }, abilities), { value: 13, label: 'Int −3' })
  assert.deepEqual(P.powerScoreFor({ raw: 'Wis', baseAbility: 'Wisdom', modifier: 0 }, abilities), { value: 17, label: 'Wis' })
  // O texto vale quando o campo numérico dos dados está errado ("Cha –2" gravado com 0).
  assert.deepEqual(P.powerScoreFor({ raw: 'Cha –2', baseAbility: 'Charisma', modifier: 0 }, abilities), { value: 10, label: 'Cha −2' })
  assert.equal(P.powerScoreFor({ raw: '—', baseAbility: 'Special', modifier: 0 }, abilities), null)
  assert.equal(P.shortRange('special (50 yards - Revised)'), 'special')
  assert.equal(P.shortRange('50 yards'), '50 yards')
})

test('custos, contagem e XP', () => {
  assert.equal(P.initialCost('8+4/round'), 8)
  assert.equal(P.initialCost('contact'), null)
  assert.deepEqual(P.powerCounts([{ id: 'a', name: 'X', tier: 'Science' }, { id: 'b', name: 'Y', tier: 'Devotion' }, { id: 'c', name: 'Z' }]), { sciences: 1, devotions: 2 })
  assert.deepEqual(P.psionicXP([{ psp: 8 }, { psp: 4 }]), { psp: 12, avoided: 0, xp: 120 })
  // Evitar combate vale 15 XP por PSP (Tabela 3).
  assert.deepEqual(P.psionicXP([{ psp: 8 }, { psp: 4, avoidedCombat: true }]), { psp: 12, avoided: 4, xp: 140 })
})

test('mudar de nível leva os PSPs gravados (atuais e máximo à mão)', () => {
  // Wis 17: 12 PSPs por nível.
  assert.equal(P.pspPerLevel(17), 12)
  assert.equal(P.pspPerLevel(14), null)
  const p = { pspMaxOverride: 40, pspCurrent: 10 }
  assert.deepEqual(P.followPSPLevel(p, 2, 3, 17), { pspMaxOverride: 52, pspCurrent: 22 })
  // O campo Level grava a cada tecla: de 9 para 10 passa por 1, sem perder nada.
  assert.deepEqual(P.followPSPLevel(P.followPSPLevel(p, 9, 1, 17), 1, 10, 17), { pspMaxOverride: 52, pspCurrent: 22 })
  // Nada gravado: continua calculado e cheio.
  assert.deepEqual(P.followPSPLevel({ pspCurrent: null }, 1, 5, 17), { pspCurrent: null, pspMaxOverride: undefined })
  // Sabedoria fora da tabela: não mexe.
  assert.deepEqual(P.followPSPLevel(p, 2, 3, 14), p)
})

test('poder aprendido acompanha a disciplina e o tipo da base (Fate Link)', () => {
  const base = [{ id: 'fate_link', discipline: 'Telepathy', powerTier: 'Science' }]
  const psi = {
    ...P.emptyPsionics(),
    disciplines: ['Clairsentience'],
    primaryDiscipline: 'Clairsentience',
    powers: [
      { id: '1', powerID: 'fate_link', name: 'Fate Link', discipline: 'Clairsentience', tier: 'Science', enhanced: true },
      { id: '2', powerID: null, name: 'Homebrew', discipline: 'Clairsentience', tier: 'Devotion' },
    ],
  }
  const next = P.syncPowerEntries(psi, base)
  assert.deepEqual(next.powers[0], { ...psi.powers[0], discipline: 'Telepathy' })
  assert.equal(next.powers[1], psi.powers[1])
  assert.deepEqual(next.disciplines, ['Clairsentience'])
  assert.deepEqual(P.untakenDisciplines(next), ['Telepathy'])
  assert.equal(P.syncPowerEntries(next, base), next)
})
