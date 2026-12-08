export type StatutRequete =
  | 'PLANIFIEE'
  | 'PRETE'
  | 'EN_COURS'
  | 'REUSSIE'
  | 'ECHOUEE'

export interface Requete {
  id: number
  nom: string
  description: string
  commanditaire: string
  dureeEstimeeJours: number
  datePeremption: string // AAAA-MM-JJ
  primeBronze: number
  niveau: number // 1 à 5
  statut: StatutRequete
  avancement: number // 0 à 100
  equipeIds: number[]
}

export interface Consommable {
  id: number
  nom: string
  stock: number
  besoin: number
  prixUnitaireBronze: number
}
