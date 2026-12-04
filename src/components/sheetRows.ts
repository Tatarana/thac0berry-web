import { formatStrength } from '../rules/exceptionalStrength'
import { xpNeededForNextLevel } from '../rules/rules'
import type { AbilityKey } from '../rules/consequences'
import type { PlayerCharacter, SavingThrows } from '../types/library'

// Linhas fixas da ficha, usadas pela ficha em papel e pela consulta no celular.

/** O XP do próximo nível como na página 2: calculado pelo nível; sem tabela, o escrito pelo jogador. */
export const nextLevelText = (c: PlayerCharacter) => xpNeededForNextLevel(c.level, c.characterClass) ?? c.xpNeededNextLevel ?? ''

/** [id do modificador em `saves.modifiers`, rótulo, campo]. O total é o valor menos o modificador. */
export const saveRows: [string, string, keyof SavingThrows][] = [
  ['ppd', 'Paralyzation / Poison / Death', 'paralyzationPoisonDeath'],
  ['rsw', 'Rod / Staff / Wand', 'rodStaffWand'],
  ['pp', 'Petrification / Polymorph', 'petrificationPolymorph'],
  ['bw', 'Breath Weapon', 'breathWeapon'],
  ['sp', 'Spell', 'spell'],
]

/** Os atributos e, em cada um, as células: rótulo e o campo de PlayerCharacter.details que mostram. */
export function abilityRows(c: PlayerCharacter): [string, string | number, [string, string][], AbilityKey][] {
  return [
    ['STR', formatStrength(c.abilities), [
      ['Hit Adj', 'strengthHit'],
      ['Dmg Adj', 'strengthDamage'],
      ['Weight Allow', 'strengthWeight'],
      ['Max Press', 'strengthMaxPress'],
      ['Open Doors', 'strengthDoors'],
      ['Bend Bars', 'strengthBars'],
    ], 'strength'],
    ['DEX', c.abilities.dexterity, [
      ['Surprise Adjustment', 'dexterityReaction'],
      ['Missile Att Adjustment', 'dexterityMissile'],
      ['Defensive Adjustment', 'dexterityDefense'],
    ], 'dexterity'],
    ['CON', c.abilities.constitution, [
      ['HP Adj', 'constitutionHP'],
      ['System Shock', 'constitutionShock'],
      ['Resurrect Survival', 'constitutionResurrection'],
      ['Poison Save', 'constitutionPoison'],
      ['Regen', 'constitutionRegen'],
    ], 'constitution'],
    ['INT', c.abilities.intelligence, [
      ['Languages', 'intelligenceLanguages'],
      ['Spell Level', 'intelligenceMaxLevel'],
      ['Learn Spell', 'intelligenceLearn'],
      ['Max/ Level', 'intelligenceMaxPerLevel'],
      ['Spell Immun', 'intelligenceSpellImmunity'],
    ], 'intelligence'],
    ['WIS', c.abilities.wisdom, [
      ['Magical Def Adj', 'wisdomDefense'],
      ['Bonus Spells', 'wisdomBonusSpells'],
      ['Spell Failure', 'wisdomFailure'],
      ['Spell Immun', 'wisdomSpellImmunity'],
    ], 'wisdom'],
    ['CHA', c.abilities.charisma, [
      ['Max # of Henchmen', 'charismaHenchmen'],
      ['Loyalty Base', 'charismaLoyalty'],
      ['Reaction Adjustment', 'charismaReaction'],
    ], 'charisma'],
  ]
}
