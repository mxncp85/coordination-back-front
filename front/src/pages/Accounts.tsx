import { useCallback, useEffect, useState } from 'react'

import { getTransactions, createTransaction } from '../services/comptes'
import type { Transaction, TypeTransaction } from '../services/comptes'
import Chip from '../components/Chip'
import { useApp } from '../context/AppContext'
import { delai, fmt, formaterDate, messageErreur } from '../lib'

const TYPES: Record<TypeTransaction, string> = {
  ACOMPTE: 'Acompte',
  SOLDE: 'Solde',
  PAIEMENT_AVENTURIER: 'Paiement aventurier',
  ACHAT: 'Achat',
  MANUEL: 'Manuel'
}

const COLS = 'minmax(0,1fr) minmax(0,3fr) minmax(0,1.6fr) minmax(0,1.4fr)'

function Accounts() {
  const { solde, refreshSolde, toast } = useApp()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [filtre, setFiltre] = useState<'ALL' | TypeTransaction>('ALL')
  const [montant, setMontant] = useState('')
  const [libelle, setLibelle] = useState('')
  const [saving, setSaving] = useState(false)

  const charger = useCallback(async () => {
    try {
      setErreur('')
      const data = await getTransactions(0, 50)
      setTransactions(data.content)
    } catch (e) {
      setErreur(messageErreur(e, 'Impossible de charger les informations du compte.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void charger()
  }, [charger])

  async function mouvement(sens: 'CREDIT' | 'DEBIT') {
    const m = Number(montant)
    const l = libelle.trim()
    if (montant.trim() === '' || !Number.isSafeInteger(m) || m <= 0) {
      toast('Saisis un montant positif.', false)
      return
    }
    if (!l) {
      toast('Saisis un libellé.', false)
      return
    }
    if (sens === 'DEBIT' && solde !== null && m > solde) {
      toast(`Retrait impossible : le trésor ne contient que ${fmt(solde)}.`, false)
      return
    }
    try {
      setSaving(true)
      await createTransaction({ montantBronze: m, sens, libelle: l })
      setMontant('')
      setLibelle('')
      await Promise.all([charger(), refreshSolde()])
      toast(`${sens === 'CREDIT' ? 'Ajout' : 'Retrait'} de ${fmt(m)} enregistré.`)
    } catch (e) {
      toast(messageErreur(e, 'L’opération a échoué.'), false)
    } finally {
      setSaving(false)
    }
  }

  const liste = transactions.filter(t => filtre === 'ALL' || t.type === filtre)

  if (loading) return <div className="loading">Ouverture du coffre de la guilde…</div>

  return (
    <div className="view">
      <div>
        <h1 className="page-title">Trésorerie</h1>
        <p className="page-sub">Solde, historique des transactions et mouvements manuels.</p>
      </div>

      {erreur && <div className="alert-ko" role="alert">{erreur}</div>}

      <div className="filter-line" style={{ gap: 16, alignItems: 'stretch' }}>
        <div className="card card-hover" style={{ flex: '1 1 260px' }}>
          <div className="small muted">Trésor disponible</div>
          <div style={{ fontFamily: 'Cinzel, Georgia, serif', fontSize: 32, fontWeight: 600, color: 'var(--gold)', marginTop: 6 }}>
            {solde === null ? '…' : fmt(solde)}
          </div>
        </div>
        <div className="card" style={{ flex: '2 1 400px' }}>
          <h2 className="card-title" style={{ marginBottom: 10 }}>Mouvement manuel</h2>
          <div className="actions">
            <input
              className="input"
              style={{ width: 175 }}
              type="number"
              min="1"
              aria-label="Montant en bronze"
              placeholder="Montant (bronze)"
              value={montant}
              onChange={e => setMontant(e.target.value)}
            />
            <input
              className="input"
              style={{ flex: '1 1 160px', width: 'auto' }}
              aria-label="Libellé"
              placeholder="Libellé"
              value={libelle}
              onChange={e => setLibelle(e.target.value)}
            />
            <button type="button" className="btn" disabled={saving} onClick={() => void mouvement('CREDIT')}>
              + Ajouter
            </button>
            <button type="button" className="btn btn-danger" disabled={saving} onClick={() => void mouvement('DEBIT')}>
              − Retirer
            </button>
          </div>
        </div>
      </div>

      <div className="card card-flat">
        <div style={{ minWidth: 640 }}>
          <div className="card-title" style={{ padding: '16px 18px 8px', fontWeight: 600 }}>
            Historique des transactions
          </div>
          <div className="filter-line" style={{ padding: '4px 18px 12px' }}>
            <Chip label="Toutes" count={transactions.length} on={filtre === 'ALL'} onClick={() => setFiltre('ALL')} />
            {(Object.keys(TYPES) as TypeTransaction[]).map(k => (
              <Chip
                key={k}
                label={TYPES[k]}
                count={transactions.filter(t => t.type === k).length}
                on={filtre === k}
                onClick={() => setFiltre(k)}
              />
            ))}
          </div>
          <div className="t-head" style={{ gridTemplateColumns: COLS, padding: '8px 18px' }}>
            <span>Date</span><span>Libellé</span><span>Type</span><span>Montant</span>
          </div>
          {liste.map((t, i) => (
            <div
              key={t.id}
              className="t-row row-anim"
              style={{ gridTemplateColumns: COLS, animationDelay: delai(i) }}
            >
              <span>{formaterDate(t.date)}</span>
              <span>{t.libelle}</span>
              <span className="muted">{TYPES[t.type] ?? t.type}</span>
              <b style={{ color: t.montantBronze >= 0 ? 'var(--ok)' : 'var(--ko)' }}>
                {t.montantBronze >= 0 ? '+' : '−'}
                {Math.abs(t.montantBronze).toLocaleString('fr-FR')} bronze
              </b>
            </div>
          ))}
          {liste.length === 0 && <div className="t-empty">Aucune transaction pour ce filtre.</div>}
        </div>
      </div>
    </div>
  )
}

export default Accounts
