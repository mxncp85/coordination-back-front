import { apiRequest } from './api'
import type { Page } from './comptes'
import type { Aventurier } from '../types/models'

export interface AventurierPayload {
  nom: string
  specialites: string[]
  experience: number
  tauxBaseBronze: number
}

export async function getAventuriers() {
  const page = await apiRequest<Page<Aventurier>>('/api/aventuriers?size=100')
  return page.content
}

export function createAventurier(payload: AventurierPayload) {
  return apiRequest<Aventurier>('/api/aventuriers', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateAventurier(id: number, payload: AventurierPayload) {
  return apiRequest<Aventurier>(`/api/aventuriers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

export function deleteAventurier(id: number) {
  return apiRequest<void>(`/api/aventuriers/${id}`, {
    method: 'DELETE'
  })
}
