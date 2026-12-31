import { createContext, useContext } from 'react'
import { characterLoad, type Load } from '../rules/encumbrance'
import type { PlayerCharacter } from '../types/library'
import { BlankPlay } from './blankPlay'

/** As moedas pesam? Configuração da campanha do personagem (`campaign.coins_have_weight`); sem campanha, não. */
export const CoinsHaveWeight = createContext(false)

/** A carga do personagem aberto (null: regra desligada, ou impressão em branco, em que a carga muda na mesa). */
export function useLoad(c: PlayerCharacter): Load | null {
  const coins = useContext(CoinsHaveWeight)
  const blank = useContext(BlankPlay)
  return blank ? null : characterLoad(c, coins)
}
