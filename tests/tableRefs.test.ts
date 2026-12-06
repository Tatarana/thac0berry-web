import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import type { RuleEntry } from '../src/data/rules.ts'
import { parseRuleContent } from '../src/rules/ruleContent.ts'
import { cellCovers, splitCitations, tableMarks, tableSources, wildTable, type TableBook, type TableHero } from '../src/rules/tableRefs.ts'

const cited = (text: string) => splitCitations(text).flatMap((p) => (typeof p === 'string' ? [] : [`${p.book} ${p.tables.join(',')}`]))

test('citações no texto: faixa, par, os nomes dos livros; o que não se sabe abrir fica texto', () => {
  assert.deepEqual(cited('Your slots (PHB Table 34); other groups (PHB Table 37).'), ['PHB 34', 'PHB 37'])
  assert.deepEqual(cited('(PHB Tables 10–12; the Planewalker)'), ['PHB 10,11,12'])
  assert.deepEqual(cited('(Domains of Dread,  Table 92) and CPH Table 4'), ['DoD 92', 'CPsiH 4'])
  assert.deepEqual(cited('WatW Table I for the discipline'), ['WatW I'])
  assert.deepEqual(cited('PHB Table 999 and Table 3'), [])
  assert.equal(splitCitations('plain').join(''), 'plain')
})

test('faixas das células', () => {
  assert.ok(cellCovers('4-6', 5))
  assert.ok(cellCovers('99–00', 100))
  assert.ok(cellCovers('00', 100))
  assert.ok(cellCovers('13*', 13))
  assert.ok(!cellCovers('4-6', 7))
  assert.ok(!cellCovers('Dwarf', 7))
})

test('as tabelas de wild talent cobrem o d100 inteiro, sem buracos', () => {
  for (const id of [12, 13, 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const) {
    const table = wildTable(id)
    for (let roll = 1; roll <= 100; roll++) assert.equal(table.rows.filter((r) => cellCovers(r[0], roll)).length, 1, `${id}: ${roll}`)
  }
})

test('cada tabela citada existe nos dados e marca a linha do herói', () => {
  const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
  const rules = JSON.parse(readFileSync(join(source, 'rules.json'), 'utf8')) as RuleEntry[]
  const find = (book: TableBook, n: string) =>
    tableSources(book, n).flatMap((s) => {
      if (s.kind === 'wild') return [wildTable(s.table)]
      const rule = rules.find((r) => r.id === s.ruleID)!
      return s.kind === 'rule' ? rule.tables.filter(s.match) : parseRuleContent(rule.content, rule.tables).flatMap((b) => (b.kind === 'table' && s.title.test(b.table.title) ? [b.table] : []))
    })
  const cites: [TableBook, string[]][] = [['PHB', ['4', '7', '10', '11', '12', '17', '18', '24', '26', '27', '28', '34', '37', '43', '46']], ['CPsiH', ['4', '5', '12', '13']], ['DoD', ['92', '104']]]
  for (const [book, numbers] of cites) for (const n of numbers) assert.ok(find(book, n).length > 0, `${book} ${n}`)

  const hero = { race: 'High Elf', characterClass: 'Mage', level: 5, multiClasses: null, formerClasses: null, abilities: { intelligence: 17, wisdom: 16, dexterity: 12 } } as unknown as TableHero
  const marked = (book: TableBook, n: string) => {
    const table = find(book, n)[0]
    const m = tableMarks(book, n, table, hero)
    return m.column !== null ? table.headers[m.column] : m.rows.map((i) => table.rows[i][0]).join()
  }
  assert.equal(marked('PHB', '4'), '17')
  assert.equal(marked('PHB', '7'), 'Elf')
  assert.equal(marked('PHB', '11'), 'Elf')
  assert.equal(marked('PHB', '28'), '12')
  assert.equal(marked('PHB', '34'), 'Wizard')
  assert.equal(marked('PHB', '24'), '5')
  assert.equal(marked('CPsiH', '4'), '5')
  assert.equal(marked('CPsiH', '5'), '16')
  assert.equal(marked('DoD', '104'), '4-6')
})

test('ficha e combate: citação sem o livro, e as linhas que valem para o herói', () => {
  const parts = (text: string) => splitCitations(text, 'DMG').flatMap((p) => (typeof p === 'string' ? [] : [`${p.book} ${p.tables.join(',')}`]))
  assert.deepEqual(parts('first morale check gets −2 (Table 50); DMG Tables 49 and 50'), ['DMG 50', 'DMG 49,50'])
  assert.deepEqual(cited('(CBH, Table 13); CPsiH Tables 5 & 6; PHB Table 27/33'), ['CBH 13', 'CPsiH 5,6', 'PHB 27,33'])

  const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
  const rules = JSON.parse(readFileSync(join(source, 'rules.json'), 'utf8')) as RuleEntry[]
  const find = (book: TableBook, n: string) =>
    tableSources(book, n).flatMap((s) => {
      if (s.kind === 'wild') return [wildTable(s.table)]
      const rule = rules.find((r) => r.id === s.ruleID)!
      return s.kind === 'rule' ? rule.tables.filter(s.match) : parseRuleContent(rule.content, rule.tables).flatMap((b) => (b.kind === 'table' && s.title.test(b.table.title) ? [b.table] : []))
    })
  const cites: [TableBook, string[]][] = [['PHB', ['1', '2', '3', '5', '6', '17', '18', '21', '33', '53', '60']], ['DMG', ['34', '46', '49', '50', '57', '58', '59']], ['CPsiH', ['1', '3', '6', '7', '8', '9', '14']], ['CBH', ['13']], ['CNH', ['2', '3']], ['DoD', ['68']]]
  for (const [book, numbers] of cites) for (const n of numbers) assert.equal(find(book, n).length, 1, `${book} ${n}`)

  const hero = { race: 'Dwarf', characterClass: 'Fighter', level: 5, multiClasses: null, formerClasses: null, abilities: { strength: 18, exceptionalStrength: 60, dexterity: 15, constitution: 16, wisdom: 10, charisma: 8 } } as unknown as TableHero
  const marked = (book: TableBook, n: string, who: TableHero = hero) => {
    const table = find(book, n)[0]
    const m = tableMarks(book, n, table, who)
    return [m.rows.map((i) => `${table.rows[i][0]} ${table.rows[i][1]}`).join(), m.column === null ? '' : table.headers[m.column]].join('|')
  }
  assert.match(marked('PHB', '1'), /^18\/51-75 /)
  assert.match(marked('PHB', '6'), /^8 /)
  assert.equal(marked('PHB', '53'), 'Warrior 20|5')
  assert.equal(marked('PHB', '60'), 'Warriors 5-6|')
  assert.equal(marked('DMG', '46'), 'Warriors 5-6|')
  assert.equal(marked('CPsiH', '1'), 'Dwarves 8|')
  const psi = { ...hero, characterClass: 'Psionicist' } as TableHero
  assert.equal(marked('CPsiH', '7', psi), '|5')
  assert.match(marked('CPsiH', '8', psi), /^5-8 /)
})
