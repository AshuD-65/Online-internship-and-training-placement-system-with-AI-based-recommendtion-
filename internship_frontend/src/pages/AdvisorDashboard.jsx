import React, { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api/client'

export default function AdvisorDashboard() {
  const [loading, setLoading] = useState(true)
  const [placements, setPlacements] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [openDropdownId, setOpenDropdownId] = useState(null)
  const dropdownRef = useRef(null)

  // Active Action Modal
  // { type: 'eval' | 'attendance' | 'progress' | 'history', placement: object }
  const [activeModal, setActiveModal] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [modalFeedback, setModalFeedback] = useState('')

  // Form States
  const today = new Date().toISOString().split('T')[0]
  const [evalForm, setEvalForm] = useState({ score: '', feedback: '' })
  const [attForm, setAttForm] = useState({ attendance_date: today, status: 'present', remarks: '' })
  const [progForm, setProgForm] = useState({ progress_date: today, progress_description: '', achievements: '', challenges: '' })

  // History State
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

  // Submit Evaluation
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
      alert('Performance evaluation delivered successfully to the University Coordinator!')
      setActiveModal(null)
      loadAdvisorData()
    } catch (err) {
      setModalFeedback(err.response?.data?.error || 'Failed to submit evaluation. Please check your inputs.')
    } finally {
      setSubmitting(false)
    }
  }

  // Submit Attendance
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
      alert('Attendance record saved and delivered!')
      setActiveModal(null)
      loadAdvisorData()
    } catch (err) {
      setModalFeedback(err.response?.data?.error || 'Failed to record attendance.')
    } finally {
      setSubmitting(false)
    }
  }

  // Submit Progress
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
      alert('Milestone and progress log saved successfully!')
      setActiveModal(null)
      loadAdvisorData()
    } catch (err) {
      setModalFeedback(err.response?.data?.error || 'Failed to log progress.')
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
              ← Back to Home
            </Link>
            <span className="dash-badge">Company Advisor Portal</span>
            <h1>Mentorship & Intern Oversight</h1>
            <p className="dash-sub">
              Oversee your assigned corporate interns, evaluate performance, and deliver supervision records to university coordinators.
            </p>
          </div>

          <div className="dash-stats-grid">
            <div className="dash-stat-box">
              <span className="stat-label">Assigned Interns</span>
              <strong className="stat-value">{placements.length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Active Placements</span>
              <strong className="stat-value">
                {placements.filter((p) => !p.actual_end_date || p.status === 'active').length}
              </strong>
            </div>
          </div>
        </header>

        {/* Assigned Interns Directory */}
        <section className="dash-section">
          <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
            <div>
              <h2>Assigned Corporate Interns</h2>
              <p className="section-desc">Students directly assigned to your mentorship and organizational guidance.</p>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search interns by name, role, email..."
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
              <button onClick={loadAdvisorData} className="refresh-btn">↻ Refresh</button>
            </div>
          </div>

          {loading ? (
            <p className="loading-text">Loading assigned interns...</p>
          ) : filteredPlacements.length === 0 ? (
            <div className="empty-state-box">
              <p>{placements.length === 0 ? 'No interns are currently assigned to your mentorship.' : 'No interns match your search.'}</p>
            </div>
          ) : (
            <div className="table-wrapper" style={{ overflow: 'visible', minHeight: '280px' }}>
              <table className="dash-table" style={{ overflow: 'visible' }}>
                <thead>
                  <tr>
                    <th>Intern Candidate</th>
                    <th>Assigned Role</th>
                    <th>Contact Information</th>
                    <th>Placement Period</th>
                    <th>Mentorship Status & Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPlacements.map((p) => (
                    <tr key={p.placement_id}>
                      <td>
                        <strong>{p.intern_name}</strong>
                        <div style={{ fontSize: '11px', color: '#8899b8' }}>Placement ID #{p.placement_id}</div>
                      </td>
                      <td>
                        <strong style={{ color: '#38bdf8' }}>{p.internship_title}</strong>
                        {p.organization_name && (
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{p.organization_name}</div>
                        )}
                      </td>
                      <td>
                        <div>{p.intern_email}</div>
                        <small style={{ color: '#8899b8' }}>{p.intern_phone || 'Phone not provided'}</small>
                      </td>
                      <td>
                        <small>
                          Start: {p.actual_start_date || 'Active'}<br />
                          End: {p.actual_end_date || 'Ongoing'}
                        </small>
                      </td>
                      <td style={{ position: 'relative' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span className="status-badge status-approved" style={{ whiteSpace: 'nowrap' }}>
                            {p.actual_end_date ? 'Completed' : 'Active Mentorship'}
                          </span>

                          {/* Mentorship Dropdown Menu */}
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
                              Mentorship Actions ▾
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
                                  ⭐ Submit Evaluation & Grade
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenDropdownId(null)
                                    openActionModal('attendance', p)
                                  }}
                                  className="advisor-drop-item"
                                >
                                  📅 Record Daily Attendance
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenDropdownId(null)
                                    openActionModal('progress', p)
                                  }}
                                  className="advisor-drop-item"
                                >
                                  📝 Log Milestone & Progress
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
                                  📋 View Delivered Records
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

        {/* Modal: Submit Evaluation */}
        {activeModal?.type === 'eval' && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3>⭐ Submit Performance Evaluation</h3>
              <p className="modal-sub">
                Intern: <strong>{activeModal.placement.intern_name}</strong> • Placement #{activeModal.placement.placement_id}
              </p>

              <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '6px', padding: '10px 12px', marginBottom: '16px', fontSize: '12px', color: '#7dd3fc' }}>
                ℹ️ This evaluation is delivered directly to the student&apos;s University Coordinator for academic credit and grading.
              </div>

              {modalFeedback && (
                <div style={{ color: '#f87171', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
                  {modalFeedback}
                </div>
              )}

              <form onSubmit={handleEvalSubmit} className="dash-form">
                <div className="form-field">
                  <label>Evaluation Score (0 - 100) *</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="e.g. 88"
                    value={evalForm.score}
                    onChange={(e) => setEvalForm({ ...evalForm, score: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Advisor Feedback & Review *</label>
                  <textarea
                    rows="4"
                    placeholder="Describe the intern's technical skills, punctuality, problem solving, teamwork, and overall workplace performance..."
                    value={evalForm.feedback}
                    onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })}
                    required
                  />
                </div>

                <div className="modal-buttons" style={{ marginTop: '16px' }}>
                  <button type="button" onClick={() => setActiveModal(null)} className="btn-cancel" disabled={submitting}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-confirm" disabled={submitting}>
                    {submitting ? 'Submitting...' : 'Submit Evaluation ↗'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Record Attendance */}
        {activeModal?.type === 'attendance' && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3>📅 Record Attendance</h3>
              <p className="modal-sub">
                Intern: <strong>{activeModal.placement.intern_name}</strong>
              </p>

              {modalFeedback && (
                <div style={{ color: '#f87171', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
                  {modalFeedback}
                </div>
              )}

              <form onSubmit={handleAttendanceSubmit} className="dash-form">
                <div className="form-field">
                  <label>Attendance Date *</label>
                  <input
                    type="date"
                    value={attForm.attendance_date}
                    onChange={(e) => setAttForm({ ...attForm, attendance_date: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Attendance Status *</label>
                  <select
                    value={attForm.status}
                    onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                    required
                  >
                    <option value="present">Present</option>
                    <option value="late">Late</option>
                    <option value="excused">Excused Absence</option>
                    <option value="absent">Unexcused Absence</option>
                  </select>
                </div>

                <div className="form-field">
                  <label>Daily Activity Remarks (Optional)</label>
                  <input
                    placeholder="e.g. Completed module API integration task"
                    value={attForm.remarks}
                    onChange={(e) => setAttForm({ ...attForm, remarks: e.target.value })}
                  />
                </div>

                <div className="modal-buttons" style={{ marginTop: '16px' }}>
                  <button type="button" onClick={() => setActiveModal(null)} className="btn-cancel" disabled={submitting}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-confirm" disabled={submitting}>
                    {submitting ? 'Recording...' : 'Record Attendance ↗'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Log Milestone & Progress */}
        {activeModal?.type === 'progress' && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3>📝 Log Milestone & Progress</h3>
              <p className="modal-sub">
                Intern: <strong>{activeModal.placement.intern_name}</strong>
              </p>

              {modalFeedback && (
                <div style={{ color: '#f87171', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
                  {modalFeedback}
                </div>
              )}

              <form onSubmit={handleProgressSubmit} className="dash-form">
                <div className="form-field">
                  <label>Log Date *</label>
                  <input
                    type="date"
                    value={progForm.progress_date}
                    onChange={(e) => setProgForm({ ...progForm, progress_date: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Milestone / Work Description *</label>
                  <textarea
                    rows="3"
                    placeholder="Key tasks, modules, and work items completed during this period..."
                    value={progForm.progress_description}
                    onChange={(e) => setProgForm({ ...progForm, progress_description: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Key Achievements (Optional)</label>
                  <input
                    placeholder="e.g. Mastered Docker containerization, built 3 REST endpoints"
                    value={progForm.achievements}
                    onChange={(e) => setProgForm({ ...progForm, achievements: e.target.value })}
                  />
                </div>

                <div className="form-field">
                  <label>Challenges & Learning Notes (Optional)</label>
                  <input
                    placeholder="e.g. Overcoming PostgreSQL indexing and query performance"
                    value={progForm.challenges}
                    onChange={(e) => setProgForm({ ...progForm, challenges: e.target.value })}
                  />
                </div>

                <div className="modal-buttons" style={{ marginTop: '16px' }}>
                  <button type="button" onClick={() => setActiveModal(null)} className="btn-cancel" disabled={submitting}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-confirm" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save Progress ↗'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: View Delivered Records */}
        {activeModal?.type === 'history' && (
          <div className="modal-backdrop">
            <div className="modal-card modal-wide">
              <h3>📋 Mentorship Records Delivered</h3>
              <p className="modal-sub">
                Intern: <strong>{activeModal.placement.intern_name}</strong> • Role: {activeModal.placement.internship_title}
              </p>

              {historyLoading ? (
                <p className="loading-text">Loading delivered supervision records...</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '60vh', overflowY: 'auto' }}>
                  {/* Evaluations */}
                  <div style={{ background: '#0b1120', padding: '14px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <strong style={{ color: '#38bdf8', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      ⭐ Performance Evaluations ({historyData.evaluations.length})
                    </strong>
                    {historyData.evaluations.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>No evaluations recorded yet.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {historyData.evaluations.map((ev, i) => (
                          <div key={i} style={{ background: '#131b2e', padding: '10px 12px', borderRadius: '6px', border: '1px solid #243354' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                              <span style={{ fontSize: '12px', color: '#94a3b8' }}>Date: {ev.evaluation_date}</span>
                              <strong style={{ color: '#38bdf8', fontSize: '13px' }}>Score: {ev.score} / 100</strong>
                            </div>
                            <p style={{ margin: 0, fontSize: '12px', color: '#e2e8f0', lineHeight: 1.4 }}>
                              <strong>Feedback:</strong> {ev.feedback}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Attendance */}
                  <div style={{ background: '#0b1120', padding: '14px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <strong style={{ color: '#4ade80', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      📅 Attendance Logs ({historyData.attendance.length})
                    </strong>
                    {historyData.attendance.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>No attendance logs recorded yet.</p>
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
                            {att.attendance_date}: {att.status.toUpperCase()} {att.remarks ? `(${att.remarks})` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Progress Logs */}
                  <div style={{ background: '#0b1120', padding: '14px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                    <strong style={{ color: '#fbbf24', fontSize: '13px', display: 'block', marginBottom: '8px' }}>
                      📝 Progress & Milestone Logs ({historyData.progress.length})
                    </strong>
                    {historyData.progress.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>No progress logs recorded yet.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {historyData.progress.map((pr, i) => (
                          <div key={i} style={{ background: '#131b2e', padding: '10px 12px', borderRadius: '6px', border: '1px solid #243354' }}>
                            <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>Date: {pr.progress_date}</div>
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
                  Close Records
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
