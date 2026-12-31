import { createContext, useContext } from 'react'
import { combatMovement, type CombatMovement } from '../rules/combatMovement'
import { characterLoad, type Load } from '../rules/encumbrance'
import type { PlayerCharacter } from '../types/library'
import { BlankPlay } from './blankPlay'

/** Regras opcionais da campanha do personagem ("Optional Rules" na página da campanha). */
export interface CampaignRules {
  /** `campaign.coins_have_weight`: as moedas pesam (50 = 1 lb). */
  coinsHaveWeight: boolean
  /** `campaign.player_option_movement`: movimento de combate do Combat & Tactics. */
  combatMovement: boolean
}

/** Sem campanha, nenhuma. */
export const noCampaignRules: CampaignRules = { coinsHaveWeight: false, combatMovement: false }
export const CampaignRulesContext = createContext(noCampaignRules)

/** A carga do personagem aberto (null: regra desligada, ou impressão em branco, em que a carga muda na mesa). */
export function useLoad(c: PlayerCharacter): Load | null {
  const { coinsHaveWeight } = useContext(CampaignRulesContext)
  const blank = useContext(BlankPlay)
  return blank ? null : characterLoad(c, coinsHaveWeight)
}

/** O movimento de combate, se a campanha usa a regra (sem carga ligada na ficha, conta como sem carga). */
export function useCombatMovement(c: PlayerCharacter): CombatMovement | null {
  const rules = useContext(CampaignRulesContext)
  const load = useLoad(c)
  return rules.combatMovement ? combatMovement(c, load?.category, load?.total) : null
}
