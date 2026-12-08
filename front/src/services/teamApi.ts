import type { Adventurer, Engagement, Quest } from '../types/quest';
import { PROFILE_LABELS } from '../types/quest';
import {
  filterAvailableAdventurers,
  getMissingProfiles,
  isAvailableFor,
} from '../utils/teamComposition';

/**
 * Contrat attendu de l'API équipe / quête.
 * Implémenté pour l'instant par un service simulé en mémoire (pas encore de back).
 */
export interface TeamApi {
  getQuests(): Promise<Quest[]>;
  getAvailableAdventurers(questId: number): Promise<Adventurer[]>;
  getQuestTeam(questId: number): Promise<Adventurer[]>;
  validateTeam(questId: number, adventurerIds: number[]): Promise<Quest>;
}

export interface MockState {
  quests: Quest[];
  adventurers: Adventurer[];
  engagements: Engagement[];
  teams: Map<number, number[]>;
}

export function createInitialMockState(): MockState {
  return {
    quests: [
      {
        id: 1,
        title: "Escorte de la caravane d'Opale",
        startDate: '2026-12-01',
        endDate: '2026-12-05',
        bounty: 1500,
        recommendedExperience: 100,
        requiredProfiles: ['GUERRIER', 'MAGE', 'SOIGNEUR'],
        status: 'OUVERTE',
      },
      {
        id: 2,
        title: 'Nettoyage de la crypte de Valombre',
        startDate: '2026-12-12',
        endDate: '2026-12-14',
        bounty: 800,
        recommendedExperience: 120,
        requiredProfiles: ['GUERRIER', 'ECLAIREUR'],
        status: 'OUVERTE',
      },
    ],
    adventurers: [
      { id: 1, name: 'Aria', profile: 'GUERRIER', dailyRate: 40.1, experience: 150 },
      { id: 2, name: 'Bor', profile: 'SOIGNEUR', dailyRate: 35, experience: 80 },
      { id: 3, name: 'Cael', profile: 'MAGE', dailyRate: 25.12, experience: 100 },
      { id: 4, name: 'Dorn', profile: 'GUERRIER', dailyRate: 30, experience: 120 },
      { id: 5, name: 'Elya', profile: 'ECLAIREUR', dailyRate: 28, experience: 90 },
      { id: 6, name: 'Fenn', profile: 'MAGE', dailyRate: 45, experience: 160 },
    ],
    engagements: [
      { adventurerId: 4, startDate: '2026-12-03', endDate: '2026-12-08', label: 'Mission du col gelé' },
      { adventurerId: 5, startDate: '2026-11-28', endDate: '2026-12-01', label: 'Repos' },
      { adventurerId: 6, startDate: '2026-12-10', endDate: '2026-12-15', label: 'Mission des marais' },
    ],
    teams: new Map(),
  };
}

const clone = <T,>(value: T): T => structuredClone(value);

export function createMockTeamApi(state: MockState = createInitialMockState()): TeamApi {
  const findQuest = (questId: number): Quest => {
    const quest = state.quests.find((q) => q.id === questId);
    if (!quest) throw new Error(`Quête ${questId} introuvable.`);
    return quest;
  };

  return {
    async getQuests() {
      return clone(state.quests);
    },

    async getAvailableAdventurers(questId) {
      const quest = findQuest(questId);
      return clone(filterAvailableAdventurers(state.adventurers, quest, state.engagements, quest.id));
    },

    async getQuestTeam(questId) {
      const ids = state.teams.get(questId) ?? [];
      return clone(state.adventurers.filter((a) => ids.includes(a.id)));
    },

    async validateTeam(questId, adventurerIds) {
      const quest = findQuest(questId);
      if (quest.status === 'EQUIPE_VALIDEE') {
        throw new Error("L'équipe de cette quête est déjà validée.");
      }

      const uniqueIds = new Set(adventurerIds);
      const members = state.adventurers.filter((a) => uniqueIds.has(a.id));
      if (members.length !== uniqueIds.size) {
        throw new Error('Un ou plusieurs aventuriers sont inconnus.');
      }

      const unavailable = members.filter((m) => !isAvailableFor(m.id, quest, state.engagements, quest.id));
      if (unavailable.length > 0) {
        throw new Error(`Indisponible(s) sur la période : ${unavailable.map((m) => m.name).join(', ')}.`);
      }

      const missing = getMissingProfiles(quest.requiredProfiles, members);
      if (members.length === 0 || missing.length > 0) {
        const detail = missing.map((p) => PROFILE_LABELS[p]).join(', ');
        throw new Error(`Équipe incomplète${detail ? ` : il manque ${detail}` : ''}.`);
      }

      state.teams.set(quest.id, members.map((m) => m.id));
      for (const m of members) {
        state.engagements.push({
          adventurerId: m.id,
          questId: quest.id,
          startDate: quest.startDate,
          endDate: quest.endDate,
          label: quest.title,
        });
      }
      quest.status = 'EQUIPE_VALIDEE';
      return clone(quest);
    },
  };
}

/** Instance utilisée par l'application ; à remplacer par l'implémentation HTTP quand le back sera prêt. */
export const teamApi: TeamApi = createMockTeamApi();
