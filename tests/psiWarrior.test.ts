// Psi Warrior (HomeBrew): as tabelas da classe, o que é do Fighter e a garantia
// de que Fighter e Psionicist não mudaram. Os poderes vêm do compêndio.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { classAllows } from '../src/rules/alignment.ts'
import { classGear } from '../src/rules/classGear.ts'
import { setLevel } from '../src/rules/consequences.ts'
import { comboName } from '../src/rules/forgeCombos.ts'
import { classWarnings, dualClassOptions, multiClassOptions } from '../src/rules/multiclass.ts'
import { characterProficiencyGroups, nonweaponCost, syncBonusProficiencies } from '../src/rules/proficiencyCost.ts'
import { losesAllOn20, powerCheck } from '../src/rules/psionicCheck.ts'
import * as P from '../src/rules/psionics.ts'
import * as W from '../src/rules/psiWarrior.ts'
import { kitsAllowedFor, levelLimit } from '../src/rules/raceKit.ts'
import * as R from '../src/rules/rules.ts'
import { primeRequisites } from '../src/rules/sessionReport.ts'
import { specializationRule } from '../src/rules/specialization.ts'
import type { PlayerCharacter } from '../src/types/library.ts'

const data = process.env.DATA_DIR ?? '../thac0berry-data/data'
const read = (file: string) => JSON.parse(readFileSync(`${data}/${file}`, 'utf8'))
type Power = { id: string; title: string; discipline: string; powerTier: string; exclusiveClasses?: string[]; parameters: { prerequisites: string[] }; sources: { book: string }[]; pspCost: { initial: string }; description: { sections: { powerScoreRollResults: { criticalFailure20: string } | null } } }
const powers = read('psionic_powers.json') as Power[]
const own = powers.filter((p) => p.exclusiveClasses)
const levels = Array.from({ length: 20 }, (_, i) => i + 1)

const abilities = { strength: 16, dexterity: 12, constitution: 16, intelligence: 14, wisdom: 17, charisma: 10 }
const hero = (level = 1, more: object = {}) => ({ characterClass: 'Psi Warrior', level, race: 'Human', abilities: { ...abilities }, ...more }) as unknown as PlayerCharacter

test('Psi Warrior: classe própria do grupo Warrior', () => {
  assert.equal(R.canonicalClass('Psi Warrior'), 'Psi Warrior')
  assert.equal(R.classGroup('Psi Warrior'), 'Warrior')
  assert.equal(R.hitDieType('Psi Warrior'), 'd8')
  assert.deepEqual([9, 10, 20].map((l) => R.fixedHitPoints('Psi Warrior', l)), [null, 3, 3])
  assert.equal(R.fixedHitPoints('Fighter', 10), null)
  assert.deepEqual(primeRequisites['Psi Warrior'], ['strength', 'wisdom'])
  assert.ok(classAllows('Psi Warrior', 'Chaotic Evil'))
  assert.equal(specializationRule(hero()).allowed, true)
  assert.deepEqual([...characterProficiencyGroups(hero())], ['General', 'Warrior', 'Psionicist'])
})

test('THAC0, saves e XP por nível', () => {
  assert.deepEqual(levels.map((l) => R.thac0ForLevel('Psi Warrior', l)), [20, 20, 18, 18, 16, 16, 14, 14, 12, 12, 10, 10, 8, 8, 6, 6, 4, 4, 2, 2])
  const row = (l: number) => {
    const s = R.savingThrowsForLevel('Psi Warrior', l)!
    return [s.paralyzationPoisonDeath, s.rodStaffWand, s.petrificationPolymorph, s.breathWeapon, s.spell]
  }
  const table: [number, number, number[]][] = [
    [1, 4, [13, 15, 10, 16, 15]], [5, 6, [11, 13, 9, 13, 14]], [7, 8, [10, 12, 9, 12, 13]], [9, 10, [8, 10, 8, 9, 11]],
    [11, 12, [7, 9, 8, 8, 10]], [13, 14, [5, 7, 6, 5, 8]], [15, 16, [4, 6, 5, 4, 7]], [17, 20, [3, 5, 4, 4, 6]],
  ]
  for (const [from, to, values] of table) for (let l = from; l <= to; l++) assert.deepEqual(row(l), values, `nível ${l}`)
  for (const l of levels) assert.equal(R.xpRequired(l, 'Psi Warrior'), R.xpRequired(l, 'Fighter'))
})

test('Fighter e Psionicist seguem com as tabelas deles', () => {
  assert.deepEqual(levels.map((l) => R.thac0ForLevel('Fighter', l)), levels.map((l) => 21 - l))
  assert.equal(R.thac0ForLevel('Psionicist', 20), 11)
  assert.equal(R.hitDieType('Fighter'), 'd10')
  assert.equal(R.hitDieType('Psionicist'), 'd6')
  assert.deepEqual(P.progression(5), { disciplines: 2, sciences: 3, devotions: 10, defenseModes: 3 })
  assert.equal(P.psionicMaximum(hero(5, { characterClass: 'Psionicist' }), 5), P.pspMaximum(5, abilities))
  assert.equal(P.hasPsionics(hero(1, { characterClass: 'Fighter' })), false)
  assert.deepEqual(P.learnContext(hero(1, { characterClass: 'Psionicist' })), {})
})

test('PSPs: Tabela 5 no 1º nível, depois 8 + Sabedoria; mudar de nível leva os gravados', () => {
  // Wis 17: base 24, +2 por nível; Int 14: 0; Con 16: +1.
  assert.equal(P.psionicMaximum(hero(1), 1), 25)
  assert.equal(P.psionicMaximum(hero(5), 5), 25 + 4 * 10)
  const c = hero(1, { psionics: { ...P.emptyPsionics(), pspCurrent: 20 }, experience: 0, saves: {}, combat: {} })
  setLevel(c, 3)
  assert.equal(c.psionics!.pspCurrent, 20 + 2 * 10)
})

test('raças, avisos, kits e classes combinadas', () => {
  assert.deepEqual(W.psiWarriorWarnings(hero()), [])
  assert.deepEqual(W.psiWarriorWarnings(hero(1, { race: 'Half-Elf' })), [])
  assert.match(W.psiWarriorWarnings(hero(1, { race: 'Dwarf' }))[0], /DM's approval/)
  assert.equal(W.psiWarriorWarnings(hero(1, { abilities: { ...abilities, wisdom: 14, strength: 12 } })).length, 2)
  assert.deepEqual(W.psiWarriorWarnings(hero(1, { characterClass: 'Fighter', race: 'Dwarf' })), [])
  assert.equal(levelLimit('Dwarf', 'Psi Warrior'), levelLimit('Dwarf', 'Fighter'))
  assert.equal(kitsAllowedFor(read('kits.json'), 'Psi Warrior').length, 0)
  assert.ok(![...multiClassOptions, ...dualClassOptions].includes('Psi Warrior'))
  assert.ok(classWarnings(hero(1, { race: 'Elf', multiClasses: [{ characterClass: 'Mage', level: 1 }] })).some((w) => /never be multi-classed/.test(w)))
  assert.equal(comboName('Human', 'Psi Warrior', 'male'), null)
})

test('armadura até couro batido, escudo sim, hide não', () => {
  const gear = classGear(hero())
  const fits = (name: string, kind: 'armor' | 'shield' = 'armor') => gear.armorFits({ name, kind })
  assert.deepEqual(['Padded', 'Leather', 'Studded leather', 'Hide', 'Chain mail'].map((n) => fits(n)), [true, true, true, false, false])
  assert.ok(fits('Medium Shield', 'shield'))
  assert.ok(gear.weaponFits({ name: 'Two-handed sword', type: 'S' }))
})

test('Psionic Detection de graça; sai com a classe', () => {
  const compendium = read('proficiencies.json')
  const c = hero(1, { proficiencies: [], kit: null })
  syncBonusProficiencies(c, [], compendium)
  assert.deepEqual(c.proficiencies!.map((p) => [p.matchedProficiencyID, p.slots, p.grantedBy?.kind]), [['psionic_detection', 0, 'class']])
  syncBonusProficiencies(c, [], compendium)
  assert.equal(c.proficiencies!.length, 1)
  c.characterClass = 'Fighter'
  syncBonusProficiencies(c, [], compendium)
  assert.equal(c.proficiencies!.length, 0)
})

test('nonweapon: grupos Warrior e Psionicist sem slot a mais; Fighter segue pagando pelos de Psionicist', () => {
  const all = (read('proficiencies.json') as { name: string; mechanics: { groups: string[]; slotsRequired: number } }[]).filter((p) => p.mechanics?.groups)
  const extra = (c: PlayerCharacter, group: string) => {
    const list = all.filter((p) => p.mechanics.groups.length === 1 && p.mechanics.groups[0] === group)
    assert.ok(list.length > 0, group)
    return new Set(list.map((p) => nonweaponCost(p, characterProficiencyGroups(c)) - p.mechanics.slotsRequired))
  }
  assert.deepEqual([...extra(hero(), 'Psionicist')], [0])
  assert.deepEqual([...extra(hero(), 'Warrior')], [0])
  assert.deepEqual([...extra(hero(), 'Wizard')], [1])
  assert.deepEqual([...extra(hero(1, { characterClass: 'Fighter' }), 'Psionicist')], [1])
})

test('39 poderes: 28 devoções e 11 ciências, sem pré-requisito, só nas 4 disciplinas', () => {
  assert.equal(own.length, 39)
  assert.equal(own.filter((p) => p.powerTier === 'Science').length, 11)
  assert.ok(own.every((p) => p.parameters.prerequisites.length === 0 && P.psionicBook(p.sources) === 'HomeBrew'))
  assert.ok(own.every((p) => (W.psiWarriorDisciplines as readonly string[]).includes(p.discipline)))
  assert.equal(new Set(powers.map((p) => P.powerKey(p.title))).size, powers.length)
  assert.equal(powers.filter((p) => W.powerOpenTo(p, true)).length, 39)
  assert.ok(powers.filter((p) => W.powerOpenTo(p, false)).every((p) => P.psionicBook(p.sources) !== 'HomeBrew'))
})

test('aprender: só as vagas do nível contam', () => {
  const context = P.learnContext(hero())
  assert.deepEqual(context, { psiWarrior: true })
  const all = own.map((p) => P.powerChoice(p))
  const science = all.find((p) => p.science)!
  const [a, b, c] = all.filter((p) => !p.science)
  const psi = P.emptyPsionics()
  assert.match(P.learnVerdict(science, 1, psi, all, context).reason!, /level 3/)
  assert.ok(P.learnVerdict(science, 3, psi, all, context).ok)
  for (const p of [a, b]) {
    assert.ok(P.learnVerdict(p, 1, psi, all, context).ok)
    P.togglePower(psi, p, 'Devotion', () => p.id)
  }
  assert.equal(P.learnVerdict(c, 1, psi, all, context).ok, false)
  assert.deepEqual(P.learnVerdict(a, 1, psi, all, context), { ok: true, action: 'forget' })
  assert.deepEqual(P.untakenDisciplines(psi, context), [])
  assert.deepEqual([1, 3, 6, 12, 20, 25].map((l) => { const g = P.progression(l, context); return [g.devotions, g.sciences] }), [[2, 0], [3, 1], [4, 2], [8, 4], [13, 6], [13, 6]])
})

test('o 20 gasta tudo só nos poderes HomeBrew que dizem isso', () => {
  const results = (name: string) => own.find((p) => p.title === name)!.description.sections.powerScoreRollResults
  assert.deepEqual(powerCheck(20, 12, 9, losesAllOn20(results('Vigor'))).psp, 9)
  assert.deepEqual(powerCheck(20, 12, 9, losesAllOn20(results('Body Adjustment'))).psp, 5)
  assert.deepEqual(powerCheck(20, 12, 9, losesAllOn20(results('Duodimensional Weapon'))).psp, 5)
  assert.equal(powerCheck(15, 12, 9, true).psp, 5)
  assert.ok(powers.filter((p) => !p.exclusiveClasses).every((p) => !losesAllOn20(p.description.sections.powerScoreRollResults)))
})
