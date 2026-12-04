// A proficiência do compêndio por trás de uma linha da ficha, para abrir a
// descrição. Só funções puras.

import { normalize } from '../lib/search.ts'

/** O nome sem o sufixo entre parênteses ("Etiquette (noble)" → "etiquette"). */
const baseName = (name: string) => normalize(name.replace(/\s*\([^)]*\)\s*$/, ''))

/**
 * Pelo `matchedProficiencyID`; na falta dele (ficha antiga, bônus ou nome
 * digitado), pelo nome: primeiro o nome inteiro, depois sem o sufixo entre
 * parênteses. null = digitada à mão, sem correspondência na base.
 */
export function proficiencyInCompendium<P extends { id: string; name: string }>(
  entry: { name?: string | null; matchedProficiencyID?: string | null },
  compendium: P[],
): P | null {
  const byID = entry.matchedProficiencyID ? compendium.find((p) => p.id === entry.matchedProficiencyID) : undefined
  if (byID) return byID
  const full = normalize(entry.name ?? '')
  if (full === '') return null
  const base = baseName(entry.name ?? '')
  return compendium.find((p) => normalize(p.name) === full) ?? compendium.find((p) => base !== '' && baseName(p.name) === base) ?? null
}
