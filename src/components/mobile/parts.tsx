import type { ReactNode } from 'react'

// Peças da consulta no celular, iguais em todas as abas.

export function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="qv-block">
      <h2>
        {title}
        {note && <span>{note}</span>}
      </h2>
      {children}
    </section>
  )
}

export function Pairs({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="qv-pairs">
      {rows.map(([k, v], i) => (
        <div key={`${k}-${i}`}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Uma linha de nome: botão quando há descrição para abrir. */
export function Row({ name, detail, side, spent = false, onOpen }: { name: string; detail?: string; side?: ReactNode; spent?: boolean; onOpen?: () => void }) {
  const inside = (
    <>
      <span>
        <span className="qv-name">{name}</span>
        {detail && <small>{detail}</small>}
      </span>
      {side !== undefined && <em>{side}</em>}
    </>
  )
  return <li className={spent ? 'qv-spent' : undefined}>{onOpen ? <button type="button" onClick={onOpen}>{inside}</button> : <div>{inside}</div>}</li>
}
