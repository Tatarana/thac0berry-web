import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rhythm, shortLevelChanges } from '../src/rules/levelChanges.ts'

const ab = { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 } as never

test('Level Changes curto: ritmo por grupo (PHB)', () => {
  const f = shortLevelChanges(['Fighter'], ab)
  assert.equal(f.thac0.by, '−1')
  assert.equal(f.thac0.atLevels, 'every level (2–20)')
  assert.equal(f.savingThrows.atLevels, 'every 2 (3–17)')
  assert.equal(f.weaponProficiencies.atLevels, 'every 3 (3–18)')
  const c = shortLevelChanges(['Cleric'], ab)
  assert.equal(c.thac0.by, '−2')
  assert.equal(c.thac0.atLevels, 'every 3 (4–19)')
  assert.equal(shortLevelChanges(['Mage'], ab).savingThrows.atLevels, 'every 5 (6–16)')
})

test('Level Changes curto: multiclasse, kit e níveis irregulares', () => {
  const m = shortLevelChanges(['Fighter', 'Mage'], ab)
  assert.equal(m.thac0.atLevels, 'every level / every 3')
  assert.equal(m.nonWeaponProficiencies.atLevels, 'every 3 (3–18)')
  assert.equal(shortLevelChanges(['Fighter'], ab, { nonweapon: { perLevels: 4 } }).nonWeaponProficiencies.atLevels, 'every 4 (4–20)')
  assert.equal(rhythm([3, 4, 9]), '3, 4, 9')
})
