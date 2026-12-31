// Psi Warrior: classe HomeBrew da mesa (docs/psi-warrior.md), guerreiro com um
// número limitado de poderes psiônicos. Tudo o que não está aqui é do Fighter.
// Feita primeiro na web (o iPad lê valor desconhecido como Fighter). Só funções puras.

import type { CharacterClass, PlayerCharacter } from '../types/library.ts'
import { matchRace, raceFamily } from './raceKit.ts'
import { canonicalClass, type CanonicalClass } from './rules.ts'

/** Classes HomeBrew que o jogador pode escolher (sempre à vista, com o selo). */
export const homeBrewClasses: CanonicalClass[] = ['Psi Warrior']
export const HOMEBREW = 'HomeBrew'

/** Regra do compêndio com a classe inteira. */
export const psiWarriorRuleID = 'hb_ch01_psi_warrior'

export const isPsiWarriorClass = (cls: CharacterClass | string) => canonicalClass(cls) === 'Psi Warrior'

/** Atributos mínimos da classe. */
const minimums = { strength: 13, intelligence: 12, wisdom: 15, constitution: 11 } as const
const abilityName = { strength: 'Strength', intelligence: 'Intelligence', wisdom: 'Wisdom', constitution: 'Constitution' } as const

/** Avisos da classe (só aviso, como no resto da ficha): atributo abaixo do mínimo e raça que pede o mestre. */
export function psiWarriorWarnings(c: Pick<PlayerCharacter, 'characterClass' | 'abilities' | 'race'>): string[] {
  if (!isPsiWarriorClass(c.characterClass)) return []
  const warnings: string[] = []
  for (const ability of Object.keys(minimums) as (keyof typeof minimums)[]) {
    const score = c.abilities[ability]
    if (score < minimums[ability]) warnings.push(`Psi warriors need ${abilityName[ability]} ${minimums[ability]} or more (HomeBrew); this character has ${score}.`)
  }
  const race = matchRace(c.race)
  if (race && !raceFamily(race).some((name) => name === 'Human' || name === 'Half-Elf')) {
    warnings.push(`Psi warriors are human or half-elf (HomeBrew); ${race} needs the DM's approval.`)
  }
  return warnings
}

/** Proficiências nonweapon que a classe dá de graça. */
export const classBonusProficiencies = (cls: CharacterClass | string): string[] => (isPsiWarriorClass(cls) ? ['Psionic Detection'] : [])

/** As quatro disciplinas da classe, todas abertas desde o 1º nível. */
export const psiWarriorDisciplines = ['Clairsentience', 'Psychokinesis', 'Psychometabolism', 'Psychoportation'] as const

/** Poderes conhecidos por nível, 1 a 20: [devoções, ciências]. */
export const psiWarriorPowerRows: [number, number][] = [
  [2, 0], [2, 0], [3, 1], [3, 1], [4, 1], [4, 2], [5, 2], [5, 2], [6, 3], [6, 3],
  [7, 3], [8, 4], [8, 4], [9, 4], [10, 5], [10, 5], [11, 5], [12, 6], [12, 6], [13, 6],
]

/** PSPs por nível antes do modificador de Sabedoria (o Psionicist ganha 10). */
export const psiWarriorPSPBase = 8

/** Quem pode aprender o poder: os da lista HomeBrew são só do Psi Warrior, e ele só aprende esses. */
export const powerOpenTo = (p: { exclusiveClasses?: string[] }, psiWarrior: boolean) => (p.exclusiveClasses ?? []).includes('Psi Warrior') === psiWarrior
