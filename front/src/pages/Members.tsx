import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  getAventuriers,
  createAventurier,
  updateAventurier,
  deleteAventurier
} from '../services/aventuriers'
import { getRequetes } from '../services/requetes'
import { ApiError } from '../services/api'
import type { Aventurier, Specialite } from '../types/models'
import type { Requete } from '../types/requetes'
import Chip from '../components/Chip'
import Modal from '../components/Modal'
import { useApp } from '../context/AppContext'
import {
  NOMS_SPECIALITES,
  delai,
  disponibilite,
  fmt,
  initiales,
  messageErreur
} from '../lib'
import type { CleDispo } from '../lib'

const SPECIALITES: Specialite[] = [
  'ARCHER',
  'BARBARE',
  'PALADIN',
  'MAGE_ARCANIQUE',
  'PRETRE',
  'GEOMANCIEN',
  'ALCHIMISTE',
  'FORGERON',
  'ENCHANTEUR',
  'MESSAGER',
  'AUTRE'
]

// Taux journalier = TAUX_BASE + 1,5 × expérience (règle affichée par la maquette)
const TAUX_BASE = 20
const tauxPour = (xp: number) => Math.round(TAUX_BASE + 1.5 * xp)

type Tri = 'nom' | 'xp' | 'taux'

const COLS =
  'minmax(0,2fr) minmax(0,1.6fr) minmax(0,.6fr) minmax(0,1fr) minmax(0,2.4fr) minmax(0,.9fr)'

interface FormState {
  id: number
  nom: string
  xp: string
  sp: Specialite[]
}

const VIDE: FormState = { id: 0, nom: '', xp: '', sp: [] }

function Members() {
  const { toast, refreshSolde } = useApp()
  const [aventuriers, setAventuriers] = useState<Aventurier[]>([])
  const [requetes, setRequetes] = useState<Requete[]>([])
  const [loading, setLoading] = useState(true)
  const [erreurChargement, setErreurChargement] = useState('')

  const [q, setQ] = useState('')
  const [situation, setSituation] = useState<'ALL' | CleDispo>('ALL')
  const [spec, setSpec] = useState<'ALL' | Specialite>('ALL')
  const [tri, setTri] = useState<Tri>('nom')
  const [dir, setDir] = useState(1)

  const [form, setForm] = useState<FormState | null>(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  const charger = useCallback(async () => {
    try {
      setErreurChargement('')
      setAventuriers(await getAventuriers())
      // Les requêtes servent à expliquer la disponibilité (mission, réservé).
      try {
        setRequetes(await getRequetes())
      } catch {
        setRequetes([])
      }
    } catch (e) {
      setErreurChargement(
        messageErreur(e, 'Impossible de charger les aventuriers.')
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void charger()
  }, [charger])

  const dispos = useMemo(
    () => new Map(aventuriers.map(a => [a.id, disponibilite(a, requetes)])),
    [aventuriers, requetes]
  )

  const compte = (k: CleDispo) =>
    aventuriers.filter(a => dispos.get(a.id)?.k === k).length

  const liste = useMemo(() => {
    const cle: Record<Tri, (a: Aventurier) => string | number> = {
      nom: a => a.nom,
      xp: a => a.experience,
      taux: a => a.tauxJournalierBronze
    }
    return aventuriers
      .filter(
        a =>
          (situation === 'ALL' || dispos.get(a.id)?.k === situation) &&
          (spec === 'ALL' || a.specialites.includes(spec)) &&
          (!q || a.nom.toLowerCase().includes(q.toLowerCase()))
      )
      .sort((a, b) => {
        const x = cle[tri](a)
        const y = cle[tri](b)
        return (x < y ? -1 : x > y ? 1 : 0) * dir
      })
  }, [aventuriers, dispos, situation, spec, q, tri, dir])

  function changerTri(t: Tri) {
    if (tri === t) setDir(-dir)
    else {
      setTri(t)
      setDir(t === 'nom' ? 1 : -1)
    }
  }

  function reset() {
    setQ('')
    setSituation('ALL')
    setSpec('ALL')
    setTri('nom')
    setDir(1)
  }

  function ouvrir(a?: Aventurier) {
    setErr('')
    setForm(
      a
        ? { id: a.id, nom: a.nom, xp: String(a.experience), sp: [...a.specialites] }
        : VIDE
    )
  }

  async function enregistrer() {
    if (!form) return
    const nom = form.nom.trim()
    const xp = Number(form.xp)
    const erreurs: string[] = []
    if (!nom) erreurs.push('Le nom est obligatoire.')
    if (form.xp.trim() === '' || !Number.isInteger(xp) || xp < 0)
      erreurs.push('L’expérience doit être un nombre positif ou nul.')
    if (!form.sp.length) erreurs.push('Choisis au moins une spécialité.')
    if (erreurs.length) {
      setErr(erreurs.join(' '))
      return
    }

    const payload = {
      nom,
      specialites: form.sp,
      experience: xp,
      tauxBaseBronze: TAUX_BASE
    }
    try {
      setSaving(true)
      if (form.id) await updateAventurier(form.id, payload)
      else await createAventurier(payload)
      setForm(null)
      reset()
      await charger()
      toast(
        form.id
          ? `« ${nom} » modifié : spécialités et taux mis à jour.`
          : `« ${nom} » ajouté à la guilde.`
      )
    } catch (e) {
      setErr(messageErreur(e, 'Enregistrement impossible.'))
    } finally {
      setSaving(false)
    }
  }

  async function supprimer() {
    if (!form?.id) return
    if (!window.confirm(`Supprimer ${form.nom} de la guilde ?`)) return
    try {
      await deleteAventurier(form.id)
      setForm(null)
      await charger()
      void refreshSolde()
      toast(`${form.nom} a quitté la guilde.`)
    } catch (e) {
      setErr(
        e instanceof ApiError && e.status === 409
          ? 'Cet aventurier appartient à une équipe ou est en mission. Il ne peut pas être supprimé.'
          : messageErreur(e, 'La suppression a échoué.')
      )
    }
  }

  if (loading) return <div className="loading">Consultation du registre de la guilde…</div>

  const xpForm = form && Number(form.xp) >= 0 ? Number(form.xp) || 0 : 0

  return (
    <div className="view">
      <div className="page-head">
        <div>
          <h1 className="page-title">Aventuriers</h1>
          <p className="page-sub">
            Taux journalier = 20 + 1,5 × expérience (bronze par jour). La
            disponibilité indique pourquoi un aventurier ne peut pas partir.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => ouvrir()}>
          + Nouvel aventurier
        </button>
      </div>

      {erreurChargement && <div className="alert-ko" role="alert">{erreurChargement}</div>}

      <div className="card card-stack">
        <div className="filter-line gap-12">
          <input
            className="input"
            style={{ flex: '1 1 220px', width: 'auto' }}
            aria-label="Rechercher un aventurier"
            placeholder="Rechercher un nom…"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <span className="small muted">Trier par</span>
          {([['nom', 'Nom'], ['xp', 'XP'], ['taux', 'Taux']] as [Tri, string][]).map(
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
          <span className="filter-name">Situation</span>
          {([
            ['ALL', 'Tous', aventuriers.length],
            ['libre', 'Disponibles', compte('libre')],
            ['mission', 'En mission', compte('mission')],
            ['reserve', 'Réservés', compte('reserve')],
            ['repos', 'En repos', compte('repos')]
          ] as ['ALL' | CleDispo, string, number][]).map(([k, l, n]) => (
            <Chip key={k} label={l} count={n} on={situation === k} onClick={() => setSituation(k)} />
          ))}
          <label className="label label-inline">
            Spécialité
            <select
              className="input input-auto input-sm"
              value={spec}
              onChange={e => setSpec(e.target.value as 'ALL' | Specialite)}
            >
              <option value="ALL">Toutes</option>
              {SPECIALITES.map(s => (
                <option key={s} value={s}>{NOMS_SPECIALITES[s]}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="card card-flat">
        <div className="t-min">
          <div className="t-head" style={{ gridTemplateColumns: COLS }}>
            <span>Nom</span><span>Spécialités</span><span>XP</span>
            <span>Taux / jour</span><span>Disponibilité</span><span />
          </div>
          {liste.map((a, i) => {
            const v = dispos.get(a.id)!
            return (
              <div
                key={a.id}
                className="t-row row-anim"
                style={{ gridTemplateColumns: COLS, animationDelay: delai(i) }}
              >
                <span className="name-cell">
                  <span className="avatar">{initiales(a.nom)}</span>
                  <b>{a.nom}</b>
                </span>
                <span>{a.specialites.map(s => NOMS_SPECIALITES[s] ?? s).join(', ')}</span>
                <span>{a.experience}</span>
                <span>{fmt(a.tauxJournalierBronze)}</span>
                <span>
                  <span className="tag" style={{ color: v.c }}>{v.tag}</span>
                  <span className="sub-info">{v.info || 'Peut partir en mission'}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  aria-label={`Modifier ${a.nom}`}
                  onClick={() => ouvrir(a)}
                >
                  Modifier
                </button>
              </div>
            )
          })}
          {liste.length === 0 && (
            <div className="t-empty">
              Aucun aventurier ne correspond à ces filtres.
              <br />
              <button type="button" className="btn btn-outline" onClick={reset}>
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </div>
      </div>

      {form && (
        <Modal
          label={form.id ? 'Modifier un aventurier' : 'Créer un aventurier'}
          maxWidth={640}
          onClose={() => setForm(null)}
        >
          <h2 className="dialog-title">
            {form.id ? 'Modifier un aventurier' : 'Créer un aventurier'}
          </h2>
          <div className="form-grid">
            <label className="label">
              Nom
              <input
                className="input"
                placeholder="Ex. Kael Brisefer"
                value={form.nom}
                onChange={e => setForm({ ...form, nom: e.target.value })}
              />
            </label>
            <label className="label">
              Expérience (XP)
              <input
                className="input"
                type="number"
                min="0"
                placeholder="Ex. 42"
                value={form.xp}
                onChange={e => setForm({ ...form, xp: e.target.value })}
              />
            </label>
          </div>
          <div className="label">
            Spécialités (clique pour ajouter ou retirer)
            <div className="filter-line" style={{ marginTop: 2 }}>
              {SPECIALITES.map(s => {
                const on = form.sp.includes(s)
                return (
                  <Chip
                    key={s}
                    className="chip-spec"
                    label={(on ? '✓ ' : '') + NOMS_SPECIALITES[s]}
                    on={on}
                    onClick={() =>
                      setForm({
                        ...form,
                        sp: on ? form.sp.filter(x => x !== s) : [...form.sp, s]
                      })
                    }
                  />
                )
              })}
            </div>
          </div>
          <div className="card muted" style={{ fontSize: 14 }}>
            Taux journalier calculé automatiquement : 20 + 1,5 × expérience.
            Pour {xpForm} XP : <b style={{ color: 'var(--tx)' }}>{fmt(tauxPour(xpForm))} par jour</b>.
          </div>
          {err && <div className="alert-ko" role="alert">{err}</div>}
          <div className="actions">
            <button type="button" className="btn" disabled={saving} onClick={() => void enregistrer()}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setForm(null)}>
              Annuler
            </button>
            {form.id > 0 && (
              <button
                type="button"
                className="btn btn-danger"
                style={{ marginLeft: 'auto' }}
                onClick={() => void supprimer()}
              >
                Supprimer
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

export default Members
