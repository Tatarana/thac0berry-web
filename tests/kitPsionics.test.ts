// Kits de Psionicist que mexem no power score.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { characterPowerScore, kitPowerScore } from '../src/rules/kitPsionics.ts'
import type { PlayerCharacter } from '../src/types/library.ts'

const psi = (kit: string | null, over: Partial<PlayerCharacter> = {}) =>
  ({
    characterClass: 'Psionicist',
    kit,
    level: 1,
    abilities: { strength: 10, dexterity: 10, constitution: 14, intelligence: 13, wisdom: 16, charisma: 10 },
    ...over,
  }) as unknown as PlayerCharacter

const power = (title: string, discipline: string, raw: string, powerTier = 'Devotion') => {
  const m = /^(\w+)\s*([+-]\d+)?/.exec(raw)!
  const names: Record<string, string> = { Wis: 'Wisdom', Int: 'Intelligence', Con: 'Constitution' }
  return { title, discipline, powerTier, powerScore: { raw, baseAbility: names[m[1]], modifier: Number(m[2] ?? 0) } }
}

test('sem kit, ou kit sem regra de score: o número do livro', () => {
  const p = power('ESP', 'Telepathy', 'Wis -4')
  assert.deepEqual(characterPowerScore(psi(null), p), { value: 12, label: 'Wis −4', notes: [], kit: false })
  assert.equal(kitPowerScore(psi('Auditor'), { name: 'ESP', discipline: 'Telepathy' }), null)
  // Fora da classe Psionicist o kit não vale.
  assert.equal(kitPowerScore(psi('Dowser', { characterClass: 'Fighter' }), { name: 'Cell Adjustment', discipline: 'Psychometabolism' }), null)
})

test('Dowser e Manipulator: −1 por disciplina; Manipulator +2 em Soften', () => {
  const s = characterPowerScore(psi('Dowser'), power('Cell Adjustment', 'Psychometabolism', 'Con -3'))!
  assert.deepEqual([s.value, s.label, s.kit], [10, 'Con −3 −1 (Dowser)', true])
  assert.equal(characterPowerScore(psi('Dowser'), power('ESP', 'Telepathy', 'Wis -4'))!.value, 12)
  assert.equal(characterPowerScore(psi('Manipulator'), power('ESP', 'Telepathy', 'Wis -4'))!.value, 11)
  assert.equal(characterPowerScore(psi('Manipulator'), power('Soften', 'Psychokinesis', 'Int -1'))!.value, 14)
})

test('Empath e Psychic Surgeon trocam a base do score', () => {
  assert.equal(characterPowerScore(psi('Empath'), power('Identity Penetration', 'Telepathy', 'Wis -3'))!.value, 16)
  assert.equal(characterPowerScore(psi('Empath'), power('Life Detection', 'Clairsentience', 'Int -2'))!.value, 13)
  assert.equal(characterPowerScore(psi('Empath'), power('Conceal Thoughts', 'Telepathy', 'Wis'))!.value, 14)
  const surgery = characterPowerScore(psi('Psychic Surgeon'), power('Psychic Surgery', 'Telepathy', 'Wis -5', 'Science'))!
  assert.deepEqual([surgery.value, surgery.label], [14, 'Wis −2 (Psychic Surgeon)'])
})

test('Gatekeeper: Aura Sight +1 a cada três níveis', () => {
  const aura = power('Aura Sight', 'Clairsentience', 'Wis -5', 'Science')
  assert.equal(characterPowerScore(psi('Gatekeeper'), aura)!.value, 12)
  assert.equal(characterPowerScore(psi('Gatekeeper', { level: 3 }), aura)!.value, 12)
  assert.equal(characterPowerScore(psi('Gatekeeper', { level: 4 }), aura)!.value, 13)
  assert.equal(characterPowerScore(psi('Gatekeeper', { level: 10 }), aura)!.value, 15)
})

test('o que depende da situação fica em nota, sem mudar o número', () => {
  const contact = characterPowerScore(psi('Beastmaster - Psionic'), power('Contact', 'Telepathy', 'Wis'))!
  assert.deepEqual([contact.value, contact.kit, contact.notes.length], [16, false, 1])
  const crystal = characterPowerScore(psi('Crystallite'), power('Precognition', 'Clairsentience', 'Wis -5', 'Science'))!
  assert.equal(crystal.value, 11)
  assert.match(crystal.notes[0], /−4/)
  assert.equal(characterPowerScore(psi('The Voice'), power('Mindlink', 'Telepathy', 'Wis -5'))!.notes.length, 1)
})

test('shortRange: tira o parêntese e padroniza a primeira letra em minúscula', async () => {
  const { shortRange } = await import('../src/rules/psionics.ts')
  assert.equal(shortRange('Touch'), 'touch')
  assert.equal(shortRange('touch'), 'touch')
  assert.equal(shortRange('30 yards (see text)'), '30 yards')
})

test('Crystal Focus: +1 só no poder marcado, e só com a proficiência', () => {
  const power = { title: 'Magnetize', discipline: 'Psychokinesis', powerTier: 'Devotion', powerScore: { raw: 'Wis -3', baseAbility: 'Wisdom', modifier: -3 } }
  const base = psi(null, { abilities: { wisdom: 17 } as never, psionics: { crystalFocus: 'Magnetize' } })
  assert.equal(characterPowerScore(base, power)!.value, 14)
  const focused = { ...base, proficiencies: [{ name: 'Crystal Focus' }] }
  assert.equal(characterPowerScore(focused, power)!.value, 15)
  assert.equal(characterPowerScore(focused, { ...power, title: 'Biofeedback' })!.value, 14)
})
