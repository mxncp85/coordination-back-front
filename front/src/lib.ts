import type { Aventurier, Specialite } from './types/models'
import type { Requete, StatutRequete } from './types/requetes'

export const fmt = (n: number) =>
  `${Math.round(n).toLocaleString('fr-FR')} bronze`

export const initiales = (nom: string) =>
  nom
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

export const delai = (i: number) => `${Math.min(i, 12) * 45}ms`

export function formaterDate(date: string) {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString('fr-FR')
}

export function messageErreur(err: unknown, defaut: string) {
  return err instanceof Error ? err.message : defaut
}

/* ---------- Règles métier affichées (reprises de la maquette) ---------- */

export const STATUTS_REQUETE: Record<StatutRequete, [string, string]> = {
  NOUVELLE: ['Nouvelle', 'var(--in)'],
  EQUIPE_VALIDEE: ['Équipe validée', 'var(--wa)'],
  EN_COURS: ['En cours', 'var(--wa)'],
  REUSSIE: ['Réussie', 'var(--ok)'],
  ECHOUEE: ['Échouée', 'var(--ko)'],
  REJETEE: ['Rejetée', 'var(--mu)']
}

export type CleDispo = 'libre' | 'mission' | 'reserve' | 'repos'

export interface Dispo {
  k: CleDispo
  tag: string
  c: string
  info: string
}

/** Pourquoi un aventurier peut (ou non) partir en mission. */
export function disponibilite(a: Aventurier, requetes: Requete[]): Dispo {
  const mission = requetes.find(
    q => q.statut === 'EN_COURS' && q.equipeIds.includes(a.id)
  )
  // Pour le back, un aventurier d'une équipe validée est déjà EN_MISSION : on regarde donc la réservation avant
  const reserve = requetes.find(
    q => q.statut === 'EQUIPE_VALIDEE' && q.equipeIds.includes(a.id)
  )
  if (!mission && reserve) {
    return {
      k: 'reserve',
      tag: 'Réservé',
      c: 'var(--in)',
      info: `Équipe validée pour « ${reserve.nom} »`
    }
  }
  if (mission || a.statut === 'EN_MISSION') {
    return {
      k: 'mission',
      tag: 'En mission',
      c: 'var(--wa)',
      info: mission ? `« ${mission.nom} »` : ''
    }
  }
  if (a.statut === 'EN_REPOS') {
    return {
      k: 'repos',
      tag: 'En repos',
      c: 'var(--ko)',
      info: a.disponibleLe ? `De retour le ${formaterDate(a.disponibleLe)}` : ''
    }
  }
  return { k: 'libre', tag: 'Disponible', c: 'var(--ok)', info: '' }
}

export function coutEquipe(q: Requete, aventuriers: Aventurier[]) {
  const total = q.equipeIds.reduce(
    (s, id) =>
      s + (aventuriers.find(a => a.id === id)?.tauxJournalierBronze ?? 0),
    0
  )
  return total * q.dureeJours
}

export const NOMS_SPECIALITES: Record<Specialite, string> = {
  ARCHER: 'Archer',
  BARBARE: 'Barbare',
  PALADIN: 'Paladin',
  MAGE_ARCANIQUE: 'Mage arcanique',
  PRETRE: 'Prêtre',
  GEOMANCIEN: 'Géomancien',
  ALCHIMISTE: 'Alchimiste',
  FORGERON: 'Forgeron',
  ENCHANTEUR: 'Enchanteur',
  MESSAGER: 'Messager',
  AUTRE: 'Autre'
}
