// A ficha compartilhada por link (src/rules/sharedCharacter.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { itemACParts } from '../src/rules/armorClass.ts'
import { finalArmorClass } from '../src/rules/rules.ts'
import * as S from '../src/rules/sharedCharacter.ts'
import type { PlayerCharacter, SpellSheet } from '../src/types/library.ts'

const blank = { name: '', weapons: [], abilities: { strength: 10, wisdom: 10 }, saves: { spell: 20 }, treasure: { gold: 0 }, details: {} } as unknown as PlayerCharacter

test('o que veio do link completa um personagem em branco', () => {
  const c = S.sharedCharacter(
    { character: { name: 'Sadira', abilities: { wisdom: 18 } as PlayerCharacter['abilities'] }, spellSheet: { title: 'Dia 2' }, portrait: null, showEquipment: false, showStory: false, schemaVersion: 1, updatedAt: '' },
    blank,
  )
  assert.deepEqual([c.name, c.abilities.strength, c.abilities.wisdom, c.weapons.length, c.treasure.gold], ['Sadira', 10, 18, 0, 0])
  assert.deepEqual(c.spellSheets[0].slotBoard.slots, [])
})

test('magias preparadas: as do catálogo guardam só o id; o nome vem do índice', () => {
  const slot = (preparedSpellID: string, orderKey: number, isSpent = false) => ({ id: '', level: 1, caster: 'divine', preparedSpellID, preparedSpellName: null, isSpent, orderKey })
  const sheet = { slotBoard: { slots: [slot('B', 1), slot('A', 2, true), slot('A', 3)] } } as unknown as SpellSheet
  const groups = S.preparedSpells(sheet, (id) => ({ A: 'Bless', B: 'Command' })[id])
  assert.deepEqual(groups[0].spells.map((s) => `${s.name} ${s.total}/${s.spent}`), ['Command 1/0', 'Bless 2/1'])
  // índice ainda carregando: a linha existe, sem nome
  assert.deepEqual(S.preparedSpells(sheet)[0].spells.map((s) => `${s.name} ${s.total}`), ['… 1', '… 2'])
})

test('magias preparadas: por círculo, repetidas contadas, as gastas à parte', () => {
  const slot = (preparedSpellName: string, level: number, isSpent = false, orderKey = 0) => ({ id: '', level, caster: 'arcane', preparedSpellName, isSpent, orderKey })
  const sheet = { slotBoard: { slots: [slot('Sleep', 1, true, 1), slot('Sleep', 1, false, 2), slot('Web', 2), slot('', 1)] } } as unknown as SpellSheet
  const groups = S.preparedSpells(sheet)
  assert.deepEqual(groups.map((g) => [g.level, g.spells.map((s) => `${s.name} ${s.total}/${s.spent}`)]), [[1, ['Sleep 2/1']], [2, ['Web 1/0']]])
})

test('o endereço e o formato do código', () => {
  assert.equal(S.shareLink('https://x.dev/thac0berry-web/', 'ab'), 'https://x.dev/thac0berry-web/#/s/ab')
  assert.ok(S.isShareToken('0123456789abcdef0123456789abcdef'))
  assert.ok(!S.isShareToken('../x'))
})

test('equipamento oculto: a CA continua contando os itens de proteção', () => {
  const acItems = [{ id: 'a', name: 'Ring of Protection +2', quantity: 1 }]
  const c = S.sharedCharacter({ character: { armorClass: 10 }, spellSheet: null, portrait: null, acItems, showEquipment: false, showStory: true, schemaVersion: 1, updatedAt: '' }, blank)
  assert.equal(finalArmorClass(c), 8)
})

test('equipamento oculto: o racional da CA não diz qual é o item', () => {
  const acItems = [{ id: 'a', name: 'Ring of Protection +2', quantity: 1 }]
  const c = S.sharedCharacter({ character: { armorClass: 10 }, spellSheet: null, portrait: null, acItems, showEquipment: false, showStory: true, schemaVersion: 1, updatedAt: '' }, blank)
  assert.deepEqual(itemACParts(c.page2MagicItems, c).map((p) => [p.name, p.kind, p.bonus]), [['Hidden item', 'ring', 2]])
})
