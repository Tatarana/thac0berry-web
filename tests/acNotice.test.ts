// Aviso de CA + Destreza: respondido por personagem, sem depender da caixa do id.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { acNoticeDone, markACNoticeDone } from '../src/lib/acNotice.ts'

test('aviso de CA: marcado só no personagem criado; sem armazenamento não quebra', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map<string, string>()
  const use = (value: unknown) => Object.defineProperty(globalThis, 'localStorage', { value, configurable: true, writable: true })
  try {
    use({ getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
    markACNoticeDone('abc-1')
    assert.equal(acNoticeDone('ABC-1'), true)
    assert.equal(acNoticeDone('abc-2'), false)
    // a mesma chave de antes: quem já respondeu não vê de novo
    assert.deepEqual([...store], [['thac0berry.acDexReviewed.ABC-1', '1']])
    use({ getItem: () => { throw new Error('bloqueado') }, setItem: () => { throw new Error('bloqueado') } })
    markACNoticeDone('abc-1')
    assert.equal(acNoticeDone('abc-1'), false)
  } finally {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
