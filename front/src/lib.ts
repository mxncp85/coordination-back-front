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
  PLANIFIEE: ['Planifiée', 'var(--in)'],
  PRETE: ['Équipe prête', 'var(--wa)'],
  EN_COURS: ['En cours', 'var(--wa)'],
  REUSSIE: ['Réussie', 'var(--ok)'],
  ECHOUEE: ['Échouée', 'var(--ko)']
}

export type CleDispo = 'libre' | 'mission' | 'reserve' | 'repos'

export interface Dispo {
  k: CleDispo
  tag: string
  c: string
  info: string
}

function dateRetour(jours: number) {
  const d = new Date()
  d.setDate(d.getDate() + jours)
  return d.toLocaleDateString('fr-FR')
}

/** Pourquoi un aventurier peut (ou non) partir en mission. */
export function disponibilite(
  a: Aventurier,
  requetes: Requete[],
  exclureId = 0
): Dispo {
  const mission = requetes.find(
    q => q.statut === 'EN_COURS' && q.equipeIds.includes(a.id)
  )
  if (mission || a.statut === 'EN_MISSION') {
    return {
      k: 'mission',
      tag: 'En mission',
      c: 'var(--wa)',
      info: mission
        ? `« ${mission.nom} », avancement ${mission.avancement} %`
        : ''
    }
  }
  if (a.statut === 'EN_REPOS') {
    return {
      k: 'repos',
      tag: 'En repos',
      c: 'var(--ko)',
      info:
        a.joursRepos !== undefined
          ? `${a.joursRepos} j restants, de retour le ${dateRetour(a.joursRepos)}`
          : ''
    }
  }
  const reserve = requetes.find(
    q =>
      q.statut === 'PRETE' &&
      q.id !== exclureId &&
      q.equipeIds.includes(a.id)
  )
  if (reserve) {
    return {
      k: 'reserve',
      tag: 'Réservé',
      c: 'var(--in)',
      info: `Équipe validée pour « ${reserve.nom} »`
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
  return total * q.dureeEstimeeJours
}

/** Chance de réussite (%) selon l'expérience de l'équipe et le niveau. */
export function chanceReussite(q: Requete, aventuriers: Aventurier[]) {
  if (!q.equipeIds.length) return 0
  const p =
    q.equipeIds.reduce(
      (s, id) => s + (aventuriers.find(a => a.id === id)?.experience ?? 0),
      0
    ) +
    q.equipeIds.length * 10
  return Math.min(95, Math.max(5, Math.round((100 * p) / (p + q.niveau * 45))))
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
