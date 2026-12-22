import React, { useState, useEffect, useRef } from 'react'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
import api from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useAuth } from '../context/AuthContext'

export default function AdvisorDashboard() {
  const { t, translateStatus } = useLanguage()
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [placements, setPlacements] = useState([])
  const [advisorProfile, setAdvisorProfile] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [openDropdownId, setOpenDropdownId] = useState(null)
  const dropdownRef = useRef(null)
  const [weeklyReports, setWeeklyReports] = useState([])
  const [weeklyReportsLoading, setWeeklyReportsLoading] = useState(false)
  const [sendingWeek, setSendingWeek] = useState(null)

  const [activeModal, setActiveModal] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [modalFeedback, setModalFeedback] = useState('')

  const today = new Date().toISOString().split('T')[0]
  const [evalForm, setEvalForm] = useState({ score: '', feedback: '' })
  const [attForm, setAttForm] = useState({ attendance_date: today, status: 'present', remarks: '' })
  const [progForm, setProgForm] = useState({ progress_date: today, progress_description: '', achievements: '', challenges: '' })

  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyData, setHistoryData] = useState({ evaluations: [], attendance: [], progress: [] })
  const [allLogs, setAllLogs] = useState({ attendance: [], progress: [] })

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
      const [res, resEval, resAtt, resProg] = await Promise.all([
        api.get('/advisor/placements/'),
        api.get('/advisor/evaluations/history/').catch(() => ({ data: { evaluations: [] } })),
        api.get('/advisor/attendance/history/').catch(() => ({ data: { attendance_records: [] } })),
        api.get('/advisor/progress/history/').catch(() => ({ data: { progress_records: [] } })),
      ])
      setPlacements(res.data.placements || res.data || [])
      setAdvisorProfile(res.data.advisor || null)
      setHistoryData({
        evaluations: resEval.data?.evaluations || [],
        attendance: resAtt.data?.attendance_records || [],
        progress: resProg.data?.progress_records || [],
      })
      setAllLogs({
        attendance: resAtt.data?.attendance_records || [],
        progress: resProg.data?.progress_records || [],
      })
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
    } else if (type === 'weekly') {
      setWeeklyReportsLoading(true)
      setWeeklyReports([])
      try {
        const response = await api.get(`/advisor/placements/${placement.placement_id}/weekly-reports/`)
        setWeeklyReports(response.data.reports || [])
      } catch (err) {
        setModalFeedback(err.response?.data?.error || t('adv.weeklyLoadFailed'))
      } finally {
        setWeeklyReportsLoading(false)
      }
    }
  }

  const handleCompletePlacement = async (placement) => {
    if (!window.confirm(`Mark ${placement.intern_name}'s placement as complete?`)) return
    try {
      await api.patch(`/company/placements/${placement.placement_id}/complete/`, {
        actual_end_date: new Date().toISOString().split('T')[0],
      })
      setModalFeedback('')
      loadAdvisorData()
    } catch (err) {
      setModalFeedback(err.response?.data?.error || 'Failed to complete placement.')
    }
  }

  const sendWeeklyReport = async (weekNumber) => {
    if (!activeModal?.placement) return
    setSendingWeek(weekNumber)
    setModalFeedback('')
    try {
      await api.post(`/advisor/placements/${activeModal.placement.placement_id}/weekly-reports/`, {
        week_number: weekNumber,
      })
      setWeeklyReports((reports) =>
        reports.map((report) => (
          report.week_number === weekNumber
            ? { ...report, sent: true, submitted_at: new Date().toISOString() }
            : report
        ))
      )
      setModalFeedback(t('adv.weeklySent'))
    } catch (err) {
      setModalFeedback(err.response?.data?.error || t('adv.weeklySendFailed'))
    } finally {
      setSendingWeek(null)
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
      setModalFeedback(t('adv.evalDelivered'))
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
      setModalFeedback(t('adv.attSaved'))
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
      setModalFeedback(t('adv.progSaved'))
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

  const activePlacementsCount = placements.filter((p) => !p.actual_end_date || p.status === 'active').length
  const modalAttendance = activeModal
    ? allLogs.attendance.filter((record) => record.placement_id === activeModal.placement.placement_id)
    : []
  const modalProgress = activeModal
    ? allLogs.progress.filter((record) => record.placement_id === activeModal.placement.placement_id)
    : []
  const attendanceCounts = {
    recorded: modalAttendance.length,
    present: modalAttendance.filter((record) => record.status === 'present').length,
    late: modalAttendance.filter((record) => record.status === 'late').length,
    absent: modalAttendance.filter((record) => record.status === 'absent').length,
    excused: modalAttendance.filter((record) => record.status === 'excused').length,
  }
  const progressCounts = {
    logs: modalProgress.length,
    achievements: modalProgress.filter((record) => record.achievements).length,
    challenges: modalProgress.filter((record) => record.challenges).length,
  }
  return (
    <>
      <DashboardShell
        avatarInitials="AD"
        sidebarName={advisorProfile?.name || t('adv.title')}
        sidebarSub={advisorProfile?.specialization || t('adv.badge')}
        navItems={[
          {
            id: 'interns',
            icon: '📋',
            label: formatNavLabel(t('adv.tabInterns', { count: placements.length })),
            badge: placements.length,
          },
        ]}
        activeTab="interns"
        onTabChange={() => {}}
        heroBadge={t('adv.badge')}
        heroTitle={t('adv.title')}
        heroSub={t('adv.subtitle')}
        heroDetails={advisorProfile
          ? `${t('adv.advisorDetails')}: ${[
            advisorProfile.name,
            advisorProfile.organization,
            advisorProfile.email,
            advisorProfile.phone,
            advisorProfile.specialization,
          ].filter(Boolean).join(' · ')}`
          : null}
        heroActions={(() => {
          const advisorDisplayName = advisorProfile?.name || user?.email || ''
          const advisorFacts = [
            advisorProfile?.organization || '',
            advisorProfile?.specialization || '',
            advisorProfile?.email || user?.email || '',
            advisorProfile?.phone || '',
          ].filter(Boolean)
          return (
            <div className="dash-chat-user-wrap">
              <div className="dash-chat-user">
                <strong>{advisorDisplayName}</strong>
                {advisorFacts.length > 0 && <span>{advisorFacts.join(' · ')}</span>}
              </div>
            </div>
          )
        })()}
        kpis={[
          { label: t('adv.statAssigned'), value: placements.length, accent: true },
          { label: t('adv.statActive'), value: activePlacementsCount },
        ]}
      >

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
                  background: '#1E1917',
                  border: '1px solid #3A302B',
                  color: '#ffffff',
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
                        <div style={{ fontSize: '11px', color: '#ffffff' }}>{t('adv.placementNum', { id: p.placement_id })}</div>
                      </td>
                      <td>
                        <strong style={{ color: '#FFB877' }}>{p.internship_title}</strong>
                        {p.organization_name && (
                          <div style={{ fontSize: '11px', color: '#ffffff' }}>{p.organization_name}</div>
                        )}
                      </td>
                      <td>
                        <div>{p.intern_email}</div>
                        <small style={{ color: '#ffffff' }}>{p.intern_phone || t('adv.phoneMissing')}</small>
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
                            {p.actual_end_date ? '✓ Completed' : t('adv.activeMentorship')}
                          </span>

                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <button
                              type="button"
                              onClick={() => openActionModal('attendance', p)}
                              className="advisor-action-btn"
                            >
                              {t('adv.actAtt')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openActionModal('progress', p)}
                              className="advisor-action-btn"
                            >
                              {t('adv.actProg')}
                            </button>
                          </div>

                          <div ref={dropdownRef} style={{ position: 'relative' }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setOpenDropdownId(openDropdownId === p.placement_id ? null : p.placement_id)
                              }}
                              style={{
                                background: openDropdownId === p.placement_id ? '#D9731A' : '#3A2411',
                                border: '1px solid #FFB877',
                                color: '#fff',
                                padding: '6px 14px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: '0 2px 6px rgba(242, 140, 40, 0.45)',
                                transition: 'all 0.15s ease',
                              }}
                            >
                              {t('adv.moreActions')}
                            </button>

                            {openDropdownId === p.placement_id && (
                              <div
                                style={{
                                  position: 'absolute',
                                  right: 0,
                                  top: 'calc(100% + 6px)',
                                  background: '#141110',
                                  border: '1px solid #FFB877',
                                  borderRadius: '8px',
                                  boxShadow: '0 20px 40px rgba(0,0,0,0.9), 0 0 15px #3A2411',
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
                                    openActionModal('history', p)
                                  }}
                                  className="advisor-drop-item"
                                  style={{ color: '#ffffff' }}
                                >
                                  {t('adv.actHistory')}
                                </button>
                                {!p.actual_end_date && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenDropdownId(null)
                                      handleCompletePlacement(p)
                                    }}
                                    className="advisor-drop-item"
                                    style={{ color: '#86EFAC', borderTop: '1px solid #3A302B', marginTop: '4px', paddingTop: '8px' }}
                                  >
                                    ✓ Mark as Complete
                                  </button>
                                )}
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

              <div style={{ background: '#3A2411', border: '1px solid rgba(242, 140, 40, 0.45)', borderRadius: '6px', padding: '10px 12px', marginBottom: '16px', fontSize: '12px', color: '#FFB877' }}>
                {t('adv.evalInfo')}
              </div>

              {modalFeedback && (
                <div style={{ color: '#FF8A80', background: 'rgba(255, 138, 128, 0.12)', border: '1px solid rgba(255, 138, 128, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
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
              <div className="advisor-log-summary">
                {[
                  [t('adv.attRecordedDays'), attendanceCounts.recorded],
                  [translateStatus('present'), attendanceCounts.present],
                  [translateStatus('late'), attendanceCounts.late],
                  [translateStatus('absent'), attendanceCounts.absent],
                  [translateStatus('excused'), attendanceCounts.excused],
                ].map(([label, count]) => (
                  <div key={label}><span>{label}</span><strong>{count}</strong></div>
                ))}
              </div>

              {modalFeedback && (
                <div style={{ color: '#FF8A80', background: 'rgba(255, 138, 128, 0.12)', border: '1px solid rgba(255, 138, 128, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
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

        {activeModal?.type === 'weekly' && (
          <div className="modal-backdrop">
            <div className="modal-card modal-wide">
              <h3>{t('adv.weeklyTitle')}</h3>
              <p className="modal-sub">
                {t('adv.historySub', {
                  name: activeModal.placement.intern_name,
                  role: activeModal.placement.internship_title,
                })}
              </p>
              <p className="section-desc">{t('adv.weeklyPeriodInfo')}</p>
              {modalFeedback && (
                <div className="feedback-banner" style={{ marginBottom: '14px' }}>{modalFeedback}</div>
              )}
              {weeklyReportsLoading ? (
                <p className="loading-text">{t('adv.weeklyLoading')}</p>
              ) : weeklyReports.length === 0 ? (
                <div className="empty-state-box"><p>{t('adv.noWeeklyReports')}</p></div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '60vh', overflowY: 'auto' }}>
                  {weeklyReports.map((report) => (
                    <article key={report.week_number} className="advisor-weekly-report">
                      <div className="section-header-row">
                        <div>
                          <h4>{t('adv.weekLabel', { week: report.week_number })}</h4>
                          <small>{report.start_date} — {report.end_date}</small>
                        </div>
                        <button
                          type="button"
                          className="btn-confirm"
                          disabled={report.sent || sendingWeek !== null}
                          onClick={() => sendWeeklyReport(report.week_number)}
                        >
                          {sendingWeek === report.week_number
                            ? t('adv.sendingWeekly')
                            : report.sent
                              ? t('adv.weeklyAlreadySent')
                              : t('adv.sendWeekly')}
                        </button>
                      </div>
                      <div className="advisor-weekly-stats">
                        <span>{t('adv.attRecordedDays')}: {report.attendance_summary.recorded_days}</span>
                        <span>{translateStatus('present')}: {report.attendance_summary.present}</span>
                        <span>{translateStatus('late')}: {report.attendance_summary.late}</span>
                        <span>{translateStatus('absent')}: {report.attendance_summary.absent}</span>
                        <span>{translateStatus('excused')}: {report.attendance_summary.excused}</span>
                        <span>{t('adv.progressLogs')}: {report.progress_summary.log_count}</span>
                        <span>{t('adv.achievementLogs')}: {report.progress_summary.achievements_count}</span>
                        <span>{t('adv.challengeLogs')}: {report.progress_summary.challenges_count}</span>
                      </div>
                      {report.sent && (
                        <small className="advisor-report-sent">
                          {t('adv.sentOn', { date: report.submitted_at ? new Date(report.submitted_at).toLocaleDateString() : '' })}
                        </small>
                      )}
                      <details>
                        <summary>{t('adv.weeklyDetails')}</summary>
                        <div className="advisor-report-details">
                          <strong>{t('adv.attHistory', { count: report.attendance.length })}</strong>
                          {report.attendance.length ? report.attendance.map((entry, index) => (
                            <p key={`${entry.date}-${index}`}>
                              {entry.date}: {translateStatus(entry.status)}{entry.remarks ? ` — ${entry.remarks}` : ''}
                            </p>
                          )) : <p>{t('adv.noAtt')}</p>}
                          <strong>{t('adv.progHistory', { count: report.progress.length })}</strong>
                          {report.progress.length ? report.progress.map((entry, index) => (
                            <div key={`${entry.date}-${index}`}>
                              <p>{entry.date}: {entry.description}</p>
                              {entry.achievements && <p>{t('adv.achievementsLabel')}: {entry.achievements}</p>}
                              {entry.challenges && <p>{t('adv.challengesLabel')}: {entry.challenges}</p>}
                            </div>
                          )) : <p>{t('adv.noProg')}</p>}
                        </div>
                      </details>
                    </article>
                  ))}
                </div>
              )}
              <div className="modal-buttons" style={{ marginTop: '16px' }}>
                <button type="button" onClick={() => setActiveModal(null)} className="btn-cancel">
                  {t('common.close')}
                </button>
              </div>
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
              <div className="advisor-log-summary">
                {[
                  [t('adv.progressLogs'), progressCounts.logs],
                  [t('adv.achievementLogs'), progressCounts.achievements],
                  [t('adv.challengeLogs'), progressCounts.challenges],
                ].map(([label, count]) => (
                  <div key={label}><span>{label}</span><strong>{count}</strong></div>
                ))}
              </div>

              {modalFeedback && (
                <div style={{ color: '#FF8A80', background: 'rgba(255, 138, 128, 0.12)', border: '1px solid rgba(255, 138, 128, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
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
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px,1fr))', gap: '10px', marginBottom: '14px' }}>
                <div style={{ background: '#141110', border: '1px solid #3A302B', borderRadius: '8px', padding: '10px' }}>
                  <strong style={{ color: '#FFB877', fontSize: '12px', display: 'block' }}>Advisor</strong>
                  <div style={{ color: '#fff', fontSize: '12px', marginTop: '4px' }}>{advisorProfile?.name || t('adv.title')}</div>
                  <small style={{ color: '#D8C8BB' }}>{advisorProfile?.email}</small>
                  {advisorProfile?.specialization && <small style={{ color: '#D8C8BB', display: 'block' }}>{advisorProfile.specialization}</small>}
                </div>
                <div style={{ background: '#141110', border: '1px solid #3A302B', borderRadius: '8px', padding: '10px' }}>
                  <strong style={{ color: '#FFB877', fontSize: '12px', display: 'block' }}>Intern</strong>
                  <div style={{ color: '#fff', fontSize: '12px', marginTop: '4px' }}>{activeModal.placement.intern_name}</div>
                  <small style={{ color: '#D8C8BB', display: 'block' }}>{activeModal.placement.intern_email}</small>
                  <small style={{ color: '#D8C8BB', display: 'block' }}>{activeModal.placement.intern_department || activeModal.placement.intern_university || ''}</small>
                </div>
                <div style={{ background: '#141110', border: '1px solid #3A302B', borderRadius: '8px', padding: '10px' }}>
                  <strong style={{ color: '#FFB877', fontSize: '12px', display: 'block' }}>Placement</strong>
                  <div style={{ color: '#fff', fontSize: '12px', marginTop: '4px' }}>{activeModal.placement.internship_title}</div>
                  <small style={{ color: '#D8C8BB', display: 'block' }}>Placement #{activeModal.placement.placement_id}</small>
                  <small style={{ color: '#D8C8BB', display: 'block' }}>{activeModal.placement.organization_name || ''}</small>
                </div>
              </div>

              {historyLoading ? (
                <p className="loading-text">{t('adv.loadingHistory')}</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '60vh', overflowY: 'auto' }}>
                  <div style={{ background: '#141110', padding: '14px', borderRadius: '8px', border: '1px solid #2E231D' }}>
                    <strong style={{ color: '#FFB877', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      {t('adv.evalHistory', { count: historyData.evaluations.length })}
                    </strong>
                    {historyData.evaluations.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#ffffff' }}>{t('adv.noEvals')}</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {historyData.evaluations.map((ev, i) => (
                          <div key={i} style={{ background: '#1E1917', padding: '10px 12px', borderRadius: '6px', border: '1px solid #3A302B' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                              <span style={{ fontSize: '12px', color: '#ffffff' }}>{t('coord.datePrefix', { date: ev.evaluation_date })}</span>
                              <strong style={{ color: '#FFB877', fontSize: '13px' }}>{t('adv.scoreOutOf', { score: ev.score })}</strong>
                            </div>
                            <p style={{ margin: 0, fontSize: '12px', color: '#ffffff', lineHeight: 1.4 }}>
                              <strong>{t('adv.feedbackPrefix')}</strong> {ev.feedback}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ background: '#141110', padding: '14px', borderRadius: '8px', border: '1px solid #2E231D' }}>
                    <strong style={{ color: '#86EFAC', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      {t('adv.attHistory', { count: historyData.attendance.length })}
                    </strong>
                    {historyData.attendance.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#ffffff' }}>{t('adv.noAtt')}</p>
                    ) : (
                      <div style={{ display: 'grid', gap: '8px' }}>
                        {historyData.attendance.map((att, i) => (
                          <div
                            key={i}
                            style={{
                              fontSize: '11px',
                              padding: '8px 10px',
                              borderRadius: '6px',
                              background: '#1E1917',
                              color: '#ffffff',
                              border: '1px solid #3A302B',
                            }}
                          >
                            <strong style={{ color: att.status === 'present' ? '#86EFAC' : '#FF8A80' }}>
                              {att.attendance_date}: {translateStatus(att.status)}
                            </strong>
                            {att.remarks && <div style={{ marginTop: '4px', color: '#D8C8BB' }}>Remarks: {att.remarks}</div>}
                            {att.advisor_name && <small style={{ display: 'block', marginTop: '4px', color: '#FFB877' }}>Recorded by {att.advisor_name}</small>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ background: '#141110', padding: '14px', borderRadius: '8px', border: '1px solid #2E231D' }}>
                    <strong style={{ color: '#FFB877', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      {t('adv.progHistory', { count: historyData.progress.length })}
                    </strong>
                    {historyData.progress.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#ffffff' }}>{t('adv.noProg')}</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {historyData.progress.map((pr, i) => (
                          <div key={i} style={{ background: '#1E1917', padding: '10px 12px', borderRadius: '6px', border: '1px solid #3A302B' }}>
                            <div style={{ fontSize: '11px', color: '#ffffff', marginBottom: '4px' }}>{t('coord.datePrefix', { date: pr.progress_date })}</div>
                            <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#ffffff' }}>{pr.progress_description}</p>
                            {pr.achievements && <small style={{ color: '#86EFAC', display: 'block' }}>🏆 {pr.achievements}</small>}
                            {pr.challenges && <small style={{ color: '#FF8A80', display: 'block' }}>⚠️ {pr.challenges}</small>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="modal-buttons" style={{ marginTop: '16px' }}>
                <button
                  type="button"
                  onClick={() => openActionModal('weekly', activeModal.placement)}
                  className="btn-confirm"
                >
                  {t('adv.actWeekly')}
                </button>
                <button type="button" onClick={() => setActiveModal(null)} className="btn-confirm">
                  {t('adv.closeRecords')}
                </button>
              </div>
            </div>
          </div>
        )}
      </DashboardShell>
    </>
  )
}
