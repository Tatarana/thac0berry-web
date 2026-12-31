// Movimento de combate do Player's Option: Combat & Tactics, cap. 1 (regra
// opcional da campanha; pedido do usuário, 2026-12-31). Um ponto de movimento =
// um quadrado de 5 pés por rodada. Base da raça + ajuste de acerto da Força +
// ajuste de reação da Destreza, depois a carga, pela tabela do próprio livro
// (diferente da do PHB, que continua valendo para viagem). Só funções puras.

import type { PlayerCharacter } from '../types/library.ts'
import type { LoadCategory } from './encumbrance.ts'
import { type MovementInput, movementWithItems, timesMovement, timesText } from './movement.ts'
import { strengthRow, dexterityReaction } from './rules.ts'

export const FEET_PER_SQUARE = 5

/** Tabela do livro, movimento 1 a 18: [Light, Moderate, Heavy]; sem carga = o próprio, Severe = 1. */
const byLoad: [number, number, number][] = [
  [1, 1, 1], [2, 1, 1], [2, 2, 1], [3, 2, 1], [4, 3, 1], [4, 3, 2], [5, 4, 2], [6, 4, 2], [7, 5, 2],
  [7, 5, 3], [8, 6, 3], [9, 6, 3], [10, 7, 3], [11, 7, 4], [12, 8, 4], [12, 8, 4], [13, 9, 4], [14, 9, 5],
]

/** Movimento com a carga; acima de 18 a tabela não vai, e segue a mesma proporção (3/4, 1/2 e 1/4). */
export function combatMovementUnder(base: number, category: LoadCategory): number {
  if (category === 'unencumbered') return base
  if (category === 'severe') return 1
  const column = { light: 0, moderate: 1, heavy: 2 }[category]
  return byLoad[base - 1]?.[column] ?? Math.round(base * [0.75, 0.5, 0.25][column])
}

export type MoveKind = 'half' | 'full' | 'charge' | 'run' | 'sprint'

export interface CombatMove {
  kind: MoveKind
  label: string
  squares: number
  feet: number
  /** O que se pode fazer com esse movimento, ou o que ele custa. */
  note: string
}

export interface CombatMovement {
  /** Base da raça (ou do item mágico) com os bônus dos itens. */
  normal: number
  /** O item mágico que dá a base. */
  baseItem: string | null
  /** Itens que multiplicam o movimento (1 = nenhum). */
  multiplier: number
  strength: number
  dexterity: number
  /** Movimento de combate sem carga. */
  base: number
  category: LoadCategory
  /** Movimento de combate com a carga. */
  move: number
  moves: CombatMove[]
}

const kinds: [MoveKind, string, number, string][] = [
  ['half', 'Half move', 0.5, 'attack, guard, withdraw, or missiles at half rate'],
  ['full', 'Move', 1, 'nothing else this round'],
  ['charge', 'Charge', 1.5, 'attack at +2; no DEX bonus to AC, and AC 1 worse'],
  ['run', 'Run', 2, 'nothing else; no DEX bonus to AC, and AC 1 worse'],
  ['sprint', 'Sprint', 3, 'nothing else; no DEX bonus to AC, and AC 1 worse'],
]

/** "+2", "−1", "Normal", "None" → número. */
const adjustment = (text: string | null | undefined) => Number(/^[+-]?\d+/.exec((text ?? '').trim().replace(/[−–]/g, '-'))?.[0] ?? 0)

/** O movimento de combate do personagem. Frações para baixo (o livro não diz), nunca menos de 1 quadrado. */
export function combatMovement(c: MovementInput & Pick<PlayerCharacter, 'abilities'>, category: LoadCategory = 'unencumbered', carried?: number | null): CombatMovement {
  const items = movementWithItems(c, category, carried)
  const { base: normal, multiplier, baseItem } = items
  const strength = adjustment(strengthRow(c.abilities.strength, c.abilities.exceptionalStrength)?.hit)
  const dexterity = adjustment(dexterityReaction(c.abilities.dexterity))
  const sum = Math.max(1, Math.floor(normal) + strength + dexterity)
  const base = multiplier === 1 ? sum : timesMovement(sum, multiplier)
  const move = items.ownWeightRule ? base : combatMovementUnder(base, category)
  const moves = kinds.map(([kind, label, times, note]) => {
    const squares = Math.max(1, Math.floor(move * times))
    return { kind, label, squares, feet: squares * FEET_PER_SQUARE, note }
  })
  return { normal, baseItem, multiplier, strength, dexterity, base, category, move, moves }
}

/** "12 +1 STR +1 DEX = 14; moderate load: 7". */
export function combatMovementText(m: CombatMovement): string {
  const part = (n: number, name: string) => (n === 0 ? '' : ` ${n > 0 ? '+' : '−'}${Math.abs(n)} ${name}`)
  const parts = part(m.strength, 'STR') + part(m.dexterity, 'DEX')
  const times = m.multiplier === 1 ? '' : ` ${timesText(m.multiplier)}`
  const base = parts + times === '' ? `${m.base}` : `${m.normal}${parts}${times} = ${m.base}`
  return m.category === 'unencumbered' || m.move === m.base ? base : `${base}; ${m.category} load: ${m.move}`
}
