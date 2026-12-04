// Compartilhar a ficha por link (2026-12-04; thac0berry-backend,
// 20261204120000_compartilhar_ficha.sql e a Edge Function shared-character).

import { SUPABASE_URL } from '../config'
import { isShareToken, type SharedPayload } from '../rules/sharedCharacter'
import { supabase } from './supabase'

export interface CharacterShare {
  token: string
  showEquipment: boolean
  showStory: boolean
}

/** O link ligado desta ficha, se houver, e se quem está logado é o dono (só ele compartilha). */
export async function loadShare(characterID: string, userID: string): Promise<{ owner: boolean; share: CharacterShare | null }> {
  const mine = await supabase.from('character').select('owner_id').eq('id', characterID).maybeSingle()
  if (mine.error) throw new Error(mine.error.message)
  if (mine.data?.owner_id !== userID) return { owner: false, share: null }
  const { data, error } = await supabase.from('character_share').select('token, show_equipment, show_story').eq('character_id', characterID).is('revoked_at', null).maybeSingle()
  if (error) throw new Error(error.message)
  return { owner: true, share: data ? { token: data.token, showEquipment: data.show_equipment, showStory: data.show_story } : null }
}

/** Liga o link, ou troca o que o link ligado mostra (o endereço continua o mesmo). */
export async function shareCharacter(characterID: string, showEquipment: boolean, showStory: boolean): Promise<CharacterShare> {
  const { data, error } = await supabase.rpc('share_character', { p_character: characterID, p_show_equipment: showEquipment, p_show_story: showStory })
  if (error) throw new Error(error.message)
  return { token: data as string, showEquipment, showStory }
}

export async function unshareCharacter(characterID: string): Promise<void> {
  const { error } = await supabase.rpc('unshare_character', { p_character: characterID })
  if (error) throw new Error(error.message)
}

/** O que o visitante vê; null = o link não existe ou foi desligado. */
export async function fetchShared(token: string): Promise<(SharedPayload & { portraitURL: string | null }) | null> {
  if (!isShareToken(token)) return null
  const { data, error } = await supabase.functions.invoke('shared-character', { body: { token } })
  if (error) {
    const status = (error as { context?: Response }).context?.status
    const body = status === 404 ? await (error as { context: Response }).context.json().catch(() => null) : null
    if (body?.error === 'not_found') return null
    throw new Error(error.message)
  }
  const shared = data as SharedPayload
  return { ...shared, portraitURL: shared.portrait ? `${SUPABASE_URL}/storage/v1${shared.portrait}` : null }
}
