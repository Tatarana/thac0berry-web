import { hasPsionics } from '../rules/psionics'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useAuth } from '../auth/context'
import { RecordPageFour } from '../components/RecordPageFour'
import { RecordPageThree } from '../components/RecordPageThree'
import { RecordPageTwo } from '../components/RecordPageTwo'
import { recordPages } from '../components/recordPages'
import { RecordSheet } from '../components/RecordSheet'
import { gypsyKnownSpellsOnly } from '../rules/ravenloft'
import { AddLine, PageBeads, SectionTitle } from '../components/SheetBits'
import { SpellSheetPage } from '../components/SpellSheetPage'
import { WizardSpellbook } from '../components/WizardSpellbook'
import { ActiveEffectsWindow, AttackNegationFloat } from '../components/ActiveEffects'
import { loadMagicIndex, type MagicItemIndexEntry } from '../data/magicItems'
import { useFavoriteSpells } from '../lib/favoriteSpells'
import { useNarrow } from '../lib/useNarrow'
import { withCharacterItems } from '../lib/itemSpells'
import { supabase } from '../lib/supabase'
import { useCharacterDoc, type SaveState } from '../lib/useCharacterDoc'
import { Notebook } from '../components/Notebook'
import { ModeSwitch } from '../components/ModeChooser'
import { RegenerationFloat } from '../components/RegenerationFloat'
import { PsionicsPanel } from '../components/PsionicsPanel'
import { QuickView } from '../components/mobile/QuickView'
import { CampaignRulesContext, noCampaignRules } from '../lib/campaignRules'
import { PrintDialog } from '../components/PrintDialog'
import { Companions } from '../components/Companions'
import { separateCompanions, showsCompanions } from '../rules/companions'
import { PrintSheet, type PrintChoice } from '../components/PrintSheet'
import { SessionReport } from '../components/SessionReport'
import { ShareDialog } from '../components/ShareDialog'
import { loadShare, type CharacterShare } from '../lib/characterShare'
import { DmChangesNote } from '../components/DmChangesNote'
import { attachmentURL, portraitJPEG, uploadAttachment } from '../lib/attachments'
import { useConfirm } from '../lib/useConfirm'
import { useSpellSheets } from '../lib/useSpellSheets'
import { activeSessionID } from '../lib/sessions'
import { useBackTo } from '../lib/shieldBack'
import { spellSheetBasis } from '../lib/roster'
import { fillCatalogACBonuses } from '../rules/armorClass'
import { spellUsageCounts, startSpellSheet } from '../rules/spellSheets'
import { allClasses, type ClassChoice, hasSpellSheetAny, isArcaneCasterAny, recordSheetPages } from '../rules/multiclass'
import type { PlayerCharacter } from '../types/library'
import { TableHeroContext } from '../lib/tableHero'

// Ficha de um personagem. Aba "Sheet": as páginas da ficha oficial do iPad
// (3, ou 4 com as tabelas de referência da classe, conforme
// recordSheetPages); os campos são editáveis e gravam sozinhos
// (useCharacterDoc). Aba "Spell Sheets": uma folha de magia por dia. No servidor, `character.data` é o PlayerCharacter do iPad sem
// `spellSheets`, `portraitImageData`, `lastChangedField` e
// `recentAutoChanges`; o retrato fica no Storage (`portrait_attachment`).
// As folhas de magia vêm de spell_sheet e gravam sozinhas (useSpellSheets).

/** Um só estado para a ficha e as folhas: erro > gravando > pendente > gravado (o mais recente). */
function combineSave(a: SaveState, b: SaveState): SaveState {
  for (const kind of ['error', 'saving', 'pending'] as const) {
    const found = [a, b].find((x) => x.kind === kind)
    if (found) return found
  }
  const at = [a, b].map((x) => (x.kind === 'saved' ? x.at : '')).sort().pop() ?? ''
  return { kind: 'saved', at }
}

function SaveStatus({ save, onRetry }: { save: SaveState; onRetry: () => void }) {
  switch (save.kind) {
    case 'pending':
    case 'saving':
      return <span className="paper-soft">Saving…</span>
    case 'error':
      return (
        <span className="paper-soft save-error">
          Not saved: {save.message}{' '}
          <button className="paper-link" onClick={onRetry}>Retry</button>
        </span>
      )
    default:
      return <span className="paper-soft">{save.at ? `Saved ${new Date(save.at).toLocaleString()}` : ''}</span>
  }
}

// Ícones das abas (PaperTabIcon do iPad: "person.text.rectangle" e um livro).
function SheetIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="8.5" cy="10.5" r="2" fill="currentColor" />
      <path d="M5.5 15.5c.6-1.6 1.7-2.3 3-2.3s2.4.7 3 2.3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M14 10h4.5M14 13.5h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function SpellsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12 6.5v13" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

// Caderno ("note.text" do iPad): folha com linhas.
function NotebookIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="4.5" y="3.5" width="15" height="17" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 8.5h8M8 12h8M8 15.5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

// Psionics (Psionicist): uma cabeça com ondas.
function PsionicsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="13" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5.5 8.5a9 9 0 0 1 13 0M3 5.5a13 13 0 0 1 18 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="13" r="1.6" fill="currentColor" />
    </svg>
  )
}

function CompanionIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">
      <ellipse cx="6" cy="10.5" rx="2.1" ry="2.7" />
      <ellipse cx="9.7" cy="6" rx="2" ry="2.8" />
      <ellipse cx="14.3" cy="6" rx="2" ry="2.8" />
      <ellipse cx="18" cy="10.5" rx="2.1" ry="2.7" />
      <path d="M12 11.5c3 0 6 3.600 6 6.200 0 1.800-1.400 2.800-3 2.800-1.200 0-1.900-.600-3-.600s-1.800.600-3 .600c-1.600 0-3-1-3-2.800 0-2.600 3-6.200 6-6.200z" />
    </svg>
  )
}

// Efeitos ativos ("sparkles" do iPad): acende quando há algum efeito.
function EffectsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M10 3.5 11.6 8.4 16.5 10 11.6 11.6 10 16.5 8.4 11.6 3.5 10 8.4 8.4Z" fill="currentColor" />
      <path d="M17.5 13.5 18.3 15.7 20.5 16.5 18.3 17.3 17.5 19.5 16.7 17.3 14.5 16.5 16.7 15.7Z" fill="currentColor" />
      <path d="M18 3 18.5 4.5 20 5 18.5 5.5 18 7 17.5 5.5 16 5 17.5 4.5Z" fill="currentColor" />
    </svg>
  )
}

// Compartilhar por link: três pontos ligados.
function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="m8 11 8-4.5M8 13l8 4.5" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="6" cy="12" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="18" cy="5.5" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="18" cy="18.5" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

// "My Spellbook" (text.book.closed do iPad): livro fechado com uma estrela.
function SpellbookIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M6 3.5h11.5v17H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M4.5 18.5A1.5 1.5 0 0 1 6 17h11.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="m11 7 1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3Z" fill="currentColor" />
    </svg>
  )
}

// Imprimir / PDF: impressora.
function PrintIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M7 8V3.5h10V8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="3.5" y="8" width="17" height="8.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7 13.5h10v7H7Z" fill="var(--sheet, #e9dcbe)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}

export function CharacterSheet() {
  const { id } = useParams()
  const back = useBackTo('/characters', 'Characters')
  const [params, setParams] = useSearchParams()
  const view = (['spells', 'spellbook', 'notebook', 'psionics', 'companions'] as const).find((v) => v === params.get('view')) ?? 'record'
  // No celular a ficha abre na consulta rápida; link que pede uma parte da ficha
  // (folha de magias de uma sessão, uma página) vai direto ao papel.
  const narrow = useNarrow()
  const [paper, setPaper] = useState(() => ['view', 'page', 'sheet', 'day'].some((key) => params.has(key)))
  // Efeitos ativos: janela por cima da ficha, não uma aba (pedido do usuário).
  const [effectsOpen, setEffectsOpen] = useState(false)
  // Relatório da sessão do dia aberto (SessionReportView do iPad).
  const [reportOpen, setReportOpen] = useState(false)
  const { session, loading, signInWithGoogle } = useAuth()
  const [campaignName, setCampaignName] = useState<string | null>(null)
  // Cenários da campanha (Ravenloft libera as classes do Domains of Dread).
  const [campaignSettings, setCampaignSettings] = useState<string[] | null>(null)
  // Regras opcionais da campanha (peso das moedas, movimento de combate).
  const [campaignRules, setCampaignRules] = useState(noCampaignRules)
  const [portrait, setPortrait] = useState<string | null>(null)
  // O retrato que não veio do servidor: para de esperar por ele.
  const [portraitLost, setPortraitLost] = useState<string | null>(null)
  const userID = session?.user.id ?? null
  const { doc, loadError, save, conflict, dismissConflict, remoteChange, dismissRemoteChange, update, setPortrait: savePortrait, retry } = useCharacterDoc(id, userID)
  const campaignID = doc?.campaignID ?? null

  const spellSheets = useSpellSheets(id, userID)
  const sheets = spellSheets.sheets
  const usage = useMemo(() => spellUsageCounts(sheets ?? []), [sheets])

  // Favoritas da conta (user_preferences): sobem para o topo da lista do seletor
  // de magia; a estrela do seletor e da ficha da magia marca e desmarca.
  const favorites = useFavoriteSpells()

  useEffect(() => {
    if (!campaignID) return
    let cancelled = false
    const read = () => void supabase
      .from('campaign')
      .select('name, enabled_settings, encumbrance, coins_have_weight, player_option_movement')
      .eq('id', campaignID)
      .maybeSingle()
      .then(({ data, error }) => {
        // Sem rede ao reler: fica o que já se sabia.
        if (cancelled || error) return
        const row = data as { name: string; enabled_settings: string[] | null; encumbrance: boolean; coins_have_weight: boolean; player_option_movement: boolean } | null
        setCampaignName(row?.name ?? null)
        setCampaignSettings(row?.enabled_settings ?? null)
        setCampaignRules(row ? { encumbrance: row.encumbrance, coinsHaveWeight: row.coins_have_weight, combatMovement: row.player_option_movement } : noCampaignRules)
      })
    read()
    // O mestre pode ligar uma regra com a ficha aberta: relê ao voltar para ela.
    const back = () => document.visibilityState === 'visible' && read()
    document.addEventListener('visibilitychange', back)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', back)
    }
  }, [campaignID])

  const character = doc?.character as PlayerCharacter | undefined
  const [sheetError, setSheetError] = useState<string | null>(null)
  const { confirm, dialog } = useConfirm()

  /** Slots de hoje e o atributo da folha; `classes` troca as classes (logo depois de uma troca, antes de gravar). */
  const sheetBasis = (c: PlayerCharacter, classes: ClassChoice = c) =>
    spellSheetBasis({
      ...c,
      characterClass: classes.characterClass,
      level: classes.level,
      multiClasses: classes.multiClasses ?? null,
      formerClasses: classes.formerClasses === undefined ? (c.formerClasses ?? null) : classes.formerClasses,
      kitSpellcasting: classes.kitSpellcasting === undefined ? (c.kitSpellcasting ?? null) : classes.kitSpellcasting,
    })

  /** "+" das bolinhas: "Day N" na mesma sessão da folha aberta, herdando a última dela. */
  async function newDay(current: { sessionID?: string | null }) {
    if (!character || !sheets) return
    const sameSession = sheets.filter((s) => (s.sessionID ?? null) === (current.sessionID ?? null))
    // Os itens de Magic Items que lançam magias entram na folha (se ainda não estão).
    const sheet = await withCharacterItems(
      startSpellSheet(sheetBasis(character), sheets, {
        sessionID: current.sessionID ?? null,
        title: `Day ${sameSession.length + 1}`,
        continuingFrom: sameSession[sameSession.length - 1] ?? null,
      }),
      character,
    )
    try {
      setSheetError(null)
      await spellSheets.createSheet(sheet)
      setParams({ view: 'spells', day: String([...sheets, sheet].sort((a, b) => a.date.localeCompare(b.date)).findIndex((s) => s.id === sheet.id) + 1) }, { replace: true })
    } catch (reason) {
      setSheetError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  async function deleteDay(sheetID: string, title: string) {
    if (!(await confirm(`Delete "${title}"? The day is removed from the sheet (kept in the server history).`, 'Delete day'))) return
    try {
      setSheetError(null)
      await spellSheets.deleteSheet(sheetID)
      setParams({ view: 'spells' }, { replace: true })
    } catch (reason) {
      setSheetError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  /**
   * A primeira folha de magia ("First day") de quem tem magias e ainda não tem
   * nenhuma: na sessão ativa da campanha; sem campanha, folha solta (web primeiro,
   * 2026-12-04; no iPad ela só nasce numa campanha).
   */
  // Trava: a troca de classe, a abertura da ficha e o botão não criam dois "First day".
  const firstDayPending = useRef(false)
  async function startFirstDay(classes: ClassChoice) {
    if (!character || !sheets || sheets.length > 0 || !hasSpellSheetAny(classes) || firstDayPending.current) return
    firstDayPending.current = true
    try {
      const sessionID = campaignID ? await activeSessionID(campaignID) : null
      setSheetError(null)
      await spellSheets.createSheet(await withCharacterItems(startSpellSheet(sheetBasis(character, classes), [], { sessionID, title: 'First day' }), character))
    } catch (reason) {
      setSheetError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      firstDayPending.current = false
    }
  }
  /** Troca de classe (ClassPicker.select do iPad) ou de multiclasse: em campanha, a primeira folha nasce sozinha. */
  async function afterClassChange(classes: ClassChoice) {
    if (campaignID) await startFirstDay(classes)
  }
  /**
   * Quem tem magias, está numa campanha e não tem folha nenhuma (druida vindo do
   * iPad, multiclasse de antes da MC3a...) ganha o "First day" ao abrir. Sem
   * campanha, a aba Spell Sheets oferece o botão.
   */
  const needsFirstDay = !!character && hasSpellSheetAny(character) && sheets?.length === 0 && !!campaignID
  const firstDayTried = useRef<string | null>(null)
  const seedFirstDay = useEffectEvent(() => {
    // Uma tentativa por ficha (se falhar, o erro aparece e não repete a cada render).
    if (!character || firstDayTried.current === id) return
    firstDayTried.current = id ?? null
    void afterClassChange(character)
  })
  useEffect(() => {
    if (needsFirstDay) seedFirstDay()
  }, [needsFirstDay, id])

  /** Retrato novo (ou null para tirar): reduz como o iPad, sobe para o Storage e liga na ficha. */
  async function changePortrait(file: File | null) {
    if (!userID) return
    try {
      setSheetError(null)
      if (!file) {
        await savePortrait(null)
        setPortrait(null)
        return
      }
      const bytes = await portraitJPEG(file)
      await savePortrait(await uploadAttachment(userID, bytes, 'image/jpeg'))
      setPortrait(URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' })))
    } catch (reason) {
      setSheetError(reason instanceof Error ? reason.message : String(reason))
    }
  }
  const loaded = doc
  const error = loadError
  const edit = update as (mutate: (c: PlayerCharacter) => void) => void
  // Bônus de AC do livro nos itens mágicos (Storm Armor +2...): ao abrir a ficha,
  // a linha sem bônus nem "+N" no nome recebe o do catálogo (src/rules/armorClass.ts).
  const magicLinesKey = (character?.page2MagicItems ?? []).map((l) => `${l.id}:${l.acBonus ?? ''}:${l.matchedItemID ?? l.name}`).join('|')
  const fillACBonuses = useEffectEvent((index: MagicItemIndexEntry[]) => {
    if (!character) return
    if (fillCatalogACBonuses({ page2MagicItems: structuredClone(character.page2MagicItems ?? []) }, index)) edit((x) => void fillCatalogACBonuses(x, index))
  })
  useEffect(() => {
    if (magicLinesKey === '') return
    let cancelled = false
    void loadMagicIndex()
      .then((index) => {
        if (!cancelled) fillACBonuses(index)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [magicLinesKey])
  const pages = recordPages.slice(0, character ? recordSheetPages(character) : 3)
  const page = pages.some((p) => p.id === params.get('page')) ? params.get('page')! : '1'

  // Imprimir / PDF: a janela escolhe as partes; o PrintSheet monta em A4
  // (com a ficha, depois do retrato carregado).
  // Compartilhar por link: só o dono vê o botão; com o link ligado, ele acende.
  const [sharing, setSharing] = useState<{ id: string; owner: boolean; share: CharacterShare | null } | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  useEffect(() => {
    if (!id || !userID) return
    let cancelled = false
    void loadShare(id, userID).then(
      (found) => {
        if (!cancelled) setSharing({ id, ...found })
      },
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [id, userID])
  const mine = sharing && sharing.id === id && sharing.owner ? sharing : null

  const [printDialogOpen, setPrintDialogOpen] = useState(false)
  const [printChoice, setPrintChoice] = useState<PrintChoice | null>(null)
  const printRecord = printChoice?.record ?? false
  // O retrato é buscado quando a ficha abre, e só aparece já baixado: a página 3 não pisca vazia.
  const attachment = doc?.portraitAttachment ?? null
  const portraitPending = !!attachment && !portrait && portraitLost !== attachment
  const printing = printChoice !== null && (!printRecord || !portraitPending)
  useEffect(() => {
    if (!attachment || portrait) return
    let cancelled = false
    void attachmentURL(attachment)
      .then(async (url) => {
        if (!url) throw new Error('portrait not found')
        const image = new Image()
        image.src = url
        await image.decode()
        return url
      })
      .then(
        (url) => {
          if (!cancelled) setPortrait(url)
        },
        () => {
          if (!cancelled) setPortraitLost(attachment)
        },
      )
    return () => {
      cancelled = true
    }
  }, [attachment, portrait])

  // Dia aberto nas Spell Sheets (o mesmo cálculo das bolinhas lá embaixo).
  const openSheetDay = (list: NonNullable<typeof sheets>) => {
    const bySheet = list.findIndex((s) => s.id.toUpperCase() === params.get('sheet')?.toUpperCase()) + 1
    const asked = bySheet || Number(params.get('day'))
    return asked >= 1 && asked <= list.length ? asked : list.length
  }

  const openPaper = (next?: 'notebook') => {
    if (next) setParams({ view: next }, { replace: true })
    setPaper(true)
    window.scrollTo(0, 0)
  }

  const quick = narrow && !paper
  if (quick && session && loaded && character) {
    return (
      <>
        {dialog}
        <CampaignRulesContext value={campaignID ? campaignRules : noCampaignRules}>
        <QuickView
          character={character}
          sheets={sheets ?? []}
          portraitURL={portrait}
          back={back}
          paper={{ label: 'Paper sheet', open: () => openPaper() }}
          onNotebook={() => openPaper('notebook')}
          onShare={mine ? () => setShareOpen(true) : undefined}
          edit={edit}
          campaignID={campaignID}
        />
        </CampaignRulesContext>
        {shareOpen && mine && <ShareDialog characterID={mine.id} name={character.name} share={mine.share} onChange={(share) => setSharing({ ...mine, share })} onClose={() => setShareOpen(false)} />}
      </>
    )
  }

  return (
    <CampaignRulesContext value={campaignID ? campaignRules : noCampaignRules}>
    <TableHeroContext value={character ?? null}>
      <div className="paper-page">
        {dialog}
        <div className="paper-sheet">
          <div className="paper-top">
            <Link to={back.to} className="paper-link">‹ {back.label}</Link>
            {narrow && (
              <button
                className="paper-link"
                onClick={() => {
                  setParams({}, { replace: true })
                  setPaper(false)
                  window.scrollTo(0, 0)
                }}
              >
                Quick view
              </button>
            )}
            <ModeSwitch />
            {loaded && (
              <SaveStatus
                save={combineSave(save, spellSheets.save)}
                onRetry={() => {
                  void retry()
                  void spellSheets.retry()
                }}
              />
            )}
          </div>
          {/* Combat Tracker interativo (I2): o que o mestre mandou a este personagem. */}
          {id && <DmChangesNote characterID={id} userID={userID} />}
          {/* Fase 3, R1: a ficha recebeu, ao vivo, uma gravação de outro lugar. */}
          {(remoteChange || spellSheets.remoteChange) && !(conflict || spellSheets.conflict) && (
            <div className="remote-note" role="status">
              Updated on another device just now.{' '}
              <button
                className="paper-link"
                onClick={() => {
                  dismissRemoteChange()
                  spellSheets.dismissRemoteChange()
                }}
              >
                OK
              </button>
            </div>
          )}
          {(conflict || spellSheets.conflict) && (
            <div className="conflict-note" role="status">
              This sheet was also changed somewhere else. Your version was saved; the other one is kept in the history.{' '}
              <button
                className="paper-link"
                onClick={() => {
                  dismissConflict()
                  spellSheets.dismissConflict()
                }}
              >
                OK
              </button>
            </div>
          )}
          {loading && <p className="paper-soft">Checking your session…</p>}
          {!loading && !session && (
            <>
              <p className="paper-soft">Sign in to open your characters.</p>
              <button className="paper-link" onClick={() => void signInWithGoogle()}>Sign in with Google</button>
            </>
          )}
          {error && <p className="paper-soft">Could not open the character: {error}</p>}
          {session && !loaded && !error && <p className="paper-soft">Loading the character…</p>}
          {loaded && character && (
            <>
              <nav className="paper-tabs" aria-label="Sheet sections">
                <button
                  className={view === 'record' ? 'paper-tab paper-tab-on' : 'paper-tab'}
                  title="Sheet"
                  aria-label="Sheet"
                  aria-current={view === 'record' ? 'page' : undefined}
                  onClick={() => setParams({}, { replace: true })}
                >
                  <SheetIcon />
                </button>
                {/* Caderno do personagem, sempre à mão (como a aba Notebook do iPad). */}
                <button
                  className={view === 'notebook' ? 'paper-tab paper-tab-on' : 'paper-tab'}
                  title="Notebook"
                  aria-label="Notebook"
                  aria-current={view === 'notebook' ? 'page' : undefined}
                  onClick={() => setParams({ view: 'notebook' }, { replace: true })}
                >
                  <NotebookIcon />
                </button>
                {sheets && (sheets.length > 0 || hasSpellSheetAny(character)) && (
                  <button
                    className={view === 'spells' ? 'paper-tab paper-tab-on' : 'paper-tab'}
                    title="Spell Sheets"
                    aria-label="Spell Sheets"
                    aria-current={view === 'spells' ? 'page' : undefined}
                    onClick={() => setParams({ view: 'spells' }, { replace: true })}
                  >
                    <SpellsIcon />
                  </button>
                )}
                <button
                  className={[effectsOpen ? 'paper-tab paper-tab-on' : 'paper-tab', (character.activeEffects ?? []).length > 0 ? 'paper-tab-glow' : ''].join(' ')}
                  title="Active Effects"
                  aria-label="Active Effects"
                  aria-haspopup="dialog"
                  onClick={() => setEffectsOpen(true)}
                >
                  <EffectsIcon />
                </button>
                {/* Psionicist: aba Psionics (PSPs, disciplinas, poderes, modos de defesa). */}
                {hasPsionics(character) && (
                  <button
                    className={view === 'psionics' ? 'paper-tab paper-tab-on' : 'paper-tab'}
                    title="Psionics"
                    aria-label="Psionics"
                    aria-current={view === 'psionics' ? 'page' : undefined}
                    onClick={() => setParams({ view: 'psionics' }, { replace: true })}
                  >
                    <PsionicsIcon />
                  </button>
                )}
                {/* Druida, ranger e quem tem um: os companheiros animais. */}
                {showsCompanions(character) && (
                  <button
                    className={view === 'companions' ? 'paper-tab paper-tab-on' : 'paper-tab'}
                    title="Animal Companions"
                    aria-label="Animal Companions"
                    aria-current={view === 'companions' ? 'page' : undefined}
                    onClick={() => setParams({ view: 'companions' }, { replace: true })}
                  >
                    <CompanionIcon />
                  </button>
                )}
                {/* Mago e bardo: o grimório sempre à vista (pedido do usuário). */}
                {isArcaneCasterAny(character) && (
                  <button
                    className={view === 'spellbook' ? 'paper-tab paper-tab-on' : 'paper-tab'}
                    title={gypsyKnownSpellsOnly(character) ? 'Known Spells' : 'My Spellbook'}
                    aria-label={gypsyKnownSpellsOnly(character) ? 'Known Spells' : 'My Spellbook'}
                    aria-current={view === 'spellbook' ? 'page' : undefined}
                    onClick={() => setParams({ view: 'spellbook' }, { replace: true })}
                  >
                    <SpellbookIcon />
                  </button>
                )}
                <button
                  className="paper-tab"
                  title="Print / PDF"
                  aria-label="Print / PDF"
                  aria-haspopup="dialog"
                  disabled={printChoice !== null}
                  onClick={() => setPrintDialogOpen(true)}
                >
                  <PrintIcon />
                </button>
                {mine && (
                  <button className={mine.share ? 'paper-tab paper-tab-glow' : 'paper-tab'} title={mine.share ? 'Shared by link' : 'Share'} aria-label="Share" aria-haspopup="dialog" onClick={() => setShareOpen(true)}>
                    <ShareIcon />
                  </button>
                )}
              </nav>
              {shareOpen && mine && <ShareDialog characterID={mine.id} name={character.name} share={mine.share} onChange={(share) => setSharing({ ...mine, share })} onClose={() => setShareOpen(false)} />}
              {printDialogOpen && (
                <PrintDialog
                  sheets={sheets ?? []}
                  openSheetID={view === 'spells' && sheets && sheets.length > 0 ? sheets[openSheetDay(sheets) - 1].id : null}
                  hasCompanions={separateCompanions(character)}
                  hasPsionics={hasPsionics(character)}
                  hasSpellbook={isArcaneCasterAny(character)}
                  spellbookLabel={gypsyKnownSpellsOnly(character) ? 'Known Spells' : 'My Spellbook'}
                  onPrint={(choice) => {
                    setPrintDialogOpen(false)
                    setPrintChoice(choice)
                  }}
                  onClose={() => setPrintDialogOpen(false)}
                />
              )}
              {printing && printChoice && (
                <PrintSheet
                  character={character}
                  campaignName={campaignName}
                  campaignSettings={campaignSettings}
                  portraitURL={portrait}
                  pageCount={pages.length}
                  choice={printChoice}
                  onDone={() => setPrintChoice(null)}
                />
              )}
              {view === 'spellbook' && isArcaneCasterAny(character) && <WizardSpellbook c={character} edit={edit} />}
              {view === 'notebook' && id && <Notebook characterID={id} userID={userID} />}
              {view === 'psionics' && hasPsionics(character) && <PsionicsPanel key={character.id} c={character} edit={edit} campaignID={campaignID} />}
              {view === 'companions' && <Companions c={character} edit={edit} />}
              {effectsOpen && <ActiveEffectsWindow c={character} edit={edit} onClose={() => setEffectsOpen(false)} />}
              {/* Regeneração em curso: janela flutuante em qualquer página da ficha (ajuste 4). */}
              <RegenerationFloat c={character} edit={edit} />
              <AttackNegationFloat c={character} edit={edit} />
              {view === 'record' && (
                <>
                  <PageBeads
                    titles={pages.map((p) => p.label)}
                    current={Number(page)}
                    onSelect={(next) => setParams(next === 1 ? {} : { page: String(next) }, { replace: true })}
                  />
                  {page === '1' && <RecordSheet character={character} campaignName={campaignName} campaignSettings={campaignSettings} edit={edit} onClassChanged={(classes) => void afterClassChange(classes)} />}
                  {page === '2' && <RecordPageTwo character={character} edit={edit} campaignID={campaignID} campaignSettings={campaignSettings} />}
                  {page === '3' && sheetError && <p className="paper-soft save-error">{sheetError}</p>}
                  {page === '3' && <RecordPageThree character={character} portraitURL={portrait} portraitPending={portraitPending} edit={edit} onPortrait={changePortrait} />}
                  {page === '4' && <RecordPageFour character={character} />}
                </>
              )}
              {view === 'spells' && sheets && sheets.length === 0 && hasSpellSheetAny(character) && (
                <section className="rec-section">
                  <SectionTitle>Spell Sheets</SectionTitle>
                  <p className="rec-soft">No spell sheet yet. Each sheet is one game day: the spells memorized and cast.</p>
                  {sheetError && <p className="rec-soft save-error">{sheetError}</p>}
                  <AddLine label="start the first day" onClick={() => void startFirstDay(character)} />
                </section>
              )}
              {view === 'spells' && sheets && sheets.length > 0 && (() => {
                // Uma bolinha por dia, como as da Priest Spell Sheet do iPad;
                // sem escolha na URL, abre o dia mais recente. `sheet` (vindo das
                // sessões da campanha) escolhe a folha pelo id (o banco devolve o uuid em
                // minúsculas; a folha guarda em maiúsculas, como o iPad).
                const day = openSheetDay(sheets)
                const sheet = sheets[day - 1]
                return (
                  <>
                    <div className="day-row">
                      <PageBeads
                        titles={sheets.map((s) => s.title || new Date(s.date).toLocaleDateString('en-US', { dateStyle: 'medium' }))}
                        current={day}
                        noun="Day"
                        onSelect={(next) => setParams({ view: 'spells', day: String(next) }, { replace: true })}
                        onAdd={() => void newDay(sheet)}
                      />
                      <button className="paper-link" onClick={() => setReportOpen(true)}>
                        session report
                      </button>
                      {sheets.length > 1 && (
                        <button className="paper-link" onClick={() => void deleteDay(sheet.id, sheet.title || 'this day')}>
                          delete this day
                        </button>
                      )}
                    </div>
                    {reportOpen && (
                      <SessionReport
                        character={character}
                        sessionID={sheet.sessionID ?? null}
                        sheets={sheets.filter((s) => (s.sessionID ?? null)?.toUpperCase() === (sheet.sessionID ?? null)?.toUpperCase())}
                        onClose={() => setReportOpen(false)}
                      />
                    )}
                    {sheetError && <p className="paper-soft save-error">{sheetError}</p>}
                    <SpellSheetPage
                      key={sheet.id}
                      sheet={sheet}
                      characterName={character.name}
                      classes={allClasses(character)}
                      edit={(mutate) => spellSheets.update(sheet.id, mutate)}
                      character={character}
                      favorites={favorites}
                      usage={usage}
                    />
                  </>
                )
              })()}
            </>
          )}
        </div>
      </div>
    </TableHeroContext>
    </CampaignRulesContext>
  )
}
