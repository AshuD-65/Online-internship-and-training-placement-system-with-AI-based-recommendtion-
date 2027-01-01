import React, { useState, useEffect } from 'react'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { downloadAuthenticatedFile, viewAuthenticatedFile } from '../utils/downloadFile'
import RecommendationChatMessages from '../components/RecommendationChatMessages'

export default function CoordinatorDashboard() {
  const { user } = useAuth()
  const { lang, t, translateStatus, translateUniversity, translateDepartment } = useLanguage()
  const [activeTab, setActiveTab] = useState('verifications')
  const [verifications, setVerifications] = useState([])
  const [placements, setPlacements] = useState([])
  const [weeklyReports, setWeeklyReports] = useState([])
  const [weeklyReportError, setWeeklyReportError] = useState('')
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [coordinatorUniversity, setCoordinatorUniversity] = useState('')
  const [coordinatorProfile, setCoordinatorProfile] = useState(null)

  const [statusFilter, setStatusFilter] = useState('pending')
  const [studentSearch, setStudentSearch] = useState('')
  const [viewCoverLetterApp, setViewCoverLetterApp] = useState(null)

  // Detail pop-up modals for the review queue
  const [popupStudent, setPopupStudent] = useState(null)   // candidate info popup
  const [popupCompany, setPopupCompany] = useState(null)   // company info popup
  const [popupOpportunity, setPopupOpportunity] = useState(null) // opportunity info popup

  const [selectedVerification, setSelectedVerification] = useState(null)
  const [reviewStatus, setReviewStatus] = useState('approved')
  const [remarks, setRemarks] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [showChatPopup, setShowChatPopup] = useState(false)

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
    if (!showChatPopup || !selectedThreadId) return undefined
    const timer = setInterval(() => {
      loadThreadMessages(selectedThreadId, true)
    }, 6000)
    return () => clearInterval(timer)
  }, [showChatPopup, selectedThreadId])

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

  const handleEditCoordinatorMessage = async (msg, newText) => {
    if (!selectedThreadId) return
    setChatError('')
    try {
      await api.patch(`/recommendation-chat/threads/${selectedThreadId}/messages/${msg.message_id}/`, {
        message_text: newText,
      })
      await loadThreadMessages(selectedThreadId, true)
    } catch (err) {
      setChatError(err.response?.data?.error || err.message)
    }
  }

  const handleDeleteCoordinatorMessage = async (msg) => {
    if (!selectedThreadId) return
    setChatError('')
    try {
      await api.delete(`/recommendation-chat/threads/${selectedThreadId}/messages/${msg.message_id}/`)
      await loadChatThreads()
      await loadThreadMessages(selectedThreadId, true)
    } catch (err) {
      setChatError(err.response?.data?.error || err.message)
    }
  }

  const loadCoordinatorData = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const [vRes, pRes, cRes, rRes] = await Promise.allSettled([
        api.get('/coordinator/student-verifications/'),
        api.get('/coordinator/placements/'),
        api.get('/recommendation-chat/threads/'),
        api.get('/coordinator/weekly-reports/'),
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
        if (rawData && rawData.coordinator) {
          setCoordinatorProfile(rawData.coordinator)
        } else if (rawData && (rawData.coordinator_department || rawData.coordinator_university)) {
          setCoordinatorProfile({
            department: rawData.coordinator_department || '',
            university: rawData.coordinator_university || '',
            email: user?.email || '',
          })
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
      if (rRes.status === 'fulfilled') {
        setWeeklyReports(rRes.value.data.reports || [])
        setWeeklyReportError('')
      } else {
        setWeeklyReportError(
          rRes.reason.response?.data?.error || rRes.reason.message || t('coord.weeklyReportsFailed')
        )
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
      setChatError(t('coord.appMarked', { status: translateStatus(reviewStatus) }))
      setSelectedVerification(null)
      setRemarks('')
      loadCoordinatorData()
    } catch (err) {
      setChatError(t('coord.reviewFailed', { detail: err.response?.data?.error || err.message }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickAction = async (app, status) => {
    const appId = app.application_id || app.application?.application_id
    if (!appId) return
    try {
      await api.patch(`/coordinator/applications/${appId}/review/`, { status })
      loadCoordinatorData()
    } catch (err) {
      setChatError(t('comp.actionFailed', { detail: err.response?.data?.error || err.message }))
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

  const navItems = [
    {
      id: 'verifications',
      icon: '✅',
      label: formatNavLabel(t('coord.tabApprovals', { count: pendingCount })),
      badge: pendingCount,
      onSelect: () => setSelectedStudent(null),
    },
    {
      id: 'placements',
      icon: '🎓',
      label: formatNavLabel(t('coord.tabPlacements', { count: placements.length })),
      badge: placements.length,
      onSelect: () => setSelectedStudent(null),
    },
    {
      id: 'students',
      icon: '👥',
      label: formatNavLabel(t('coord.tabStudents', { count: safeList.length })),
      badge: safeList.length,
    },
  ]

  const chatToggleBtn = (
    <button
      type="button"
      className={`chat-toggle-btn ${showChatPopup ? 'active' : ''}`}
      onClick={() => {
        const next = !showChatPopup
        setShowChatPopup(next)
        if (next) loadChatThreads()
      }}
    >
      <span className="chat-toggle-dot" aria-hidden="true" />
      <span>{showChatPopup ? 'Close Chat' : 'Chat'}</span>
    </button>
  )

  const displayName = (coordinatorProfile?.name || '').trim() || translatedCoordUni || t('coord.title')
  const contactEmail = coordinatorProfile?.email || user?.email || ''
  const profileDepartment = coordinatorProfile?.department
    ? translateDepartment(coordinatorProfile.department)
    : ''
  const profileUni = coordinatorProfile?.university
    ? translateUniversity(coordinatorProfile.university)
    : translatedCoordUni || ''
  const profileFacts = [
    profileUni,
    profileDepartment,
    coordinatorProfile?.staff_id ? t('coord.staffId', { id: coordinatorProfile.staff_id }) : '',
    coordinatorProfile?.phone_number || '',
    contactEmail !== displayName ? contactEmail : '',
  ].filter(Boolean)

  const heroActions = (
    <div className="dash-chat-user-wrap">
      <div className="dash-chat-user">
        <strong>{displayName}</strong>
        {profileFacts.length > 0 && <span>{profileFacts.join(' · ')}</span>}
      </div>
      {chatToggleBtn}
    </div>
  )

  return (
    <>
      <DashboardShell
        avatarInitials="UC"
        sidebarName={translatedCoordUni || t('coord.title')}
        sidebarSub={t('coord.badgeDefault')}
        navItems={navItems}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        heroBadge={translatedCoordUni ? t('coord.badgeUni', { uni: translatedCoordUni }) : t('coord.badgeDefault')}
        heroTitle={t('coord.title')}
        heroSub={translatedCoordUni ? t('coord.subWithUni', { uni: translatedCoordUni }) : t('coord.subDefault')}
        heroActions={heroActions}
        kpis={[
          { label: t('coord.statPending'), value: pendingCount, accent: true, valueColor: pendingCount > 0 ? '#F28C28' : '#FFB877' },
          { label: t('coord.statApproved'), value: verifiedCount },
          { label: t('coord.statManaged'), value: safeList.length },
        ]}
      >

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
                    background: '#1E1917',
                    border: '1px solid #3A302B',
                    color: '#ffffff',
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
              <div className="feedback-banner" style={{ background: 'rgba(255, 138, 128, 0.16)', borderColor: '#FF8A80', color: '#FF8A80', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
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
                      <th>{t('coord.colStatus')}</th>
                      <th>{t('coord.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApplications.map((app) => (
                      <tr key={app.application_id}>
                        {/* Student candidate — clickable */}
                        <td>
                          <button
                            type="button"
                            onClick={() => setPopupStudent(app)}
                            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                          >
                            <strong style={{ color: '#FFB877', textDecoration: 'underline' }}>{app.student_name}</strong>
                          </button>
                          <div style={{ fontSize: '11px', color: '#ffffff' }}>
                            {app.department ? translateDepartment(app.department) : t('common.na')} · CGPA: {app.cgpa || t('common.na')}
                          </div>
                        </td>
                        {/* Target company — clickable */}
                        <td>
                          <button
                            type="button"
                            onClick={() => setPopupCompany(app)}
                            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                          >
                            <strong style={{ color: '#FFB877', textDecoration: 'underline' }}>{app.company_name}</strong>
                          </button>
                        </td>
                        {/* Applied opportunity — clickable */}
                        <td>
                          <button
                            type="button"
                            onClick={() => setPopupOpportunity(app)}
                            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                          >
                            <strong style={{ color: '#FFB877', textDecoration: 'underline' }}>{app.internship_title}</strong>
                          </button>
                          {app.location && <div style={{ fontSize: '11px', color: '#ffffff' }}>📍 {app.location}</div>}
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
                            <span style={{ fontSize: '12px', color: '#ffffff' }}>{t('coord.processed')}</span>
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
                          <div style={{ fontSize: '11px', color: '#ffffff' }}>{p.student_email}</div>
                        </td>
                        <td>{p.department ? translateDepartment(p.department) : t('common.na')}</td>
                        <td><strong style={{ color: '#FFB877' }}>{p.organization_name}</strong></td>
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

            <div style={{ marginTop: '28px' }}>
              <div className="section-header-row">
                <div>
                  <h2>{t('coord.weeklyReportsTitle')}</h2>
                  <p className="section-desc">{t('coord.weeklyReportsDesc')}</p>
                </div>
                <button onClick={loadCoordinatorData} className="refresh-btn">{t('common.refresh')}</button>
              </div>
              {weeklyReportError && (
                <div className="feedback-banner" style={{ marginBottom: '14px' }}>{weeklyReportError}</div>
              )}
              {!weeklyReportError && (
                weeklyReports.length === 0 ? (
                  <div className="empty-state-box"><p>{t('coord.noWeeklyReports')}</p></div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {weeklyReports.map((report) => (
                      <article key={report.report_id} className="advisor-weekly-report">
                        <div className="section-header-row">
                          <div>
                            <h4>{report.report_title}</h4>
                            <small>
                              {report.student_name} · {report.organization_name} · {report.internship_title}
                            </small>
                          </div>
                          <span className={`status-badge status-${report.status}`}>
                            {translateStatus(report.status)}
                          </span>
                        </div>
                        <small className="advisor-report-sent">
                          {t('coord.reportSubmitted', {
                            date: report.submitted_at ? new Date(report.submitted_at).toLocaleString() : '',
                          })}
                        </small>
                        <details>
                          <summary>{t('coord.viewWeeklyReport')}</summary>
                          <pre style={{
                            color: '#ffffff',
                            fontFamily: 'inherit',
                            fontSize: '12px',
                            lineHeight: 1.6,
                            whiteSpace: 'pre-wrap',
                          }}>{report.report_content}</pre>
                          {report.feedback && (
                            <p style={{ color: '#FFB877' }}>
                              {t('coord.reportFeedback')}: {report.feedback}
                            </p>
                          )}
                        </details>
                      </article>
                    ))}
                  </div>
                )
              )}
            </div>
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
                      background: '#1E1917',
                      border: '1px solid #3A302B',
                      color: '#ffffff',
                      minWidth: '280px',
                      fontSize: '13px',
                    }}
                  />
                  <span style={{ fontSize: '13px', color: '#ffffff' }}>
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
                            background: '#1E1917',
                            border: '1px solid #3A302B',
                            borderRadius: '10px',
                            transition: 'transform 0.15s ease, border-color 0.15s ease',
                          }}
                          onClick={() => setSelectedStudent(student)}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                              <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#2E231D', border: '1px solid #FFB877', color: '#FFB877', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                                {student.first_name?.[0] || 'S'}{student.last_name?.[0] || ''}
                              </div>
                              <div>
                                <h3 style={{ margin: 0, fontSize: '16px', color: '#ffffff' }}>
                                  {student.first_name} {student.last_name}
                                </h3>
                                <small style={{ color: '#ffffff' }}>{student.email}</small>
                              </div>
                            </div>

                            <p style={{ margin: '8px 0', fontSize: '13px', color: '#ffffff' }}>
                              <strong>{student.department ? translateDepartment(student.department) : t('coord.generalStudies')}</strong> · CGPA: {student.cgpa || t('common.na')}
                            </p>
                            <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#ffffff' }}>
                              {t('coord.phoneLabel')} {student.phone_number || t('coord.phoneNotProvided')}
                            </p>
                          </div>

                          <div style={{ borderTop: '1px solid #2E231D', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px', background: hasAdvisor ? '#3A2411' : hasPlacement ? 'rgba(134, 239, 172, 0.16)' : '#3A302B', color: hasAdvisor ? '#FFB877' : hasPlacement ? '#86EFAC' : '#ffffff' }}>
                              {hasAdvisor ? t('coord.advisorAssignedPill') : hasPlacement ? t('coord.placedPill') : t('coord.appsCountPill', { count: student.applications?.length || 0 })}
                            </span>
                            <span style={{ fontSize: '12px', color: '#FFB877', fontWeight: 500 }}>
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
                      background: '#2E231D',
                      border: '1px solid #3A302B',
                      color: '#ffffff',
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
                  <span style={{ color: '#ffffff', fontSize: '13px' }}>
                    {t('coord.studentIdLabel', { id: selectedStudent.applicant_id })}
                  </span>
                </div>

                <div style={{ background: '#1E1917', border: '1px solid #3A302B', borderRadius: '12px', padding: '20px', marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', color: '#ffffff' }}>
                        {selectedStudent.first_name} {selectedStudent.last_name}
                      </h2>
                      <div style={{ color: '#FFB877', fontSize: '14px', marginBottom: '10px' }}>
                        {translateUniversity(selectedStudent.university)} · {translateDepartment(selectedStudent.department)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                      <div style={{ background: '#2E231D', padding: '8px 14px', borderRadius: '8px', border: '1px solid #3A302B' }}>
                        <small style={{ color: '#ffffff', display: 'block' }}>{t('coord.cumGpa')}</small>
                        <strong style={{ fontSize: '16px', color: '#ffffff' }}>{selectedStudent.cgpa || t('common.na')}</strong>
                      </div>
                      <div style={{ background: '#2E231D', padding: '8px 14px', borderRadius: '8px', border: '1px solid #3A302B' }}>
                        <small style={{ color: '#ffffff', display: 'block' }}>{t('coord.gradYear')}</small>
                        <strong style={{ fontSize: '16px', color: '#ffffff' }}>{selectedStudent.graduation_year || t('comp.ongoing')}</strong>
                      </div>
                      <div style={{ background: '#2E231D', padding: '8px 14px', borderRadius: '8px', border: '1px solid #3A302B' }}>
                        <small style={{ color: '#ffffff', display: 'block' }}>{t('coord.appsLabel')}</small>
                        <strong style={{ fontSize: '16px', color: '#FFB877' }}>{selectedStudent.applications?.length || 0}</strong>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '20px', marginTop: '12px', fontSize: '13px', color: '#ffffff', flexWrap: 'wrap' }}>
                    <span>📧 <strong>{t('coord.emailLabel')}</strong> {selectedStudent.email}</span>
                    <span>📞 <strong>{t('coord.phoneLabel')}</strong> {selectedStudent.phone_number || t('coord.phoneNotProvided')}</span>
                  </div>
                </div>

                <h3 style={{ fontSize: '18px', color: '#ffffff', marginBottom: '14px' }}>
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
                        background: '#1E1917',
                        border: '1px solid #3A302B',
                        borderRadius: '12px',
                        padding: '24px',
                        marginBottom: '20px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid #2E231D', paddingBottom: '16px', marginBottom: '16px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <h4 style={{ margin: 0, fontSize: '18px', color: '#ffffff' }}>
                              {app.internship_title}
                            </h4>
                            <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', background: '#2E231D', color: '#ffffff' }}>
                              {translateStatus(app.internship_type || 'on-site')}
                            </span>
                          </div>
                          <div style={{ color: '#FFB877', fontSize: '14px', fontWeight: 500 }}>
                            {t('coord.employingOrg', { name: app.company_name })}
                          </div>
                          <div style={{ fontSize: '12px', color: '#ffffff', marginTop: '4px' }}>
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
                          <div style={{ fontSize: '11px', color: '#ffffff', marginTop: '6px' }}>
                            {t('coord.appliedDate', { date: app.applied_at ? new Date(app.applied_at).toLocaleDateString(lang === 'am' ? 'am-ET' : undefined) : '—' })}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginBottom: '20px' }}>
                        <div style={{ background: '#141110', padding: '12px', borderRadius: '8px', border: '1px solid #2E231D' }}>
                          <strong style={{ fontSize: '12px', color: '#ffffff', display: 'block', marginBottom: '4px' }}>{t('coord.roleReqs')}</strong>
                          <p style={{ margin: 0, fontSize: '12px', color: '#ffffff', lineHeight: '1.5' }}>
                            {app.requirements || t('coord.noReqs')}
                          </p>
                        </div>
                        <div style={{ background: '#141110', padding: '12px', borderRadius: '8px', border: '1px solid #2E231D' }}>
                          <strong style={{ fontSize: '12px', color: '#ffffff', display: 'block', marginBottom: '4px' }}>{t('coord.candCoverLetter')}</strong>
                          <p style={{ margin: 0, fontSize: '12px', color: '#ffffff', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                            {app.cover_letter || t('coord.noCoverProvided')}
                          </p>
                        </div>
                      </div>

                      <div style={{ background: '#141110', border: '1px solid #2E231D', borderRadius: '10px', padding: '18px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '20px' }}>👔</span>
                            <div>
                              <strong style={{ fontSize: '15px', color: '#ffffff' }}>
                                {t('coord.assignedAdvisor', { name: app.company_advisor || t('coord.notAssignedYet') })}
                              </strong>
                              {app.company_advisor && (
                                <div style={{ fontSize: '12px', color: '#ffffff' }}>
                                  {t('coord.advisorContact', { email: app.company_advisor_email, phone: app.company_advisor_phone || t('coord.phoneNotProvided') })}
                                </div>
                              )}
                            </div>
                          </div>
                          {!app.company_advisor && (
                            <span style={{ fontSize: '12px', color: '#F28C28', background: 'rgba(245, 158, 11, 0.1)', padding: '4px 10px', borderRadius: '6px' }}>
                              {t('coord.awaitingAdvisor')}
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '12px' }}>
                          <div style={{ background: '#1E1917', borderRadius: '8px', padding: '14px', border: '1px solid #3A302B' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                              <strong style={{ fontSize: '13px', color: '#FFB877' }}>
                                {t('coord.attDelivered', { count: app.advisor_attendance?.length || 0 })}
                              </strong>
                            </div>
                            {(!app.advisor_attendance || app.advisor_attendance.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#ffffff' }}>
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
                                            background: att.status === 'present' ? 'rgba(134, 239, 172, 0.16)' : 'rgba(255, 138, 128, 0.15)',
                                            color: att.status === 'present' ? '#86EFAC' : '#FF8A80',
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

                          <div style={{ background: '#1E1917', borderRadius: '8px', padding: '14px', border: '1px solid #3A302B' }}>
                            <strong style={{ fontSize: '13px', color: '#FFB877', display: 'block', marginBottom: '10px' }}>
                              {t('coord.progDelivered', { count: app.advisor_progress?.length || 0 })}
                            </strong>
                            {(!app.advisor_progress || app.advisor_progress.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#ffffff' }}>
                                {t('coord.noProgLogged')}
                              </p>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {app.advisor_progress.map((prog) => (
                                  <div key={prog.progress_id} style={{ background: '#141110', padding: '12px', borderRadius: '6px', border: '1px solid #2E231D' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                                      <strong style={{ fontSize: '12px', color: '#ffffff' }}>{t('coord.datePrefix', { date: prog.date })}</strong>
                                    </div>
                                    <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: '#ffffff' }}>
                                      <strong>{t('coord.workDesc')}</strong> {prog.description}
                                    </p>
                                    {prog.achievements && (
                                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#86EFAC' }}>
                                        <strong>{t('coord.achievements')}</strong> {prog.achievements}
                                      </p>
                                    )}
                                    {prog.challenges && (
                                      <p style={{ margin: 0, fontSize: '12px', color: '#F28C28' }}>
                                        <strong>{t('coord.challenges')}</strong> {prog.challenges}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div style={{ background: '#1E1917', borderRadius: '8px', padding: '14px', border: '1px solid #3A302B' }}>
                            <strong style={{ fontSize: '13px', color: '#FFB877', display: 'block', marginBottom: '10px' }}>
                              {t('coord.evalDelivered', { count: app.advisor_evaluations?.length || 0 })}
                            </strong>
                            {(!app.advisor_evaluations || app.advisor_evaluations.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#ffffff' }}>
                                {t('coord.noEvalLogged')}
                              </p>
                            ) : (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                                {app.advisor_evaluations.map((ev) => (
                                  <div key={ev.evaluation_id} style={{ background: '#141110', padding: '12px', borderRadius: '6px', border: '1px solid #2E231D' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                      <strong style={{ fontSize: '13px', color: '#ffffff' }}>{translateStatus(ev.type)}</strong>
                                      <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#FFB877' }}>
                                        {ev.score !== null ? `${ev.score} / 100` : t('coord.ungraded')}
                                      </span>
                                    </div>
                                    <small style={{ color: '#ffffff', display: 'block', marginBottom: '6px' }}>{t('coord.datePrefix', { date: ev.date })}</small>
                                    <p style={{ margin: 0, fontSize: '12px', color: '#ffffff', lineHeight: '1.4' }}>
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
        {showChatPopup && (
          <section className="coordinator-chat-popup" style={{ position: 'fixed', right: '24px', bottom: '24px', width: 'min(720px, calc(100vw - 48px))', height: 'min(650px, calc(100vh - 48px))', zIndex: 80, margin: 0, padding: '16px', borderRadius: '16px', background: '#141110', border: '1px solid #4A392C', boxShadow: '0 24px 80px rgba(0,0,0,.75)', overflowY: 'auto' }}>
            <div className="section-header-row">
              <div>
                <h2>{t('coord.recChatTitle')}</h2>
                <p className="section-desc">
                  Students send recommendation letter requests here. Reply with a message or attach the letter file and check <strong>"Mark as Official Letter"</strong> — it will appear instantly in the student's documents.
                </p>
              </div>
              <button onClick={loadChatThreads} className="refresh-btn">
                {t('cand.refreshMatches')}
              </button>
              <button type="button" onClick={() => setShowChatPopup(false)} className="refresh-btn" aria-label="Close chat">
                ✕
              </button>
            </div>

            {chatError && <div className="feedback-banner">{chatError}</div>}

            {chatThreads.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('coord.noChatThreads')}</p>
              </div>
            ) : (
              <div className="coordinator-chat-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(190px, 220px) 1fr', gap: '12px', alignItems: 'start' }}>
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
                            background: active ? '#3A2411' : '#141110',
                            border: active ? '1px solid #FFB877' : '1px solid #3A302B',
                            color: '#ffffff',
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
                          <div style={{ fontSize: '12px', color: '#ffffff', marginTop: '4px' }}>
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
                    <p style={{ color: '#ffffff', fontSize: '14px' }}>{t('coord.selectThreadPrompt')}</p>
                  ) : (
                    <>
                      {(() => {
                        const activeThread = chatThreads.find((x) => x.thread_id === selectedThreadId)
                        if (!activeThread) return null
                        return (
                          <div style={{ borderBottom: '1px solid #3A302B', paddingBottom: '10px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                            <div>
                              <strong style={{ fontSize: '16px', color: '#ffffff' }}>{activeThread.student?.name}</strong>
                              <div style={{ fontSize: '12px', color: '#ffffff' }}>
                                {activeThread.student?.email} · {activeThread.student?.department ? translateDepartment(activeThread.student.department) : ''} · CGPA {activeThread.student?.cgpa || t('common.na')} · {activeThread.student?.graduation_year || ''}
                              </div>
                            </div>
                            <span className={`status-badge status-${activeThread.has_received_letter ? 'approved' : 'pending'}`}>
                              {translateStatus(activeThread.status)}
                            </span>
                          </div>
                        )
                      })()}

                      <RecommendationChatMessages
                        messages={chatMessages}
                        loading={false}
                        emptyText={t('cand.chatEmpty')}
                        lang={lang}
                        t={t}
                        onDownload={(msg) =>
                          downloadAuthenticatedFile(`/recommendation-chat/attachments/${msg.message_id}/download/`, msg.attachment_name)
                        }
                        onEditMessage={handleEditCoordinatorMessage}
                        onDeleteMessage={handleDeleteCoordinatorMessage}
                        maxHeight="360px"
                      />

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
                              <label style={{ fontSize: '12px', color: '#ffffff', display: 'block', marginBottom: '4px' }}>
                                {t('coord.attachFileLabel')}
                              </label>
                              <input
                                type="file"
                                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                onChange={(e) => setChatFile(e.target.files?.[0] || null)}
                              />
                            </div>
                            {chatFile && (
                              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#86EFAC', cursor: 'pointer' }}>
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
      </DashboardShell>

      {selectedVerification && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '760px' }}>
            <h3>{t('coord.reviewModalTitle')}</h3>
            <p className="modal-sub">
              {t('coord.evaluatingSub', { name: selectedVerification.student_name || selectedVerification.first_name, company: selectedVerification.company_name })}
            </p>

            <form onSubmit={handleReviewSubmit} className="dash-form">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                <div style={{ background: '#141110', border: '1px solid #3A302B', borderRadius: '10px', padding: '12px' }}>
                  <strong style={{ color: '#FFB877', display: 'block', marginBottom: '8px' }}>Student</strong>
                  <div style={{ display: 'grid', gap: '4px', fontSize: '12px', color: '#fff' }}>
                    <span>{selectedVerification.student_name || `${selectedVerification.first_name || ''} ${selectedVerification.last_name || ''}`}</span>
                    <span>{selectedVerification.student_email || selectedVerification.email}</span>
                    <span>{selectedVerification.department ? translateDepartment(selectedVerification.department) : ''}</span>
                    <span>CGPA: {selectedVerification.cgpa || 'N/A'}</span>
                    <span>Graduation year: {selectedVerification.graduation_year || 'N/A'}</span>
                    <span>University: {selectedVerification.university ? translateUniversity(selectedVerification.university) : 'N/A'}</span>
                  </div>
                </div>
                <div style={{ background: '#141110', border: '1px solid #3A302B', borderRadius: '10px', padding: '12px' }}>
                  <strong style={{ color: '#FFB877', display: 'block', marginBottom: '8px' }}>Company</strong>
                  <div style={{ display: 'grid', gap: '4px', fontSize: '12px', color: '#fff' }}>
                    <span>{selectedVerification.company_name}</span>
                    <span>{selectedVerification.company_email}</span>
                    <span>{selectedVerification.company_phone || 'N/A'}</span>
                    <span>{[selectedVerification.company_city, selectedVerification.company_state].filter(Boolean).join(', ') || selectedVerification.company_address || 'N/A'}</span>
                    {selectedVerification.company_website && <span>{selectedVerification.company_website}</span>}
                  </div>
                </div>
                <div style={{ background: '#141110', border: '1px solid #3A302B', borderRadius: '10px', padding: '12px' }}>
                  <strong style={{ color: '#FFB877', display: 'block', marginBottom: '8px' }}>Opportunity</strong>
                  <div style={{ display: 'grid', gap: '4px', fontSize: '12px', color: '#fff' }}>
                    <span>{selectedVerification.internship_title}</span>
                    <span>Type: {translateStatus(selectedVerification.internship_type || 'on-site')}</span>
                    <span>Location: {selectedVerification.location || 'N/A'}</span>
                    <span>Deadline: {selectedVerification.application_deadline || 'N/A'}</span>
                    <span>Positions: {selectedVerification.available_positions || 'N/A'}</span>
                    <span>Minimum CGPA: {selectedVerification.min_cgpa || 'N/A'}</span>
                  </div>
                </div>
              </div>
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
            <div style={{ background: '#141110', padding: '16px', borderRadius: '8px', border: '1px solid #2E231D', whiteSpace: 'pre-wrap', lineHeight: '1.6', fontSize: '13px', color: '#ffffff', maxHeight: '350px', overflowY: 'auto', marginBottom: '20px' }}>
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

      {/* Student candidate detail popup */}
      {popupStudent && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '520px' }}>
            <h3>👤 {popupStudent.student_name}</h3>
            <p className="modal-sub">Candidate Information</p>
            <div style={{ display: 'grid', gap: '8px', fontSize: '13px', color: '#fff', background: '#141110', border: '1px solid #3A302B', borderRadius: '10px', padding: '14px', marginBottom: '16px' }}>
              <div><span style={{ color: '#8A7A6E' }}>Email: </span>{popupStudent.student_email}</div>
              <div><span style={{ color: '#8A7A6E' }}>Phone: </span>{popupStudent.student_phone || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>University: </span>{popupStudent.university ? translateUniversity(popupStudent.university) : 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>Department: </span>{popupStudent.department ? translateDepartment(popupStudent.department) : 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>CGPA: </span>{popupStudent.cgpa || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>Graduation Year: </span>{popupStudent.graduation_year || 'N/A'}</div>
              <div style={{ borderTop: '1px solid #3A302B', paddingTop: '10px', marginTop: '4px' }}>
                <span style={{ color: '#8A7A6E', display: 'block', marginBottom: '8px' }}>Documents</span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {popupStudent.has_cv ? (
                    <>
                      <button type="button" onClick={() => viewAuthenticatedFile(`/applications/${popupStudent.application_id}/cv/`, popupStudent.cv_file_name || 'cv.pdf')} className="btn-sm btn-accept" style={{ fontSize: '11px', padding: '4px 10px' }}>👁 Open CV</button>
                      <button type="button" onClick={() => downloadAuthenticatedFile(`/applications/${popupStudent.application_id}/cv/`, popupStudent.cv_file_name || 'cv.pdf')} className="btn-sm secondary" style={{ fontSize: '11px', padding: '4px 10px' }}>↓ Download CV</button>
                    </>
                  ) : (
                    <span style={{ fontSize: '12px', color: '#FF8A80' }}>No CV uploaded</span>
                  )}
                  {popupStudent.has_recommendation_letter ? (
                    <>
                      <button type="button" onClick={() => viewAuthenticatedFile(
                        popupStudent.recommendation_message_id
                          ? `/recommendation-chat/attachments/${popupStudent.recommendation_message_id}/download/`
                          : `/candidate/documents/${popupStudent.recommendation_document_id}/download/`,
                        popupStudent.recommendation_file_name || 'recommendation.pdf'
                      )} className="btn-sm btn-accept" style={{ fontSize: '11px', padding: '4px 10px' }}>👁 Open Rec. Letter</button>
                      <button type="button" onClick={() => downloadAuthenticatedFile(
                        popupStudent.recommendation_message_id
                          ? `/recommendation-chat/attachments/${popupStudent.recommendation_message_id}/download/`
                          : `/candidate/documents/${popupStudent.recommendation_document_id}/download/`,
                        popupStudent.recommendation_file_name || 'recommendation.pdf'
                      )} className="btn-sm secondary" style={{ fontSize: '11px', padding: '4px 10px' }}>↓ Download Rec. Letter</button>
                    </>
                  ) : (
                    <span style={{ fontSize: '12px', color: '#FF8A80' }}>No recommendation letter</span>
                  )}
                </div>
              </div>
            </div>
            <div className="modal-buttons">
              <button type="button" onClick={() => setPopupStudent(null)} className="btn-confirm">{t('common.close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Company detail popup */}
      {popupCompany && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '480px' }}>
            <h3>🏢 {popupCompany.company_name}</h3>
            <p className="modal-sub">Target Employing Company</p>
            <div style={{ display: 'grid', gap: '8px', fontSize: '13px', color: '#fff', background: '#141110', border: '1px solid #3A302B', borderRadius: '10px', padding: '14px', marginBottom: '16px' }}>
              <div><span style={{ color: '#8A7A6E' }}>Email: </span>{popupCompany.company_email || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>Phone: </span>{popupCompany.company_phone || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>Address: </span>{[popupCompany.company_city, popupCompany.company_state, popupCompany.company_address].filter(Boolean).join(', ') || 'N/A'}</div>
              {popupCompany.company_website && <div><span style={{ color: '#8A7A6E' }}>Website: </span><a href={popupCompany.company_website} target="_blank" rel="noreferrer" style={{ color: '#FFB877' }}>{popupCompany.company_website}</a></div>}
              {popupCompany.company_description && <div style={{ borderTop: '1px solid #3A302B', paddingTop: '10px', marginTop: '4px' }}><span style={{ color: '#8A7A6E', display: 'block', marginBottom: '4px' }}>About: </span>{popupCompany.company_description}</div>}
            </div>
            <div className="modal-buttons">
              <button type="button" onClick={() => setPopupCompany(null)} className="btn-confirm">{t('common.close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Applied opportunity detail popup */}
      {popupOpportunity && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '520px' }}>
            <h3>📋 {popupOpportunity.internship_title}</h3>
            <p className="modal-sub">Applied Opportunity — {popupOpportunity.company_name}</p>
            <div style={{ display: 'grid', gap: '8px', fontSize: '13px', color: '#fff', background: '#141110', border: '1px solid #3A302B', borderRadius: '10px', padding: '14px', marginBottom: '16px' }}>
              <div><span style={{ color: '#8A7A6E' }}>Type: </span>{translateStatus(popupOpportunity.internship_type || 'on-site')}</div>
              <div><span style={{ color: '#8A7A6E' }}>Location: </span>{popupOpportunity.location || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>Positions Available: </span>{popupOpportunity.available_positions || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>Min. CGPA: </span>{popupOpportunity.min_cgpa || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>Application Deadline: </span>{popupOpportunity.application_deadline || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>Start Date: </span>{popupOpportunity.start_date || 'N/A'}</div>
              <div><span style={{ color: '#8A7A6E' }}>End Date: </span>{popupOpportunity.end_date || 'N/A'}</div>
              {popupOpportunity.requirements && <div style={{ borderTop: '1px solid #3A302B', paddingTop: '10px', marginTop: '4px' }}><span style={{ color: '#8A7A6E', display: 'block', marginBottom: '4px' }}>Requirements: </span>{popupOpportunity.requirements}</div>}
              {popupOpportunity.internship_description && <div style={{ borderTop: '1px solid #3A302B', paddingTop: '10px', marginTop: '4px' }}><span style={{ color: '#8A7A6E', display: 'block', marginBottom: '4px' }}>Description: </span>{popupOpportunity.internship_description}</div>}
            </div>
            <div className="modal-buttons">
              <button type="button" onClick={() => setPopupOpportunity(null)} className="btn-confirm">{t('common.close')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
