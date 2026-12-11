// Fighting Styles e Style Specialization (2026-12-10, pedido do usuário):
// Complete Fighter's Handbook, cap. 4 (rules.json: cfh_ch04_fighting_styles e
// as quatro seções de estilo). Cada classe conhece alguns estilos de graça;
// especializar custa um slot de proficiência em arma (Single-Weapon e Weapon
// and Shield aceitam um segundo). Guerreiro de classe única especializa em
// todos; os outros, em um só — a ficha avisa, nunca bloqueia. Só funções puras.

import type { PlayerCharacter, StyleSpecialization, WeaponEntry } from '../types/library.ts'
import { allClasses, isDualClass, isMultiClass } from './multiclass.ts'
import { classGroup, weaponProficiencyKey, type ClassGroup } from './rules.ts'
import { weaponUse } from './weaponAdjust.ts'

export type FightingStyle = StyleSpecialization['style']

export interface StyleInfo {
  style: FightingStyle
  name: string
  /** Seção do CFH no rules.json. */
  ruleId: string
  /** Quantos slots o estilo aceita. */
  maxSlots: number
  /** O efeito da especialização, por número de slots (índice 0 = 1 slot). */
  effect: string[]
}

export const fightingStyles: StyleInfo[] = [
  {
    style: 'single-weapon',
    name: 'Single-Weapon',
    ruleId: 'cfh_ch04_single_weapon_style',
    maxSlots: 2,
    effect: ['+1 AC with a one-handed weapon and nothing in the off hand', '+2 AC with a one-handed weapon and nothing in the off hand'],
  },
  {
    style: 'two-hander',
    name: 'Two-Hander',
    ruleId: 'cfh_ch04_two_hander_style',
    maxSlots: 1,
    effect: ['Speed Factor −3 when wielding a weapon two-handed; +1 damage when a one-handed weapon is used two-handed'],
  },
  {
    style: 'weapon-and-shield',
    name: 'Weapon and Shield',
    ruleId: 'cfh_ch04_weapon_and_shield_style',
    maxSlots: 2,
    effect: [
      'One extra attack per round, only Shield-Punch or Parry (−2 weapon / −4 shield)',
      'One extra attack per round, only Shield-Punch or Parry (0 weapon / −2 shield)',
    ],
  },
  {
    style: 'two-weapon',
    name: 'Two-Weapon',
    ruleId: 'cfh_ch04_two_weapon_style',
    maxSlots: 1,
    effect: ['Two weapons at 0 primary / −2 off hand, and both may be the same length'],
  },
]

export const styleInfo = (style: FightingStyle) => fightingStyles.find((s) => s.style === style)!

/**
 * Estilos que o grupo conhece de graça (CFH). O Psionicist não está no livro:
 * fica com os do sacerdote, porque pode usar escudo (decisão da ficha).
 */
const knownByGroup: Record<ClassGroup, FightingStyle[]> = {
  Warrior: ['single-weapon', 'two-hander', 'weapon-and-shield', 'two-weapon'],
  Priest: ['single-weapon', 'two-hander', 'weapon-and-shield'],
  Psionicist: ['single-weapon', 'two-hander', 'weapon-and-shield'],
  Rogue: ['single-weapon', 'two-hander', 'two-weapon'],
  Wizard: ['single-weapon', 'two-hander'],
}

type Hero = Pick<PlayerCharacter, 'characterClass' | 'level' | 'multiClasses' | 'formerClasses'>

/** Os estilos que o personagem conhece: a soma do que cada classe dele conhece. */
export function knownStyles(c: Hero): Set<FightingStyle> {
  return new Set(allClasses(c).flatMap((k) => knownByGroup[classGroup(k.characterClass)]))
}

/** Guerreiro de classe única: pode especializar em todos os estilos. */
export function specializesInAllStyles(c: Hero): boolean {
  return !isMultiClass(c) && !isDualClass(c) && classGroup(c.characterClass) === 'Warrior'
}

/** Slots que o estilo tem na ficha (0 = sem especialização). */
export function styleSlots(c: Pick<PlayerCharacter, 'styleSpecializations'>, style: FightingStyle): number {
  return c.styleSpecializations?.find((s) => s.style === style)?.slots ?? 0
}

/** Slots de proficiência em arma gastos nos estilos. */
export function styleSlotsSpent(c: Pick<PlayerCharacter, 'styleSpecializations'>): number {
  return (c.styleSpecializations ?? []).reduce((sum, s) => sum + Math.max(0, s.slots), 0)
}

/** Um clique no carimbo: 0 → 1 → (2, se o estilo aceita) → 0. */
export function cycleStyle(list: StyleSpecialization[] | null | undefined, style: FightingStyle): StyleSpecialization[] {
  const current = list?.find((s) => s.style === style)?.slots ?? 0
  const next = current >= styleInfo(style).maxSlots ? 0 : current + 1
  const rest = (list ?? []).filter((s) => s.style !== style)
  const order = fightingStyles.map((s) => s.style)
  return (next === 0 ? rest : [...rest, { style, slots: next }]).sort((a, b) => order.indexOf(a.style) - order.indexOf(b.style))
}

/** Avisos (nunca bloqueiam): estilo que a classe não conhece, mais de um estilo fora do guerreiro de classe única. */
export function styleWarnings(c: Hero & Pick<PlayerCharacter, 'styleSpecializations'>): string[] {
  const chosen = (c.styleSpecializations ?? []).filter((s) => s.slots > 0)
  const known = knownStyles(c)
  const lines = chosen.filter((s) => !known.has(s.style)).map((s) => `${styleInfo(s.style).name} Style is not one your class knows (CFH, Chapter 4).`)
  if (chosen.length > 1 && !specializesInAllStyles(c)) lines.push('Only single-class warriors can specialize in more than one style (CFH, Chapter 4).')
  return lines
}

/**
 * Armas de uma mão que também se usam com as duas (CFH, "One-Handed Weapons
 * Used Two-Handed"): com Two-Hander Style, ganham também +1 de dano.
 */
const oneHandedTwoHandable = new Set(['battle axe', 'club', "footman's flail", "footman's pick", "horseman's flail", "horseman's mace", "horseman's pick", 'morning star', 'long sword', 'warhammer'])

/** Como a arma vai às duas mãos: sempre (grande, "two-handed", bordão), à escolha (a lista do CFH) ou nunca. Só corpo a corpo. */
export function twoHandUse(w: Pick<WeaponEntry, 'name' | 'range' | 'size'>): 'always' | 'optional' | null {
  const use = weaponUse(w)
  if (use !== 'melee' && use !== 'hurlable') return null
  if (/^\s*L\b/i.test(w.size ?? '') || /two-handed|quarterstaff/i.test(w.name)) return 'always'
  return oneHandedTwoHandable.has(weaponProficiencyKey(w.name)) ? 'optional' : null
}

export const isTwoHanded = (w: Pick<WeaponEntry, 'name' | 'range' | 'size'>) => twoHandUse(w) === 'always'

export interface TwoHanderBonus {
  /** O Speed Factor com as duas mãos (−3); null sem número de base. */
  speed: number | null
  /** A arma é sempre de duas mãos (o valor da coluna muda); senão, é à escolha. */
  always: boolean
  /** +1 de dano na arma de uma mão usada com as duas. */
  damage: number
}

/**
 * Two-Hander Style especializado: o que muda nesta arma; null quando não se
 * aplica. `base`: o Speed Factor de partida (o do livro, ou o da linha).
 */
export function twoHanderBonus(c: Pick<PlayerCharacter, 'styleSpecializations'>, w: Pick<WeaponEntry, 'name' | 'range' | 'size' | 'speed'>, base?: number | null): TwoHanderBonus | null {
  const how = twoHandUse(w)
  if (styleSlots(c, 'two-hander') === 0 || !how) return null
  const m = /\d+/.exec(w.speed ?? '')
  const from = base ?? (m ? Number(m[0]) : null)
  return { speed: from === null ? null : Math.max(0, from - 3), always: how === 'always', damage: how === 'optional' ? 1 : 0 }
}

/** Compatível: só o Speed com as duas mãos. */
export const twoHanderSpeed = (c: Pick<PlayerCharacter, 'styleSpecializations'>, w: Pick<WeaponEntry, 'name' | 'range' | 'size' | 'speed'>) => twoHanderBonus(c, w)?.speed ?? null

/** Single-Weapon especializado: o bônus de AC (1 ou 2); 0 sem especialização. */
export const singleWeaponAC = (c: Pick<PlayerCharacter, 'styleSpecializations'>) => Math.min(2, styleSlots(c, 'single-weapon'))

/** "Two-Hander ★ — Speed Factor −3…", uma por estilo especializado (ficha compartilhada, celular). */
export function styleLines(c: Pick<PlayerCharacter, 'styleSpecializations'>): string[] {
  return fightingStyles.filter((s) => styleSlots(c, s.style) > 0).map((s) => `${s.name} Style ${'★'.repeat(styleSlots(c, s.style))} — ${s.effect[styleSlots(c, s.style) - 1]}`)
}
