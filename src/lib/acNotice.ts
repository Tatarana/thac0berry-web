// O aviso "Armor Class now adds your Dexterity" (RecordSheet) é das fichas de
// antes de 2026-10-10, quando a CA digitada podia já ter a DEX. Ele aparece uma
// vez por personagem, neste aparelho, até o jogador responder. Ficha criada
// aqui já nasce com a regra nova, e createCharacter marca o aviso como lido.

const keyOf = (characterID: string) => `thac0berry.acDexReviewed.${characterID.toUpperCase()}`

export function acNoticeDone(characterID: string): boolean {
  try {
    return localStorage.getItem(keyOf(characterID)) === '1'
  } catch {
    return false
  }
}

export function markACNoticeDone(characterID: string) {
  try {
    localStorage.setItem(keyOf(characterID), '1')
  } catch {
    // sem armazenamento: o aviso some só nesta visita
  }
}
