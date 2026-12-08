import { apiRequest } from './api'
import type { Consommable } from '../types/requetes'

export const getConsommables = () =>
  apiRequest<Consommable[]>('/api/consommables')

export const acheterConsommable = (id: number, quantite: number) =>
  apiRequest<Consommable>(`/api/consommables/${id}/achat`, {
    method: 'POST',
    body: JSON.stringify({ quantite })
  })

export const acheterManquants = () =>
  apiRequest<Consommable[]>('/api/consommables/achat-manquants', {
    method: 'POST'
  })
