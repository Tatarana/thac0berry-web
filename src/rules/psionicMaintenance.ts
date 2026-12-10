// Manutenção dos poderes psiônicos (2026-12-09, web primeiro): o poder ativo
// fica numa lista com o custo de cada manutenção, e cada pauzinho riscado paga
// uma (como os usos da Priest Spell Sheet). Decisão do usuário: nada de botão de
// "próxima rodada" — o jogador marca no próprio poder; ao soltar, pode dizer
// quanto durou e o que faltou é cobrado. Custo variável: perguntado uma vez, ao
// ativar. Só funções puras.

import type { PsionicActive, PsionicUse } from '../types/library.ts'
import { revisedParts, type EditionSource, type PsionicEdition } from './psionicEditions.ts'

export type MaintenancePeriod = NonNullable<PsionicActive['period']>

export interface Maintenance {
  /** PSPs de cada manutenção; null = o jogador informa (custo variável). */
  psp: number | null
  /** Sugestão para o custo variável (o primeiro número do texto). */
  suggested: number
  period: MaintenancePeriod | null
  /** O texto do livro, para mostrar ao lado. */
  text: string
}

const periodWords: [RegExp, MaintenancePeriod][] = [
  [/\b(?:round|rnd|rd)\b/, 'round'],
  [/\bturn\b/, 'turn'],
  [/\bhour\b/, 'hour'],
  [/\bday\b/, 'day'],
]

/** Rótulo do período: "round", "turn"… */
export const periodLabel = (period: MaintenancePeriod | null | undefined) => period ?? 'use'

/**
 * Manutenção do poder na versão escolhida; null = o poder não se mantém
 * ("na", "none", "0 (free)"). Fixo só quando o texto é "N" ou "N/período";
 * o resto ("varies", "4+/round", "5/round/creature", "up to 20/round") é variável.
 */
export function maintenanceOf(p: EditionSource, edition: PsionicEdition): Maintenance | null {
  const raw = edition === 'revised' ? revisedParts(p.pspCost.summary)[1] : (p.pspCost.maintenance ?? '')
  const text = raw.trim()
  const t = text.toLowerCase().replace(/\*$/, '').trim()
  if (!t || ['na', 'n/a', 'none', '-', '—'].includes(t) || /^0\b/.test(t)) return null
  const period = periodWords.find(([re]) => re.test(t))?.[1] ?? (/\byear\b/.test(t) || t === 'special' ? null : 'round')
  const fixed = /^(\d+)\s*(?:(?:\/|per)\s*(?:round|rnd|rd|turn|hour|day))?$/.exec(t)
  const first = /\d+/.exec(t)
  return { psp: fixed ? Number(fixed[1]) : null, suggested: first ? Number(first[0]) : 1, period, text }
}

/**
 * Modo de defesa (CPsiH cap. 2): o custo inicial cobre todos os ataques da
 * rodada; manter a defesa ligada é pagar esse custo de novo a cada rodada.
 * Mind Blank (0) não custa nada. Outros poderes: `maintenanceOf`.
 */
export function upkeepOf(p: EditionSource, edition: PsionicEdition, defenseMode: boolean): Maintenance | null {
  if (!defenseMode) return maintenanceOf(p, edition)
  const cost = Number(/\d+/.exec(edition === 'revised' ? p.pspCost.summary : p.pspCost.initial)?.[0] ?? 0)
  return cost > 0 ? { psp: cost, suggested: cost, period: 'round', text: `${cost} each round it stays up` } : null
}

export interface Pool {
  /** PSPs atuais. */
  current: number
  active: PsionicActive[]
}

/** Ativa um poder mantido (o custo inicial cobre o primeiro período; os pauzinhos começam vazios). */
export function activate(pool: Pool, entry: Omit<PsionicActive, 'ticks'>): Pool {
  return { ...pool, active: [...pool.active, { ...entry, ticks: 0 }] }
}

/**
 * Risca um pauzinho: paga uma manutenção. Sem PSPs para pagar, o poder cai
 * (sai da lista, nada é cobrado) e `dropped` avisa.
 */
export function payMaintenance(pool: Pool, id: string): Pool & { paid: number; dropped: boolean } {
  const power = pool.active.find((a) => a.id === id)
  if (!power) return { ...pool, paid: 0, dropped: false }
  if (pool.current < power.maintenance) return { current: pool.current, active: pool.active.filter((a) => a.id !== id), paid: 0, dropped: true }
  return {
    current: pool.current - power.maintenance,
    active: pool.active.map((a) => (a.id === id ? { ...a, ticks: a.ticks + 1 } : a)),
    paid: power.maintenance,
    dropped: false,
  }
}

/** Apaga um pauzinho riscado por engano: devolve a manutenção. */
export function refundMaintenance(pool: Pool, id: string, max: number | null): Pool & { refunded: number } {
  const power = pool.active.find((a) => a.id === id)
  if (!power || power.ticks <= 0) return { ...pool, refunded: 0 }
  const current = pool.current + power.maintenance
  return {
    current: max === null ? current : Math.min(max, current),
    active: pool.active.map((a) => (a.id === id ? { ...a, ticks: a.ticks - 1 } : a)),
    refunded: power.maintenance,
  }
}

/**
 * Solta o poder. `lasted`: quantas manutenções ele durou de verdade (o
 * jogador que esqueceu de riscar); o que passar dos pauzinhos é cobrado, até
 * o que houver de PSP.
 */
export function dropPower(pool: Pool, id: string, lasted?: number | null): Pool & { charged: number } {
  const power = pool.active.find((a) => a.id === id)
  if (!power) return { ...pool, charged: 0 }
  const missing = Math.max(0, (lasted ?? power.ticks) - power.ticks)
  const charged = Math.min(pool.current, missing * power.maintenance)
  return { current: pool.current - charged, active: pool.active.filter((a) => a.id !== id), charged }
}

// --- Registro de um uso (mesma conta na ficha em papel e no celular) ---

interface UseBlock {
  pspCurrent?: number | null
  uses?: PsionicUse[]
  active?: PsionicActive[]
}

/**
 * Grava o uso de um poder no bloco (Psionics ou WildTalent): desconta os PSPs,
 * registra o uso (quando há registro: `use`) e liga a manutenção (`keep`, com o
 * mesmo id do uso, para os pauzinhos ficarem na linha dele).
 */
export function recordUse(block: UseBlock, current: number, spent: number, use: PsionicUse | null, keep: Omit<PsionicActive, 'ticks' | 'id'> | null, id: string): void {
  block.pspCurrent = Math.max(0, current - spent)
  if (use) block.uses = [...(block.uses ?? []), use]
  if (keep) block.active = [...(block.active ?? []), { ...keep, id: use?.id ?? id, ticks: 0 }]
}

/** Uma manutenção paga (ou devolvida, negativa) entra no PSP da linha do uso que ligou o poder. */
export function chargeUse(uses: PsionicUse[] | undefined, id: string, paid: number): PsionicUse[] | undefined {
  if (!uses || paid === 0) return uses
  return uses.map((u) => (u.id === id ? { ...u, psp: Math.max(0, u.psp + paid) } : u))
}
