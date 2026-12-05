// Armaduras do kit no armeiro (src/rules/kitArmor.ts), conferidas com os dados reais.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import type { KitArmorPicks } from '../src/data/kits.ts'
import * as A from '../src/rules/kitArmor.ts'

const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
const kits = JSON.parse(readFileSync(join(source, 'kits.json'), 'utf8')) as { name: string; mechanics: { armor: { picks?: KitArmorPicks } } }[]
const picks = (name: string) => kits.find((k) => k.name === name)!.mechanics.armor.picks
const armor = (name: string) => ({ name, kind: 'armor' })
const shield = (name: string) => ({ name, kind: 'shield' })

test('restrição na criação: o que está fora não é permitido nem sugerido', () => {
  const gladiator = picks('Gladiator')
  assert.equal(A.kitArmorAllows(gladiator, armor('Studded leather')), true)
  assert.equal(A.kitArmorPick(gladiator, armor('Studded leather')), true)
  assert.equal(A.kitArmorAllows(gladiator, armor('Chain mail')), false)
  // Sem lista de escudos, vale a classe, e o escudo não entra no filtro do kit.
  assert.equal(A.kitArmorAllows(gladiator, shield('Medium Shield')), true)
  assert.equal(A.kitArmorPick(gladiator, shield('Medium Shield')), false)
  assert.equal(A.kitArmorAllows(picks('Savage'), armor('Scale mail')), false)
})

test('exige, recomenda e desaconselha', () => {
  assert.equal(A.kitArmorBadge(picks('Noble Warrior'), shield('Small Shield')), 'requires')
  assert.equal(A.kitArmorBadge(picks('Warder'), shield('Small Shield')), 'suggests')
  assert.equal(A.kitArmorPick(picks('Warder'), armor('Leather')), false)
  assert.equal(A.kitArmorBadge(picks('Pirate/Outlaw'), armor('Plate mail')), 'against')
  assert.equal(A.kitArmorPick(picks('Pirate/Outlaw'), armor('Plate mail')), false)
})

test('kit sem regra não muda nada', () => {
  assert.equal(A.kitArmorAllows(null, armor('Full plate')), true)
  assert.equal(A.kitArmorPick(undefined, armor('Full plate')), false)
  assert.equal(A.kitArmorBadge(null, armor('Full plate')), null)
})
