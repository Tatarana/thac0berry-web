// As duas versões dos poderes (src/rules/psionicEditions.ts), conferidas com os dados reais.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import * as E from '../src/rules/psionicEditions.ts'

const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
const powers = JSON.parse(readFileSync(join(source, 'psionic_powers.json'), 'utf8')) as (E.EditionSource & {
  title: string
  parameters: { range: string; areaOfEffect: string; prerequisites: string[] }
  description: { sections: { effect: string } }
})[]
const power = (title: string) => powers.find((p) => p.title === title)!

test('versão ausente = original', () => {
  assert.equal(E.editionOf(null), 'original')
  assert.equal(E.editionOf({}), 'original')
  assert.equal(E.editionOf({ edition: 'revised' }), 'revised')
})

test('custos: os do Deck (original) e os revisados', () => {
  assert.equal(E.pspCostText(power('Clairvoyance'), 'original'), '7 · 4/round')
  assert.equal(E.pspCostText(power('Clairvoyance'), 'revised'), '5/2')
  assert.equal(E.initialPSP(power('Clairvoyance'), 'original'), 7)
  assert.equal(E.initialPSP(power('Clairvoyance'), 'revised'), 5)
  assert.equal(E.pspCostText(power('Detonate'), 'original'), '18')
  assert.equal(E.pspCostText(power('Acceptance'), 'revised'), '4/2/turn')
})

test('anotações de versão no alcance e nos pré-requisitos', () => {
  const danger = power('Danger Sense')
  assert.equal(E.editionText(danger.parameters.range, 'original'), 'special')
  assert.equal(E.editionText(danger.parameters.range, 'revised'), '50 yards')
  assert.equal(E.editionText('Individual (Original) 50 yards(Revised)', 'revised'), '50 yards')
  assert.equal(E.editionText('60 yards', 'revised'), '60 yards')
  assert.deepEqual(E.editionPrerequisites(['Contact\n(None - Revised)'], 'original'), ['Contact'])
  assert.deepEqual(E.editionPrerequisites(['Contact\n(None - Revised)'], 'revised'), ['None'])
  assert.deepEqual(E.editionPrerequisites(power('Psychic Surgery').parameters.prerequisites, 'original'), ['Mindlink, Contact'])
  assert.deepEqual(E.editionPrerequisites(power('Psychic Surgery').parameters.prerequisites, 'revised'), ['Mindlink, 7th level'])
  // Nenhuma anotação sobra depois de escolher a versão.
  for (const p of powers)
    for (const edition of ['original', 'revised'] as const) {
      const text = [E.editionText(p.parameters.range, edition), E.editionText(p.parameters.areaOfEffect, edition), ...E.editionPrerequisites(p.parameters.prerequisites, edition)].join(' | ')
      assert.doesNotMatch(text, /revised/i, `${p.title}: ${text}`)
    }
})

test('efeito: só a parte da versão quando há as duas', () => {
  const effect = power('Clairvoyance').description.sections.effect
  const original = E.editionEffect(effect, 'original')
  const revised = E.editionEffect(effect, 'revised')
  assert.match(original, /Complete Psionics Handbook/)
  assert.doesNotMatch(original, /MTHAC0/)
  assert.match(revised, /MTHAC0/)
  assert.doesNotMatch(revised, /## The Complete Psionics Handbook/)
  const only = power('Mind Thrust').description.sections.effect
  assert.equal(E.editionEffect(only, 'revised'), only)
})

test('etiqueta curta do mapa: inicial|manutenção', () => {
  const tag = (initial: string, maintenance: string | null, summary = '') => ({ powerScore: { raw: '' }, pspCost: { initial, maintenance, summary } })
  const original = (i: string, m: string | null) => E.pspCostTag(tag(i, m), 'original')
  assert.equal(original('7', '4/round'), '7|4')
  assert.equal(original('40', 'na'), '40')
  assert.equal(original('contact', '8/round'), 'C|8')
  assert.equal(original('contact +8', 'None'), 'C+8')
  assert.equal(original('varies', '1/round'), 'var|1')
  assert.equal(original('3+', '1+/round'), '3+|1+')
  assert.equal(original('10 +', '2/hour'), '10+|2/h')
  assert.equal(original('9', '10 per hour'), '9|10/h')
  assert.equal(original('25 x magnification', 'magnification/round'), '25*|*')
  assert.equal(original('5', '5/round/creature'), '5|5*')
  assert.equal(original('0', 'up to 20/round'), '0|≤20')
  const revised = (summary: string) => E.pspCostTag(tag('', null, summary), 'revised')
  assert.equal(revised('5/2'), '5|2')
  assert.equal(revised('4/turn/2'), '4|2/t')
  assert.equal(revised('5+ per turn/3+'), '5+|3+/t')
  assert.equal(revised('3/HD/3'), '3*|3')
  assert.equal(revised('40/20 or 80/40'), '40*|20*')
  assert.equal(revised('6/rd/target'), '6*')
  assert.equal(revised('Contact'), 'C')
})

test('etiqueta curta: todos os poderes cabem no mapa', () => {
  for (const p of powers)
    for (const edition of ['original', 'revised'] as const) {
      const t = E.pspCostTag(p, edition)
      assert.ok(t.length <= 11, `${p.title} (${edition}): "${t}"`)
    }
})
