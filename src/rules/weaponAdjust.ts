// Hit/Dmg Adj automático das armas da ficha (2026-12-05, pedido do usuário):
// o campo vazio mostra o que Força, Destreza, especialização e o bônus racial
// da arma dão; o que o jogador digitar prevalece (arma mágica, arco feito para
// a Força dele). PHB cap. 9: a Força vale no corpo a corpo e nas arremessadas;
// no arco, só a penalidade (sem arco especial); na besta, nunca. A Destreza
// soma no acerto de tudo que é arma de distância. Bônus de situação (contra
// orcs etc.) ficam só na tabela de modificadores. Só funções puras.

import type { PlayerCharacter, WeaponEntry } from '../types/library.ts'
import { abilityEffect } from './effects.ts'
import { matchRace, racialCombatModifiers } from './raceKit.ts'
import { abilityDetail, weaponProficiencyKey, type AbilityDetailKey } from './rules.ts'

export type WeaponUse = 'melee' | 'hurlable' | 'thrown' | 'bow' | 'crossbow' | 'sling' | 'device'

/** Como a arma é usada, pelo nome; as de corpo a corpo com alcance também se arremessam. */
export function weaponUse(w: Pick<WeaponEntry, 'name' | 'range'>): WeaponUse {
  const name = w.name.toLowerCase()
  if (name.includes('crossbow')) return 'crossbow'
  if (/\b(\w*bow|daikyu|hankyu)\b/.test(name) && !name.includes('elbow')) return 'bow'
  if (name.includes('sling')) return 'sling'
  if (/arquebus|pistol|musket|blowgun|atlatl/.test(name)) return 'device'
  if (/\b(dart|javelin|shuriken|bola|boomerang)s?\b|\(thrown\)/.test(name)) return 'thrown'
  if (name.includes('(hand-held)')) return 'melee'
  return /\d/.test(w.range ?? '') ? 'hurlable' : 'melee'
}

type Hero = Pick<PlayerCharacter, 'abilities' | 'details' | 'race' | 'activeEffects'>

/** "+2", "−1", "Normal", "None", "—" → número. */
export const adjustNumber = (text: string | null | undefined) => {
  const match = /[+\-–−]?\s*\d+/.exec(text ?? '')
  return match ? Number(match[0].replace(/[–−]/, '-').replace(/\s/g, '')) : 0
}

/** O ajuste do atributo como a ficha o mostra; sob efeito ativo (ou vazio), pela tabela. */
function detail(c: Hero, key: Extract<AbilityDetailKey, 'strengthHit' | 'strengthDamage' | 'dexterityMissile'>): number {
  const ability = key === 'dexterityMissile' ? 'dexterity' : 'strength'
  const written = (c.details as unknown as Record<string, string | null | undefined> | undefined)?.[key]
  return adjustNumber(!abilityEffect(c, ability) && written?.trim() ? written : abilityDetail(key, c.abilities))
}

const bowsAndSwordsLabel = /bows.*swords/i
const thrownAndSlingsLabel = /thrown weapons and slings/i

/** Linha racial de To Hit que já entra no Hit Adj das armas (a tabela avisa, para não somar duas vezes). */
export const inWeaponAdjust = (label: string) => bowsAndSwordsLabel.test(label) || thrownAndSlingsLabel.test(label)

/** O bônus racial fixo para esta arma (elfo: arcos e espadas curta e longa; halfling: arremesso e funda). */
function racialHit(c: Hero, w: Pick<WeaponEntry, 'name'>, use: WeaponUse, thrown: boolean): number {
  const key = weaponProficiencyKey(w.name)
  return racialCombatModifiers(matchRace(c.race)).toHit.reduce((sum, m) => {
    const bowsAndSwords = bowsAndSwordsLabel.test(m.label) && (use === 'bow' || (!thrown && /^(long|short) sword$/.test(key)))
    const thrownAndSlings = thrownAndSlingsLabel.test(m.label) && (thrown || use === 'sling')
    return bowsAndSwords || thrownAndSlings ? sum + adjustNumber(m.value) : sum
  }, 0)
}

const pointBlank = (use: WeaponUse) => use === 'bow' || use === 'crossbow'

/** O que a especialização antiga gravava nos campos: vale como vazio. */
export function specializationSeed(w: Pick<WeaponEntry, 'name' | 'range'>) {
  return pointBlank(weaponUse(w)) ? { hit: '+2*', dmg: null } : { hit: '+1', dmg: '+2' }
}

export const signedAdjust = (n: number) => (n > 0 ? `+${n}` : String(n))

export interface WeaponAdjust {
  /** O calculado (o que o campo vazio mostra). */
  autoHit: string
  autoDmg: string
  /** O que o jogador escreveu; '' = vale o calculado. */
  typedHit: string
  typedDmg: string
  /** Segunda linha: o arremesso da arma de corpo a corpo, ou o acerto à queima-roupa do especialista. */
  extra: string | null
}

export function weaponAdjust(c: Hero, w: WeaponEntry): WeaponAdjust {
  const use = weaponUse(w)
  const specialized = w.isSpecialized === true
  const strHit = detail(c, 'strengthHit')
  const strDmg = detail(c, 'strengthDamage')
  const dex = detail(c, 'dexterityMissile')
  const thrownHit = strHit + dex + racialHit(c, w, use, true)
  // A especialização "+1/+2" é a do corpo a corpo; no arco e na besta é só à queima-roupa.
  const special = specialized && !pointBlank(use) ? { hit: 1, dmg: 2 } : { hit: 0, dmg: 0 }

  let hit: number
  let dmg: number
  if (use === 'melee' || use === 'hurlable') [hit, dmg] = [strHit + racialHit(c, w, use, false), strDmg]
  else if (use === 'thrown') [hit, dmg] = [thrownHit, strDmg]
  else if (use === 'bow') [hit, dmg] = [dex + Math.min(0, strHit) + racialHit(c, w, use, false), Math.min(0, strDmg)]
  else [hit, dmg] = [dex + racialHit(c, w, use, false), 0]
  hit += special.hit
  dmg += special.dmg

  const seed = specialized ? specializationSeed(w) : null
  const typed = (value: string | null | undefined, old: string | null | undefined) => {
    const text = (value ?? '').trim()
    return text === '' || text === '—' || text === old ? '' : text
  }
  const extra =
    use === 'hurlable'
      ? `thrown ${signedAdjust(thrownHit)} / ${signedAdjust(strDmg)}`
      : specialized && pointBlank(use)
        ? `point blank ${signedAdjust(hit + 2)}`
        : null
  return { autoHit: signedAdjust(hit), autoDmg: signedAdjust(dmg), typedHit: typed(w.thac0, seed?.hit), typedDmg: typed(w.dmgAdj, seed?.dmg), extra }
}

/** Os dois ajustes como se leem na ficha: o escrito, ou o calculado. */
export function weaponAdjustText(c: Hero, w: WeaponEntry) {
  const a = weaponAdjust(c, w)
  return { hit: a.typedHit || a.autoHit, dmg: a.typedDmg || a.autoDmg, extra: a.extra }
}
