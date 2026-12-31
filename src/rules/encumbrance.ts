// Carga (PHB cap. 6, "Basic Encumbrance", regra opcional; pedido do usuário,
// 2026-12-30). Soma o equipamento da página 2 + 5 lb de roupa (e as moedas, se a
// campanha quiser), acha a categoria pela Força (Tabela 47) e dela saem o
// movimento e as penalidades. Ligada pela campanha (`campaign.encumbrance`, 2026-12-31;
// antes era por ficha, `usesEncumbrance`): quem chama só calcula com ela ligada.
// Nada aqui é gravado na ficha, e o que o jogador escreveu à mão prevalece.
// Só funções puras.

import type { AbilityScores, EncumbranceTable, PlayerCharacter } from '../types/library.ts'
import { acItemKind, isConcealed, lineACBonus, parsedRating } from './armorClass.ts'
import { combatMovementUnder } from './combatMovement.ts'
import { parseWeight } from './market.ts'
import { isElsewhere, type ItemMovement, movementWithItems, type MovementInput, normalMovement, numberIn } from './movement.ts'
import { defaultEncumbranceTable, strengthRow } from './rules.ts'

export { normalMovement }

export type LoadCategory = 'unencumbered' | 'light' | 'moderate' | 'heavy' | 'severe'
export type LoadRow = Exclude<LoadCategory, 'unencumbered'>
export const loadRows: LoadRow[] = ['light', 'moderate', 'heavy', 'severe']
export const loadLabel: Record<LoadCategory, string> = { unencumbered: 'Unencumbered', light: 'Light', moderate: 'Moderate', heavy: 'Heavy', severe: 'Severe' }

/** Peso da roupa do corpo, somado uma vez (PHB cap. 6). */
export const CLOTHING_LB = 5
/** Moedas por libra. */
export const COINS_PER_LB = 50

/** Tabela 47 até Força 17: o maior peso de Unencumbered, Light, Moderate, Heavy e Severe (= máximo). */
const table47: [maxStrength: number, limits: number[]][] = [
  [2, [1, 2, 3, 4, 6]],
  [3, [5, 6, 7, 9, 10]],
  [5, [10, 13, 16, 19, 25]],
  [7, [20, 29, 38, 46, 55]],
  [9, [35, 50, 65, 80, 90]],
  [11, [40, 58, 76, 96, 110]],
  [13, [45, 69, 93, 117, 140]],
  [15, [55, 85, 115, 145, 170]],
  [16, [70, 100, 130, 160, 195]],
  [17, [85, 121, 157, 193, 220]],
]

/**
 * Os cinco limites da Força. De 18 em diante a Tabela 47 é sempre o "Weight
 * Allowance" da Tabela 1 mais 39, 78, 117 e 145; acima de 18/00 o livro não dá
 * a linha, e a mesma conta continua (`beyondTable`).
 */
export function loadLimits(a: Pick<AbilityScores, 'strength' | 'exceptionalStrength'>): { limits: number[]; beyondTable: boolean } {
  const row = table47.find(([max]) => a.strength <= max)
  if (row) return { limits: row[1], beyondTable: false }
  const allowance = parseWeight(strengthRow(a.strength, a.exceptionalStrength)?.weight)
  return { limits: [0, 39, 78, 117, 145].map((n) => allowance + n), beyondTable: a.strength > 18 }
}

/** Movimento na categoria: 2/3, 1/2 e 1/3 do normal (frações para baixo, nunca menos de 1) e 1 em Severe. */
export function loadMovement(base: number, category: LoadCategory): number {
  if (category === 'unencumbered' || base <= 0) return base
  const now = { light: Math.floor((base * 2) / 3), moderate: Math.floor(base / 2), heavy: Math.floor(base / 3), severe: 1 }[category]
  return Math.max(1, now)
}

/** O limite de cima de "71-100", "100" ou "up to 100 lb". */
function upperIn(text: string): number | null {
  const all = text.replace(/,/g, '').match(/\d+(\.\d+)?/g)
  return all ? Number(all[all.length - 1]) : null
}

/** O nome sem "+1", "×20" e parênteses, em palavras ("Sword, long +1" = "long sword"). */
const words = (name: string) =>
  name
    .toLowerCase()
    .replace(/\([^)]*\)|[+\-−]\s?\d+|[×x]\s?\d+/g, ' ')
    .split(/[^a-z]+/)
    .filter(Boolean)
const sameThing = (a: string[], b: string[]) => a.length > 0 && b.length > 0 && (a.every((w) => b.includes(w)) || b.every((w) => a.includes(w)))

/** Armadura (não escudo, elmo nem mochila de couro): as palavras de armadura do nome. */
const isArmor = (name: string) =>
  (acItemKind(name) === 'armor' || /^\s*padded\b/i.test(name)) && !/\b(backpack|bag|boots?|gloves?|belt|pouch|case|sack|scabbard|sheath|book|barding|jacket|cap|hat|straps?|cords?)\b/i.test(name)
const hasPlus = (name: string) => /\+\s?\d/.test(name)
/** "Armas" do corpo não pesam. */
const isBodyWeapon = (name: string) => /\b(unarmed|punch\w*|wrestl\w*|martial arts?|fists?|kicks?|claws?|bites?)\b/i.test(name)

export interface Load {
  /** Peso total em libras (o digitado em Total Weight, se houver) e as partes da soma. */
  total: number
  gear: number
  coins: number
  typedTotal: boolean
  /** O que a soma dá, mesmo com o total digitado. */
  sum: number
  /** Peso de armadura mágica: conta para o máximo, não para os efeitos. */
  magicArmor: number
  category: LoadCategory
  max: number
  overMax: boolean
  /** Faixas e movimento calculados, para as casas vazias da tabela. */
  computed: Record<LoadRow, { weightCarried: string; moveRate: string }>
  /** Movimento normal, já com os itens mágicos. */
  baseMove: number
  items: ItemMovement
  /** O maior peso sem efeito nenhum. */
  freeUpTo: number
  move: number
  attackPenalty: number
  acPenalty: number
  /** Armas, armadura e escudo da ficha sem peso na lista de equipamento. */
  missing: string[]
  beyondTable: boolean
}

type LoadInput = Pick<
  PlayerCharacter,
  | 'race' | 'abilities' | 'movement' | 'treasure' | 'weapons' | 'armorRating' | 'shieldRating' | 'combat' | 'page2Equipment' | 'page2MagicItems'
  | 'weight' | 'page2Movement' | 'page2TotalWeight' | 'page2EquipmentEncumbrance' | 'page2MovementRate' | 'page2EncumbranceTable'
>

const round = (n: number) => Math.round(n * 10) / 10

/**
 * As casas da tabela Movement (PHB cap. 14, "Jogging and Running"): Jog dobra o
 * movimento, Run o multiplica por 3, 4 e 5. `move` é o movimento de agora, já com
 * a carga (sem ela, o normal); o Base não muda com a carga. Day fica à mão.
 */
export function movementPaces(c: MovementInput, load: Pick<Load, 'move' | 'items'> | null, playersOption = false) {
  const items = load?.items ?? movementWithItems(c, null, null, playersOption)
  const move = load?.move ?? items.value
  // Com item ou atributo mudando o movimento, o Base é calculado; o escrito na ficha fica guardado (`own`).
  const changed = items.value !== items.own
  const base = changed ? `${items.value}"` : (c.page2Movement?.base ?? '').trim() || `${items.own}"`
  const times = (n: number) => String(Math.floor(move * n))
  return { items, changed, move, sameAsBase: numberIn(base) === move, computed: { base, jog: times(2), runX3: times(3), runX4: times(4), runX5: times(5), day: '' } }
}

/** A carga do personagem e seus efeitos. Com `playersOption`, a base soma os atributos e a tabela é a do Combat & Tactics. */
export function characterLoad(c: LoadInput, coinsHaveWeight: boolean, playersOption = false): Load {
  // Peso.
  const rows = (c.page2Equipment ?? []).filter((e) => e.item.trim() !== '')
  const carried = rows.filter((e) => !isElsewhere(e.location))
  const wornMagic = (c.page2MagicItems ?? []).filter((i) => i.worn !== false && !isConcealed(i))
  const magicArmors = wornMagic.filter((i) => isArmor(i.name) && (lineACBonus(i) ?? 0) > 0).map((i) => words(i.name))
  const isMagicArmor = (name: string) => isArmor(name) && (hasPlus(name) || magicArmors.some((m) => sameThing(m, words(name))))
  const gear = carried.reduce((n, e) => n + parseWeight(e.weight), 0)
  const magicArmor = carried.reduce((n, e) => n + (isMagicArmor(e.item) ? parseWeight(e.weight) : 0), 0)
  const t = c.treasure
  const coins = coinsHaveWeight ? (t.platinum + t.gold + t.electrum + t.silver + t.copper) / COINS_PER_LB : 0
  const sum = round(gear + coins + CLOTHING_LB)
  const typed = numberIn(c.page2TotalWeight)
  const total = typed ?? sum

  // Categoria: os limites do livro, trocados pelos que o jogador escreveu na tabela.
  const { limits, beyondTable } = loadLimits(c.abilities)
  const table: EncumbranceTable = c.page2EncumbranceTable ?? defaultEncumbranceTable()
  const upper = (row: LoadRow, i: number) => upperIn(table[row].weightCarried) ?? limits[i + 1]
  const effective = Math.max(0, total - magicArmor)
  const max = upper('severe', 3)
  const written = (c.page2EquipmentEncumbrance ?? '').trim().toLowerCase()
  const chosen: LoadCategory | undefined = /^(un|none|no\b)/.test(written) ? 'unencumbered' : loadRows.find((r) => written.startsWith(r.slice(0, 4)))
  const byWeight: LoadCategory = effective <= limits[0] ? 'unencumbered' : (loadRows.find((r, i) => effective <= upper(r, i)) ?? 'severe')
  const category = chosen ?? byWeight

  // Efeitos: a linha da tabela, com o que falta calculado.
  const items = movementWithItems(c, category, total, playersOption)
  const baseMove = items.value
  // Boots of Speed: o peso já entrou na base delas, a carga não reduz de novo.
  const under = (r: LoadRow) => (items.ownWeightRule ? baseMove : (playersOption ? combatMovementUnder : loadMovement)(baseMove, r))
  const computed = Object.fromEntries(
    loadRows.map((r, i) => {
      const low = Math.floor(limits[i]) + 1
      return [r, { weightCarried: low >= limits[i + 1] ? `${limits[i + 1]}` : `${low}-${limits[i + 1]}`, moveRate: String(under(r)) }]
    }),
  ) as Load['computed']
  const line = category === 'unencumbered' ? null : table[category]
  const tableMove = category === 'unencumbered' ? baseMove : items.ownWeightRule ? baseMove : (numberIn(line?.moveRate) ?? under(category))

  // O que a ficha usa e a lista não pesa: avisa, sem adivinhar.
  const weighed = rows.filter((e) => parseWeight(e.weight) > 0)
  const weapons = [...new Set((c.weapons ?? []).map((w) => w.name.trim()))].filter((n) => n && !isBodyWeapon(n) && !weighed.some((e) => sameThing(words(n), words(e.item))))
  const wearsArmor = (parsedRating(c.armorRating) ?? 10) < 10 || magicArmors.length > 0
  const wearsShield = (parsedRating(c.shieldRating) ?? 0) < 0 || wornMagic.some((i) => acItemKind(i.name) === 'shield')
  const missing = [
    ...weapons,
    ...(wearsArmor && !weighed.some((e) => isArmor(e.item)) ? ['armor'] : []),
    ...(wearsShield && !weighed.some((e) => /\b(shield|buckler)\b/i.test(e.item)) ? ['shield'] : []),
  ]

  return {
    total,
    gear: round(gear),
    coins: round(coins),
    typedTotal: typed !== null,
    sum,
    magicArmor: round(magicArmor),
    category,
    max,
    overMax: total > max,
    computed,
    baseMove,
    items,
    freeUpTo: limits[0],
    move: numberIn(c.page2MovementRate) ?? tableMove,
    attackPenalty: numberIn(line?.attackPenalty) ?? 0,
    acPenalty: numberIn(line?.acPenalty) ?? 0,
    missing,
    beyondTable,
  }
}

/** Linhas automáticas para "To Hit Modifiers" e "AC Modifiers" (vazias sem penalidade). */
export function loadModifiers(load: Load | null): { toHit: { label: string; value: string }[]; ac: { label: string; value: string }[] } {
  const text = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)
  const line = (n: number) => (load && n !== 0 ? [{ label: `${loadLabel[load.category]} load`, value: text(n) }] : [])
  return { toHit: line(load?.attackPenalty ?? 0), ac: line(load?.acPenalty ?? 0) }
}
