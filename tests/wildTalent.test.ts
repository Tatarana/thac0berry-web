// Wild Talent (src/rules/wildTalent.ts), CPsiH cap. 1, conferido com os dados reais.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import * as C from '../src/rules/consequences.ts'
import * as W from '../src/rules/wildTalent.ts'
import type { PlayerCharacter } from '../src/types/library.ts'

const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
const powers = JSON.parse(readFileSync(join(source, 'psionic_powers.json'), 'utf8')) as W.WildPower[]
const rule = (JSON.parse(readFileSync(join(source, 'rules.json'), 'utf8')) as { id: string; content: string }[]).find((r) => r.id === 'cpsih_ch01_wild_talents')!

const person = (over: Partial<PlayerCharacter> = {}) =>
  ({
    characterClass: 'Fighter',
    level: 1,
    race: 'Human',
    abilities: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
    ...over,
  }) as unknown as PlayerCharacter

test('chance: o exemplo do livro (anão clérigo de 3º, Wis 17, Con 16) dá 2%', () => {
  const abilities = { strength: 10, dexterity: 10, constitution: 16, intelligence: 9, wisdom: 17, charisma: 10 }
  assert.equal(W.wildChance(person({ characterClass: 'Cleric', level: 3, race: 'Dwarf', abilities })).chance, 2)
})

test('chance: nível, atributos 18 e quem leva a metade', () => {
  const abilities = { strength: 10, dexterity: 10, constitution: 18, intelligence: 18, wisdom: 18, charisma: 10 }
  assert.equal(W.wildChance(person({ level: 9, abilities })).chance, 12)
  assert.equal(W.wildChance(person({ characterClass: 'Mage', level: 9, abilities })).chance, 6)
  assert.equal(W.wildChance(person({ characterClass: 'Bard', level: 9, abilities })).chance, 6)
  // Druida fica inteiro (decisão do usuário); paladino só conjura a partir do 9º.
  assert.equal(W.wildChance(person({ characterClass: 'Druid', level: 9, abilities })).chance, 12)
  assert.equal(W.wildChance(person({ characterClass: 'Paladin', level: 5, abilities })).chance, 11)
  assert.equal(W.wildChance(person({ race: 'Elf', abilities })).chance, 5)
})

test('teste: sucesso, cirurgia psíquica e os riscos', () => {
  assert.equal(W.wildTest(5, 5, false).success, true)
  assert.equal(W.wildTest(7, 5, false).success, false)
  assert.equal(W.wildTest(7, 5, true).success, true)
  assert.match(W.wildTest(98, 99, false).risk!, /Intelligence/)
  assert.equal(W.wildTest(98, 99, false).success, false)
  assert.equal(W.wildTest(98, 5, true).risk, null)
  assert.match(W.wildTest(100, 5, false).risk!, /all drop/)
})

test('as tabelas batem com o texto da regra e todo poder existe no compêndio', () => {
  const names = [...rule.content.matchAll(/^\| (?:\d\d(?:-\d\d)?) \| (.+?) \|$/gm)].map((m) => m[1].trim())
  const plain = names.filter((n) => W.findWildPower(n, powers))
  const mine = [...W.wildDevotions, ...W.wildSciences].flatMap(([, r]) => (typeof r === 'string' ? [r] : []))
  assert.deepEqual(mine, plain.filter((n) => !/^(Choose|Roll)/.test(n)))
  for (const name of mine) assert.ok(W.findWildPower(name, powers), name)
  for (const table of [W.wildDevotions, W.wildSciences]) assert.equal(table.at(-1)![0], 100)
})

test('rolagens especiais', () => {
  assert.deepEqual(W.wildRoll(12, 1), { power: 'All-Round Vision', tasks: [] })
  assert.deepEqual(W.wildRoll(12, 13).tasks, [{ kind: 'choose', discipline: 'Clairsentience', tiers: ['Devotion'] }])
  assert.equal(W.wildRoll(12, 87).tasks.length, 2)
  assert.deepEqual(W.wildRoll(12, 95).tasks, [{ kind: 'roll', table: 13 }])
  assert.deepEqual(W.wildRoll(12, 100).tasks.map((t) => t.kind), ['choose', 'roll'])
  assert.equal(W.wildRoll(13, 100).tasks.length, 6)
})

test('pré-requisitos vêm de graça e antes; PSPs: um uso mais quatro manutenções', () => {
  const got = W.withPrerequisites(['Detonate'], powers)
  assert.ok(got.powers.includes('Telekinesis'))
  assert.equal(got.powers.at(-1), 'Detonate')
  assert.ok(got.added.includes('Telekinesis'))
  assert.deepEqual(W.withPrerequisites(['Detonate'], powers, got.powers).powers, [])
  // Clairvoyance: 7 + 4×4 = 23; revisado 5 + 4×2 = 13.
  assert.equal(W.wildPSP(['Clairvoyance'], powers, 'original'), 23)
  assert.equal(W.wildPSP(['Clairvoyance'], powers, 'revised'), 13)
})

test('+4 PSPs por nível, avisados no sinal de consequências', () => {
  const c = person({ level: 2, wildTalent: { powers: ['Clairvoyance'], psionicStrengthPoints: 23, pspCurrent: 10 }, saves: {} as PlayerCharacter['saves'], details: {} as PlayerCharacter['details'], wizardSpellbook: [] })
  C.markConsequencesReviewed(c)
  C.setLevel(c, 4)
  assert.deepEqual([c.wildTalent!.psionicStrengthPoints, c.wildTalent!.pspCurrent], [31, 18])
  const item = C.pendingConsequences(c).find((i) => i.id === 'wildStrength')!
  assert.deepEqual([item.oldValue, item.newValue], ['23', '31'])
})

test('passo a passo: o teste, os dados guardados e o que vai para o personagem', () => {
  const base = W.newWildSession()
  const ask = { chance: 10, automatic: false, all: powers }
  assert.equal(W.wildProgress(base, ask).stage, 'chance')
  assert.equal(W.wildProgress({ ...base, attempt: 11 }, ask).stage, 'failed')
  // A cirurgia psíquica salva o 12; o 97 cobra o preço.
  assert.equal(W.wildProgress({ ...base, attempt: 12, surgeon: true }, ask).stage, 'powers')
  assert.match(W.wildProgress({ ...base, attempt: 97 }, ask).risk!, /Wisdom/)
  const awake = { ...base, attempt: 5 }
  assert.deepEqual(W.wildProgress(awake, ask).tasks, [{ kind: 'roll', table: 12 }])
  assert.equal(W.wildGrant(awake, W.wildProgress(awake, ask)), null)
  const done = { ...awake, events: [{ roll: 3 }] }
  const grant = W.wildGrant(done, W.wildProgress(done, ask))!
  assert.deepEqual(grant.powers, ['Danger Sense'])
  assert.equal(grant.psionicStrengthPoints, W.wildPSP(grant.powers, powers, 'original'))
  // Mudou o herói e a chance caiu: o mesmo dado passa a falhar, sem rolar de novo.
  assert.equal(W.wildGrant(done, W.wildProgress(done, { ...ask, chance: 4 })), null)
})

test('passo a passo: escolha livre, repetido e Dark Sun sem teste', () => {
  const session = { ...W.newWildSession(), events: [{ roll: 90 }, { pick: 'Danger Sense' }, { pick: 'Know Direction' }] }
  const ask = { chance: 1, automatic: true, all: powers }
  const first = W.wildProgress({ ...session, events: [{ roll: 90 }] }, ask)
  assert.equal(first.tasks.length, 2)
  const choices = W.wildChoices(first.tasks[0], powers as (W.WildPower & { sources: { book: string }[] })[], ['Danger Sense'])
  assert.ok(choices.length > 20 && choices.every((p) => p.powerTier === 'Devotion' && p.title !== 'Danger Sense'))
  const progress = W.wildProgress(session, ask)
  assert.equal(progress.tasks.length, 0)
  assert.deepEqual(progress.powers, ['Danger Sense', 'Know Direction'])
  assert.equal(W.wildProgress({ ...session, events: [{ roll: 87 }, { roll: 3 }, { roll: 3 }] }, ask).log[2].text, 'Danger Sense (already known)')
  assert.equal(W.parseRoll('00'), 100)
  assert.equal(W.parseRoll('101'), null)
})

test('Untutored One marcado na mão: até três, com pré-requisitos; repetir um escolhido aprimora', () => {
  const power = (title: string, prerequisites: string[] = []) => ({ id: title, title, discipline: 'Telepathy', powerTier: 'Devotion', pspCost: { initial: '1' }, parameters: { prerequisites }, sources: [{ book: 'The Complete Psionics Handbook' }] })
  const all = ['ESP', 'Awe', 'Empathy', 'Daydream'].map((t) => power(t)) as never
  const session = { edition: 'original' as const, surgeon: false, attempt: null, byHand: true, events: [{ pick: 'ESP' }] }
  const context = { chance: 1, automatic: true, all, untutored: { chosen: ['Awe'] } }
  const open = W.wildProgress(session, context)
  assert.deepEqual([open.powers, open.tasks.length], [['ESP'], 1])
  assert.equal(W.wildProgress({ ...session, sealed: true }, context).tasks.length, 0)
  const full = W.wildProgress({ ...session, events: [{ pick: 'ESP' }, { pick: 'Awe' }, { pick: 'Empathy' }] }, context)
  assert.deepEqual([full.powers, full.enhanced, full.tasks.length], [['ESP', 'Empathy'], ['Awe'], 0])
})
