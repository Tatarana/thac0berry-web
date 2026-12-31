// Usar um poder psiônico (2026-12-09): o custo inicial quando ele varia, o
// teste de power score (CPsiH cap. 1, "Power Checks"), a recuperação de PSPs
// (Tabela 6) e o combate telepático (cap. 2: Tabela 14 e "Psychic Contests").
// Só funções puras.

import { revisedParts, type EditionSource, type PsionicEdition } from './psionicEditions.ts'

// --- Custo inicial ---

export type InitialCost =
  | { kind: 'fixed'; psp: number }
  /** "30+": no mínimo isso; o jogador diz quanto. */
  | { kind: 'min'; min: number }
  /** "65/130": um dos valores (o texto do poder diz quando). */
  | { kind: 'options'; options: number[] }
  /** "contact" ou "contact +8": o contato vem antes (custo pelo nível/HD do alvo). */
  | { kind: 'contact'; extra: number }
  /** "10/person", "5 x # spliced", "1/25 miles": custo por unidade. */
  | { kind: 'per'; unit: number; label: string; plusContact: boolean }
  /** "varies", "special": o jogador escreve. */
  | { kind: 'free'; text: string }

/** O custo inicial do poder, na versão escolhida, lido do texto do livro. */
export function initialCostOf(p: EditionSource, edition: PsionicEdition): InitialCost {
  const raw = (edition === 'revised' ? revisedParts(p.pspCost.summary)[0] : p.pspCost.initial).replace(/\*$/, '').trim()
  const t = raw.toLowerCase()
  let m: RegExpExecArray | null
  if (t === 'na' || t === 'n/a') return { kind: 'fixed', psp: 0 }
  if ((m = /^(\d+)$/.exec(t))) return { kind: 'fixed', psp: Number(m[1]) }
  if ((m = /^(\d+)\s*\+$/.exec(t))) return { kind: 'min', min: Number(m[1]) }
  if (/^\d+(\s*\/\s*\d+)+$/.test(t)) return { kind: 'options', options: t.split('/').map((n) => Number(n)) }
  if ((m = /^contact(?:\s*\+\s*(\d+))?(?:\s*\(.*\))?$/.exec(t))) return { kind: 'contact', extra: Number(m[1] ?? 0) }
  if ((m = /^(\d+)\s*\/\s*(?!\d)([a-z #]+?)(\s*\+\s*contact)?$/.exec(t))) return { kind: 'per', unit: Number(m[1]), label: m[2].trim(), plusContact: !!m[3] }
  if ((m = /^(\d+)\s*\/\s*(\d+)\s+([a-z]+)$/.exec(t))) return { kind: 'per', unit: Number(m[1]), label: `${m[2]} ${m[3]}`, plusContact: false }
  if ((m = /^(\d+)\s*x\s*#?\s*([a-z ]+)$/.exec(t))) return { kind: 'per', unit: Number(m[1]), label: m[2].trim(), plusContact: false }
  return { kind: 'free', text: raw }
}

/**
 * Custo do Contact pelo nível ou HD do alvo (tabela do poder Contact):
 * 1-5 → 3, 6-10 → 8, 11-15 → 13, 16-20 → 18. Acima de 20 a tabela para; segue
 * o mesmo passo de 5 (`beyond` avisa).
 */
export function contactCost(levelOrHD: number): { psp: number; beyond: boolean } {
  const band = Math.max(1, Math.ceil(Math.max(1, levelOrHD) / 5))
  return { psp: band * 5 - 2, beyond: levelOrHD > 20 }
}

// --- Teste de power score ---

export type CheckResult = 'success' | 'special' | 'minimum' | 'failure'

export interface PowerCheck {
  result: CheckResult
  /** PSPs a gastar: o custo todo no sucesso; metade, arredondada para cima, na falha. */
  psp: number
  /** Explicação curta, em inglês (vai para a tela). */
  note: string
}

/**
 * CPsiH: 1d20 igual ou abaixo do score funciona. 20 sempre falha; 1 sempre
 * funciona, mas no mínimo (às vezes com um efeito colateral); igual ao score =
 * resultado especial (regra opcional, descrito no poder). Falha custa metade,
 * arredondada para cima. `loseAllOn20`: poder HomeBrew cujo 20 gasta tudo.
 */
export function powerCheck(roll: number, score: number, cost: number, loseAllOn20 = false): PowerCheck {
  const half = Math.ceil(cost / 2)
  if (roll >= 20 && loseAllOn20) return { result: 'failure', psp: cost, note: 'A 20 always fails: this power costs all the PSPs.' }
  if (roll >= 20) return { result: 'failure', psp: half, note: 'A 20 always fails: half the cost.' }
  if (roll <= 1) return { result: 'minimum', psp: cost, note: 'A 1 always works, at the minimum (often with a quirk; see the power).' }
  if (roll === score) return { result: 'special', psp: cost, note: 'Rolled the power score: special result (see the power).' }
  if (roll < score) return { result: 'success', psp: cost, note: 'Success.' }
  return { result: 'failure', psp: half, note: 'Failed: half the cost, rounded up.' }
}

/** O 20 deste poder gasta todos os PSPs? Só os HomeBrew dizem isso, no texto do resultado 20. */
export const losesAllOn20 = (results: { criticalFailure20: string } | null | undefined) => /\bspends all the PSPs\b/i.test(results?.criticalFailure20 ?? '')

// --- Recuperação (Tabela 6) ---

export const recoveryRates = [
  { activity: 'walking, riding', short: 'walk', perHour: 3 },
  { activity: 'sitting, resting, reading', short: 'rest', perHour: 6 },
  { activity: 'sleeping, Rejuvenation', short: 'sleep', perHour: 12 },
] as const

/** PSPs depois de `hours` horas sem gastar PSPs; nunca passa do máximo. */
export function recover(current: number, max: number, perHour: number, hours: number): number {
  return Math.min(max, current + Math.max(0, perHour * hours))
}

// --- Combate telepático ---

export const attackModes = ['Mind Thrust', 'Ego Whip', 'Id Insinuation', 'Psychic Crush', 'Psionic Blast'] as const
export const combatDefenses = ['Mind Blank', 'Thought Shield', 'Mental Barrier', 'Intellect Fortress', 'Tower of Iron Will'] as const
export type AttackMode = (typeof attackModes)[number]
export type DefenseMode = (typeof combatDefenses)[number]

/** Tabela 14 (CPsiH): modificador no power score do atacante. */
const table14: Record<AttackMode, number[]> = {
  'Mind Thrust': [5, -2, -4, -4, -5],
  'Ego Whip': [5, 0, -3, -4, -3],
  'Id Insinuation': [-3, 2, 4, -1, -3],
  'Psychic Crush': [1, -3, -1, -3, -4],
  'Psionic Blast': [2, 3, 0, -1, -2],
}

/** Modificador do ataque contra a defesa; sem defesa, 0. */
export function attackModifier(attack: AttackMode, defense: DefenseMode | null): number {
  return defense ? table14[attack][combatDefenses.indexOf(defense)] : 0
}

export const isAttackMode = (name: string): name is AttackMode => (attackModes as readonly string[]).includes(name)

/**
 * Disputa psíquica: vence a maior rolagem bem-sucedida; empate ou nenhuma
 * bem-sucedida vai para o defensor. Sem defesa (`defense` null), basta o
 * ataque funcionar. Poder mantido: +1 no score, e a falha conta como 1.
 */
export function psychicContest(
  attack: { roll: number; score: number },
  defense: { roll: number; score: number } | null,
): 'attacker' | 'defender' {
  const ok = (r: { roll: number; score: number }) => r.roll < 20 && (r.roll <= 1 || r.roll <= r.score)
  if (!ok(attack)) return 'defender'
  if (!defense || !ok(defense)) return 'attacker'
  return attack.roll > defense.roll ? 'attacker' : 'defender'
}
