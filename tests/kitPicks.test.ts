// Filtro "From your kit" do Forge (src/rules/kitRequirements.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kitProficiencyPicks, kitWeaponPicks } from '../src/rules/kitRequirements.ts'

test('proficiências do kit: exigidas, "uma de" e recomendadas, sem as proibidas', () => {
  const picks = kitProficiencyPicks({ required: ['Endurance'], requiredChoices: [['Hunting', 'Fishing']], recommended: ['Swimming', 'Jousting'], forbidden: ['Jousting'] })
  assert.deepEqual([...picks.all], ['endurance', 'hunting', 'fishing', 'swimming'])
  assert.deepEqual([...picks.required], ['endurance', 'hunting', 'fishing'])
  assert.equal(kitProficiencyPicks(null).all.size, 0)
})

test('armas do kit: junta exigidas, "uma de", recomendadas e especialização', () => {
  const hints = { required: new Set(['club']), recommended: new Set(['sling', 'lance']), choices: [new Set(['dagger'])], forbidden: new Set(['lance']) }
  assert.deepEqual([...kitWeaponPicks(hints, ['spear', 'club'])], ['club', 'sling', 'dagger', 'spear'])
})
