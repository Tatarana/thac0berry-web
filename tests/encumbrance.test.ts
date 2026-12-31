// Carga (PHB cap. 6; src/rules/encumbrance.ts). As faixas da Tabela 47 são
// conferidas contra o rules.json do thac0berry-data.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import * as E from '../src/rules/encumbrance.ts'

const dir = resolve(process.env.DATA_DIR ?? 'data-cache')
type Input = Parameters<typeof E.characterLoad>[0]
const item = (name: string, weight: string, location = 'Pack') => ({ id: name, item: name, weight, location, column: 0 })
const hero = (over: Record<string, unknown> = {}): Input =>
  ({
    usesEncumbrance: true,
    abilities: { strength: 16, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
    movement: 12,
    treasure: { platinum: 0, gold: 0, electrum: 0, silver: 0, copper: 0 },
    weapons: [],
    armorRating: '',
    shieldRating: '',
    page2Equipment: [],
    ...over,
  }) as unknown as Input
const load = (over: Record<string, unknown> = {}, coins = false) => E.characterLoad(hero(over), coins)!

test('Tabela 47: os limites batem com o livro, linha por linha', { skip: !tableFile() }, () => {
  const table = tableFile()!
  const score = (text: string): [number, number | null][] => {
    const [a, b] = text.split('/')
    if (b) return [[18, b === '00' ? 100 : Number(b.split('-')[1])]]
    return a.split('-').map((n) => [Number(n), null])
  }
  for (const [strength, ...cells] of table) {
    const expected = cells.slice(0, 5).map((t) => Number(t.split('-').pop()))
    for (const [s, x] of score(strength)) assert.deepEqual(E.loadLimits({ strength: s, exceptionalStrength: x }).limits, expected, `Força ${strength}`)
  }
  assert.equal(E.loadLimits({ strength: 19, exceptionalStrength: null }).beyondTable, true)
  assert.deepEqual(E.loadLimits({ strength: 19, exceptionalStrength: null }).limits, [485, 524, 563, 602, 630])
})

function tableFile(): string[][] | null {
  try {
    const rules = JSON.parse(readFileSync(join(dir, 'rules.json'), 'utf8')) as { tables?: { title: string; rows: string[][] }[] }[]
    return rules.flatMap((r) => r.tables ?? []).find((t) => t.title === 'Table 47: Character Encumbrance')?.rows ?? null
  } catch {
    return null
  }
}

test('desligada (padrão): nada muda na ficha', () => {
  assert.equal(E.characterLoad(hero({ usesEncumbrance: undefined, page2Equipment: [item('Anvil', '500 lbs.')] }), true), null)
  assert.deepEqual(E.loadModifiers(null), { toHit: [], ac: [] })
})

test('soma: equipamento + 5 lb de roupa; o que está no estábulo, na montaria ou não carregado fica fora', () => {
  const l = load({ page2Equipment: [item('Rope', '20 lbs.'), item('Saddle', '35 lbs.', 'On mount'), item('Horse', '900', 'Stable'), item('Wagon', '400', 'not carried'), item('Belt', '')] })
  assert.equal(l.total, 25)
  assert.equal(l.category, 'unencumbered')
  assert.equal(l.move, 12)
})

test('moedas: 50 por libra, só se a campanha quiser', () => {
  const treasure = { platinum: 10, gold: 100, electrum: 0, silver: 90, copper: 50 }
  assert.equal(load({ treasure }).total, 5)
  assert.equal(load({ treasure }, true).total, 10)
  assert.equal(load({ treasure }, true).coins, 5)
})

test('categorias, movimento e penalidades (Força 16)', () => {
  const at = (lb: number) => {
    const l = load({ page2Equipment: [item('Load', `${lb - 5} lbs.`)] })
    return [l.category, l.move, l.attackPenalty, l.acPenalty, l.overMax]
  }
  assert.deepEqual(at(70), ['unencumbered', 12, 0, 0, false])
  assert.deepEqual(at(71), ['light', 8, 0, 0, false])
  assert.deepEqual(at(101), ['moderate', 6, -1, 0, false])
  assert.deepEqual(at(131), ['heavy', 4, -2, 1, false])
  assert.deepEqual(at(161), ['severe', 1, -4, 3, false])
  assert.deepEqual(at(196), ['severe', 1, -4, 3, true])
})

test('movimento de base 6 (raça) e nunca abaixo de 1', () => {
  assert.equal(E.normalMovement({ movement: 12, page2Movement: { base: '6"', jog: '', runX3: '', runX4: '', runX5: '', day: '' } }), 6)
  assert.equal(E.normalMovement({ movement: 15, page2Movement: { base: '12"', jog: '', runX3: '', runX4: '', runX5: '', day: '' } }), 15)
  assert.deepEqual(E.loadRows.map((r) => E.loadMovement(6, r)), [4, 3, 2, 1])
  assert.deepEqual(E.loadRows.map((r) => E.loadMovement(1, r)), [1, 1, 1, 1])
})

test('armadura mágica: conta para o máximo, não para os efeitos (exemplo do Cwell, PHB)', () => {
  const abilities = { strength: 12, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 }
  const l = load({ abilities, page2Equipment: [item('Gear', '45 lbs.'), item('Chain mail +1', '60 lbs.', 'Worn')] })
  assert.equal(l.total, 110)
  assert.equal(l.magicArmor, 60)
  assert.equal(l.category, 'light')
  // Também quando o "+1" está em Magic Items e a lista tem só "Chain mail".
  const linked = load({ abilities, page2Equipment: [item('Chain mail', '60 lbs.', 'Worn')], page2MagicItems: [{ id: 'm', name: 'Chain Mail +1', quantity: 1 }] })
  assert.equal(linked.magicArmor, 60)
  assert.equal(load({ abilities, page2Equipment: [item('Chain mail', '40 lbs.')] }).magicArmor, 0)
})

test('o que está escrito à mão prevalece', () => {
  assert.equal(load({ page2TotalWeight: '140 lbs' }).category, 'heavy')
  assert.equal(load({ page2TotalWeight: '140' }).sum, 5)
  assert.equal(load({ page2EquipmentEncumbrance: 'Moderate' }).attackPenalty, -1)
  assert.equal(load({ page2EquipmentEncumbrance: 'Light', page2MovementRate: '9' }).move, 9)
  const row = (weightCarried: string, moveRate: string, attackPenalty: string) => ({ weightCarried, moveRate, attackPenalty, acPenalty: '–' })
  const page2EncumbranceTable = { light: row('up to 200', '10', '−3'), moderate: row('', '', ''), heavy: row('', '', ''), severe: row('', '', '') }
  const l = load({ page2EncumbranceTable, page2Equipment: [item('Load', '145 lbs.')] })
  assert.deepEqual([l.category, l.move, l.attackPenalty], ['light', 10, -3])
})

test('avisa armas, armadura e escudo sem peso na lista', () => {
  const weapons = [{ name: 'Long sword +1' }, { name: 'Long bow (Flight arrow)' }, { name: 'Long bow (Sheaf arrow)' }, { name: 'Dagger' }, { name: 'Unarmed' }]
  const l = load({ weapons, armorRating: '5', shieldRating: '-1', page2Equipment: [item('Sword, long', '4 lbs.'), item('Long bow', '3 lbs.'), item('Dagger', ''), item('Leather backpack', '2 lbs.')] })
  assert.deepEqual(l.missing, ['Dagger', 'armor', 'shield'])
  assert.deepEqual(load({ armorRating: '5', page2Equipment: [item('Chain mail', '40 lbs.')] }).missing, [])
})

test('linhas dos modificadores', () => {
  const m = E.loadModifiers(load({ page2EquipmentEncumbrance: 'Heavy' }))
  assert.deepEqual(m, { toHit: [{ label: 'Heavy load', value: '−2' }], ac: [{ label: 'Heavy load', value: '+1' }] })
  assert.deepEqual(E.loadModifiers(load({ page2EquipmentEncumbrance: 'Light' })), { toHit: [], ac: [] })
})

test('tabela Movement: Jog x2 e Run x3, x4, x5 (PHB cap. 14); com carga, a partir do movimento de agora', () => {
  const rates = (base: string) => ({ base, jog: '', runX3: '', runX4: '', runX5: '', day: '' })
  const free = E.movementPaces(hero({ page2Movement: rates('12"') }), null)
  assert.deepEqual([free.move, free.sameAsBase, free.changed], [12, true, false])
  assert.deepEqual(free.computed, { base: '12"', jog: '24', runX3: '36', runX4: '48', runX5: '60', day: '' })
  const c = hero({ page2Movement: rates('12"'), page2EquipmentEncumbrance: 'Moderate' })
  const loaded = E.movementPaces(c, E.characterLoad(c, false))
  assert.equal(loaded.sameAsBase, false)
  assert.deepEqual(loaded.computed, { base: '12"', jog: '12', runX3: '18', runX4: '24', runX5: '30', day: '' })
  assert.equal(E.movementPaces(hero(), null).computed.base, '12"')
})
