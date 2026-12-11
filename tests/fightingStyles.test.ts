import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cycleStyle, fightingStyles, isTwoHanded, knownStyles, singleWeaponAC, specializesInAllStyles, styleSlotsSpent, styleWarnings, twoHanderBonus, twoHanderSpeed } from '../src/rules/fightingStyles.ts'

type Hero = Parameters<typeof styleWarnings>[0]
const hero = (characterClass: string, extra: Partial<Hero> = {}): Hero => ({ characterClass, level: 5, multiClasses: [], formerClasses: [], ...extra }) as Hero

test('estilos conhecidos por grupo (CFH)', () => {
  assert.equal(knownStyles(hero('Fighter')).size, 4)
  assert.deepEqual([...knownStyles(hero('Mage'))], ['single-weapon', 'two-hander'])
  assert.ok(knownStyles(hero('Thief')).has('two-weapon'))
  assert.ok(!knownStyles(hero('Thief')).has('weapon-and-shield'))
  assert.ok(knownStyles(hero('Cleric')).has('weapon-and-shield'))
  // Multiclasse soma: Mage/Thief conhece Two-Weapon.
  assert.ok(knownStyles(hero('Mage', { multiClasses: [{ characterClass: 'Thief', level: 5 }] })).has('two-weapon'))
})

test('ciclo do carimbo e slots', () => {
  let list = cycleStyle(null, 'single-weapon')
  assert.deepEqual(list, [{ style: 'single-weapon', slots: 1 }])
  list = cycleStyle(list, 'single-weapon')
  assert.equal(styleSlotsSpent({ styleSpecializations: list }), 2)
  assert.equal(singleWeaponAC({ styleSpecializations: list }), 2)
  list = cycleStyle(list, 'single-weapon')
  assert.deepEqual(list, [])
  list = cycleStyle(cycleStyle([], 'two-weapon'), 'two-hander')
  assert.deepEqual(list.map((s) => s.style), ['two-hander', 'two-weapon'])
  assert.deepEqual(cycleStyle(list, 'two-hander').map((s) => s.style), ['two-weapon'])
})

test('avisos: estilo desconhecido e mais de um fora do guerreiro de classe única', () => {
  assert.ok(specializesInAllStyles(hero('Fighter')))
  assert.ok(!specializesInAllStyles(hero('Fighter', { multiClasses: [{ characterClass: 'Mage', level: 4 }] })))
  const two = [{ style: 'two-hander' as const, slots: 1 }, { style: 'single-weapon' as const, slots: 1 }]
  assert.deepEqual(styleWarnings(hero('Fighter', { styleSpecializations: two })), [])
  assert.equal(styleWarnings(hero('Cleric', { styleSpecializations: two })).length, 1)
  assert.match(styleWarnings(hero('Mage', { styleSpecializations: [{ style: 'two-weapon', slots: 1 }] }))[0], /not one your class knows/)
})

test('Two-Hander: Speed −3 só em arma de duas mãos', () => {
  const c = { styleSpecializations: [{ style: 'two-hander' as const, slots: 1 }] }
  assert.equal(twoHanderSpeed(c, { name: 'Two-handed sword', range: '—', size: 'L', speed: '10' }), 7)
  assert.equal(twoHanderSpeed(c, { name: 'Bastard sword (Two-handed grip)', range: '—', size: 'M', speed: '8' }), 5)
  assert.equal(twoHanderSpeed(c, { name: 'Quarterstaff', range: '—', size: 'L', speed: '4' }), 1)
  // Arma de uma mão que vai às duas (CFH): Speed −3 e +1 de dano, à escolha.
  assert.deepEqual(twoHanderBonus(c, { name: 'Long sword', range: '—', size: 'M', speed: '5' }), { speed: 2, always: false, damage: 1 })
  assert.deepEqual(twoHanderBonus(c, { name: 'Battle axe', range: '—', size: 'M', speed: '7' }), { speed: 4, always: false, damage: 1 })
  assert.equal(twoHanderBonus(c, { name: 'Two-handed sword', range: '—', size: 'L', speed: '99' }, 10)?.speed, 7)
  assert.equal(twoHanderSpeed(c, { name: 'Short sword', range: '—', size: 'S', speed: '3' }), null)
  assert.equal(twoHanderSpeed({ styleSpecializations: [] }, { name: 'Two-handed sword', range: '—', size: 'L', speed: '10' }), null)
  assert.ok(!isTwoHanded({ name: 'Long bow', range: '7/14/21', size: 'L' }))
})

test('as seções do CFH existem no rules.json', () => {
  const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
  const ids = new Set((JSON.parse(readFileSync(join(source, 'rules.json'), 'utf8')) as { id: string }[]).map((r) => r.id))
  for (const s of fightingStyles) assert.ok(ids.has(s.ruleId), s.ruleId)
})
