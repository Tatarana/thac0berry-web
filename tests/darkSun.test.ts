// Dark Sun (docs/dark-sun-gladiator.md): a classe Gladiator (DSC e Complete Gladiator's Handbook).

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import * as D from '../src/rules/darkSun.ts'
import * as C from '../src/rules/forgeCombos.ts'
import * as M from '../src/rules/multiclass.ts'
import * as K from '../src/rules/raceKit.ts'
import * as V from '../src/rules/ravenloft.ts'
import * as R from '../src/rules/rules.ts'
import * as S from '../src/rules/specialization.ts'
import type { PlayerCharacter } from '../src/types/library.ts'

const abilities = { strength: 16, dexterity: 12, constitution: 15, intelligence: 10, wisdom: 10, charisma: 10 }
const gladiator = (over: Partial<PlayerCharacter> = {}) => ({ characterClass: 'Gladiator', level: 5, race: 'Mul', abilities: { ...abilities }, ...over }) as unknown as PlayerCharacter

test('Gladiator é guerreiro: d10, XP do paladino/ranger (PHB Tabela 14), nunca penalidade de não proficiência', () => {
  assert.equal(R.canonicalClass('Gladiator'), 'Gladiator')
  assert.equal(R.classGroup('Gladiator'), 'Warrior')
  assert.equal(R.hitDieType('Gladiator'), 'd10')
  for (const level of [2, 5, 9, 12, 20]) assert.equal(R.xpRequired(level, 'Gladiator'), R.xpRequired(level, 'Paladin'))
  assert.equal(R.nonProficiencyPenalty('Gladiator'), '0')
  assert.equal(R.nonProficiencyPenalty('Fighter'), '-2')
  assert.equal(R.hasSpellSheet('Gladiator', 20), false)
})

test('armor optimization: +1 na CA a cada 5 níveis', () => {
  assert.deepEqual([1, 4, 5, 9, 10, 14, 15, 20].map(D.armorOptimizationBonus), [0, 0, 1, 1, 2, 2, 3, 4])
  assert.equal(D.unarmedCombatBonus, 4)
  assert.equal(D.gladiatorFollowersLevel, 9)
})

test('avisos: cenário desligado e atributo abaixo do mínimo (Str 13, Dex 12, Con 15), só aviso', () => {
  assert.deepEqual(D.darkSunWarnings(gladiator(), ['Dark Sun']), [])
  assert.match(D.darkSunWarnings(gladiator(), ['Ravenloft']).join(' '), /does not have the Dark Sun setting on/)
  const weak = gladiator({ abilities: { ...abilities, strength: 12, constitution: 14 } })
  assert.deepEqual(D.darkSunWarnings(weak, ['Dark Sun']), [
    'Gladiators need Strength 13 or more (Dark Sun Campaign Setting); this character has 12.',
    'Gladiators need Constitution 15 or more (Dark Sun Campaign Setting); this character has 14.',
  ])
  assert.deepEqual(D.darkSunWarnings({ characterClass: 'Fighter', abilities } as never, null), [])
  assert.equal(V.classCampaignSetting('Gladiator'), 'Dark Sun')
  assert.equal(V.classCampaignSetting('Fighter'), null)
})

test('limites de nível da raça vêm do dado; Aarakocra e raças de outros mundos não têm', () => {
  assert.equal(K.levelLimit('Thri-Kreen', 'Gladiator'), 15)
  assert.equal(K.levelLimit('Athasian Elf', 'Gladiator'), 10)
  assert.equal(K.levelLimit('Mul', 'Gladiator'), 'unlimited')
  assert.equal(K.levelLimit('Athasian Human', 'Gladiator'), 'unlimited')
  assert.equal(K.levelLimit('Athasian Aarakocra', 'Gladiator'), 'forbidden')
  assert.match(K.levelLimitWarning('Athasian Elf', 'Gladiator', 12) ?? '', /limited to level 10/)
  assert.match(K.levelLimitWarning('Gnome', 'Gladiator', 3) ?? '', /Dark Sun Campaign Setting/)
})

test('nunca multiclasse; especializa em várias armas', () => {
  const multi = gladiator({ multiClasses: [{ characterClass: 'Thief', level: 4 }] } as never)
  assert.match(M.multiClassWarnings(multi as never).join(' '), /Gladiators can never be multi-classed/)
  assert.ok(!M.multiClassOptions.includes('Gladiator'))
  assert.deepEqual(S.specializationRule(gladiator()), { allowed: true, knifeOnly: false, multiClassNote: false, multiple: true })
  assert.equal(S.canSpecializeWeapon(gladiator(), 'Long sword'), true)
  assert.equal(S.specializationRule({ characterClass: 'Fighter' } as never).multiple, undefined)
})

test('arte: combinação própria só nas raças de Dark Sun com limite; as demais usam a genérica', () => {
  assert.equal(C.comboName('Thri-Kreen', 'Gladiator', 'female'), 'combo-thri-kreen-gladiator-female')
  assert.equal(C.comboName('Athasian Human', 'Gladiator', 'male'), 'combo-athasian-human-gladiator-male')
  assert.equal(C.comboName('Human', 'Gladiator', 'male'), null)
  assert.equal(C.comboName('Athasian Aarakocra', 'Gladiator', 'male'), null)
  assert.equal(C.forgeCombos().filter((c) => c.characterClass === 'Gladiator').length, 18)
})

test('os 7 kits do CGH são da classe Gladiator e jogáveis', () => {
  const dir = process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data')
  const kits = JSON.parse(readFileSync(join(dir, 'kits.json'), 'utf8')) as { id: string; playable?: boolean; classEligibility: { subclass: string; allowedClasses: string[] } }[]
  const glad = kits.filter((k) => k.classEligibility.subclass === 'Gladiator')
  assert.equal(glad.length, 7)
  for (const k of glad) {
    assert.deepEqual(k.classEligibility.allowedClasses, ['Gladiator'], k.id)
    assert.notEqual(k.playable, false, k.id)
  }
})
