// A proficiência do compêndio por trás de uma linha da ficha (src/rules/proficiencyLookup.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { proficiencyInCompendium } from '../src/rules/proficiencyLookup.ts'

const compendium = [
  { id: 'etiquette', name: 'Etiquette' },
  { id: 'chemistry', name: 'Chemistry (Proficiency)' },
  { id: 'dowsing', name: 'Dowsing' },
  { id: 'dowsing_dragon', name: 'Dowsing' },
]
const find = (name: string, matchedProficiencyID?: string | null) => proficiencyInCompendium({ name, matchedProficiencyID }, compendium)?.id ?? null

test('o matchedProficiencyID manda, mesmo com nomes repetidos', () => {
  assert.equal(find('Dowsing', 'dowsing_dragon'), 'dowsing_dragon')
  assert.equal(find('Anything', 'etiquette'), 'etiquette')
})

test('sem id (ou id desconhecido): pelo nome, sem caixa nem sufixo entre parênteses', () => {
  assert.equal(find('ETIQUETTE'), 'etiquette')
  assert.equal(find('Etiquette (noble)'), 'etiquette')
  assert.equal(find('chemistry'), 'chemistry')
  assert.equal(find('Etiquette', 'gone'), 'etiquette')
})

test('digitada à mão, sem correspondência: sem link', () => {
  assert.equal(find('Basket Juggling'), null)
  assert.equal(find(''), null)
  assert.equal(find('(noble)'), null)
})
