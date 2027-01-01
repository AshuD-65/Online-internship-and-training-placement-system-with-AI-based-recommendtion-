import React, { useState, useEffect } from 'react'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { downloadAuthenticatedFile, viewAuthenticatedFile } from '../utils/downloadFile'
import RecommendationChatMessages from '../components/RecommendationChatMessages'
import {
  DEPARTMENT_SKILLS,
  ETHIOPIAN_UNIVERSITIES,
  UNIVERSITY_DEPARTMENTS,
  UNIVERSITY_DEPARTMENTS_BY_UNIVERSITY,
} from '../data/ethiopianUniversities'

// ---------------------------------------------------------------------------
// CertificatesTab — placed before the main export so it can reference `api`
// ---------------------------------------------------------------------------
function CertificatesTab({ applicantId }) {
  const [certs, setCerts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!applicantId) { setLoading(false); return }
    api.get('/candidate/certificates/')
      .then(res => setCerts(res.data.certificates || []))
      .catch(() => setCerts([]))
      .finally(() => setLoading(false))
  }, [applicantId])

  if (loading) return (
    <div className="empty-state-box">
      <p>Loading certificates...</p>
    </div>
  )

  if (certs.length === 0) return (
    <div className="empty-state-box">
      <span className="empty-icon">🏅</span>
      <h3>No certificates available</h3>
      <p>Certificates are issued by companies when you successfully complete an internship placement.</p>
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {certs.map((cert) => (
        <div key={cert.certificate_id} className="dash-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ margin: 0, color: '#FFB877' }}>🏅 {cert.internship_title || 'Internship Certificate'}</h3>
              <p style={{ margin: '4px 0 0', color: '#ffffff', fontSize: '13px' }}>{cert.organization_name}</p>
              <p style={{ margin: '4px 0 0', color: '#ffffff', fontSize: '12px' }}>Certificate No: <code>{cert.certificate_number}</code></p>
              <p style={{ margin: '4px 0 0', color: '#ffffff', fontSize: '12px' }}>Issued: {cert.issue_date}</p>
            </div>
            {cert.certificate_file && (
              <a
                href={cert.certificate_file}
                target="_blank"
                rel="noreferrer"
                className="btn-sm btn-accept"
                style={{ padding: '8px 16px', textDecoration: 'none' }}
              >
                📄 View Certificate
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Dashboard
// ---------------------------------------------------------------------------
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
  const [profileFieldErrors, setProfileFieldErrors] = useState({})
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoMsg, setPhotoMsg] = useState('')
  // Password change state
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [pwMsg, setPwMsg] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const [showChat, setShowChat] = useState(false)

  const [currentSkills, setCurrentSkills] = useState([])
  const [skillInput, setSkillInput] = useState('')
  const [skillMsg, setSkillMsg] = useState('')

  const [recommendations, setRecommendations] = useState([])
  const [recSearch, setRecSearch] = useState('')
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
  const [offerToConfirm, setOfferToConfirm] = useState(null)
  const [certCount, setCertCount] = useState(0)
  const [unreadChatCount, setUnreadChatCount] = useState(0)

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

  // Poll for unread count while the chat panel is closed so the badge stays live
  useEffect(() => {
    if (!canUseCoordinatorChat || showChat || !chatThread?.thread_id) return undefined
    const timer = setInterval(() => {
      loadChatMessages(chatThread.thread_id, true)
    }, 15000)
    return () => clearInterval(timer)
  }, [canUseCoordinatorChat, showChat, chatThread?.thread_id])

  const loadChatMessages = async (threadId, silent = false) => {
    if (!threadId) return
    try {
      const res = await api.get(`/recommendation-chat/threads/${threadId}/messages/`)
      setChatThread(res.data.thread || null)
      const msgs = res.data.messages || []
      setChatMessages(msgs)
      // Count unread messages from coordinator (not sent by this user)
      const unread = msgs.filter(m => !m.is_read && m.sender_role !== 'candidate' && m.sender_role !== 'Candidate').length
      setUnreadChatCount(unread)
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

  const handleDocumentDelete = async (documentId) => {
    setDocMsg('')
    try {
      await api.delete(`/candidate/documents/${documentId}/delete/`)
      setDocMsg('Document deleted successfully.')
      const docRes = await api.get('/candidate/documents/')
      setDocumentsStatus(docRes.data)
    } catch (err) {
      const detail = err.response?.data?.error || err.response?.data?.detail || err.message || 'Failed to delete document.'
      setDocMsg(detail)
    }
  }

  const handleRequestRecommendationLetter = async () => {
    setLetterRequestSending(true)
    setLetterRequestMsg('')
    try {
      let thread = chatThread
      if (!thread?.thread_id) {
        await loadChatThreadAndMessages()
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
      const [profRes, skillsRes, recsRes, intRes, appsRes, verifRes, docsRes, certsRes] = await Promise.allSettled([
        api.get('/profile/'),
        api.get('/skills/'),
        api.get('/recommendations/'),
        api.get('/internships/'),
        api.get('/applications/'),
        api.get('/candidate/verification/'),
        api.get('/candidate/documents/'),
        api.get('/candidate/certificates/'),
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
      if (certsRes.status === 'fulfilled') setCertCount((certsRes.value.data.certificates || []).length)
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
    setProfileFieldErrors({})

    const errs = {}
    const currentYear = new Date().getFullYear()

    // Name validation
    if (!profileForm.first_name.trim()) {
      errs.first_name = 'First name is required.'
    } else if (!/^[A-Za-z\s'.,-]+$/.test(profileForm.first_name.trim())) {
      errs.first_name = 'First name can only contain letters, spaces, and basic punctuation (apostrophes, hyphens). Numbers and special characters are not allowed.'
    }
    if (!profileForm.last_name.trim()) {
      errs.last_name = 'Last name is required.'
    } else if (!/^[A-Za-z\s'.,-]+$/.test(profileForm.last_name.trim())) {
      errs.last_name = 'Last name can only contain letters, spaces, and basic punctuation (apostrophes, hyphens). Numbers and special characters are not allowed.'
    }

    // Phone validation
    if (!profileForm.phone_number || !profileForm.phone_number.trim()) {
      errs.phone_number = 'Phone number is required. Enter your phone number including country code, e.g. +251 91 123 4567.'
    } else if (!/^\+?[0-9\s\-()+]+$/.test(profileForm.phone_number.trim())) {
      errs.phone_number = 'Phone number must contain only digits, spaces, and symbols like +, -, (, ). Letters are not allowed.'
    } else {
      const digits = profileForm.phone_number.replace(/\D/g, '')
      if (digits.length < 9 || digits.length > 15) {
        errs.phone_number = `Phone number must have between 9 and 15 digits. You entered ${digits.length} digit(s).`
      }
    }

    // Graduation year validation based on category
    const gradYear = profileForm.graduation_year ? parseInt(profileForm.graduation_year, 10) : null
    if (!gradYear) {
      errs.graduation_year = 'Graduation year is required. Enter the year you graduated or expect to graduate.'
    } else if (isNaN(gradYear) || String(profileForm.graduation_year).length !== 4) {
      errs.graduation_year = 'Enter a valid 4-digit year (e.g. 2026).'
    } else {
      const categoryName = profile?.category || ''
      const isUniversityStudent = categoryName === 'University Student' || profile?.category_id === 1
      if (isUniversityStudent) {
        if (gradYear < currentYear || gradYear > currentYear + 8) {
          errs.graduation_year = `As a university student, your expected graduation year must be between ${currentYear} and ${currentYear + 8}. You entered ${gradYear}.`
        }
      } else {
        if (gradYear < 1995 || gradYear > currentYear) {
          errs.graduation_year = `As a graduate, your graduation year must be between 1995 and ${currentYear}. You entered ${gradYear}.`
        }
      }
    }

    if (Object.keys(errs).length > 0) {
      setProfileFieldErrors(errs)
      setProfileMsg('Please fix the errors below.')
      return
    }

    try {
      const payload = {
        email: profileForm.email.trim(),
        first_name: profileForm.first_name,
        last_name: profileForm.last_name,
        phone_number: profileForm.phone_number || null,
        university: profileForm.university || null,
        department: profileForm.department || null,
        cgpa: profileForm.cgpa ? parseFloat(profileForm.cgpa) : null,
        graduation_year: gradYear,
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

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    setPwMsg('')
    if (!pwForm.current_password) { setPwMsg('Current password is required.'); return }
    if (!pwForm.new_password || pwForm.new_password.length < 8) { setPwMsg('New password must be at least 8 characters.'); return }
    if (pwForm.new_password === pwForm.current_password) { setPwMsg('New password must be different from current password.'); return }
    if (pwForm.new_password !== pwForm.confirm_password) { setPwMsg('New password and confirmation do not match.'); return }
    setPwSaving(true)
    try {
      await api.post('/auth/change-password/', { current_password: pwForm.current_password, new_password: pwForm.new_password })
      setPwMsg('✓ Password updated successfully.')
      setPwForm({ current_password: '', new_password: '', confirm_password: '' })
    } catch (err) {
      setPwMsg(err.response?.data?.error || 'Failed to update password.')
    } finally {
      setPwSaving(false)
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

  // Filtered & searched recommendations
  const today = new Date().toISOString().split('T')[0]
  const activeRecommendations = recommendations.filter(
    (rec) => !rec.application_deadline || rec.application_deadline >= today
  )
  const filteredRecommendations = activeRecommendations.filter((rec) =>
    rec.title.toLowerCase().includes(recSearch.toLowerCase())
  )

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
    {
      id: 'certificates',
      icon: '🏅',
      label: 'Certificates',
      badge: certCount,
    },
  ]

  const chatToggleBtn = canUseCoordinatorChat ? (
    <button
      type="button"
      className={`chat-toggle-btn ${showChat ? 'active' : ''}`}
      style={{ position: 'relative' }}
      onClick={() => {
        const next = !showChat
        setShowChat(next)
        if (next) {
          loadChatThreadAndMessages()
        }
      }}
    >
      <span className="chat-toggle-dot" aria-hidden="true" />
      <span>{showChat ? t('cand.chatToggleClose') : t('cand.chatToggleOpen')}</span>
      {!showChat && unreadChatCount > 0 && (
        <span style={{
          position: 'absolute', top: '-6px', right: '-6px',
          background: '#FF4444', color: '#fff', borderRadius: '50%',
          width: '18px', height: '18px', fontSize: '11px', fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          lineHeight: 1,
        }}>
          {unreadChatCount > 9 ? '9+' : unreadChatCount}
        </span>
      )}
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

  // Department options depend on selected university
  const availableDepartments =
    UNIVERSITY_DEPARTMENTS_BY_UNIVERSITY[profileForm.university] || UNIVERSITY_DEPARTMENTS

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
                      <span key={ltr.message_id} style={{ fontSize: '12px', color: '#86EFAC' }}>
                        ✓ Recommendation letter received — download it from chat below.
                      </span>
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
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <span style={{ position: 'absolute', left: '10px', color: '#8A7A6E', fontSize: '14px', pointerEvents: 'none' }}>🔍</span>
                  <input
                    type="text"
                    value={recSearch}
                    onChange={(e) => setRecSearch(e.target.value)}
                    placeholder="Search opportunities..."
                    style={{ padding: '7px 12px 7px 32px', borderRadius: '8px', background: '#1E1917', border: '1px solid #3A302B', color: '#ffffff', fontSize: '13px', minWidth: '220px' }}
                  />
                </div>
                <button onClick={loadDashboardData} className="refresh-btn">{t('cand.refreshMatches')}</button>
              </div>
            </div>

            {loading ? (
              <p className="loading-text">{t('cand.loadingRecs')}</p>
            ) : filteredRecommendations.length === 0 ? (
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
                {filteredRecommendations.map((rec) => (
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
                        Apply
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
                                  {/* Formal offer label + deadline hint */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                                    <span style={{ color: '#FFB877', fontSize: '12px', fontWeight: 700 }}>
                                      {t('cand.offerReceived')}
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', gap: '8px' }}>
                                    <button
                                      onClick={() => setOfferToConfirm(app.offer)}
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
                                  fontSize: '13px',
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

        {/* Tab 3: Profile */}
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
                    <label>{t('cand.regEmail')} *</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      required
                      style={{ maxWidth: '400px' }}
                    />
                  </div>

                  <div className="form-row" style={{ gap: '12px' }}>
                    <div className="form-field">
                      <label>{t('cand.firstName')}</label>
                      <input
                        value={profileForm.first_name}
                        onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                        required
                      />
                      {profileFieldErrors.first_name && <span className="field-error">{profileFieldErrors.first_name}</span>}
                    </div>
                    <div className="form-field">
                      <label>{t('cand.lastName')}</label>
                      <input
                        value={profileForm.last_name}
                        onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                        required
                      />
                      {profileFieldErrors.last_name && <span className="field-error">{profileFieldErrors.last_name}</span>}
                    </div>
                  </div>

                  <div className="form-field">
                    <label>{t('cand.phone')} *</label>
                    <input
                      value={profileForm.phone_number}
                      onChange={(e) => setProfileForm({ ...profileForm, phone_number: e.target.value })}
                      placeholder="+251 91 123 4567"
                      style={{ maxWidth: '400px' }}
                      required
                    />
                    {profileFieldErrors.phone_number && <span className="field-error">{profileFieldErrors.phone_number}</span>}
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label>{t('cand.university')}</label>
                      <input
                        type="text"
                        value={translateUniversity(profileForm.university) || profileForm.university || ''}
                        readOnly
                        disabled
                        style={{ background: '#141110', color: '#8A7A6E', cursor: 'not-allowed' }}
                        title="University cannot be changed after registration"
                      />
                      <small style={{ color: '#8A7A6E', fontSize: '11px' }}>University is set during registration and cannot be changed.</small>
                    </div>
                    <div className="form-field">
                      <label>{t('cand.department')}</label>
                      <input
                        type="text"
                        value={translateDepartment(profileForm.department) || profileForm.department || ''}
                        readOnly
                        disabled
                        style={{ background: '#141110', color: '#8A7A6E', cursor: 'not-allowed' }}
                        title="Department cannot be changed after registration"
                      />
                      <small style={{ color: '#8A7A6E', fontSize: '11px' }}>Department is set during registration and cannot be changed.</small>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label>{t('cand.cgpa')} *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="1.5"
                        max="4"
                        value={profileForm.cgpa}
                        onChange={(e) => setProfileForm({ ...profileForm, cgpa: e.target.value })}
                        placeholder="3.75"
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label>{t('cand.gradYear')} *</label>
                      <input
                        type="number"
                        value={profileForm.graduation_year}
                        onChange={(e) => setProfileForm({ ...profileForm, graduation_year: e.target.value })}
                        placeholder="2026"
                        required
                      />
                      {profileFieldErrors.graduation_year && <span className="field-error">{profileFieldErrors.graduation_year}</span>}
                    </div>
                  </div>

                  <button type="submit" className="primary-button" style={{ marginTop: '12px' }}>
                    {t('cand.saveProfileBtn')}
                  </button>
                </form>

                {/* Change Password section */}
                <div style={{ marginTop: '28px', borderTop: '1px solid #3A302B', paddingTop: '20px' }}>
                  <h3 style={{ fontSize: '16px', color: '#FFB877', marginBottom: '4px' }}>🔐 Change Password</h3>
                  <p className="dash-sub" style={{ marginBottom: '16px' }}>Update your login password.</p>
                  {pwMsg && (
                    <div className="feedback-banner" style={{ marginBottom: '14px', background: pwMsg.startsWith('✓') ? 'rgba(134,239,172,0.12)' : 'rgba(255,138,128,0.15)', borderColor: pwMsg.startsWith('✓') ? '#86EFAC' : '#FF8A80', color: pwMsg.startsWith('✓') ? '#86EFAC' : '#FF8A80' }}>
                      {pwMsg}
                    </div>
                  )}
                  <form onSubmit={handlePasswordChange} className="dash-form" style={{ marginTop: 0 }}>
                    <div className="form-field">
                      <label>Current Password *</label>
                      <input type="password" required value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} placeholder="Enter current password" style={{ maxWidth: '400px' }} />
                    </div>
                    <div className="form-row" style={{ gap: '12px' }}>
                      <div className="form-field">
                        <label>New Password *</label>
                        <input type="password" required value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} placeholder="At least 8 characters" />
                      </div>
                      <div className="form-field">
                        <label>Confirm New Password *</label>
                        <input type="password" required value={pwForm.confirm_password} onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })} placeholder="Re-enter new password" />
                      </div>
                    </div>
                    <button type="submit" className="primary-button" style={{ marginTop: '8px' }} disabled={pwSaving}>
                      {pwSaving ? 'Saving...' : 'Update Password'}
                    </button>
                  </form>
                </div>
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
                    {/* CV */}
                    <div className={`doc-upload-card ${documentsStatus?.has_cv ? 'ready' : ''}`}>
                      <div>
                        <div className="doc-card-top">
                          <strong style={{ fontSize: '13.5px', color: '#ffffff' }}>📋 {t('cand.reqCvItem')}</strong>
                          <span className={`doc-status-pill ${documentsStatus?.has_cv ? 'ready' : 'missing'}`}>
                            {documentsStatus?.has_cv ? t('cand.docReadyLabel') : t('cand.docPendingLabel')}
                          </span>
                        </div>
                        <p className="doc-filename" style={{ marginTop: '8px', color: '#ffffff' }}>
                          {documentsStatus?.cv_document
                            ? t('cand.docStatusUploaded', { name: documentsStatus.cv_document.file_name })
                            : t('cand.docStatusMissing')}
                        </p>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                        <label className="doc-upload-btn">
                          {docUploading === 'cv' ? t('cand.uploadingDoc') : 'Upload'}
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
                          <>
                            <button
                              type="button"
                              onClick={() => viewAuthenticatedFile(`/candidate/documents/${documentsStatus.cv_document.document_id}/download/`, documentsStatus.cv_document.file_name)}
                              className="btn-sm btn-accept"
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              👁 Open
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadAuthenticatedFile(`/candidate/documents/${documentsStatus.cv_document.document_id}/download/`, documentsStatus.cv_document.file_name)}
                              className="btn-sm secondary"
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              ↓ Download
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDocumentDelete(documentsStatus.cv_document.document_id)}
                              className="btn-sm btn-reject"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Recommendation Letter */}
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
                            : documentsStatus?.recommendation_document?.source === 'coordinator_chat'
                              ? `From coordinator: ${documentsStatus.recommendation_document.file_name}`
                              : t('cand.docStatusMissing')}
                        </p>

                        {/* Open / Download / Delete for coordinator-issued letter */}
                        {documentsStatus?.recommendation_document?.source === 'coordinator_chat' && (
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px', alignItems: 'center' }}>
                            <span style={{ fontSize: '11px', color: '#86EFAC' }}>✓ Issued by coordinator</span>
                            <button
                              type="button"
                              onClick={() => viewAuthenticatedFile(`/recommendation-chat/attachments/${documentsStatus.recommendation_document.message_id}/download/`, documentsStatus.recommendation_document.file_name)}
                              className="btn-sm btn-accept"
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              👁 Open
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadAuthenticatedFile(`/recommendation-chat/attachments/${documentsStatus.recommendation_document.message_id}/download/`, documentsStatus.recommendation_document.file_name)}
                              className="btn-sm secondary"
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              ↓ Download
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!chatThread?.thread_id) return
                                setDocMsg('')
                                try {
                                  await api.delete(`/recommendation-chat/threads/${chatThread.thread_id}/messages/${documentsStatus.recommendation_document.message_id}/`)
                                  const docRes = await api.get('/candidate/documents/')
                                  setDocumentsStatus(docRes.data)
                                  setDocMsg('Coordinator letter removed.')
                                } catch (err) {
                                  setDocMsg(err.response?.data?.error || err.message || 'Failed to delete letter.')
                                }
                              }}
                              className="btn-sm btn-reject"
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              🗑 Delete
                            </button>
                          </div>
                        )}

                        {letterRequestMsg && (
                          <p style={{ marginTop: '8px', fontSize: '11.5px', color: letterRequestMsg.startsWith('Request sent') ? '#86EFAC' : '#FF8A80' }}>
                            {letterRequestMsg}
                          </p>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                        <label className="doc-upload-btn">
                          {docUploading === 'recommendation_letter' ? t('cand.uploadingDoc') : 'Upload'}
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

                        {documentsStatus?.recommendation_document && documentsStatus.recommendation_document.source !== 'coordinator_chat' && (
                          <>
                            <button
                              type="button"
                              onClick={() => viewAuthenticatedFile(`/candidate/documents/${documentsStatus.recommendation_document.document_id}/download/`, documentsStatus.recommendation_document.file_name)}
                              className="btn-sm btn-accept"
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              👁 Open
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadAuthenticatedFile(`/candidate/documents/${documentsStatus.recommendation_document.document_id}/download/`, documentsStatus.recommendation_document.file_name)}
                              className="btn-sm secondary"
                              style={{ fontSize: '11px', padding: '4px 10px' }}
                            >
                              ↓ Download
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDocumentDelete(documentsStatus.recommendation_document.document_id)}
                              className="btn-sm btn-reject"
                            >
                              Delete
                            </button>
                          </>
                        )}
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
                      </div>
                    </div>

                    {/* Degree Certificate — graduate interns only (not university students of any type) */}
                    {profile?.category !== 'University Student' && profile?.category_id !== 4 && profile?.category_id !== 1 && (
                      <div className={`doc-upload-card ${documentsStatus?.has_degree_certificate ? 'ready' : ''}`}>
                        <div>
                          <div className="doc-card-top">
                            <strong style={{ fontSize: '13.5px', color: '#ffffff' }}>🎓 Degree Certificate</strong>
                            <span className={`doc-status-pill ${documentsStatus?.has_degree_certificate ? 'ready' : 'missing'}`}>
                              {documentsStatus?.has_degree_certificate ? 'Ready' : 'Pending'}
                            </span>
                          </div>
                          <p className="doc-filename" style={{ marginTop: '8px', color: '#ffffff' }}>
                            {documentsStatus?.degree_certificate
                              ? `Uploaded: ${documentsStatus.degree_certificate.file_name}`
                              : 'Upload your degree certificate to verify graduate status'}
                          </p>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                          <label className="doc-upload-btn">
                            {docUploading === 'degree_certificate' ? 'Uploading...' : 'Upload'}
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                              style={{ display: 'none' }}
                              disabled={Boolean(docUploading)}
                              onChange={(e) => {
                                if (e.target.files?.[0]) handleDocumentUpload('degree_certificate', e.target.files[0])
                              }}
                            />
                          </label>
                          {documentsStatus?.degree_certificate && (
                            <>
                              <button
                                type="button"
                                onClick={() => viewAuthenticatedFile(`/candidate/documents/${documentsStatus.degree_certificate.document_id}/download/`, documentsStatus.degree_certificate.file_name)}
                                className="btn-sm btn-accept"
                                style={{ fontSize: '11px', padding: '4px 10px' }}
                              >
                                👁 Open
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadAuthenticatedFile(`/candidate/documents/${documentsStatus.degree_certificate.document_id}/download/`, documentsStatus.degree_certificate.file_name)}
                                className="btn-sm secondary"
                                style={{ fontSize: '11px', padding: '4px 10px' }}
                              >
                                ↓ Download
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDocumentDelete(documentsStatus.degree_certificate.document_id)}
                                className="btn-sm btn-reject"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
            </div>
          </section>
        )}

        {/* Tab 5: Certificates */}
        {activeTab === 'certificates' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>My Certificates</h2>
                <p className="section-desc">Certificates issued by companies for completed internships.</p>
              </div>
            </div>
            <CertificatesTab applicantId={profile?.applicant_id} />
          </section>
        )}

        </>
        )}
      </DashboardShell>

      {/* Offer Confirmation Modal */}
      {offerToConfirm && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '480px' }}>
            <h3 style={{ marginBottom: '4px' }}>📋 Offer Details</h3>
            <p className="modal-sub" style={{ marginBottom: '16px' }}>Review the offer details before accepting.</p>

            <div style={{ background: '#1E1917', border: '1px solid #4A392C', borderRadius: '10px', padding: '16px', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              {offerToConfirm.offer_date && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#8A7A6E' }}>Offer Date</span>
                  <strong style={{ color: '#ffffff' }}>{offerToConfirm.offer_date}</strong>
                </div>
              )}
              {offerToConfirm.response_deadline && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#8A7A6E' }}>Respond By</span>
                  <strong style={{ color: '#FFB877' }}>{offerToConfirm.response_deadline}</strong>
                </div>
              )}
              {offerToConfirm.interview_date && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#8A7A6E' }}>Interview Date</span>
                  <strong style={{ color: '#ffffff' }}>{offerToConfirm.interview_date}</strong>
                </div>
              )}
              {offerToConfirm.interview_time && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#8A7A6E' }}>Interview Time</span>
                  <strong style={{ color: '#ffffff' }}>{offerToConfirm.interview_time}</strong>
                </div>
              )}
              {offerToConfirm.interview_location && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#8A7A6E' }}>Interview Location</span>
                  <strong style={{ color: '#ffffff' }}>{offerToConfirm.interview_location}</strong>
                </div>
              )}
              {offerToConfirm.offer_message && (
                <div style={{ borderTop: '1px solid #3A302B', paddingTop: '10px', marginTop: '4px' }}>
                  <span style={{ color: '#8A7A6E', display: 'block', marginBottom: '4px' }}>Message</span>
                  <em style={{ color: '#D8C8BB', fontSize: '12.5px', lineHeight: 1.5 }}>{offerToConfirm.offer_message}</em>
                </div>
              )}
            </div>

            <div className="modal-buttons">
              <button
                type="button"
                onClick={() => setOfferToConfirm(null)}
                className="btn-cancel"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  handleOfferResponse(offerToConfirm.offer_id, 'accepted')
                  setOfferToConfirm(null)
                }}
                className="btn-confirm"
              >
                ✓ Confirm & Accept Offer
              </button>
            </div>
          </div>
        </div>
      )}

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
