// Tabelas citadas na interface (2026-12-05, pedido do usuário: "cita uma tabela
// e não oferece um link"). Aqui: achar as citações num texto, de onde vem cada
// tabela (rules.json, o texto da regra ou as tabelas de wild talent do código) e
// que linha ou coluna vale para o herói. Só funções puras.

import type { RuleTable } from '../data/rules.ts'
import type { PlayerCharacter } from '../types/library.ts'
import { levelOf } from './multiclass.ts'
import { matchRace } from './raceKit.ts'
import { allClasses } from './multiclass.ts'
import { classGroup } from './rules.ts'
import { wildChoiceText, wildDevotions, wildSciences, type WildRow } from './wildTalent.ts'
import { watwDevotions, watwDisciplines, watwSciences, watwTitles, type WatwTableID } from './wildTalentWatW.ts'

export type TableBook = 'PHB' | 'CPsiH' | 'DoD' | 'WatW'

export interface TableCitation {
  book: TableBook
  /** Números das tabelas citadas ("10", "12"; no Will and the Way, "I"). */
  tables: string[]
}

export type TextPart = string | (TableCitation & { text: string })

const roman: WatwTableID[] = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const citation = /(PHB|CPsiH|CPH|Domains of Dread,|WatW)\s+Tables?\s+(\d+|[IV]+\b)(?:\s*(–|-|and)\s*(\d+|[IV]+\b))?/g

const books: Record<string, TableBook> = { PHB: 'PHB', CPsiH: 'CPsiH', CPH: 'CPsiH', 'Domains of Dread,': 'DoD', WatW: 'WatW' }

function span(book: TableBook, from: string, joiner: string | undefined, to: string | undefined): string[] {
  if (!to) return [from]
  if (joiner === 'and') return [from, to]
  const list = book === 'WatW' ? (roman as string[]) : Array.from({ length: 200 }, (_, i) => String(i + 1))
  const [a, b] = [list.indexOf(from), list.indexOf(to)]
  return a >= 0 && b > a ? list.slice(a, b + 1) : [from, to]
}

/** O texto em pedaços: o comum e as citações de tabela que o app sabe abrir. */
export function splitCitations(text: string): TextPart[] {
  const parts: TextPart[] = []
  let at = 0
  for (const m of text.matchAll(citation)) {
    const book = books[m[1]]
    const tables = span(book, m[2], m[3], m[4])
    if (!tables.some((n) => hasTable(book, n))) continue
    if (m.index > at) parts.push(text.slice(at, m.index))
    parts.push({ text: m[0], book, tables })
    at = m.index + m[0].length
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}

export type TableSource =
  /** Tabela estruturada da regra, pelo número ou pelo título. */
  | { kind: 'rule'; ruleID: string; match: (t: RuleTable) => boolean }
  /** Tabela escrita no texto da regra ("**Table 4: …**"). */
  | { kind: 'text'; ruleID: string; title: RegExp }
  /** As mesmas tabelas com que o app rola o wild talent. */
  | { kind: 'wild'; ruleID: string; table: 12 | 13 | WatwTableID }

const numbered = (ruleID: string, n: string): TableSource => ({ kind: 'rule', ruleID, match: (t) => t.tableNumber === `Table ${n}` })
const titled = (ruleID: string, title: RegExp): TableSource => ({ kind: 'rule', ruleID, match: (t) => title.test(t.title) })
const watwRule = 'watw_ch09_appendix_c_revised_wild_talent_tables'

const sources: Record<TableBook, Record<string, TableSource[]>> = {
  PHB: {
    4: [numbered('phb_ch01_intelligence', '4')],
    7: [numbered('phb_ch02_character_race_tables', '7')],
    10: [numbered('phb_ch02_character_race_tables', '10')],
    11: [numbered('phb_ch02_character_race_tables', '11')],
    12: [numbered('phb_ch02_character_race_tables', '12')],
    // Nos dados as duas se chamam "Table 17"; a do ranger é a 18 do livro.
    17: [titled('phb_ch03_warrior_tables', /Paladin Spell/)],
    18: [titled('phb_ch03_warrior_tables', /Ranger Spell/)],
    24: [numbered('phb_ch03_priest_tables', '24')],
    26: [numbered('phb_ch03_rogue_tables', '26')],
    27: [numbered('phb_ch03_rogue_tables', '27')],
    28: [numbered('phb_ch03_rogue_tables', '28')],
    34: [numbered('phb_ch05_proficiencies', '34')],
    37: [titled('phb_ch05_nonweapon_proficiencies_tables', /^(General|Priest|Rogue|Warrior|Wizard)$/)],
    43: [numbered('phb_ch06_starting_money', '43')],
    46: [numbered('phb_ch06_armor', '46')],
  },
  CPsiH: {
    4: [{ kind: 'text', ruleID: 'cpsih_ch01_advancement', title: /^Table 4:/ }],
    5: [{ kind: 'text', ruleID: 'cpsih_ch01_psionic_strength_points', title: /^Table 5:/ }],
    12: [{ kind: 'wild', ruleID: 'cpsih_ch01_wild_talents', table: 12 }],
    13: [{ kind: 'wild', ruleID: 'cpsih_ch01_wild_talents', table: 13 }],
  },
  DoD: {
    92: [titled('dod_ch00_anchorite', /^Anchorite Progression$/)],
    104: [numbered('dod_ch00_gypsy', '104')],
  },
  WatW: Object.fromEntries(roman.map((n) => [n, [{ kind: 'wild', ruleID: watwRule, table: n } as TableSource]])),
}

export const tableSources = (book: TableBook, n: string): TableSource[] => sources[book][n] ?? []
export const hasTable = (book: TableBook, n: string) => tableSources(book, n).length > 0

// --- Tabelas de wild talent (do código) --------------------------------------------

const two = (n: number) => (n === 100 ? '00' : String(n).padStart(2, '0'))

function ranged(rows: [number, string][], from = 1): string[][] {
  const merged: { from: number; to: number; text: string }[] = []
  for (const [to, text] of rows) {
    const last = merged[merged.length - 1]
    if (last && last.text === text) last.to = to
    else merged.push({ from: last ? last.to + 1 : from, to, text })
  }
  return merged.map((r) => [r.from === r.to ? two(r.to) : `${two(r.from)}–${two(r.to)}`, r.text])
}

const cpsihText = (result: WildRow[1]): string => {
  if (typeof result === 'string') return result
  return [
    ...(result.choose ?? []).map((c) => wildChoiceText(c)),
    ...(result.again ? [`Roll ${result.again === 2 ? 'two' : 'three'} times`] : []),
    ...(result.table13 ? ['roll on Table 13'] : []),
  ].join(', then ')
}

export function wildTable(table: 12 | 13 | WatwTableID): RuleTable {
  const build = (title: string, rows: string[][]): RuleTable => ({ tableNumber: `Table ${table}`, title: `Table ${table}: ${title}`, headers: ['d100', 'Result'], rows })
  if (table === 12 || table === 13) {
    return build(table === 12 ? 'Wild Devotions' : 'Wild Sciences', ranged((table === 12 ? wildDevotions : wildSciences).map(([to, r]) => [to, cpsihText(r)])))
  }
  if (table === 'I') return build(watwTitles.I, ranged(watwDisciplines.map(([to, id]) => [to, `Table ${id}: ${watwTitles[id]}`])))
  if (table === 'VII') {
    const rows = watwSciences.flatMap((g) => ranged([...g.rows, [g.range[1], `Choose any ${g.discipline.toLowerCase()} science`]], g.range[0]))
    return build(watwTitles.VII, [...rows, ['98–99', 'Roll once on this table, then again from Table I'], ['00', 'Roll twice on this table']])
  }
  return build(watwTitles[table], [
    ...ranged(watwDevotions[table]),
    ['88–90', 'Choose any devotion from this table'],
    ['91–94', 'Roll twice on this table'],
    ['95–98', 'Roll once on this table, then on Table I'],
    ['99–00', 'Roll once on this table, then a science of this discipline (Table VII)'],
  ])
}

// --- O que vale para o herói -------------------------------------------------------

export type TableHero = Pick<PlayerCharacter, 'race' | 'characterClass' | 'level' | 'multiClasses' | 'formerClasses' | 'abilities'>

export interface TableMarks {
  rows: number[]
  column: number | null
}

const plain = (cell: string) => cell.replace(/\*/g, '').replace(/,/g, '').trim()
const value = (text: string) => (text === '00' ? 100 : Number(text))

/** "13", "4-6", "01–07", "99–00", "18+": o número cabe nesta célula? */
export function cellCovers(cell: string, n: number): boolean {
  const text = plain(cell)
  const range = /^(\d+)\s*[-–]\s*(\d+)$/.exec(text)
  if (range) return n >= value(range[1]) && n <= value(range[2])
  const open = /^(\d+)\+$/.exec(text)
  if (open) return n >= Number(open[1])
  return /^\d+$/.test(text) && value(text) === n
}

/** O nome de raça da tabela que serve ao herói ("High Elf" lê a linha "Elf"). */
function raceIn(names: string[], race: string): number {
  const mine = (matchRace(race) ?? race).toLowerCase()
  const keys = names.map((n) => plain(n).toLowerCase())
  const exact = keys.indexOf(mine)
  return exact >= 0 ? exact : keys.findIndex((k) => k !== '' && mine.endsWith(` ${k}`))
}

const groupNames = { Warrior: ['warrior', 'fighter'], Priest: ['priest', 'cleric'], Rogue: ['rogue', 'thief'], Wizard: ['wizard'], Psionicist: ['psionicist'] }

export function tableMarks(book: TableBook, n: string, table: RuleTable, hero: TableHero | null, roll?: number): TableMarks {
  const where = (test: (row: string[]) => boolean) => table.rows.flatMap((row, i) => (test(row) ? [i] : []))
  const byNumber = (x: number) => ({ rows: where((row) => cellCovers(row[0], x)), column: null })
  const none = { rows: [], column: null }
  if (roll !== undefined) return byNumber(roll)
  if (!hero) return none
  const level = (cls: 'Paladin' | 'Ranger' | 'Psionicist') => levelOf(hero, cls) ?? hero.level
  const key = `${book} ${n}`
  switch (key) {
    case 'PHB 4':
      return byNumber(hero.abilities.intelligence)
    case 'PHB 7':
    case 'PHB 27': {
      const column = hero.race ? raceIn(table.headers, hero.race) : -1
      return { rows: [], column: column > 0 ? column : null }
    }
    case 'PHB 10':
    case 'PHB 11':
    case 'PHB 12': {
      const row = hero.race ? raceIn(table.rows.map((r) => r[0]), hero.race) : -1
      return { rows: row >= 0 ? [row] : [], column: null }
    }
    case 'PHB 17':
      return byNumber(level('Paladin'))
    case 'PHB 18':
      return byNumber(level('Ranger'))
    case 'PHB 24':
    case 'DoD 92':
    case 'DoD 104':
      return byNumber(hero.level)
    case 'PHB 28':
      return byNumber(hero.abilities.dexterity)
    case 'PHB 34':
    case 'PHB 43': {
      const mine = allClasses(hero).flatMap((k) => groupNames[classGroup(k.characterClass)])
      return { rows: where((row) => mine.includes(plain(row[0]).toLowerCase())), column: null }
    }
    case 'CPsiH 4':
      return byNumber(level('Psionicist'))
    case 'CPsiH 5':
      return byNumber(hero.abilities.wisdom)
    default:
      return none
  }
}
