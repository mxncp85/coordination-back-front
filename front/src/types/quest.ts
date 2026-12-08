import type { TeamMember } from '../utils/teamProfitability';

export type Profile = 'GUERRIER' | 'MAGE' | 'SOIGNEUR' | 'ECLAIREUR';

export const PROFILE_LABELS: Record<Profile, string> = {
  GUERRIER: 'Guerrier',
  MAGE: 'Mage',
  SOIGNEUR: 'Soigneur',
  ECLAIREUR: 'Éclaireur',
};

export type QuestStatus = 'OUVERTE' | 'EQUIPE_VALIDEE';

export const QUEST_STATUS_LABELS: Record<QuestStatus, string> = {
  OUVERTE: 'Ouverte',
  EQUIPE_VALIDEE: 'Équipe validée',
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
  requiredProfiles: Profile[];
  status: QuestStatus;
}

export interface Adventurer extends TeamMember {
  profile: Profile;
}

/** Période pendant laquelle un aventurier est déjà engagé (autre équipe, repos…). */
export interface Engagement extends Period {
  adventurerId: number;
  questId?: number;
  label: string;
}
