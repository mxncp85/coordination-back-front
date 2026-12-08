import type { TeamMember } from '../utils/teamProfitability';
import type { Specialite } from './models';
import type { StatutRequete } from './requetes';

export type Profile = Specialite;

export type QuestStatus = StatutRequete;

export const QUEST_STATUS_LABELS: Record<QuestStatus, string> = {
  NOUVELLE: 'Nouvelle',
  EQUIPE_VALIDEE: 'Équipe validée',
  EN_COURS: 'En cours',
  REUSSIE: 'Réussie',
  ECHOUEE: 'Échouée',
  REJETEE: 'Rejetée',
};

/** Période inclusive, dates au format YYYY-MM-DD. */
export interface Period {
  startDate: string;
  endDate: string;
}

export interface Quest extends Period {
  id: number;
  title: string;
  bounty: number;
  recommendedExperience: number;
  /** Vide pour l'instant : le contrat d'API ne prévoit pas de profils requis (question Q4). */
  requiredProfiles: Profile[];
  status: QuestStatus;
}

export interface Adventurer extends TeamMember {
  profiles: Profile[];
}

/** Période pendant laquelle un aventurier est déjà engagé (autre équipe, repos…). */
export interface Engagement extends Period {
  adventurerId: number;
  questId?: number;
  label: string;
}
