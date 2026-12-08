import { describe, expect, it } from 'vitest';
import type { Adventurer, Engagement } from '../types/quest';
import {
  filterAvailableAdventurers,
  getMissingProfiles,
  isTeamComplete,
  periodDurationDays,
  periodsOverlap,
} from './teamComposition';

const quest = { startDate: '2026-12-01', endDate: '2026-12-05' };

const adv = (id: number, profile: Adventurer['profile']): Adventurer => ({
  id,
  name: `A${id}`,
  profile,
  dailyRate: 10,
  experience: 100,
});

describe('periodes', () => {
  it('compte les jours de façon inclusive', () => {
    expect(periodDurationDays(quest)).toBe(5);
    expect(periodDurationDays({ startDate: '2026-12-01', endDate: '2026-12-01' })).toBe(1);
  });

  it('détecte un chevauchement, y compris sur un jour de bord', () => {
    expect(periodsOverlap(quest, { startDate: '2026-12-05', endDate: '2026-12-10' })).toBe(true);
    expect(periodsOverlap(quest, { startDate: '2026-11-28', endDate: '2026-12-01' })).toBe(true);
    expect(periodsOverlap(quest, { startDate: '2026-12-06', endDate: '2026-12-10' })).toBe(false);
  });
});

describe('filterAvailableAdventurers', () => {
  const adventurers = [adv(1, 'GUERRIER'), adv(2, 'MAGE'), adv(3, 'SOIGNEUR')];
  const engagements: Engagement[] = [
    { adventurerId: 2, startDate: '2026-12-04', endDate: '2026-12-08', label: 'Autre équipe' },
    { adventurerId: 3, startDate: '2026-12-10', endDate: '2026-12-12', label: 'Plus tard' },
  ];

  it('exclut les aventuriers indisponibles sur une partie de la période', () => {
    const ids = filterAvailableAdventurers(adventurers, quest, engagements).map((a) => a.id);
    expect(ids).toEqual([1, 3]);
  });

  it('ignore les engagements liés à la quête elle-même', () => {
    const own: Engagement[] = [{ adventurerId: 1, questId: 7, ...quest, label: 'Cette quête' }];
    expect(filterAvailableAdventurers(adventurers, quest, own, 7)).toHaveLength(3);
    expect(filterAvailableAdventurers(adventurers, quest, own, 8)).toHaveLength(2);
  });
});

describe('complétude de l’équipe (hypothèse Q4)', () => {
  const required: Adventurer['profile'][] = ['GUERRIER', 'MAGE', 'SOIGNEUR'];

  it('liste les profils manquants', () => {
    expect(getMissingProfiles(required, [adv(1, 'GUERRIER')])).toEqual(['MAGE', 'SOIGNEUR']);
  });

  it('exige autant de membres que d’occurrences d’un profil requis', () => {
    expect(getMissingProfiles(['GUERRIER', 'GUERRIER'], [adv(1, 'GUERRIER')])).toEqual(['GUERRIER']);
  });

  it('est complète quand tous les profils sont couverts, même avec des membres en plus', () => {
    const team = [adv(1, 'GUERRIER'), adv(2, 'MAGE'), adv(3, 'SOIGNEUR'), adv(4, 'ECLAIREUR')];
    expect(isTeamComplete(required, team)).toBe(true);
  });

  it('une équipe vide n’est jamais complète', () => {
    expect(isTeamComplete([], [])).toBe(false);
    expect(isTeamComplete(required, [])).toBe(false);
  });
});
