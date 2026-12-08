import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  getRequetes,
  createRequete,
  setEquipe,
  validerEquipe,
  lancerRequete,
  cloturerRequete
} from '../services/requetes'
import { getAventuriers } from '../services/aventuriers'
import type { Aventurier } from '../types/models'
import type { Requete, StatutRequete } from '../types/requetes'
import Chip from '../components/Chip'
import Modal from '../components/Modal'
import { useApp } from '../context/AppContext'
import {
  NOMS_SPECIALITES,
  STATUTS_REQUETE,
  coutEquipe,
  delai,
  disponibilite,
  fmt,
  formaterDate,
  initiales,
  messageErreur
} from '../lib'
import { computeQuestSuccess, formatChance } from '../utils/questSuccess'

// À passer à true quand le back aura les routes /depart et /cloture
const MISSIONS_PRETES = false

type Tri = 'prime' | 'date' | 'exp'

const COLS =
  'minmax(0,2.2fr) minmax(0,1.5fr) minmax(0,.8fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr)'

const ETAPES = [
  'Composer l’équipe',
  'Valider l’équipe',
  'Lancer la quête',
  'Clôture'
]

interface FormQuete {
  nom: string
  cmd: string
  duree: string
  per: string
  prime: string
  exp: string
  xp: string
  desc: string
}

const FORM_VIDE: FormQuete = {
  nom: '',
  cmd: '',
  duree: '',
  per: '',
  prime: '',
  exp: '',
  xp: '',
  desc: ''
}

function Quests() {
  const { toast, refreshSolde } = useApp()
  const [requetes, setRequetes] = useState<Requete[]>([])
  const [aventuriers, setAventuriers] = useState<Aventurier[]>([])
  const [loading, setLoading] = useState(true)
  const [erreurChargement, setErreurChargement] = useState('')

  // filtres
  const [q, setQ] = useState('')
  const [statut, setStatut] = useState<'ALL' | StatutRequete>('ALL')
  const [expMax, setExpMax] = useState('')
  const [cmd, setCmd] = useState('ALL')
  const [tri, setTri] = useState<Tri>('prime')
  const [dir, setDir] = useState(-1)

  // fenêtres
  const [selId, setSelId] = useState<number | null>(null)
  const [form, setForm] = useState<FormQuete | null>(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [libresSeulement, setLibresSeulement] = useState(false)
  const [busy, setBusy] = useState(false)

  const charger = useCallback(async () => {
    try {
      setErreurChargement('')
      const [r, a] = await Promise.all([getRequetes(), getAventuriers()])
      setRequetes(r)
      setAventuriers(a)
    } catch (e) {
      setErreurChargement(messageErreur(e, 'Impossible de charger les quêtes.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void charger()
  }, [charger])

  const commanditaires = useMemo(
    () => Array.from(new Set(requetes.map(r => r.commanditaire))),
    [requetes]
  )

  const liste = useMemo(() => {
    const cle: Record<Tri, (r: Requete) => string | number> = {
      prime: r => r.primeBronze,
      date: r => r.datePeremption,
      exp: r => r.expRecommandee
    }
    return requetes
      .filter(
        r =>
          (statut === 'ALL' || r.statut === statut) &&
          (!expMax || r.expRecommandee <= Number(expMax)) &&
          (cmd === 'ALL' || r.commanditaire === cmd) &&
          (!q || `${r.nom} ${r.commanditaire}`.toLowerCase().includes(q.toLowerCase()))
      )
      .sort((a, b) => {
        const x = cle[tri](a)
        const y = cle[tri](b)
        return (x < y ? -1 : x > y ? 1 : 0) * dir
      })
  }, [requetes, statut, expMax, cmd, q, tri, dir])

  function changerTri(t: Tri) {
    if (tri === t) setDir(-dir)
    else {
      setTri(t)
      setDir(-1)
    }
  }

  function reset() {
    setQ('')
    setStatut('ALL')
    setExpMax('')
    setCmd('ALL')
    setTri('prime')
    setDir(-1)
  }

  /* ---------- création ---------- */
  async function soumettre() {
    if (!form) return
    const duree = parseInt(form.duree, 10)
    const prime = parseInt(form.prime, 10)
    const exp = Number(form.exp)
    const xp = Number(form.xp)
    const erreurs: string[] = []
    if (!form.nom.trim()) erreurs.push('Le nom est obligatoire.')
    if (!form.cmd.trim()) erreurs.push('Le commanditaire est obligatoire.')
    if (!(duree > 0)) erreurs.push('La durée doit être positive.')
    if (!(prime > 0)) erreurs.push('La prime doit être positive.')
    if (!Number.isInteger(exp) || exp < 0 || !Number.isInteger(xp) || xp < 0)
      erreurs.push('L’expérience doit être un nombre entier positif ou nul.')
    if (!form.per || form.per < new Date().toISOString().slice(0, 10))
      erreurs.push('La date de péremption ne peut pas être passée.')
    if (erreurs.length) {
      setErr(erreurs.join(' '))
      return
    }
    try {
      setBusy(true)
      await createRequete({
        nom: form.nom.trim(),
        description: form.desc.trim() || 'Aucune description.',
        commanditaire: form.cmd.trim(),
        dureeJours: duree,
        datePeremption: form.per,
        primeBronze: prime,
        expRecommandee: exp,
        xpGagnee: xp
      })
      setForm(null)
      setErr('')
      reset()
      await charger()
      toast(`Requête « ${form.nom.trim()} » créée. Clique dessus pour composer l’équipe.`)
    } catch (e) {
      setErr(messageErreur(e, 'La création a échoué.'))
    } finally {
      setBusy(false)
    }
  }

  /* ---------- détail ---------- */
  const sel = selId ? requetes.find(r => r.id === selId) ?? null : null

  async function action(
    fn: () => Promise<unknown>,
    message: string,
    touchePecule = false
  ) {
    try {
      setBusy(true)
      await fn()
      await charger()
      if (touchePecule) void refreshSolde()
      setMsg(message)
    } catch (e) {
      toast(messageErreur(e, 'Action impossible.'), false)
    } finally {
      setBusy(false)
    }
  }

  function fermerDetail() {
    setSelId(null)
    setMsg('')
  }

  if (loading) return <div className="loading">Consultation du tableau des quêtes…</div>

  return (
    <div className="view">
      <div className="page-head">
        <div>
          <h1 className="page-title">Quêtes</h1>
          <p className="page-sub">
            Requêtes des commanditaires. Clique sur un filtre pour trier, sur une
            quête pour la gérer.
          </p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setErr('')
            setForm(FORM_VIDE)
          }}
        >
          + Nouvelle requête
        </button>
      </div>

      {erreurChargement && <div className="alert-ko" role="alert">{erreurChargement}</div>}

      <div className="card card-stack">
        <div className="filter-line gap-12">
          <input
            className="input"
            style={{ flex: '1 1 260px', width: 'auto' }}
            aria-label="Rechercher une quête"
            placeholder="Rechercher une quête ou un commanditaire…"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <span className="small muted">Trier par</span>
          {([['prime', 'Prime'], ['date', 'Échéance'], ['exp', 'Exp. recommandée']] as [Tri, string][]).map(
            ([k, l]) => (
              <Chip
                key={k}
                label={l + (tri === k ? (dir < 0 ? ' ▼' : ' ▲') : '')}
                on={tri === k}
                onClick={() => changerTri(k)}
              />
            )
          )}
        </div>
        <div className="filter-line">
          <span className="filter-name">Statut</span>
          <Chip label="Toutes" count={requetes.length} on={statut === 'ALL'} onClick={() => setStatut('ALL')} />
          {(Object.keys(STATUTS_REQUETE) as StatutRequete[]).map(k => (
            <Chip
              key={k}
              label={STATUTS_REQUETE[k][0]}
              count={requetes.filter(r => r.statut === k).length}
              on={statut === k}
              onClick={() => setStatut(k)}
            />
          ))}
        </div>
        <div className="filter-line">
          <label className="label label-inline">
            Exp. recommandée max
            <input
              className="input input-auto input-sm"
              type="number"
              min="0"
              value={expMax}
              onChange={e => setExpMax(e.target.value)}
            />
          </label>
          <label className="label label-inline">
            Commanditaire
            <select
              className="input input-auto input-sm"
              value={cmd}
              onChange={e => setCmd(e.target.value)}
            >
              <option value="ALL">Tous</option>
              {commanditaires.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="card card-flat">
        <div style={{ minWidth: 860 }}>
          <div className="t-head" style={{ gridTemplateColumns: COLS }}>
            <span>Quête</span><span>Commanditaire</span><span>Exp. rec.</span><span>Prime</span>
            <span>Échéance</span><span>Statut</span><span>Durée</span>
          </div>
          {liste.map((r, i) => {
            const [label, couleur] = STATUTS_REQUETE[r.statut]
            return (
              <button
                key={r.id}
                type="button"
                className="t-row is-btn row-anim"
                aria-label={`Ouvrir la quête ${r.nom}`}
                style={{ gridTemplateColumns: COLS, animationDelay: delai(i) }}
                onClick={() => {
                  setSelId(r.id)
                  setForm(null)
                  setMsg('')
                  setLibresSeulement(false)
                }}
              >
                <b>{r.nom}</b>
                <span>{r.commanditaire}</span>
                <span>{r.expRecommandee}</span>
                <span>{fmt(r.primeBronze)}</span>
                <span>{formaterDate(r.datePeremption)}</span>
                <span><span className="tag" style={{ color: couleur }}>{label}</span></span>
                <span>{r.dureeJours} j</span>
              </button>
            )
          })}
          {liste.length === 0 && (
            <div className="t-empty">
              Aucune quête ne correspond à ces filtres.
              <br />
              <button type="button" className="btn btn-outline" onClick={reset}>
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---------- Créer une requête ---------- */}
      {form && (
        <Modal label="Créer une requête" onClose={() => setForm(null)}>
          <h2 className="dialog-title">Créer une requête</h2>
          <div className="form-grid">
            <label className="label">Nom
              <input className="input" placeholder="Ex. Escorte de la caravane" value={form.nom} onChange={e => setForm({ ...form, nom: e.target.value })} />
            </label>
            <label className="label">Commanditaire
              <input className="input" placeholder="Ex. Guilde des marchands" value={form.cmd} onChange={e => setForm({ ...form, cmd: e.target.value })} />
            </label>
            <label className="label">Durée estimée (jours)
              <input className="input" type="number" min="1" placeholder="Ex. 5" value={form.duree} onChange={e => setForm({ ...form, duree: e.target.value })} />
            </label>
            <label className="label">Date de péremption
              <input className="input" type="date" value={form.per} onChange={e => setForm({ ...form, per: e.target.value })} />
            </label>
            <label className="label">Prime (bronze)
              <input className="input" type="number" min="1" placeholder="Ex. 1800" value={form.prime} onChange={e => setForm({ ...form, prime: e.target.value })} />
            </label>
            <label className="label">Expérience recommandée
              <input className="input" type="number" min="0" placeholder="Ex. 100" value={form.exp} onChange={e => setForm({ ...form, exp: e.target.value })} />
            </label>
            <label className="label">XP gagnée par membre
              <input className="input" type="number" min="0" placeholder="Ex. 20" value={form.xp} onChange={e => setForm({ ...form, xp: e.target.value })} />
            </label>
          </div>
          <label className="label">Description
            <textarea className="input" rows={3} placeholder="Décris la mission en quelques lignes" value={form.desc} onChange={e => setForm({ ...form, desc: e.target.value })} />
          </label>
          {err && <div className="alert-ko" role="alert">{err}</div>}
          <div className="small muted">
            Les champs sont contrôlés : durée et prime positives, date non passée.
          </div>
          <div className="actions">
            <button type="button" className="btn" disabled={busy} onClick={() => void soumettre()}>Enregistrer</button>
            <button type="button" className="btn btn-outline" onClick={() => setForm(null)}>Annuler</button>
          </div>
        </Modal>
      )}

      {/* ---------- Détail d'une quête ---------- */}
      {sel && (
        <DetailQuete
          q={sel}
          aventuriers={aventuriers}
          requetes={requetes}
          msg={msg}
          busy={busy}
          libres={libresSeulement}
          onToggleLibres={() => setLibresSeulement(v => !v)}
          onClose={fermerDetail}
          onAdd={id =>
            void action(() => setEquipe(sel, [...sel.equipeIds, id]), '')
          }
          onRemove={id =>
            void action(() => setEquipe(sel, sel.equipeIds.filter(x => x !== id)), '')
          }
          onValidate={() =>
            void action(() => validerEquipe(sel.id), 'Équipe validée.')
          }
          onLaunch={() =>
            void action(
              () => lancerRequete(sel.id),
              `Quête lancée : acompte de ${fmt(sel.primeBronze * 0.2)} encaissé.`,
              true
            )
          }
          onClose2={ok =>
            void action(
              () => cloturerRequete(sel.id, ok),
              ok
                ? 'Mission réussie : solde, paiements, XP et repos appliqués.'
                : 'Mission échouée : pas de prime, paies réduites de 40 %, XP réduit et repos appliqués.',
              true
            )
          }
        />
      )}
    </div>
  )
}

/* ====================================================================== */

interface DetailProps {
  q: Requete
  aventuriers: Aventurier[]
  requetes: Requete[]
  msg: string
  busy: boolean
  libres: boolean
  onToggleLibres: () => void
  onClose: () => void
  onAdd: (id: number) => void
  onRemove: (id: number) => void
  onValidate: () => void
  onLaunch: () => void
  onClose2: (ok: boolean) => void
}

function DetailQuete(p: DetailProps) {
  const { q, aventuriers, requetes } = p
  const [label, couleur] = STATUTS_REQUETE[q.statut]
  const nouvelle = q.statut === 'NOUVELLE'
  const validee = q.statut === 'EQUIPE_VALIDEE'
  const enCours = q.statut === 'EN_COURS'
  const terminee = q.statut === 'REUSSIE' || q.statut === 'ECHOUEE'

  const cout = coutEquipe(q, aventuriers)
  const cur = terminee ? 5 : enCours ? 4 : validee ? 3 : q.equipeIds.length ? 2 : 1
  const equipe = q.equipeIds
    .map(id => aventuriers.find(a => a.id === id))
    .filter((a): a is Aventurier => !!a)
  const tq = computeQuestSuccess(equipe, q.expRecommandee)

  const guilde = aventuriers
    .map(a => ({ a, v: disponibilite(a, requetes), dans: q.equipeIds.includes(a.id) }))
    .filter(o => !p.libres || o.dans || o.v.k === 'libre')

  return (
    <Modal label="Détail de la quête" maxWidth={1020} onClose={p.onClose}>
      <div className="page-head" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <div style={{ minWidth: 0 }}>
          <div className="filter-line" style={{ gap: 10 }}>
            <h2 className="dialog-title" style={{ fontSize: 24 }}>{q.nom}</h2>
            <span className="tag" style={{ color: couleur }}>{label}</span>
          </div>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.5 }}>
            {q.description}
            <br />
            {q.commanditaire} · exp. recommandée {q.expRecommandee} · {q.dureeJours} jours · échéance {formaterDate(q.datePeremption)}
          </p>
        </div>
        <button type="button" className="chip chip-close" aria-label="Fermer le détail" onClick={p.onClose}>×</button>
      </div>

      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 18px', padding: '12px 14px', borderRadius: 10 }}>
        {ETAPES.map((l, i) => {
          const k = i + 1
          const fait = k < cur
          const courant = k === cur
          return (
            <div key={l} style={{ flex: '1 1 130px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  flex: '0 0 28px', height: 28, borderRadius: 14, display: 'inline-flex',
                  alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13,
                  border: `2px solid ${fait ? 'var(--ok)' : courant ? 'var(--gold)' : 'var(--bd)'}`,
                  background: courant ? 'var(--gold)' : 'transparent',
                  color: fait ? 'var(--ok)' : courant ? 'var(--bg)' : 'var(--mu)',
                  transition: 'background .3s, border-color .3s'
                }}
              >
                {fait ? '✓' : k}
              </span>
              <span style={{ fontSize: 13, color: courant ? 'var(--tx)' : 'var(--mu)', fontWeight: courant ? 700 : 500 }}>{l}</span>
            </div>
          )
        })}
      </div>

      {p.msg && <div className="alert-ok">✓ {p.msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
        <Stat titre="Prime" valeur={fmt(q.primeBronze)} />
        <Stat
          titre="Chance de réussite (Tq)"
          valeur={formatChance(tq)}
          couleur={tq === null ? undefined : tq >= 0.6 ? 'var(--ok)' : tq >= 0.4 ? 'var(--wa)' : 'var(--ko)'}
        />
        <Stat
          titre="Coût de l’équipe / prime"
          valeur={q.equipeIds.length ? `${Math.round((100 * cout) / q.primeBronze)} %` : '—'}
          couleur={cout > q.primeBronze ? 'var(--ko)' : 'var(--ok)'}
        />
      </div>

      {(nouvelle || validee) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start' }}>
          <section style={{ flex: '1.2 1 440px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="page-head" style={{ alignItems: 'center' }}>
              <h3 className="card-title">Aventuriers de la guilde</h3>
              {nouvelle && (
                <Chip label="Seulement les disponibles" on={p.libres} onClick={p.onToggleLibres} />
              )}
            </div>
            <p className="small muted" style={{ margin: 0 }}>
              Seuls les aventuriers disponibles peuvent être ajoutés. Les autres affichent leur
              situation : en mission, réservé (équipe validée ailleurs) ou en repos.
            </p>
            {guilde.map(({ a, v, dans }, i) => (
              <div
                key={a.id}
                className="row-anim"
                style={{
                  animationDelay: delai(i), display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 12px', borderRadius: 10,
                  border: `1px solid ${dans ? 'var(--ok)' : 'var(--bd)'}`,
                  background: v.k === 'libre' || dans ? 'var(--s)' : 'var(--s2)'
                }}
              >
                <span className="avatar avatar-lg">{initiales(a.nom)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 15 }}>{a.nom}</b>
                  <div className="small muted">
                    {a.specialites.map(s => NOMS_SPECIALITES[s] ?? s).join(', ')} · {a.experience} xp · {fmt(a.tauxJournalierBronze)} / jour
                  </div>
                  <div className="small" style={{ marginTop: 4 }}>
                    <span className="tag" style={{ color: dans ? 'var(--ok)' : v.c }}>{dans ? 'Dans l’équipe' : v.tag}</span>{' '}
                    <span className="muted">{dans ? 'Sélectionné pour cette quête' : v.info}</span>
                  </div>
                </div>
                {nouvelle && !dans && v.k === 'libre' && (
                  <button type="button" className="btn" disabled={p.busy} aria-label={`Ajouter ${a.nom}`} onClick={() => p.onAdd(a.id)}>
                    Ajouter
                  </button>
                )}
                {dans && <span className="tag" style={{ color: 'var(--ok)' }}>✓ Ajouté</span>}
              </div>
            ))}
          </section>

          <section style={{ flex: '1 1 320px', minWidth: 0 }}>
            <div className="card card-stack" style={{ gap: 10 }}>
              <div className="page-head" style={{ alignItems: 'center', flexWrap: 'nowrap' }}>
                <h3 className="card-title">Équipe sélectionnée ({equipe.length})</h3>
                <span className="tag" style={{ color: validee ? 'var(--ok)' : 'var(--wa)' }}>
                  {validee ? 'Validée' : 'Non validée'}
                </span>
              </div>
              {equipe.length === 0 && (
                <div className="small muted" style={{ padding: 14, border: '1px dashed var(--bd)', borderRadius: 10, fontSize: 14 }}>
                  Aucun aventurier sélectionné. Clique sur « Ajouter » dans la liste.
                </div>
              )}
              {equipe.map(m => (
                <div
                  key={m.id}
                  className="row-anim"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 12px', border: '1px solid var(--bd)', borderRadius: 10, background: 'var(--s2)' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <b>{m.nom}</b>
                    <div className="small muted">{fmt(m.tauxJournalierBronze)} / jour</div>
                  </div>
                  {nouvelle && (
                    <button type="button" className="btn btn-outline btn-sm" disabled={p.busy} aria-label={`Retirer ${m.nom}`} onClick={() => p.onRemove(m.id)}>
                      Retirer
                    </button>
                  )}
                </div>
              ))}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, borderTop: '1px solid var(--bd)', paddingTop: 10 }}>
                <span className="muted">Coût de l’équipe ({q.dureeJours} j)</span>
                <b>{fmt(cout)}</b>
              </div>
              {nouvelle && (
                <>
                  <button
                    type="button"
                    className="btn"
                    disabled={p.busy || !equipe.length}
                    style={{ opacity: equipe.length ? 1 : 0.5 }}
                    onClick={p.onValidate}
                  >
                    Valider l’équipe
                  </button>
                  <div className="small muted" style={{ fontSize: 12 }}>
                    La validation verrouille l’équipe : elle ne sera plus modifiable.
                  </div>
                </>
              )}
              {validee && (
                <>
                  <button type="button" className="btn" disabled={p.busy || !MISSIONS_PRETES} style={{ opacity: MISSIONS_PRETES ? 1 : 0.5 }} onClick={p.onLaunch}>
                    Lancer la quête (acompte 20 % : {fmt(q.primeBronze * 0.2)})
                  </button>
                  {!MISSIONS_PRETES && (
                    <div className="small muted">Le lancement des quêtes arrive bientôt.</div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {enCours && (
        <div className="card card-stack">
          <h3 className="card-title">Mission en cours</h3>
          <div className="muted" style={{ fontSize: 14 }}>
            Équipe en mission : {equipe.map(m => m.nom).join(', ') || 'aucun'}. Acompte de {fmt(q.primeBronze * 0.2)} déjà encaissé.
          </div>
          <div className="actions">
            <button type="button" className="btn" disabled={p.busy || !MISSIONS_PRETES} onClick={() => p.onClose2(true)}>Clôturer : succès</button>
            <button type="button" className="btn btn-danger" disabled={p.busy || !MISSIONS_PRETES} onClick={() => p.onClose2(false)}>Clôturer : échec</button>
          </div>
        </div>
      )}

      {q.statut === 'REJETEE' && (
        <div className="alert-ko">Requête expirée sans équipe validée.</div>
      )}

      {terminee && (
        <div className="card card-stack" style={{ gap: 8 }}>
          <h3 className="card-title">Résultat de la mission</h3>
          <div className="muted" style={{ fontSize: 14, lineHeight: 1.6 }}>
            {q.statut === 'REUSSIE'
              ? 'Mission réussie : solde de 80 % encaissé, aventuriers payés, expérience gagnée, repos appliqué, équipements usés.'
              : 'Mission échouée : aucune prime, paies réduites de 40 %, expérience réduite, repos appliqué.'}
          </div>
          <div style={{ fontSize: 14 }}>Équipe : {equipe.map(m => m.nom).join(', ') || 'aucun'}</div>
        </div>
      )}

      <div className="actions">
        <button type="button" className="btn btn-outline" onClick={p.onClose}>Fermer</button>
      </div>
    </Modal>
  )
}

function Stat({ titre, valeur, couleur }: { titre: string; valeur: string; couleur?: string }) {
  return (
    <div className="card card-hover" style={{ padding: 14 }}>
      <div className="small muted">{titre}</div>
      <div style={{ fontFamily: 'Cinzel, Georgia, serif', fontSize: 22, fontWeight: 600, marginTop: 4, color: couleur }}>
        {valeur}
      </div>
    </div>
  )
}

export default Quests
