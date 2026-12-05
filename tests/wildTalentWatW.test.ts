// Tabelas revisadas de wild talent (src/rules/wildTalentWatW.ts), The Will and the
// Way apêndice C, conferidas com o compêndio real.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import * as W from '../src/rules/wildTalent.ts'
import * as T from '../src/rules/wildTalentWatW.ts'

const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
const powers = JSON.parse(readFileSync(join(source, 'psionic_powers.json'), 'utf8')) as W.WildPower[]

const run = (rolls: (number | string)[]) =>
  W.wildProgress(
    { edition: 'original', tables: 'watw', surgeon: false, attempt: null, events: rolls.map((r) => (typeof r === 'number' ? { roll: r } : { pick: r })) },
    { chance: 1, automatic: true, all: powers },
  )

const tables = (p: W.WildProgress) => p.tasks.map((t) => (t.kind === 'roll' ? t.table : 'choose'))

test('todo poder das tabelas existe no compêndio, e as devoções são devoções', () => {
  const names = [...Object.values(T.watwDevotions).flat(), ...T.watwSciences.flatMap((g) => g.rows)].map(([, name]) => name)
  assert.deepEqual(names.filter((name) => !W.findWildPower(name, powers)), [])
})

test('cada tabela cobre 1–100 sem buraco nem sobreposição', () => {
  const rising = (rows: [number, string][], from: number, to: number) => {
    let last = from - 1
    for (const [upTo] of rows) {
      assert.ok(upTo > last, `faixa fora de ordem: ${upTo}`)
      last = upTo
    }
    assert.equal(last, to)
  }
  rising(T.watwDisciplines, 1, 100)
  for (const rows of Object.values(T.watwDevotions)) rising(rows, 1, 87)
  let next = 1
  for (const g of T.watwSciences) {
    assert.equal(g.range[0], next)
    rising(g.rows, g.range[0], g.range[1] - 1)
    next = g.range[1] + 1
  }
  assert.equal(next, 98)
  for (const table of ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const) for (let n = 1; n <= 100; n++) T.watwRoll({ kind: 'roll', table }, n)
})

test('começa na Tabela I; a disciplina leva à tabela dela e um poder encerra', () => {
  assert.deepEqual(tables(run([])), ['I'])
  assert.deepEqual(tables(run([10])), ['II'])
  const done = run([10, 20])
  assert.deepEqual(done.powers, ['Danger Sense'])
  assert.ok(W.wildFinished(done) && done.psp > 0)
})

test('rolar duas vezes na tabela: um novo 88 ou mais não conta', () => {
  const two = run([10, 92])
  assert.deepEqual(tables(two), ['II', 'II'])
  const ignored = run([10, 92, 95])
  assert.deepEqual(tables(ignored), ['II', 'II'])
  assert.match(ignored.log.at(-1)!.text, /roll again/)
  assert.deepEqual(run([10, 92, 95, 20, 30]).powers, ['Danger Sense', 'Feel Moisture'])
})

test('99–00: um poder da tabela e uma ciência da mesma disciplina', () => {
  const p = run([10, 99, 20])
  assert.deepEqual(tables(p), ['VII'])
  assert.deepEqual(tables(run([10, 99, 20, 50])), ['VII'])
  const done = run([10, 99, 20, 50, 2])
  assert.ok(done.powers.includes('Aura Sight') && W.wildFinished(done))
})

test('95–98: um poder da tabela e outro talento desde a Tabela I, sem 88 ou mais', () => {
  const p = run([10, 96, 20])
  assert.deepEqual(tables(p), ['I'])
  const second = run([10, 96, 20, 20])
  assert.deepEqual(tables(second), ['III'])
  assert.deepEqual(tables(run([10, 96, 20, 20, 90])), ['III'])
})

test('Tabela VII: escolha por grupo, e no máximo três talentos', () => {
  const p = run([97, 20])
  assert.deepEqual(tables(p), ['choose'])
  assert.deepEqual(W.wildChoices(p.tasks[0], powers, []).map((x) => x.title).includes('Aura Sight'), true)
  assert.equal(W.wildChoiceText(p.tasks[0] as T.WatwTask), 'Choose any clairsentience science')
  // VII 98: um poder desta tabela e um talento novo; na II, "duas vezes" daria o terceiro.
  const three = run([97, 98, 2, 10, 92, 20, 30])
  assert.equal(three.log.filter((l) => /^(Aura Sight|Danger Sense|Feel Moisture)/.test(l.text)).length, 3)
  assert.ok(W.wildFinished(three))
  assert.deepEqual(tables(run([97, 100, 2, 99])), ['VII'])
})

test('sem o campo das tabelas, vale o CPsiH (rascunhos antigos)', () => {
  const p = W.wildProgress({ edition: 'original', surgeon: false, attempt: null, events: [] }, { chance: 1, automatic: true, all: powers })
  assert.deepEqual(p.tasks, [{ kind: 'roll', table: 12 }])
  assert.equal(W.wildTableName('II'), 'Table II: Clairsentience')
})
