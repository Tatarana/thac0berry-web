import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyWeapon } from '../src/rules/sheetEdits.ts'
import { weaponAdjustText, weaponUse } from '../src/rules/weaponAdjust.ts'
import type { PlayerCharacter } from '../src/types/library.ts'

const hero = (race = 'Human', abilities: Partial<PlayerCharacter['abilities']> = {}) =>
  ({ race, abilities: { strength: 18, exceptionalStrength: 60, dexterity: 17, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10, ...abilities }, details: {}, activeEffects: null }) as unknown as PlayerCharacter
const weapon = (name: string, range = '—', extra: object = {}) => ({ ...emptyWeapon(name), range, ...extra })
const thrown = '10/20/30'

test('o uso da arma sai do nome e do alcance', () => {
  assert.equal(weaponUse(weapon('Composite long bow (Sheaf arrow)', '40/80/170')), 'bow')
  assert.equal(weaponUse(weapon('Light crossbow (Light quarrel)', '60/120/180')), 'crossbow')
  assert.equal(weaponUse(weapon('Staff sling (stone)', '30-60/90')), 'sling')
  assert.equal(weaponUse(weapon('Spear', thrown)), 'hurlable')
  assert.equal(weaponUse(weapon('Javelin', '20/40/60')), 'thrown')
  assert.equal(weaponUse(weapon('Gythka (Hand-held)')), 'melee')
  assert.equal(weaponUse(weapon('Long sword')), 'melee')
  assert.equal(weaponUse(weapon('Bo stick')), 'melee')
})

test('Força excepcional no corpo a corpo; arremesso soma a Destreza', () => {
  // 18/60: +2 acerto, +3 dano; Destreza 17: +2 à distância.
  assert.deepEqual(weaponAdjustText(hero(), weapon('Long sword')), { hit: '+2', dmg: '+3', extra: null })
  assert.deepEqual(weaponAdjustText(hero(), weapon('Spear', thrown)), { hit: '+2', dmg: '+3', extra: 'thrown +4 / +3' })
  assert.deepEqual(weaponAdjustText(hero(), weapon('Dart', '10/20/40')), { hit: '+4', dmg: '+3', extra: null })
})

test('arco leva só a penalidade de Força; besta, nada', () => {
  assert.deepEqual(weaponAdjustText(hero(), weapon('Long bow', '50/100/170')), { hit: '+2', dmg: '0', extra: null })
  assert.deepEqual(weaponAdjustText(hero('Human', { strength: 4, exceptionalStrength: null }), weapon('Long bow', '50/100/170')), { hit: '0', dmg: '-1', extra: null })
  assert.deepEqual(weaponAdjustText(hero('Human', { strength: 4 }), weapon('Light crossbow', '60/120/180')), { hit: '+2', dmg: '0', extra: null })
})

test('especialização: +1/+2 no corpo a corpo, à queima-roupa no arco', () => {
  assert.deepEqual(weaponAdjustText(hero(), weapon('Long sword', '—', { isSpecialized: true })), { hit: '+3', dmg: '+5', extra: null })
  // O "+1/+2" que a versão antiga semeou vale como vazio.
  assert.deepEqual(weaponAdjustText(hero(), weapon('Long sword', '—', { isSpecialized: true, thac0: '+1', dmgAdj: '+2' })), { hit: '+3', dmg: '+5', extra: null })
  assert.deepEqual(weaponAdjustText(hero(), weapon('Long bow', '50/100/170', { isSpecialized: true, thac0: '+2*' })), { hit: '+2', dmg: '0', extra: 'point blank +4' })
})

test('bônus racial: elfo com arco e espadas curta e longa; halfling no arremesso e na funda', () => {
  assert.equal(weaponAdjustText(hero('Elf'), weapon('Long sword')).hit, '+3')
  assert.equal(weaponAdjustText(hero('Elf'), weapon('Two-handed sword')).hit, '+2')
  assert.equal(weaponAdjustText(hero('Elf'), weapon('Short bow', '50/100/150')).hit, '+3')
  assert.equal(weaponAdjustText(hero('Elf'), weapon('Light crossbow', '60/120/180')).hit, '+2')
  assert.equal(weaponAdjustText(hero('Halfling'), weapon('Sling (stone)', '40/80/160')).hit, '+3')
  assert.equal(weaponAdjustText(hero('Halfling'), weapon('Dagger', thrown)).extra, 'thrown +5 / +3')
  // Contra um tipo de inimigo não entra na arma.
  assert.equal(weaponAdjustText(hero('Dwarf'), weapon('Long sword')).hit, '+2')
})

test('o que o jogador escreve prevalece; o ajuste escrito na ficha vale mais que a tabela', () => {
  assert.deepEqual(weaponAdjustText(hero(), weapon('Long sword', '—', { thac0: '+5', dmgAdj: '+6' })), { hit: '+5', dmg: '+6', extra: null })
  const written = { ...hero(), details: { strengthHit: '+3', strengthDamage: '+7' } } as unknown as PlayerCharacter
  assert.deepEqual(weaponAdjustText(written, weapon('Long sword')), { hit: '+3', dmg: '+7', extra: null })
})
