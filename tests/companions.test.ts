import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as R from '../src/rules/companions.ts'
import type { Monster } from '../src/data/monsters.ts'
import type { PlayerCharacter } from '../src/types/library.ts'

const hero = (characterClass: string, level: number, extra: object = {}) => ({ characterClass, level, ...extra }) as unknown as PlayerCharacter

test('companheiro: druida e ranger sempre têm o espaço; os outros, só quando têm um', () => {
  assert.equal(R.showsCompanions(hero('Druid', 1)), true)
  assert.equal(R.showsCompanions(hero('Ranger', 1)), true)
  assert.equal(R.showsCompanions(hero('Fighter', 9)), false)
  assert.equal(R.showsCompanions(hero('Fighter', 9, { multiClasses: [{ characterClass: 'Druid', level: 3 }] })), true)
  assert.equal(R.showsCompanions(hero('Mage', 9, { companions: [{ id: 'a' }] })), true)
})

test('Animal Friendship: 2 DV por nível da classe sacerdotal; só os do feitiço contam', () => {
  const c = hero('Fighter', 9, { multiClasses: [{ characterClass: 'Druid', level: 5 }], companions: [{ origin: 'friendship', hitDiceValue: 4 }, { origin: 'friendship', hitDiceValue: 0.5 }, { origin: 'follower', hitDiceValue: 8 }] })
  assert.equal(R.friendshipLimit(c), 10)
  assert.equal(R.friendshipUsed(c), 4.5)
  assert.equal(R.friendshipLimit(hero('Mage', 3)), 6)
})

test('dados de vida do livro: PV rolados e o que conta no limite', () => {
  const max = () => 0.999
  const min = () => 0
  assert.equal(R.rollHitPoints('4+4', max), 36)
  assert.equal(R.rollHitPoints('3', min), 3)
  assert.equal(R.rollHitPoints('1-1', min), 1)
  assert.equal(R.rollHitPoints('2-1', max), 15)
  assert.equal(R.rollHitPoints('1/2', max), 4)
  assert.equal(R.rollHitPoints('1-4 hp', max), 4)
  assert.equal(R.rollHitPoints('4-6', max), 32)
  assert.equal(R.rollHitPoints('Varies', max), 1)
  assert.deepEqual(['4+4', '1-1', '1/2', 'Varies'].map(R.hitDiceValue), [4, 1, 0.5, null])
})

test('truques: 3 por ponto de INT, como o livro escreve a inteligência', () => {
  assert.equal(R.tricksAllowed('Animal (1)'), '3')
  assert.equal(R.tricksAllowed('Semi- (2-4)'), '6–12')
  assert.equal(R.tricksAllowed('Non-'), null)
})

test('do compêndio: números copiados, variante no nome, "Nil" fora', () => {
  const variant = (name: string) => ({ name, source: null, ecology: { intelligence: 'Semi- (2-4)' }, combat: { armorClass: { text: '7', value: 7 }, hitDice: { text: '3+3', value: 3 }, thac0: { text: '17', value: 17 }, movement: '12', attacks: '3', damage: '1-3/1-3/1-6', specialDefenses: 'Nil', size: 'M' } })
  const bear = { id: 'bear', name: 'Bear', variants: [variant('Black'), variant('Brown')] } as unknown as Monster
  const x = R.companionFromMonster('1', bear, bear.variants[0], 'friendship', () => 0)
  assert.equal(x.species, 'Bear — Black')
  assert.deepEqual([x.hitPointsMax, x.hitPointsCurrent, x.armorClass, x.thac0, x.hitDiceValue, x.specialDefenses, x.monsterID], [6, 6, 7, 17, 3, null, 'bear'])
})

test('CA com dois valores no livro ("5/6"): entra a de frente', () => {
  const lion = { id: 'great_cat', name: 'Great Cat', variants: [{ name: 'Common Lion', source: null, ecology: {}, combat: { armorClass: { text: '5/6', value: null } } }] } as unknown as Monster
  assert.equal(R.companionFromMonster('1', lion, lion.variants[0], 'friendship').armorClass, 5)
})

test('parte própria (aba, link, PDF): druida e ranger com companheiro; os outros têm na página 2', () => {
  const one = { companions: [{ id: 'a' }] }
  assert.equal(R.separateCompanions(hero('Druid', 1, one)), true)
  assert.equal(R.separateCompanions(hero('Ranger', 1)), false)
  assert.equal(R.separateCompanions(hero('Fighter', 1, one)), false)
})
