import React, { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api/client'
import { useLanguage } from '../context/LanguageContext'

export default function AdvisorDashboard() {
  const { t, translateStatus } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [placements, setPlacements] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [openDropdownId, setOpenDropdownId] = useState(null)
  const dropdownRef = useRef(null)

  const [activeModal, setActiveModal] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [modalFeedback, setModalFeedback] = useState('')

  const today = new Date().toISOString().split('T')[0]
  const [evalForm, setEvalForm] = useState({ score: '', feedback: '' })
  const [attForm, setAttForm] = useState({ attendance_date: today, status: 'present', remarks: '' })
  const [progForm, setProgForm] = useState({ progress_date: today, progress_description: '', achievements: '', challenges: '' })

  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyData, setHistoryData] = useState({ evaluations: [], attendance: [], progress: [] })

  useEffect(() => {
    loadAdvisorData()

    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpenDropdownId(null)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const loadAdvisorData = async () => {
    setLoading(true)
    try {
      const res = await api.get('/advisor/placements/')
      setPlacements(res.data.placements || res.data || [])
    } catch (err) {
      console.error('Advisor portal data load error', err)
    } finally {
      setLoading(false)
    }
  }

  const openActionModal = async (type, placement) => {
    setActiveModal({ type, placement })
    setModalFeedback('')

    if (type === 'eval') {
      setEvalForm({ score: '', feedback: '' })
    } else if (type === 'attendance') {
      setAttForm({ attendance_date: today, status: 'present', remarks: '' })
    } else if (type === 'progress') {
      setProgForm({ progress_date: today, progress_description: '', achievements: '', challenges: '' })
    } else if (type === 'history') {
      setHistoryLoading(true)
      try {
        const [resEval, resAtt, resProg] = await Promise.all([
          api.get('/advisor/evaluations/history/').catch(() => ({ data: { evaluations: [] } })),
          api.get('/advisor/attendance/history/').catch(() => ({ data: { attendance_records: [] } })),
          api.get('/advisor/progress/history/').catch(() => ({ data: { progress_records: [] } })),
        ])

        const evals = (resEval.data?.evaluations || []).filter((e) => e.placement_id === placement.placement_id)
        const atts = (resAtt.data?.attendance_records || []).filter((a) => a.placement_id === placement.placement_id)
        const progs = (resProg.data?.progress_records || []).filter((p) => p.placement_id === placement.placement_id)

        setHistoryData({ evaluations: evals, attendance: atts, progress: progs })
      } catch (err) {
        console.error('Error loading history', err)
      } finally {
        setHistoryLoading(false)
      }
    }
  }

  const handleEvalSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setModalFeedback('')
    try {
      await api.post('/evaluations/create/', {
        placement_id: activeModal.placement.placement_id,
        evaluation_type: 'advisor',
        score: Number(evalForm.score),
        feedback: evalForm.feedback.trim(),
      })
      alert(t('adv.evalDelivered'))
      setActiveModal(null)
      loadAdvisorData()
    } catch (err) {
      setModalFeedback(err.response?.data?.error || t('adv.evalFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleAttendanceSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setModalFeedback('')
    try {
      await api.post('/advisor/attendance/record/', {
        placement_id: activeModal.placement.placement_id,
        attendance_date: attForm.attendance_date,
        status: attForm.status,
        remarks: attForm.remarks.trim() || null,
      })
      alert(t('adv.attSaved'))
      setActiveModal(null)
      loadAdvisorData()
    } catch (err) {
      setModalFeedback(err.response?.data?.error || t('adv.attFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleProgressSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setModalFeedback('')
    try {
      await api.post('/advisor/progress/record/', {
        placement_id: activeModal.placement.placement_id,
        progress_date: progForm.progress_date,
        progress_description: progForm.progress_description.trim(),
        achievements: progForm.achievements.trim() || null,
        challenges: progForm.challenges.trim() || null,
      })
      alert(t('adv.progSaved'))
      setActiveModal(null)
      loadAdvisorData()
    } catch (err) {
      setModalFeedback(err.response?.data?.error || t('adv.progFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const filteredPlacements = placements.filter((p) => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return true
    const text = `${p.intern_name} ${p.internship_title} ${p.intern_email} ${p.intern_phone}`.toLowerCase()
    return text.includes(q)
  })

  return (
    <div className="dashboard-layout">
      <Navbar />

      <div className="dashboard-content">
        <header className="dashboard-hero">
          <div className="dash-hero-info">
            <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
              {t('common.backHome')}
            </Link>
            <span className="dash-badge">{t('adv.badge')}</span>
            <h1>{t('adv.title')}</h1>
            <p className="dash-sub">{t('adv.subtitle')}</p>
          </div>

          <div className="dash-stats-grid">
            <div className="dash-stat-box">
              <span className="stat-label">{t('adv.statAssigned')}</span>
              <strong className="stat-value">{placements.length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">{t('adv.statActive')}</span>
              <strong className="stat-value">
                {placements.filter((p) => !p.actual_end_date || p.status === 'active').length}
              </strong>
            </div>
          </div>
        </header>

        <section className="dash-section">
          <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
            <div>
              <h2>{t('adv.dirTitle')}</h2>
              <p className="section-desc">{t('adv.dirDesc')}</p>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('adv.searchPh')}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  background: '#131b2e',
                  border: '1px solid #243354',
                  color: '#e2e8f0',
                  minWidth: '240px',
                  fontSize: '13px',
                }}
              />
              <button onClick={loadAdvisorData} className="refresh-btn">{t('common.refresh')}</button>
            </div>
          </div>

          {loading ? (
            <p className="loading-text">{t('adv.loading')}</p>
          ) : filteredPlacements.length === 0 ? (
            <div className="empty-state-box">
              <p>{placements.length === 0 ? t('adv.noInterns') : t('adv.noMatch')}</p>
            </div>
          ) : (
            <div className="table-wrapper" style={{ overflow: 'visible', minHeight: '280px' }}>
              <table className="dash-table" style={{ overflow: 'visible' }}>
                <thead>
                  <tr>
                    <th>{t('adv.colIntern')}</th>
                    <th>{t('adv.colRole')}</th>
                    <th>{t('adv.colContact')}</th>
                    <th>{t('adv.colPeriod')}</th>
                    <th>{t('adv.colActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPlacements.map((p) => (
                    <tr key={p.placement_id}>
                      <td>
                        <strong>{p.intern_name}</strong>
                        <div style={{ fontSize: '11px', color: '#8899b8' }}>{t('adv.placementNum', { id: p.placement_id })}</div>
                      </td>
                      <td>
                        <strong style={{ color: '#38bdf8' }}>{p.internship_title}</strong>
                        {p.organization_name && (
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{p.organization_name}</div>
                        )}
                      </td>
                      <td>
                        <div>{p.intern_email}</div>
                        <small style={{ color: '#8899b8' }}>{p.intern_phone || t('adv.phoneMissing')}</small>
                      </td>
                      <td>
                        <small>
                          {t('comp.startLabel', { val: p.actual_start_date || translateStatus('active') })}<br />
                          {t('comp.endLabel', { val: p.actual_end_date || t('comp.ongoing') })}
                        </small>
                      </td>
                      <td style={{ position: 'relative' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span className="status-badge status-approved" style={{ whiteSpace: 'nowrap' }}>
                            {p.actual_end_date ? translateStatus('completed') : t('adv.activeMentorship')}
                          </span>

                          <div ref={dropdownRef} style={{ position: 'relative' }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setOpenDropdownId(openDropdownId === p.placement_id ? null : p.placement_id)
                              }}
                              style={{
                                background: openDropdownId === p.placement_id ? '#0284c7' : 'rgba(56, 189, 248, 0.16)',
                                border: '1px solid #38bdf8',
                                color: '#fff',
                                padding: '6px 14px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: '0 2px 6px rgba(56, 189, 248, 0.25)',
                                transition: 'all 0.15s ease',
                              }}
                            >
                              {t('adv.actionsBtn')}
                            </button>

                            {openDropdownId === p.placement_id && (
                              <div
                                style={{
                                  position: 'absolute',
                                  right: 0,
                                  top: 'calc(100% + 6px)',
                                  background: '#090d16',
                                  border: '1px solid #38bdf8',
                                  borderRadius: '8px',
                                  boxShadow: '0 20px 40px rgba(0,0,0,0.9), 0 0 15px rgba(56, 189, 248, 0.18)',
                                  minWidth: '245px',
                                  zIndex: 99999,
                                  padding: '6px',
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenDropdownId(null)
                                    openActionModal('eval', p)
                                  }}
                                  className="advisor-drop-item"
                                >
                                  {t('adv.actEval')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenDropdownId(null)
                                    openActionModal('attendance', p)
                                  }}
                                  className="advisor-drop-item"
                                >
                                  {t('adv.actAtt')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenDropdownId(null)
                                    openActionModal('progress', p)
                                  }}
                                  className="advisor-drop-item"
                                >
                                  {t('adv.actProg')}
                                </button>
                                <div style={{ height: '1px', background: '#1e293b', margin: '4px 0' }} />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenDropdownId(null)
                                    openActionModal('history', p)
                                  }}
                                  className="advisor-drop-item"
                                  style={{ color: '#94a3b8' }}
                                >
                                  {t('adv.actHistory')}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {activeModal?.type === 'eval' && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3>{t('adv.evalModalTitle')}</h3>
              <p className="modal-sub">
                {t('adv.internSub', { name: activeModal.placement.intern_name, id: activeModal.placement.placement_id })}
              </p>

              <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '6px', padding: '10px 12px', marginBottom: '16px', fontSize: '12px', color: '#7dd3fc' }}>
                {t('adv.evalInfo')}
              </div>

              {modalFeedback && (
                <div style={{ color: '#f87171', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
                  {modalFeedback}
                </div>
              )}

              <form onSubmit={handleEvalSubmit} className="dash-form">
                <div className="form-field">
                  <label>{t('adv.evalScore')}</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder={t('adv.evalScorePh')}
                    value={evalForm.score}
                    onChange={(e) => setEvalForm({ ...evalForm, score: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>{t('adv.evalFeedback')}</label>
                  <textarea
                    rows="4"
                    placeholder={t('adv.evalFeedbackPh')}
                    value={evalForm.feedback}
                    onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })}
                    required
                  />
                </div>

                <div className="modal-buttons" style={{ marginTop: '16px' }}>
                  <button type="button" onClick={() => setActiveModal(null)} className="btn-cancel" disabled={submitting}>
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="btn-confirm" disabled={submitting}>
                    {submitting ? t('coord.submitting') : t('adv.submitEval')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeModal?.type === 'attendance' && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3>{t('adv.attModalTitle')}</h3>
              <p className="modal-sub">
                {t('adv.internOnly', { name: activeModal.placement.intern_name })}
              </p>

              {modalFeedback && (
                <div style={{ color: '#f87171', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
                  {modalFeedback}
                </div>
              )}

              <form onSubmit={handleAttendanceSubmit} className="dash-form">
                <div className="form-field">
                  <label>{t('adv.attDate')}</label>
                  <input
                    type="date"
                    value={attForm.attendance_date}
                    onChange={(e) => setAttForm({ ...attForm, attendance_date: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>{t('adv.attStatus')}</label>
                  <select
                    value={attForm.status}
                    onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                    required
                  >
                    <option value="present">{translateStatus('present')}</option>
                    <option value="late">{translateStatus('late')}</option>
                    <option value="excused">{translateStatus('excused')}</option>
                    <option value="absent">{translateStatus('absent')}</option>
                  </select>
                </div>

                <div className="form-field">
                  <label>{t('adv.attRemarks')}</label>
                  <input
                    placeholder={t('adv.attRemarksPh')}
                    value={attForm.remarks}
                    onChange={(e) => setAttForm({ ...attForm, remarks: e.target.value })}
                  />
                </div>

                <div className="modal-buttons" style={{ marginTop: '16px' }}>
                  <button type="button" onClick={() => setActiveModal(null)} className="btn-cancel" disabled={submitting}>
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="btn-confirm" disabled={submitting}>
                    {submitting ? t('adv.recording') : t('adv.recordAttBtn')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeModal?.type === 'progress' && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3>{t('adv.progModalTitle')}</h3>
              <p className="modal-sub">
                {t('adv.internOnly', { name: activeModal.placement.intern_name })}
              </p>

              {modalFeedback && (
                <div style={{ color: '#f87171', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
                  {modalFeedback}
                </div>
              )}

              <form onSubmit={handleProgressSubmit} className="dash-form">
                <div className="form-field">
                  <label>{t('adv.logDate')}</label>
                  <input
                    type="date"
                    value={progForm.progress_date}
                    onChange={(e) => setProgForm({ ...progForm, progress_date: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>{t('adv.workDesc')}</label>
                  <textarea
                    rows="3"
                    placeholder={t('adv.workDescPh')}
                    value={progForm.progress_description}
                    onChange={(e) => setProgForm({ ...progForm, progress_description: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>{t('adv.achievementsLabel')}</label>
                  <input
                    placeholder={t('adv.achievementsPh')}
                    value={progForm.achievements}
                    onChange={(e) => setProgForm({ ...progForm, achievements: e.target.value })}
                  />
                </div>

                <div className="form-field">
                  <label>{t('adv.challengesLabel')}</label>
                  <input
                    placeholder={t('adv.challengesPh')}
                    value={progForm.challenges}
                    onChange={(e) => setProgForm({ ...progForm, challenges: e.target.value })}
                  />
                </div>

                <div className="modal-buttons" style={{ marginTop: '16px' }}>
                  <button type="button" onClick={() => setActiveModal(null)} className="btn-cancel" disabled={submitting}>
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="btn-confirm" disabled={submitting}>
                    {submitting ? t('adv.saving') : t('adv.saveProgBtn')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeModal?.type === 'history' && (
          <div className="modal-backdrop">
            <div className="modal-card modal-wide">
              <h3>{t('adv.historyTitle')}</h3>
              <p className="modal-sub">
                {t('adv.historySub', { name: activeModal.placement.intern_name, role: activeModal.placement.internship_title })}
              </p>

              {historyLoading ? (
                <p className="loading-text">{t('adv.loadingHistory')}</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '60vh', overflowY: 'auto' }}>
                  <div style={{ background: '#0b1120', padding: '14px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <strong style={{ color: '#38bdf8', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      {t('adv.evalHistory', { count: historyData.evaluations.length })}
                    </strong>
                    {historyData.evaluations.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>{t('adv.noEvals')}</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {historyData.evaluations.map((ev, i) => (
                          <div key={i} style={{ background: '#131b2e', padding: '10px 12px', borderRadius: '6px', border: '1px solid #243354' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                              <span style={{ fontSize: '12px', color: '#94a3b8' }}>{t('coord.datePrefix', { date: ev.evaluation_date })}</span>
                              <strong style={{ color: '#38bdf8', fontSize: '13px' }}>{t('adv.scoreOutOf', { score: ev.score })}</strong>
                            </div>
                            <p style={{ margin: 0, fontSize: '12px', color: '#e2e8f0', lineHeight: 1.4 }}>
                              <strong>{t('adv.feedbackPrefix')}</strong> {ev.feedback}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ background: '#0b1120', padding: '14px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <strong style={{ color: '#4ade80', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      {t('adv.attHistory', { count: historyData.attendance.length })}
                    </strong>
                    {historyData.attendance.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>{t('adv.noAtt')}</p>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {historyData.attendance.map((att, i) => (
                          <span
                            key={i}
                            style={{
                              fontSize: '11px',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              background: att.status === 'present' ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
                              color: att.status === 'present' ? '#4ade80' : '#f87171',
                              border: '1px solid rgba(255,255,255,0.08)',
                            }}
                          >
                            {att.attendance_date}: {translateStatus(att.status)} {att.remarks ? `(${att.remarks})` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ background: '#0b1120', padding: '14px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <strong style={{ color: '#fbbf24', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      {t('adv.progHistory', { count: historyData.progress.length })}
                    </strong>
                    {historyData.progress.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>{t('adv.noProg')}</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {historyData.progress.map((pr, i) => (
                          <div key={i} style={{ background: '#131b2e', padding: '10px 12px', borderRadius: '6px', border: '1px solid #243354' }}>
                            <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>{t('coord.datePrefix', { date: pr.progress_date })}</div>
                            <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#e2e8f0' }}>{pr.progress_description}</p>
                            {pr.achievements && <small style={{ color: '#4ade80', display: 'block' }}>🏆 {pr.achievements}</small>}
                            {pr.challenges && <small style={{ color: '#f87171', display: 'block' }}>⚠️ {pr.challenges}</small>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="modal-buttons" style={{ marginTop: '16px' }}>
                <button type="button" onClick={() => setActiveModal(null)} className="btn-confirm">
                  {t('adv.closeRecords')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
