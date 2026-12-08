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
 * Un membre peut avoir plusieurs spécialités mais ne couvre qu'un seul profil requis.
 */
export function getMissingProfiles(required: Profile[], members: Pick<Adventurer, 'profiles'>[]): Profile[] {
  const posteParMembre = new Map<number, number>();

  // Si le membre est déjà pris, on essaie de donner son poste à quelqu'un d'autre
  const pourvoir = (poste: number, vus: Set<number>): boolean =>
    members.some((membre, i) => {
      if (vus.has(i) || !membre.profiles.includes(required[poste])) return false;
      vus.add(i);
      const ancien = posteParMembre.get(i);
      if (ancien !== undefined && !pourvoir(ancien, vus)) return false;
      posteParMembre.set(i, poste);
      return true;
    });

  return required.filter((_, poste) => !pourvoir(poste, new Set()));
}

/**
 * Équipe complète (hypothèse Q4) : au moins un membre et tous les profils requis couverts.
 */
export function isTeamComplete(required: Profile[], members: Pick<Adventurer, 'profiles'>[]): boolean {
  return members.length > 0 && getMissingProfiles(required, members).length === 0;
}
