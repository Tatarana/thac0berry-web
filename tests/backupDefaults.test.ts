// Backup antigo do iPad: campos ausentes ganham o padrão (src/rules/backupDefaults.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withBackupDefaults } from '../src/rules/backupDefaults.ts'

test('backup sem wizardSpellbook e orderKey ganha o padrão', () => {
  const old = { name: 'A', spellSheets: [{ slotBoard: { slots: [{ id: 'a' }, { id: 'b', orderKey: 3 }] } }] }
  assert.deepEqual(withBackupDefaults(old), {
    name: 'A',
    wizardSpellbook: [],
    spellSheets: [{ slotBoard: { slots: [{ id: 'a', orderKey: 0 }, { id: 'b', orderKey: 3 }] } }],
  })
})

test('o que já existe fica como veio; valor estranho passa adiante para o schema recusar', () => {
  const book = [{ id: 'x', name: 'Zap' }]
  assert.deepEqual(withBackupDefaults({ wizardSpellbook: book }), { wizardSpellbook: book })
  assert.equal(withBackupDefaults('x'), 'x')
})
