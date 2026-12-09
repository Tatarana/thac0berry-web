import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { activate, dropPower, maintenanceOf, payMaintenance, refundMaintenance } from '../src/rules/psionicMaintenance.ts'

const cost = (initial: string, maintenance: string | null, summary = '') => ({ powerScore: { raw: '' }, pspCost: { initial, maintenance, summary } })

test('manutenção fixa: número e período', () => {
  assert.deepEqual(maintenanceOf(cost('7', '4/round'), 'original'), { psp: 4, suggested: 4, period: 'round', text: '4/round' })
  assert.equal(maintenanceOf(cost('4', '3/turn'), 'original')?.period, 'turn')
  assert.equal(maintenanceOf(cost('9', '2/hour'), 'original')?.psp, 2)
})

test('sem manutenção: na, vazio, grátis', () => {
  assert.equal(maintenanceOf(cost('15', 'na'), 'original'), null)
  assert.equal(maintenanceOf(cost('15', null), 'original'), null)
  assert.equal(maintenanceOf(cost('0', '0 (free)'), 'original'), null)
})

test('manutenção variável: o jogador informa, com sugestão', () => {
  const up = maintenanceOf(cost('contact', 'up to 20/round'), 'original')
  assert.equal(up?.psp, null)
  assert.equal(up?.suggested, 20)
  assert.equal(maintenanceOf(cost('10', '2/rnd/creature'), 'original')?.psp, null)
  assert.equal(maintenanceOf(cost('10', 'special'), 'original')?.psp, null)
})

test('versão revisada: a manutenção sai do resumo', () => {
  assert.deepEqual(maintenanceOf(cost('', null, '4/turn/2'), 'revised')?.period, 'turn')
  assert.equal(maintenanceOf(cost('', null, '4/turn/2'), 'revised')?.psp, 2)
  assert.equal(maintenanceOf(cost('', null, '15'), 'revised'), null)
})

test('pauzinho paga, apagar devolve, sem PSP o poder cai', () => {
  let pool = activate({ current: 10, active: [] }, { id: 'a', power: 'Danger Sense', maintenance: 4, period: 'round' })
  const paid = payMaintenance(pool, 'a')
  assert.equal(paid.current, 6)
  assert.equal(paid.active[0].ticks, 1)
  const back = refundMaintenance(paid, 'a', 10)
  assert.equal(back.current, 10)
  assert.equal(back.active[0].ticks, 0)
  pool = { current: 3, active: paid.active }
  const fallen = payMaintenance(pool, 'a')
  assert.equal(fallen.dropped, true)
  assert.equal(fallen.active.length, 0)
  assert.equal(fallen.current, 3)
})

test('soltar: cobra o que durou além dos pauzinhos, até o que houver', () => {
  const pool = { current: 20, active: [{ id: 'a', power: 'X', maintenance: 3, ticks: 2 }] }
  assert.deepEqual(dropPower(pool, 'a'), { current: 20, active: [], charged: 0 })
  assert.equal(dropPower(pool, 'a', 5).charged, 9)
  assert.equal(dropPower(pool, 'a', 20).current, 0)
})

test('todos os poderes da base têm manutenção lida sem erro', () => {
  const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
  const powers = JSON.parse(readFileSync(join(source, 'psionic_powers.json'), 'utf8'))
  const list = Array.isArray(powers) ? powers : powers.powers
  let fixed = 0
  for (const p of list) for (const edition of ['original', 'revised'] as const) {
    const m = maintenanceOf(p, edition)
    if (m?.psp != null) { fixed++; assert.ok(m.psp > 0, `${p.title}: ${m.text}`) }
  }
  assert.ok(fixed > 100, `fixos: ${fixed}`)
})
