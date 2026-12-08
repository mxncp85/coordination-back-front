import { apiRequest } from './api'
import type { Page } from './comptes'
import type { Requete } from '../types/requetes'

export interface RequetePayload {
  nom: string
  description: string
  commanditaire: string
  dureeEstimeeJours: number
  datePeremption: string
  primeBronze: number
  niveau: number
}

const base = '/api/requetes'

const post = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body)
  })

export async function getRequetes() {
  const page = await apiRequest<Page<Requete>>(`${base}?size=100`)
  return page.content
}

export const createRequete = (payload: RequetePayload) =>
  post<Requete>(base, payload)

export const setEquipe = (id: number, aventurierIds: number[]) =>
  apiRequest<Requete>(`${base}/${id}/equipe`, {
    method: 'PUT',
    body: JSON.stringify({ aventurierIds })
  })

export const validerEquipe = (id: number) =>
  post<Requete>(`${base}/${id}/validation`)

export const deverrouillerEquipe = (id: number) =>
  apiRequest<Requete>(`${base}/${id}/validation`, { method: 'DELETE' })

export const lancerRequete = (id: number) =>
  post<Requete>(`${base}/${id}/lancement`)

export const avancerRequete = (id: number, pourcentage: number) =>
  post<Requete>(`${base}/${id}/avancement`, { pourcentage })

export const cloturerRequete = (id: number, succes: boolean) =>
  post<Requete>(`${base}/${id}/cloture`, { succes })
