import { useEffect, useState } from 'react'
import { loadData } from '../data/load'
import type { Weapon } from '../data/gear'
import { weaponProficiencyKey } from '../rules/rules'

/**
 * A arma da base (Tabela 44) de uma linha da ficha: pelo id da base, ou pelo
 * nome. Enquanto a base carrega (ou arma caseira), undefined.
 */
export function useWeaponBook(): (w: { matchedWeaponID?: string | null; name: string }) => Weapon | undefined {
  const [weapons, setWeapons] = useState<Weapon[] | null>(null)
  useEffect(() => {
    let cancelled = false
    void loadData<Weapon[]>('weapons.json').then((list) => {
      if (!cancelled) setWeapons(list)
    })
    return () => {
      cancelled = true
    }
  }, [])
  return (w) => {
    if (!weapons) return undefined
    const key = weaponProficiencyKey(w.name)
    return (weapons.find((x) => x.id === w.matchedWeaponID) ?? weapons.find((x) => weaponProficiencyKey(x.name) === key))
  }
}
