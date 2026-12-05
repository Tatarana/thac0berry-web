// Backups antigos do iPad: campos que entraram depois com valor padrão e podem
// faltar no arquivo (iPad v1.103; `default` no library.schema.json).

type Loose = Record<string, unknown>

const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v)

function sheetWithDefaults(sheet: unknown): unknown {
  if (!isObject(sheet) || !isObject(sheet.slotBoard) || !Array.isArray(sheet.slotBoard.slots)) return sheet
  const slots = sheet.slotBoard.slots.map((slot: unknown) => (isObject(slot) && slot.orderKey === undefined ? { ...slot, orderKey: 0 } : slot))
  return { ...sheet, slotBoard: { ...sheet.slotBoard, slots } }
}

/** Preenche num personagem lido de um backup o que a web espera sempre presente; o resto fica como veio. */
export function withBackupDefaults(character: unknown): unknown {
  if (!isObject(character)) return character
  return {
    ...character,
    wizardSpellbook: character.wizardSpellbook ?? [],
    ...(Array.isArray(character.spellSheets) ? { spellSheets: character.spellSheets.map(sheetWithDefaults) } : {}),
  }
}
