import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { downloadAuthenticatedFile } from '../utils/downloadFile'

export default function CoordinatorDashboard() {
  const { lang, t, translateStatus, translateUniversity, translateDepartment } = useLanguage()
  const [activeTab, setActiveTab] = useState('verifications')
  const [verifications, setVerifications] = useState([])
  const [placements, setPlacements] = useState([])
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [coordinatorUniversity, setCoordinatorUniversity] = useState('')

  const [statusFilter, setStatusFilter] = useState('pending')
  const [studentSearch, setStudentSearch] = useState('')
  const [viewCoverLetterApp, setViewCoverLetterApp] = useState(null)

  const [selectedVerification, setSelectedVerification] = useState(null)
  const [reviewStatus, setReviewStatus] = useState('approved')
  const [remarks, setRemarks] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const [chatThreads, setChatThreads] = useState([])
  const [selectedThreadId, setSelectedThreadId] = useState(null)
  const [chatMessages, setChatMessages] = useState([])
  const [chatReply, setChatReply] = useState('')
  const [chatFile, setChatFile] = useState(null)
  const [markAsOfficialLetter, setMarkAsOfficialLetter] = useState(true)
  const [chatSending, setChatSending] = useState(false)
  const [chatError, setChatError] = useState('')

  useEffect(() => {
    loadCoordinatorData()
  }, [])

  useEffect(() => {
    if (activeTab !== 'chat' || !selectedThreadId) return undefined
    const timer = setInterval(() => {
      loadThreadMessages(selectedThreadId, true)
    }, 6000)
    return () => clearInterval(timer)
  }, [activeTab, selectedThreadId])

  const loadChatThreads = async () => {
    try {
      const res = await api.get('/recommendation-chat/threads/')
      const list = res.data.threads || []
      setChatThreads(list)
      const targetId = selectedThreadId || list[0]?.thread_id || null
      if (targetId) {
        setSelectedThreadId(targetId)
        await loadThreadMessages(targetId, true)
      }
    } catch (err) {
      setChatError(err.response?.data?.error || err.message)
    }
  }

  const loadThreadMessages = async (threadId, silent = false) => {
    if (!threadId) return
    try {
      const res = await api.get(`/recommendation-chat/threads/${threadId}/messages/`)
      setChatMessages(res.data.messages || [])
      if (res.data.thread) {
        setChatThreads((prev) =>
          prev.map((th) => (th.thread_id === res.data.thread.thread_id ? res.data.thread : th))
        )
      }
    } catch (err) {
      if (!silent) {
        setChatError(err.response?.data?.error || err.message)
      }
    }
  }

  const sendCoordinatorChatAction = async ({ generateOfficial = false }) => {
    if (!selectedThreadId) return
    if (!generateOfficial && !chatReply.trim() && !chatFile) return
    setChatSending(true)
    setChatError('')
    try {
      const formData = new FormData()
      if (chatReply.trim()) formData.append('message_text', chatReply.trim())
      if (generateOfficial) {
        formData.append('generate_official_letter', 'true')
      } else if (chatFile) {
        formData.append('attachment', chatFile)
        formData.append('is_recommendation_letter', markAsOfficialLetter ? 'true' : 'false')
      }
      await api.post(`/recommendation-chat/threads/${selectedThreadId}/send/`, formData)
      setChatReply('')
      setChatFile(null)
      await loadChatThreads()
      await loadThreadMessages(selectedThreadId, true)
    } catch (err) {
      setChatError(err.response?.data?.error || err.message)
    } finally {
      setChatSending(false)
    }
  }

  const loadCoordinatorData = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const [vRes, pRes, cRes] = await Promise.allSettled([
        api.get('/coordinator/student-verifications/'),
        api.get('/coordinator/placements/'),
        api.get('/recommendation-chat/threads/'),
      ])

      if (vRes.status === 'fulfilled') {
        const rawData = vRes.value.data
        let list = []
        if (Array.isArray(rawData)) {
          list = rawData
        } else if (rawData && Array.isArray(rawData.verifications)) {
          list = rawData.verifications
        } else if (rawData && Array.isArray(rawData.student_verifications)) {
          list = rawData.student_verifications
        } else if (rawData && Array.isArray(rawData.students)) {
          list = rawData.students
        }
        if (rawData && rawData.coordinator_university) {
          setCoordinatorUniversity(rawData.coordinator_university)
        }
        setVerifications(list)

        if (selectedStudent) {
          const updated = list.find((s) => s.applicant_id === selectedStudent.applicant_id)
          if (updated) setSelectedStudent(updated)
        }
      } else {
        const err = vRes.reason
        setErrorMsg(err.response?.data?.error || err.message)
      }

      if (pRes.status === 'fulfilled') {
        setPlacements(pRes.value.data.placements || [])
      }
      if (cRes.status === 'fulfilled') {
        const tList = cRes.value.data.threads || []
        setChatThreads(tList)
        if (!selectedThreadId && tList.length > 0) {
          setSelectedThreadId(tList[0].thread_id)
        }
      }
    } catch (err) {
      console.error('Failed to load coordinator data', err)
    } finally {
      setLoading(false)
    }
  }

  const handleReviewSubmit = async (e) => {
    e.preventDefault()
    if (!selectedVerification) return
    setSubmitting(true)

    try {
      const appId = selectedVerification.application_id || selectedVerification.application?.application_id
      await api.patch(`/coordinator/applications/${appId}/review/`, {
        status: reviewStatus,
        remarks: remarks.trim() || undefined,
      })
      alert(t('coord.appMarked', { status: translateStatus(reviewStatus) }))
      setSelectedVerification(null)
      setRemarks('')
      loadCoordinatorData()
    } catch (err) {
      alert(t('coord.reviewFailed', { detail: err.response?.data?.error || err.message }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickAction = async (app, status) => {
    const appId = app.application_id || app.application?.application_id
    if (!appId) return
    if (!window.confirm(t('coord.confirmQuick', { company: app.company_name || t('coord.theCompany'), status: translateStatus(status) }))) return
    try {
      await api.patch(`/coordinator/applications/${appId}/review/`, { status })
      loadCoordinatorData()
    } catch (err) {
      alert(t('comp.actionFailed', { detail: err.response?.data?.error || err.message }))
    }
  }

  const safeList = Array.isArray(verifications) ? verifications : []

  const allApplications = safeList.flatMap((student) =>
    (student.applications || []).map((app) => ({
      ...app,
      student_id: student.applicant_id,
      student_name: `${student.first_name} ${student.last_name}`,
      student_email: student.email,
      student_phone: student.phone_number,
      department: student.department,
      cgpa: student.cgpa,
      graduation_year: student.graduation_year,
      university: student.university,
      student_obj: student,
    }))
  )

  const pendingCount = allApplications.filter((a) => a.status === 'coordinator_pending').length
  const verifiedCount = allApplications.filter((a) => a.status === 'coordinator_approved').length

  const filteredApplications = allApplications.filter((app) => {
    if (statusFilter === 'all') return true
    if (statusFilter === 'approved') return app.status === 'coordinator_approved'
    if (statusFilter === 'rejected') return app.status === 'coordinator_rejected'
    return app.status === 'coordinator_pending'
  })

  const filteredStudents = safeList.filter((s) => {
    const q = studentSearch.trim().toLowerCase()
    if (!q) return true
    const text = `${s.first_name} ${s.last_name} ${s.email} ${s.department} ${s.phone_number}`.toLowerCase()
    return text.includes(q)
  })

  const translatedCoordUni = coordinatorUniversity ? translateUniversity(coordinatorUniversity) : ''

  return (
    <div className="dashboard-layout">
      <Navbar />

      <div className="dashboard-content">
        <header className="dashboard-hero">
          <div className="dash-hero-info">
            <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
              {t('common.backHome')}
            </Link>
            <span className="dash-badge">
              {translatedCoordUni ? t('coord.badgeUni', { uni: translatedCoordUni }) : t('coord.badgeDefault')}
            </span>
            <h1>{t('coord.title')}</h1>
            <p className="dash-sub">
              {translatedCoordUni ? t('coord.subWithUni', { uni: translatedCoordUni }) : t('coord.subDefault')}
            </p>
          </div>

          <div className="dash-stats-grid">
            <div className="dash-stat-box">
              <span className="stat-label">{t('coord.statPending')}</span>
              <strong className="stat-value" style={{ color: pendingCount > 0 ? '#f59e0b' : '#38bdf8' }}>
                {pendingCount}
              </strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">{t('coord.statApproved')}</span>
              <strong className="stat-value">{verifiedCount}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">{t('coord.statManaged')}</span>
              <strong className="stat-value">{safeList.length}</strong>
            </div>
          </div>
        </header>

        <div className="dash-tabs">
          <button
            className={`dash-tab ${activeTab === 'verifications' ? 'active' : ''}`}
            onClick={() => { setActiveTab('verifications'); setSelectedStudent(null) }}
          >
            {t('coord.tabApprovals', { count: pendingCount })}
          </button>
          <button
            className={`dash-tab ${activeTab === 'placements' ? 'active' : ''}`}
            onClick={() => { setActiveTab('placements'); setSelectedStudent(null) }}
          >
            {t('coord.tabPlacements', { count: placements.length })}
          </button>
          <button
            className={`dash-tab ${activeTab === 'students' ? 'active' : ''}`}
            onClick={() => setActiveTab('students')}
          >
            {t('coord.tabStudents', { count: safeList.length })}
          </button>
          <button
            className={`dash-tab ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('chat')
              setSelectedStudent(null)
              loadChatThreads()
            }}
          >
            {t('coord.tabRecChat', { count: chatThreads.length })}
          </button>
        </div>

        {/* Tab 1: Verifications / Applications Oversight */}
        {activeTab === 'verifications' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h2>{t('coord.queueTitle')}</h2>
                <p className="section-desc">
                  {t('coord.queueDesc', { uni: translatedCoordUni || t('coord.studentWord') })}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: '#131b2e',
                    border: '1px solid #243354',
                    color: '#e2e8f0',
                  }}
                >
                  <option value="pending">{t('coord.filterPending', { count: pendingCount })}</option>
                  <option value="approved">{t('coord.filterApproved', { count: verifiedCount })}</option>
                  <option value="rejected">{t('coord.filterRejected')}</option>
                  <option value="all">{t('coord.filterAll', { count: allApplications.length })}</option>
                </select>
                <button onClick={loadCoordinatorData} className="refresh-btn">{t('common.refresh')}</button>
              </div>
            </div>

            {errorMsg && (
              <div className="feedback-banner" style={{ background: 'rgba(240, 82, 82, 0.15)', borderColor: '#ff6b6b', color: '#ff8a8a', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
                ⚠️ {errorMsg}
              </div>
            )}

            {loading ? (
              <p className="loading-text">{t('coord.loadingQueue')}</p>
            ) : filteredApplications.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('coord.noFilterMatch')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>{t('coord.colStudent')}</th>
                      <th>{t('coord.colTargetCompany')}</th>
                      <th>{t('coord.colOpportunity')}</th>
                      <th>{t('coord.colSubmission')}</th>
                      <th>{t('coord.colStatus')}</th>
                      <th>{t('coord.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApplications.map((app) => (
                      <tr key={app.application_id}>
                        <td>
                          <strong>{app.student_name}</strong>
                          <div style={{ fontSize: '11px', color: '#8899b8' }}>{app.student_email}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            {app.department ? translateDepartment(app.department) : t('common.na')} · CGPA: {app.cgpa || t('common.na')}
                          </div>
                        </td>
                        <td>
                          <strong style={{ color: '#38bdf8' }}>{app.company_name}</strong>
                          <div style={{ fontSize: '11px', color: '#8899b8' }}>{app.company_email}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{app.company_phone || t('coord.noPhone')} · {app.company_address || t('coord.addressOnFile')}</div>
                        </td>
                        <td>
                          <div><strong>{app.internship_title}</strong></div>
                          <span style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px', background: '#1e293b', color: '#94a3b8' }}>
                            {translateStatus(app.internship_type || 'on-site')}
                          </span>
                          {app.location && <small style={{ color: '#64748b', marginLeft: '6px' }}>📍 {app.location}</small>}
                        </td>
                        <td>
                          <div style={{ fontSize: '12px' }}>
                            {app.applied_at ? new Date(app.applied_at).toLocaleDateString(lang === 'am' ? 'am-ET' : undefined) : '—'}
                          </div>
                          {app.cover_letter ? (
                            <button
                              onClick={() => setViewCoverLetterApp(app)}
                              style={{ background: 'transparent', border: 'none', color: '#38bdf8', padding: 0, fontSize: '11px', cursor: 'pointer', textDecoration: 'underline' }}
                            >
                              {t('coord.readCoverLetter')}
                            </button>
                          ) : (
                            <small style={{ color: '#64748b' }}>{t('coord.noCoverLetter')}</small>
                          )}
                        </td>
                        <td>
                          <span className={`status-badge ${app.status === 'coordinator_approved' ? 'status-approved' : app.status === 'coordinator_rejected' ? 'status-rejected' : 'status-pending'}`}>
                            {translateStatus(app.status)}
                          </span>
                        </td>
                        <td>
                          {app.status === 'coordinator_pending' ? (
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                onClick={() => handleQuickAction(app, 'approved')}
                                className="btn-sm btn-accept"
                                title={t('coord.approveTitle')}
                              >
                                {t('coord.approveBtn')}
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedVerification(app)
                                  setReviewStatus('rejected')
                                }}
                                className="btn-sm btn-reject"
                                title={t('coord.rejectTitle')}
                              >
                                {t('coord.rejectBtn')}
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#64748b' }}>{t('coord.processed')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Monitored Placements */}
        {activeTab === 'placements' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>{t('coord.activePlacementsTitle')}</h2>
                <p className="section-desc">{t('coord.activePlacementsDesc')}</p>
              </div>
            </div>

            {placements.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('coord.noPlacements')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>{t('comp.colPlacementId')}</th>
                      <th>{t('coord.colStudentName')}</th>
                      <th>{t('coord.colDepartment')}</th>
                      <th>{t('coord.colOrganization')}</th>
                      <th>{t('coord.colPosition')}</th>
                      <th>{t('coord.colDuration')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {placements.map((p) => (
                      <tr key={p.placement_id}>
                        <td>#{p.placement_id}</td>
                        <td>
                          <strong>{p.student_name}</strong>
                          <div style={{ fontSize: '11px', color: '#8899b8' }}>{p.student_email}</div>
                        </td>
                        <td>{p.department ? translateDepartment(p.department) : t('common.na')}</td>
                        <td><strong style={{ color: '#38bdf8' }}>{p.organization_name}</strong></td>
                        <td>{p.internship_title}</td>
                        <td>
                          <small>
                            {t('comp.startLabel', { val: p.start_date || translateStatus('active') })}<br />
                            {t('comp.endLabel', { val: p.end_date || t('comp.ongoing') })}
                          </small>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 3: Managed Students */}
        {activeTab === 'students' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
              <div>
                <h2>{t('coord.managedTitle')}</h2>
                <p className="section-desc">
                  {t('coord.managedDesc', { uni: translatedCoordUni || t('coord.yourInstitution') })}
                </p>
              </div>

              {!selectedStudent && (
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder={t('coord.searchStudentsPh')}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      background: '#131b2e',
                      border: '1px solid #243354',
                      color: '#e2e8f0',
                      minWidth: '280px',
                      fontSize: '13px',
                    }}
                  />
                  <span style={{ fontSize: '13px', color: '#94a3b8' }}>
                    {t('coord.showingStudents', { shown: filteredStudents.length, total: safeList.length })}
                  </span>
                </div>
              )}
            </div>

            {loading && <p className="loading-text">{t('coord.loadingDirectory')}</p>}

            {!selectedStudent && !loading && (
              <>
                {filteredStudents.length === 0 ? (
                  <div className="empty-state-box">
                    <p>{safeList.length === 0 ? t('coord.noStudentsReg') : t('coord.noStudentsMatch')}</p>
                  </div>
                ) : (
                  <div className="cards-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
                    {filteredStudents.map((student) => {
                      const hasAdvisor = student.applications?.some((a) => a.company_advisor)
                      const hasPlacement = student.applications?.some((a) => a.placement_id)
                      return (
                        <div
                          key={student.applicant_id}
                          className="job-card"
                          style={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            padding: '18px',
                            background: '#131b2e',
                            border: '1px solid #243354',
                            borderRadius: '10px',
                            transition: 'transform 0.15s ease, border-color 0.15s ease',
                          }}
                          onClick={() => setSelectedStudent(student)}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                              <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#1e293b', border: '1px solid #38bdf8', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                                {student.first_name?.[0] || 'S'}{student.last_name?.[0] || ''}
                              </div>
                              <div>
                                <h3 style={{ margin: 0, fontSize: '16px', color: '#f8fafc' }}>
                                  {student.first_name} {student.last_name}
                                </h3>
                                <small style={{ color: '#94a3b8' }}>{student.email}</small>
                              </div>
                            </div>

                            <p style={{ margin: '8px 0', fontSize: '13px', color: '#cbd5e1' }}>
                              <strong>{student.department ? translateDepartment(student.department) : t('coord.generalStudies')}</strong> · CGPA: {student.cgpa || t('common.na')}
                            </p>
                            <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#94a3b8' }}>
                              {t('coord.phoneLabel')} {student.phone_number || t('coord.phoneNotProvided')}
                            </p>
                          </div>

                          <div style={{ borderTop: '1px solid #1e293b', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px', background: hasAdvisor ? 'rgba(56, 189, 248, 0.15)' : hasPlacement ? 'rgba(34, 197, 94, 0.15)' : 'rgba(148, 163, 184, 0.1)', color: hasAdvisor ? '#38bdf8' : hasPlacement ? '#4ade80' : '#94a3b8' }}>
                              {hasAdvisor ? t('coord.advisorAssignedPill') : hasPlacement ? t('coord.placedPill') : t('coord.appsCountPill', { count: student.applications?.length || 0 })}
                            </span>
                            <span style={{ fontSize: '12px', color: '#38bdf8', fontWeight: 500 }}>
                              {t('coord.inspectDetails')}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )}

            {selectedStudent && (
              <div style={{ marginTop: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <button
                    onClick={() => setSelectedStudent(null)}
                    style={{
                      background: '#1e293b',
                      border: '1px solid #334155',
                      color: '#cbd5e1',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontWeight: 500,
                    }}
                  >
                    {t('coord.backToDirectory')}
                  </button>
                  <span style={{ color: '#94a3b8', fontSize: '13px' }}>
                    {t('coord.studentIdLabel', { id: selectedStudent.applicant_id })}
                  </span>
                </div>

                <div style={{ background: '#131b2e', border: '1px solid #243354', borderRadius: '12px', padding: '20px', marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', color: '#f8fafc' }}>
                        {selectedStudent.first_name} {selectedStudent.last_name}
                      </h2>
                      <div style={{ color: '#38bdf8', fontSize: '14px', marginBottom: '10px' }}>
                        {translateUniversity(selectedStudent.university)} · {translateDepartment(selectedStudent.department)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                      <div style={{ background: '#1e293b', padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155' }}>
                        <small style={{ color: '#94a3b8', display: 'block' }}>{t('coord.cumGpa')}</small>
                        <strong style={{ fontSize: '16px', color: '#f8fafc' }}>{selectedStudent.cgpa || t('common.na')}</strong>
                      </div>
                      <div style={{ background: '#1e293b', padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155' }}>
                        <small style={{ color: '#94a3b8', display: 'block' }}>{t('coord.gradYear')}</small>
                        <strong style={{ fontSize: '16px', color: '#f8fafc' }}>{selectedStudent.graduation_year || t('comp.ongoing')}</strong>
                      </div>
                      <div style={{ background: '#1e293b', padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155' }}>
                        <small style={{ color: '#94a3b8', display: 'block' }}>{t('coord.appsLabel')}</small>
                        <strong style={{ fontSize: '16px', color: '#38bdf8' }}>{selectedStudent.applications?.length || 0}</strong>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '20px', marginTop: '12px', fontSize: '13px', color: '#94a3b8', flexWrap: 'wrap' }}>
                    <span>📧 <strong>{t('coord.emailLabel')}</strong> {selectedStudent.email}</span>
                    <span>📞 <strong>{t('coord.phoneLabel')}</strong> {selectedStudent.phone_number || t('coord.phoneNotProvided')}</span>
                  </div>
                </div>

                <h3 style={{ fontSize: '18px', color: '#f8fafc', marginBottom: '14px' }}>
                  {t('coord.supervisedHeading')}
                </h3>

                {(!selectedStudent.applications || selectedStudent.applications.length === 0) ? (
                  <div className="empty-state-box">
                    <p>{t('coord.noStudentApps')}</p>
                  </div>
                ) : (
                  selectedStudent.applications.map((app) => (
                    <div
                      key={app.application_id}
                      style={{
                        background: '#131b2e',
                        border: '1px solid #243354',
                        borderRadius: '12px',
                        padding: '24px',
                        marginBottom: '20px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid #1e293b', paddingBottom: '16px', marginBottom: '16px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <h4 style={{ margin: 0, fontSize: '18px', color: '#f8fafc' }}>
                              {app.internship_title}
                            </h4>
                            <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', background: '#1e293b', color: '#94a3b8' }}>
                              {translateStatus(app.internship_type || 'on-site')}
                            </span>
                          </div>
                          <div style={{ color: '#38bdf8', fontSize: '14px', fontWeight: 500 }}>
                            {t('coord.employingOrg', { name: app.company_name })}
                          </div>
                          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                            {t('coord.companyContact', {
                              email: app.company_email,
                              phone: app.company_phone || t('common.na'),
                              address: app.company_address || t('coord.addressOnFile'),
                            })}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <span className={`status-badge ${app.status === 'coordinator_approved' ? 'status-approved' : app.status === 'coordinator_rejected' ? 'status-rejected' : 'status-pending'}`}>
                            {translateStatus(app.status)}
                          </span>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                            {t('coord.appliedDate', { date: app.applied_at ? new Date(app.applied_at).toLocaleDateString(lang === 'am' ? 'am-ET' : undefined) : '—' })}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginBottom: '20px' }}>
                        <div style={{ background: '#0b1120', padding: '12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                          <strong style={{ fontSize: '12px', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>{t('coord.roleReqs')}</strong>
                          <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5' }}>
                            {app.requirements || t('coord.noReqs')}
                          </p>
                        </div>
                        <div style={{ background: '#0b1120', padding: '12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                          <strong style={{ fontSize: '12px', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>{t('coord.candCoverLetter')}</strong>
                          <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                            {app.cover_letter || t('coord.noCoverProvided')}
                          </p>
                        </div>
                      </div>

                      <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '10px', padding: '18px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '20px' }}>👔</span>
                            <div>
                              <strong style={{ fontSize: '15px', color: '#f8fafc' }}>
                                {t('coord.assignedAdvisor', { name: app.company_advisor || t('coord.notAssignedYet') })}
                              </strong>
                              {app.company_advisor && (
                                <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                                  {t('coord.advisorContact', { email: app.company_advisor_email, phone: app.company_advisor_phone || t('coord.phoneNotProvided') })}
                                </div>
                              )}
                            </div>
                          </div>
                          {!app.company_advisor && (
                            <span style={{ fontSize: '12px', color: '#f59e0b', background: 'rgba(245, 158, 11, 0.1)', padding: '4px 10px', borderRadius: '6px' }}>
                              {t('coord.awaitingAdvisor')}
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '12px' }}>
                          <div style={{ background: '#131b2e', borderRadius: '8px', padding: '14px', border: '1px solid #243354' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                              <strong style={{ fontSize: '13px', color: '#38bdf8' }}>
                                {t('coord.attDelivered', { count: app.advisor_attendance?.length || 0 })}
                              </strong>
                            </div>
                            {(!app.advisor_attendance || app.advisor_attendance.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                {t('coord.noAttLogged')}
                              </p>
                            ) : (
                              <div className="table-wrapper">
                                <table className="dash-table" style={{ fontSize: '12px' }}>
                                  <thead>
                                    <tr>
                                      <th>{t('coord.colDate')}</th>
                                      <th>{t('coord.colAttStatus')}</th>
                                      <th>{t('coord.colAdvRemarks')}</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {app.advisor_attendance.map((att) => (
                                      <tr key={att.attendance_id}>
                                        <td>{att.date}</td>
                                        <td>
                                          <span style={{
                                            padding: '2px 8px',
                                            borderRadius: '4px',
                                            fontSize: '11px',
                                            background: att.status === 'present' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                            color: att.status === 'present' ? '#4ade80' : '#f87171',
                                          }}>
                                            {translateStatus(att.status)}
                                          </span>
                                        </td>
                                        <td>{att.remarks || '—'}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>

                          <div style={{ background: '#131b2e', borderRadius: '8px', padding: '14px', border: '1px solid #243354' }}>
                            <strong style={{ fontSize: '13px', color: '#38bdf8', display: 'block', marginBottom: '10px' }}>
                              {t('coord.progDelivered', { count: app.advisor_progress?.length || 0 })}
                            </strong>
                            {(!app.advisor_progress || app.advisor_progress.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                {t('coord.noProgLogged')}
                              </p>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {app.advisor_progress.map((prog) => (
                                  <div key={prog.progress_id} style={{ background: '#0b1120', padding: '12px', borderRadius: '6px', border: '1px solid #1e293b' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                                      <strong style={{ fontSize: '12px', color: '#f8fafc' }}>{t('coord.datePrefix', { date: prog.date })}</strong>
                                    </div>
                                    <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: '#cbd5e1' }}>
                                      <strong>{t('coord.workDesc')}</strong> {prog.description}
                                    </p>
                                    {prog.achievements && (
                                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#4ade80' }}>
                                        <strong>{t('coord.achievements')}</strong> {prog.achievements}
                                      </p>
                                    )}
                                    {prog.challenges && (
                                      <p style={{ margin: 0, fontSize: '12px', color: '#fb923c' }}>
                                        <strong>{t('coord.challenges')}</strong> {prog.challenges}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div style={{ background: '#131b2e', borderRadius: '8px', padding: '14px', border: '1px solid #243354' }}>
                            <strong style={{ fontSize: '13px', color: '#38bdf8', display: 'block', marginBottom: '10px' }}>
                              {t('coord.evalDelivered', { count: app.advisor_evaluations?.length || 0 })}
                            </strong>
                            {(!app.advisor_evaluations || app.advisor_evaluations.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                {t('coord.noEvalLogged')}
                              </p>
                            ) : (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                                {app.advisor_evaluations.map((ev) => (
                                  <div key={ev.evaluation_id} style={{ background: '#0b1120', padding: '12px', borderRadius: '6px', border: '1px solid #1e293b' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                      <strong style={{ fontSize: '13px', color: '#f8fafc' }}>{translateStatus(ev.type)}</strong>
                                      <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#38bdf8' }}>
                                        {ev.score !== null ? `${ev.score} / 100` : t('coord.ungraded')}
                                      </span>
                                    </div>
                                    <small style={{ color: '#64748b', display: 'block', marginBottom: '6px' }}>{t('coord.datePrefix', { date: ev.date })}</small>
                                    <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.4' }}>
                                      <strong>{t('coord.advFeedback')}</strong> {ev.feedback || t('coord.noneProvided')}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        )}

        {/* Tab 4: Recommendation Letter Chat (Non-Academic Students) */}
        {activeTab === 'chat' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>{t('coord.recChatTitle')}</h2>
                <p className="section-desc">
                  {t('coord.recChatDesc', { uni: translatedCoordUni || t('coord.yourInstitution') })}
                </p>
              </div>
              <button onClick={loadChatThreads} className="refresh-btn">
                {t('cand.refreshMatches')}
              </button>
            </div>

            {chatError && <div className="feedback-banner">{chatError}</div>}

            {chatThreads.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('coord.noChatThreads')}</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 320px) 1fr', gap: '18px', alignItems: 'start' }}>
                <div className="dash-card" style={{ padding: '12px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {chatThreads.map((th) => {
                      const active = th.thread_id === selectedThreadId
                      return (
                        <button
                          key={th.thread_id}
                          type="button"
                          onClick={() => {
                            setSelectedThreadId(th.thread_id)
                            loadThreadMessages(th.thread_id)
                          }}
                          style={{
                            textAlign: 'left',
                            padding: '12px',
                            borderRadius: '8px',
                            background: active ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.55)',
                            border: active ? '1px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.18)',
                            color: '#f1f5f9',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ fontSize: '14px' }}>{th.student?.name}</strong>
                            {th.unread_count > 0 && (
                              <span className="status-badge status-offered" style={{ fontSize: '11px', padding: '2px 7px' }}>
                                {t('coord.unreadBadge', { count: th.unread_count })}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                            {th.student?.department ? translateDepartment(th.student.department) : ''} · CGPA: {th.student?.cgpa || t('common.na')}
                          </div>
                          <div style={{ marginTop: '6px' }}>
                            <span className={`status-badge status-${th.status === 'letter_issued' ? 'approved' : 'pending'}`}>
                              {translateStatus(th.status)}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="dash-card">
                  {!selectedThreadId ? (
                    <p style={{ color: '#94a3b8', fontSize: '14px' }}>{t('coord.selectThreadPrompt')}</p>
                  ) : (
                    <>
                      {(() => {
                        const activeThread = chatThreads.find((x) => x.thread_id === selectedThreadId)
                        if (!activeThread) return null
                        return (
                          <div style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.2)', paddingBottom: '10px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                            <div>
                              <strong style={{ fontSize: '16px', color: '#f8fafc' }}>{activeThread.student?.name}</strong>
                              <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                                {activeThread.student?.email} · {activeThread.student?.department ? translateDepartment(activeThread.student.department) : ''} · CGPA {activeThread.student?.cgpa || t('common.na')} · {activeThread.student?.graduation_year || ''}
                              </div>
                            </div>
                            <span className={`status-badge status-${activeThread.has_received_letter ? 'approved' : 'pending'}`}>
                              {translateStatus(activeThread.status)}
                            </span>
                          </div>
                        )
                      })()}

                      <div
                        style={{
                          maxHeight: '360px',
                          overflowY: 'auto',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                          padding: '12px',
                          background: 'rgba(15, 23, 42, 0.55)',
                          borderRadius: '10px',
                          border: '1px solid rgba(148, 163, 184, 0.16)',
                          marginBottom: '14px',
                        }}
                      >
                        {chatMessages.length === 0 ? (
                          <p style={{ color: '#94a3b8', fontSize: '13px', textAlign: 'center', margin: '20px 0' }}>
                            {t('cand.chatEmpty')}
                          </p>
                        ) : (
                          chatMessages.map((msg) => (
                            <div
                              key={msg.message_id}
                              style={{
                                alignSelf: msg.is_mine ? 'flex-end' : 'flex-start',
                                maxWidth: '78%',
                                background: msg.is_recommendation_letter
                                  ? 'rgba(16, 185, 129, 0.18)'
                                  : msg.is_mine
                                    ? 'rgba(57, 120, 246, 0.22)'
                                    : 'rgba(30, 41, 59, 0.9)',
                                border: msg.is_recommendation_letter
                                  ? '1px solid rgba(16, 185, 129, 0.5)'
                                  : '1px solid rgba(148, 163, 184, 0.2)',
                                borderRadius: '10px',
                                padding: '10px 14px',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '4px', fontSize: '11px', color: '#94a3b8' }}>
                                <strong>{msg.sender_name}</strong>
                                <span>{new Date(msg.created_at).toLocaleString(lang === 'am' ? 'am-ET' : undefined)}</span>
                              </div>
                              {msg.is_recommendation_letter && (
                                <div style={{ marginBottom: '6px' }}>
                                  <span className="status-badge status-approved">{t('cand.officialLetterBadge')}</span>
                                </div>
                              )}
                              {msg.message_text && (
                                <p style={{ margin: '0 0 6px', fontSize: '14px', color: '#f1f5f9', whiteSpace: 'pre-wrap' }}>
                                  {msg.message_text}
                                </p>
                              )}
                              {msg.has_attachment && (
                                <button
                                  type="button"
                                  onClick={() => downloadAuthenticatedFile(`/recommendation-chat/attachments/${msg.message_id}/download/`, msg.attachment_name)}
                                  className="btn-sm btn-accept"
                                >
                                  📎 {t('cand.downloadFile', { name: msg.attachment_name })}
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      <div className="dash-form">
                        <textarea
                          rows={3}
                          placeholder={t('coord.replyPlaceholder')}
                          value={chatReply}
                          onChange={(e) => setChatReply(e.target.value)}
                        />
                        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                            <div>
                              <label style={{ fontSize: '12px', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>
                                {t('coord.attachFileLabel')}
                              </label>
                              <input
                                type="file"
                                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                onChange={(e) => setChatFile(e.target.files?.[0] || null)}
                              />
                            </div>
                            {chatFile && (
                              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#6ee7b7', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={markAsOfficialLetter}
                                  onChange={(e) => setMarkAsOfficialLetter(e.target.checked)}
                                />
                                {t('coord.markOfficialLetter')}
                              </label>
                            )}
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => sendCoordinatorChatAction({ generateOfficial: true })}
                              className="btn-sm btn-accept"
                              style={{ padding: '10px 14px', fontSize: '13px' }}
                              disabled={chatSending}
                            >
                              {t('coord.generatePdfLetterBtn')}
                            </button>
                            <button
                              type="button"
                              onClick={() => sendCoordinatorChatAction({ generateOfficial: false })}
                              className="primary-button"
                              disabled={chatSending}
                            >
                              {chatSending ? t('cand.chatSending') : t('coord.sendReplyBtn')}
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {selectedVerification && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{t('coord.reviewModalTitle')}</h3>
            <p className="modal-sub">
              {t('coord.evaluatingSub', { name: selectedVerification.student_name || selectedVerification.first_name, company: selectedVerification.company_name })}
            </p>

            <form onSubmit={handleReviewSubmit} className="dash-form">
              <div className="form-field">
                <label>{t('coord.decisionLabel')}</label>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value)}
                >
                  <option value="approved">{t('coord.optApprove')}</option>
                  <option value="rejected">{t('coord.optReject')}</option>
                </select>
              </div>

              <div className="form-field">
                <label>{t('coord.remarksLabel')}</label>
                <textarea
                  rows={3}
                  placeholder={t('coord.remarksPh')}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="modal-textarea"
                />
              </div>

              <div className="modal-buttons">
                <button
                  type="button"
                  onClick={() => setSelectedVerification(null)}
                  className="btn-cancel"
                  disabled={submitting}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="btn-confirm"
                  disabled={submitting}
                >
                  {submitting ? t('coord.submitting') : t('coord.submitDecision')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewCoverLetterApp && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '650px' }}>
            <h3>{t('coord.coverModalTitle')}</h3>
            <p className="modal-sub">
              {t('coord.coverModalSub', { name: viewCoverLetterApp.student_name, company: viewCoverLetterApp.company_name })}
            </p>
            <div style={{ background: '#0b1120', padding: '16px', borderRadius: '8px', border: '1px solid #1e293b', whiteSpace: 'pre-wrap', lineHeight: '1.6', fontSize: '13px', color: '#e2e8f0', maxHeight: '350px', overflowY: 'auto', marginBottom: '20px' }}>
              {viewCoverLetterApp.cover_letter}
            </div>
            <div className="modal-buttons">
              <button
                type="button"
                onClick={() => setViewCoverLetterApp(null)}
                className="btn-confirm"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
