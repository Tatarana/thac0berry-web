// Bloco psiônico do Psionicist (Complete Psionics Handbook, cap. 1), feito
// primeiro na web (2026-10-06). Só funções puras.
//
// - Tabela 4: disciplinas, ciências, devoções e modos de defesa por nível.
// - Tabela 5: PSPs. Base pela Sabedoria, mais os modificadores de
//   Inteligência e Constituição no 1º nível; a cada nível novo, 10 + o
//   modificador de Sabedoria. Os dados de referência só trazem a tabela para
//   atributos de 15 a 18: fora disso o máximo não é calculado (o jogador
//   escreve à mão).
// - Tabela 3 (XP individual): 10 XP por PSP gasto para superar um inimigo ou
//   problema. Decisão do usuário: registrar só os PSPs gastos e sugerir sempre
//   essa taxa (evitar combate vale 15/PSP e uso sem importância 0, a critério
//   do mestre).

import type { PlayerCharacter, PsionicPowerEntry, PsionicUse, Psionics } from '../types/library.ts'
import { hasClass, levelOf, type ClassChoice } from './multiclass.ts'
import { psiWarriorDisciplines, psiWarriorPowerRows, psiWarriorPSPBase } from './psiWarrior.ts'
import { editionPrerequisites, type PsionicEdition } from './psionicEditions.ts'

export const disciplines = ['Clairsentience', 'Psychokinesis', 'Psychometabolism', 'Psychoportation', 'Telepathy', 'Metapsionics'] as const

/** Os cinco modos de defesa (todos da Telepatia; não contam no limite de poderes). */
export const defenseModes = ['Mind Blank', 'Thought Shield', 'Mental Barrier', 'Tower of Iron Will', 'Intellect Fortress'] as const

/** Tabela 4, linhas 1 a 20: [disciplinas, ciências, devoções, modos de defesa]. */
export const progressionRows: [number, number, number, number][] = [
  [1, 1, 3, 1], [2, 1, 5, 1], [2, 2, 7, 2], [2, 2, 9, 2], [2, 3, 10, 3],
  [3, 3, 11, 3], [3, 4, 12, 4], [3, 4, 13, 4], [3, 5, 14, 5], [4, 5, 15, 5],
  [4, 6, 16, 5], [4, 6, 17, 5], [4, 7, 18, 5], [5, 7, 19, 5], [5, 8, 20, 5],
  [5, 8, 21, 5], [5, 9, 22, 5], [6, 9, 23, 5], [6, 10, 24, 5], [6, 10, 25, 5],
]

export interface Progression {
  disciplines: number
  sciences: number
  devotions: number
  defenseModes: number
}

// --- As classes com bloco psiônico: Psionicist (CPsiH) e Psi Warrior (HomeBrew) ---

export type PsionicClass = 'Psionicist' | 'Psi Warrior'

/** A classe que dá o bloco psiônico, com o nível dela; null = nenhuma. */
export function psionicClassOf(c: ClassChoice): { characterClass: PsionicClass; level: number } | null {
  for (const characterClass of ['Psionicist', 'Psi Warrior'] as const) {
    const level = levelOf(c, characterClass)
    if (level !== null) return { characterClass, level }
  }
  return null
}

/** Tem a aba Psionics (e PSPs de classe). */
export const hasPsionics = (c: ClassChoice) => psionicClassOf(c) !== null

/** O nível que conta para os poderes e PSPs (o do personagem, sem classe psiônica). */
export const psionicLevel = (c: ClassChoice) => psionicClassOf(c)?.level ?? c.level

/** O bloco psiônico segue as regras do Psi Warrior. */
export const isPsiWarrior = (c: ClassChoice) => psionicClassOf(c)?.characterClass === 'Psi Warrior'

/** PSPs por nível antes do modificador de Sabedoria. */
export const pspBasePerLevel = (characterClass: PsionicClass | undefined) => (characterClass === 'Psi Warrior' ? psiWarriorPSPBase : 10)

/** Tabela 4 (acima do 20º, vale a linha do 20º); com o contexto do Psi Warrior, a tabela dele. */
export function progression(level: number, context: LearnContext = {}): Progression {
  if (context.psiWarrior) {
    const [devotions, sciences] = psiWarriorPowerRows[Math.max(1, Math.min(level, 20)) - 1]
    return { disciplines: psiWarriorDisciplines.length, sciences, devotions, defenseModes: 0 }
  }
  const [d, s, v, m] = progressionRows[Math.max(1, Math.min(level, 20)) - 1]
  return { disciplines: d, sciences: s, devotions: v, defenseModes: m }
}

/** Tabela 5: base pela Sabedoria (15 a 18). */
export const baseByWisdom: Record<number, number> = { 15: 20, 16: 22, 17: 24, 18: 26 }

/** Tabela 5: modificador (15 a 18); abaixo de 15 não há modificador. */
function abilityModifier(score: number): number | null {
  if (score < 15) return 0
  return ({ 15: 0, 16: 1, 17: 2, 18: 3 } as Record<number, number>)[score] ?? null
}

/**
 * PSPs máximos pela Tabela 5, ou null quando a tabela não cobre os atributos
 * (Sabedoria fora de 15–18, ou Inteligência/Constituição acima de 18).
 */
export function pspMaximum(level: number, abilities: { wisdom: number; intelligence: number; constitution: number }, perLevel = 10): number | null {
  const base = baseByWisdom[abilities.wisdom]
  const wis = abilityModifier(abilities.wisdom)
  const int = abilityModifier(abilities.intelligence)
  const con = abilityModifier(abilities.constitution)
  if (base === undefined || wis === null || int === null || con === null) return null
  return base + int + con + Math.max(0, level - 1) * (perLevel + wis)
}

/** Tabela 5: PSPs ganhos a cada nível (10 + modificador de Sabedoria), ou null fora de 15–18. */
export function pspPerLevel(wisdom: number, perLevel = 10): number | null {
  const wis = abilityModifier(wisdom)
  return baseByWisdom[wisdom] === undefined || wis === null ? null : perLevel + wis
}

/**
 * Mudança de nível (bug de 2026-12-04): os PSPs gravados (os atuais, depois do
 * primeiro gasto, e o máximo escrito à mão) ganham ou perdem o mesmo que o
 * máximo pela Tabela 5. Não corta em zero: o campo Level grava a cada tecla
 * (de "9" para "10" passa por "1"), e um corte no meio perderia o valor; quem
 * mostra é que corta.
 */
export function followPSPLevel(p: Psionics, from: number, to: number, wisdom: number, perLevel = 10): Psionics {
  const gain = pspPerLevel(wisdom, perLevel)
  const delta = gain === null ? 0 : (Math.max(1, to) - Math.max(1, from)) * gain
  if (delta === 0) return p
  const shift = (v: number | null | undefined) => (v == null ? v : v + delta)
  return { ...p, pspMaxOverride: shift(p.pspMaxOverride), pspCurrent: shift(p.pspCurrent) }
}

// --- Kits Untutored One (Dragon Magazine #194; 2026-12-04) e Tribal Psionicist
// (The Will and the Way; 2026-12-11) -------------------------------------------------
// Não ganham modos de defesa (aprendem-nos como poderes de Telepatia, ocupando vaga)
// e ganham um wild talent ao acaso, fora dos limites, com os PSPs dele somados. O
// Tribal Psionicist começa com Mind Blank, que não ocupa vaga.

export const untutoredKit = 'Untutored One'
export const tribalKit = 'Tribal Psionicist'
const untaughtKits = [untutoredKit, tribalKit]

type KitCharacter = Pick<PlayerCharacter, 'kit' | 'characterClass' | 'level' | 'multiClasses' | 'formerClasses'>

/** Psionicist de kit "sem escola" (Untutored One ou Tribal Psionicist). */
export const isUntutored = (c: KitCharacter) => !!c.kit && untaughtKits.includes(c.kit) && hasClass(c, 'Psionicist')

/** O nome do kit sem escola, para a tela ('Untutored One' fora deles). */
export const untaughtKitName = (c: Pick<PlayerCharacter, 'kit'>) => (c.kit && untaughtKits.includes(c.kit) ? c.kit : untutoredKit)

/** O modo de defesa que o kit dá de graça (Tribal Psionicist: Mind Blank). */
export const freeDefenseOf = (c: KitCharacter) => (c.kit === tribalKit && hasClass(c, 'Psionicist') ? 'Mind Blank' : null)

/** Os PSPs que o wild talent soma ao poço do Untutored One. */
export const untutoredBonus = (c: KitCharacter & Pick<PlayerCharacter, 'wildTalent'>) => (isUntutored(c) ? Math.max(0, c.wildTalent?.psionicStrengthPoints ?? 0) : 0)

/** O máximo calculado: Tabela 5 mais o wild talent do Untutored One; null fora da tabela. */
export function psionicMaximum(c: KitCharacter & Pick<PlayerCharacter, 'wildTalent' | 'abilities'>, level: number): number | null {
  const base = pspMaximum(level, c.abilities, pspBasePerLevel(psionicClassOf(c)?.characterClass))
  return base === null ? null : base + untutoredBonus(c)
}

/** Como o personagem aprende: o Untutored One conta os modos de defesa e já sabe os poderes do wild talent. */
export interface LearnContext {
  /** Psi Warrior (HomeBrew): lista própria, 4 disciplinas abertas, sem primária, pré-requisitos nem modos de defesa. */
  psiWarrior?: boolean
  untutored?: boolean
  /** O nome do kit, para a tela. */
  kitName?: string
  /** Modo de defesa de graça, fora das vagas (Tribal Psionicist: Mind Blank). */
  freeDefense?: string
  /** Nomes dos poderes de wild talent (não contam nos limites, nem se esquecem). */
  wild?: string[]
}

export const learnContext = (c: KitCharacter & Pick<PlayerCharacter, 'wildTalent'>): LearnContext =>
  isPsiWarrior(c) ? { psiWarrior: true } : isUntutored(c) ? { untutored: true, kitName: untaughtKitName(c), wild: c.wildTalent?.powers ?? [], ...(freeDefenseOf(c) ? { freeDefense: freeDefenseOf(c)! } : {}) } : {}

/** As disciplinas abertas ao personagem: as que assumiu, ou as quatro do Psi Warrior. */
export const openDisciplines = (psi: Pick<Psionics, 'disciplines'>, context: LearnContext = {}): string[] => (context.psiWarrior ? [...psiWarriorDisciplines] : (psi.disciplines ?? []))

/** Os modos de defesa como poderes de Telepatia (Tower of Iron Will é ciência). */
const modeEntry = (name: string): PsionicPowerEntry => ({
  id: name,
  name,
  discipline: 'Telepathy',
  tier: powerKey(name) === powerKey('Tower of Iron Will') ? 'Science' : 'Devotion',
})

/** O que ocupa vaga de ciência ou devoção. */
export function countedPowers(psi: Pick<Psionics, 'powers' | 'defenseModes'>, context: LearnContext = {}): PsionicPowerEntry[] {
  const free = context.freeDefense ? powerKey(context.freeDefense) : null
  const modes = context.untutored ? (psi.defenseModes ?? []).filter((m) => powerKey(m) !== free).map(modeEntry) : []
  return [...(psi.powers ?? []), ...modes]
}

/** Máximo valendo: o escrito à mão, senão o calculado. */
export function pspMax(p: Pick<Psionics, 'pspMaxOverride'> | null | undefined, calculated: number | null): number | null {
  return p?.pspMaxOverride ?? calculated
}

/** Contagem de ciências e devoções conhecidas. */
export function powerCounts(powers: PsionicPowerEntry[]): { sciences: number; devotions: number } {
  return {
    sciences: powers.filter((p) => p.tier === 'Science').length,
    devotions: powers.filter((p) => p.tier !== 'Science').length,
  }
}

/** Primeiro número de um custo do compêndio ("8+4/round" → 8); null se não houver. */
export function initialCost(text: string | null | undefined): number | null {
  const match = (text ?? '').match(/\d+/)
  return match ? Number(match[0]) : null
}

/** O power score de um poder no compêndio ("Int -3", atributo e modificador). */
export interface PowerScoreSource {
  raw: string
  baseAbility: string
  modifier: number
}

/**
 * Power score do personagem: o atributo base mais o modificador do poder (o
 * número a tirar ou menos no d20). O modificador vem do texto ("Wis -3",
 * "Cha –2") quando ele tem um, porque o campo numérico dos dados pode estar
 * errado; senão, do campo. null se o atributo não for um dos seis.
 */
export function powerScoreFor(score: PowerScoreSource, abilities: Record<string, number>): { value: number; label: string } | null {
  const key = score.baseAbility.trim().toLowerCase()
  const base = abilities[key]
  if (typeof base !== 'number') return null
  const fromText = /([+\-–−])\s*(\d+)/.exec(score.raw)
  const modifier = fromText ? (fromText[1] === '+' ? 1 : -1) * Number(fromText[2]) : score.modifier
  const short = score.baseAbility.slice(0, 3)
  return { value: base + modifier, label: modifier === 0 ? short : `${short} ${modifier > 0 ? '+' : '−'}${Math.abs(modifier)}` }
}

/** Alcance curto para a lista ("special (50 yards - Revised)" → "special"); o completo fica no tooltip. */
export const shortRange = (range: string) => {
  const short = range.replace(/\s*\(.*\)\s*$/, '').trim() || range
  // "Touch" e "touch" vêm dos dados: na ficha, tudo em minúscula.
  return short.charAt(0).toLowerCase() + short.slice(1)
}

/**
 * XP sugerido dos usos de uma sessão (Tabela 3): 10 XP por PSP para superar um
 * problema, 15 XP por PSP quando o uso evitou combate. `psp` é o total;
 * `avoided`, a parte que evitou combate.
 */
export function psionicXP(uses: Pick<PsionicUse, 'psp' | 'avoidedCombat'>[]): { psp: number; avoided: number; xp: number } {
  const spent = (list: typeof uses) => list.reduce((sum, u) => sum + Math.max(0, u.psp), 0)
  const psp = spent(uses)
  const avoided = spent(uses.filter((u) => u.avoidedCombat))
  return { psp, avoided, xp: (psp - avoided) * 10 + avoided * 15 }
}

// --- Tabelas de referência (página 4 da ficha), conferidas com o CPsiH no rules.json ---

/** Tabela 3: prêmios de XP individuais. */
export const classAwardRows: [string, string][] = [
  ['Psionic power used to overcome foe or problem', '10 XP/PSP'],
  ['Psionic power used to avoid combat', '15 XP/PSP'],
  ['Defeat psionic opponent', '100 XP/level or hit dice'],
  ['Create psionic item', '500 XP x level'],
]

/** Tabela 6: PSPs recuperados por atividade física. */
export const recoveryRows: [string, string][] = [
  ['Hard exertion*', 'none'],
  ['Walking, riding', '3/hour (1 every 2 turns)'],
  ['Sitting, resting, reading', '6/hour (1/turn)'],
  ['Rejuvenating**, sleeping', '12/hour (2/turn)'],
]

/** Tabela 9: redução do power score por armadura. */
export const armorPenaltyRows: [string, number][] = [
  ['Padded, leather, studded leather, hide', 0],
  ['Brigandine, ring, scale, splint mail', -1],
  ['Chain, banded mail', -2],
  ['Plate mail', -3],
  ['Field plate', -5],
  ['Full plate', -7],
]

/** Tabela 14: colunas (modos de defesa, na ordem do livro). */
export const defenseModeColumns = ['Mind Blank', 'Thought Shield', 'Mental Barrier', 'Intellect Fortress', 'Tower of Iron Will'] as const

/** Tabela 14: modificador do power score do atacante, ataque × defesa. */
export const attackVsDefenseRows: [string, number[]][] = [
  ['Mind Thrust', [5, -2, -4, -4, -5]],
  ['Ego Whip', [5, 0, -3, -4, -3]],
  ['Id Insinuation', [-3, 2, 4, -1, -3]],
  ['Psychic Crush', [1, -3, -1, -3, -4]],
  ['Psionic Blast', [2, 3, 0, -1, -2]],
]

// --- Escolha de poderes no The Forge (CPH, cap. 1: "two simple rules") ---
//
// 1. Numa disciplina, as devoções conhecidas são pelo menos o dobro das ciências.
// 2. A primeira disciplina é a primária: nenhuma outra pode ter tantas ciências
//    (ou devoções) quanto ela tem.
// Mais os limites da Tabela 4 e os pré-requisitos de cada poder (outro poder,
// ou um nível mínimo). Os modos de defesa não contam como poderes.

/** Bloco psiônico vazio (a ficha e o Forge o criam do mesmo jeito). */
export const emptyPsionics = (): Psionics => ({ pspMaxOverride: null, pspCurrent: null, primaryDiscipline: null, disciplines: [], powers: [], defenseModes: [], uses: [] })

/** Chave de comparação de um poder pelo nome ("Teleport (Psionic)" → "teleport"). */
export const powerKey = (title: string) =>
  title
    .toLowerCase()
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export type PowerPrerequisite = { kind: 'level'; level: number } | { kind: 'power'; key: string; text: string }

/**
 * Pré-requisitos do compêndio, limpos: "Contact\n(None - Revised)" vira
 * "Contact"; "Clairvoyance, detection, 10th level" e "Mindlink & Contact"
 * viram vários; "None" some. Uma alternativa ("Empower or valuable gem") não
 * se cobra: o jogador escolhe.
 */
export function powerPrerequisites(list: string[]): PowerPrerequisite[] {
  const out: PowerPrerequisite[] = []
  for (const item of list) {
    const first = item.split('\n')[0].replace(/\(.*?\)/g, '')
    for (const raw of first.split(/,|&|\band\b/i)) {
      const text = raw.trim().replace(/\.$/, '')
      if (!text || /^(none|na|-)$/i.test(text) || /\bor\b/i.test(text)) continue
      const level = /(\d+)(?:st|nd|rd|th)\s*level/i.exec(text)
      out.push(level ? { kind: 'level', level: Number(level[1]) } : { kind: 'power', key: powerKey(text), text })
    }
  }
  return out
}

export type PowerTierFilter = 'all' | 'sciences' | 'devotions'

/** O filtro do Forge por tipo de poder (os modos de defesa são devoções). */
export const passesTierFilter = (p: Pick<PowerChoice, 'science'>, filter: PowerTierFilter) =>
  filter === 'all' || (filter === 'sciences') === p.science

export type PsionicBook = 'CPH' | 'WatW' | 'Dragon' | 'HomeBrew'

/**
 * De que livro o poder vem, para o filtro do Forge. Os do Dragon Kings
 * (Psionic Enhancements, do 21º nível em diante) ficam de fora: null.
 */
export function psionicBook(sources: { book: string }[]): PsionicBook | null {
  const names = sources.map((s) => s.book)
  if (names.some((n) => n.includes('Complete Psionics'))) return 'CPH'
  if (names.includes('HomeBrew')) return 'HomeBrew'
  if (names.length === 1 && names[0] === 'The Will and the Way') return 'WatW'
  if (names.length > 0 && names.every((n) => n.startsWith('Dragon Magazine'))) return 'Dragon'
  return null
}

/** O poder é um dos cinco modos de defesa (vão para `defenseModes`, não para `powers`). */
export const isDefenseMode = (title: string) => defenseModes.some((m) => powerKey(m) === powerKey(title))

/** O que o Forge precisa de um poder para julgar e desenhar. */
export interface PowerChoice {
  id: string
  title: string
  key: string
  /** Disciplina, ou "Defense" para os modos de defesa. */
  discipline: string
  science: boolean
  prerequisites: PowerPrerequisite[]
}

export function powerChoice(
  p: { id: string; title: string; discipline: string; powerTier: string; parameters: { prerequisites: string[] } },
  edition: PsionicEdition = 'original',
): PowerChoice {
  return {
    id: p.id,
    title: p.title,
    key: powerKey(p.title),
    discipline: isDefenseMode(p.title) ? 'Defense' : p.discipline,
    science: p.powerTier === 'Science',
    prerequisites: powerPrerequisites(editionPrerequisites(p.parameters.prerequisites, edition)),
  }
}

export interface LearnVerdict {
  ok: boolean
  action: 'learn' | 'forget'
  reason?: string
}

type TierCount = { sciences: number; devotions: number }

/** Ciências e devoções conhecidas em cada disciplina. */
export function disciplineCounts(powers: PsionicPowerEntry[]): Record<string, TierCount> {
  const out: Record<string, TierCount> = {}
  for (const d of disciplines) out[d] = { sciences: 0, devotions: 0 }
  for (const p of powers) {
    const d = p.discipline ?? ''
    out[d] ??= { sciences: 0, devotions: 0 }
    if (p.tier === 'Science') out[d].sciences++
    else out[d].devotions++
  }
  return out
}

/**
 * A ficha grava disciplina e tipo no poder aprendido; quando a base é corrigida
 * (ex.: Fate Link, de Clairsentience para Telepathy), o poder gravado acompanha.
 * Só os ligados à base (powerID): os escritos à mão ficam como estão. Sem
 * nada a mudar, devolve o mesmo bloco.
 */
export function syncPowerEntries(psi: Psionics, base: { id: string; discipline: string; powerTier: string }[]): Psionics {
  const byID = new Map(base.map((p) => [p.id, p]))
  let changed = false
  const powers = (psi.powers ?? []).map((k) => {
    const data = k.powerID ? byID.get(k.powerID) : undefined
    if (!data || (data.discipline === k.discipline && data.powerTier === k.tier)) return k
    changed = true
    return { ...k, discipline: data.discipline, tier: data.powerTier }
  })
  return changed ? { ...psi, powers } : psi
}

/** Disciplinas de poderes que ocupam vaga e o personagem não assumiu (o wild talent fica à parte). */
export function untakenDisciplines(psi: Psionics, context: LearnContext = {}): string[] {
  const taken = new Set(openDisciplines(psi, context))
  const used = new Set(countedPowers(psi, context).map((k) => k.discipline))
  return disciplines.filter((d) => used.has(d) && !taken.has(d))
}

/** Os poderes (e modos de defesa) já conhecidos, pela chave do nome. */
export function knownPowerKeys(psi: Psionics): Set<string> {
  return new Set([...(psi.powers ?? []).map((k) => powerKey(k.name)), ...(psi.defenseModes ?? []).map(powerKey)])
}

/**
 * Pode aprender (ou esquecer) este poder agora? `all` são os poderes do
 * compêndio, para achar os pré-requisitos e quem depende deste.
 */
export function learnVerdict(power: PowerChoice, level: number, psi: Psionics, all: PowerChoice[], context: LearnContext = {}): LearnVerdict {
  const prog = progression(level, context)
  const known = countedPowers(psi, context)
  // Psi Warrior: só as vagas do nível contam.
  if (context.psiWarrior) {
    if (knownPowerKeys(psi).has(power.key)) return { ok: true, action: 'forget' }
    const held = powerCounts(known)
    if (power.science ? held.sciences < prog.sciences : held.devotions < prog.devotions) return { ok: true, action: 'learn' }
    const limit = power.science ? prog.sciences : prog.devotions
    return { ok: false, action: 'learn', reason: limit === 0 ? 'Psi warriors learn their first science at level 3.' : `No ${power.science ? 'science' : 'devotion'} left at level ${level} (you hold ${limit}).` }
  }
  const modes = psi.defenseModes ?? []
  const mine = knownPowerKeys(psi)
  const wild = new Set((context.wild ?? []).map(powerKey))
  if (wild.has(power.key) && !mine.has(power.key)) return { ok: false, action: 'forget', reason: 'Your wild talent: it came on its own, and it stays.' }
  const knownKeys = new Set([...mine, ...wild])
  // Sem escola, o modo de defesa é um poder de Telepatia como outro qualquer (menos o de graça).
  const free = !!context.freeDefense && power.key === powerKey(context.freeDefense)
  const branch = context.untutored && power.discipline === 'Defense' && !free ? 'Telepathy' : power.discipline
  const counts = disciplineCounts(known)
  const total = powerCounts(known)
  const primary = psi.primaryDiscipline ?? null
  const none: TierCount = { sciences: 0, devotions: 0 }
  const tier = (science: boolean) => (science ? 'sciences' : 'devotions')

  if (free && knownKeys.has(power.key)) return { ok: false, action: 'forget', reason: `You start with ${power.title}: it takes no slot.` }
  if (knownKeys.has(power.key)) {
    const needers = all.filter((q) => mine.has(q.key) && q.prerequisites.some((r) => r.kind === 'power' && r.key === power.key))
    if (needers.length > 0) return { ok: false, action: 'forget', reason: `Needed by ${needers.map((q) => q.title).join(', ')} — forget that first.` }
    if (branch !== 'Defense') {
      const own = counts[branch] ?? none
      if (!power.science && own.devotions - 1 < 2 * own.sciences) {
        return { ok: false, action: 'forget', reason: `That would leave fewer than twice as many devotions as sciences in ${branch}.` }
      }
      if (branch === primary) {
        const left = own[tier(power.science)] - 1
        const clash = disciplines.find((d) => d !== primary && counts[d][tier(power.science)] > 0 && counts[d][tier(power.science)] >= left)
        if (clash) return { ok: false, action: 'forget', reason: `Your primary discipline must stay ahead of ${clash}.` }
      }
    }
    return { ok: true, action: 'forget' }
  }

  if (free) return { ok: true, action: 'learn' }
  if (branch === 'Defense') {
    if (modes.length < prog.defenseModes) return { ok: true, action: 'learn' }
    return { ok: false, action: 'learn', reason: `All ${prog.defenseModes} defense mode slot${prog.defenseModes > 1 ? 's are' : ' is'} used at level ${level}.` }
  }
  if (!(psi.disciplines ?? []).includes(branch)) return { ok: false, action: 'learn', reason: `Take up ${branch} first — tap the heart of the map.` }
  for (const r of power.prerequisites) {
    if (r.kind === 'level') {
      if (level < r.level) return { ok: false, action: 'learn', reason: `Requires level ${r.level}.` }
      continue
    }
    const q = all.find((x) => x.key === r.key)
    if (q && !knownKeys.has(q.key)) return { ok: false, action: 'learn', reason: `Learn ${q.title} first.` }
  }
  const own = counts[branch] ?? none
  if (power.science) {
    if (total.sciences >= prog.sciences) return { ok: false, action: 'learn', reason: `No science left at level ${level} (you hold ${prog.sciences}).` }
    const needed = 2 * (own.sciences + 1)
    if (own.devotions < needed) return { ok: false, action: 'learn', reason: `Needs ${needed} devotions in ${branch} first — twice as many devotions as sciences.` }
  } else if (total.devotions >= prog.devotions) {
    return { ok: false, action: 'learn', reason: `No devotion left at level ${level} (you hold ${prog.devotions}).` }
  }
  if (primary && branch !== primary) {
    const limit = (counts[primary] ?? none)[tier(power.science)]
    if (own[tier(power.science)] + 1 >= limit) {
      return { ok: false, action: 'learn', reason: `No other discipline may match your primary, ${primary} (${limit} ${tier(power.science)}).` }
    }
  }
  return { ok: true, action: 'learn' }
}

/** Aprende ou esquece (sem julgar: chame learnVerdict antes). */
export function togglePower(psi: Psionics, power: PowerChoice, tier: string, newID: () => string) {
  if (power.discipline === 'Defense') {
    const list = psi.defenseModes ?? []
    const has = list.some((m) => powerKey(m) === power.key)
    const name = defenseModes.find((m) => powerKey(m) === power.key) ?? power.title
    const next = has ? list.filter((m) => powerKey(m) !== power.key) : [...list, name]
    psi.defenseModes = defenseModes.filter((m) => next.includes(m))
    return
  }
  const list = psi.powers ?? []
  const mine = list.find((k) => k.powerID === power.id || powerKey(k.name) === power.key)
  psi.powers = mine ? list.filter((k) => k !== mine) : [...list, { id: newID(), powerID: power.id, name: power.title, discipline: power.discipline, tier }]
}

export type DisciplineAction = { kind: 'take'; primary: boolean } | { kind: 'release' } | { kind: 'locked'; label: string }

/** O que o núcleo da disciplina oferece: assumir, liberar ou nada (com o motivo). */
export function disciplineAction(d: string, level: number, psi: Psionics, context: LearnContext = {}): DisciplineAction {
  if (context.psiWarrior) return { kind: 'locked', label: 'Open to psi warriors' }
  const taken = psi.disciplines ?? []
  const isPrimary = psi.primaryDiscipline === d
  if (taken.includes(d)) {
    const used = countedPowers(psi, context).some((k) => k.discipline === d)
    if (used || (isPrimary && taken.length > 1)) return { kind: 'locked', label: isPrimary ? 'Primary discipline' : 'Discipline taken' }
    return { kind: 'release' }
  }
  if (taken.length >= progression(level).disciplines) return { kind: 'locked', label: `No discipline left at level ${level}` }
  return { kind: 'take', primary: taken.length === 0 }
}

/** Assume a disciplina (a primeira vira a primária) ou a libera. */
export function toggleDiscipline(psi: Psionics, d: string) {
  const set = new Set(psi.disciplines ?? [])
  if (set.has(d)) {
    set.delete(d)
    if (psi.primaryDiscipline === d) psi.primaryDiscipline = null
  } else {
    set.add(d)
    psi.primaryDiscipline ??= d
  }
  psi.disciplines = disciplines.filter((k) => set.has(k))
}
