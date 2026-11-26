import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function CandidateDashboard() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('recommendations')
  const [loading, setLoading] = useState(true)

  // Verification status
  const [verification, setVerification] = useState(null)
  const [requestingVerification, setRequestingVerification] = useState(false)

  // Profile data
  const [profile, setProfile] = useState(null)
  const [profileForm, setProfileForm] = useState({
    first_name: '',
    last_name: '',
    phone_number: '',
    university: '',
    department: '',
    cgpa: '',
    graduation_year: '',
  })
  const [profileMsg, setProfileMsg] = useState('')

  // Skills
  const [currentSkills, setCurrentSkills] = useState([])
  const [skillInput, setSkillInput] = useState('')
  const [skillMsg, setSkillMsg] = useState('')

  // Recommendations & Internships
  const [recommendations, setRecommendations] = useState([])
  const [allInternships, setAllInternships] = useState([])

  // Applications & Offers
  const [applications, setApplications] = useState([])

  // Modal for Applying
  const [selectedInternship, setSelectedInternship] = useState(null)
  const [coverLetter, setCoverLetter] = useState('')
  const [applying, setApplying] = useState(false)
  const [applyMsg, setApplyMsg] = useState('')

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    setLoading(true)
    try {
      const [profRes, skillsRes, recsRes, intRes, appsRes, verifRes] = await Promise.allSettled([
        api.get('/profile/'),
        api.get('/skills/'),
        api.get('/recommendations/'),
        api.get('/internships/'),
        api.get('/applications/'),
        api.get('/candidate/verification/'),
      ])

      if (verifRes.status === 'fulfilled') {
        setVerification(verifRes.value.data)
      }

      if (profRes.status === 'fulfilled') {
        const p = profRes.value.data
        setProfile(p)
        setProfileForm({
          first_name: p.first_name || '',
          last_name: p.last_name || '',
          phone_number: p.phone_number || '',
          university: p.university || '',
          department: p.department || '',
          cgpa: p.cgpa || '',
          graduation_year: p.graduation_year || '',
        })
      }

      if (skillsRes.status === 'fulfilled') {
        setCurrentSkills(skillsRes.value.data.skills || [])
      }

      if (recsRes.status === 'fulfilled') {
        setRecommendations(recsRes.value.data.recommendations || [])
      }

      if (intRes.status === 'fulfilled') {
        setAllInternships(intRes.value.data || [])
      }

      if (appsRes.status === 'fulfilled') {
        setApplications(appsRes.value.data.applications || appsRes.value.data || [])
      }
    } catch (err) {
      console.error('Error fetching dashboard data', err)
    } finally {
      setLoading(false)
    }
  }

  const handleProfileUpdate = async (e) => {
    e.preventDefault()
    setProfileMsg('')
    try {
      const isIndependent = (profile?.category || '').toLowerCase().includes('independent')
      const payload = {
        first_name: profileForm.first_name,
        last_name: profileForm.last_name,
        phone_number: profileForm.phone_number || null,
        ...(isIndependent ? {} : {
          university: profileForm.university || null,
          department: profileForm.department || null,
          cgpa: profileForm.cgpa ? parseFloat(profileForm.cgpa) : null,
          graduation_year: profileForm.graduation_year ? parseInt(profileForm.graduation_year, 10) : null,
        }),
      }
      const response = await api.patch('/profile/update/', payload)
      setProfileMsg('Profile updated successfully!')
      setProfile((prev) => ({ ...prev, ...response.data }))
    } catch (err) {
      const data = err.response?.data
      const firstKey = data && Object.keys(data)[0]
      const detail = data?.error || (firstKey ? `${firstKey}: ${Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey]}` : err.message)
      setProfileMsg('Failed to update profile: ' + detail)
    }
  }

  const popularSkills = [
    'Python', 'Django', 'JavaScript', 'React', 'SQL',
    'Machine Learning', 'Data Analysis', 'Java', 'Node.js',
    'UI/UX Design', 'Git', 'Docker', 'REST APIs', 'Cybersecurity'
  ]

  const handleAddSkill = async (newSkillName) => {
    const trimmed = (newSkillName || '').trim()
    if (!trimmed) return
    const alreadyExists = currentSkills.some((s) => s.skill_name.toLowerCase() === trimmed.toLowerCase())
    if (alreadyExists) {
      setSkillMsg(`"${trimmed}" is already added to your skills.`)
      return
    }

    const updatedSkillNames = [...currentSkills.map((s) => s.skill_name), trimmed]
    setSkillMsg('')
    try {
      const res = await api.post('/skills/update/', { skills: updatedSkillNames })
      setCurrentSkills(res.data.skills || [])
      setSkillInput('')
      setSkillMsg(`Skill "${trimmed}" added! AI matching updated.`)
      const recsRes = await api.get('/recommendations/')
      if (recsRes.status === 200) {
        setRecommendations(recsRes.data.recommendations || [])
      }
    } catch (err) {
      setSkillMsg('Failed to add skill: ' + (err.response?.data?.error || err.message))
    }
  }

  const handleRemoveSkill = async (skillToRemove) => {
    const updatedSkillNames = currentSkills
      .filter((s) => s.skill_name.toLowerCase() !== skillToRemove.skill_name.toLowerCase())
      .map((s) => s.skill_name)
    setSkillMsg('')
    try {
      const res = await api.post('/skills/update/', { skills: updatedSkillNames })
      setCurrentSkills(res.data.skills || [])
      setSkillMsg(`Removed "${skillToRemove.skill_name}". AI matching updated.`)
      const recsRes = await api.get('/recommendations/')
      if (recsRes.status === 200) {
        setRecommendations(recsRes.data.recommendations || [])
      }
    } catch (err) {
      setSkillMsg('Failed to remove skill: ' + (err.response?.data?.error || err.message))
    }
  }

  const handleApply = async () => {
    if (!selectedInternship) return
    setApplying(true)
    setApplyMsg('')
    try {
      const res = await api.post('/applications/submit/', {
        internship_id: selectedInternship.internship_id,
        cover_letter: coverLetter,
      })
      setApplyMsg(res.data?.message || 'Application submitted successfully! It will be reviewed by your University Coordinator.')
      setTimeout(() => {
        setSelectedInternship(null)
        setCoverLetter('')
        setApplyMsg('')
        loadDashboardData()
      }, 1800)
    } catch (err) {
      setApplyMsg('Application failed: ' + (err.response?.data?.error || err.message))
    } finally {
      setApplying(false)
    }
  }

  const handleOfferResponse = async (offerId, responseStatus) => {
    try {
      await api.post(`/offers/${offerId}/respond/`, { status: responseStatus })
      alert(`Offer ${responseStatus} successfully!`)
      loadDashboardData()
    } catch (err) {
      alert('Error updating offer: ' + (err.response?.data?.error || err.message))
    }
  }

  const handleRequestVerification = async () => {
    setRequestingVerification(true)
    try {
      const res = await api.post('/candidate/verification/request/', {
        university_name: profile?.university,
      })
      alert(res.data.message || 'Verification request sent to coordinator!')
      loadDashboardData()
    } catch (err) {
      alert('Failed to request verification: ' + (err.response?.data?.error || err.message))
    } finally {
      setRequestingVerification(false)
    }
  }

  return (
    <div className="dashboard-layout">
      <Navbar />

      <div className="dashboard-content">
        {/* Top Profile Banner */}
        <header className="dashboard-hero">
          <div className="dash-hero-info">
            <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
              ← Back to Home
            </Link>
            <span className="dash-badge">Candidate Workspace</span>
            <h1>Welcome back, {profile?.first_name || user?.email}</h1>
            <p className="dash-sub">
              {profile?.category || 'Student'}{!(profile?.category || '').toLowerCase().includes('independent') && ` • ${profile?.university || 'University'} • ${profile?.department || 'Department'} ${profile?.cgpa ? `(CGPA: ${profile.cgpa})` : ''}`}
            </p>

            {/* Academic Verification Banner for University Students */}
            {false && verification?.is_university_student && (
              <div style={{ marginTop: '14px' }}>
                {verification.status === 'approved' ? (
                  <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid #10b981', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '18px' }}>✓</span>
                    <div>
                      <strong style={{ color: '#34d399' }}>Academic Accreditation Verified</strong>
                      <span style={{ color: '#94a3b8', fontSize: '12px', marginLeft: '8px' }}>
                        Approved by {verification.coordinator_name || 'University Coordinator'} ({verification.university_name || profile?.university}). You are eligible to apply to all accredited internships.
                      </span>
                    </div>
                  </div>
                ) : verification.status === 'pending' ? (
                  <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid #f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '18px' }}>⏳</span>
                      <div>
                        <strong style={{ color: '#fbbf24' }}>Academic Verification In Review</strong>
                        <div style={{ color: '#94a3b8', fontSize: '12px' }}>
                          Awaiting review by University Coordinator ({verification.university_name || profile?.university}).
                        </div>
                      </div>
                    </div>
                    <span className="role-pill-sm" style={{ background: '#78350f', color: '#fef3c7' }}>Pending Review</span>
                  </div>
                ) : (
                  <div style={{ padding: '12px 14px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.15)', border: '1px solid #3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <strong style={{ color: '#93c5fd' }}>Academic Verification Required</strong>
                      <div style={{ color: '#cbd5e1', fontSize: '12px' }}>
                        University students require coordinator approval before applying to corporate placements.
                      </div>
                    </div>
                    <button
                      onClick={handleRequestVerification}
                      disabled={requestingVerification}
                      className="btn-sm"
                      style={{ background: '#3b82f6', color: '#fff', border: 'none', padding: '6px 14px' }}
                    >
                      {requestingVerification ? 'Submitting...' : 'Request Verification ↗'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="dash-stats-grid">
            <div className="dash-stat-box">
              <span className="stat-label">Pending Applications</span>
              <strong className="stat-value">{applications.filter((a) => ['coordinator_pending', 'pending'].includes(a.status)).length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Approved Applications</span>
              <strong className="stat-value">{applications.filter((a) => ['coordinator_approved', 'pending', 'under_review', 'shortlisted', 'offered'].includes(a.status)).length}</strong>
            </div>
          </div>
        </header>

        {/* Dashboard Navigation Tabs */}
        <div className="dash-tabs">
          <button
            className={`dash-tab ${activeTab === 'recommendations' ? 'active' : ''}`}
            onClick={() => setActiveTab('recommendations')}
          >
            ✦ AI Matches & Jobs ({recommendations.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'applications' ? 'active' : ''}`}
            onClick={() => setActiveTab('applications')}
          >
            📋 My Applications ({applications.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'skills' ? 'active' : ''}`}
            onClick={() => setActiveTab('skills')}
          >
            🛠 Skills & Profile
          </button>
        </div>

        {/* Tab 1: AI Recommendations & Internships */}
        {activeTab === 'recommendations' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>AI-Recommended Internships</h2>
                <p className="section-desc">
                  Ranked by our algorithm matching your registered skills with employer requirements.
                </p>
              </div>
              <button onClick={loadDashboardData} className="refresh-btn">↻ Refresh Matches</button>
            </div>

            {loading ? (
              <p className="loading-text">Analyzing profile and loading recommendations...</p>
            ) : recommendations.length === 0 ? (
              <div className="empty-state-box">
                <span className="empty-icon">🔍</span>
                <h3>No recommendations yet</h3>
                <p>Add your skills in the "Skills & Profile" tab to trigger the AI recommendation engine!</p>
                <button onClick={() => setActiveTab('skills')} className="primary-button" style={{ marginTop: '15px' }}>
                  Add Your Skills ↗
                </button>
              </div>
            ) : (
              <div className="cards-grid">
                {recommendations.map((rec) => (
                  <div key={rec.recommendation_id} className="job-card highlight-card">
                    <div className="job-card-top">
                      <div className="match-pill">
                        ✦ {Math.round(rec.similarity_score * 100)}% Match
                      </div>
                      <span className="job-type-pill">Recommended</span>
                    </div>

                    <h3>{rec.title}</h3>
                    <p className="job-desc">
                      High compatibility calculated based on your matched skillset.
                    </p>

                    <div className="skills-tags-wrap">
                      <small>Matched Skills:</small>
                      <div className="skill-pills">
                        {rec.matched_skills && rec.matched_skills.length > 0 ? (
                          rec.matched_skills.map((s, idx) => (
                            <span key={idx} className="skill-pill matched">✓ {s}</span>
                          ))
                        ) : (
                          <span className="skill-pill">General Profile Match</span>
                        )}
                      </div>
                    </div>

                    <div className="job-card-actions">
                      <button
                        onClick={() => setSelectedInternship({ internship_id: rec.internship_id, title: rec.title })}
                        className="apply-btn"
                      >
                        Apply with AI Profile ↗
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Also list general open positions */}
            <div className="sub-section-divider">
              <h3>All Published Opportunities ({allInternships.length})</h3>
            </div>
            <div className="cards-grid">
              {allInternships.map((intn) => (
                <div key={intn.internship_id} className="job-card">
                  <div className="job-card-top">
                    <span className="location-pill">📍 {intn.location || 'Remote/Hybrid'}</span>
                    <span className="job-type-pill">{intn.internship_type || 'Internship'}</span>
                  </div>
                  <h3>{intn.title}</h3>
                  <p className="job-desc">{intn.description}</p>
                  <p className="job-reqs"><strong>Requirements:</strong> {intn.requirements || 'N/A'}</p>
                  <div className="job-card-footer">
                    <small>Positions: {intn.available_positions} | Deadline: {intn.application_deadline || 'Open'}</small>
                    <button
                      onClick={() => setSelectedInternship(intn)}
                      className="apply-btn secondary"
                    >
                      Apply ↗
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tab 2: My Applications & Status */}
        {activeTab === 'applications' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>Application Tracker</h2>
                <p className="section-desc">Live status of your submitted applications and incoming offers.</p>
              </div>
            </div>

            {applications.length === 0 ? (
              <div className="empty-state-box">
                <p>You haven't applied to any internships yet.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Internship</th>
                      <th>Applied Date</th>
                      <th>Status</th>
                      <th>Actions / Offer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((app) => (
                      <tr key={app.application_id}>
                        <td>
                          <strong>{app.internship?.title || app.internship_title || `Internship #${app.internship_id}`}</strong>
                          <div style={{ fontSize: '11px', color: '#8aaeff' }}>
                            {app.internship?.organization?.organization_name || app.organization_name || ''}
                          </div>
                        </td>
                        <td>{new Date(app.applied_at).toLocaleDateString()}</td>
                        <td>
                          <span className={`status-badge status-${app.status}`}>
                            {app.status.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          {app.offer ? (
                            <div className="offer-actions">
                              {app.offer.status === 'pending' ? (
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                    <span style={{ color: '#55d8ee', fontSize: '12px', fontWeight: 700 }}>
                                      🎉 Formal Offer Received!
                                    </span>
                                    {app.offer.response_deadline && (
                                      <small style={{ color: '#8ea5ca', fontSize: '11px' }}>
                                        (Deadline: {app.offer.response_deadline})
                                      </small>
                                    )}
                                  </div>
                                  <div style={{ display: 'flex', gap: '8px' }}>
                                    <button
                                      onClick={() => handleOfferResponse(app.offer.offer_id, 'accepted')}
                                      className="btn-sm btn-accept"
                                      style={{ padding: '6px 14px', fontWeight: 700, cursor: 'pointer', borderRadius: '6px' }}
                                    >
                                      ✓ Accept Offer
                                    </button>
                                    <button
                                      onClick={() => handleOfferResponse(app.offer.offer_id, 'rejected')}
                                      className="btn-sm btn-reject"
                                      style={{ padding: '6px 14px', fontWeight: 700, cursor: 'pointer', borderRadius: '6px' }}
                                    >
                                      ✕ Decline
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <span style={{
                                  color: app.offer.status === 'accepted' ? '#5bf0a8' : '#ff7878',
                                  fontSize: '12px',
                                  fontWeight: 700
                                }}>
                                  {app.offer.status === 'accepted' ? '✓ Offer Accepted' : '✕ Offer Declined'}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#7e91b1', fontSize: '12px' }}>Awaiting decision</span>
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

        {/* Tab 3: Skills & Profile */}
        {activeTab === 'skills' && (
          <section className="dash-section">
            <div className="dash-two-col">
              {/* Profile Details Form */}
              <div className="dash-card">
                <h3>Edit Registered Profile Information</h3>
                <p className="dash-sub">Review and edit the details you registered with your account.</p>

                {profileMsg && <div className="feedback-banner">{profileMsg}</div>}

                <form onSubmit={handleProfileUpdate} className="dash-form">
                  <div className="form-row">
                    <div className="form-field">
                      <label>Registered Account Email</label>
                      <input
                        value={profile?.email || user?.email || ''}
                        disabled
                        style={{ opacity: 0.7, cursor: 'not-allowed', background: '#0f172a' }}
                      />
                    </div>
                    <div className="form-field">
                      <label>Applicant Category</label>
                      <input
                        value={profile?.category || 'Candidate'}
                        disabled
                        style={{ opacity: 0.7, cursor: 'not-allowed', background: '#0f172a' }}
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label>First Name *</label>
                      <input
                        value={profileForm.first_name}
                        onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label>Last Name *</label>
                      <input
                        value={profileForm.last_name}
                        onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-field">
                    <label>Phone Number</label>
                    <input
                      value={profileForm.phone_number}
                      onChange={(e) => setProfileForm({ ...profileForm, phone_number: e.target.value })}
                      placeholder="+251 91 123 4567"
                    />
                  </div>

                  {!(profile?.category || '').toLowerCase().includes('independent') && (
                    <>
                      <div className="form-row">
                        <div className="form-field">
                          <label>University</label>
                          <input
                            value={profileForm.university}
                            onChange={(e) => setProfileForm({ ...profileForm, university: e.target.value })}
                            placeholder="e.g. Addis Ababa University"
                          />
                        </div>
                        <div className="form-field">
                          <label>Department / Major</label>
                          <input
                            value={profileForm.department}
                            onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                            placeholder="e.g. Software Engineering"
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-field">
                          <label>CGPA</label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="4"
                            value={profileForm.cgpa}
                            onChange={(e) => setProfileForm({ ...profileForm, cgpa: e.target.value })}
                            placeholder="e.g. 3.75"
                          />
                        </div>
                        <div className="form-field">
                          <label>Graduation Year</label>
                          <input
                            type="number"
                            value={profileForm.graduation_year}
                            onChange={(e) => setProfileForm({ ...profileForm, graduation_year: e.target.value })}
                            placeholder="2026"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <button type="submit" className="primary-button" style={{ marginTop: '12px' }}>
                    Save Profile Changes ↗
                  </button>
                </form>
              </div>

              {/* Skills Card */}
              <div className="dash-card">
                <h3>My Skills & AI Matching</h3>
                <p className="dash-sub">
                  Add your skills to activate intelligent matching. The AI Recommendation Engine matches your skills against corporate internship requirements.
                </p>

                {skillMsg && (
                  <div className="feedback-banner" style={{ marginBottom: '14px' }}>
                    {skillMsg}
                  </div>
                )}

                {/* Skill Add Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleAddSkill(skillInput)
                  }}
                  style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}
                >
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    placeholder="Enter a skill (e.g. Python, React, SQL)..."
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: '#131b2e',
                      border: '1px solid #243354',
                      color: '#f8fafc',
                      fontSize: '13px',
                    }}
                  />
                  <button
                    type="submit"
                    className="btn-confirm"
                    style={{ padding: '0 18px', whiteSpace: 'nowrap' }}
                  >
                    + Add Skill
                  </button>
                </form>

                {/* Quick Add Suggestions */}
                <div style={{ marginBottom: '18px' }}>
                  <small style={{ color: '#94a3b8', display: 'block', marginBottom: '8px', fontSize: '12px' }}>
                    Quick suggestions (click to add):
                  </small>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {popularSkills
                      .filter((ps) => !currentSkills.some((s) => s.skill_name?.toLowerCase() === ps.toLowerCase()))
                      .slice(0, 8)
                      .map((ps) => (
                        <button
                          key={ps}
                          type="button"
                          onClick={() => handleAddSkill(ps)}
                          style={{
                            background: '#1e293b',
                            border: '1px solid #334155',
                            color: '#93c5fd',
                            padding: '4px 10px',
                            borderRadius: '16px',
                            fontSize: '11px',
                            cursor: 'pointer',
                          }}
                        >
                          + {ps}
                        </button>
                      ))}
                  </div>
                </div>

                {/* Active Skills List */}
                <div style={{ borderTop: '1px solid #1e293b', paddingTop: '14px' }}>
                  <strong style={{ fontSize: '13px', color: '#f8fafc', display: 'block', marginBottom: '8px' }}>
                    Saved Skills ({currentSkills.length})
                  </strong>
                  <div className="skills-badge-list" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                    {currentSkills.length === 0 ? (
                      <p style={{ color: '#fbbf24', fontSize: '13px', margin: 0 }}>
                        ⚠️ You haven't added any skills yet. Add at least 1-2 skills above to enable AI-powered recommendations!
                      </p>
                    ) : (
                      currentSkills.map((s) => (
                        <span
                          key={s.skill_id || s.skill_name}
                          className="skill-pill-active"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '6px 12px',
                            borderRadius: '20px',
                            background: 'rgba(56, 189, 248, 0.15)',
                            border: '1px solid rgba(56, 189, 248, 0.4)',
                            color: '#38bdf8',
                            fontSize: '12px',
                            fontWeight: 500,
                          }}
                        >
                          {s.skill_name}
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(s)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#94a3b8',
                              cursor: 'pointer',
                              padding: 0,
                              fontSize: '13px',
                              lineHeight: 1,
                            }}
                            title="Remove skill"
                          >
                            ✕
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Application Modal */}
      {selectedInternship && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Apply for {selectedInternship.title}</h3>
            <p className="modal-sub">Include a personal statement or cover letter to the hiring organization.</p>
            {verification?.is_university_student && (
              <p className="modal-sub" style={{ color: '#38bdf8', fontSize: '13px', background: 'rgba(56, 189, 248, 0.08)', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                ℹ️ Your application will be reviewed by your University Coordinator before delivery to the employer.
                (If your university coordinator hasn't registered yet, your application is safely queued and will be reviewed once they register.)
              </p>
            )}

            {applyMsg && <div className="feedback-banner">{applyMsg}</div>}

            <textarea
              rows={6}
              placeholder="Write your cover letter or note here..."
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              className="modal-textarea"
            />

            <div className="modal-buttons">
              <button
                type="button"
                onClick={() => setSelectedInternship(null)}
                className="btn-cancel"
                disabled={applying}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="btn-confirm"
                disabled={applying}
              >
                {applying ? 'Submitting...' : 'Submit Application ↗'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
