import React, { useState, useEffect, useRef } from 'react'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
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
  const [analyticsPeriod, setAnalyticsPeriod] = useState('weekly')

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
      setHistoryData({
        evaluations: resEval.data?.evaluations || [],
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
  const parseRecordDate = (record) =>
    new Date(record.attendance_date || record.progress_date || record.evaluation_date || record.created_at || 0)

  const periodStart = (() => {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    if (analyticsPeriod === 'daily') start.setDate(start.getDate() - 1)
    if (analyticsPeriod === 'weekly') start.setDate(start.getDate() - 7)
    if (analyticsPeriod === 'monthly') start.setMonth(start.getMonth() - 1)
    return start
  })()

  const inPeriod = (record) => {
    const date = parseRecordDate(record)
    return !Number.isNaN(date.getTime()) && date >= periodStart
  }

  const periodAttendance = historyData.attendance.filter(inPeriod)
  const periodProgress = historyData.progress.filter(inPeriod)
  const periodEvaluations = historyData.evaluations.filter(inPeriod)
  const presentCount = periodAttendance.filter((record) => record.status === 'present').length
  const attendanceRate = periodAttendance.length
    ? Math.round((presentCount / periodAttendance.length) * 100)
    : 0
  const averageScore = periodEvaluations.length
    ? periodEvaluations.reduce((sum, record) => sum + Number(record.score || 0), 0) / periodEvaluations.length
    : 0

  const progressByStudent = placements.map((placement) => {
    const studentProgress = periodProgress.filter((record) => record.placement_id === placement.placement_id)
    const studentAttendance = periodAttendance.filter((record) => record.placement_id === placement.placement_id)
    const studentPresent = studentAttendance.filter((record) => record.status === 'present').length
    const studentAttendanceRate = studentAttendance.length
      ? Math.round((studentPresent / studentAttendance.length) * 100)
      : 0
    return {
      name: placement.intern_name || 'Student',
      progress: studentProgress.length,
      attendance: studentAttendanceRate,
    }
  }).slice(0, 8)

  return (
    <>
      <DashboardShell
        avatarInitials="AD"
        sidebarName={t('adv.title')}
        sidebarSub={t('adv.badge')}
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
        kpis={[
          { label: t('adv.statAssigned'), value: placements.length, accent: true },
          { label: t('adv.statActive'), value: activePlacementsCount },
        ]}
      >

        <section className="dash-section">
          <div className="advisor-analytics-header">
            <div>
              <h2>Student Progress Analytics</h2>
              <p className="section-desc">Daily, weekly, and monthly progress analysis for assigned students.</p>
            </div>
            <div className="advisor-period-tabs" role="tablist" aria-label="Analytics period">
              {[
                ['daily', 'Daily'],
                ['weekly', 'Weekly'],
                ['monthly', 'Monthly'],
              ].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={analyticsPeriod === value ? 'active' : ''}
                  onClick={() => setAnalyticsPeriod(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="advisor-analytics-grid">
            <div className="advisor-analytics-card">
              <span>Assigned Students</span>
              <strong>{placements.length}</strong>
              <small>Active mentorships</small>
            </div>
            <div className="advisor-analytics-card">
              <span>Attendance Rate</span>
              <strong>{attendanceRate}%</strong>
              <small>{periodAttendance.length} records</small>
            </div>
            <div className="advisor-analytics-card">
              <span>Progress Updates</span>
              <strong>{periodProgress.length}</strong>
              <small>{analyticsPeriod} submissions</small>
            </div>
            <div className="advisor-analytics-card">
              <span>Average Evaluation</span>
              <strong>{averageScore ? averageScore.toFixed(1) : '0.0'}</strong>
              <small>{periodEvaluations.length} evaluations</small>
            </div>
          </div>

          <div className="advisor-chart-grid">
            <div className="advisor-chart-card">
              <div className="advisor-chart-title">
                <div>
                  <h3>Student Attendance</h3>
                  <p>Attendance percentage by assigned student</p>
                </div>
                <span>{analyticsPeriod}</span>
              </div>
              <div className="advisor-bar-chart">
                {progressByStudent.map((student) => (
                  <div className="advisor-bar-row" key={student.name}>
                    <span title={student.name}>{student.name}</span>
                    <div className="advisor-bar-track">
                      <div className="advisor-bar-fill attendance" style={{ width: `${student.attendance}%` }} />
                    </div>
                    <strong>{student.attendance}%</strong>
                  </div>
                ))}
                {progressByStudent.length === 0 && <p className="advisor-chart-empty">No assigned students yet.</p>}
              </div>
            </div>

            <div className="advisor-chart-card">
              <div className="advisor-chart-title">
                <div>
                  <h3>Progress Updates</h3>
                  <p>Recorded updates in the selected period</p>
                </div>
                <span>{periodProgress.length} total</span>
              </div>
              <div className="advisor-progress-chart">
                {progressByStudent.map((student) => (
                  <div className="advisor-progress-column" key={student.name} title={`${student.name}: ${student.progress} updates`}>
                    <div
                      className="advisor-progress-fill"
                      style={{ height: `${Math.min(100, 18 + student.progress * 16)}%` }}
                    >
                      <strong>{student.progress}</strong>
                    </div>
                    <small>{student.name.split(' ')[0]}</small>
                  </div>
                ))}
                {progressByStudent.length === 0 && <p className="advisor-chart-empty">No progress data yet.</p>}
              </div>
            </div>
          </div>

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
                              {t('adv.actionsBtn')}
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
                                <div style={{ height: '1px', background: '#2E231D', margin: '4px 0' }} />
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

        {activeModal?.type === 'progress' && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3>{t('adv.progModalTitle')}</h3>
              <p className="modal-sub">
                {t('adv.internOnly', { name: activeModal.placement.intern_name })}
              </p>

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
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {historyData.attendance.map((att, i) => (
                          <span
                            key={i}
                            style={{
                              fontSize: '11px',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              background: att.status === 'present' ? 'rgba(134, 239, 172, 0.16)' : 'rgba(255, 138, 128, 0.15)',
                              color: att.status === 'present' ? '#86EFAC' : '#FF8A80',
                              border: '1px solid rgba(255,255,255,0.08)',
                            }}
                          >
                            {att.attendance_date}: {translateStatus(att.status)} {att.remarks ? `(${att.remarks})` : ''}
                          </span>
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
