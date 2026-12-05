import { useState, type ReactNode } from 'react'
import { useNarrow } from '../lib/useNarrow'

// No celular os filtros dos compêndios ficam atrás de um botão, para os
// resultados aparecerem na primeira tela; no computador nada muda.
export function PhoneFilters({ active, children }: { active: number; children: ReactNode }) {
  const narrow = useNarrow()
  const [open, setOpen] = useState(false)
  if (!narrow) return <>{children}</>
  return (
    <>
      <button type="button" className={active ? 'chip chip-on filters-toggle' : 'chip filters-toggle'} onClick={() => setOpen((was) => !was)} aria-expanded={open}>
        Filters{active ? ` · ${active} on` : ''} {open ? '▾' : '▸'}
      </button>
      {open && children}
    </>
  )
}
