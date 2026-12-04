// Companheiros animais (2026-12-04): druida, ranger ou quem tiver um. Os números
// vêm copiados do compêndio de monstros e ficam na ficha, para ajustar cada
// animal. No AD&D 2e não são habilidade de classe: vêm de Animal Friendship,
// Find Companion ou dos seguidores do ranger. Só funções puras.

import type { Monster, MonsterVariant } from '../data/monsters.ts'
import type { Companion, PlayerCharacter } from '../types/library.ts'
import { classLevels, hasClass } from './multiclass.ts'
import { canonicalClass } from './rules.ts'

export type CompanionOrigin = NonNullable<Companion['origin']>

export const originLabels: Record<CompanionOrigin, string> = {
  friendship: 'Animal Friendship',
  find: 'Find Companion',
  follower: 'Ranger follower',
  other: 'Other',
}

type Who = Pick<PlayerCharacter, 'characterClass' | 'level' | 'multiClasses' | 'formerClasses' | 'kitSpellcasting' | 'companions'>

/** Druida e ranger têm sempre o espaço do companheiro; as outras classes, quando têm um. */
export const expectsCompanion = (c: Who) => hasClass(c, 'Druid') || hasClass(c, 'Ranger')
/** Druida e ranger com companheiro: ele tem parte própria (aba, link e PDF); nas outras classes vai na página 2. */
export const separateCompanions = (c: Who) => expectsCompanion(c) && (c.companions ?? []).length > 0
export const showsCompanions = (c: Who) => expectsCompanion(c) || (c.companions ?? []).length > 0

export const defaultOrigin = (c: Who): CompanionOrigin => (hasClass(c, 'Druid') ? 'friendship' : hasClass(c, 'Ranger') ? 'follower' : hasClass(c, 'Cleric') ? 'friendship' : 'other')

/**
 * Animal Friendship: até 2 dados de vida de animais por nível, no total. O nível é o
 * maior entre as classes sacerdotais e o ranger; sem nenhuma, o da principal.
 */
export function friendshipLimit(c: Who): number {
  const priestly = classLevels(c).filter((k) => ['Druid', 'Cleric', 'Ranger', 'Anchorite'].includes(canonicalClass(k.characterClass) ?? ''))
  return 2 * (priestly.length ? Math.max(...priestly.map((k) => k.level)) : c.level)
}

export const friendshipUsed = (c: Who) => (c.companions ?? []).filter((x) => x.origin === 'friendship').reduce((sum, x) => sum + (x.hitDiceValue ?? 0), 0)

type Random = () => number
const roll = (count: number, sides: number, random: Random) => Array.from({ length: count }, () => 1 + Math.floor(random() * sides)).reduce((a, b) => a + b, 0)

/**
 * PV a partir dos dados de vida como o livro escreve: "4+4", "3", "1-1", "1/2",
 * "1-4 hp". Dado de vida de monstro é d8; menos de 1 DV, d4. Nunca menos de 1.
 */
export function rollHitPoints(hitDice: string | null | undefined, random: Random = Math.random): number {
  const text = (hitDice ?? '').trim()
  const points = /^(\d+)(?:\s*-\s*(\d+))?\s*(?:hp|hit points?)/i.exec(text)
  if (points) {
    const low = Number(points[1])
    const high = Number(points[2] ?? points[1])
    return Math.max(1, low + Math.floor(random() * (Math.max(low, high) - low + 1)))
  }
  if (/^(\d+\s*\/\s*\d+|[¼½¾])/.test(text)) return roll(1, 4, random)
  const dice = /^(\d+)(?:\s*([+-])\s*(\d+))?/.exec(text)
  if (!dice) return 1
  const count = Math.min(60, Number(dice[1]))
  const extra = Number(dice[3] ?? 0)
  // "4-6" é uma faixa de dados (vale o menor); "1-1" e "2-1" são dados menos pontos.
  const modifier = dice[2] === '+' ? extra : dice[2] === '-' && extra <= count && extra <= 2 ? -extra : 0
  return Math.max(1, roll(count, 8, random) + modifier)
}

/** Os dados de vida que contam no limite: o número do livro; fração = 0,5. */
export function hitDiceValue(hitDice: string | null | undefined): number | null {
  const text = (hitDice ?? '').trim()
  if (/^(1\s*\/\s*\d+|[¼½¾])/.test(text)) return 0.5
  const found = /^(\d+)/.exec(text)
  return found ? Number(found[1]) : null
}

/** "3 por ponto de INT" aplicado ao que o livro diz ("Semi- (2-4)" → "6–12"); null sem número. */
export function tricksAllowed(intelligence: string | null | undefined): string | null {
  const found = /(\d+)(?:\s*-\s*(\d+))?/.exec(intelligence ?? '')
  if (!found) return null
  const low = Number(found[1]) * 3
  const high = Number(found[2] ?? found[1]) * 3
  return high > low ? `${low}–${high}` : `${low}`
}

const clean = (v: string | null | undefined) => {
  const text = v?.replace(/\s*\n\s*/g, ' / ').trim()
  return text && !/^nil$/i.test(text) ? text : null
}

/** Um companheiro com o nome da espécie e nada mais (escrito à mão). */
export const blankCompanion = (id: string, species: string, origin: CompanionOrigin): Companion => ({
  id,
  name: '',
  species,
  origin,
  hitPointsMax: 1,
  hitPointsCurrent: 1,
})

const number = (text: string | undefined) => (text === undefined ? null : Number(text))

/** Os números do compêndio copiados para a ficha, com os PV rolados. */
export function companionFromMonster(id: string, monster: Monster, variant: MonsterVariant | undefined, origin: CompanionOrigin, random: Random = Math.random): Companion {
  const combat = variant?.combat ?? {}
  const several = monster.variants.length > 1
  const hitDice = clean(combat.hitDice?.text)
  const hp = rollHitPoints(hitDice, random)
  return {
    ...blankCompanion(id, several && variant?.name ? `${monster.name} — ${variant.name}` : monster.name, origin),
    monsterID: monster.id,
    variant: several ? (variant?.name ?? null) : null,
    hitPointsMax: hp,
    hitPointsCurrent: hp,
    // "5/6" (leão: frente e flancos/traseira): entra a de frente; o jogador pode mudar.
    armorClass: combat.armorClass?.value ?? number(/^(-?\d+)\s*\//.exec(combat.armorClass?.text ?? '')?.[1]),
    hitDice,
    hitDiceValue: hitDiceValue(hitDice),
    thac0: combat.thac0?.value ?? null,
    movement: clean(combat.movement),
    attacks: clean(combat.attacks),
    damage: clean(combat.damage),
    specialAttacks: clean(combat.specialAttacks),
    specialDefenses: clean(combat.specialDefenses),
    size: clean(combat.size),
    intelligence: clean(variant?.ecology.intelligence),
  }
}
