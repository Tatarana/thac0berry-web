// Wild Talent (CPsiH cap. 1, "Wild Talents"; 2026-12-04): o potencial psiônico
// de quem não é Psionicist. Chance de ter (1% mais os modificadores), rolagem
// nas Tabelas 12 (devoções) e 13 (ciências), pré-requisitos de graça e PSPs
// próprios. Só funções puras. Decisões do usuário: tabelas do CPsiH por padrão,
// com as revisadas do Will and the Way como opção (wildTalentWatW.ts, que usa
// as Tabelas I a VII no lugar da 12 e da 13); a metade da chance vale
// para conjuradores arcanos e divinos, menos o druida, e para não humanos; em
// campanha de Dark Sun o talento é automático.

import type { PlayerCharacter, Psionics, WildTalent } from '../types/library.ts'
import { allClasses, levelOf } from './multiclass.ts'
import { editionPrerequisites, initialPSP, pspCostText, type EditionSource, type PsionicEdition } from './psionicEditions.ts'
import { isUntutored, powerKey, powerPrerequisites, psionicBook } from './psionics.ts'
import { isHumanRace, matchRace } from './raceKit.ts'
import { canonicalClass, hasSpellSheet } from './rules.ts'
import { watwNote, watwRoll, watwTalentLimit, watwTitles, type WatwRollTask, type WatwTableID, type WatwTask } from './wildTalentWatW.ts'

export interface WildChance {
  chance: number
  parts: { label: string; value: string }[]
}

type Candidate = Pick<PlayerCharacter, 'abilities' | 'level' | 'characterClass' | 'race' | 'multiClasses' | 'formerClasses'>

/** Chance de ser wild talent: 1% + atributos e nível; metade (para cima) para conjurador não druida ou não humano. */
export function wildChance(c: Candidate): WildChance {
  const parts: { label: string; value: string }[] = [{ label: 'Base chance', value: '1%' }]
  let total = 1
  const add = (label: string, value: number) => {
    if (value <= 0) return
    total += value
    parts.push({ label, value: `+${value}%` })
  }
  for (const [label, score] of [['Wisdom', c.abilities.wisdom], ['Constitution', c.abilities.constitution], ['Intelligence', c.abilities.intelligence]] as const) {
    add(`${label} ${score}`, score >= 18 ? 3 : score === 17 ? 2 : score === 16 ? 1 : 0)
  }
  add(`Level ${c.level}`, c.level >= 9 ? 2 : c.level >= 5 ? 1 : 0)
  const caster = allClasses(c).find((k) => canonicalClass(k.characterClass) !== 'Druid' && hasSpellSheet(k.characterClass, k.level))
  const race = matchRace(c.race)
  const nonhuman = race !== null && !isHumanRace(race)
  if (caster || nonhuman) {
    total = Math.ceil(total / 2)
    const why = [caster ? `spellcaster (${canonicalClass(caster.characterClass)})` : null, nonhuman ? 'nonhuman' : null].filter(Boolean).join(', ')
    parts.push({ label: `Halved once: ${why}`, value: '× ½' })
  }
  return { chance: total, parts }
}

const risks: Record<number, string> = {
  97: 'Save vs. death, or Wisdom is permanently reduced by 1d6 points.',
  98: 'Save vs. death, or Intelligence is permanently reduced by 1d6 points.',
  99: 'Save vs. death, or Constitution is permanently reduced by 1d6 points.',
  100: 'Save vs. death with a -5 penalty, or Wisdom, Intelligence and Constitution all drop permanently to 3.',
}

/** O resultado do d100 do teste (00 = 100); a cirurgia psíquica tira 2. 97 ou mais: o preço, sem talento. */
export function wildTest(roll: number, chance: number, surgeon: boolean): { adjusted: number; success: boolean; risk: string | null } {
  const adjusted = Math.max(1, roll - (surgeon ? 2 : 0))
  const risk = risks[adjusted] ?? null
  return { adjusted, success: !risk && adjusted <= chance, risk }
}

export type WildTier = 'Science' | 'Devotion'
export interface WildChoice {
  discipline?: string
  tiers: WildTier[]
}
/** [até este resultado, o que sai]: um poder, escolhas, rolar de novo ou ir à Tabela 13. */
export type WildRow = [number, string | { choose?: WildChoice[]; again?: number; table13?: boolean }]

export type WildTask = { kind: 'roll'; table: 12 | 13 } | ({ kind: 'choose' } & WildChoice) | WatwTask

/** Que tabelas o teste usa: as do CPsiH (padrão) ou as revisadas do Will and the Way. */
export type WildTables = 'cpsih' | 'watw'
export const wildTablesNames: Record<WildTables, string> = { cpsih: 'The Complete Psionics Handbook', watw: 'The Will and the Way' }

export const wildDevotions: WildRow[] = [
  [1, 'All-Round Vision'],
  [2, 'Combat Mind'],
  [3, 'Danger Sense'],
  [4, 'Feel Light'],
  [5, 'Feel Sound'],
  [6, 'Hear Light'],
  [7, 'Know Direction'],
  [8, 'Know Location'],
  [9, 'Poison Sense'],
  [10, 'Radial Navigation'],
  [11, 'See Sound'],
  [12, 'Spirit Sense'],
  [13, { choose: [{ discipline: 'Clairsentience', tiers: ['Devotion'] }] }],
  [14, { choose: [{ discipline: 'Clairsentience', tiers: ['Devotion'] }] }],
  [15, 'Animate Object'],
  [16, 'Animate Shadow'],
  [17, 'Ballistic Attack'],
  [18, 'Control Body'],
  [19, 'Control Flames'],
  [20, 'Control Light'],
  [21, 'Control Sound'],
  [22, { choose: [{ discipline: 'Psychokinesis', tiers: ['Devotion'] }] }],
  [23, 'Absorb Disease'],
  [24, 'Adrenaline Control'],
  [25, 'Aging'],
  [26, 'Biofeedback'],
  [27, 'Body Control'],
  [28, 'Body Equilibrium'],
  [29, 'Body Weaponry'],
  [30, 'Catfall'],
  [31, 'Cause Decay'],
  [32, 'Cell Adjustment'],
  [33, 'Chameleon Power'],
  [34, 'Chemical Simulation'],
  [35, 'Displacement'],
  [36, 'Double Pain'],
  [37, 'Enhanced Strength'],
  [38, 'Ectoplasmic Form'],
  [39, 'Expansion'],
  [40, 'Flesh Armor'],
  [41, 'Graft Weapon'],
  [42, 'Heightened Senses'],
  [43, 'Immovability'],
  [44, 'Lend Health'],
  [45, 'Mind Over Body'],
  [46, 'Reduction'],
  [47, 'Share Strength'],
  [48, 'Suspend Animation'],
  [49, { choose: [{ discipline: 'Psychometabolism', tiers: ['Devotion'] }] }],
  [50, 'Attraction'],
  [51, 'Aversion'],
  [52, 'Awe'],
  [53, 'Conceal Thoughts'],
  [54, 'Daydream'],
  [55, 'Empathy'],
  [56, 'ESP'],
  [57, 'False Sensory Input'],
  [58, 'Identity Penetration'],
  [59, 'Incarnation Awareness'],
  [60, 'Inflict Pain'],
  [61, 'Invincible Foes'],
  [62, 'Invisibility'],
  [63, 'Life Detection'],
  [64, 'Mind Bar'],
  [65, 'Phobia Amplification'],
  [66, 'Post-Hypnotic Suggestion'],
  [67, 'Psychic Impersonation'],
  [68, 'Psychic Messenger'],
  [69, 'Repugnance'],
  [70, 'Send Thoughts'],
  [71, 'Sight Link'],
  [72, 'Sound Link'],
  [73, 'Synaptic Static'],
  [74, 'Taste Link'],
  [75, 'Telempathic Projection'],
  [76, 'Truthear'],
  [78, { choose: [{ discipline: 'Telepathy', tiers: ['Devotion'] }] }],
  [79, 'Astral Projection'],
  [80, 'Dimensional Door'],
  [81, 'Dimension Walk'],
  [82, 'Dream Travel'],
  [83, 'Time Shift'],
  [84, 'Time/Space Anchor'],
  [85, { choose: [{ discipline: 'Psychoportation', tiers: ['Devotion'] }] }],
  [87, { again: 2 }],
  [89, { again: 3 }],
  [90, { choose: [{ tiers: ['Devotion'] }, { tiers: ['Devotion'] }] }],
  [99, { table13: true }],
  [100, { choose: [{ tiers: ['Devotion'] }], table13: true }],
]

export const wildSciences: WildRow[] = [
  [2, 'Aura Sight'],
  [4, 'Clairaudience'],
  [6, 'Clairvoyance'],
  [8, 'Object Reading'],
  [10, 'Precognition'],
  [12, 'Sensitivity to Psychic impressions'],
  [16, { choose: [{ discipline: 'Clairsentience', tiers: ['Science', 'Devotion'] }] }],
  [18, 'Detonate'],
  [20, 'Disintegrate'],
  [22, 'Molecular Rearrangement'],
  [24, 'Project Force'],
  [26, 'Telekinesis'],
  [30, { choose: [{ discipline: 'Psychokinesis', tiers: ['Science', 'Devotion'] }] }],
  [32, 'Animal Affinity'],
  [34, 'Complete Healing'],
  [36, 'Death Field'],
  [38, 'Energy Containment'],
  [40, 'Life Draining'],
  [42, 'Metamorphosis'],
  [44, 'Shadow-form'],
  [48, { choose: [{ discipline: 'Psychometabolism', tiers: ['Science', 'Devotion'] }] }],
  [50, 'Domination'],
  [52, 'Fate Link'],
  [54, 'Mass Domination'],
  [56, 'Mindwipe'],
  [58, 'Probe'],
  [60, 'Superior Invisibility'],
  [62, 'Switch Personality'],
  [64, 'Mindlink'],
  [68, { choose: [{ discipline: 'Telepathy', tiers: ['Science', 'Devotion'] }] }],
  [70, 'Banishment'],
  [72, 'Probability Travel'],
  [74, 'Summon Planar Creature'],
  [76, 'Teleport'],
  [78, 'Teleport Other'],
  [82, { choose: [{ discipline: 'Psychoportation', tiers: ['Science', 'Devotion'] }] }],
  [85, { again: 2 }],
  [88, { again: 3 }],
  [92, { choose: [{ tiers: ['Science', 'Devotion'] }] }],
  [96, { choose: [{ tiers: ['Science'] }, { tiers: ['Devotion'] }, { tiers: ['Devotion'] }] }],
  [99, { choose: [{ tiers: ['Science'] }, { tiers: ['Devotion'] }, { tiers: ['Devotion'] }, { tiers: ['Devotion'] }] }],
  [100, { choose: [{ tiers: ['Science'] }, { tiers: ['Science'] }, { tiers: ['Devotion'] }, { tiers: ['Devotion'] }, { tiers: ['Devotion'] }, { tiers: ['Devotion'] }] }],
]

export const wildTableName = (table: 12 | 13 | WatwTableID) =>
  table === 12 ? 'Table 12: Wild Devotions' : table === 13 ? 'Table 13: Wild Sciences' : `Table ${table}: ${watwTitles[table]}`

/** Um resultado na tabela: o poder ganho (se houver) e o que ainda falta fazer. */
export function wildRoll(table: 12 | 13, roll: number): { power: string | null; tasks: WildTask[] } {
  const rows = table === 12 ? wildDevotions : wildSciences
  const [, result] = rows.find(([upTo]) => roll <= upTo) ?? rows[rows.length - 1]
  if (typeof result === 'string') return { power: result, tasks: [] }
  const tasks: WildTask[] = [
    ...(result.choose ?? []).map((c): WildTask => ({ kind: 'choose', ...c })),
    ...Array.from({ length: result.again ?? 0 }, (): WildTask => ({ kind: 'roll', table })),
    ...(result.table13 ? [{ kind: 'roll', table: 13 } as WildTask] : []),
  ]
  return { power: null, tasks }
}

export type WildPower = EditionSource & { id: string; title: string; discipline: string; powerTier: string; parameters: { prerequisites: string[] } }

/** O poder do compêndio por nome ("Shadow-form" = "Shadowform", sem o parêntese). */
export function findWildPower<T extends { title: string }>(name: string, all: T[]): T | undefined {
  const plain = (t: string) => powerKey(t).replace(/[^a-z]/g, '')
  const key = plain(name)
  return key ? all.find((p) => plain(p.title) === key) : undefined
}

/**
 * Os poderes ganhos com os pré-requisitos (de graça, antes de quem precisa),
 * sem repetir os que já se tem. `added` diz quais vieram só como pré-requisito.
 */
export function withPrerequisites(names: string[], all: WildPower[], owned: string[] = []): { powers: string[]; added: string[] } {
  const seen = new Set(owned.map(powerKey))
  const powers: string[] = []
  const added: string[] = []
  const take = (name: string, asked: boolean) => {
    const found = findWildPower(name, all)
    const title = found?.title ?? name
    const key = powerKey(title)
    if (seen.has(key)) return
    seen.add(key)
    for (const need of powerPrerequisites(editionPrerequisites(found?.parameters.prerequisites ?? [], 'original'))) {
      if (need.kind === 'power') {
        const q = findWildPower(need.key, all)
        if (q) take(q.title, false)
      }
    }
    powers.push(title)
    if (!asked) added.push(title)
  }
  for (const name of names) take(name, true)
  // Pedido que também era pré-requisito de outro não conta como "de graça".
  return { powers, added: added.filter((a) => !names.some((n) => powerKey(findWildPower(n, all)?.title ?? n) === powerKey(a))) }
}

/** O custo de manter uma vez (o número depois do inicial), 0 se não se mantém. */
function maintenancePSP(p: EditionSource, edition: PsionicEdition): number {
  const text = edition === 'revised' ? (pspCostText(p, 'revised').split('/')[1] ?? '') : (p.pspCost.maintenance ?? '')
  // "up to 20/round" (Cell Adjustment) é um teto: a manutenção mínima é o custo de usar uma vez.
  if (/up to/i.test(text)) return initialPSP(p, edition)
  const match = /\d+/.exec(text)
  return match ? Number(match[0]) : 0
}

/** PSPs que os poderes dão: usar cada um uma vez e, se mantém, mais quatro manutenções. */
export function wildPSP(names: string[], all: WildPower[], edition: PsionicEdition): number {
  return names.reduce((sum, name) => {
    const p = findWildPower(name, all)
    return p ? sum + initialPSP(p, edition) + 4 * maintenancePSP(p, edition) : sum
  }, 0)
}

export const wildPSPPerLevel = 4

/** Untutored One: o talento nasce com o personagem, então os +4 contam desde o 1º nível. */
export const untutoredLevelPSP = (c: Parameters<typeof isUntutored>[0] & Parameters<typeof levelOf>[0]) =>
  isUntutored(c) ? wildPSPPerLevel * (Math.max(1, levelOf(c, 'Psionicist') ?? 1) - 1) : 0

/** O wild talent tem algo gravado. */
export const hasWildTalent = (t: WildTalent | null | undefined): t is WildTalent => !!t && (t.powers.length > 0 || t.psionicStrengthPoints > 0)

/** +4 PSPs a cada nível novo (ou −4 ao perder). Sem cortar em zero, como followPSPLevel. */
export function followWildLevel(t: WildTalent, from: number, to: number): WildTalent {
  const delta = (Math.max(1, to) - Math.max(1, from)) * wildPSPPerLevel
  if (delta === 0 || !hasWildTalent(t)) return t
  return { ...t, psionicStrengthPoints: t.psionicStrengthPoints + delta, ...(t.pspCurrent == null ? {} : { pspCurrent: t.pspCurrent + delta }) }
}

// O teste passo a passo (ficha e Forge): guarda-se só o que saiu nos dados e o
// que foi escolhido; o resto (tarefas, poderes, PSPs) se refaz daí. Assim, voltar
// a uma etapa do Forge não rola de novo, e mudar o herói reavalia o mesmo dado.

export type WildEvent = { roll: number } | { pick: string }

export interface WildSession {
  edition: PsionicEdition
  /** Sem o campo (rascunhos antigos) = CPsiH. */
  tables?: WildTables
  surgeon: boolean
  /** O d100 do teste (1–100); null = ainda não tentou. */
  attempt: number | null
  events: WildEvent[]
  /** Untutored One: o jogador marca o que saiu nos dados da mesa, sem rolar aqui. */
  byHand?: boolean
  /** byHand: o jogador disse que é só isso. */
  sealed?: boolean
}

export const newWildSession = (edition: PsionicEdition = 'original'): WildSession => ({ edition, surgeon: false, attempt: null, events: [] })

export interface WildProgress {
  stage: 'chance' | 'failed' | 'powers'
  /** O d100 depois da cirurgia psíquica; null sem teste (ou automático). */
  adjusted: number | null
  /** O preço de um 97+. */
  risk: string | null
  tasks: WildTask[]
  log: { roll: number | null; text: string; table?: 12 | 13 | WatwTableID }[]
  powers: string[]
  /** Os que vieram só como pré-requisito. */
  added: string[]
  /** Untutored One: poderes já escolhidos que o talento repetiu (ficam "enhanced"). */
  enhanced: string[]
  /** Untutored One: o que passou do limite de três e se perdeu. */
  discarded: string[]
  psp: number
}

/** Untutored One: no máximo três poderes novos pelo wild talent. */
export const untutoredLimit = 3

export const rollText = (n: number) => (n === 100 ? '00' : String(n).padStart(2, '0'))

const isWatwRoll = (task: Extract<WildTask, { kind: 'roll' }>): task is WatwRollTask => typeof task.table === 'string'

export function wildProgress(
  session: WildSession,
  { chance, automatic, all, owned = [], untutored }: { chance: number; automatic: boolean; all: WildPower[]; owned?: string[]; untutored?: { chosen: string[] } },
): WildProgress {
  const none = { tasks: [], log: [], powers: [], added: [], enhanced: [], discarded: [], psp: 0 }
  let adjusted: number | null = null
  if (!automatic) {
    if (session.attempt === null) return { ...none, stage: 'chance', adjusted: null, risk: null }
    const result = wildTest(session.attempt, chance, session.surgeon)
    adjusted = result.adjusted
    if (!result.success) return { ...none, stage: 'failed', adjusted, risk: result.risk }
  }
  const watw = session.tables === 'watw'
  const byHand = !!session.byHand
  let tasks: WildTask[] = [watw ? { kind: 'roll', table: 'I' } : { kind: 'roll', table: 12 }]
  /** Talentos rolados ou escolhidos (sem os pré-requisitos): o Will and the Way para em três. */
  let talents = 0
  const talent = (name: string): string => {
    talents += 1
    return gain(name)
  }
  const log: WildProgress['log'] = []
  const powers: string[] = []
  const added: string[] = []
  const enhanced: string[] = []
  const discarded: string[] = []
  const chosen = new Set((untutored?.chosen ?? []).map(powerKey))
  const has = (list: string[], title: string) => list.some((x) => powerKey(x) === powerKey(title))
  /** Soma um talento (com pré-requisitos) e diz o que anotar ao lado dele. */
  const gain = (name: string): string => {
    const title = findWildPower(name, all)?.title ?? name
    const fresh = withPrerequisites([name], all, [...owned, ...(untutored?.chosen ?? []), ...powers])
    const repeated = has([...owned, ...powers], title)
    if (untutored) {
      if (powers.length + fresh.powers.length > untutoredLimit) {
        discarded.push(title)
        return ' (more than three: discarded)'
      }
      // O talento ou um pré-requisito que repete um poder escolhido o aprimora.
      for (const x of withPrerequisites([name], all).powers) if (chosen.has(powerKey(x)) && !has(enhanced, x)) enhanced.push(x)
    }
    powers.push(...fresh.powers)
    // Pedido que antes veio como pré-requisito deixa de ser "de graça".
    const asked = added.findIndex((x) => powerKey(x) === powerKey(title))
    if (asked >= 0) added.splice(asked, 1)
    added.push(...fresh.added)
    if (untutored && chosen.has(powerKey(title))) return ' (already chosen: enhanced)'
    return repeated ? ' (already known)' : ''
  }
  if (byHand) {
    for (const event of session.events) if ('pick' in event) log.push({ roll: null, text: `chose ${event.pick}${talent(event.pick)}` })
    const full = powers.length + enhanced.length >= untutoredLimit
    tasks = session.sealed || full ? [] : [{ kind: 'choose', tiers: ['Science', 'Devotion'] }]
  }
  for (const event of byHand ? [] : session.events) {
    const [task, ...rest] = tasks
    if ('roll' in event && task?.kind === 'roll') {
      if (!isWatwRoll(task)) {
        const result = wildRoll(task.table, event.roll)
        tasks = [...result.tasks, ...rest]
        if (result.power) {
          log.push({ roll: event.roll, table: task.table, text: `${result.power}${talent(result.power)}` })
        } else {
          log.push({ roll: event.roll, table: task.table, text: result.tasks.map((t) => (t.kind === 'roll' ? `roll on Table ${t.table}` : 'your choice')).join(', ') })
        }
      } else {
        const result = watwRoll(task, event.roll)
        if (result.ignored) {
          log.push({ roll: event.roll, table: task.table, text: `does not count here: roll again` })
          continue
        }
        tasks = [...result.tasks, ...rest]
        log.push({ roll: event.roll, table: task.table, text: result.power ? `${result.power}${talent(result.power)}` : watwNote(result.tasks) })
      }
    } else if ('pick' in event && task?.kind === 'choose') {
      tasks = rest
      log.push({ roll: null, text: `chose ${event.pick}${talent(event.pick)}` })
    }
    if (watw && talents >= watwTalentLimit) tasks = []
  }
  return { stage: 'powers', adjusted, risk: null, tasks, log, powers, added, enhanced, discarded, psp: wildPSP(powers, all, session.edition) }
}

/** Os poderes do CPsiH que servem a uma escolha livre, sem os que já se tem. */
export function wildChoices<T extends WildPower & { sources: { book: string }[] }>(task: WildTask, all: T[], known: string[]): T[] {
  if (task.kind !== 'choose') return []
  const have = new Set(known.map(powerKey))
  const listed = 'from' in task ? task.from.flatMap((name) => findWildPower(name, all) ?? []) : null
  const pool =
    listed ??
    all.filter((p) => psionicBook(p.sources) === 'CPH' && (task.tiers as string[]).includes(p.powerTier) && (!('discipline' in task) || !task.discipline || p.discipline === task.discipline))
  return pool
    .filter((p) => !have.has(powerKey(p.title)))
    .sort((a, b) => a.discipline.localeCompare(b.discipline) || a.title.localeCompare(b.title))
}

/**
 * Marcar na mão (Untutored One): as ciências e devoções das tabelas em uso, até
 * as que ele já escolheu (repetir aprimora). `slots` = quantos dos três o talento
 * ocuparia com os pré-requisitos.
 */
export function handChoices<T extends WildPower & { sources: { book: string }[] }>(all: T[], tables: WildTables, chosen: string[], progress: Pick<WildProgress, 'powers' | 'enhanced'>) {
  const taken = new Set([...progress.powers, ...progress.enhanced].map(powerKey))
  const books = tables === 'watw' ? ['CPH', 'WatW'] : ['CPH']
  const mine = new Set(chosen.map(powerKey))
  return all
    .filter((p) => books.includes(psionicBook(p.sources) ?? '') && (p.powerTier === 'Science' || p.powerTier === 'Devotion') && !taken.has(powerKey(p.title)))
    .map((power) => ({
      power,
      yours: mine.has(powerKey(power.title)),
      slots: withPrerequisites([power.title], all, [...chosen, ...progress.powers]).powers.length,
    }))
    .sort((a, b) => a.power.discipline.localeCompare(b.power.discipline) || a.power.title.localeCompare(b.power.title))
}

export const wildChoiceText = (task: WildChoice | WatwTask) => {
  if ('label' in task) return task.label
  const { discipline, tiers } = task as WildChoice
  return `Choose any ${discipline ? `${discipline.toLowerCase()} ` : ''}${tiers.map((t) => t.toLowerCase()).join(' or ')}`
}

export const wildFinished = (progress: WildProgress) => progress.stage === 'powers' && progress.tasks.length === 0

/** Marca (sem desmarcar) os poderes escolhidos que o wild talent aprimorou. */
export function markEnhanced(psi: Psionics, names: string[]): Psionics {
  const keys = new Set(names.map(powerKey))
  return { ...psi, powers: (psi.powers ?? []).map((p) => (keys.has(powerKey(p.name)) ? { ...p, enhanced: true } : p)) }
}

export function clearEnhanced(psi: Psionics): Psionics {
  return { ...psi, powers: (psi.powers ?? []).map(({ enhanced: _gone, ...p }) => p) }
}

/** O Untutored One já rolou o wild talent (ganhou algo ou aprimorou algo). */
export const untutoredRolled = (c: Pick<PlayerCharacter, 'wildTalent' | 'psionics'>) => hasWildTalent(c.wildTalent) || !!c.psionics?.powers?.some((p) => p.enhanced)

/** O que vai para o personagem quando o teste termina com poderes; null enquanto falta algo. */
export function wildGrant(session: WildSession, progress: WildProgress, levelPSP = 0): WildTalent | null {
  if (!wildFinished(progress) || progress.powers.length === 0) return null
  return { powers: progress.powers, psionicStrengthPoints: progress.psp + levelPSP, pspCurrent: null, edition: session.edition }
}

/** "00" é 100; fora de 1–100 não vale. */
export function parseRoll(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null
  const n = text.trim() === '00' ? 100 : Number(text)
  return n >= 1 && n <= 100 ? n : null
}
