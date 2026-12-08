import { useEffect, useState } from 'react';
import { QuestSuccessIndicator } from '../components/QuestSuccessIndicator';
import { TeamProfitabilityIndicator } from '../components/TeamProfitabilityIndicator';
import { teamApi as defaultTeamApi, type TeamApi } from '../services/teamApi';
import { NOMS_SPECIALITES } from '../lib';
import { QUEST_STATUS_LABELS, type Adventurer, type Quest } from '../types/quest';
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
        {adventurer.profiles.map((p) => (
          <span key={p} className="profile-chip">
            {NOMS_SPECIALITES[p]}
          </span>
        ))}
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

  if (loading) return <p className="loading">Chargement des quêtes…</p>;
  if (!quest) return <p className="alert-ko">{error ?? 'Aucune quête.'}</p>;

  // L'équipe n'est modifiable que sur une quête nouvelle
  const validated = quest.status !== 'NOUVELLE';
  const memberIds = new Set(members.map((m) => m.id));
  const candidates = available.filter((a) => !memberIds.has(a.id));
  const missing = getMissingProfiles(quest.requiredProfiles, members);
  const complete = isTeamComplete(quest.requiredProfiles, members);

  const handleQuestChange = (id: number) => {
    setError(null);
    setSuccess(null);
    setAvailable([]);
    setMembers([]);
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
    <div className="view team-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Composer une équipe</h1>
          <p className="page-sub">
            Choisis une quête puis ajoute des aventuriers disponibles sur toute sa période.
          </p>
        </div>
      </div>

      <section className="card">
        <label className="label">
          Quête
          <select
            className="input"
            value={quest.id}
            onChange={(e) => handleQuestChange(Number(e.target.value))}
          >
            {quests.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title} — {QUEST_STATUS_LABELS[q.status]}
              </option>
            ))}
          </select>
        </label>

        <div className="quest-summary">
          <span
            className="tag status-badge"
            style={{ color: validated ? 'var(--ok)' : 'var(--in)' }}
          >
            {QUEST_STATUS_LABELS[quest.status]}
          </span>
          <span>
            Du {formatDate(quest.startDate)} au {formatDate(quest.endDate)} ({periodDurationDays(quest)} j)
          </span>
          <span>Prime : {formatGold(quest.bounty)}</span>
          <span>Exp. recommandée : {quest.recommendedExperience}</span>
        </div>

        {quest.requiredProfiles.length > 0 && (
          <p className="quest-summary__profiles muted">
            Profils requis :{' '}
            {quest.requiredProfiles.map((p, i) => (
              <span key={`${p}-${i}`} className="profile-chip">
                {NOMS_SPECIALITES[p]}
              </span>
            ))}
          </p>
        )}
      </section>

      <div className="team-columns">
        {!validated && (
          <section className="card">
            <h2 className="card-title team-card__title">Aventuriers disponibles</h2>
            {candidates.length === 0 ? (
              <p className="small muted team-card__empty">Aucun autre aventurier disponible sur toute la période.</p>
            ) : (
              <ul className="team-list">
                {candidates.map((a) => (
                  <li key={a.id} className="team-list__item">
                    <AdventurerLine adventurer={a} />
                    <button type="button" className="btn btn-sm" onClick={() => handleAdd(a)}>
                      Ajouter
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="card">
          <h2 className="card-title team-card__title">Équipe ({members.length})</h2>
          {members.length === 0 ? (
            <p className="small muted team-card__empty">Aucun membre dans l'équipe.</p>
          ) : (
            <ul className="team-list">
              {members.map((m) => (
                <li key={m.id} className="team-list__item">
                  <AdventurerLine adventurer={m} />
                  {!validated && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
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
                  {missing.map((p) => NOMS_SPECIALITES[p]).join(', ')}
                </p>
              ) : (
                quest.requiredProfiles.length > 0 && members.length > 0 && (
                  <p className="alert-ok team-feedback">Tous les profils requis sont couverts.</p>
                )
              )}
              <button
                type="button"
                className="btn team-validate"
                disabled={!complete || submitting}
                onClick={handleValidate}
              >
                {submitting ? 'Validation…' : "Valider l'équipe"}
              </button>
            </>
          )}

          {error && (
            <p className="alert-ko team-feedback" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="alert-ok team-feedback" role="status">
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
