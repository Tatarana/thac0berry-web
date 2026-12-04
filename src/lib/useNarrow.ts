import { useSyncExternalStore } from 'react'

/** A largura de celular: abaixo dela a ficha abre na consulta rápida. */
export const phoneQuery = '(max-width: 640px)'

const subscribe = (listener: () => void) => {
  const media = window.matchMedia(phoneQuery)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}

export const useNarrow = () => useSyncExternalStore(subscribe, () => window.matchMedia(phoneQuery).matches, () => false)
