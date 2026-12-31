// Ataques por rodada de cada arma da ficha (2026-12-10, pedido do usuário).
// PHB Tabela 15 (guerreiros, só corpo a corpo) e Tabela 35 (especialista, por
// tipo de arma), conferidas com rules.json (phb_ch03_warrior_tables e
// phb_ch05_weapon_specialization). Arma de distância sem especialização usa a
// cadência do livro (#AT da Tabela 44); o especialista em arco não ganha
// ataque. A especialização vale pela marca na arma, com qualquer classe:
// multiclasse e kits que abrem exceção também contam (pedido do usuário).
// O que o jogador escrever na célula prevalece. Só funções puras.

import type { PlayerCharacter, WeaponEntry } from '../types/library.ts'
import { allClasses } from './multiclass.ts'
import { canonicalClass } from './rules.ts'
import { weaponProficiencyKey } from './rules.ts'
import { weaponUse } from './weaponAdjust.ts'

/** Guerreiros da Tabela 15 (o Gladiator de Dark Sun é guerreiro). */
const warriors = new Set(['Fighter', 'Paladin', 'Ranger', 'Gladiator', 'Psi Warrior'])

/** Faixa de nível das duas tabelas: 1-6, 7-12, 13+. */
const band = (level: number) => (level >= 13 ? 2 : level >= 7 ? 1 : 0)

/** Tabela 15: ataques por rodada do guerreiro no corpo a corpo. */
export const warriorMelee = [1, 3 / 2, 2]

/** Tabela 35: ataques por rodada do especialista, por coluna. */
export const specialistTable = {
  melee: [3 / 2, 2, 5 / 2],
  lightCrossbow: [1, 3 / 2, 2],
  heavyCrossbow: [1 / 2, 1, 3 / 2],
  thrownDagger: [3, 4, 5],
  thrownDart: [4, 5, 6],
  otherMissiles: [3 / 2, 2, 5 / 2],
} as const
export type SpecialistColumn = keyof typeof specialistTable

/** "2/1" → 2, "3/2" → 1.5, "1" → 1; texto sem número → null. */
export function parseRate(text: string | null | undefined): number | null {
  const m = /^\s*(\d+)\s*(?:\/\s*(\d+))?/.exec(text ?? '')
  if (!m) return null
  const value = Number(m[1]) / Number(m[2] ?? 1)
  return value > 0 ? value : null
}

/** 1.5 → "3/2", 2 → "2", 0.5 → "1/2". */
export function formatRate(rate: number): string {
  if (Number.isInteger(rate)) return String(rate)
  return `${Math.round(rate * 2)}/2`
}

/** O maior nível de guerreiro (classe atual, multiclasse ou a anterior da classe dupla). */
function warriorLevel(c: Pick<PlayerCharacter, 'characterClass' | 'level' | 'multiClasses' | 'formerClasses'>): number | null {
  const levels = allClasses(c).filter((k) => warriors.has(canonicalClass(k.characterClass))).map((k) => k.level)
  return levels.length ? Math.max(...levels) : null
}

/**
 * Nível que entra na Tabela 35: o de Fighter (a tabela fala em "Fighter
 * Level"); sem Fighter, o de guerreiro; sem guerreiro (a Gypsy da faca, um kit
 * de exceção), o maior nível do personagem.
 */
function specialistLevel(c: Pick<PlayerCharacter, 'characterClass' | 'level' | 'multiClasses' | 'formerClasses'>): { level: number; label: string } {
  const all = allClasses(c)
  const fighter = all.find((k) => canonicalClass(k.characterClass) === 'Fighter')
  if (fighter) return { level: fighter.level, label: `Fighter ${fighter.level}` }
  const warrior = all.filter((k) => warriors.has(canonicalClass(k.characterClass))).sort((a, b) => b.level - a.level)[0]
  const best = warrior ?? [...all].sort((a, b) => b.level - a.level)[0]
  return { level: best.level, label: `${canonicalClass(best.characterClass)} ${best.level}` }
}

/** A coluna da Tabela 35 para o arremesso/disparo desta arma; null = arco (sem ataque extra). */
function missileColumn(w: Pick<WeaponEntry, 'name' | 'range'>): SpecialistColumn | null {
  const use = weaponUse(w)
  const key = weaponProficiencyKey(w.name)
  if (use === 'bow') return null
  if (use === 'crossbow') return /heavy/.test(key) ? 'heavyCrossbow' : 'lightCrossbow'
  if (/\bdagger\b/.test(key)) return 'thrownDagger'
  if (/\bdart\b/.test(key)) return 'thrownDart'
  return 'otherMissiles'
}

export interface AttacksPerRound {
  /** O que a célula mostra sem nada escrito (no corpo a corpo, quando a arma serve aos dois): "3/2". */
  auto: string
  /** Arma de corpo a corpo que se arremessa, com cadência diferente: "thrown 2" (segunda linha). */
  thrown: string | null
  /** Numa linha só, para listas: "1 · thrown 2". */
  text: string
  /** O que o jogador escreveu, quando difere da cadência do livro; "" = vale o automático. */
  typed: string
  /** De onde veio o número (dica ao passar o mouse). */
  why: string
}

/**
 * Ataques por rodada de uma arma. `bookRate`: o #AT da arma na Tabela 44
 * (a base de armas); sem ele, vale o que a linha da ficha tem.
 */
export function attacksPerRound(
  c: Pick<PlayerCharacter, 'characterClass' | 'level' | 'multiClasses' | 'formerClasses'>,
  w: Pick<WeaponEntry, 'name' | 'range' | 'attacks' | 'isSpecialized'>,
  bookRate?: string | null,
): AttacksPerRound {
  const use = weaponUse(w)
  const book = parseRate(bookRate ?? w.attacks) ?? 1
  const specialized = w.isSpecialized === true
  const spec = specialized ? specialistLevel(c) : null
  const warrior = warriorLevel(c)

  // Corpo a corpo: Tabela 35 (especialista) ou 15 (guerreiro); os outros, 1.
  const melee = (): [number, string] => {
    if (spec) return [specialistTable.melee[band(spec.level)], `${spec.label}, specialized: PHB Table 35`]
    if (warrior !== null) return [warriorMelee[band(warrior)], `Warrior level ${warrior}: PHB Table 15`]
    return [1, 'One attack per round (not a warrior)']
  }
  // Distância: a cadência do livro; o especialista usa a coluna dele na Tabela 35.
  const missile = (): [number, string] => {
    const column = missileColumn(w)
    if (spec && column) return [specialistTable[column][band(spec.level)], `${spec.label}, specialized: PHB Table 35`]
    if (spec && !column) return [book, 'Rate of fire (bow specialists gain no extra attacks)']
    return [book, 'Rate of fire (PHB Table 44)']
  }

  let auto: string
  let why: string
  let thrown: string | null = null
  if (use === 'melee') [auto, why] = ((r) => [formatRate(r[0]), r[1]])(melee())
  else if (use === 'hurlable') {
    const [m, mWhy] = melee()
    const [t, tWhy] = missile()
    auto = formatRate(m)
    thrown = t === m ? null : `thrown ${formatRate(t)}`
    why = `Melee: ${mWhy}. Thrown: ${tWhy}.`
  } else [auto, why] = ((r) => [formatRate(r[0]), r[1]])(missile())

  // Escrito à mão: só quando difere do #AT do livro (o que a linha recebeu ao entrar na ficha).
  const text = (w.attacks ?? '').trim()
  const stored = parseRate(text)
  const fromBook = text === '' || text === '—' || (stored !== null && stored === (parseRate(bookRate) ?? (use === 'melee' ? 1 : stored)))
  const typed = fromBook || text === auto ? '' : text
  return { auto, thrown, text: typed || (thrown ? `${auto} · ${thrown}` : auto), typed, why }
}
