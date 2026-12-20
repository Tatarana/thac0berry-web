// Dragonlance (2026-12-19): a ambientação e as cinco raças de Krynn.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bodyTable } from '../src/rules/description.ts'
import * as K from '../src/rules/raceKit.ts'
import { thievingSeedTotal } from '../src/rules/rules.ts'

const krynn = ['Gully Dwarf', 'Half-Elf (Krynn)', 'Kender', 'Krynn Minotaur', 'Tinker Gnome']

test('raças de Krynn: só entram com Dragonlance ou sem filtro', () => {
  for (const race of krynn) {
    assert.ok(K.selectableRaces(['Dragonlance']).includes(race), race)
    assert.ok(K.selectableRaces(null).includes(race), race)
    assert.ok(!K.selectableRaces(['Dark Sun']).includes(race), race)
    assert.equal(K.matchRace(race), race)
  }
  // Os nomes do PHB continuam casando com o PHB.
  for (const race of ['Dwarf', 'Elf', 'Gnome', 'Half-Elf', 'Halfling']) assert.equal(K.matchRace(race), race)
})

test('raças de Krynn: limites do Tales of the Lance e ajustes de ladrão', () => {
  assert.equal(K.levelLimit('Krynn Minotaur', 'Fighter'), 'unlimited')
  assert.equal(K.levelLimit('Krynn Minotaur', 'Mage'), 14)
  assert.equal(K.levelLimit('Half-Elf (Krynn)', 'Fighter'), 14)
  assert.equal(thievingSeedTotal('Hide in Shadows', 'Thief', 'Kender', 12), '20%')
  assert.notEqual(thievingSeedTotal('Read Languages', 'Thief', 'Gully Dwarf', 12), thievingSeedTotal('Read Languages', 'Thief', 'Dwarf', 12))
  assert.equal(bodyTable('Gully Dwarf').maxAge, 55)
})

test('Kender e Gully Dwarf: limites do Tales of the Lance', () => {
  assert.equal(K.levelLimit('Kender', 'Ranger'), 9)
  assert.equal(K.levelLimit('Kender', 'Bard'), 6)
  assert.equal(K.levelLimit('Gully Dwarf', 'Fighter'), 6)
  assert.equal(K.levelLimit('Gully Dwarf', 'Thief'), 8)
})
