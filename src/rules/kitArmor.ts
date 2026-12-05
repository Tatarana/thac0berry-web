// Armaduras do kit (thac0berry-data, kit.mechanics.armor.picks). Como o resto da Forja, nada
// bloqueia o jogador: o armeiro marca e avisa. Só funções puras.

import type { KitArmorPicks } from '../data/kits.ts'

export interface ArmorWare {
  name: string
  kind: string
}

const allowedList = (picks: KitArmorPicks, kind: string): string[] | null | undefined =>
  kind === 'armor' ? picks.body : kind === 'shield' ? picks.shields : kind === 'helmet' ? picks.helms : null

/** O kit deixa começar com a peça? Sem lista do kit para o tipo, vale a regra da classe. */
export function kitArmorAllows(picks: KitArmorPicks | null | undefined, ware: ArmorWare): boolean {
  const list = picks ? allowedList(picks, ware.kind) : null
  return !list || list.includes(ware.name)
}

/** O kit manda comprar, recomenda ou já começa com a peça. */
export function kitArmorBadge(picks: KitArmorPicks | null | undefined, ware: ArmorWare): 'requires' | 'suggests' | 'against' | null {
  if (!picks) return null
  if (picks.required.includes(ware.name)) return 'requires'
  if (picks.recommended.includes(ware.name)) return 'suggests'
  return picks.discouraged.includes(ware.name) ? 'against' : null
}

/** Entra no filtro "From your kit": o que o kit exige ou recomenda, ou o que está na lista de permitidas dele. */
export function kitArmorPick(picks: KitArmorPicks | null | undefined, ware: ArmorWare): boolean {
  if (!picks || !kitArmorAllows(picks, ware)) return false
  const badge = kitArmorBadge(picks, ware)
  if (badge === 'requires' || badge === 'suggests') return true
  return !!allowedList(picks, ware.kind)
}
