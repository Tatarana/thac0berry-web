// Impressão para jogar no papel (2026-12-05): o que muda durante a sessão sai
// em branco, para o jogador escrever a lápis. Na ficha são os componentes que
// deixam o campo vazio (contexto BlankPlay); na folha de magia basta imprimir
// uma cópia sem nada gasto. Só função pura.

import type { SpellSheet } from '../types/library.ts'

/** A folha de magia como no começo do dia: o memorizado fica, nada gasto nem anotado. */
export function blankSheetPlay<T extends Pick<SpellSheet, 'slotBoard' | 'magicItems' | 'turnUndeadUsed' | 'entries'>>(sheet: T): T {
  return {
    ...sheet,
    slotBoard: { ...sheet.slotBoard, slots: sheet.slotBoard.slots.map((s) => ({ ...s, isSpent: false })) },
    magicItems: sheet.magicItems.map((m) => ({ ...m, spells: m.spells.map((u) => ({ ...u, usedCount: 0 })) })),
    turnUndeadUsed: 0,
    entries: [],
  }
}
