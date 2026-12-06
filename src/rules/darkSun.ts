// Dark Sun (Dark Sun Campaign Setting revisado e Complete Gladiator's Handbook;
// docs/dark-sun-gladiator.md): a classe Gladiator. Classe feita primeiro na web
// (o iPad lê valor desconhecido como Fighter). Só funções puras.

import type { CharacterClass, PlayerCharacter } from '../types/library.ts'
import { canonicalClass, type CanonicalClass } from './rules.ts'

/** O nome do cenário em `campaign.enabled_settings` (lista de `lib/campaigns.ts`). */
export const DARK_SUN = 'Dark Sun'

/** Classes do cenário que o jogador pode escolher. */
export const darkSunClasses: CanonicalClass[] = ['Gladiator']

export const isDarkSunClass = (cls: CharacterClass | string) => darkSunClasses.includes(canonicalClass(cls))

/** Atributos mínimos do Gladiator (DSC: Strength 13, Dexterity 12, Constitution 15). Todas as raças podem. */
const gladiatorMinimums: Partial<Record<keyof PlayerCharacter['abilities'], number>> = { strength: 13, dexterity: 12, constitution: 15 }

const abilityName: Record<string, string> = { strength: 'Strength', dexterity: 'Dexterity', constitution: 'Constitution' }

/** Avisos do Gladiator (só aviso, como no resto da ficha): cenário desligado na campanha, atributo abaixo do mínimo. */
export function darkSunWarnings(c: Pick<PlayerCharacter, 'characterClass' | 'abilities'>, settings: string[] | null | undefined): string[] {
  if (!isDarkSunClass(c.characterClass)) return []
  const warnings: string[] = []
  if (!settings?.includes(DARK_SUN)) warnings.push("Gladiator is a Dark Sun class, and this character's campaign does not have the Dark Sun setting on.")
  for (const [ability, min] of Object.entries(gladiatorMinimums)) {
    const score = c.abilities[ability as keyof PlayerCharacter['abilities']] as number
    if (score < (min ?? 0)) warnings.push(`Gladiators need ${abilityName[ability]} ${min} or more (Dark Sun Campaign Setting); this character has ${score}.`)
  }
  return warnings
}

/** Armor optimization: +1 na CA a cada 5 níveis, só com armadura (DSC). */
export const armorOptimizationBonus = (level: number) => Math.floor(Math.max(0, level) / 5)

/** Bônus de ataque do combate sem armas (socos e lutas): +4 na tabela, como mais ou menos (DSC; PHB Tabela 58). */
export const unarmedCombatBonus = 4

/** Nível em que chegam os seguidores (DSC): o 1º grupo é de gladiadores. */
export const gladiatorFollowersLevel = 9

/** Gladiator na ficha: a classe principal ou alguma da lista de classes. */
export const isGladiator = (c: { characterClass: CharacterClass | string }) => canonicalClass(c.characterClass) === 'Gladiator'
