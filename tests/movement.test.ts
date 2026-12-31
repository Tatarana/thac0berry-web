// Movimento com itens mágicos (src/rules/movement.ts); os efeitos vêm dos
// magic_*.json do thac0berry-data (tests/setup-races.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { combatMovement, combatMovementText } from '../src/rules/combatMovement.ts'
import { characterLoad, movementPaces } from '../src/rules/encumbrance.ts'
import { lineMovement, movementText, movementWithItems } from '../src/rules/movement.ts'

type Input = Parameters<typeof characterLoad>[0]
const wear = (matchedItemID: string, over = {}) => ({ id: matchedItemID, name: matchedItemID, quantity: 1, matchedItemID, ...over })
/** Os números do caso que o usuário relatou: anão, Força 18/84, Destreza 12. */
const dwarf = (items: unknown[] = [], over: Record<string, unknown> = {}) =>
  ({
    race: 'Dwarf',
    abilities: { strength: 18, exceptionalStrength: 84, dexterity: 12, constitution: 18, intelligence: 10, wisdom: 10, charisma: 10 },
    movement: 12,
    weight: '',
    page2Movement: { base: '6"', jog: '', runX3: '', runX4: '', runX5: '', day: '' },
    treasure: { platinum: 0, gold: 0, electrum: 0, silver: 0, copper: 0 },
    weapons: [],
    armorRating: '',
    shieldRating: '',
    page2Equipment: [],
    page2MagicItems: items,
    ...over,
  }) as unknown as Input
const gear = (pounds: number) => ({ page2Equipment: [{ id: 'g', item: 'Gear', weight: `${pounds} lb`, location: 'Pack', column: 0 }] })
const striding = wear('boots_of_striding_and_springing')

test('Boots of Striding and Springing: base 12, e Jog, Run e combate seguem', () => {
  const c = dwarf([striding])
  assert.deepEqual(movementPaces(c, null).computed, { base: '12"', jog: '24', runX3: '36', runX4: '48', runX5: '60', day: '' })
  const m = combatMovement(c)
  assert.equal(m.move, 14)
  assert.equal(combatMovementText(m), '12 +2 STR = 14')
  assert.equal(m.baseItem, 'boots_of_striding_and_springing')
})

test('sem o item, ou guardado, vale o próprio; digitado pelo nome exato também conta', () => {
  assert.equal(combatMovement(dwarf()).move, 8)
  assert.equal(movementWithItems(dwarf([{ ...striding, worn: false }])).value, 6)
  assert.equal(movementWithItems(dwarf([{ id: 'x', name: 'boots of striding and springing', quantity: 1 }])).value, 12)
  assert.equal(movementWithItems(dwarf([{ id: 'x', name: 'Boots', quantity: 1 }])).value, 6)
  assert.equal(movementPaces(dwarf(), null).computed.base, '6"')
})

test('a carga reduz o movimento das botas', () => {
  const load = (lb: number) => characterLoad(dwarf([striding], { ...gear(lb) }), false)!
  assert.deepEqual([load(100).category, load(100).move, load(100).freeUpTo], ['unencumbered', 12, 185])
  assert.deepEqual([load(190).category, load(190).move], ['light', 8])
  assert.equal(load(190).computed.moderate.moveRate, '6')
  assert.equal(combatMovement(dwarf([striding]), 'moderate').move, 7)
})

test('quem já anda mais não perde: a melhor base vale, e bases não somam', () => {
  const human = movementWithItems(dwarf([striding], { race: 'Human', page2Movement: { base: '12"' } }))
  assert.equal(human.value, 12)
  assert.match(human.parts[0].ignored!, /no better/)
  const two = movementWithItems(dwarf([striding, wear('sandals_of_speed')]))
  assert.equal(two.value, 18)
  assert.equal(two.baseItem, 'sandals_of_speed')
  assert.match(two.parts[0].ignored!, /don’t combine/)
})

test('Boots of Speed: exemplo do livro (180 lb + 60 lb = 20), sem a carga reduzir de novo', () => {
  const c = dwarf([wear('boots_of_speed')], { weight: '180 lb', ...gear(55) })
  assert.equal(movementWithItems(c, null, 60).value, 20)
  const load = characterLoad({ ...c, abilities: { ...c.abilities, strength: 10, exceptionalStrength: null } }, false)!
  assert.equal(load.category, 'moderate')
  assert.equal(load.move, 20)
  assert.equal(combatMovement(c, 'moderate', 60).move, 22)
  assert.match(movementWithItems(dwarf([wear('boots_of_speed')])).parts[0].note!, /body weight is missing/)
})

test('bônus, multiplicador, limite de carga e situação', () => {
  const amulet = [wear('amulet_of_cheetah_speed')]
  assert.equal(movementWithItems(dwarf(amulet)).value, 8)
  assert.equal(movementWithItems(dwarf(amulet), 'moderate').value, 6)
  assert.equal(movementWithItems(dwarf([wear('anklet_of_hobbling')])).value, 4)
  assert.equal(movementWithItems(dwarf([wear('anklet_of_hobbling', { quantity: 2 })])).value, 2)
  assert.equal(combatMovementText(combatMovement(dwarf([wear('slippers_of_slowness')]))), '6 +2 STR ×½ = 4')
  const haste = movementWithItems(dwarf([wear('armor_of_haste')]))
  assert.equal(haste.value, 6)
  assert.match(haste.parts[0].ignored!, /on command/)
})

test('itens criados: campos próprios, cópia antiga do livro e campo apagado', () => {
  const custom = (data: object) => ({ id: 'c', name: 'Mine', quantity: 1, customItem: { id: 'c', version: 1, data: { name: 'Mine', ...data } } }) as never
  assert.equal(movementWithItems(dwarf([custom({ baseMovement: 15, movementBonus: 1 })])).value, 16)
  const basedOn = 'boots_of_striding_and_springing'
  assert.equal(lineMovement(custom({ basedOn }))?.base, 12)
  assert.equal(lineMovement(custom({ basedOn, baseMovement: null, movementBonus: null })), null)
  assert.equal(lineMovement(custom({})), null)
})

test('Player’s Option: a base soma o acerto da Força e a reação da Destreza (fórmula do mestre)', () => {
  // O caso do print: Força 18/88 (+2) e Destreza 18 (+2).
  const strong = { abilities: { ...dwarf().abilities, exceptionalStrength: 88, dexterity: 18 } }
  const human = dwarf([], { ...strong, race: 'Human', page2Movement: { base: '12"' } })
  assert.deepEqual(movementPaces(human, null, true).computed, { base: '16"', jog: '32', runX3: '48', runX4: '64', runX5: '80', day: '' })
  assert.equal(movementText(movementPaces(human, null, true).items), '12 +2 STR +2 DEX')
  assert.equal(combatMovement(human).move, 16)
  assert.equal(movementPaces(dwarf([], strong), null, true).computed.base, '10"')
  // Regra desligada: nada muda.
  assert.equal(movementPaces(human, null).computed.base, '12"')
  // Botas: 12 +2 de Força.
  const boots = movementPaces(dwarf([striding]), null, true)
  assert.equal(boots.computed.base, '14"')
  assert.equal(movementText(boots.items), '12 from boots_of_striding_and_springing +2 STR')
})

test('Player’s Option com carga: viagem e combate dão o mesmo número, em todas as categorias', () => {
  for (const lb of [100, 190, 230, 270, 310]) {
    const c = dwarf([striding], gear(lb))
    const load = characterLoad(c, false, true)
    assert.equal(load.move, combatMovement(c, load.category, load.total).move, `${lb} lb`)
  }
  assert.equal(characterLoad(dwarf([striding], gear(190)), false, true).move, 11)
  assert.equal(characterLoad(dwarf([striding], gear(190)), false).move, 8)
})
