import { createContext, useContext } from 'react'
import { combatMovement, type CombatMovement } from '../rules/combatMovement'
import { characterLoad, type Load, movementPaces } from '../rules/encumbrance'
import type { PlayerCharacter } from '../types/library'
import { BlankPlay } from './blankPlay'

/** Regras opcionais da campanha do personagem ("Optional Rules" na página da campanha). */
export interface CampaignRules {
  /** `campaign.encumbrance`: a carga muda o movimento e os ataques, e a ficha mostra as casas dela. */
  encumbrance: boolean
  /** `campaign.coins_have_weight`: as moedas pesam (50 = 1 lb); só com a carga ligada. */
  coinsHaveWeight: boolean
  /** `campaign.player_option_movement`: o Combat & Tactics (a base soma Força e Destreza; quadrados por rodada). */
  combatMovement: boolean
}

/** Sem campanha, nenhuma. */
export const noCampaignRules: CampaignRules = { encumbrance: false, coinsHaveWeight: false, combatMovement: false }
export const CampaignRulesContext = createContext(noCampaignRules)

/** A campanha usa a carga: a ficha mostra a tabela e as casas dela (também na impressão em branco). */
export const useEncumbrance = () => useContext(CampaignRulesContext).encumbrance

/** A carga do personagem aberto (null: regra desligada, ou impressão em branco, em que a carga muda na mesa). */
export function useLoad(c: PlayerCharacter): Load | null {
  const { encumbrance, coinsHaveWeight, combatMovement: playersOption } = useContext(CampaignRulesContext)
  const blank = useContext(BlankPlay)
  return blank || !encumbrance ? null : characterLoad(c, coinsHaveWeight, playersOption)
}

/** O movimento do personagem aberto (Base, Jog, Run) com os itens, a carga e a regra da campanha. */
export function useMovement(c: PlayerCharacter) {
  const { combatMovement: playersOption } = useContext(CampaignRulesContext)
  return movementPaces(c, useLoad(c), playersOption)
}

/** O movimento de combate, se a campanha usa a regra (sem a regra de carga, conta como sem carga). */
export function useCombatMovement(c: PlayerCharacter): CombatMovement | null {
  const rules = useContext(CampaignRulesContext)
  const load = useLoad(c)
  return rules.combatMovement ? combatMovement(c, load?.category, load?.total) : null
}
