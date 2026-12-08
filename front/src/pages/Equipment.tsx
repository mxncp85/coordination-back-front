import { useCallback, useEffect, useState } from 'react'

import {
  getEquipements,
  purchaseEquipement,
  repairEquipement
} from '../services/equipements'
import {
  getConsommables,
  acheterConsommable,
  acheterManquants
} from '../services/consommables'
import type { Equipement, StatutEquipement } from '../types/models'
import type { Consommable } from '../types/requetes'
import Chip from '../components/Chip'
import Modal from '../components/Modal'
import { useApp } from '../context/AppContext'
import { delai, fmt, messageErreur } from '../lib'

const NOMS_TYPES: Record<string, string> = {
  ARME: 'Arme',
  ARMURE: 'Armure',
  ACCESSOIRE: 'Accessoire',
  AUTRE: 'Autre'
}

const STATUTS: Record<StatutEquipement, [string, string]> = {
  DISPONIBLE: ['Disponible', 'var(--ok)'],
  EMPRUNTE: ['Emprunté', 'var(--wa)'],
  EN_REPARATION: ['En réparation', 'var(--ko)']
}

// Catalogue d'achat de la maquette (les types suivent l'énumération du back)
const CATALOGUE = [
  { nom: 'Épée courte', type: 'ARME', max: 90, prix: 300 },
  { nom: 'Arc long', type: 'ARME', max: 80, prix: 400 },
  { nom: 'Bouclier de fer', type: 'ARMURE', max: 120, prix: 450 },
  { nom: 'Cape de voyage', type: 'ARMURE', max: 60, prix: 150 },
  { nom: 'Grimoire runique', type: 'ACCESSOIRE', max: 70, prix: 500 },
  { nom: 'Bâton de soin', type: 'ACCESSOIRE', max: 60, prix: 350 }
]

const COLS_EQ = 'minmax(0,2fr) minmax(0,1fr) minmax(0,1.6fr) minmax(0,2fr) minmax(0,1fr)'
const COLS_CONS = 'minmax(0,1.6fr) minmax(0,.7fr) minmax(0,.7fr) minmax(0,.9fr) minmax(0,1.6fr)'

function Equipment() {
  const { toast, solde, refreshSolde } = useApp()
  const [equipements, setEquipements] = useState<Equipement[]>([])
  const [consommables, setConsommables] = useState<Consommable[]>([])
  const [erreurCons, setErreurCons] = useState('')
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')

  const [statut, setStatut] = useState<'ALL' | StatutEquipement>('ALL')
  const [type, setType] = useState('ALL')
  const [achat, setAchat] = useState(false)

  const charger = useCallback(async () => {
    try {
      setErreur('')
      setEquipements(await getEquipements())
    } catch (e) {
      setErreur(messageErreur(e, 'Impossible de charger les équipements.'))
    } finally {
      setLoading(false)
    }
    try {
      setErreurCons('')
      setConsommables(await getConsommables())
    } catch (e) {
      setErreurCons(messageErreur(e, 'Impossible de charger les consommables.'))
    }
  }, [])

  useEffect(() => {
    void charger()
  }, [charger])

  const liste = equipements.filter(
    e => (statut === 'ALL' || e.statut === statut) && (type === 'ALL' || e.type === type)
  )
  const types = Array.from(new Set(equipements.map(e => e.type)))

  function reset() {
    setStatut('ALL')
    setType('ALL')
  }

  async function reparer(e: Equipement) {
    try {
      await repairEquipement(e.id)
      await charger()
      void refreshSolde()
      toast(`« ${e.nom} » réparé : durabilité remise au maximum.`)
    } catch (err) {
      toast(messageErreur(err, 'La réparation a échoué.'), false)
    }
  }

  async function acheter(c: (typeof CATALOGUE)[number]) {
    if (solde !== null && solde < c.prix) {
      toast(`Fonds insuffisants pour « ${c.nom} » : il manque ${fmt(c.prix - solde)}.`, false)
      return
    }
    try {
      await purchaseEquipement({
        nom: c.nom,
        type: c.type,
        durabiliteMax: c.max,
        prixAchatBronze: c.prix
      })
      await charger()
      void refreshSolde()
      toast(`« ${c.nom} » acheté pour ${fmt(c.prix)}.`)
    } catch (err) {
      toast(messageErreur(err, 'L’achat a échoué.'), false)
    }
  }

  async function acheterCons(c: Consommable, n: number) {
    const total = n * c.prixUnitaireBronze
    if (solde !== null && solde < total) {
      toast(`Fonds insuffisants : il manque ${fmt(total - solde)}.`, false)
      return
    }
    try {
      await acheterConsommable(c.id, n)
      await charger()
      void refreshSolde()
      toast(`${n} × ${c.nom} acheté(s) pour ${fmt(total)}.`)
    } catch (err) {
      toast(messageErreur(err, 'L’achat a échoué.'), false)
    }
  }

  async function autoAchat() {
    const total = consommables.reduce(
      (s, c) => s + Math.max(0, c.besoin - c.stock) * c.prixUnitaireBronze,
      0
    )
    if (!total) {
      toast('Rien à acheter : tous les stocks couvrent le besoin.')
      return
    }
    if (solde !== null && solde < total) {
      toast(`Fonds insuffisants : il manque ${fmt(total - solde)}.`, false)
      return
    }
    try {
      await acheterManquants()
      await charger()
      void refreshSolde()
      toast(`Consommables manquants achetés pour ${fmt(total)}.`)
    } catch (err) {
      toast(messageErreur(err, 'L’achat a échoué.'), false)
    }
  }

  if (loading) return <div className="loading">Inventaire en cours de consultation…</div>

  return (
    <div className="view">
      <div className="page-head">
        <div>
          <h1 className="page-title">Équipements</h1>
          <p className="page-sub">
            Durabilité, statut (disponible, emprunté, en réparation) et consommables.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setAchat(true)}>
          + Acheter un équipement
        </button>
      </div>

      {erreur && <div className="alert-ko" role="alert">{erreur}</div>}

      <div className="card card-stack">
        <div className="filter-line">
          <span className="filter-name">Statut</span>
          <Chip label="Tous" count={equipements.length} on={statut === 'ALL'} onClick={() => setStatut('ALL')} />
          {(Object.keys(STATUTS) as StatutEquipement[]).map(k => (
            <Chip
              key={k}
              label={STATUTS[k][0]}
              count={equipements.filter(e => e.statut === k).length}
              on={statut === k}
              onClick={() => setStatut(k)}
            />
          ))}
        </div>
        <div className="filter-line">
          <span className="filter-name">Type</span>
          <Chip label="Tous" on={type === 'ALL'} onClick={() => setType('ALL')} />
          {types.map(t => (
            <Chip key={t} label={NOMS_TYPES[t] ?? t} on={type === t} onClick={() => setType(t)} />
          ))}
        </div>
      </div>

      <div className="card card-flat">
        <div style={{ minWidth: 760 }}>
          <div className="t-head" style={{ gridTemplateColumns: COLS_EQ }}>
            <span>Équipement</span><span>Type</span><span>Durabilité</span><span>Statut</span><span />
          </div>
          {liste.map((e, i) => {
            const [tag, couleur] = STATUTS[e.statut] ?? [e.statut, 'var(--mu)']
            const pct = e.durabiliteMax ? Math.round((100 * e.durabiliteActuelle) / e.durabiliteMax) : 0
            const info = e.requeteNom
              ? `Pour « ${e.requeteNom} »`
              : e.durabiliteActuelle === 0
                ? 'Durabilité épuisée'
                : ''
            return (
              <div
                key={e.id}
                className="t-row row-anim"
                style={{ gridTemplateColumns: COLS_EQ, animationDelay: delai(i) }}
              >
                <b>{e.nom}</b>
                <span>{NOMS_TYPES[e.type] ?? e.type}</span>
                <span>
                  <span className="bar">
                    <i style={{ width: `${pct}%`, background: e.durabiliteActuelle ? 'var(--gold)' : 'var(--ko)' }} />
                  </span>
                  <span className="small muted">{e.durabiliteActuelle} / {e.durabiliteMax}</span>
                </span>
                <span>
                  <span className="tag" style={{ color: couleur }}>{tag}</span>
                  <span className="sub-info">{info}</span>
                </span>
                {e.durabiliteActuelle < e.durabiliteMax && e.statut !== 'EMPRUNTE' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    aria-label={`Réparer ${e.nom}`}
                    onClick={() => void reparer(e)}
                  >
                    Réparer
                  </button>
                )}
              </div>
            )
          })}
          {liste.length === 0 && (
            <div className="t-empty">
              Aucun équipement ne correspond à ces filtres.
              <br />
              <button type="button" className="btn btn-outline" onClick={reset}>
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="page-head" style={{ alignItems: 'center', marginBottom: 8 }}>
          <h2 className="card-title">Consommables</h2>
          <button type="button" className="btn btn-outline" onClick={() => void autoAchat()}>
            Acheter les manquants
          </button>
        </div>
        {erreurCons && <div className="alert-ko" role="alert">{erreurCons}</div>}
        <div
          className="t-head"
          style={{ gridTemplateColumns: COLS_CONS, padding: '8px 0' }}
        >
          <span>Nom</span><span>Stock</span><span>Besoin</span><span>Prix unitaire</span><span />
        </div>
        {consommables.map((c, i) => {
          const manque = c.stock < c.besoin
          return (
            <div
              key={c.id}
              className="t-row row-anim"
              style={{ gridTemplateColumns: COLS_CONS, padding: '10px 0', animationDelay: delai(i) }}
            >
              <span>{c.nom}</span>
              <b style={{ color: manque ? 'var(--ko)' : 'var(--ok)' }}>
                {c.stock}{manque ? ' (manque)' : ''}
              </b>
              <span>{c.besoin}</span>
              <span>{fmt(c.prixUnitaireBronze)}</span>
              <span className="actions" style={{ gap: 8 }}>
                <button type="button" className="btn btn-outline btn-xs" aria-label={`Acheter 1 ${c.nom}`} onClick={() => void acheterCons(c, 1)}>+ 1</button>
                <button type="button" className="btn btn-outline btn-xs" aria-label={`Acheter 5 ${c.nom}`} onClick={() => void acheterCons(c, 5)}>+ 5</button>
              </span>
            </div>
          )
        })}
      </div>

      {achat && (
        <Modal label="Acheter un équipement" maxWidth={720} onClose={() => setAchat(false)}>
          <div className="page-head" style={{ alignItems: 'center' }}>
            <h2 className="dialog-title">Acheter un équipement</h2>
            <span className="tag" style={{ color: 'var(--gold)' }}>
              Trésor : {solde === null ? '…' : fmt(solde)}
            </span>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Choisis un article du catalogue. Le prix est débité du trésor et une
            transaction « Achat » est enregistrée.
          </p>
          {CATALOGUE.map((c, i) => (
            <div
              key={c.nom}
              className="row-anim card card-hover"
              style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 10, animationDelay: delai(i) }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{c.nom}</b>
                <div className="small muted">{NOMS_TYPES[c.type]} · durabilité {c.max}</div>
              </div>
              <b style={{ color: 'var(--gold)' }}>{fmt(c.prix)}</b>
              <button
                type="button"
                className="btn"
                style={{ opacity: solde === null || solde >= c.prix ? 1 : 0.5 }}
                aria-label={`Acheter ${c.nom}`}
                onClick={() => void acheter(c)}
              >
                Acheter
              </button>
            </div>
          ))}
          <div className="actions">
            <button type="button" className="btn btn-outline" onClick={() => setAchat(false)}>
              Fermer
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export default Equipment
