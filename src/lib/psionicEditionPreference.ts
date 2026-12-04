// A versão dos poderes que quem consulta o compêndio escolheu (só uma conveniência do navegador).

import type { PsionicEdition } from '../rules/psionicEditions'

const key = 'psionicEdition'

export function readEdition(): PsionicEdition {
  try {
    return localStorage.getItem(key) === 'revised' ? 'revised' : 'original'
  } catch {
    return 'original'
  }
}

export function rememberEdition(edition: PsionicEdition) {
  try {
    localStorage.setItem(key, edition)
  } catch {
    // Sem armazenamento: vale só nesta visita.
  }
}
