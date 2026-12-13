// Kits de Psionicist que mexem no power score (2026-12-11): Dowser, Manipulator,
// Beastmaster, Crystallite, Empath, Psychic Surgeon, The Voice, Gatekeeper e
// Tekchakak. O que vale sempre entra no número; o que depende da situação
// (alvo animal, cristal na mão, alvo disposto) fica como nota. Só funções puras.

import type { PlayerCharacter } from '../types/library.ts'
import { hasClass, levelOf } from './multiclass.ts'
import { powerKey, powerScoreFor, type PowerScoreSource } from './psionics.ts'

type Kitted = Pick<PlayerCharacter, 'kit' | 'characterClass' | 'level' | 'multiClasses' | 'formerClasses'>

export interface PowerRef {
  name: string
  discipline?: string | null
  tier?: string | null
}

export interface KitScore {
  /** Soma ao power score (sempre vale). */
  delta: number
  /** O kit troca a base do score (ex.: Psychic Surgery a Wis −2). */
  base?: { ability: string; modifier: number }
  /** Situações que mudam o score ou o uso, para o jogador aplicar. */
  notes: string[]
}

const is = (p: PowerRef, ...names: string[]) => names.some((n) => powerKey(n) === powerKey(p.name))
const science = (p: PowerRef) => (p.tier ?? '').toLowerCase() === 'science'

/** O que o kit muda neste poder; null se nada (ou se não é Psionicist). */
export function kitPowerScore(c: Kitted, p: PowerRef): KitScore | null {
  if (!c.kit || !hasClass(c, 'Psionicist')) return null
  const level = levelOf(c, 'Psionicist') ?? c.level ?? 1
  const out: KitScore = { delta: 0, notes: [] }
  const d = p.discipline ?? ''
  switch (c.kit) {
    case 'Dowser':
      if (d === 'Psychometabolism' || d === 'Psychoportation') out.delta -= 1
      break
    case 'Manipulator':
      if (d === 'Telepathy' || d === 'Clairsentience') out.delta -= 1
      if (is(p, 'Molecular Manipulation', 'Soften')) out.delta += 2
      break
    case 'Beastmaster - Psionic':
      if (d === 'Telepathy') out.notes.push('Beastmaster: +1 against an animal, −1 against an intelligent subject.')
      break
    case 'Crystallite':
      out.notes.push(science(p) ? 'Crystallite: −4 without a crystal focus.' : 'Crystallite: −2 without a crystal focus.')
      out.notes.push('Crystallite: with the crystal, +1 on Wisdom power checks.')
      break
    case 'Empath':
      if (is(p, 'Identity Penetration')) out.base = { ability: 'Wisdom', modifier: 0 }
      if (is(p, 'Life Detection')) out.base = { ability: 'Intelligence', modifier: 0 }
      if (is(p, 'Conceal Thoughts')) out.base = { ability: 'Wisdom', modifier: -2 }
      if (is(p, 'Empathy')) {
        out.base = { ability: 'Wisdom', modifier: 2 }
        out.notes.push('Empath: senses emotions with no PSP cost; psionicists still need Contact.')
      }
      break
    case 'Psychic Surgeon':
      if (is(p, 'Psychic Surgery')) out.base = { ability: 'Wisdom', modifier: -2 }
      break
    case 'The Voice':
      if (is(p, 'Mindlink')) out.notes.push('The Voice: +5 with a willing target; maintained at half the PSP cost.')
      break
    case 'Gatekeeper':
      if (is(p, 'Aura Sight')) {
        out.delta += Math.floor((Math.max(1, level) - 1) / 3) + 1
        out.notes.push('Gatekeeper: reads three auras a round instead of two.')
      }
      break
    case 'Tekchakak':
      if (is(p, 'Contact')) out.notes.push('Tekchakak: uses the kit’s life-order penalties for Contact instead of the thri-kreen ones.')
      break
    default:
      return null
  }
  return out.delta === 0 && !out.base && out.notes.length === 0 ? null : out
}

const signed = (n: number) => (n === 0 ? '' : ` ${n > 0 ? '+' : '−'}${Math.abs(n)}`)

type Focused = Pick<PlayerCharacter, 'proficiencies' | 'psionics'>

/** Tem a proficiência Crystal Focus (The Will and the Way). */
export const hasCrystalFocus = (c: Pick<PlayerCharacter, 'proficiencies'>) =>
  !!c.proficiencies?.some((p) => p.matchedProficiencyID === 'crystal_focus' || powerKey(p.name ?? '') === powerKey('Crystal Focus'))

/** O foco está neste poder: +1 no power check. */
export const isCrystalFocus = (c: Focused, name: string) =>
  hasCrystalFocus(c) && !!c.psionics?.crystalFocus && powerKey(c.psionics.crystalFocus) === powerKey(name)

/**
 * O power score com o kit: o do livro (ou a base do kit) mais o ajuste fixo.
 * `label` explica a conta; `notes` são as situações; `kit` diz se o número mudou pelo kit.
 * O Crystal Focus soma +1 no poder marcado.
 */
export function characterPowerScore(
  c: Kitted & Focused & Pick<PlayerCharacter, 'abilities'>,
  power: { title: string; discipline?: string | null; powerTier?: string | null; powerScore: PowerScoreSource },
): { value: number; label: string; notes: string[]; kit: boolean } | null {
  const abilities = c.abilities as unknown as Record<string, number>
  const k = kitPowerScore(c, { name: power.title, discipline: power.discipline, tier: power.powerTier })
  const source = k?.base ? { raw: `${k.base.ability.slice(0, 3)}${signed(k.base.modifier)}`, baseAbility: k.base.ability, modifier: k.base.modifier } : power.powerScore
  const book = powerScoreFor(source, abilities)
  if (!book) return null
  const focus = isCrystalFocus(c, power.title) ? 1 : 0
  const focusLabel = focus ? ' +1 (Crystal Focus)' : ''
  if (!k) return { value: book.value + focus, label: `${book.label}${focusLabel}`, notes: [], kit: false }
  const label = `${book.label}${signed(k.delta)}${k.base || k.delta ? ` (${c.kit})` : ''}${focusLabel}`
  return { value: book.value + k.delta + focus, label, notes: k.notes, kit: !!k.base || k.delta !== 0 }
}
