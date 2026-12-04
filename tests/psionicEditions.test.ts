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
  assert.equal(E.editionOf({ edition: 'revised' } as E.PsionicsWithEdition), 'revised')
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
