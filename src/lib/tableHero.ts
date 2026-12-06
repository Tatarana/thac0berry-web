import { createContext } from 'react'
import type { TableHero } from '../rules/tableRefs'

/** O herói em construção: as tabelas citadas destacam a linha que vale para ele. */
export const TableHeroContext = createContext<TableHero | null>(null)
