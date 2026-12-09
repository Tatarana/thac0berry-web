import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { attackModifier, contactCost, initialCostOf, powerCheck, psychicContest, recover } from '../src/rules/psionicCheck.ts'

const cost = (initial: string, summary = initial) => ({ powerScore: { raw: '' }, pspCost: { initial, maintenance: null, summary } })

test('custo inicial: fixo, mínimo, opções, contato, por unidade, livre', () => {
  assert.deepEqual(initialCostOf(cost('7'), 'original'), { kind: 'fixed', psp: 7 })
  assert.deepEqual(initialCostOf(cost('30+'), 'original'), { kind: 'min', min: 30 })
  assert.deepEqual(initialCostOf(cost('10 +'), 'original'), { kind: 'min', min: 10 })
  assert.deepEqual(initialCostOf(cost('65/130'), 'original'), { kind: 'options', options: [65, 130] })
  assert.deepEqual(initialCostOf(cost('contact'), 'original'), { kind: 'contact', extra: 0 })
  assert.deepEqual(initialCostOf(cost('contact +8'), 'original'), { kind: 'contact', extra: 8 })
  assert.deepEqual(initialCostOf(cost('contact (or 1*)'), 'original'), { kind: 'contact', extra: 0 })
  assert.deepEqual(initialCostOf(cost('10/person + contact'), 'original'), { kind: 'per', unit: 10, label: 'person', plusContact: true })
  assert.deepEqual(initialCostOf(cost('5/increase'), 'original'), { kind: 'per', unit: 5, label: 'increase', plusContact: false })
  assert.deepEqual(initialCostOf(cost('1/25 miles'), 'original'), { kind: 'per', unit: 1, label: '25 miles', plusContact: false })
  assert.deepEqual(initialCostOf(cost('5 x # spliced'), 'original'), { kind: 'per', unit: 5, label: 'spliced', plusContact: false })
  assert.deepEqual(initialCostOf(cost('25 x magnification'), 'original'), { kind: 'per', unit: 25, label: 'magnification', plusContact: false })
  assert.equal(initialCostOf(cost('varies'), 'original').kind, 'free')
})

test('Contact: 3/8/13/18 pelo nível ou HD do alvo', () => {
  assert.equal(contactCost(1).psp, 3)
  assert.equal(contactCost(5).psp, 3)
  assert.equal(contactCost(6).psp, 8)
  assert.equal(contactCost(15).psp, 13)
  assert.deepEqual(contactCost(20), { psp: 18, beyond: false })
  assert.deepEqual(contactCost(22), { psp: 23, beyond: true })
})

test('power check: sucesso, especial, 1, 20 e falha pela metade arredondada para cima', () => {
  assert.equal(powerCheck(8, 12, 7).result, 'success')
  assert.deepEqual([powerCheck(12, 12, 7).result, powerCheck(12, 12, 7).psp], ['special', 7])
  assert.deepEqual([powerCheck(1, -2, 7).result, powerCheck(1, -2, 7).psp], ['minimum', 7])
  assert.deepEqual([powerCheck(20, 25, 7).result, powerCheck(20, 25, 7).psp], ['failure', 4])
  assert.deepEqual([powerCheck(15, 12, 9).result, powerCheck(15, 12, 9).psp], ['failure', 5])
})

test('recuperação: por hora, até o máximo', () => {
  assert.equal(recover(10, 40, 6, 2), 22)
  assert.equal(recover(38, 40, 12, 1), 40)
})

test('Tabela 14 e disputa psíquica (exemplos do CPsiH)', () => {
  assert.equal(attackModifier('Mind Thrust', 'Mind Blank'), 5)
  assert.equal(attackModifier('Id Insinuation', 'Mental Barrier'), 4)
  assert.equal(attackModifier('Psionic Blast', 'Tower of Iron Will'), -2)
  assert.equal(attackModifier('Ego Whip', null), 0)
  const a = (roll: number) => ({ roll, score: 15 })
  const d = (roll: number) => ({ roll, score: 12 })
  assert.equal(psychicContest(a(11), d(6)), 'attacker')
  assert.equal(psychicContest(a(3), d(9)), 'defender')
  assert.equal(psychicContest(a(4), d(18)), 'attacker')
  assert.equal(psychicContest(a(16), d(10)), 'defender')
  assert.equal(psychicContest(a(19), d(15)), 'defender')
  assert.equal(psychicContest(a(8), d(8)), 'defender')
  assert.equal(psychicContest(a(15), null), 'attacker')
})

test('todos os custos iniciais da base são lidos', () => {
  const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
  const raw = JSON.parse(readFileSync(join(source, 'psionic_powers.json'), 'utf8'))
  const list = Array.isArray(raw) ? raw : raw.powers
  const free = new Set<string>()
  for (const p of list) {
    const c = initialCostOf(p, 'original')
    if (c.kind === 'free') free.add(c.text.toLowerCase())
  }
  // Só sobram os que o livro deixa em aberto.
  assert.deepEqual([...free].sort(), ['variable', 'varies'])
})
