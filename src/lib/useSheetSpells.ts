import { useEffect, useState } from 'react'
import { findSpellEntry, loadSpell, type Spell, type SpellIndexEntry } from '../data/spells'

export interface ResolvedSpell {
  entry: SpellIndexEntry
  spell: Spell | undefined
}

/** Carrega (do compêndio) as magias que a folha cita pelo id. */
export function useSheetSpells(ids: string[]) {
  const [spells, setSpells] = useState<Map<string, ResolvedSpell>>(new Map())
  const key = ids.join('|')
  useEffect(() => {
    let cancelled = false
    void Promise.all(
      key
        .split('|')
        .filter(Boolean)
        .map(async (id) => {
          const entry = await findSpellEntry(id)
          return entry ? ([id, { entry, spell: await loadSpell(entry) }] as const) : null
        }),
    ).then((pairs) => {
      if (!cancelled) setSpells(new Map(pairs.filter((p): p is NonNullable<typeof p> => p !== null)))
    })
    return () => {
      cancelled = true
    }
  }, [key])
  return spells
}
