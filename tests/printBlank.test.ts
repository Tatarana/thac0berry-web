import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blankSheetPlay } from '../src/rules/printBlank.ts'
import type { SpellSheet } from '../src/types/library.ts'

test('a folha impressa em branco mantém o memorizado e limpa o que foi gasto', () => {
  const sheet = {
    slotBoard: { slots: [{ id: 'a', level: 1, caster: 'arcane', preparedSpellName: 'Sleep', isSpent: true, orderKey: 0 }] },
    magicItems: [{ id: 'i', name: 'Wand', itemDescription: '', spells: [{ id: 'u', spellName: 'Light', damageNote: '', maxUses: 10, usedCount: 4 }] }],
    turnUndeadUsed: 2,
    entries: [{ id: 'e' }],
  } as unknown as SpellSheet
  const blank = blankSheetPlay(sheet)
  assert.equal(blank.slotBoard.slots[0].preparedSpellName, 'Sleep')
  assert.equal(blank.slotBoard.slots[0].isSpent, false)
  assert.equal(blank.magicItems[0].spells[0].usedCount, 0)
  assert.equal(blank.magicItems[0].spells[0].maxUses, 10)
  assert.equal(blank.turnUndeadUsed, 0)
  assert.deepEqual(blank.entries, [])
  // A folha original não muda.
  assert.equal(sheet.slotBoard.slots[0].isSpent, true)
  assert.equal(sheet.magicItems[0].spells[0].usedCount, 4)
})
