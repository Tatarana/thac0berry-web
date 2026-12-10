import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { attacksPerRound, formatRate, parseRate, specialistTable, warriorMelee } from '../src/rules/attacksPerRound.ts'

type Hero = Parameters<typeof attacksPerRound>[0]
const hero = (characterClass: string, level: number, extra: Partial<Hero> = {}): Hero => ({ characterClass, level, multiClasses: [], formerClasses: [], ...extra }) as Hero
const weapon = (name: string, attacks = '1', range = '—', isSpecialized = false) => ({ name, attacks, range, isSpecialized })

test('cadência: texto e número', () => {
  assert.equal(parseRate('2/1'), 2)
  assert.equal(parseRate('3/2'), 1.5)
  assert.equal(parseRate('1'), 1)
  assert.equal(parseRate('—'), null)
  assert.deepEqual([1, 1.5, 2, 0.5, 2.5].map(formatRate), ['1', '3/2', '2', '1/2', '5/2'])
})

test('Tabela 15: guerreiro no corpo a corpo; não guerreiro, 1', () => {
  assert.equal(attacksPerRound(hero('Fighter', 6), weapon('Long sword')).auto, '1')
  assert.equal(attacksPerRound(hero('Ranger', 7), weapon('Long sword')).auto, '3/2')
  assert.equal(attacksPerRound(hero('Paladin', 13), weapon('Long sword')).auto, '2')
  assert.equal(attacksPerRound(hero('Gladiator', 8), weapon('Long sword')).auto, '3/2')
  assert.equal(attacksPerRound(hero('Thief', 13), weapon('Long sword')).auto, '1')
})

test('Tabela 35: especialista, por tipo de arma', () => {
  const f = (level: number) => hero('Fighter', level)
  assert.equal(attacksPerRound(f(1), weapon('Long sword', '1', '—', true)).auto, '3/2')
  assert.equal(attacksPerRound(f(7), weapon('Long sword', '1', '—', true)).auto, '2')
  assert.equal(attacksPerRound(f(13), weapon('Long sword', '1', '—', true)).auto, '5/2')
  assert.equal(attacksPerRound(f(7), weapon('Heavy crossbow', '1/2', '16/32/48', true)).auto, '1')
  assert.equal(attacksPerRound(f(1), weapon('Light crossbow', '1', '12/24/36', true)).auto, '1')
  assert.equal(attacksPerRound(f(1), weapon('Dart', '3/1', '2/4/6', true)).auto, '4')
  // Arco: o especialista não ganha ataque.
  assert.equal(attacksPerRound(f(13), weapon('Long bow', '2/1', '7/14/21', true)).auto, '2')
  // Adaga: corpo a corpo e arremesso.
  assert.equal(attacksPerRound(f(7), weapon('Dagger', '2/1', '1/2/3', true), '2/1').text, '2 · thrown 4')
  assert.equal(attacksPerRound(f(7), weapon('Dagger', '2/1', '1/2/3', true), '2/1').thrown, 'thrown 4')
  // Mesma cadência nos dois: uma linha só.
  assert.equal(attacksPerRound(hero('Fighter', 3), weapon('Spear', '1', '1/2/3'), '1').thrown, null)
  assert.equal(attacksPerRound(hero('Mage', 7), weapon('Dagger', '2/1', '1/2/3'), '2/1').text, '1 · thrown 2')
})

test('especialização por exceção: multiclasse, guerreiro sem Fighter, Gypsy', () => {
  // Fighter/Mage: nível de Fighter.
  const fm = hero('Fighter', 7, { multiClasses: [{ characterClass: 'Mage', level: 8 }] })
  assert.equal(attacksPerRound(fm, weapon('Long sword', '1', '—', true)).auto, '2')
  // Mage/Thief com kit que deixa especializar: maior nível.
  const mt = hero('Mage', 7, { multiClasses: [{ characterClass: 'Thief', level: 8 }] })
  const r = attacksPerRound(mt, weapon('Long sword', '1', '—', true))
  assert.equal(r.auto, '2')
  assert.match(r.why, /Thief 8, specialized/)
  // Ranger especializado (kit): nível de Ranger.
  assert.equal(attacksPerRound(hero('Ranger', 13), weapon('Long sword', '1', '—', true)).auto, '5/2')
  // Gypsy só faca: nível dela.
  assert.equal(attacksPerRound(hero('Gypsy', 3), weapon('Knife', '1', '—', true)).auto, '3/2')
})

test('escrito à mão prevalece; o #AT do livro não conta como escrito', () => {
  assert.equal(attacksPerRound(hero('Fighter', 7), weapon('Long sword', '1'), '1').typed, '')
  assert.equal(attacksPerRound(hero('Fighter', 7), weapon('Long sword', '3'), '1').typed, '3')
  assert.equal(attacksPerRound(hero('Fighter', 7), weapon('Long bow', '2/1', '7/14/21'), '2/1').typed, '')
})

test('as tabelas batem com o rules.json', () => {
  const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
  const rules = JSON.parse(readFileSync(join(source, 'rules.json'), 'utf8')) as { tables?: { tableNumber: string; title: string; rows: string[][] }[] }[]
  const tables = rules.flatMap((r) => r.tables ?? [])
  const t15 = tables.find((t) => t.title.startsWith('Table 15: Warrior Melee'))!
  const t35 = tables.find((t) => t.title.startsWith('Table 35: Specialist Attacks'))!
  // "3/2 rounds", "3 attacks in 2 rounds", "1/round" → ataques por rodada.
  const rate = (s: string) => {
    const inRounds = /(\d+) attacks? in (\d+) rounds?/.exec(s)
    if (inRounds) return Number(inRounds[1]) / Number(inRounds[2])
    return parseRate(s)!
  }
  assert.deepEqual(t15.rows.map((r) => rate(r[1])), warriorMelee)
  const cols = ['melee', 'lightCrossbow', 'heavyCrossbow', 'thrownDagger', 'thrownDart', 'otherMissiles'] as const
  cols.forEach((col, i) => assert.deepEqual(t35.rows.map((r) => rate(r[i + 1])), [...specialistTable[col]], col))
})
