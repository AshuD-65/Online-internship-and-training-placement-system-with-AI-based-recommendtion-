import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api/client'
import FreeDateInput from '../components/FreeDateInput'

export default function CompanyDashboard() {
  const [activeTab, setActiveTab] = useState('internships')
  const [loading, setLoading] = useState(true)

  // Internships
  const [internships, setInternships] = useState([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    requirements: '',
    location: '',
    internship_type: 'on-site',
    compensation_type: 'paid',
    application_deadline: '',
    start_date: '',
    end_date: '',
    available_positions: 1,
  })

  // Applications
  const [applications, setApplications] = useState([])
  const [showOfferModal, setShowOfferModal] = useState(null)
  const [offerForm, setOfferForm] = useState({
    offer_date: new Date().toISOString().split('T')[0],
    response_deadline: '',
  })

  // Placements & Advisors
  const [placements, setPlacements] = useState([])
  const [advisors, setAdvisors] = useState([])
  const [selectedPlacementForAdvisor, setSelectedPlacementForAdvisor] = useState(null)
  const [selectedAdvisorId, setSelectedAdvisorId] = useState('')

  // Activation & Completion Modals
  const [actionPlacement, setActionPlacement] = useState(null) // { type: 'activate' | 'complete' | 'cert', placement }
  const [actionDate, setActionDate] = useState(new Date().toISOString().split('T')[0])
  const [certForm, setCertForm] = useState({ certificate_number: '', file: null })

  const [feedbackMsg, setFeedbackMsg] = useState('')
  const [advisorForm, setAdvisorForm] = useState({ first_name: '', last_name: '', email: '', phone_number: '', specialization: '', password: '' })
  const [advisorFeedback, setAdvisorFeedback] = useState('')
  const [rejectionError, setRejectionError] = useState(null)

  useEffect(() => {
    loadCompanyData()
  }, [])

  const loadCompanyData = async () => {
    setLoading(true)
    try {
      const [intRes, appRes, plRes, advRes] = await Promise.allSettled([
        api.get('/company/internships/'),
        api.get('/company/applications/'),
        api.get('/company/placements/'),
        api.get('/company/advisors/'),
      ])

      const rejectedResult = [intRes, appRes, plRes, advRes].find(
        (r) =>
          r.status === 'rejected' &&
          (r.reason?.response?.data?.approval_status === 'rejected' ||
            (r.reason?.response?.status === 403 &&
              typeof r.reason?.response?.data?.error === 'string' &&
              r.reason?.response?.data?.error.toLowerCase().includes('reject')))
      )
      if (rejectedResult) {
        setRejectionError(
          rejectedResult.reason.response.data.error ||
            'This organization has been rejected by the platform administrator. Access to the employer dashboard is restricted.'
        )
        setLoading(false)
        return
      }

      if (intRes.status === 'fulfilled') setInternships(intRes.value.data.internships || intRes.value.data || [])
      if (appRes.status === 'fulfilled') setApplications(appRes.value.data.applications || appRes.value.data || [])
      if (plRes.status === 'fulfilled') setPlacements(plRes.value.data.placements || plRes.value.data || [])
      if (advRes.status === 'fulfilled') setAdvisors(advRes.value.data.advisors || advRes.value.data || [])
    } catch (err) {
      console.error('Failed to load company portal data', err)
    } finally {
      setLoading(false)
    }
  }

  // Handle Create Internship
  const handleCreateInternship = async (e) => {
    e.preventDefault()
    setFeedbackMsg('')

    const compTag = createForm.compensation_type === 'unpaid' ? '[Unpaid Internship]' : '[Paid Internship]'
    const userDesc = createForm.description.trim()
    const finalDesc = userDesc ? `${compTag} ${userDesc}` : compTag

    const payload = {
      title: createForm.title.trim(),
      description: finalDesc,
      requirements: createForm.requirements.trim() || null,
      location: createForm.location.trim() || null,
      internship_type: (createForm.internship_type || 'on-site').toLowerCase(),
      available_positions: Number(createForm.available_positions) || 1,
      application_deadline: createForm.application_deadline || null,
      start_date: createForm.start_date || null,
      end_date: createForm.end_date || null,
    }

    if (payload.start_date && payload.end_date && payload.end_date < payload.start_date) {
      setFeedbackMsg('End date must be on or after the start date.')
      return
    }

    if (payload.application_deadline && payload.start_date && payload.application_deadline > payload.start_date) {
      setFeedbackMsg('Application deadline cannot be after the planned start date.')
      return
    }

    try {
      await api.post('/company/internships/create/', payload)
      alert('Internship position created successfully!')
      setShowCreateModal(false)
      setCreateForm({
        title: '',
        description: '',
        requirements: '',
        location: '',
        internship_type: 'on-site',
        application_deadline: '',
        start_date: '',
        end_date: '',
        available_positions: 1,
      })
      loadCompanyData()
    } catch (err) {
      const data = err.response?.data
      let errorMsg = 'Failed to create internship. Please verify all fields.'
      if (typeof data === 'object' && data !== null) {
        const firstKey = Object.keys(data)[0]
        const val = data[firstKey]
        errorMsg = `${firstKey}: ${Array.isArray(val) ? val[0] : val}`
      } else if (typeof data === 'string' && !data.includes('<!DOCTYPE')) {
        errorMsg = data
      }
      setFeedbackMsg(errorMsg)
    }
  }

  // Handle Internship Status Change
  const handleInternshipStatus = async (internshipId, newStatus) => {
    try {
      await api.patch(`/company/internships/${internshipId}/status/`, { status: newStatus })
      loadCompanyData()
    } catch (err) {
      alert('Failed to update status: ' + (err.response?.data?.error || err.message))
    }
  }

  // Handle Application Status Change
  const handleApplicationStatus = async (applicationId, newStatus) => {
    try {
      await api.patch(`/company/applications/${applicationId}/status/`, { status: newStatus })
      loadCompanyData()
    } catch (err) {
      alert('Failed to update application: ' + (err.response?.data?.error || err.message))
    }
  }

  // Handle Create Offer
  const handleCreateOffer = async (e) => {
    e.preventDefault()
    if (!showOfferModal) return
    try {
      await api.post('/company/offers/create/', {
        application_id: showOfferModal.application_id,
        offer_date: offerForm.offer_date,
        response_deadline: offerForm.response_deadline || null,
      })
      alert('Formal offer sent to candidate!')
      setShowOfferModal(null)
      loadCompanyData()
    } catch (err) {
      alert('Offer creation failed: ' + (err.response?.data?.error || err.message))
    }
  }

  // Handle Advisor Assignment
  const handleAssignAdvisor = async (e) => {
    e.preventDefault()
    if (!selectedPlacementForAdvisor || !selectedAdvisorId) return
    try {
      await api.post('/company/advisors/assign/', {
        placement_id: selectedPlacementForAdvisor.placement_id,
        advisor_id: Number(selectedAdvisorId),
      })
      alert('Advisor assigned successfully!')
      setSelectedPlacementForAdvisor(null)
      setSelectedAdvisorId('')
      loadCompanyData()
    } catch (err) {
      alert('Advisor assignment failed: ' + (err.response?.data?.error || err.message))
    }
  }

  const handleRegisterAdvisor = async (e) => {
    e.preventDefault()
    setAdvisorFeedback('')
    try {
      await api.post('/company/advisors/register/', advisorForm)
      setAdvisorForm({ first_name: '', last_name: '', email: '', phone_number: '', specialization: '', password: '' })
      setAdvisorFeedback('Company advisor registered successfully.')
      await loadCompanyData()
    } catch (err) { setAdvisorFeedback(err.response?.data?.error || 'Could not register advisor.') }
  }

  // Handle Activate / Complete Placement
  const handlePlacementAction = async (e) => {
    e.preventDefault()
    if (!actionPlacement) return
    const { type, placement } = actionPlacement

    try {
      if (type === 'activate') {
        await api.patch(`/company/placements/${placement.placement_id}/activate/`, {
          actual_start_date: actionDate,
        })
        alert('Placement activated!')
      } else if (type === 'complete') {
        await api.patch(`/company/placements/${placement.placement_id}/complete/`, {
          actual_end_date: actionDate,
        })
        alert('Placement marked completed!')
      } else if (type === 'cert') {
        if (!certForm.file) {
          alert('Please select a PDF certificate file.')
          return
        }
        const fd = new FormData()
        fd.append('placement_id', placement.placement_id)
        fd.append('certificate_number', certForm.certificate_number)
        fd.append('certificate_file', certForm.file)

        await api.post('/certificates/create/', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        alert('Certificate issued and uploaded successfully!')
      }

      setActionPlacement(null)
      loadCompanyData()
    } catch (err) {
      alert('Action failed: ' + (err.response?.data?.error || err.message))
    }
  }

  if (rejectionError) {
    return (
      <div className="dashboard-layout">
        <Navbar />
        <div className="dashboard-content" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '65vh' }}>
          <div style={{ maxWidth: '600px', width: '100%', background: '#131b2e', border: '1px solid #ef4444', borderRadius: '12px', padding: '36px', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.4)' }}>
            <div style={{ fontSize: '52px', marginBottom: '16px' }}>🚫</div>
            <h2 style={{ color: '#f87171', marginBottom: '12px', fontSize: '24px' }}>Access Denied: Organization Rejected</h2>
            <p style={{ color: '#cbd5e1', lineHeight: '1.6', marginBottom: '20px', fontSize: '15px' }}>
              {rejectionError}
            </p>
            <p style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '28px' }}>
              The platform administrator has rejected this organization profile. Company administrative features, job postings, candidate applications, and placements are unavailable.
            </p>
            <div style={{ display: 'flex', gap: '14px', justifyContent: 'center' }}>
              <Link to="/" style={{ padding: '10px 24px', borderRadius: '8px', background: '#1e293b', color: '#e2e8f0', textDecoration: 'none', border: '1px solid #334155', fontWeight: 500 }}>
                ← Return to Home
              </Link>
              <button
                onClick={() => {
                  localStorage.removeItem('access')
                  localStorage.removeItem('refresh')
                  localStorage.removeItem('user')
                  window.location.href = '/'
                }}
                style={{ padding: '10px 24px', borderRadius: '8px', background: '#ef4444', color: '#ffffff', border: 'none', cursor: 'pointer', fontWeight: 600 }}
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-layout">
      <Navbar />

      <div className="dashboard-content">
        <header className="dashboard-hero">
          <div className="dash-hero-info">
            <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
              ← Back to Home
            </Link>
            <span className="dash-badge">Company Administration</span>
            <h1>Employer Portal</h1>
            <p className="dash-sub">
              Manage postings, review applicants, issue offers, supervise placements, and generate credentials.
            </p>
          </div>

          <div className="dash-stats-grid">
            <div className="dash-stat-box">
              <span className="stat-label">Active Postings</span>
              <strong className="stat-value">{internships.length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Approved Applicants</span>
              <strong className="stat-value">{applications.filter((a) => ['shortlisted', 'offered'].includes(a.status)).length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Pending Applicants</span>
              <strong className="stat-value">{applications.filter((a) => ['pending', 'coordinator_approved', 'under_review'].includes(a.status)).length}</strong>
            </div>
          </div>
        </header>

        {/* Navigation Tabs */}
        <div className="dash-tabs">
          <button
            className={`dash-tab ${activeTab === 'internships' ? 'active' : ''}`}
            onClick={() => setActiveTab('internships')}
          >
            🏢 Internship Postings ({internships.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'applications' ? 'active' : ''}`}
            onClick={() => setActiveTab('applications')}
          >
            👥 Candidate Applications ({applications.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'placements' ? 'active' : ''}`}
            onClick={() => setActiveTab('placements')}
          >
            🎓 Placements & Supervision ({placements.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'advisors' ? 'active' : ''}`}
            onClick={() => setActiveTab('advisors')}
          >
            👔 Advisors Directory ({advisors.length})
          </button>
        </div>

        {/* Tab 1: Internships */}
        {activeTab === 'internships' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>Managed Internship Positions</h2>
                <p className="section-desc">Create and publish positions for candidate discovery and AI ranking.</p>
              </div>
              <button onClick={() => setShowCreateModal(true)} className="primary-button">
                + Post New Internship
              </button>
            </div>

            {loading ? (
              <p className="loading-text">Loading company internships...</p>
            ) : internships.length === 0 ? (
              <div className="empty-state-box">
                <p>No internships posted yet.</p>
                <button onClick={() => setShowCreateModal(true)} className="primary-button" style={{ marginTop: '10px' }}>
                  Post Your First Role ↗
                </button>
              </div>
            ) : (
              <div className="cards-grid">
                {internships.map((intn) => (
                  <div key={intn.internship_id} className="job-card">
                    <div className="job-card-top">
                      <span className={`status-badge status-${intn.status}`}>
                        {intn.status.toUpperCase()}
                      </span>
                      <span className="job-type-pill">{intn.internship_type || 'Full-time'}</span>
                    </div>

                    <h3>{intn.title}</h3>
                    <p className="job-desc">{intn.description}</p>
                    <p className="job-reqs"><strong>Requirements:</strong> {intn.requirements || 'N/A'}</p>

                    <div className="job-meta-row">
                      <span>📍 {intn.location || 'Addis Ababa'}</span>
                      <span>Positions: {intn.available_positions}</span>
                      <span>Deadline: {intn.application_deadline || 'Open'}</span>
                    </div>

                    <div className="job-card-actions" style={{ marginTop: '15px' }}>
                      {intn.status === 'draft' && (
                        <button
                          onClick={() => handleInternshipStatus(intn.internship_id, 'published')}
                          className="btn-sm btn-accept"
                        >
                          Publish Position
                        </button>
                      )}
                      {intn.status === 'published' && (
                        <button
                          onClick={() => handleInternshipStatus(intn.internship_id, 'closed')}
                          className="btn-sm btn-reject"
                        >
                          Close Position
                        </button>
                      )}
                      {intn.status === 'closed' && (
                        <button
                          onClick={() => handleInternshipStatus(intn.internship_id, 'published')}
                          className="btn-sm secondary"
                        >
                          Reopen Position
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Applications */}
        {activeTab === 'applications' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>Applicant Tracking System</h2>
                <p className="section-desc">Review submitted credentials, update screening stage, or extend offers.</p>
              </div>
            </div>

            {applications.length === 0 ? (
              <div className="empty-state-box">
                <p>No applications received yet for your company postings.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Applied Role</th>
                      <th>Academics</th>
                      <th>Cover Note</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((app) => (
                      <tr key={app.application_id}>
                        <td>
                          <strong>{app.applicant?.user?.first_name} {app.applicant?.user?.last_name}</strong>
                          <div style={{ fontSize: '11px', color: '#8ea5ca' }}>
                            {app.applicant?.user?.email}
                          </div>
                        </td>
                        <td>{app.internship?.title || `Internship #${app.internship_id}`}</td>
                        <td>
                          {app.applicant?.university || 'N/A'}<br />
                          <small style={{ color: '#8899b8' }}>{app.applicant?.department} (CGPA: {app.applicant?.cgpa || 'N/A'})</small>
                        </td>
                        <td style={{ maxWidth: '240px', fontSize: '12px', color: '#c5d3ea' }}>
                          {app.cover_letter || 'No cover letter submitted.'}
                        </td>
                        <td>
                          <span className={`status-badge status-${app.status}`}>
                            {app.status.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button
                                onClick={() => handleApplicationStatus(app.application_id, 'shortlisted')}
                                className="btn-sm btn-accept"
                              >
                                Shortlist
                              </button>
                              <button
                                onClick={() => handleApplicationStatus(app.application_id, 'rejected')}
                                className="btn-sm btn-reject"
                              >
                                Reject
                              </button>
                            </div>

                            <button
                              onClick={() => setShowOfferModal(app)}
                              className="btn-sm"
                              style={{ background: '#3978f6', color: '#fff', border: 'none' }}
                            >
                              Extend Offer ↗
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 3: Placements & Supervision */}
        {activeTab === 'placements' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>Placement & Supervision Operations</h2>
                <p className="section-desc">Activate accepted placements, assign company advisors, and issue completion certificates.</p>
              </div>
            </div>

            {placements.length === 0 ? (
              <div className="empty-state-box">
                <p>No active or scheduled placements found yet.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Placement ID</th>
                      <th>Candidate & Role</th>
                      <th>Dates</th>
                      <th>Advisor Assigned</th>
                      <th>Status</th>
                      <th>Workflow Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {placements.map((pl) => (
                      <tr key={pl.placement_id}>
                        <td><strong>#{pl.placement_id}</strong></td>
                        <td>
                          <strong>{pl.offer?.application?.applicant?.user?.first_name} {pl.offer?.application?.applicant?.user?.last_name}</strong>
                          <div style={{ fontSize: '11px', color: '#8ea5ca' }}>
                            {pl.offer?.application?.internship?.title}
                          </div>
                        </td>
                        <td>
                          <small>Start: {pl.actual_start_date || 'Scheduled'}</small><br />
                          <small>End: {pl.actual_end_date || 'Ongoing'}</small>
                        </td>
                        <td>
                          {pl.advisor_assignment?.advisor?.user ? (
                            <span style={{ color: '#55d8ee' }}>
                              ✓ {pl.advisor_assignment.advisor.user.first_name} {pl.advisor_assignment.advisor.user.last_name}
                            </span>
                          ) : (
                            <button
                              onClick={() => setSelectedPlacementForAdvisor(pl)}
                              className="btn-sm"
                              style={{ background: '#243b68', color: '#fff' }}
                            >
                              + Assign Advisor
                            </button>
                          )}
                        </td>
                        <td>
                          <span className={`status-badge status-${pl.status}`}>
                            {pl.status.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {pl.status === 'scheduled' && (
                              <button
                                onClick={() => setActionPlacement({ type: 'activate', placement: pl })}
                                className="btn-sm btn-accept"
                              >
                                Activate Placement
                              </button>
                            )}

                            {pl.status === 'active' && (
                              <button
                                onClick={() => setActionPlacement({ type: 'complete', placement: pl })}
                                className="btn-sm btn-accept"
                              >
                                Complete Placement
                              </button>
                            )}

                            {pl.status === 'completed' && (
                              <button
                                onClick={() => setActionPlacement({ type: 'cert', placement: pl })}
                                className="btn-sm"
                                style={{ background: '#7959ef', color: '#fff', border: 'none' }}
                              >
                                🎓 Issue Certificate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 4: Advisors */}
        {activeTab === 'advisors' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>Company Advisors Roster</h2>
                <p className="section-desc">Internal team members assigned to mentor interns, verify attendance, and submit evaluations.</p>
              </div>
            </div>

            <form onSubmit={handleRegisterAdvisor} className="dash-form" style={{ marginBottom: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
              <input placeholder="First name" value={advisorForm.first_name} onChange={(e) => setAdvisorForm({ ...advisorForm, first_name: e.target.value })} required />
              <input placeholder="Last name" value={advisorForm.last_name} onChange={(e) => setAdvisorForm({ ...advisorForm, last_name: e.target.value })} required />
              <input type="email" placeholder="Email" value={advisorForm.email} onChange={(e) => setAdvisorForm({ ...advisorForm, email: e.target.value })} required />
              <input type="tel" placeholder="Phone" value={advisorForm.phone_number} onChange={(e) => setAdvisorForm({ ...advisorForm, phone_number: e.target.value })} />
              <input placeholder="Specialization" value={advisorForm.specialization} onChange={(e) => setAdvisorForm({ ...advisorForm, specialization: e.target.value })} />
              <input type="password" placeholder="Initial password (8+ chars)" minLength={8} value={advisorForm.password} onChange={(e) => setAdvisorForm({ ...advisorForm, password: e.target.value })} required />
              <button type="submit" className="btn-confirm">Register Advisor</button>
            </form>
            {advisorFeedback && <div className="feedback-banner" role="status">{advisorFeedback}</div>}

            {advisors.length === 0 ? (
              <div className="empty-state-box">
                <p>No advisors registered for this organization yet.</p>
              </div>
            ) : (
              <div className="cards-grid">
                {advisors.map((adv) => (
                  <div key={adv.advisor_id} className="job-card">
                    <h3>{adv.first_name || adv.user?.first_name} {adv.last_name || adv.user?.last_name}</h3>
                    <p style={{ color: '#8899b8', fontSize: '13px' }}>{adv.email || adv.user?.email}</p>
                    <p style={{ color: '#55d8ee', fontSize: '12px', marginTop: '6px' }}>
                      Specialization: {adv.specialization || 'General Mentor'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Modal: Create Internship */}
      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-card modal-wide">
            <h3>Post New Internship Position</h3>
            <p className="modal-sub">Enter role details, requirements, and target timeline.</p>

            {feedbackMsg && <div className="feedback-banner">{feedbackMsg}</div>}

            <form onSubmit={handleCreateInternship} className="dash-form">
              <div className="form-field">
                <label>Job Title *</label>
                <input
                  required
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  placeholder="e.g. Junior Backend Developer"
                />
              </div>

              <div className="form-field">
                <label>Role Description</label>
                <textarea
                  rows={3}
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder="Responsibilities, learning opportunities, tech stack..."
                />
              </div>

              <div className="form-field">
                <label>Requirements & Required Skills *</label>
                <textarea
                  rows={2}
                  required
                  value={createForm.requirements}
                  onChange={(e) => setCreateForm({ ...createForm, requirements: e.target.value })}
                  placeholder="e.g. Python, SQL, REST APIs, Git"
                />
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label>Location</label>
                  <input
                    value={createForm.location}
                    onChange={(e) => setCreateForm({ ...createForm, location: e.target.value })}
                    placeholder="Addis Ababa or Remote"
                  />
                </div>
                <div className="form-field">
                  <label>Workplace Arrangement *</label>
                  <select
                    value={createForm.internship_type}
                    onChange={(e) => setCreateForm({ ...createForm, internship_type: e.target.value })}
                  >
                    <option value="on-site">On-site</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>Compensation (Paid / Unpaid) *</label>
                  <select
                    value={createForm.compensation_type || 'paid'}
                    onChange={(e) => setCreateForm({ ...createForm, compensation_type: e.target.value })}
                  >
                    <option value="paid">Paid Internship</option>
                    <option value="unpaid">Unpaid Internship</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label>Available Openings</label>
                  <input
                    type="number"
                    min="1"
                    value={createForm.available_positions}
                    onChange={(e) => setCreateForm({ ...createForm, available_positions: e.target.value })}
                    required
                  />
                </div>
                <FreeDateInput
                  label="Application Deadline"
                  value={createForm.application_deadline}
                  onChange={(val) => setCreateForm({ ...createForm, application_deadline: val })}
                />
              </div>

              <div className="form-row">
                <FreeDateInput
                  label="Planned Start Date"
                  value={createForm.start_date}
                  onChange={(val) => setCreateForm({ ...createForm, start_date: val })}
                />
                <FreeDateInput
                  label="Planned End Date"
                  value={createForm.end_date}
                  onChange={(val) => setCreateForm({ ...createForm, end_date: val })}
                />
              </div>

              <div className="modal-buttons" style={{ marginTop: '20px' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn-cancel">
                  Cancel
                </button>
                <button type="submit" className="btn-confirm">
                  Publish Internship ↗
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Offer */}
      {showOfferModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Extend Internship Offer</h3>
            <p className="modal-sub">
              To: {showOfferModal.applicant?.user?.first_name} {showOfferModal.applicant?.user?.last_name}
            </p>

            <form onSubmit={handleCreateOffer} className="dash-form">
              <FreeDateInput
                label="Offer Date"
                value={offerForm.offer_date}
                onChange={(val) => setOfferForm({ ...offerForm, offer_date: val })}
                required
              />

              <FreeDateInput
                label="Response Deadline"
                value={offerForm.response_deadline}
                onChange={(val) => setOfferForm({ ...offerForm, response_deadline: val })}
              />

              <div className="modal-buttons">
                <button type="button" onClick={() => setShowOfferModal(null)} className="btn-cancel">
                  Cancel
                </button>
                <button type="submit" className="btn-confirm">
                  Send Formal Offer ↗
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Assign Advisor */}
      {selectedPlacementForAdvisor && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Assign Company Advisor</h3>
            <p className="modal-sub">Select a verified mentor to supervise Placement #{selectedPlacementForAdvisor.placement_id}.</p>

            <form onSubmit={handleAssignAdvisor} className="dash-form">
              <div className="form-field">
                <label>Select Advisor</label>
                <select
                  value={selectedAdvisorId}
                  onChange={(e) => setSelectedAdvisorId(e.target.value)}
                  required
                >
                  <option value="">-- Choose an Advisor --</option>
                  {advisors.map((adv) => (
                    <option key={adv.advisor_id} value={adv.advisor_id}>
                      {adv.user?.first_name} {adv.user?.last_name} ({adv.specialization || 'Advisor'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="modal-buttons">
                <button type="button" onClick={() => setSelectedPlacementForAdvisor(null)} className="btn-cancel">
                  Cancel
                </button>
                <button type="submit" className="btn-confirm">
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Activate / Complete / Certificate */}
      {actionPlacement && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>
              {actionPlacement.type === 'activate' && 'Activate Placement'}
              {actionPlacement.type === 'complete' && 'Mark Placement Completed'}
              {actionPlacement.type === 'cert' && 'Issue Placement Certificate'}
            </h3>

            <form onSubmit={handlePlacementAction} className="dash-form">
              {actionPlacement.type !== 'cert' ? (
                <FreeDateInput
                  label={actionPlacement.type === 'activate' ? 'Actual Start Date' : 'Actual End Date'}
                  value={actionDate}
                  onChange={(val) => setActionDate(val)}
                  required
                />
              ) : (
                <>
                  <div className="form-field">
                    <label>Certificate Serial / Number</label>
                    <input
                      placeholder="e.g. CERT-2026-0042"
                      value={certForm.certificate_number}
                      onChange={(e) => setCertForm({ ...certForm, certificate_number: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>PDF Certificate File (Max 5MB)</label>
                    <input
                      type="file"
                      accept=".pdf"
                      onChange={(e) => setCertForm({ ...certForm, file: e.target.files[0] })}
                      required
                    />
                  </div>
                </>
              )}

              <div className="modal-buttons">
                <button type="button" onClick={() => setActionPlacement(null)} className="btn-cancel">
                  Cancel
                </button>
                <button type="submit" className="btn-confirm">
                  Confirm & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
