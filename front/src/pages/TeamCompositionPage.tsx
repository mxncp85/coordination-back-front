import { useEffect, useState } from 'react';
import { QuestSuccessIndicator } from '../components/QuestSuccessIndicator';
import { TeamProfitabilityIndicator } from '../components/TeamProfitabilityIndicator';
import { teamApi as defaultTeamApi, type TeamApi } from '../services/teamApi';
import {
  PROFILE_LABELS,
  QUEST_STATUS_LABELS,
  type Adventurer,
  type Quest,
} from '../types/quest';
import { getMissingProfiles, isTeamComplete, periodDurationDays } from '../utils/teamComposition';
import { formatGold } from '../utils/teamProfitability';
import '../styles/team.css';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' });
const formatDate = (iso: string) => dateFormatter.format(new Date(iso));

function AdventurerLine({ adventurer }: { adventurer: Adventurer }) {
  return (
    <>
      <span className="team-list__name">
        {adventurer.name}
        <span className="profile-chip">{PROFILE_LABELS[adventurer.profile]}</span>
      </span>
      <span className="team-list__rate">{adventurer.experience} XP</span>
      <span className="team-list__rate">{formatGold(adventurer.dailyRate)} / jour</span>
    </>
  );
}

interface TeamCompositionPageProps {
  /** Source de données (injectable pour les tests). */
  api?: TeamApi;
}

export function TeamCompositionPage({ api = defaultTeamApi }: TeamCompositionPageProps) {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [questId, setQuestId] = useState<number | null>(null);
  const [available, setAvailable] = useState<Adventurer[]>([]);
  const [members, setMembers] = useState<Adventurer[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    api
      .getQuests()
      .then((data) => {
        setQuests(data);
        setQuestId(data[0]?.id ?? null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Erreur de chargement.'))
      .finally(() => setLoading(false));
  }, [api]);

  useEffect(() => {
    if (questId === null) return;
    let cancelled = false;
    Promise.all([api.getAvailableAdventurers(questId), api.getQuestTeam(questId)])
      .then(([availableData, teamData]) => {
        if (cancelled) return;
        setAvailable(availableData);
        setMembers(teamData);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Erreur de chargement.');
      });
    return () => {
      cancelled = true;
    };
  }, [api, questId]);

  const quest = quests.find((q) => q.id === questId) ?? null;

  if (loading) return <p>Chargement des quêtes…</p>;
  if (!quest) return <p className="team-feedback team-feedback--error">{error ?? 'Aucune quête.'}</p>;

  const validated = quest.status === 'EQUIPE_VALIDEE';
  const memberIds = new Set(members.map((m) => m.id));
  const candidates = available.filter((a) => !memberIds.has(a.id));
  const missing = getMissingProfiles(quest.requiredProfiles, members);
  const complete = isTeamComplete(quest.requiredProfiles, members);

  const handleQuestChange = (id: number) => {
    setError(null);
    setSuccess(null);
    setQuestId(id);
  };

  const handleAdd = (adventurer: Adventurer) => {
    setSuccess(null);
    setMembers((prev) => [...prev, adventurer]);
  };

  const handleRemove = (id: number) => {
    setSuccess(null);
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleValidate = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const updated = await api.validateTeam(
        quest.id,
        members.map((m) => m.id),
      );
      setQuests((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      setSuccess(`Équipe validée pour « ${updated.title} ».`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la validation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="team-page">
      <section className="team-card">
        <label className="team-form__field">
          Quête
          <select value={quest.id} onChange={(e) => handleQuestChange(Number(e.target.value))}>
            {quests.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title} — {QUEST_STATUS_LABELS[q.status]}
              </option>
            ))}
          </select>
        </label>

        <div className="quest-summary">
          <span className={`status-badge status-badge--${validated ? 'validated' : 'open'}`}>
            {QUEST_STATUS_LABELS[quest.status]}
          </span>
          <span>
            Du {formatDate(quest.startDate)} au {formatDate(quest.endDate)} ({periodDurationDays(quest)} j)
          </span>
          <span>Prime : {formatGold(quest.bounty)}</span>
          <span>Exp. recommandée : {quest.recommendedExperience}</span>
        </div>

        <p className="quest-summary__profiles">
          Profils requis :{' '}
          {quest.requiredProfiles.map((p, i) => (
            <span key={`${p}-${i}`} className="profile-chip">
              {PROFILE_LABELS[p]}
            </span>
          ))}
        </p>
      </section>

      <div className="team-columns">
        {!validated && (
          <section className="team-card">
            <h2 className="team-card__title">Aventuriers disponibles</h2>
            {candidates.length === 0 ? (
              <p className="team-card__empty">Aucun autre aventurier disponible sur toute la période.</p>
            ) : (
              <ul className="team-list">
                {candidates.map((a) => (
                  <li key={a.id} className="team-list__item">
                    <AdventurerLine adventurer={a} />
                    <button type="button" className="team-list__remove" onClick={() => handleAdd(a)}>
                      Ajouter
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="team-card">
          <h2 className="team-card__title">Équipe ({members.length})</h2>
          {members.length === 0 ? (
            <p className="team-card__empty">Aucun membre dans l'équipe.</p>
          ) : (
            <ul className="team-list">
              {members.map((m) => (
                <li key={m.id} className="team-list__item">
                  <AdventurerLine adventurer={m} />
                  {!validated && (
                    <button
                      type="button"
                      className="team-list__remove"
                      onClick={() => handleRemove(m.id)}
                      aria-label={`Retirer ${m.name}`}
                    >
                      Retirer
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!validated && (
            <>
              {missing.length > 0 ? (
                <p className="team-feedback team-feedback--warning">
                  Équipe incomplète — il manque :{' '}
                  {missing.map((p) => PROFILE_LABELS[p]).join(', ')}
                </p>
              ) : (
                members.length > 0 && (
                  <p className="team-feedback team-feedback--ok">Tous les profils requis sont couverts.</p>
                )
              )}
              <button
                type="button"
                className="team-form__btn team-form__btn--primary"
                disabled={!complete || submitting}
                onClick={handleValidate}
              >
                {submitting ? 'Validation…' : "Valider l'équipe"}
              </button>
            </>
          )}

          {error && (
            <p className="team-feedback team-feedback--error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="team-feedback team-feedback--ok" role="status">
              {success}
            </p>
          )}
        </section>
      </div>

      <QuestSuccessIndicator members={members} recommendedExperience={quest.recommendedExperience} />

      <TeamProfitabilityIndicator
        members={members}
        durationDays={periodDurationDays(quest)}
        bounty={quest.bounty}
      />
    </div>
  );
}
