export type StatutRequete =
  | 'NOUVELLE'
  | 'EQUIPE_VALIDEE'
  | 'EN_COURS'
  | 'REUSSIE'
  | 'ECHOUEE'
  | 'REJETEE'

export interface Requete {
  id: number
  nom: string
  description: string
  commanditaire: string
  dureeJours: number
  datePeremption: string // AAAA-MM-JJ
  primeBronze: number
  expRecommandee: number
  xpGagnee: number
  statut: StatutRequete
  // viennent de /api/requetes/{id}/equipe
  equipeIds: number[]
  equipementIds: number[]
}

export interface Consommable {
  id: number
  nom: string
  stock: number
  besoin: number
  prixUnitaireBronze: number
}
