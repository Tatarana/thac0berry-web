// Fighting Styles e Style Specialization (2026-12-10, pedido do usuário):
// Complete Fighter's Handbook, cap. 4 (rules.json: cfh_ch04_fighting_styles e
// as quatro seções de estilo). Cada classe conhece alguns estilos de graça;
// especializar custa um slot de proficiência em arma (Single-Weapon e Weapon
// and Shield aceitam um segundo). Guerreiro de classe única especializa em
// todos; os outros, em um só — a ficha avisa, nunca bloqueia. Só funções puras.

import type { PlayerCharacter, StyleSpecialization, WeaponEntry } from '../types/library.ts'
import { allClasses, isDualClass, isMultiClass } from './multiclass.ts'
import { classGroup, type ClassGroup } from './rules.ts'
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
    effect: ['Speed Factor −3 when wielding a weapon two-handed'],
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

/** A arma se usa com as duas mãos: grande (L), "two-handed" no nome ou bordão; só corpo a corpo. */
export function isTwoHanded(w: Pick<WeaponEntry, 'name' | 'range' | 'size'>): boolean {
  const use = weaponUse(w)
  if (use !== 'melee' && use !== 'hurlable') return false
  return /^\s*L\b/i.test(w.size ?? '') || /two-handed|quarterstaff/i.test(w.name)
}

/** Two-Hander especializado: o Speed Factor da arma de duas mãos, −3; null quando não se aplica. */
export function twoHanderSpeed(c: Pick<PlayerCharacter, 'styleSpecializations'>, w: Pick<WeaponEntry, 'name' | 'range' | 'size' | 'speed'>): number | null {
  if (styleSlots(c, 'two-hander') === 0 || !isTwoHanded(w)) return null
  const m = /\d+/.exec(w.speed ?? '')
  return m ? Math.max(0, Number(m[0]) - 3) : null
}

/** Single-Weapon especializado: o bônus de AC (1 ou 2); 0 sem especialização. */
export const singleWeaponAC = (c: Pick<PlayerCharacter, 'styleSpecializations'>) => Math.min(2, styleSlots(c, 'single-weapon'))

/** "Two-Hander ★ — Speed Factor −3…", uma por estilo especializado (ficha compartilhada, celular). */
export function styleLines(c: Pick<PlayerCharacter, 'styleSpecializations'>): string[] {
  return fightingStyles.filter((s) => styleSlots(c, s.style) > 0).map((s) => `${s.name} Style ${'★'.repeat(styleSlots(c, s.style))} — ${s.effect[styleSlots(c, s.style) - 1]}`)
}
