import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api/client'

export default function CoordinatorDashboard() {
  const [activeTab, setActiveTab] = useState('verifications')
  const [verifications, setVerifications] = useState([])
  const [placements, setPlacements] = useState([])
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [coordinatorUniversity, setCoordinatorUniversity] = useState('')
  const [coordinatorDepartment, setCoordinatorDepartment] = useState('')

  // Status Filter for Applications
  const [statusFilter, setStatusFilter] = useState('pending')
  const [studentSearch, setStudentSearch] = useState('')
  const [viewCoverLetterApp, setViewCoverLetterApp] = useState(null)

  // Review Modal
  const [selectedVerification, setSelectedVerification] = useState(null)
  const [reviewStatus, setReviewStatus] = useState('approved')
  const [remarks, setRemarks] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    loadCoordinatorData()
  }, [])

  const loadCoordinatorData = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const [vRes, pRes] = await Promise.allSettled([
        api.get('/coordinator/student-verifications/'),
        api.get('/coordinator/placements/'),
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
        if (rawData && rawData.coordinator_department) {
          setCoordinatorDepartment(rawData.coordinator_department)
        }
        setVerifications(list)

        // If a student was selected, refresh their reference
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
      alert(`Application marked as ${reviewStatus}!`)
      setSelectedVerification(null)
      setRemarks('')
      loadCoordinatorData()
    } catch (err) {
      alert('Review failed: ' + (err.response?.data?.error || err.message))
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickAction = async (app, status) => {
    const appId = app.application_id || app.application?.application_id
    if (!appId) return
    if (!window.confirm(`Are you sure you want to mark this application for ${app.company_name || 'the company'} as ${status}?`)) return
    try {
      await api.patch(`/coordinator/applications/${appId}/review/`, { status })
      loadCoordinatorData()
    } catch (err) {
      alert('Action failed: ' + (err.response?.data?.error || err.message))
    }
  }

  const safeList = Array.isArray(verifications) ? verifications : []

  // Flatten applications for comprehensive oversight in Tab 1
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

  // Students filtering for Tab 3 (Managed Students)
  const filteredStudents = safeList.filter((s) => {
    const q = studentSearch.trim().toLowerCase()
    if (!q) return true
    const text = `${s.first_name} ${s.last_name} ${s.email} ${s.department} ${s.phone_number}`.toLowerCase()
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
            <span className="dash-badge">
              🏛️ {coordinatorUniversity ? `${coordinatorUniversity} Coordinator Portal` : 'University Coordinator Portal'}
            </span>
            <h1>Academic Verification & Placements</h1>
            <p className="dash-sub">
              {coordinatorUniversity ? (
                <>Managing applications and corporate placements strictly for accredited <strong>{coordinatorUniversity}</strong> students.</>
              ) : (
                <>Verify student applications before company delivery, track target hiring companies, and oversee corporate placements.</>
              )}
            </p>
          </div>

          <div className="dash-stats-grid">
            <div className="dash-stat-box">
              <span className="stat-label">Pending Approval</span>
              <strong className="stat-value" style={{ color: pendingCount > 0 ? '#f59e0b' : '#38bdf8' }}>
                {pendingCount}
              </strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Approved Applications</span>
              <strong className="stat-value">{verifiedCount}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Managed Students</span>
              <strong className="stat-value">{safeList.length}</strong>
            </div>
          </div>
        </header>

        {/* Navigation Tabs */}
        <div className="dash-tabs">
          <button
            className={`dash-tab ${activeTab === 'verifications' ? 'active' : ''}`}
            onClick={() => { setActiveTab('verifications'); setSelectedStudent(null) }}
          >
            📋 Application Approvals ({pendingCount})
          </button>
          <button
            className={`dash-tab ${activeTab === 'placements' ? 'active' : ''}`}
            onClick={() => { setActiveTab('placements'); setSelectedStudent(null) }}
          >
            🏢 Monitored Placements ({placements.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'students' ? 'active' : ''}`}
            onClick={() => setActiveTab('students')}
          >
            👥 Managed Students ({safeList.length})
          </button>
        </div>

        {/* Tab 1: Verifications / Applications Oversight */}
        {activeTab === 'verifications' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h2>Candidate Application Review Queue</h2>
                <p className="section-desc">
                  Review {coordinatorUniversity ? `${coordinatorUniversity} student` : 'student'} qualifications and target company before releasing applications to employers.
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
                  <option value="pending">Pending Approval ({pendingCount})</option>
                  <option value="approved">Approved Applications ({verifiedCount})</option>
                  <option value="rejected">Rejected</option>
                  <option value="all">All Applications ({allApplications.length})</option>
                </select>
                <button onClick={loadCoordinatorData} className="refresh-btn">↻ Refresh</button>
              </div>
            </div>

            {errorMsg && (
              <div className="feedback-banner" style={{ background: 'rgba(240, 82, 82, 0.15)', borderColor: '#ff6b6b', color: '#ff8a8a', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
                ⚠️ {errorMsg}
              </div>
            )}

            {loading ? (
              <p className="loading-text">Loading application queue...</p>
            ) : filteredApplications.length === 0 ? (
              <div className="empty-state-box">
                <p>No applications match the current status filter.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Student Candidate</th>
                      <th>Target Employing Company</th>
                      <th>Applied Opportunity</th>
                      <th>Submission Details</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApplications.map((app) => (
                      <tr key={app.application_id}>
                        <td>
                          <strong>{app.student_name}</strong>
                          <div style={{ fontSize: '11px', color: '#8899b8' }}>{app.student_email}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            {app.department || 'N/A'} · CGPA: {app.cgpa || 'N/A'}
                          </div>
                        </td>
                        <td>
                          <strong style={{ color: '#38bdf8' }}>{app.company_name}</strong>
                          <div style={{ fontSize: '11px', color: '#8899b8' }}>{app.company_email}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{app.company_phone || 'No phone'} · {app.company_address || 'Address on file'}</div>
                        </td>
                        <td>
                          <div><strong>{app.internship_title}</strong></div>
                          <span style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px', background: '#1e293b', color: '#94a3b8' }}>
                            {app.internship_type || 'on-site'}
                          </span>
                          {app.location && <small style={{ color: '#64748b', marginLeft: '6px' }}>📍 {app.location}</small>}
                        </td>
                        <td>
                          <div style={{ fontSize: '12px' }}>
                            {app.applied_at ? new Date(app.applied_at).toLocaleDateString() : '—'}
                          </div>
                          {app.cover_letter ? (
                            <button
                              onClick={() => setViewCoverLetterApp(app)}
                              style={{ background: 'transparent', border: 'none', color: '#38bdf8', padding: 0, fontSize: '11px', cursor: 'pointer', textDecoration: 'underline' }}
                            >
                              Read Cover Letter
                            </button>
                          ) : (
                            <small style={{ color: '#64748b' }}>No cover letter</small>
                          )}
                        </td>
                        <td>
                          <span className={`status-badge ${app.status === 'coordinator_approved' ? 'status-approved' : app.status === 'coordinator_rejected' ? 'status-rejected' : 'status-pending'}`}>
                            {app.status === 'coordinator_pending' ? 'Pending Approval' : app.status === 'coordinator_approved' ? 'Approved for Company' : app.status}
                          </span>
                        </td>
                        <td>
                          {app.status === 'coordinator_pending' ? (
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                onClick={() => handleQuickAction(app, 'approved')}
                                className="btn-sm btn-accept"
                                title="Approve and deliver application to company"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedVerification(app)
                                  setReviewStatus('rejected')
                                }}
                                className="btn-sm btn-reject"
                                title="Reject student application"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#64748b' }}>Processed</span>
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
                <h2>Active Student Placements</h2>
                <p className="section-desc">Students from your institution currently active in accredited corporate placements.</p>
              </div>
            </div>

            {placements.length === 0 ? (
              <div className="empty-state-box">
                <p>No active placements recorded for your university students yet.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Placement ID</th>
                      <th>Student Name</th>
                      <th>Department</th>
                      <th>Employing Organization</th>
                      <th>Internship Position</th>
                      <th>Duration</th>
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
                        <td>{p.department || 'N/A'}</td>
                        <td><strong style={{ color: '#38bdf8' }}>{p.organization_name}</strong></td>
                        <td>{p.internship_title}</td>
                        <td>
                          <small>
                            Start: {p.start_date || 'Active'}<br />
                            End: {p.end_date || 'Ongoing'}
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

        {/* Tab 3: Managed Students & Company Advisor Deliverables */}
        {activeTab === 'students' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
              <div>
                <h2>Managed Students Directory</h2>
                <p className="section-desc">
                  Select any specific student from {coordinatorUniversity || 'your institution'} to view their applications and the full supervision records delivered by their Company Advisor.
                </p>
              </div>

              {!selectedStudent && (
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search by student name, email, or department..."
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
                    Showing {filteredStudents.length} of {safeList.length} Students
                  </span>
                </div>
              )}
            </div>

            {loading && <p className="loading-text">Loading student directory...</p>}

            {/* List of Managed Students (when none is selected) */}
            {!selectedStudent && !loading && (
              <>
                {filteredStudents.length === 0 ? (
                  <div className="empty-state-box">
                    <p>{safeList.length === 0 ? 'No students are registered under your university yet.' : 'No students match your search query.'}</p>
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
                              <strong>{student.department || 'General Studies'}</strong> · CGPA: {student.cgpa || 'N/A'}
                            </p>
                            <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#94a3b8' }}>
                              Phone: {student.phone_number || 'Not provided'}
                            </p>
                          </div>

                          <div style={{ borderTop: '1px solid #1e293b', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px', background: hasAdvisor ? 'rgba(56, 189, 248, 0.15)' : hasPlacement ? 'rgba(34, 197, 94, 0.15)' : 'rgba(148, 163, 184, 0.1)', color: hasAdvisor ? '#38bdf8' : hasPlacement ? '#4ade80' : '#94a3b8' }}>
                              {hasAdvisor ? '👔 Advisor Assigned' : hasPlacement ? '🎓 Placed' : `${student.applications?.length || 0} Applications`}
                            </span>
                            <span style={{ fontSize: '12px', color: '#38bdf8', fontWeight: 500 }}>
                              Inspect Details →
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )}

            {/* Selected Student: Comprehensive Profile + Advisor Delivery */}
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
                    ← Return to Managed Students Directory
                  </button>
                  <span style={{ color: '#94a3b8', fontSize: '13px' }}>
                    Student ID: #{selectedStudent.applicant_id}
                  </span>
                </div>

                {/* Student Academic Card */}
                <div style={{ background: '#131b2e', border: '1px solid #243354', borderRadius: '12px', padding: '20px', marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', color: '#f8fafc' }}>
                        {selectedStudent.first_name} {selectedStudent.last_name}
                      </h2>
                      <div style={{ color: '#38bdf8', fontSize: '14px', marginBottom: '10px' }}>
                        {selectedStudent.university} · {selectedStudent.department}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                      <div style={{ background: '#1e293b', padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155' }}>
                        <small style={{ color: '#94a3b8', display: 'block' }}>Cumulative GPA</small>
                        <strong style={{ fontSize: '16px', color: '#f8fafc' }}>{selectedStudent.cgpa || 'N/A'}</strong>
                      </div>
                      <div style={{ background: '#1e293b', padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155' }}>
                        <small style={{ color: '#94a3b8', display: 'block' }}>Graduation Year</small>
                        <strong style={{ fontSize: '16px', color: '#f8fafc' }}>{selectedStudent.graduation_year || 'Ongoing'}</strong>
                      </div>
                      <div style={{ background: '#1e293b', padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155' }}>
                        <small style={{ color: '#94a3b8', display: 'block' }}>Applications</small>
                        <strong style={{ fontSize: '16px', color: '#38bdf8' }}>{selectedStudent.applications?.length || 0}</strong>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '20px', marginTop: '12px', fontSize: '13px', color: '#94a3b8', flexWrap: 'wrap' }}>
                    <span>📧 <strong>Email:</strong> {selectedStudent.email}</span>
                    <span>📞 <strong>Phone:</strong> {selectedStudent.phone_number || 'Not provided'}</span>
                  </div>
                </div>

                <h3 style={{ fontSize: '18px', color: '#f8fafc', marginBottom: '14px' }}>
                  Supervised Applications & Company Advisor Deliverables
                </h3>

                {(!selectedStudent.applications || selectedStudent.applications.length === 0) ? (
                  <div className="empty-state-box">
                    <p>This student has not submitted any internship applications yet.</p>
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
                      {/* Application & Company Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid #1e293b', paddingBottom: '16px', marginBottom: '16px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <h4 style={{ margin: 0, fontSize: '18px', color: '#f8fafc' }}>
                              {app.internship_title}
                            </h4>
                            <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', background: '#1e293b', color: '#94a3b8' }}>
                              {app.internship_type || 'on-site'}
                            </span>
                          </div>
                          <div style={{ color: '#38bdf8', fontSize: '14px', fontWeight: 500 }}>
                            🏢 Employing Organization: {app.company_name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                            Contact: {app.company_email} · Phone: {app.company_phone || 'N/A'} · Address: {app.company_address || 'On file'}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <span className={`status-badge ${app.status === 'coordinator_approved' ? 'status-approved' : app.status === 'coordinator_rejected' ? 'status-rejected' : 'status-pending'}`}>
                            {app.status === 'coordinator_pending' ? 'Pending Approval' : app.status === 'coordinator_approved' ? 'Approved for Company' : app.status}
                          </span>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                            Applied: {app.applied_at ? new Date(app.applied_at).toLocaleDateString() : '—'}
                          </div>
                        </div>
                      </div>

                      {/* Cover Letter & Opportunity Details */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginBottom: '20px' }}>
                        <div style={{ background: '#0b1120', padding: '12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                          <strong style={{ fontSize: '12px', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Role Requirements</strong>
                          <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5' }}>
                            {app.requirements || 'No specific requirements listed.'}
                          </p>
                        </div>
                        <div style={{ background: '#0b1120', padding: '12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
                          <strong style={{ fontSize: '12px', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Candidate Cover Letter</strong>
                          <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                            {app.cover_letter || 'No cover letter provided.'}
                          </p>
                        </div>
                      </div>

                      {/* COMPANY ADVISOR DELIVERABLES */}
                      <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '10px', padding: '18px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '20px' }}>👔</span>
                            <div>
                              <strong style={{ fontSize: '15px', color: '#f8fafc' }}>
                                Assigned Company Advisor: {app.company_advisor || 'Not assigned yet'}
                              </strong>
                              {app.company_advisor && (
                                <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                                  Advisor Email: {app.company_advisor_email} · Phone: {app.company_advisor_phone || 'Not provided'}
                                </div>
                              )}
                            </div>
                          </div>
                          {!app.company_advisor && (
                            <span style={{ fontSize: '12px', color: '#f59e0b', background: 'rgba(245, 158, 11, 0.1)', padding: '4px 10px', borderRadius: '6px' }}>
                              Awaiting Company Advisor Assignment
                            </span>
                          )}
                        </div>

                        {/* Deliverables Section: Attendance, Progress, Evaluations */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '12px' }}>
                          {/* 1. Attendance Records */}
                          <div style={{ background: '#131b2e', borderRadius: '8px', padding: '14px', border: '1px solid #243354' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                              <strong style={{ fontSize: '13px', color: '#38bdf8' }}>
                                📅 Attendance Records Delivered ({app.advisor_attendance?.length || 0})
                              </strong>
                            </div>
                            {(!app.advisor_attendance || app.advisor_attendance.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                No attendance records have been logged yet by the company advisor for this placement.
                              </p>
                            ) : (
                              <div className="table-wrapper">
                                <table className="dash-table" style={{ fontSize: '12px' }}>
                                  <thead>
                                    <tr>
                                      <th>Date</th>
                                      <th>Attendance Status</th>
                                      <th>Advisor Remarks</th>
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
                                            {att.status.toUpperCase()}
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

                          {/* 2. Progress Milestone Records */}
                          <div style={{ background: '#131b2e', borderRadius: '8px', padding: '14px', border: '1px solid #243354' }}>
                            <strong style={{ fontSize: '13px', color: '#38bdf8', display: 'block', marginBottom: '10px' }}>
                              📈 Weekly Progress & Milestones Delivered ({app.advisor_progress?.length || 0})
                            </strong>
                            {(!app.advisor_progress || app.advisor_progress.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                No weekly progress logs submitted yet by the company advisor.
                              </p>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {app.advisor_progress.map((prog) => (
                                  <div key={prog.progress_id} style={{ background: '#0b1120', padding: '12px', borderRadius: '6px', border: '1px solid #1e293b' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                                      <strong style={{ fontSize: '12px', color: '#f8fafc' }}>Date: {prog.date}</strong>
                                    </div>
                                    <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: '#cbd5e1' }}>
                                      <strong>Work Description:</strong> {prog.description}
                                    </p>
                                    {prog.achievements && (
                                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#4ade80' }}>
                                        <strong>Achievements:</strong> {prog.achievements}
                                      </p>
                                    )}
                                    {prog.challenges && (
                                      <p style={{ margin: 0, fontSize: '12px', color: '#fb923c' }}>
                                        <strong>Challenges / Blockers:</strong> {prog.challenges}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* 3. Performance Evaluations */}
                          <div style={{ background: '#131b2e', borderRadius: '8px', padding: '14px', border: '1px solid #243354' }}>
                            <strong style={{ fontSize: '13px', color: '#38bdf8', display: 'block', marginBottom: '10px' }}>
                              ⭐ Performance Evaluations Delivered ({app.advisor_evaluations?.length || 0})
                            </strong>
                            {(!app.advisor_evaluations || app.advisor_evaluations.length === 0) ? (
                              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                No performance evaluations submitted yet by the company advisor.
                              </p>
                            ) : (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                                {app.advisor_evaluations.map((ev) => (
                                  <div key={ev.evaluation_id} style={{ background: '#0b1120', padding: '12px', borderRadius: '6px', border: '1px solid #1e293b' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                      <strong style={{ fontSize: '13px', color: '#f8fafc' }}>{ev.type}</strong>
                                      <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#38bdf8' }}>
                                        {ev.score !== null ? `${ev.score} / 100` : 'Ungraded'}
                                      </span>
                                    </div>
                                    <small style={{ color: '#64748b', display: 'block', marginBottom: '6px' }}>Date: {ev.date}</small>
                                    <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.4' }}>
                                      <strong>Advisor Feedback:</strong> {ev.feedback || 'None provided.'}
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
      </div>

      {/* Review Modal for Approval / Rejection */}
      {selectedVerification && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Review Student Application</h3>
            <p className="modal-sub">
              Evaluating candidate: <strong>{selectedVerification.student_name || selectedVerification.first_name}</strong> for <strong>{selectedVerification.company_name}</strong>
            </p>

            <form onSubmit={handleReviewSubmit} className="dash-form">
              <div className="form-field">
                <label>Verification Decision</label>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value)}
                >
                  <option value="approved">Approve Application (Deliver to Company)</option>
                  <option value="rejected">Reject Application (Ineligible)</option>
                </select>
              </div>

              <div className="form-field">
                <label>Official Coordinator Remarks</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Verified enrollment, academic standing, and eligibility."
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
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-confirm"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit Decision ↗'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cover Letter Modal */}
      {viewCoverLetterApp && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '650px' }}>
            <h3>Cover Letter Submission</h3>
            <p className="modal-sub">
              Applicant: <strong>{viewCoverLetterApp.student_name}</strong> · Target: <strong>{viewCoverLetterApp.company_name}</strong>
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
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
