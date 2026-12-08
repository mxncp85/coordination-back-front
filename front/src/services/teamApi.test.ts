import { beforeEach, describe, expect, it } from 'vitest';
import type { TeamApi } from './teamApi';
import { createInitialMockState, createMockTeamApi } from './teamApi.mock';

describe('mock TeamApi', () => {
  let api: TeamApi;

  beforeEach(() => {
    api = createMockTeamApi();
  });

  it('ne propose que les aventuriers disponibles sur toute la quête', async () => {
    const names = (await api.getAvailableAdventurers(1)).map((a) => a.name);
    expect(names).toEqual(['Aria', 'Bor', 'Cael', 'Fenn']); // Dorn engagé, Elya au repos le 01/12
  });

  it('refuse de valider une équipe incomplète', async () => {
    await expect(api.validateTeam(1, [1, 3])).rejects.toThrow(/incomplète.*Prêtre/);
    expect((await api.getQuests())[0].status).toBe('NOUVELLE');
  });

  it('refuse un aventurier indisponible', async () => {
    await expect(api.validateTeam(1, [1, 2, 3, 4])).rejects.toThrow(/Dorn/);
  });

  it('passe la quête en « Équipe validée » et enregistre l’équipe', async () => {
    const quest = await api.validateTeam(1, [1, 2, 3]);
    expect(quest.status).toBe('EQUIPE_VALIDEE');
    expect((await api.getQuestTeam(1)).map((a) => a.name)).toEqual(['Aria', 'Bor', 'Cael']);
    await expect(api.validateTeam(1, [1, 2, 3])).rejects.toThrow(/déjà validée/);
  });

  it('empêche un aventurier d’être dans deux équipes qui se chevauchent', async () => {
    const state = createInitialMockState();
    state.quests.push({
      ...state.quests[0],
      id: 3,
      title: 'Quête concurrente',
      startDate: '2026-12-04',
      endDate: '2026-12-06',
      status: 'NOUVELLE',
    });
    const isolated = createMockTeamApi(state);
    await isolated.validateTeam(1, [1, 2, 3]);

    const names = (await isolated.getAvailableAdventurers(3)).map((a) => a.name);
    expect(names).not.toContain('Aria');
    await expect(isolated.validateTeam(3, [1, 2, 3])).rejects.toThrow(/Indisponible/);
  });
});
