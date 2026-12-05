// Ao abrir uma ficha, os poderes psiônicos aprendidos acompanham a disciplina e
// o tipo da base (src/rules/psionics.ts, syncPowerEntries). Não grava sozinho:
// a correção vai junto no próximo salvamento.

import { loadData } from '../data/load'
import { syncPowerEntries } from '../rules/psionics'
import type { PlayerCharacter } from '../types/library'

type BasePower = { id: string; discipline: string; powerTier: string }

export async function currentPsionics<T extends Pick<PlayerCharacter, 'psionics'>>(character: T): Promise<T> {
  const psi = character.psionics
  if (!psi?.powers?.some((k) => k.powerID)) return character
  try {
    const next = syncPowerEntries(psi, await loadData<BasePower[]>('psionic-powers.json'))
    return next === psi ? character : { ...character, psionics: next }
  } catch {
    // Sem a base, a ficha abre como está gravada.
    return character
  }
}
