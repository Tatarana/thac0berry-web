import { useState } from 'react'
import { createPortal } from 'react-dom'
import { shareCharacter, unshareCharacter, type CharacterShare } from '../lib/characterShare'
import { siteRootURL } from '../lib/supabase'
import { shareLink } from '../rules/sharedCharacter'
import { PaperModal } from './DetailBits'
import { QrCode } from './QrCode'

/**
 * Janela "Share" da ficha (2026-12-04): liga o link para quem não tem conta,
 * escolhe o que aparece, copia ou manda, e desliga.
 */
export function ShareDialog({
  characterID,
  name,
  share,
  onChange,
  onClose,
}: {
  characterID: string
  name: string
  share: CharacterShare | null
  onChange: (share: CharacterShare | null) => void
  onClose: () => void
}) {
  const [equipment, setEquipment] = useState(share?.showEquipment ?? true)
  const [story, setStory] = useState(share?.showStory ?? true)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [stopping, setStopping] = useState(false)
  const link = share ? shareLink(siteRootURL(), share.token) : ''

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setNote('')
    try {
      await action()
    } catch (reason) {
      setNote(`That did not work: ${reason instanceof Error ? reason.message : String(reason)}`)
    } finally {
      setBusy(false)
    }
  }
  const save = (nextEquipment: boolean, nextStory: boolean) =>
    run(async () => {
      onChange(await shareCharacter(characterID, nextEquipment, nextStory))
      setEquipment(nextEquipment)
      setStory(nextStory)
    })
  /** Com o link ligado, a escolha vale na hora; antes disso, só fica marcada. */
  const choose = (nextEquipment: boolean, nextStory: boolean) => {
    if (share) return void save(nextEquipment, nextStory)
    setEquipment(nextEquipment)
    setStory(nextStory)
  }
  const copy = () =>
    run(async () => {
      await navigator.clipboard.writeText(link)
      setNote('Link copied.')
    })
  const send = () =>
    run(async () => {
      try {
        await navigator.share({ title: `${name || 'My character'} · THAC0berry`, url: link })
      } catch (reason) {
        if ((reason as Error).name !== 'AbortError') throw reason
      }
    })
  const stop = () =>
    run(async () => {
      await unshareCharacter(characterID)
      onChange(null)
      setStopping(false)
      setNote('Sharing stopped. The old link no longer opens.')
    })

  return createPortal(
    <PaperModal title="Share" subtitle={name || 'This character'} onClose={onClose}>
      <p>Anyone with the link sees this sheet, no account needed. It always shows the character as it is now, and nobody can change anything.</p>
      <div className="share-options">
        <label>
          <input type="checkbox" checked={equipment} disabled={busy} onChange={(e) => choose(e.target.checked, story)} /> Show equipment, magic items and money
        </label>
        <label>
          <input type="checkbox" checked={story} disabled={busy} onChange={(e) => choose(equipment, e.target.checked)} /> Show background and personality
        </label>
      </div>
      <p className="rec-soft">Never shared: your notebook, the campaign, the player’s name.</p>
      {!share ? (
        <button className="consequence-apply" disabled={busy} onClick={() => void save(equipment, story)}>
          {busy ? 'Creating…' : 'Create link'}
        </button>
      ) : (
        <>
          <input className="share-link" readOnly value={link} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />
          <div className="share-actions">
            <button className="consequence-apply" disabled={busy} onClick={() => void copy()}>
              Copy link
            </button>
            {'share' in navigator && (
              <button className="consequence-apply" disabled={busy} onClick={() => void send()}>
                Send…
              </button>
            )}
            <a className="paper-link" href={link} target="_blank" rel="noreferrer">
              open what they will see
            </a>
          </div>
          <figure className="share-qr">
            <QrCode text={link} label={`QR code of the link to ${name || 'this character'}`} />
            <figcaption className="rec-soft">Point a phone camera here to open it.</figcaption>
          </figure>
          {stopping ? (
            <p className="share-stop">
              Stop sharing? The link stops opening for everyone.{' '}
              <button className="paper-link" disabled={busy} onClick={() => void stop()}>
                yes, stop
              </button>{' '}
              <button className="paper-link" onClick={() => setStopping(false)}>
                keep it
              </button>
            </p>
          ) : (
            <p className="share-stop">
              <button className="paper-link" onClick={() => setStopping(true)}>
                stop sharing
              </button>
            </p>
          )}
        </>
      )}
      {note && (
        <p className="rec-soft" role="status">
          {note}
        </p>
      )}
    </PaperModal>,
    document.body,
  )
}
