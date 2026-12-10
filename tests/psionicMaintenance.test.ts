import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { activate, dropPower, maintenanceOf, payMaintenance, refundMaintenance, upkeepOf } from '../src/rules/psionicMaintenance.ts'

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

test('modo de defesa: paga o custo inicial a cada rodada; Mind Blank é grátis', () => {
  assert.deepEqual(upkeepOf(cost('4', 'na'), 'original', true), { psp: 4, suggested: 4, period: 'round', text: '4 each round it stays up' })
  assert.equal(upkeepOf(cost('0', '0'), 'original', true), null)
  assert.equal(upkeepOf(cost('2', 'na'), 'original', false), null)
})

test('registrar uso: desconta, registra e liga a manutenção com o id do uso; manutenção soma na linha', async () => {
  const { recordUse, chargeUse } = await import('../src/rules/psionicMaintenance.ts')
  const block: { pspCurrent?: number | null; uses?: { id: string; date: string; psp: number; power: string }[]; active?: { id: string; power: string; maintenance: number; ticks: number }[] } = {}
  recordUse(block, 10, 5, { id: 'U', date: 'd', power: 'Prolong', psp: 5 }, { power: 'Prolong', maintenance: 2, period: 'round' }, 'X')
  assert.equal(block.pspCurrent, 5)
  assert.equal(block.active?.[0].id, 'U')
  assert.equal(chargeUse(block.uses, 'U', 2)?.[0].psp, 7)
  const wild: typeof block = {}
  recordUse(wild, 4, 3, null, null, 'X')
  assert.deepEqual(wild, { pspCurrent: 1 })
})
