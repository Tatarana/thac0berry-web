import { Children, cloneElement, isValidElement, useContext, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { loadRule, loadRulesIndex, parseRuleContent, type RuleIndexEntry, type RuleTable } from '../data/rules'
import { TableHeroContext } from '../lib/tableHero'
import { splitCitations, tableMarks, tableSources, wildTable, type TableBook } from '../rules/tableRefs'
import { BookCode } from './BookCode'
import { PaperModal } from './DetailBits'
import { RuleDetail } from './RuleDetail'
import { RuleTableView } from './RuleTableView'

// Tabela citada: o texto vira um link que abre só aquela tabela, sem sair da
// tela, com a linha do herói marcada e a regra completa a um toque.

interface Loaded {
  tables: { n: string; table: RuleTable }[]
  rules: RuleIndexEntry[]
}

async function loadTables(book: TableBook, numbers: string[]): Promise<Loaded> {
  const index = await loadRulesIndex()
  const loaded: Loaded = { tables: [], rules: [] }
  for (const n of numbers) {
    for (const source of tableSources(book, n)) {
      const entry = index.find((r) => r.id === source.ruleID)
      if (entry && !loaded.rules.includes(entry)) loaded.rules.push(entry)
      if (source.kind === 'wild') {
        loaded.tables.push({ n, table: wildTable(source.table) })
        continue
      }
      const rule = entry && (await loadRule(entry))
      if (!rule) continue
      const found =
        source.kind === 'rule'
          ? rule.tables.filter(source.match)
          : parseRuleContent(rule.content, rule.tables).flatMap((b) => (b.kind === 'table' && source.title.test(b.table.title) ? [b.table] : []))
      for (const table of found) loaded.tables.push({ n, table })
    }
  }
  return loaded
}

function TableWindow({ book, tables, title, roll, onClose }: { book: TableBook; tables: string[]; title: string; roll?: number; onClose: () => void }) {
  const hero = useContext(TableHeroContext)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [rule, setRule] = useState<RuleIndexEntry | null>(null)
  const wanted = tables.join(',')
  useEffect(() => {
    let cancelled = false
    loadTables(book, wanted.split(','))
      .then((x) => !cancelled && setLoaded(x))
      .catch((reason: unknown) => !cancelled && setError(String(reason)))
    return () => {
      cancelled = true
    }
  }, [book, wanted])
  const views = loaded?.tables.map(({ n, table }) => ({ table, marks: tableMarks(book, n, table, hero, roll) })) ?? []
  const marked = views.some((v) => v.marks.rows.length > 0 || v.marks.column !== null)
  return (
    <PaperModal readable title={title.replace(/^Domains of Dread, /, '')} subtitle={loaded?.rules[0] && <><BookCode id={loaded.rules[0].book} /> · {loaded.rules[0].topic}</>} onClose={onClose}>
      {error && <p className="paper-soft">Could not load the table: {error}</p>}
      {!loaded && !error && <p className="paper-soft">Loading…</p>}
      {marked && <p className="paper-soft">{roll === undefined ? 'Marked: what applies here.' : 'Marked: what you rolled.'}</p>}
      {views.map((v, i) => (
        <RuleTableView key={i} table={v.table} markRows={v.marks.rows} markColumn={v.marks.column} />
      ))}
      {loaded?.rules.map((entry) => (
        <p key={entry.id}>
          <button type="button" className="paper-link" onClick={() => setRule(entry)}>
            Read the full rule: <BookCode id={entry.book} />, {entry.topic}
          </button>
        </p>
      ))}
      {rule && createPortal(<RuleDetail entry={rule} onClose={() => setRule(null)} />, document.body)}
    </PaperModal>
  )
}

export function TableRef({ book, tables, roll, title, className = 'cite-ref', children }: { book: TableBook; tables: string[]; roll?: number; title?: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const label = title ?? (typeof children === 'string' ? children : `${book} Table ${tables.join(', ')}`)
  return (
    <>
      <button
        type="button"
        className={className}
        title={`Open ${label}`}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setOpen(true)
        }}
      >
        {children}
      </button>
      {open &&
        createPortal(
          // O portal ainda borbulha pelo React: sem isto, um toque na janela chegaria ao cartão em volta.
          <div onClick={(event) => event.stopPropagation()}>
            <TableWindow book={book} tables={tables} title={label} roll={roll} onClose={() => setOpen(false)} />
          </div>,
          document.body,
        )}
    </>
  )
}

function linked(node: ReactNode, book?: TableBook): ReactNode {
  if (typeof node === 'string') {
    const parts = splitCitations(node, book)
    if (parts.every((p) => typeof p === 'string')) return node
    return parts.map((p, i) =>
      typeof p === 'string' ? (
        p
      ) : (
        <TableRef key={i} book={p.book} tables={p.tables} title={p.bare ? `${p.book} ${p.text}` : p.text}>
          {p.text}
        </TableRef>
      ),
    )
  }
  if (Array.isArray(node)) return Children.map(node, (child: ReactNode) => linked(child, book))
  if (isValidElement<{ children?: ReactNode }>(node) && node.props.children !== undefined && node.type !== TableRef) return cloneElement(node, undefined, linked(node.props.children, book))
  return node
}

/** Todo o texto dentro daqui ganha links nas tabelas que cita; `book` é o das que não dizem o livro. */
export function TableText({ book, children }: { book?: TableBook; children: ReactNode }) {
  return <>{linked(children, book)}</>
}
