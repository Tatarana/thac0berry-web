// A ficha compartilhada por link (2026-12-04). O servidor devolve só os campos
// permitidos (thac0berry-backend, shared_character); aqui eles voltam a ser um
// PlayerCharacter, completados com o vazio de um personagem novo, para as regras
// e telas que contam com as listas. Só funções puras.

import type { PlayerCharacter, SpellSheet } from '../types/library.ts'

export interface SharedPayload {
  character: Partial<PlayerCharacter>
  spellSheet: Partial<SpellSheet> | null
  /** Caminho assinado do retrato, relativo ao Storage; null = sem retrato. */
  portrait: string | null
  /** Com o equipamento oculto: só o que mexe na CA, sem o nome dos itens. */
  acItems?: PlayerCharacter['page2MagicItems']
  showEquipment: boolean
  showStory: boolean
  schemaVersion: number
  updatedAt: string
}

export const isShareToken = (token: string) => /^[0-9a-f]{32}$/.test(token)

/** O endereço que se manda: a raiz do site mais a rota "#/s/<código>". */
export const shareLink = (siteRoot: string, token: string) => `${siteRoot}#/s/${token}`

export function sharedCharacter(shared: SharedPayload, blank: Omit<PlayerCharacter, 'spellSheets'>): PlayerCharacter {
  const sheet = shared.spellSheet
  const data = shared.character
  return {
    ...blank,
    ...data,
    page2MagicItems: shared.showEquipment ? (data.page2MagicItems ?? blank.page2MagicItems) : shared.acItems?.map((line) => ({ ...line, concealed: true })),
    abilities: { ...blank.abilities, ...data.abilities },
    saves: { ...blank.saves, ...data.saves },
    treasure: { ...blank.treasure, ...data.treasure },
    details: { ...blank.details, ...data.details },
    spellSheets: sheet ? [{ ...sheet, entries: sheet.entries ?? [], magicItems: sheet.magicItems ?? [], slotBoard: { slots: sheet.slotBoard?.slots ?? [] } } as SpellSheet] : [],
  } as PlayerCharacter
}

export interface PreparedSpell {
  name: string
  id: string | null
  total: number
  spent: number
}

/**
 * As magias preparadas do dia, por círculo (divinas e arcanas à parte), repetidas contadas.
 * Magia do catálogo fica no slot só pelo id (o nome vem do índice, por `nameOf`); o nome
 * gravado no slot é o da magia escrita à mão.
 */
export function preparedSpells(sheet: SpellSheet | undefined, nameOf: (id: string) => string | undefined = () => undefined): { caster: string; level: number; spells: PreparedSpell[] }[] {
  const groups = new Map<string, { caster: string; level: number; spells: Map<string, PreparedSpell> }>()
  const slots = [...(sheet?.slotBoard.slots ?? [])].sort((a, b) => a.orderKey - b.orderKey)
  for (const slot of slots) {
    const id = slot.preparedSpellID || null
    const written = slot.preparedSpellName?.trim()
    if (!id && !written) continue
    const name = (id && nameOf(id)) || written || '…'
    const key = `${slot.caster}:${slot.level}`
    const group = groups.get(key) ?? { caster: String(slot.caster), level: slot.level, spells: new Map<string, PreparedSpell>() }
    groups.set(key, group)
    const spell = group.spells.get(id ?? name) ?? { name, id, total: 0, spent: 0 }
    spell.total++
    if (slot.isSpent) spell.spent++
    group.spells.set(id ?? name, spell)
  }
  return [...groups.values()].sort((a, b) => a.caster.localeCompare(b.caster) || a.level - b.level).map((g) => ({ ...g, spells: [...g.spells.values()] }))
}
