import { apiRequest } from './api'
import type { Page } from './comptes'
import type { Equipement } from '../types/models'

export interface EquipementPayload {
  nom: string
  type: string
  durabiliteMax: number
  prixAchatBronze: number
}

export async function getEquipements() {
  const page = await apiRequest<Page<Equipement>>('/api/equipements?size=100')
  return page.content
}

export function purchaseEquipement(payload: EquipementPayload) {
  return apiRequest<Equipement>('/api/equipements', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function repairEquipement(id: number) {
  return apiRequest<Equipement>(
    `/api/equipements/${id}/reparation`,
    { method: 'POST' }
  )
}
