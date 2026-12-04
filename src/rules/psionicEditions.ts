// As duas versões dos poderes psiônicos (2026-12-04). Os dados guardam os dois
// conjuntos: o original é o do Complete Psionics Handbook (o mesmo do Deck of
// Psionic Powers: power score e custo inicial + manutenção); o revisado é o do
// Skills & Powers / Dark Sun revisado (MAC e custo "inicial/manutenção"). A
// progressão e o total de PSPs seguem as tabelas do CPsiH nos dois.

import type { Psionics } from '../types/library.ts'

export type PsionicEdition = 'original' | 'revised'

export const editionNames: Record<PsionicEdition, string> = { original: 'Original (CPsiH / Deck)', revised: 'Revised (Skills & Powers)' }

/** Bloco psiônico com a escolha da versão; ausente = original (também nas fichas antigas). */
export type PsionicsWithEdition = Psionics & { edition?: PsionicEdition | null }

export const editionOf = (p: Psionics | null | undefined): PsionicEdition => ((p as PsionicsWithEdition | null | undefined)?.edition === 'revised' ? 'revised' : 'original')

/** O que as duas versões têm em comum num poder (schemas/psionic-power.schema.json). */
export interface EditionSource {
  powerScore: { raw: string }
  pspCost: { initial: string; maintenance?: string | null; summary: string }
  tacticalCombat?: { mac: string } | null
}

const present = (s: string | null | undefined) => !!s && s.toLowerCase() !== 'na'

/** Custo para mostrar: "7 · 4/round" no original; "5/2" (ou "4/2/turn") no revisado. */
export function pspCostText(p: EditionSource, edition: PsionicEdition): string {
  if (edition === 'revised') {
    // "4/turn/2" é inicial 4, manutenção 2 por turno.
    return p.pspCost.summary.replace(/^(\d+\+?)\/(turn|hour|day|year|round)\/(\d+\+?)$/, '$1/$3/$2')
  }
  const parts = [p.pspCost.initial, p.pspCost.maintenance].filter(present)
  return parts.length ? parts.join(' · ') : p.pspCost.summary
}

/** O primeiro número do custo inicial, para preencher o "Use a Power". */
export function initialPSP(p: EditionSource, edition: PsionicEdition): number {
  const number = (text: string) => {
    const match = text.match(/\d+/)
    return match ? Number(match[0]) : null
  }
  const [first, second] = edition === 'revised' ? [p.pspCost.summary, p.pspCost.initial] : [p.pspCost.initial, p.pspCost.summary]
  // Telepatia costuma dizer "contact" no custo inicial; o número fica no outro campo.
  return number(first) ?? number(second) ?? 0
}

/**
 * Campo com anotação de versão: "special (50 yards - Revised)", "Individual
 * (Original) 50 yards(Revised)" ou "Contact\n(None - revised)". Sem anotação,
 * vale para as duas.
 */
export function editionText(text: string, edition: PsionicEdition): string {
  const both = /^([\s\S]*?)\(\s*original\s*\)\s*([\s\S]*?)\(\s*revised\s*\)\s*$/i.exec(text)
  const noted = /^([\s\S]*?)\s*\(([^()]*?)\s*-\s*revised\s*\)\s*$/i.exec(text)
  const match = both ?? noted
  return match ? match[edition === 'original' ? 1 : 2].trim() : text
}

/** A lista de pré-requisitos na versão; a anotação às vezes foi cortada no meio pela vírgula, então olha a lista junta. */
export function editionPrerequisites(list: string[], edition: PsionicEdition): string[] {
  const joined = list.join(', ')
  if (!/revised\s*\)/i.test(joined)) return list
  const chosen = editionText(joined, edition)
  return chosen === joined ? list : [chosen]
}

const originalHead = /^##\s+The Complete Psionics Handbook/i
const revisedHead = /^##\s+.*(Skills\s*&\s*Powers|Revised)/i

/** O texto do efeito só com a parte da versão, quando o poder traz as duas; senão, inteiro. */
export function editionEffect(effect: string, edition: PsionicEdition): string {
  const lines = effect.split('\n')
  if (!lines.some((l) => originalHead.test(l)) || !lines.some((l) => revisedHead.test(l))) return effect
  let current: PsionicEdition | null = null
  return lines
    .filter((line) => {
      if (originalHead.test(line)) current = 'original'
      else if (revisedHead.test(line)) current = 'revised'
      return current === null || current === edition
    })
    .join('\n')
    .trim()
}
