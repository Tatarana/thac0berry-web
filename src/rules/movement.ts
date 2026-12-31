// O movimento normal do personagem com os itens mágicos em uso (pedido do
// usuário, 2026-12-31: as Boots of Striding and Springing dão base 12 e a ficha
// não contava). O efeito de cada item do livro vem do thac0berry-data
// (`movement` nos magic_*.json); o dos itens criados, de `baseMovement` e
// `movementBonus`. Nada é gravado na ficha: tirar o item devolve o movimento de
// antes. Só funções puras; a carga fica em encumbrance.ts.

import type { CustomMagicItemData, PlayerCharacter, QuantifiedItem } from '../types/library.ts'
import { normalize } from '../lib/search.ts'
import { isConcealed } from './armorClass.ts'
import { parseWeight } from './market.ts'
import { matchRace, raceMovement } from './raceKit.ts'

/** Schema MovementEffect do thac0berry-data. */
export interface MovementEffect {
  /** Base que o item dá: vale o maior entre ela e a do personagem. */
  base?: number | null
  bonus?: number | null
  multiplier?: number | null
  multiplierForTwo?: number | null
  /** Perde 1 a cada 10 lb acima disto (corpo + equipamento): substitui a carga. */
  slowedOverPounds?: number | null
  /** Só vale até esta carga. */
  maxLoad?: string | null
  /** Só vale nesta situação: explicado, não aplicado. */
  when?: string | null
  note?: string | null
}
export interface MovementItem extends MovementEffect {
  id: string
  name: string
}

let byID = new Map<string, MovementItem>()
let byName = new Map<string, MovementItem>()
/** Entrega os itens do livro que mudam o movimento (magic-movement.json); chamar de novo troca tudo. */
export function setMovementItems(items: MovementItem[]) {
  byID = new Map(items.map((i) => [i.id, i]))
  byName = new Map(items.map((i) => [normalize(i.name), i]))
}

/** O efeito copiado para um item criado a partir de um do livro. */
export function customMovement(id: string): Pick<CustomMagicItemData, 'baseMovement' | 'movementBonus'> {
  const e = byID.get(id)
  return e && !e.when ? { baseMovement: e.base ?? null, movementBonus: e.bonus ?? null } : {}
}

type Line = Pick<QuantifiedItem, 'name' | 'matchedItemID' | 'customItem'>
/** O efeito da linha: o do item criado; senão o do livro, pelo id ou pelo nome exato. */
export function lineMovement(line: Line): MovementEffect | null {
  const custom = line.customItem?.data
  if (custom) {
    if (custom.baseMovement != null || custom.movementBonus != null) {
      const book = byID.get(custom.basedOn ?? '')
      // Mesmos números do livro: valem também as ressalvas dele.
      if (book && (book.base ?? null) === (custom.baseMovement ?? null) && (book.bonus ?? null) === (custom.movementBonus ?? null)) return book
      return { base: custom.baseMovement, bonus: custom.movementBonus }
    }
    // Copiado antes de existirem os campos (null = apagado pelo jogador).
    return custom.baseMovement === undefined && custom.movementBonus === undefined ? (byID.get(custom.basedOn ?? '') ?? null) : null
  }
  return byID.get(line.matchedItemID ?? '') ?? byName.get(normalize(line.name)) ?? null
}

/** Lugares que não pesam no personagem (os que o Forge grava para animais, arreios e transporte). */
export const isElsewhere = (location: string) => /^\s*(stable|on mount|not carried)\b/i.test(location)

/** Primeiro número do texto ("−2", '12"', "+1"); null se não há. */
export function numberIn(text: string | null | undefined): number | null {
  const m = /[+-]?\d+(\.\d+)?/.exec((text ?? '').replace(/,/g, '').replace(/[−–—]\s*(?=\d)/g, '-'))
  return m ? Number(m[0]) : null
}

type OwnInput = Pick<PlayerCharacter, 'race' | 'movement' | 'page2Movement'>
export type MovementInput = OwnInput & Partial<Pick<PlayerCharacter, 'page2MagicItems' | 'page2Equipment' | 'weight'>>

/**
 * Movimento próprio, sem itens nem carga: o campo Movement, se mudou do padrão
 * 12; senão o Base da página 2; senão o da raça (fichas antigas não têm o Base:
 * anão contava como 12).
 */
export function normalMovement(c: OwnInput): number {
  if (c.movement !== 12) return c.movement
  return numberIn(c.page2Movement?.base) ?? raceMovement(c.race) ?? c.movement
}

export interface MovementPart {
  id: string
  name: string
  /** "base 12", "+2", "×½". */
  effect: string
  /** Por que não entra na conta (null = entra). */
  ignored: string | null
  note: string | null
}

export interface ItemMovement {
  /** Sem itens. */
  own: number
  /** Com a base e os bônus dos itens, antes dos multiplicadores. */
  base: number
  multiplier: number
  /** O movimento normal, com os itens e sem a carga. */
  value: number
  /** O item que dá a base, se é melhor que a própria. */
  baseItem: string | null
  /** A base vem de um item com regra de peso própria: a carga não reduz de novo. */
  ownWeightRule: boolean
  parts: MovementPart[]
}

const loads = ['unencumbered', 'light', 'moderate', 'heavy', 'severe']
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)
export const timesText = (n: number) => (Math.abs(n - 0.5) < 0.01 ? '×½' : Math.abs(n - 2 / 3) < 0.01 ? '×⅔' : Math.abs(n - 1 / 3) < 0.01 ? '×⅓' : `×${Math.round(n * 100) / 100}`)
/** Multiplica com fração para baixo (0,6667 × 12 = 8), nunca menos de 1. */
export const timesMovement = (n: number, by: number) => (n <= 0 ? 0 : Math.max(1, Math.floor(n * by + 0.01)))

/** O movimento normal com os itens em uso. `category` e `carried` (lb) vêm da carga, quando ela conta. */
export function movementWithItems(c: MovementInput, category?: string | null, carried?: number | null): ItemMovement {
  const own = normalMovement(c)
  const lines = (c.page2MagicItems ?? []).filter((l) => l.worn !== false && l.quantity !== 0)
  const found = lines.flatMap((line) => {
    const e = lineMovement(line)
    if (!e) return []
    const times = line.quantity >= 2 && e.multiplierForTwo ? e.multiplierForTwo : (e.multiplier ?? 1)
    let base = e.base ?? null
    const notes = [e.note]
    if (base != null && e.slowedOverPounds) {
      const body = numberIn(c.weight)
      const gear = carried ?? (c.page2Equipment ?? []).filter((x) => !isElsewhere(x.location)).reduce((n, x) => n + parseWeight(x.weight), 0)
      const total = Math.round((body ?? 0) + gear)
      const slow = Math.max(0, Math.floor((total - e.slowedOverPounds) / 10))
      base = Math.max(1, base - slow)
      notes.unshift(
        `Loses 1 for every 10 lb over ${e.slowedOverPounds} lb of body and gear: ${total} lb, ${slow === 0 ? 'no loss' : signed(-slow)}.` +
          (body == null ? ' The body weight is missing (page 3), so only the gear is counted.' : ''),
      )
    }
    const effect = [e.base != null ? `base ${e.base}` : '', e.bonus ? signed(e.bonus) : '', times !== 1 ? timesText(times) : ''].filter(Boolean).join(', ')
    if (!effect) return []
    const tooHeavy = !!e.maxLoad && !!category && loads.indexOf(category) > loads.indexOf(e.maxLoad)
    const ignored = e.when ? `only ${e.when}` : tooHeavy ? `works only up to a ${e.maxLoad} load` : null
    const part: MovementPart = { id: line.id, name: isConcealed(line) ? 'Hidden item' : line.name, effect, ignored, note: notes.filter(Boolean).join(' ') || null }
    return [{ part, base, bonus: e.bonus ?? 0, times, ownWeight: !!e.slowedOverPounds }]
  })
  const active = found.filter((f) => !f.part.ignored)
  // Bases não somam: vale a maior, e a própria se nenhuma a passa.
  const best = active.filter((f) => f.base != null).reduce<(typeof active)[number] | null>((a, f) => (a && a.base! >= f.base! ? a : f), null)
  const wins = best && best.base! > own ? best : null
  for (const f of active) if (f.base != null && f !== wins && !f.bonus && f.times === 1) f.part.ignored = wins ? 'base rates don’t combine (the best counts)' : 'no better than your own movement'
  const base = Math.max(own > 0 ? 1 : 0, (wins?.base ?? own) + active.reduce((n, f) => n + f.bonus, 0))
  const multiplier = active.reduce((n, f) => n * f.times, 1)
  return {
    own,
    base,
    multiplier,
    value: multiplier === 1 ? base : timesMovement(base, multiplier),
    baseItem: wins?.part.name ?? null,
    ownWeightRule: !!wins?.ownWeight,
    parts: found.map((f) => f.part),
  }
}

/** De onde vem o movimento próprio, para a explicação ("Dwarf", "Movement field"). */
export function ownMovementSource(c: OwnInput): string {
  if (c.movement !== 12) return 'Movement written in the Armor box'
  const race = matchRace(c.race ?? '')
  const written = numberIn(c.page2Movement?.base)
  if (written != null && written !== raceMovement(c.race)) return 'Base written on the sheet'
  return race ?? c.race ?? 'Base'
}
