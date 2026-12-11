import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { downloadAuthenticatedFile } from '../utils/downloadFile'
import RecommendationChatMessages from '../components/RecommendationChatMessages'

export default function CandidateDashboard() {
  const { user, updateUser } = useAuth()
  const { lang, t, translateRole, translateStatus, translateUniversity, translateDepartment } = useLanguage()
  const [activeTab, setActiveTab] = useState('recommendations')
  const [loading, setLoading] = useState(true)

  const [verification, setVerification] = useState(null)

  const [profile, setProfile] = useState(null)
  const [profileForm, setProfileForm] = useState({
    email: '',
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
  const [recMeta, setRecMeta] = useState({
    requirements_missing: false,
    needs_skills: false,
    needs_cv: false,
    needs_recommendation_letter: false,
  })
  const [documentsStatus, setDocumentsStatus] = useState(null)
  const [docMsg, setDocMsg] = useState('')
  const [docUploading, setDocUploading] = useState('')
  const [allInternships, setAllInternships] = useState([])
  const [applications, setApplications] = useState([])

  const [selectedInternship, setSelectedInternship] = useState(null)
  const [applyMode, setApplyMode] = useState('coordinator_approval')
  const [coverLetter, setCoverLetter] = useState('')
  const [applying, setApplying] = useState(false)
  const [applyMsg, setApplyMsg] = useState('')
  const [nonAcademicForm, setNonAcademicForm] = useState({
    recommendation_message_id: '',
    preferred_start_date: '',
    availability_duration: '',
    contact_phone: '',
    portfolio_url: '',
    cv_file: null,
  })

  const [chatThread, setChatThread] = useState(null)
  const [chatMessages, setChatMessages] = useState([])
  const [chatLoading, setChatLoading] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [chatFile, setChatFile] = useState(null)
  const [chatSending, setChatSending] = useState(false)
  const [chatError, setChatError] = useState('')

  const canUseCoordinatorChat = Boolean(
    verification?.can_use_coordinator_chat || verification?.is_university_student
  )
  const hasRecommendationLetter = Boolean(
    verification?.has_recommendation_letter || chatThread?.has_received_letter
  )
  const recommendationLetters =
    chatThread?.recommendation_letters?.length
      ? chatThread.recommendation_letters
      : verification?.recommendation_letters || []

  useEffect(() => {
    loadDashboardData()
  }, [])

  useEffect(() => {
    if (!canUseCoordinatorChat) return
    loadChatThreadAndMessages()
  }, [canUseCoordinatorChat])

  useEffect(() => {
    if (!canUseCoordinatorChat || activeTab !== 'chat' || !chatThread?.thread_id) return undefined
    const timer = setInterval(() => {
      loadChatMessages(chatThread.thread_id, true)
    }, 6000)
    return () => clearInterval(timer)
  }, [canUseCoordinatorChat, activeTab, chatThread?.thread_id])

  const loadChatMessages = async (threadId, silent = false) => {
    if (!threadId) return
    try {
      const res = await api.get(`/recommendation-chat/threads/${threadId}/messages/`)
      setChatThread(res.data.thread || null)
      setChatMessages(res.data.messages || [])
      if (res.data.thread?.has_received_letter && !verification?.has_recommendation_letter) {
        const [verRes, docRes, recsRes] = await Promise.allSettled([
          api.get('/candidate/verification/'),
          api.get('/candidate/documents/'),
          api.get('/recommendations/'),
        ])
        if (verRes.status === 'fulfilled') setVerification(verRes.value.data)
        if (docRes.status === 'fulfilled') setDocumentsStatus(docRes.value.data)
        if (recsRes.status === 'fulfilled') {
          setRecommendations(recsRes.value.data.recommendations || [])
          setRecMeta({
            requirements_missing: Boolean(recsRes.value.data.requirements_missing),
            needs_skills: Boolean(recsRes.value.data.needs_skills),
            needs_cv: Boolean(recsRes.value.data.needs_cv),
            needs_recommendation_letter: Boolean(recsRes.value.data.needs_recommendation_letter),
          })
        }
      }
    } catch (err) {
      if (!silent) {
        setChatError(err.response?.data?.error || err.message)
      }
    }
  }

  const loadChatThreadAndMessages = async () => {
    setChatLoading(true)
    setChatError('')
    try {
      const res = await api.get('/recommendation-chat/threads/')
      const thread = (res.data.threads || [])[0] || null
      setChatThread(thread)
      if (thread?.thread_id) {
        await loadChatMessages(thread.thread_id, true)
      }
    } catch (err) {
      setChatError(err.response?.data?.error || err.message)
    } finally {
      setChatLoading(false)
    }
  }

  const handleSendChatMessage = async (e) => {
    e.preventDefault()
    if (!chatThread?.thread_id) return
    if (!chatInput.trim() && !chatFile) return
    setChatSending(true)
    setChatError('')
    try {
      const formData = new FormData()
      if (chatInput.trim()) formData.append('message_text', chatInput.trim())
      if (chatFile) formData.append('attachment', chatFile)
      await api.post(`/recommendation-chat/threads/${chatThread.thread_id}/send/`, formData)
      setChatInput('')
      setChatFile(null)
      await loadChatMessages(chatThread.thread_id)
    } catch (err) {
      setChatError(err.response?.data?.error || err.message)
    } finally {
      setChatSending(false)
    }
  }

  const handleEditChatMessage = async (msg, newText) => {
    if (!chatThread?.thread_id) return
    setChatError('')
    try {
      await api.patch(`/recommendation-chat/threads/${chatThread.thread_id}/messages/${msg.message_id}/`, {
        message_text: newText,
      })
      await loadChatMessages(chatThread.thread_id)
    } catch (err) {
      setChatError(err.response?.data?.error || err.message)
    }
  }

  const handleDeleteChatMessage = async (msg) => {
    if (!chatThread?.thread_id) return
    setChatError('')
    try {
      await api.delete(`/recommendation-chat/threads/${chatThread.thread_id}/messages/${msg.message_id}/`)
      await loadChatMessages(chatThread.thread_id)
    } catch (err) {
      setChatError(err.response?.data?.error || err.message)
    }
  }

  const openApplyModal = (internshipObj) => {
    const matchedFull =
      allInternships.find((i) => i.internship_id === internshipObj.internship_id) || internshipObj
    setSelectedInternship(matchedFull)
    const defaultDirect =
      canUseCoordinatorChat &&
      hasRecommendationLetter &&
      matchedFull.accepts_non_academic !== false
    setApplyMode(defaultDirect ? 'direct' : 'coordinator_approval')
    setApplyMsg('')
    setCoverLetter('')
    setNonAcademicForm({
      recommendation_message_id: recommendationLetters[0]?.message_id ? String(recommendationLetters[0].message_id) : '',
      preferred_start_date: '',
      availability_duration: '',
      contact_phone: profile?.phone_number || '',
      portfolio_url: '',
      cv_file: null,
    })
  }

  const loadDashboardData = async () => {
    setLoading(true)
    try {
      const [profRes, skillsRes, recsRes, intRes, appsRes, verifRes, docsRes] = await Promise.allSettled([
        api.get('/profile/'),
        api.get('/skills/'),
        api.get('/recommendations/'),
        api.get('/internships/'),
        api.get('/applications/'),
        api.get('/candidate/verification/'),
        api.get('/candidate/documents/'),
      ])

      if (verifRes.status === 'fulfilled') setVerification(verifRes.value.data)
      if (docsRes.status === 'fulfilled') setDocumentsStatus(docsRes.value.data)
      if (profRes.status === 'fulfilled') {
        const p = profRes.value.data
        setProfile(p)
        setProfileForm({
          email: p.email || user?.email || '',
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
      if (recsRes.status === 'fulfilled') {
        setRecommendations(recsRes.value.data.recommendations || [])
        setRecMeta({
          requirements_missing: Boolean(recsRes.value.data.requirements_missing),
          needs_skills: Boolean(recsRes.value.data.needs_skills),
          needs_cv: Boolean(recsRes.value.data.needs_cv),
          needs_recommendation_letter: Boolean(recsRes.value.data.needs_recommendation_letter),
        })
      }
      if (intRes.status === 'fulfilled') setAllInternships(intRes.value.data || [])
      if (appsRes.status === 'fulfilled') setApplications(appsRes.value.data.applications || appsRes.value.data || [])
    } catch (err) {
      console.error('Error fetching dashboard data', err)
    } finally {
      setLoading(false)
    }
  }

  const handleDocumentUpload = async (docType, file) => {
    if (!file) return
    setDocUploading(docType)
    setDocMsg('')
    try {
      const formData = new FormData()
      formData.append('document_type', docType)
      formData.append('file', file)
      await api.post('/candidate/documents/upload/', formData)
      setDocMsg(t('cand.docUploadedMsg'))
      const [docsRes, recsRes] = await Promise.allSettled([
        api.get('/candidate/documents/'),
        api.get('/recommendations/'),
      ])
      if (docsRes.status === 'fulfilled') setDocumentsStatus(docsRes.value.data)
      if (recsRes.status === 'fulfilled') {
        setRecommendations(recsRes.value.data.recommendations || [])
        setRecMeta({
          requirements_missing: Boolean(recsRes.value.data.requirements_missing),
          needs_skills: Boolean(recsRes.value.data.needs_skills),
          needs_cv: Boolean(recsRes.value.data.needs_cv),
          needs_recommendation_letter: Boolean(recsRes.value.data.needs_recommendation_letter),
        })
      }
    } catch (err) {
      setDocMsg(t('cand.docUploadFail', { detail: err.response?.data?.error || err.message }))
    } finally {
      setDocUploading('')
    }
  }

  const handleProfileUpdate = async (e) => {
    e.preventDefault()
    setProfileMsg('')
    try {
      const payload = {
        email: profileForm.email.trim(),
        first_name: profileForm.first_name,
        last_name: profileForm.last_name,
        phone_number: profileForm.phone_number || null,
        university: profileForm.university || null,
        department: profileForm.department || null,
        cgpa: profileForm.cgpa ? parseFloat(profileForm.cgpa) : null,
        graduation_year: profileForm.graduation_year ? parseInt(profileForm.graduation_year, 10) : null,
      }
      const response = await api.patch('/profile/update/', payload)
      setProfileMsg(t('cand.profileUpdated'))
      setProfile((prev) => ({ ...prev, ...response.data }))
      if (response.data?.email) {
        setProfileForm((prev) => ({ ...prev, email: response.data.email }))
        updateUser({ email: response.data.email })
      }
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
      if (recsRes.status === 200) {
        setRecommendations(recsRes.data.recommendations || [])
        setRecMeta({
          requirements_missing: Boolean(recsRes.data.requirements_missing),
          needs_skills: Boolean(recsRes.data.needs_skills),
          needs_cv: Boolean(recsRes.data.needs_cv),
          needs_recommendation_letter: Boolean(recsRes.data.needs_recommendation_letter),
        })
      }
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
      if (recsRes.status === 200) {
        setRecommendations(recsRes.data.recommendations || [])
        setRecMeta({
          requirements_missing: Boolean(recsRes.data.requirements_missing),
          needs_skills: Boolean(recsRes.data.needs_skills),
          needs_cv: Boolean(recsRes.data.needs_cv),
          needs_recommendation_letter: Boolean(recsRes.data.needs_recommendation_letter),
        })
      }
    } catch (err) {
      setSkillMsg(t('cand.skillRemoveFailed', { detail: err.response?.data?.error || err.message }))
    }
  }

  const handleApply = async () => {
    if (!selectedInternship) return
    setApplying(true)
    setApplyMsg('')
    const usingDirect = canUseCoordinatorChat && applyMode === 'direct'
    try {
      let res
      if (usingDirect) {
        const formData = new FormData()
        formData.append('internship_id', String(selectedInternship.internship_id))
        formData.append('apply_mode', 'direct')
        formData.append('cover_letter', coverLetter)
        if (nonAcademicForm.recommendation_message_id) {
          formData.append('recommendation_message_id', nonAcademicForm.recommendation_message_id)
        }
        formData.append('preferred_start_date', nonAcademicForm.preferred_start_date)
        formData.append('availability_duration', nonAcademicForm.availability_duration)
        formData.append('contact_phone', nonAcademicForm.contact_phone)
        if (nonAcademicForm.portfolio_url.trim()) {
          formData.append('portfolio_url', nonAcademicForm.portfolio_url.trim())
        }
        if (nonAcademicForm.cv_file) {
          formData.append('cv_file', nonAcademicForm.cv_file)
        }
        res = await api.post('/applications/submit/', formData)
      } else {
        res = await api.post('/applications/submit/', {
          internship_id: selectedInternship.internship_id,
          apply_mode: 'coordinator_approval',
          cover_letter: coverLetter,
        })
      }
      setApplyMsg(res.data?.message || (usingDirect ? t('cand.appSubmittedDirect') : t('cand.appSubmitted')))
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

  const formatNavLabel = (str) =>
    String(str || '')
      .replace(/^\S+\s+/, '')
      .replace(/\s*\(\d+\)\s*$/, '')

  const candidateInitials = (
    `${profile?.first_name?.[0] || ''}${profile?.last_name?.[0] || ''}` ||
    user?.email?.[0] ||
    'C'
  ).toUpperCase()

  const candidateDisplayName = profile?.first_name
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : user?.email

  const pendingAppsCount = applications.filter((a) => ['coordinator_pending', 'pending'].includes(a.status)).length
  const approvedAppsCount = applications.filter((a) => ['coordinator_approved', 'pending', 'under_review', 'shortlisted', 'offered'].includes(a.status)).length

  const navItems = [
    {
      id: 'recommendations',
      icon: '✦',
      label: formatNavLabel(t('cand.tabRecs', { count: recommendations.length })),
      badge: recommendations.length,
    },
    {
      id: 'applications',
      icon: '📋',
      label: formatNavLabel(t('cand.tabApps', { count: applications.length })),
      badge: applications.length,
    },
    {
      id: 'skills',
      icon: '🛠',
      label: formatNavLabel(t('cand.tabSkills')),
      badge: currentSkills.length,
    },
    ...(canUseCoordinatorChat
      ? [
          {
            id: 'chat',
            icon: '💬',
            label: formatNavLabel(t('cand.tabChat')),
            badge: hasRecommendationLetter ? '✓' : null,
          },
        ]
      : []),
  ]

  return (
    <div className="dashboard-layout candidate-dash">
      <Navbar />

      <div className="cand-shell">
        <aside className="cand-sidebar">
          <div className="cand-sidebar-profile">
            <div className="cand-avatar">{candidateInitials}</div>
            <div className="cand-sidebar-identity">
              <strong>{candidateDisplayName}</strong>
              <small>
                {profile?.department
                  ? translateDepartment(profile.department)
                  : profile?.university
                    ? translateUniversity(profile.university)
                    : t('cand.badge')}
              </small>
            </div>
          </div>

          <nav className="cand-nav" aria-label={t('cand.badge')}>
            {navItems.map((item) => {
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`cand-nav-btn ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab(item.id)
                    if (item.id === 'chat') {
                      loadChatThreadAndMessages()
                    }
                  }}
                >
                  <span className="cand-nav-icon" aria-hidden="true">{item.icon}</span>
                  <span className="cand-nav-label">{item.label}</span>
                  {item.badge !== null && item.badge !== undefined && (
                    <span className="cand-nav-badge">{item.badge}</span>
                  )}
                </button>
              )
            })}
          </nav>

          <div className="cand-sidebar-footer">
            <Link to="/" className="cand-back-home">
              {t('common.backHome')}
            </Link>
          </div>
        </aside>

        <main className="cand-workspace">
          <header className="cand-hero-banner">
            <div className="dash-hero-info">
              <span className="dash-badge">{t('cand.badge')}</span>
              <h1>{t('cand.welcome', { name: profile?.first_name || user?.email })}</h1>
              <p className="dash-sub">
                {profile?.category ? translateRole(profile.category) : t('cand.studentDefault')}
                {` • ${profile?.university ? translateUniversity(profile.university) : t('cand.universityDefault')} • ${profile?.department ? translateDepartment(profile.department) : t('cand.departmentDefault')} ${profile?.cgpa ? t('cand.cgpaInline', { cgpa: profile.cgpa }) : ''}`}
              </p>
            </div>

            <div className="cand-kpi-grid">
              <div className="cand-kpi-card accent">
                <span className="stat-label">{formatNavLabel(t('cand.tabRecs', { count: recommendations.length }))}</span>
                <strong className="stat-value">{recommendations.length}</strong>
              </div>
              <div className="cand-kpi-card">
                <span className="stat-label">{t('cand.statPendingApps')}</span>
                <strong className="stat-value">{pendingAppsCount}</strong>
              </div>
              <div className="cand-kpi-card">
                <span className="stat-label">{t('cand.statApprovedApps')}</span>
                <strong className="stat-value">{approvedAppsCount}</strong>
              </div>
            </div>
          </header>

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
                <p>{t('cand.noRecsSimpleDesc')}</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('skills')}
                  className="primary-button"
                  style={{ marginTop: '16px' }}
                >
                  {t('cand.goToSkillsProfile')}
                </button>
              </div>
            ) : (
              <>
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
                          onClick={() => openApplyModal(rec)}
                          className="apply-btn"
                        >
                          {t('cand.applyAiBtn')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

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
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                        {intn.min_cgpa && (
                          <span className="job-type-pill" style={{ background: '#3A2411', color: '#FFB877' }}>
                            {t('cand.minCgpaLabel', { cgpa: intn.min_cgpa })}
                          </span>
                        )}
                      </div>
                      <div className="job-card-footer">
                        <small>{t('cand.positionsDeadline', { pos: intn.available_positions, deadline: intn.application_deadline || t('cand.open') })}</small>
                        <button
                          onClick={() => openApplyModal(intn)}
                          className="apply-btn secondary"
                        >
                          {t('cand.applyBtn')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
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
                          <div style={{ fontSize: '11px', color: '#FFB877' }}>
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
                                    <span style={{ color: '#FFB877', fontSize: '12px', fontWeight: 700 }}>
                                      {t('cand.offerReceived')}
                                    </span>
                                    {app.offer.response_deadline && (
                                      <small style={{ color: '#ffffff', fontSize: '11px' }}>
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
                                  color: app.offer.status === 'accepted' ? '#86EFAC' : '#FF8A80',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                }}>
                                  {app.offer.status === 'accepted' ? t('cand.offerAccepted') : t('cand.offerDeclined')}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#ffffff', fontSize: '12px' }}>{t('cand.awaitingDecision')}</span>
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
            <div className="dash-two-col" style={{ alignItems: 'start' }}>
              <div className="dash-card">
                <div className="dash-card-head">
                  <div className="dash-card-title-row">
                    <span className="dash-card-icon">👤</span>
                    <div>
                      <h3>{t('cand.profileTitle')}</h3>
                      <p className="dash-sub">{t('cand.profileDesc')}</p>
                    </div>
                  </div>
                </div>

                {profileMsg && <div className="feedback-banner">{profileMsg}</div>}

                <form onSubmit={handleProfileUpdate} className="dash-form" style={{ marginTop: 0 }}>
                  <div className="form-field">
                    <label>{t('cand.regEmail')}</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      required
                    />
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

                  <button type="submit" className="primary-button" style={{ marginTop: '12px' }}>
                    {t('cand.saveProfileBtn')}
                  </button>
                </form>
              </div>

              <div className="dash-right-stack">
                <div className="dash-card">
                  <div className="dash-card-head">
                    <div className="dash-card-title-row">
                      <span className="dash-card-icon">✨</span>
                      <div>
                        <h3>{t('cand.skillsTitle')}</h3>
                        <p className="dash-sub">{t('cand.skillsDesc')}</p>
                      </div>
                    </div>
                    <span className="doc-status-pill ready" style={{ background: '#3A2411', color: '#FFB877', borderColor: 'rgba(242, 140, 40, 0.45)' }}>
                      {t('cand.savedSkills', { count: currentSkills.length })}
                    </span>
                  </div>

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
                        background: '#141110',
                        border: '1px solid #3A302B',
                        color: '#ffffff',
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

                  <div style={{ marginBottom: '16px' }}>
                    <small style={{ color: '#ffffff', display: 'block', marginBottom: '8px', fontSize: '12px' }}>
                      {t('cand.quickSuggestions')}
                    </small>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                      {popularSkills
                        .filter((ps) => !currentSkills.some((s) => s.skill_name?.toLowerCase() === ps.toLowerCase()))
                        .slice(0, 8)
                        .map((ps) => (
                          <button
                            key={ps}
                            type="button"
                            onClick={() => handleAddSkill(ps)}
                            className="skill-suggest-btn"
                          >
                            + {ps}
                          </button>
                        ))}
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid #3A302B', paddingTop: '14px' }}>
                    <div className="skills-badge-list" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {currentSkills.length === 0 ? (
                        <p style={{ color: '#FFB877', fontSize: '12.5px', margin: 0 }}>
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
                              background: '#3A2411',
                              border: '1px solid rgba(242, 140, 40, 0.45)',
                              color: '#FFB877',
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
                                color: '#ffffff',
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

                <div className="dash-card">
                  <div className="dash-card-head">
                    <div className="dash-card-title-row">
                      <span className="dash-card-icon">📄</span>
                      <div>
                        <h3>{t('cand.docsCardTitle')}</h3>
                        <p className="dash-sub">{t('cand.docsCardDesc')}</p>
                      </div>
                    </div>
                    <span className={`doc-status-pill ${documentsStatus?.has_cv && documentsStatus?.has_recommendation_letter ? 'ready' : 'missing'}`}>
                      {t('cand.docsReadyCount', {
                        done: (documentsStatus?.has_cv ? 1 : 0) + (documentsStatus?.has_recommendation_letter ? 1 : 0),
                      })}
                    </span>
                  </div>

                  {docMsg && <div className="feedback-banner" style={{ marginBottom: '14px' }}>{docMsg}</div>}

                  <div className="doc-upload-grid">
                    <div className={`doc-upload-card ${documentsStatus?.has_cv ? 'ready' : ''}`}>
                      <div>
                        <div className="doc-card-top">
                          <strong style={{ fontSize: '13.5px', color: '#ffffff' }}>📋 {t('cand.reqCvItem')}</strong>
                          <span className={`doc-status-pill ${documentsStatus?.has_cv ? 'ready' : 'missing'}`}>
                            {documentsStatus?.has_cv ? t('cand.docReadyLabel') : t('cand.docPendingLabel')}
                          </span>
                        </div>
                        <p className="doc-filename" style={{ marginTop: '8px', color: documentsStatus?.cv_document ? '#ffffff' : '#ffffff' }}>
                          {documentsStatus?.cv_document
                            ? t('cand.docStatusUploaded', { name: documentsStatus.cv_document.file_name })
                            : t('cand.docStatusMissing')}
                        </p>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <label className="doc-upload-btn">
                          {docUploading === 'cv' ? t('cand.uploadingDoc') : t('cand.uploadCvBtn')}
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                            style={{ display: 'none' }}
                            disabled={Boolean(docUploading)}
                            onChange={(e) => {
                              if (e.target.files?.[0]) handleDocumentUpload('cv', e.target.files[0])
                            }}
                          />
                        </label>
                        {documentsStatus?.cv_document && (
                          <button
                            type="button"
                            onClick={() => downloadAuthenticatedFile(`/candidate/documents/${documentsStatus.cv_document.document_id}/download/`, documentsStatus.cv_document.file_name)}
                            className="btn-sm secondary"
                          >
                            ↓ {t('cand.downloadFile', { name: documentsStatus.cv_document.file_name })}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className={`doc-upload-card ${documentsStatus?.has_recommendation_letter ? 'ready' : ''}`}>
                      <div>
                        <div className="doc-card-top">
                          <strong style={{ fontSize: '13.5px', color: '#ffffff' }}>📜 {t('cand.reqLetterItem')}</strong>
                          <span className={`doc-status-pill ${documentsStatus?.has_recommendation_letter ? 'ready' : 'missing'}`}>
                            {documentsStatus?.has_recommendation_letter ? t('cand.docReadyLabel') : t('cand.docPendingLabel')}
                          </span>
                        </div>
                        <p className="doc-filename" style={{ marginTop: '8px', color: documentsStatus?.recommendation_document ? '#ffffff' : '#ffffff' }}>
                          {documentsStatus?.recommendation_document
                            ? t('cand.docStatusUploaded', { name: documentsStatus.recommendation_document.file_name })
                            : t('cand.docStatusMissing')}
                        </p>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <label className="doc-upload-btn">
                          {docUploading === 'recommendation_letter' ? t('cand.uploadingDoc') : t('cand.uploadLetterBtn')}
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                            style={{ display: 'none' }}
                            disabled={Boolean(docUploading)}
                            onChange={(e) => {
                              if (e.target.files?.[0]) handleDocumentUpload('recommendation_letter', e.target.files[0])
                            }}
                          />
                        </label>
                        {canUseCoordinatorChat && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('chat')
                              loadChatThreadAndMessages()
                            }}
                            className="btn-sm secondary"
                          >
                            {t('cand.goToChatBtn')}
                          </button>
                        )}
                        {documentsStatus?.recommendation_document?.document_id && (
                          <button
                            type="button"
                            onClick={() => downloadAuthenticatedFile(`/candidate/documents/${documentsStatus.recommendation_document.document_id}/download/`, documentsStatus.recommendation_document.file_name)}
                            className="btn-sm secondary"
                          >
                            ↓ {t('cand.downloadFile', { name: documentsStatus.recommendation_document.file_name })}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
        {/* Tab 4: Coordinator Chat for University Student Recommendation Letter */}
        {canUseCoordinatorChat && activeTab === 'chat' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>{t('cand.chatTitle')}</h2>
                <p className="section-desc">{t('cand.chatDesc')}</p>
              </div>
              <button onClick={loadChatThreadAndMessages} className="refresh-btn">
                {t('cand.refreshMatches')}
              </button>
            </div>

            <div
              className="dash-card"
              style={{
                marginBottom: '18px',
                borderColor: hasRecommendationLetter ? 'rgba(134, 239, 172, 0.45)' : 'rgba(245, 158, 11, 0.45)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <strong style={{ color: hasRecommendationLetter ? '#86EFAC' : '#FFB877', fontSize: '15px' }}>
                    {hasRecommendationLetter ? `✓ ${t('cand.letterStatusReceived')}` : `⏳ ${t('cand.letterStatusPending')}`}
                  </strong>
                  <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#ffffff' }}>
                    {hasRecommendationLetter ? t('cand.letterReceivedHint') : t('cand.letterPendingHint')}
                  </p>
                  <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#ffffff' }}>
                    {chatThread?.coordinator
                      ? t('cand.coordAssigned', {
                          name: chatThread.coordinator.name,
                          uni: translateUniversity(chatThread.coordinator.university_name),
                        })
                      : t('cand.coordNotRegistered', {
                          uni: translateUniversity(profile?.university || chatThread?.university_name || ''),
                        })}
                  </p>
                </div>
                {recommendationLetters.length > 0 && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {recommendationLetters.map((ltr) => (
                      <button
                        key={ltr.message_id}
                        type="button"
                        onClick={() => downloadAuthenticatedFile(`/recommendation-chat/attachments/${ltr.message_id}/download/`, ltr.file_name)}
                        className="btn-sm btn-accept"
                        style={{ padding: '8px 12px' }}
                      >
                        📜 {t('cand.downloadFile', { name: ltr.file_name })}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="dash-card">
              {chatError && <div className="feedback-banner">{chatError}</div>}
              <RecommendationChatMessages
                messages={chatMessages}
                loading={chatLoading}
                emptyText={t('cand.chatEmpty')}
                lang={lang}
                t={t}
                onDownload={(msg) =>
                  downloadAuthenticatedFile(`/recommendation-chat/attachments/${msg.message_id}/download/`, msg.attachment_name)
                }
                onEditMessage={handleEditChatMessage}
                onDeleteMessage={handleDeleteChatMessage}
                maxHeight="380px"
              />

              <form onSubmit={handleSendChatMessage} className="dash-form">
                <textarea
                  rows={3}
                  placeholder={t('cand.chatPlaceholder')}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '10px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#ffffff', display: 'block', marginBottom: '4px' }}>
                      {t('cand.attachOptional')}
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={(e) => setChatFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <button type="submit" className="primary-button" disabled={chatSending}>
                    {chatSending ? t('cand.chatSending') : t('cand.chatSendBtn')}
                  </button>
                </div>
              </form>
            </div>
          </section>
        )}
        </main>
      </div>

      {selectedInternship && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <h3>{t('cand.applyModalTitle', { title: selectedInternship.title })}</h3>
            <p className="modal-sub">{t('cand.applyModalSub')}</p>

            {canUseCoordinatorChat && hasRecommendationLetter && selectedInternship.accepts_non_academic !== false && (
              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setApplyMode('direct')}
                  className={`btn-sm ${applyMode === 'direct' ? 'btn-accept' : 'secondary'}`}
                  style={{ flex: 1, padding: '8px 12px', fontSize: '12px' }}
                >
                  {t('cand.modeDirectBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => setApplyMode('coordinator_approval')}
                  className={`btn-sm ${applyMode === 'coordinator_approval' ? 'btn-accept' : 'secondary'}`}
                  style={{ flex: 1, padding: '8px 12px', fontSize: '12px' }}
                >
                  {t('cand.modeCoordApprovalBtn')}
                </button>
              </div>
            )}

            {canUseCoordinatorChat && applyMode !== 'direct' && (
              <div style={{ marginBottom: '12px' }}>
                <p className="modal-sub" style={{ color: '#FFB877', fontSize: '13px', background: '#3A2411', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(242, 140, 40, 0.45)', marginBottom: '6px' }}>
                  {t('cand.coordQueueNotice')}
                </p>
                {!hasRecommendationLetter && selectedInternship.accepts_non_academic !== false && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedInternship(null)
                      setActiveTab('chat')
                      loadChatThreadAndMessages()
                    }}
                    style={{ background: 'none', border: 'none', color: '#FFB877', fontSize: '12px', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                  >
                    {t('cand.wantDirectApplyHint')}
                  </button>
                )}
              </div>
            )}

            {canUseCoordinatorChat && applyMode === 'direct' && (
              <>
                <p className="modal-sub" style={{ color: '#86EFAC', fontSize: '13px', background: 'rgba(134, 239, 172, 0.08)', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(134, 239, 172, 0.25)' }}>
                  {t('cand.nonAcademicDirectNotice')}
                </p>

                <div
                  style={{
                    background: '#141110',
                    border: '1px solid #3A302B',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    marginBottom: '12px',
                    fontSize: '12px',
                    color: '#ffffff',
                  }}
                >
                  <strong style={{ display: 'block', marginBottom: '6px', color: '#ffffff' }}>{t('cand.reqCheckTitle')}</strong>
                  {selectedInternship.requirements && (
                    <div style={{ marginBottom: '4px' }}>• {selectedInternship.requirements}</div>
                  )}
                  {selectedInternship.min_cgpa && (
                    <div style={{ marginBottom: '4px', color: parseFloat(profile?.cgpa || 0) >= parseFloat(selectedInternship.min_cgpa) ? '#86EFAC' : '#FF8A80' }}>
                      • {t('cand.minCgpaLabel', { cgpa: selectedInternship.min_cgpa })} (Yours: {profile?.cgpa || t('common.na')})
                    </div>
                  )}
                  <div style={{ color: '#86EFAC' }}>
                    • ✓ {t('cand.letterStatusReceived')}
                  </div>
                </div>
              </>
            )}

            {applyMsg && <div className="feedback-banner">{applyMsg}</div>}

            <div className="dash-form">
              {canUseCoordinatorChat && applyMode === 'direct' && (
                <>
                  <div className="form-field">
                    <label>{t('cand.selectRecLetter')}</label>
                    <select
                      value={nonAcademicForm.recommendation_message_id}
                      onChange={(e) => setNonAcademicForm({ ...nonAcademicForm, recommendation_message_id: e.target.value })}
                      required
                    >
                      {recommendationLetters.map((ltr) => (
                        <option key={ltr.message_id} value={ltr.message_id}>
                          {ltr.file_name} ({ltr.issued_by})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label>{t('cand.prefStartDate')}</label>
                      <input
                        type="date"
                        value={nonAcademicForm.preferred_start_date}
                        onChange={(e) => setNonAcademicForm({ ...nonAcademicForm, preferred_start_date: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label>{t('cand.availabilityDuration')}</label>
                      <select
                        value={nonAcademicForm.availability_duration}
                        onChange={(e) => setNonAcademicForm({ ...nonAcademicForm, availability_duration: e.target.value })}
                        required
                      >
                        <option value="">{t('cand.chooseDuration')}</option>
                        <option value="1 Month">1 Month</option>
                        <option value="2 Months">2 Months</option>
                        <option value="3 Months">3 Months</option>
                        <option value="4 Months">4 Months</option>
                        <option value="6 Months">6 Months</option>
                        <option value="Summer Break">Summer Break</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label>{t('cand.contactPhone')}</label>
                      <input
                        type="tel"
                        value={nonAcademicForm.contact_phone}
                        onChange={(e) => setNonAcademicForm({ ...nonAcademicForm, contact_phone: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label>{t('cand.portfolioUrl')}</label>
                      <input
                        type="url"
                        placeholder="https://github.com/username"
                        value={nonAcademicForm.portfolio_url}
                        onChange={(e) => setNonAcademicForm({ ...nonAcademicForm, portfolio_url: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-field">
                    <label>
                      {t('cand.cvUploadLabel')} {selectedInternship.requires_cv !== false && !documentsStatus?.cv_document ? '*' : ''}
                    </label>
                    {documentsStatus?.cv_document && (
                      <small style={{ color: '#86EFAC', display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                        {t('cand.usingSavedCvNote', { name: documentsStatus.cv_document.file_name })}
                      </small>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={(e) => setNonAcademicForm({ ...nonAcademicForm, cv_file: e.target.files?.[0] || null })}
                      required={selectedInternship.requires_cv !== false && !documentsStatus?.cv_document}
                    />
                  </div>

                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#ffffff', display: 'block', marginBottom: '6px' }}>
                    {t('cand.motivationLabel')}
                  </label>
                </>
              )}

              <textarea
                rows={canUseCoordinatorChat && applyMode === 'direct' ? 4 : 6}
                placeholder={t('cand.coverLetterPlaceholder')}
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                className="modal-textarea"
              />
            </div>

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
                disabled={
                  applying ||
                  (canUseCoordinatorChat &&
                    applyMode === 'direct' &&
                    selectedInternship.min_cgpa &&
                    parseFloat(profile?.cgpa || 0) < parseFloat(selectedInternship.min_cgpa))
                }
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
