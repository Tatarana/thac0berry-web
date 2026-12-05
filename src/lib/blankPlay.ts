import { createContext } from 'react'

/** Impressão "em branco": os valores que mudam na mesa não são escritos (ver src/rules/printBlank.ts). */
export const BlankPlay = createContext(false)
