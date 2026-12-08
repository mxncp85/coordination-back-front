import { apiRequest } from './api'
import type { Page } from './comptes'
import type { Requete } from '../types/requetes'

export interface RequetePayload {
  nom: string
  description: string
  commanditaire: string
  dureeJours: number
  datePeremption: string
  primeBronze: number
  expRecommandee: number
  xpGagnee: number
}

type RequeteSansEquipe = Omit<Requete, 'equipeIds' | 'equipementIds'>

interface Equipe {
  membres: { aventurierId: number }[]
  equipementIds: number[]
}

const base = '/api/requetes'

const post = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body)
  })

// L'API ne renvoie pas l'équipe dans la liste : un appel de plus par requête
export async function getRequetes(): Promise<Requete[]> {
  const page = await apiRequest<Page<RequeteSansEquipe>>(`${base}?size=100`)
  return Promise.all(
    page.content.map(async r => {
      const equipe = await apiRequest<Equipe>(`${base}/${r.id}/equipe`)
      return {
        ...r,
        equipeIds: equipe.membres.map(m => m.aventurierId),
        equipementIds: equipe.equipementIds
      }
    })
  )
}

export const createRequete = (payload: RequetePayload) =>
  post<RequeteSansEquipe>(base, payload)

// Le PUT remplace toute la composition, équipements compris
export const setEquipe = (requete: Requete, aventurierIds: number[]) =>
  apiRequest<Equipe>(`${base}/${requete.id}/equipe`, {
    method: 'PUT',
    body: JSON.stringify({ aventurierIds, equipementIds: requete.equipementIds })
  })

export const validerEquipe = (id: number) =>
  post<Equipe>(`${base}/${id}/equipe/validation`)

export const lancerRequete = (id: number) =>
  post<unknown>(`${base}/${id}/depart`)

export const cloturerRequete = (id: number, succes: boolean) =>
  post<unknown>(`${base}/${id}/cloture`, { resultat: succes ? 'SUCCES' : 'ECHEC' })
