import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'

export default function CandidateDashboard() {
  const { user } = useAuth()
  const { lang, t, translateRole, translateStatus, translateUniversity, translateDepartment } = useLanguage()
  const [activeTab, setActiveTab] = useState('recommendations')
  const [loading, setLoading] = useState(true)

  const [verification, setVerification] = useState(null)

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

  const [currentSkills, setCurrentSkills] = useState([])
  const [skillInput, setSkillInput] = useState('')
  const [skillMsg, setSkillMsg] = useState('')

  const [recommendations, setRecommendations] = useState([])
  const [allInternships, setAllInternships] = useState([])
  const [applications, setApplications] = useState([])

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

      if (verifRes.status === 'fulfilled') setVerification(verifRes.value.data)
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
      if (skillsRes.status === 'fulfilled') setCurrentSkills(skillsRes.value.data.skills || [])
      if (recsRes.status === 'fulfilled') setRecommendations(recsRes.value.data.recommendations || [])
      if (intRes.status === 'fulfilled') setAllInternships(intRes.value.data || [])
      if (appsRes.status === 'fulfilled') setApplications(appsRes.value.data.applications || appsRes.value.data || [])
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
      setProfileMsg(t('cand.profileUpdated'))
      setProfile((prev) => ({ ...prev, ...response.data }))
    } catch (err) {
      const data = err.response?.data
      const firstKey = data && Object.keys(data)[0]
      const detail = data?.error || (firstKey ? `${firstKey}: ${Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey]}` : err.message)
      setProfileMsg(t('cand.profileUpdateFailed', { detail }))
    }
  }

  const popularSkills = [
    'Python', 'Django', 'JavaScript', 'React', 'SQL',
    'Machine Learning', 'Data Analysis', 'Java', 'Node.js',
    'UI/UX Design', 'Git', 'Docker', 'REST APIs', 'Cybersecurity',
  ]

  const handleAddSkill = async (newSkillName) => {
    const trimmed = (newSkillName || '').trim()
    if (!trimmed) return
    const alreadyExists = currentSkills.some((s) => s.skill_name.toLowerCase() === trimmed.toLowerCase())
    if (alreadyExists) {
      setSkillMsg(t('cand.skillExists', { skill: trimmed }))
      return
    }

    const updatedSkillNames = [...currentSkills.map((s) => s.skill_name), trimmed]
    setSkillMsg('')
    try {
      const res = await api.post('/skills/update/', { skills: updatedSkillNames })
      setCurrentSkills(res.data.skills || [])
      setSkillInput('')
      setSkillMsg(t('cand.skillAdded', { skill: trimmed }))
      const recsRes = await api.get('/recommendations/')
      if (recsRes.status === 200) setRecommendations(recsRes.data.recommendations || [])
    } catch (err) {
      setSkillMsg(t('cand.skillAddFailed', { detail: err.response?.data?.error || err.message }))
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
      setSkillMsg(t('cand.skillRemoved', { skill: skillToRemove.skill_name }))
      const recsRes = await api.get('/recommendations/')
      if (recsRes.status === 200) setRecommendations(recsRes.data.recommendations || [])
    } catch (err) {
      setSkillMsg(t('cand.skillRemoveFailed', { detail: err.response?.data?.error || err.message }))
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
      setApplyMsg(res.data?.message || t('cand.appSubmitted'))
      setTimeout(() => {
        setSelectedInternship(null)
        setCoverLetter('')
        setApplyMsg('')
        loadDashboardData()
      }, 1800)
    } catch (err) {
      setApplyMsg(t('cand.appFailed', { detail: err.response?.data?.error || err.message }))
    } finally {
      setApplying(false)
    }
  }

  const handleOfferResponse = async (offerId, responseStatus) => {
    try {
      await api.post(`/offers/${offerId}/respond/`, { status: responseStatus })
      alert(t('cand.offerSuccess', { status: translateStatus(responseStatus) }))
      loadDashboardData()
    } catch (err) {
      alert(t('cand.offerError', { detail: err.response?.data?.error || err.message }))
    }
  }

  return (
    <div className="dashboard-layout">
      <Navbar />

      <div className="dashboard-content">
        <header className="dashboard-hero">
          <div className="dash-hero-info">
            <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
              {t('common.backHome')}
            </Link>
            <span className="dash-badge">{t('cand.badge')}</span>
            <h1>{t('cand.welcome', { name: profile?.first_name || user?.email })}</h1>
            <p className="dash-sub">
              {profile?.category ? translateRole(profile.category) : t('cand.studentDefault')}
              {!(profile?.category || '').toLowerCase().includes('independent') &&
                ` • ${profile?.university ? translateUniversity(profile.university) : t('cand.universityDefault')} • ${profile?.department ? translateDepartment(profile.department) : t('cand.departmentDefault')} ${profile?.cgpa ? t('cand.cgpaInline', { cgpa: profile.cgpa }) : ''}`}
            </p>
          </div>

          <div className="dash-stats-grid">
            <div className="dash-stat-box">
              <span className="stat-label">{t('cand.statPendingApps')}</span>
              <strong className="stat-value">{applications.filter((a) => ['coordinator_pending', 'pending'].includes(a.status)).length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">{t('cand.statApprovedApps')}</span>
              <strong className="stat-value">{applications.filter((a) => ['coordinator_approved', 'pending', 'under_review', 'shortlisted', 'offered'].includes(a.status)).length}</strong>
            </div>
          </div>
        </header>

        <div className="dash-tabs">
          <button
            className={`dash-tab ${activeTab === 'recommendations' ? 'active' : ''}`}
            onClick={() => setActiveTab('recommendations')}
          >
            {t('cand.tabRecs', { count: recommendations.length })}
          </button>
          <button
            className={`dash-tab ${activeTab === 'applications' ? 'active' : ''}`}
            onClick={() => setActiveTab('applications')}
          >
            {t('cand.tabApps', { count: applications.length })}
          </button>
          <button
            className={`dash-tab ${activeTab === 'skills' ? 'active' : ''}`}
            onClick={() => setActiveTab('skills')}
          >
            {t('cand.tabSkills')}
          </button>
        </div>

        {/* Tab 1: AI Recommendations & Internships */}
        {activeTab === 'recommendations' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>{t('cand.recsTitle')}</h2>
                <p className="section-desc">{t('cand.recsDesc')}</p>
              </div>
              <button onClick={loadDashboardData} className="refresh-btn">{t('cand.refreshMatches')}</button>
            </div>

            {loading ? (
              <p className="loading-text">{t('cand.loadingRecs')}</p>
            ) : recommendations.length === 0 ? (
              <div className="empty-state-box">
                <span className="empty-icon">🔍</span>
                <h3>{t('cand.noRecsTitle')}</h3>
                <p>{t('cand.noRecsDesc')}</p>
                <button onClick={() => setActiveTab('skills')} className="primary-button" style={{ marginTop: '15px' }}>
                  {t('cand.addSkillsBtn')}
                </button>
              </div>
            ) : (
              <div className="cards-grid">
                {recommendations.map((rec) => (
                  <div key={rec.recommendation_id} className="job-card highlight-card">
                    <div className="job-card-top">
                      <div className="match-pill">
                        {t('cand.matchPct', { pct: Math.round(rec.similarity_score * 100) })}
                      </div>
                      <span className="job-type-pill">{t('cand.recommendedBadge')}</span>
                    </div>

                    <h3>{rec.title}</h3>
                    <p className="job-desc">{t('cand.recCompatDesc')}</p>

                    <div className="skills-tags-wrap">
                      <small>{t('cand.matchedSkills')}</small>
                      <div className="skill-pills">
                        {rec.matched_skills && rec.matched_skills.length > 0 ? (
                          rec.matched_skills.map((s, idx) => (
                            <span key={idx} className="skill-pill matched">✓ {s}</span>
                          ))
                        ) : (
                          <span className="skill-pill">{t('cand.generalMatch')}</span>
                        )}
                      </div>
                    </div>

                    <div className="job-card-actions">
                      <button
                        onClick={() => setSelectedInternship({ internship_id: rec.internship_id, title: rec.title })}
                        className="apply-btn"
                      >
                        {t('cand.applyAiBtn')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="sub-section-divider">
              <h3>{t('cand.allOppsTitle', { count: allInternships.length })}</h3>
            </div>
            <div className="cards-grid">
              {allInternships.map((intn) => (
                <div key={intn.internship_id} className="job-card">
                  <div className="job-card-top">
                    <span className="location-pill">📍 {intn.location || t('cand.remoteHybrid')}</span>
                    <span className="job-type-pill">{intn.internship_type ? translateStatus(intn.internship_type) : t('cand.internshipTypeDefault')}</span>
                  </div>
                  <h3>{intn.title}</h3>
                  <p className="job-desc">{intn.description}</p>
                  <p className="job-reqs"><strong>{t('cand.requirements')}</strong> {intn.requirements || t('common.na')}</p>
                  <div className="job-card-footer">
                    <small>{t('cand.positionsDeadline', { pos: intn.available_positions, deadline: intn.application_deadline || t('cand.open') })}</small>
                    <button
                      onClick={() => setSelectedInternship(intn)}
                      className="apply-btn secondary"
                    >
                      {t('cand.applyBtn')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tab 2: Applications */}
        {activeTab === 'applications' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>{t('cand.appsTitle')}</h2>
                <p className="section-desc">{t('cand.appsDesc')}</p>
              </div>
            </div>

            {applications.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('cand.noApps')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>{t('cand.colInternship')}</th>
                      <th>{t('cand.colAppliedDate')}</th>
                      <th>{t('cand.colStatus')}</th>
                      <th>{t('cand.colActionsOffer')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((app) => (
                      <tr key={app.application_id}>
                        <td>
                          <strong>{app.internship?.title || app.internship_title || t('cand.internshipNum', { id: app.internship_id })}</strong>
                          <div style={{ fontSize: '11px', color: '#8aaeff' }}>
                            {app.internship?.organization?.organization_name || app.organization_name || ''}
                          </div>
                        </td>
                        <td>{new Date(app.applied_at).toLocaleDateString(lang === 'am' ? 'am-ET' : undefined)}</td>
                        <td>
                          <span className={`status-badge status-${app.status}`}>
                            {translateStatus(app.status)}
                          </span>
                        </td>
                        <td>
                          {app.offer ? (
                            <div className="offer-actions">
                              {app.offer.status === 'pending' ? (
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                                    <span style={{ color: '#55d8ee', fontSize: '12px', fontWeight: 700 }}>
                                      {t('cand.offerReceived')}
                                    </span>
                                    {app.offer.response_deadline && (
                                      <small style={{ color: '#8ea5ca', fontSize: '11px' }}>
                                        {t('cand.offerDeadline', { date: app.offer.response_deadline })}
                                      </small>
                                    )}
                                  </div>
                                  <div style={{ display: 'flex', gap: '8px' }}>
                                    <button
                                      onClick={() => handleOfferResponse(app.offer.offer_id, 'accepted')}
                                      className="btn-sm btn-accept"
                                      style={{ padding: '6px 14px', fontWeight: 700, cursor: 'pointer', borderRadius: '6px' }}
                                    >
                                      {t('cand.acceptOffer')}
                                    </button>
                                    <button
                                      onClick={() => handleOfferResponse(app.offer.offer_id, 'rejected')}
                                      className="btn-sm btn-reject"
                                      style={{ padding: '6px 14px', fontWeight: 700, cursor: 'pointer', borderRadius: '6px' }}
                                    >
                                      {t('cand.declineOffer')}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <span style={{
                                  color: app.offer.status === 'accepted' ? '#5bf0a8' : '#ff7878',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                }}>
                                  {app.offer.status === 'accepted' ? t('cand.offerAccepted') : t('cand.offerDeclined')}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#7e91b1', fontSize: '12px' }}>{t('cand.awaitingDecision')}</span>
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
              <div className="dash-card">
                <h3>{t('cand.profileTitle')}</h3>
                <p className="dash-sub">{t('cand.profileDesc')}</p>

                {profileMsg && <div className="feedback-banner">{profileMsg}</div>}

                <form onSubmit={handleProfileUpdate} className="dash-form">
                  <div className="form-row">
                    <div className="form-field">
                      <label>{t('cand.regEmail')}</label>
                      <input
                        value={profile?.email || user?.email || ''}
                        disabled
                        style={{ opacity: 0.7, cursor: 'not-allowed', background: '#0f172a' }}
                      />
                    </div>
                    <div className="form-field">
                      <label>{t('cand.regCategory')}</label>
                      <input
                        value={profile?.category ? translateRole(profile.category) : translateRole('Candidate')}
                        disabled
                        style={{ opacity: 0.7, cursor: 'not-allowed', background: '#0f172a' }}
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label>{t('cand.firstName')}</label>
                      <input
                        value={profileForm.first_name}
                        onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label>{t('cand.lastName')}</label>
                      <input
                        value={profileForm.last_name}
                        onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-field">
                    <label>{t('cand.phone')}</label>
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
                          <label>{t('cand.university')}</label>
                          <input
                            value={profileForm.university}
                            onChange={(e) => setProfileForm({ ...profileForm, university: e.target.value })}
                            placeholder="Addis Ababa University"
                          />
                        </div>
                        <div className="form-field">
                          <label>{t('cand.department')}</label>
                          <input
                            value={profileForm.department}
                            onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                            placeholder="Software Engineering"
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-field">
                          <label>{t('cand.cgpa')}</label>
                          <input
                            type="number"
                            step="0.01"
                            min="1.5"
                            max="4"
                            value={profileForm.cgpa}
                            onChange={(e) => setProfileForm({ ...profileForm, cgpa: e.target.value })}
                            placeholder="3.75"
                          />
                        </div>
                        <div className="form-field">
                          <label>{t('cand.gradYear')}</label>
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
                    {t('cand.saveProfileBtn')}
                  </button>
                </form>
              </div>

              <div className="dash-card">
                <h3>{t('cand.skillsTitle')}</h3>
                <p className="dash-sub">{t('cand.skillsDesc')}</p>

                {skillMsg && (
                  <div className="feedback-banner" style={{ marginBottom: '14px' }}>
                    {skillMsg}
                  </div>
                )}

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
                    placeholder={t('cand.skillPlaceholder')}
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
                    {t('cand.addSkillBtn')}
                  </button>
                </form>

                <div style={{ marginBottom: '18px' }}>
                  <small style={{ color: '#94a3b8', display: 'block', marginBottom: '8px', fontSize: '12px' }}>
                    {t('cand.quickSuggestions')}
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

                <div style={{ borderTop: '1px solid #1e293b', paddingTop: '14px' }}>
                  <strong style={{ fontSize: '13px', color: '#f8fafc', display: 'block', marginBottom: '8px' }}>
                    {t('cand.savedSkills', { count: currentSkills.length })}
                  </strong>
                  <div className="skills-badge-list" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                    {currentSkills.length === 0 ? (
                      <p style={{ color: '#fbbf24', fontSize: '13px', margin: 0 }}>
                        {t('cand.noSkillsWarn')}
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
                            title={t('cand.removeSkillTitle')}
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

      {selectedInternship && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{t('cand.applyModalTitle', { title: selectedInternship.title })}</h3>
            <p className="modal-sub">{t('cand.applyModalSub')}</p>
            {verification?.is_university_student && (
              <p className="modal-sub" style={{ color: '#38bdf8', fontSize: '13px', background: 'rgba(56, 189, 248, 0.08)', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                {t('cand.coordQueueNotice')}
              </p>
            )}

            {applyMsg && <div className="feedback-banner">{applyMsg}</div>}

            <textarea
              rows={6}
              placeholder={t('cand.coverLetterPlaceholder')}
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
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="btn-confirm"
                disabled={applying}
              >
                {applying ? t('cand.submittingApp') : t('cand.submitAppBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
