// Kit Untutored One (Dragon Magazine #194), com os poderes reais.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import * as C from '../src/rules/consequences.ts'
import * as P from '../src/rules/psionics.ts'
import * as W from '../src/rules/wildTalent.ts'
import type { PlayerCharacter, Psionics } from '../src/types/library.ts'

const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
const powers = JSON.parse(readFileSync(join(source, 'psionic_powers.json'), 'utf8')) as (W.WildPower & { sources: { book: string }[] })[]
const all = powers.filter((p) => P.psionicBook(p.sources) && (p.powerTier === 'Science' || p.powerTier === 'Devotion')).map((p) => P.powerChoice(p))
const choice = (title: string) => all.find((p) => p.key === P.powerKey(title))!
const entry = (name: string, discipline: string, tier = 'Devotion') => ({ id: name, name, discipline, tier })

const untutored = (over: Partial<PlayerCharacter> = {}) =>
  ({
    characterClass: 'Psionicist',
    kit: 'Untutored One',
    level: 1,
    race: 'Human',
    abilities: { strength: 10, dexterity: 10, constitution: 15, intelligence: 15, wisdom: 15, charisma: 10 },
    ...over,
  }) as unknown as PlayerCharacter

const progress = (events: W.WildEvent[], chosen: string[] = []) =>
  W.wildProgress({ ...W.newWildSession(), events }, { chance: 0, automatic: true, all: powers, untutored: { chosen } })

test('wild talent do Untutored: no máximo três poderes; o que passa se perde', () => {
  // 90 = duas devoções à escolha; 87 na Tabela 12 = mais duas rolagens.
  const p = progress([{ roll: 87 }, { roll: 3 }, { roll: 87 }, { roll: 7 }, { roll: 8 }])
  assert.deepEqual(p.powers, ['Danger Sense', 'Know Direction', 'Know Location'])
  const more = progress([{ roll: 89 }, { roll: 3 }, { roll: 89 }, { roll: 1 }, { roll: 2 }, { roll: 4 }])
  assert.equal(more.powers.length, 3)
  assert.equal(more.discarded.length, 1)
})

test('wild talent do Untutored: repetido vira enhanced, sem talento novo nem PSP', () => {
  const p = progress([{ roll: 3 }], ['Danger Sense'])
  assert.deepEqual([p.powers, p.enhanced, p.psp], [[], ['Danger Sense'], 0])
  assert.equal(W.wildGrant(W.newWildSession(), p), null)
  const psi = W.markEnhanced({ powers: [entry('Danger Sense', 'Clairsentience')] }, p.enhanced)
  assert.equal(psi.powers![0].enhanced, true)
  assert.equal(W.clearEnhanced(psi).powers![0].enhanced, undefined)
})

test('modos de defesa: ocupam vaga de Telepatia só no Untutored', () => {
  const psi: Psionics = { disciplines: ['Telepathy'], primaryDiscipline: 'Telepathy', powers: [entry('Contact', 'Telepathy'), entry('ESP', 'Telepathy'), entry('Awe', 'Telepathy')] }
  const context = { untutored: true }
  const blank = choice('Mind Blank')
  assert.equal(P.learnVerdict(blank, 1, psi, all, context).ok, false) // 3 devoções já usadas no 1º
  assert.equal(P.learnVerdict(blank, 1, psi, all).ok, true) // psionicista comum: vaga própria
  assert.equal(P.learnVerdict(blank, 2, psi, all, context).ok, true)
  assert.equal(P.learnVerdict(blank, 2, { powers: [] }, all, context).ok, false) // sem Telepatia
  assert.equal(P.countedPowers({ ...psi, defenseModes: ['Mind Blank', 'Tower of Iron Will'] }, context).filter((k) => k.tier === 'Science').length, 1)
})

test('o poder do wild talent já é sabido: não se aprende nem se esquece', () => {
  const v = P.learnVerdict(choice('Danger Sense'), 3, { disciplines: ['Clairsentience'] }, all, { untutored: true, wild: ['Danger Sense'] })
  assert.deepEqual([v.ok, v.action], [false, 'forget'])
})

test('poço de PSPs: Tabela 5 mais o wild talent, e os dois crescem com o nível', () => {
  const c = untutored({ wildTalent: { powers: ['Danger Sense'], psionicStrengthPoints: 10 }, psionics: { pspCurrent: 12 } })
  const table = P.pspMaximum(1, c.abilities)!
  assert.equal(P.psionicMaximum(c, 1), table + 10)
  assert.equal(P.psionicMaximum({ ...c, kit: null }, 1), table)
  C.markConsequencesReviewed(c)
  C.setLevel(c, 2)
  assert.equal(c.wildTalent!.psionicStrengthPoints, 14)
  assert.equal(c.psionics!.pspCurrent, 12 + 10 + 4)
  const items = C.pendingConsequences(c)
  assert.equal(items.filter((i) => i.id === 'wildStrength').length, 0)
  const psp = items.find((i) => i.id === 'psionicStrength')!
  assert.equal(psp.oldValue, `${table + 10} max · 12 current`)
  assert.equal(psp.newValue, `${table + 10 + 14} max · 26 current`)
})

test('Tribal Psionicist: mesmo caminho do Untutored, com Mind Blank de graça', () => {
  const tribal = untutored({ kit: 'Tribal Psionicist' })
  assert.equal(P.isUntutored(tribal), true)
  assert.equal(P.untaughtKitName(tribal), 'Tribal Psionicist')
  assert.equal(P.freeDefenseOf(tribal), 'Mind Blank')
  assert.equal(P.freeDefenseOf(untutored()), null)
  const context = P.learnContext(tribal)
  assert.equal(context.freeDefense, 'Mind Blank')
  const full: Psionics = { disciplines: ['Telepathy'], primaryDiscipline: 'Telepathy', powers: [entry('Contact', 'Telepathy'), entry('ESP', 'Telepathy'), entry('Awe', 'Telepathy')] }
  // Mind Blank não ocupa vaga; os outros modos ocupam.
  assert.equal(P.learnVerdict(choice('Mind Blank'), 1, full, all, context).ok, true)
  assert.equal(P.learnVerdict(choice('Thought Shield'), 1, full, all, context).ok, false)
  const withBlank = { ...full, defenseModes: ['Mind Blank'] }
  assert.equal(P.countedPowers(withBlank, context).length, 3)
  assert.equal(P.countedPowers({ ...withBlank, defenseModes: ['Mind Blank', 'Thought Shield'] }, context).length, 4)
  const forget = P.learnVerdict(choice('Mind Blank'), 1, withBlank, all, context)
  assert.deepEqual([forget.ok, forget.action], [false, 'forget'])
  // O wild talent soma no poço, como no Untutored.
  assert.equal(P.untutoredBonus({ ...tribal, wildTalent: { powers: ['Danger Sense'], psionicStrengthPoints: 7 } }), 7)
})

test('wild talent do Untutored: "up to" conta o mínimo e os +4 valem desde o 1º nível', () => {
  const cell = [{ title: 'Cell Adjustment', pspCost: { initial: '5', maintenance: 'up to 20/round', summary: '5+' } }]
  assert.equal(W.wildPSP(['Cell Adjustment'], cell as never, 'original'), 25)
  assert.equal(W.untutoredLevelPSP(untutored({ level: 3 })), 8)
})
