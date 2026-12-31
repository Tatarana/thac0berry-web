// Movimento de combate (Player's Option: Combat & Tactics, cap. 1;
// src/rules/combatMovement.ts), conferido contra a tabela do rules.json.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import * as M from '../src/rules/combatMovement.ts'
import { normalMovement } from '../src/rules/encumbrance.ts'
import { setRaceData } from '../src/rules/raceKit.ts'

const file = join(resolve(process.env.DATA_DIR ?? 'data-cache'), 'rules.json')
const hero = (strength: number, dexterity: number, movement = 12, base = '') =>
  ({
    abilities: { strength, dexterity, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
    movement,
    page2Movement: { base, jog: '', runX3: '', runX4: '', runX5: '', day: '' },
  }) as Parameters<typeof M.combatMovement>[0]
const races = join(resolve(process.env.DATA_DIR ?? 'data-cache'), 'races.json')
const squares = (m: M.CombatMovement) => m.moves.map((x) => x.squares)

test('a tabela de carga bate com o livro, linha por linha', { skip: !existsSync(file) }, () => {
  const rules = JSON.parse(readFileSync(file, 'utf8')) as { id: string; tables: { title: string; rows: string[][] }[] }[]
  const table = rules.find((r) => r.id === 'poct_ch01_movement')?.tables.find((t) => t.title === 'Combat Movement by Encumbrance')
  assert.equal(table?.rows.length, 18)
  for (const row of table!.rows) {
    const [base, ...cells] = row.map(Number)
    const ours = (['unencumbered', 'light', 'moderate', 'heavy', 'severe'] as const).map((k) => M.combatMovementUnder(base, k))
    assert.deepEqual(ours, cells, `movimento ${base}`)
  }
})

test('exemplo do livro: Loftos, humano, Força 17 e Destreza 16 = 14', () => {
  const m = M.combatMovement(hero(17, 16))
  assert.equal(m.base, 14)
  assert.deepEqual(squares(m), [7, 14, 21, 28, 42])
  assert.equal(m.moves[1].feet, 70)
  assert.equal(M.combatMovementText(m), '12 +1 STR +1 DEX = 14')
})

test('com carga: a tabela do Combat & Tactics, frações para baixo', () => {
  const m = M.combatMovement(hero(17, 16), 'moderate')
  assert.equal(m.move, 7)
  assert.deepEqual(squares(m), [3, 7, 10, 14, 21])
  assert.equal(M.combatMovementText(m), '12 +1 STR +1 DEX = 14; moderate load: 7')
})

test('exemplos do livro: cavaleiro com movimento 6 investe 9; humano 12 corre 180 pés no sprint', () => {
  assert.equal(M.combatMovement(hero(10, 10), 'moderate').moves[2].squares, 9)
  assert.equal(M.combatMovement(hero(10, 10)).moves[4].feet, 180)
})

test('anão (base da raça), atributos baixos e o mínimo de 1', () => {
  assert.equal(M.combatMovement(hero(10, 10, 12, '6"')).base, 6)
  const weak = M.combatMovement(hero(3, 3, 12, '6"'))
  assert.ok(weak.strength < 0 && weak.dexterity < 0)
  assert.equal(weak.base, Math.max(1, 6 + weak.strength + weak.dexterity))
  assert.deepEqual(squares(M.combatMovement(hero(10, 10), 'severe')), [1, 1, 1, 2, 3])
})

test('acima de 18, a mesma proporção', () => {
  assert.equal(M.combatMovementUnder(24, 'light'), 18)
  assert.equal(M.combatMovementUnder(24, 'moderate'), 12)
  assert.equal(M.combatMovementUnder(24, 'heavy'), 6)
})

test('ficha antiga, sem o Base da página 2: vale o movimento da raça', { skip: !existsSync(races) }, () => {
  setRaceData(JSON.parse(readFileSync(races, 'utf8')))
  const old = (race: string, movement = 12, page2Movement: { base: string } | null = null) =>
    ({ ...hero(10, 10, movement), race, page2Movement }) as unknown as Parameters<typeof M.combatMovement>[0]
  assert.equal(M.combatMovement(old('Dwarf')).base, 6)
  assert.equal(M.combatMovement(old('Halfling')).base, 6)
  assert.equal(M.combatMovement(old('Elf')).base, 12)
  assert.equal(normalMovement(old('Dwarf')), 6, 'a regra de carga usa a mesma base')
  // O que está escrito na ficha prevalece; raça desconhecida fica com o Movement.
  assert.equal(M.combatMovement(old('Dwarf', 9)).base, 9)
  assert.equal(M.combatMovement(old('Dwarf', 12, { base: '8"' })).base, 8)
  assert.equal(M.combatMovement(old('Something else')).base, 12)
})
