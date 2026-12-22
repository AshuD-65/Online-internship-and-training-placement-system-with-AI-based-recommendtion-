import React, { useState, useEffect } from 'react'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { downloadAuthenticatedFile } from '../utils/downloadFile'
import RecommendationChatMessages from '../components/RecommendationChatMessages'
import { DEPARTMENT_SKILLS } from '../data/ethiopianUniversities'

export default function CandidateDashboard() {
  const { user, updateUser } = useAuth()
  const { lang, t, translateStatus, translateUniversity, translateDepartment } = useLanguage()
  const [activeTab, setActiveTab] = useState('profile')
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
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoMsg, setPhotoMsg] = useState('')
  const [showChat, setShowChat] = useState(false)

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
  const [letterRequestSending, setLetterRequestSending] = useState(false)
  const [letterRequestMsg, setLetterRequestMsg] = useState('')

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
    if (!canUseCoordinatorChat || !showChat || !chatThread?.thread_id) return undefined
    const timer = setInterval(() => {
      loadChatMessages(chatThread.thread_id, true)
    }, 6000)
    return () => clearInterval(timer)
  }, [canUseCoordinatorChat, showChat, chatThread?.thread_id])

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

  const handleRequestRecommendationLetter = async () => {
    setLetterRequestSending(true)
    setLetterRequestMsg('')
    try {
      // Ensure thread exists first
      let thread = chatThread
      if (!thread?.thread_id) {
        await loadChatThreadAndMessages()
        // Re-read from API directly
        const res = await api.get('/recommendation-chat/threads/')
        thread = (res.data.threads || [])[0] || null
        setChatThread(thread)
      }
      if (!thread?.thread_id) {
        setLetterRequestMsg('Could not find your coordinator thread. Please contact your coordinator directly.')
        return
      }
      const name = profile ? `${profile.first_name} ${profile.last_name}`.trim() : ''
      const university = profile?.university || ''
      const department = profile?.department || ''
      const message = `Dear Coordinator,\n\nI am ${name}${university ? `, a student at ${university}` : ''}${department ? ` studying ${department}` : ''}. I am writing to kindly request an official Recommendation Letter to support my internship application.\n\nPlease reply to this message with the recommendation letter attached. Thank you for your support.\n\nBest regards,\n${name}`
      const formData = new FormData()
      formData.append('message_text', message)
      await api.post(`/recommendation-chat/threads/${thread.thread_id}/send/`, formData)
      setLetterRequestMsg('Request sent! Your coordinator will reply with the recommendation letter.')
      await loadChatMessages(thread.thread_id, true)
    } catch (err) {
      setLetterRequestMsg(err.response?.data?.error || 'Failed to send request. Please try again.')
    } finally {
      setLetterRequestSending(false)
    }
  }

  const openApplyModal = (internshipObj) => {
    const matchedFull =
      allInternships.find((i) => i.internship_id === internshipObj.internship_id) || internshipObj
    setSelectedInternship(matchedFull)
    setApplyMode(canUseCoordinatorChat ? 'coordinator_approval' : 'direct')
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

  const handleProfilePictureUpload = async (file) => {
    if (!file) return
    setPhotoUploading(true)
    setPhotoMsg('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.post('/profile/picture/', formData)
      setProfile((prev) => ({ ...prev, profile_picture: res.data?.profile_picture || null }))
      setPhotoMsg(t('cand.photoUpdated'))
    } catch (err) {
      setPhotoMsg(t('cand.photoFailed', { detail: err.response?.data?.error || err.message }))
    } finally {
      setPhotoUploading(false)
    }
  }

  const handleProfilePictureRemove = async () => {
    setPhotoUploading(true)
    setPhotoMsg('')
    try {
      await api.delete('/profile/picture/')
      setProfile((prev) => ({ ...prev, profile_picture: null }))
      setPhotoMsg(t('cand.photoRemoved'))
    } catch (err) {
      setPhotoMsg(t('cand.photoFailed', { detail: err.response?.data?.error || err.message }))
    } finally {
      setPhotoUploading(false)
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

  const departmentSkillOptions = DEPARTMENT_SKILLS[profile?.department] || popularSkills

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
    const updatedSkillIds = currentSkills
      .filter((s) => s.skill_id !== skillToRemove.skill_id)
      .map((s) => s.skill_id)
      .filter(Boolean)
    setSkillMsg('')
    try {
      const res = await api.post('/skills/update/', { skill_ids: updatedSkillIds })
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
    try {
      const res = await api.post('/applications/submit/', {
        internship_id: selectedInternship.internship_id,
        apply_mode: 'coordinator_approval',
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
      setApplyMsg(t('cand.offerSuccess', { status: translateStatus(responseStatus) }))
      loadDashboardData()
    } catch (err) {
      setApplyMsg(t('cand.offerError', { detail: err.response?.data?.error || err.message }))
    }
  }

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
      id: 'profile',
      icon: '👤',
      label: formatNavLabel(t('cand.tabProfileOnly')),
    },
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
      label: formatNavLabel(t('cand.tabSkillsOnly')),
      badge: currentSkills.length,
    },
  ]

  const chatToggleBtn = canUseCoordinatorChat ? (
    <button
      type="button"
      className={`chat-toggle-btn ${showChat ? 'active' : ''}`}
      onClick={() => {
        const next = !showChat
        setShowChat(next)
        if (next) loadChatThreadAndMessages()
      }}
    >
      <span className="chat-toggle-dot" aria-hidden="true" />
      <span>{showChat ? t('cand.chatToggleClose') : t('cand.chatToggleOpen')}</span>
    </button>
  ) : null

  const candidateFacts = [
    profile?.university ? translateUniversity(profile.university) : '',
    profile?.department ? translateDepartment(profile.department) : '',
    profile?.cgpa ? t('cand.cgpaInline', { cgpa: profile.cgpa }) : '',
    user?.email || '',
  ].filter(Boolean)

  const heroActions = (
    <div className="dash-chat-user-wrap">
      <div className="dash-chat-user">
        <strong>{candidateDisplayName}</strong>
        {candidateFacts.length > 0 && <span>{candidateFacts.join(' · ')}</span>}
      </div>
      {chatToggleBtn}
    </div>
  )

  return (
    <>
      <DashboardShell
        avatarSrc={profile?.profile_picture || null}
        avatarInitials={candidateInitials}
        sidebarName={candidateDisplayName}
        sidebarSub={
          profile?.department
            ? translateDepartment(profile.department)
            : profile?.university
              ? translateUniversity(profile.university)
              : t('cand.badge')
        }
        navItems={navItems}
        activeTab={showChat ? '' : activeTab}
        onTabChange={(id) => {
          setShowChat(false)
          setActiveTab(id)
        }}
        heroBadge={t('cand.badge')}
        heroTitle={t('cand.welcome', { name: profile?.first_name || user?.email })}
        heroSub={`${profile?.university ? translateUniversity(profile.university) : t('cand.universityDefault')} • ${profile?.department ? translateDepartment(profile.department) : t('cand.departmentDefault')} ${profile?.cgpa ? t('cand.cgpaInline', { cgpa: profile.cgpa }) : ''}`}
        heroActions={heroActions}
        kpis={[
          { label: formatNavLabel(t('cand.tabRecs', { count: recommendations.length })), value: recommendations.length, accent: true },
          { label: t('cand.statPendingApps'), value: pendingAppsCount },
          { label: t('cand.statApprovedApps'), value: approvedAppsCount },
        ]}
      >

        {/* Simple Coordinator Chat Page (Toggled) */}
        {canUseCoordinatorChat && showChat ? (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>💬 Coordinator Chat</h2>
                <p className="section-desc">Send messages to your university coordinator. Use the <strong>Request from Coordinator</strong> button on the Skills tab to request your recommendation letter.</p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={loadChatThreadAndMessages} className="refresh-btn">
                  {t('cand.refreshMatches')}
                </button>
                <button type="button" onClick={() => setShowChat(false)} className="refresh-btn">
                  {t('cand.chatToggleClose')}
                </button>
              </div>
            </div>

            <div className="dash-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', paddingBottom: '12px', marginBottom: '14px', borderBottom: '1px solid #3A302B' }}>
                <div>
                  <strong style={{ color: hasRecommendationLetter ? '#86EFAC' : '#FFB877', fontSize: '14px' }}>
                    {hasRecommendationLetter ? `✓ ${t('cand.letterStatusReceived')}` : `⏳ ${t('cand.letterStatusPending')}`}
                  </strong>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#f4efea' }}>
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
                        style={{ padding: '7px 12px' }}
                      >
                        📜 {t('cand.downloadFile', { name: ltr.file_name })}
                      </button>
                    ))}
                  </div>
                )}
              </div>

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
                maxHeight="360px"
              />

              <form onSubmit={handleSendChatMessage} className="dash-form">
                <textarea
                  rows={2}
                  placeholder={t('cand.chatPlaceholder')}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '8px' }}>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                    onChange={(e) => setChatFile(e.target.files?.[0] || null)}
                  />
                  <button type="submit" className="primary-button" disabled={chatSending}>
                    {chatSending ? t('cand.chatSending') : t('cand.chatSendBtn')}
                  </button>
                </div>
              </form>
            </div>
          </section>
        ) : (
        <>

        {/* Tab 1: Opportunity Matches */}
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
                  {t('cand.goToSkillsBtn')}
                </button>
              </div>
            ) : (
              <div className="cards-grid">
                {recommendations.map((rec) => (
                  <div key={rec.recommendation_id} className="job-card highlight-card">
                    <div className="job-card-top">
                      <span className="job-type-pill">{t('cand.recommendedBadge')}</span>
                    </div>

                    <h3>{rec.title}</h3>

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

        {/* Tab 3: Profile (Dedicated Modern Profile & Photo UI) */}
        {activeTab === 'profile' && (
          <section className="dash-section">
            <div className="profile-view-grid">
              <div className="profile-photo-card">
                <div className="profile-photo-frame">
                  {profile?.profile_picture ? (
                    <img src={profile.profile_picture} alt={candidateDisplayName} />
                  ) : (
                    <span>{candidateInitials}</span>
                  )}
                </div>

                <div className="profile-photo-meta">
                  <h3>{candidateDisplayName}</h3>
                  <p>{profile?.email || user?.email}</p>
                </div>

                <small style={{ color: '#e2d8d1', fontSize: '11.5px' }}>
                  {t('cand.profilePictureHint')}
                </small>

                {photoMsg && <div className="feedback-banner" style={{ width: '100%', marginBottom: 0 }}>{photoMsg}</div>}

                <div className="profile-photo-actions">
                  <label className="doc-upload-btn">
                    {photoUploading
                      ? t('cand.uploadingPhoto')
                      : profile?.profile_picture
                        ? t('cand.changePhotoBtn')
                        : t('cand.uploadPhotoBtn')}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.gif"
                      style={{ display: 'none' }}
                      disabled={photoUploading}
                      onChange={(e) => {
                        if (e.target.files?.[0]) handleProfilePictureUpload(e.target.files[0])
                        e.target.value = ''
                      }}
                    />
                  </label>

                  {profile?.profile_picture && (
                    <button
                      type="button"
                      className="btn-sm btn-reject"
                      disabled={photoUploading}
                      onClick={handleProfilePictureRemove}
                    >
                      {t('cand.removePhotoBtn')}
                    </button>
                  )}
                </div>

                <div className="profile-meta-pills">
                  <div className="profile-meta-pill">
                    <small>{t('cand.cgpa')}</small>
                    <strong>{profile?.cgpa || t('common.na')}</strong>
                  </div>
                  <div className="profile-meta-pill">
                    <small>{t('cand.gradYear')}</small>
                    <strong>{profile?.graduation_year || t('common.na')}</strong>
                  </div>
                </div>
              </div>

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
            </div>
          </section>
        )}

        {/* Tab 4: Skills & Required Documents */}
        {activeTab === 'skills' && (
          <section className="dash-section">
            <div className="dash-two-col" style={{ alignItems: 'start' }}>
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
                      list="candidate-skill-options"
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
                    <datalist id="candidate-skill-options">
                      {departmentSkillOptions.map((skill) => (
                        <option key={skill} value={skill} />
                      ))}
                    </datalist>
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
                      {departmentSkillOptions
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
                        <p className="doc-filename" style={{ marginTop: '8px', color: '#ffffff' }}>
                          {documentsStatus?.recommendation_document
                            ? t('cand.docStatusUploaded', { name: documentsStatus.recommendation_document.file_name })
                            : recommendationLetters.length > 0
                              ? `Uploaded: ${recommendationLetters[0].file_name || 'recommendation_letter.pdf'}`
                              : t('cand.docStatusMissing')}
                        </p>

                        {/* Show letters received from coordinator */}
                        {recommendationLetters.length > 0 && (
                          <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {recommendationLetters.map((ltr) => (
                              <div key={ltr.message_id} style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '11px', color: '#86EFAC' }}>✓ From coordinator:</span>
                                <button
                                  type="button"
                                  onClick={() => downloadAuthenticatedFile(`/recommendation-chat/attachments/${ltr.message_id}/download/`, ltr.file_name || 'recommendation_letter.pdf')}
                                  className="btn-sm secondary"
                                  style={{ fontSize: '11px', padding: '4px 10px' }}
                                >
                                  ↓ {ltr.file_name || 'recommendation_letter.pdf'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Feedback for letter request */}
                        {letterRequestMsg && (
                          <p style={{ marginTop: '8px', fontSize: '11.5px', color: letterRequestMsg.startsWith('Request sent') ? '#86EFAC' : '#FF8A80' }}>
                            {letterRequestMsg}
                          </p>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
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

                        {/* Request letter from coordinator button */}
                        {canUseCoordinatorChat && !hasRecommendationLetter && (
                          <button
                            type="button"
                            onClick={handleRequestRecommendationLetter}
                            disabled={letterRequestSending}
                            className="btn-sm"
                            style={{ background: '#D9731A', color: '#fff', border: 'none', whiteSpace: 'nowrap', cursor: letterRequestSending ? 'not-allowed' : 'pointer', opacity: letterRequestSending ? 0.7 : 1 }}
                          >
                            {letterRequestSending ? 'Sending...' : '📨 Request from Coordinator'}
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
          </section>
        )}
        </>
        )}
      </DashboardShell>

      {selectedInternship && (
        <div className="modal-backdrop">
          <div className="modal-card application-modal" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
              {selectedInternship.organization?.logo ? (
                <img
                  src={selectedInternship.organization.logo}
                  alt={selectedInternship.organization_name || 'Company'}
                  style={{ width: '56px', height: '56px', borderRadius: '12px', objectFit: 'cover', border: '1px solid #3A302B' }}
                />
              ) : (
                <div style={{ width: '56px', height: '56px', borderRadius: '12px', background: '#2E231D', display: 'grid', placeItems: 'center', color: '#FFB877', fontWeight: 800 }}>
                  {(selectedInternship.organization_name || 'C').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h3 style={{ margin: 0 }}>{selectedInternship.title}</h3>
                <p className="modal-sub" style={{ margin: '4px 0 0' }}>
                  {selectedInternship.organization_name || selectedInternship.organization?.organization_name || 'Company'}
                </p>
              </div>
            </div>
            {applyMsg && <div className="feedback-banner">{applyMsg}</div>}

            <div className="application-modal-grid" style={{ display: 'grid', gap: '12px', marginBottom: '16px' }}>
              <div style={{ background: 'linear-gradient(135deg, #17120f, #241910)', border: '1px solid #4A392C', borderRadius: '12px', padding: '16px' }}>
                <strong style={{ color: '#FFB877', display: 'block', marginBottom: '8px' }}>Internship Details</strong>
                <p style={{ color: '#fff', margin: '0 0 12px', whiteSpace: 'pre-line', lineHeight: 1.55 }}>{selectedInternship.description || 'No description provided.'}</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                  {[
                    ['Location', selectedInternship.location],
                    ['Type', selectedInternship.internship_type],
                    ['Positions', selectedInternship.available_positions],
                    ['Deadline', selectedInternship.application_deadline],
                    ['Start', selectedInternship.start_date],
                    ['End', selectedInternship.end_date],
                    ['Requirements', selectedInternship.requirements],
                    ['Minimum CGPA', selectedInternship.min_cgpa],
                  ].filter(([, value]) => value).map(([label, value]) => (
                    <div key={label} style={{ background: '#100D0B', border: '1px solid #332820', borderRadius: '8px', padding: '9px 10px' }}>
                      <small style={{ color: '#D8C8BB', display: 'block', marginBottom: '3px' }}>{label}</small>
                      <strong style={{ color: '#fff', fontSize: '12.5px' }}>{value}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ background: '#141110', border: '1px solid #3A302B', borderRadius: '12px', padding: '16px' }}>
                <strong style={{ color: '#FFB877', display: 'block', marginBottom: '10px' }}>Company</strong>
                {selectedInternship.organization?.description && (
                  <p style={{ color: '#D8C8BB', fontSize: '12.5px', lineHeight: 1.5 }}>{selectedInternship.organization.description}</p>
                )}
                <div style={{ display: 'grid', gap: '7px', color: '#fff', fontSize: '12.5px' }}>
                  {selectedInternship.organization?.address && <div>{selectedInternship.organization.address}</div>}
                  {selectedInternship.organization?.email && <div>{selectedInternship.organization.email}</div>}
                  {selectedInternship.organization?.phone && <div>{selectedInternship.organization.phone}</div>}
                  {selectedInternship.organization?.website && (
                    <a href={selectedInternship.organization.website} target="_blank" rel="noreferrer" style={{ color: '#FFB877' }}>
                      {selectedInternship.organization.website}
                    </a>
                  )}
                </div>
              </div>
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
    </>
  )
}
