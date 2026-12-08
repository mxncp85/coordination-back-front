import { apiRequest } from './api';
import { getAventuriers } from './aventuriers';
import type { Page } from './comptes';
import type { Aventurier } from '../types/models';
import type { Adventurer, Quest, QuestStatus } from '../types/quest';

export interface TeamApi {
  getQuests(): Promise<Quest[]>;
  getAvailableAdventurers(questId: number): Promise<Adventurer[]>;
  getQuestTeam(questId: number): Promise<Adventurer[]>;
  validateTeam(questId: number, adventurerIds: number[]): Promise<Quest>;
}

// Réponses du back (voir openapi.yaml)
interface RequeteDto {
  id: number;
  nom: string;
  dureeJours: number;
  primeBronze: number;
  expRecommandee?: number;
  statut: QuestStatus;
  dateDepart?: string | null;
}

interface EquipeDto {
  membres: { aventurierId: number; nom: string; experience: number; tauxJournalierBronze: number }[];
  equipementIds: number[];
}

interface DisponibilitesDto {
  aventuriers: { id: number; disponible: boolean; statut: Aventurier['statut'] }[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const BRONZE_PAR_PO = 100;

const toIsoDate = (time: number) => new Date(time).toISOString().slice(0, 10);

function toQuest(r: RequeteDto): Quest {
  // Sans date de départ, le back compte la mission à partir d'aujourd'hui
  const startDate = r.dateDepart ?? toIsoDate(Date.now());
  return {
    id: r.id,
    title: r.nom,
    startDate,
    endDate: toIsoDate(Date.parse(startDate) + (r.dureeJours - 1) * DAY_MS),
    bounty: r.primeBronze / BRONZE_PAR_PO,
    recommendedExperience: r.expRecommandee ?? 0,
    requiredProfiles: [],
    status: r.statut,
  };
}

function toAdventurer(a: Aventurier): Adventurer {
  return {
    id: a.id,
    name: a.nom,
    profiles: a.specialites,
    dailyRate: a.tauxJournalierBronze / BRONZE_PAR_PO,
    experience: a.experience,
  };
}

const getQuest = async (id: number) => toQuest(await apiRequest<RequeteDto>(`/api/requetes/${id}`));
const getEquipe = (id: number) => apiRequest<EquipeDto>(`/api/requetes/${id}/equipe`);

export const teamApi: TeamApi = {
  async getQuests() {
    const page = await apiRequest<Page<RequeteDto>>('/api/requetes?size=100');
    return page.content.map(toQuest);
  },

  async getAvailableAdventurers(questId) {
    const { startDate, endDate } = await getQuest(questId);
    const [aventuriers, disponibilites] = await Promise.all([
      getAventuriers(),
      apiRequest<DisponibilitesDto>(`/api/aventuriers/disponibilite?from=${startDate}&to=${endDate}`),
    ]);
    // On regarde aussi le statut : le back laisse "disponible" un aventurier
    // dont l'équipe est validée mais pas encore partie
    const libres = new Set(
      disponibilites.aventuriers.filter((d) => d.disponible && d.statut === 'DISPONIBLE').map((d) => d.id),
    );
    return aventuriers.filter((a) => libres.has(a.id)).map(toAdventurer);
  },

  async getQuestTeam(questId) {
    const [equipe, aventuriers] = await Promise.all([getEquipe(questId), getAventuriers()]);
    return equipe.membres.map((m) => ({
      id: m.aventurierId,
      name: m.nom,
      profiles: aventuriers.find((a) => a.id === m.aventurierId)?.specialites ?? [],
      dailyRate: m.tauxJournalierBronze / BRONZE_PAR_PO,
      experience: m.experience,
    }));
  },

  async validateTeam(questId, adventurerIds) {
    // Le PUT remplace toute la composition : on renvoie les équipements déjà choisis
    const { equipementIds } = await getEquipe(questId);
    await apiRequest(`/api/requetes/${questId}/equipe`, {
      method: 'PUT',
      body: JSON.stringify({ aventurierIds: adventurerIds, equipementIds }),
    });
    await apiRequest(`/api/requetes/${questId}/equipe/validation`, { method: 'POST' });
    return getQuest(questId);
  },
};
