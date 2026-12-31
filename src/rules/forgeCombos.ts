import { allRaces, levelLimit, raceCampaignSetting, raceGender, type RaceName } from './raceKit.ts'
import { ravenloftWarnings } from './ravenloft.ts'
import { canonicalClass } from './rules.ts'

// Retratos do The Forge por combinação de raça, classe e gênero: o anão clérigo
// tem arte própria. Só as combinações de uma classe permitidas pela regra. Fora
// delas, inclusive quem só entra por kit (bardo anão), a classe fica sem imagem
// (a genérica mostra um humano); multiclasse usa a da classe principal. Lista e prompts em docs/forge-arte.md.

export type Gender = 'male' | 'female'

/**
 * As raças com arte própria de combinação (ver docs/forge-arte.md): as 17 que o app
 * tinha em código; desde 2026-11-29, Nathri, Nethling e Half-Greyhawk Dragon; desde
 * 2026-12-05, as 17 subraças Core e as 5 do Sea of Fallen Stars; desde 2026-12-06, as 10 de Dark Sun. Raça nova dos dados entra aqui quando vier a arte; até lá usa a
 * imagem da raça-base e a genérica da classe. Também limita o banner da Home.
 */
export const forgeArtRaces: readonly RaceName[] = [
  'Human', 'Dwarf', 'Elf', 'Gnome', 'Half-Elf', 'Halfling', 'Aasimar', 'Bariaur (male)', 'Bariaur (female)',
  'Genasi (air)', 'Genasi (earth)', 'Genasi (fire)', 'Genasi (water)', 'Githzerai', 'Modron', 'Tiefling', 'Half-Vistani',
  'Nathri', 'Nethling', 'Half-Greyhawk Dragon',
  // Subraças dos Complete Books (2026-12-05)
  'Aquatic Elf', 'Drow', 'Grey Elf', 'High Elf', 'Sylvan Elf', 'Deep Dwarf',
  'Duergar', 'Hill Dwarf', 'Mountain Dwarf', 'Sundered Dwarf', 'Forest Gnome', 'Rock Gnome',
  'Svirfneblin', 'Furchin', 'Hairfoot Halfling', 'Stout Halfling', 'Tallfellow Halfling',
  // Sea of Fallen Stars (2026-12-05)
  'Aquatic Elf (Sea of Fallen Stars)', 'Aquatic Half-Elf', 'Noble Malenti', 'Shalarin', 'Triton',
  // Dark Sun (2026-12-06)
  'Athasian Human', 'Athasian Elf', 'Athasian Dwarf', 'Athasian Half-Elf', 'Athasian Halfling', 'Athasian Aarakocra',
  'Half-Giant', 'Mul', 'Pterran', 'Thri-Kreen',
  // Dragonlance (2026-12-20)
  'Kender', 'Gully Dwarf', 'Tinker Gnome', 'Half-Elf (Krynn)', 'Krynn Minotaur',
]

export const forgeClasses = ['Fighter', 'Paladin', 'Ranger', 'Mage', 'Cleric', 'Druid', 'Thief', 'Bard', 'Ninja', 'Psionicist', 'Anchorite', 'Gypsy', 'Gladiator'] as const

const bestAbilities = { strength: 18, dexterity: 18, constitution: 18, intelligence: 18, wisdom: 18, charisma: 18 }

/** Sorteia `count` combinações de raças diferentes, para o banner da Home. */
export function pickHeroes<T extends { race: string }>(combos: T[], count: number, random: () => number): T[] {
  const pool = [...combos]
  const picked: T[] = []
  while (picked.length < count && pool.length) {
    const [hero] = pool.splice(Math.floor(random() * pool.length), 1)
    if (!picked.some((other) => other.race === hero.race)) picked.push(hero)
  }
  return picked
}

/** Nome de arquivo a partir do nome da raça/classe: "Genasi (air)" → "genasi-air". */
export const forgeSlug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** A regra permite a raça nesta classe? Atributos não contam: a arte é da combinação. */
export function comboAllowed(race: RaceName, characterClass: string): boolean {
  if (levelLimit(race, characterClass) === 'forbidden') return false
  return ravenloftWarnings({ characterClass, race, abilities: bestAbilities } as Parameters<typeof ravenloftWarnings>[0], ['Ravenloft']).length === 0
}

/**
 * Nome da imagem da combinação, ou null se ela não tiver arte própria. O gênero
 * entra no fim; quem não precisa dele não o repete: Bariaur já o tem na raça, e
 * o modron não tem sexo.
 */
export function comboName(race: RaceName, characterClass: string, gender: Gender | null): string | null {
  const cls = canonicalClass(characterClass)
  if (!comboAllowed(race, cls)) return null
  // Gladiator (Dark Sun): arte própria só para as raças do cenário; as outras usam a genérica da classe.
  if (cls === 'Gladiator' && raceCampaignSetting(race) !== 'Dark Sun') return null
  // Psi Warrior (HomeBrew): só a arte genérica da classe.
  if (cls === 'Psi Warrior') return null
  const name = `combo-${forgeSlug(race)}-${forgeSlug(cls)}`
  if (raceGender(race) || race === 'Modron') return name
  return gender ? `${name}-${gender}` : null
}

/** Todas as combinações com arte própria, uma por imagem. */
export function forgeCombos(): { name: string; race: RaceName; characterClass: string; gender: Gender | null }[] {
  const seen = new Set<string>()
  return forgeArtRaces.filter((race) => allRaces.includes(race)).flatMap((race) =>
    forgeClasses.flatMap((characterClass) =>
      (['male', 'female'] as const).flatMap((gender) => {
        const only = raceGender(race)
        const name = only && only !== gender ? null : comboName(race, characterClass, gender)
        if (!name || seen.has(name)) return []
        seen.add(name)
        return [{ name, race, characterClass, gender: race === 'Modron' ? null : gender }]
      }),
    ),
  )
}
