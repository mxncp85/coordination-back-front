import type { Adventurer, Engagement, Period, Profile } from '../types/quest';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Nombre de jours d'une période inclusive (ex. 01/12 → 05/12 = 5 jours). */
export function periodDurationDays({ startDate, endDate }: Period): number {
  const diff = Date.parse(endDate) - Date.parse(startDate);
  return Number.isFinite(diff) && diff >= 0 ? Math.round(diff / DAY_MS) + 1 : 0;
}

/** Deux périodes inclusives se chevauchent-elles ? (dates ISO comparables en chaîne) */
export function periodsOverlap(a: Period, b: Period): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/**
 * Un aventurier est disponible s'il n'a aucun engagement chevauchant la période,
 * en ignorant les engagements liés à la quête elle-même.
 */
export function isAvailableFor(
  adventurerId: number,
  period: Period,
  engagements: Engagement[],
  questId?: number,
): boolean {
  return !engagements.some(
    (e) =>
      e.adventurerId === adventurerId &&
      (questId === undefined || e.questId !== questId) &&
      periodsOverlap(e, period),
  );
}

/** Aventuriers disponibles sur toute la période de la quête. */
export function filterAvailableAdventurers(
  adventurers: Adventurer[],
  period: Period,
  engagements: Engagement[],
  questId?: number,
): Adventurer[] {
  return adventurers.filter((a) => isAvailableFor(a.id, period, engagements, questId));
}

/**
 * Profils requis non couverts par l'équipe.
 * Un profil requis N fois doit être tenu par N membres distincts.
 */
export function getMissingProfiles(required: Profile[], members: Pick<Adventurer, 'profile'>[]): Profile[] {
  const available = new Map<Profile, number>();
  for (const m of members) available.set(m.profile, (available.get(m.profile) ?? 0) + 1);

  const missing: Profile[] = [];
  for (const profile of required) {
    const count = available.get(profile) ?? 0;
    if (count > 0) available.set(profile, count - 1);
    else missing.push(profile);
  }
  return missing;
}

/**
 * Équipe complète (hypothèse Q4) : au moins un membre et tous les profils requis couverts.
 */
export function isTeamComplete(required: Profile[], members: Pick<Adventurer, 'profile'>[]): boolean {
  return members.length > 0 && getMissingProfiles(required, members).length === 0;
}
