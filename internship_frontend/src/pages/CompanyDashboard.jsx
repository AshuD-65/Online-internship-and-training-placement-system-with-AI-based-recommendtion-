import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
import api from '../api/client'
import FreeDateInput from '../components/FreeDateInput'
import LocationPicker from '../components/LocationPicker'
import { useLanguage } from '../context/LanguageContext'
import { useAuth } from '../context/AuthContext'
import { downloadAuthenticatedFile, viewAuthenticatedFile } from '../utils/downloadFile'

export default function CompanyDashboard() {
  const { t, translateRole, translateStatus, translateUniversity, translateDepartment } = useLanguage()
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('internships')
  const [loading, setLoading] = useState(true)
  const [companyProfile, setCompanyProfile] = useState(null)
  const [logoUploading, setLogoUploading] = useState(false)

  const [internships, setInternships] = useState([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingInternship, setEditingInternship] = useState(null)
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    requirements: '',
    skills: [],
    city: '',
    subcity: '',
    internship_type: 'on-site',
    application_deadline: '',
    start_date: '',
    end_date: '',
    available_positions: 1,
    accepts_non_academic: true,
    requires_recommendation_letter: true,
    requires_cv: true,
    min_cgpa: '',
  })
  const [skillInput, setSkillInput] = useState('')

  const [applications, setApplications] = useState([])
  const [showOfferModal, setShowOfferModal] = useState(null)
  const [offerForm, setOfferForm] = useState({
    interview_date: '',
    interview_time: '',
    interview_city: '',
    interview_subcity: '',
    offer_message: '',
  })

  const [placements, setPlacements] = useState([])
  const [advisors, setAdvisors] = useState([])
  const [selectedPlacementForAdvisor, setSelectedPlacementForAdvisor] = useState(null)
  const [selectedAdvisorId, setSelectedAdvisorId] = useState('')

  const [actionPlacement, setActionPlacement] = useState(null)
  const [actionDate, setActionDate] = useState(new Date().toISOString().split('T')[0])
  const [certForm, setCertForm] = useState({ certificate_number: '', file: null })

  const [feedbackMsg, setFeedbackMsg] = useState('')
  const [advisorForm, setAdvisorForm] = useState({ first_name: '', last_name: '', email: '', phone_number: '', specialization: '' })
  const [advisorFeedback, setAdvisorFeedback] = useState('')
  const [showRegisterForm, setShowRegisterForm] = useState(false)
  const registerFormRef = React.useRef(null)
  const [rejectionError, setRejectionError] = useState(null)

  // Advisor detail view
  const [selectedAdvisor, setSelectedAdvisor] = useState(null)

  // Certificate tab
  const [certIssueForm, setCertIssueForm] = useState({ placement_id: '', certificate_number: '', issue_date: new Date().toISOString().split('T')[0], file: null })
  const [certFeedback, setCertFeedback] = useState('')
  const [certIssuing, setCertIssuing] = useState(false)

  // Profile tab state
  const ETHIOPIAN_STATES = [
    'Addis Ababa','Afar','Amhara','Benishangul-Gumuz','Central Ethiopia',
    'Dire Dawa','Gambela','Harari','Oromia','Sidama',
    'South Ethiopia','South West Ethiopia','Somali','Tigray',
  ]
  const ETHIOPIAN_CITIES_BY_STATE = {
    'Addis Ababa': ['Addis Ketema','Akaky Kaliti','Arada','Bole','Gullele','Kirkos','Kolfe Keranio','Lemi Kura','Lideta','Nifas Silk-Lafto','Yeka'],
    Afar: ['Asaita','Awash','Abala','Dubti','Logiya','Mille','Samara','Semera'],
    Amhara: ['Bahir Dar','Debark','Debre Birhan','Debre Markos','Dessie','Gondar','Kombolcha','Woldia'],
    'Benishangul-Gumuz': ['Assosa','Bambasi','Gilgel Beles','Metekel'],
    'Central Ethiopia': ['Hosaena','Durame','Wolkite','Alaba','Butajira'],
    'Dire Dawa': ['Dire Dawa','Dechatu','Gende Koricha','Sabian'],
    Gambela: ['Gambela','Itang','Pugnido'],
    Harari: ['Harar','Aweday','Dire Teyara'],
    Oromia: ['Adama','Arsi Negele','Assela','Bishoftu','Burayu','Chiro','Gimbi','Jimma','Nekemte','Shashamane','Woliso'],
    Sidama: ['Hawassa','Bensa','Dilla','Yirgalem'],
    'South Ethiopia': ['Arba Minch','Sodo','Boditi','Jinka','Wolaita Sodo'],
    'South West Ethiopia': ['Mizan Aman','Tepi','Bonga','Masha'],
    Somali: ['Jijiga','Degehabur','Dollo Ado','Gode','Kabridahar','Kelafo'],
    Tigray: ['Mekelle','Adigrat','Axum','Shire','Humera','Adwa'],
  }
  const [profileForm, setProfileForm] = useState({
    organization_name: '', email: '', phone: '', website: '',
    state: '', city: '', tin_number: '', description: '',
  })
  const [profileMsg, setProfileMsg] = useState('')
  const [logoMsg, setLogoMsg] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  // Password change state
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [pwMsg, setPwMsg] = useState('')
  const [pwSaving, setPwSaving] = useState(false)

  useEffect(() => {
    loadCompanyData()
  }, [])

  const loadCompanyData = async () => {
    setLoading(true)
    try {
      const [intRes, appRes, plRes, advRes, profileRes] = await Promise.allSettled([
        api.get('/company/internships/'),
        api.get('/company/applications/'),
        api.get('/company/placements/'),
        api.get('/company/advisors/'),
        api.get('/company/profile/'),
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
          rejectedResult.reason.response.data.error || t('comp.rejectedDefault')
        )
        setLoading(false)
        return
      }

      if (intRes.status === 'fulfilled') setInternships(intRes.value.data.internships || intRes.value.data || [])
      if (appRes.status === 'fulfilled') setApplications(appRes.value.data.applications || appRes.value.data || [])
      if (plRes.status === 'fulfilled') setPlacements(plRes.value.data.placements || plRes.value.data || [])
      if (advRes.status === 'fulfilled') setAdvisors(advRes.value.data.advisors || advRes.value.data || [])
      if (profileRes.status === 'fulfilled') {
        setCompanyProfile(profileRes.value.data)
        const p = profileRes.value.data
        setProfileForm({
          organization_name: p.organization_name || '',
          email: p.email || '',
          phone: p.phone || '',
          website: p.website || '',
          state: p.state || '',
          city: p.city || '',
          tin_number: p.tin_number || '',
          description: p.description || '',
        })
      }
    } catch (err) {
      console.error('Failed to load company portal data', err)
    } finally {
      setLoading(false)
    }
  }

  const resetCreateForm = () => {
    setEditingInternship(null)
    setFeedbackMsg('')
    setSkillInput('')
    setCreateForm({
      title: '',
      description: '',
      requirements: '',
      skills: [],
      city: '',
      subcity: '',
      internship_type: 'on-site',
      application_deadline: '',
      start_date: '',
      end_date: '',
      available_positions: 1,
      accepts_non_academic: true,
      requires_recommendation_letter: true,
      requires_cv: true,
      min_cgpa: '',
    })
  }

  const handleCreateInternship = async (e) => {
    e.preventDefault()
    setFeedbackMsg('')

    if (!createForm.city) {
      setFeedbackMsg('Please select a city.')
      return
    }
    if (createForm.skills.length === 0) {
      setFeedbackMsg('Please add at least one required skill.')
      return
    }
    if (!createForm.description.trim()) {
      setFeedbackMsg('Role description is required.')
      return
    }
    if (!createForm.application_deadline) {
      setFeedbackMsg('Application deadline is required.')
      return
    }
    const today = new Date().toISOString().split('T')[0]
    if (createForm.application_deadline < today) {
      setFeedbackMsg('Application deadline cannot be in the past.')
      return
    }

    const locationStr = createForm.subcity
      ? `${createForm.city} - ${createForm.subcity}`
      : createForm.city

    const requirementsStr = createForm.skills.join(', ')

    const payload = {
      title: createForm.title.trim(),
      description: createForm.description.trim(),
      requirements: requirementsStr || null,
      location: locationStr,
      internship_type: (createForm.internship_type || 'on-site').toLowerCase(),
      available_positions: Number(createForm.available_positions) || 1,
      application_deadline: createForm.application_deadline,
      start_date: createForm.start_date || null,
      end_date: createForm.end_date || null,
      accepts_non_academic: true,
      requires_recommendation_letter: false,
      requires_cv: true,
      min_cgpa: createForm.min_cgpa ? Number(createForm.min_cgpa) : null,
    }

    if (payload.start_date && payload.end_date && payload.end_date < payload.start_date) {
      setFeedbackMsg(t('comp.errEndBeforeStart'))
      return
    }

    if (payload.start_date && payload.end_date) {
      const start = new Date(payload.start_date)
      const end = new Date(payload.end_date)
      const minEnd = new Date(start)
      minEnd.setMonth(minEnd.getMonth() + 1)
      if (end < minEnd) {
        setFeedbackMsg('The internship must last at least 1 month. Please adjust the start or end date.')
        return
      }
    }

    if (payload.application_deadline && payload.start_date && payload.application_deadline > payload.start_date) {
      setFeedbackMsg(t('comp.errDeadlineAfterStart'))
      return
    }

    try {
      if (editingInternship) {
        await api.patch(`/company/internships/${editingInternship.internship_id}/update/`, payload)
        setFeedbackMsg('Internship updated successfully.')
      } else {
        await api.post('/company/internships/create/', payload)
        setFeedbackMsg(t('comp.internshipCreated'))
      }
      setShowCreateModal(false)
      resetCreateForm()
      loadCompanyData()
    } catch (err) {
      const data = err.response?.data
      let errorMsg = t('comp.internshipCreateFail')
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

  const handleInternshipStatus = async (internshipId, newStatus) => {
    try {
      await api.patch(`/company/internships/${internshipId}/status/`, { status: newStatus })
      loadCompanyData()
    } catch (err) {
      setFeedbackMsg(t('comp.statusUpdateFail', { detail: err.response?.data?.error || err.message }))
    }
  }

  const handleCompanyLogoUpload = async (file) => {
    if (!file) return
    setLogoUploading(true)
    setLogoMsg('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.post('/profile/picture/', formData)
      setCompanyProfile((prev) => ({ ...(prev || {}), logo: res.data?.profile_picture }))
      setLogoMsg('Logo updated successfully.')
    } catch (err) {
      setLogoMsg(err.response?.data?.error || 'Failed to upload company logo.')
    } finally {
      setLogoUploading(false)
    }
  }

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setProfileMsg('')

    // Company name
    if (!profileForm.organization_name.trim()) {
      setProfileMsg('Company name is required.')
      return
    }
    if (profileForm.organization_name.trim().length < 2) {
      setProfileMsg('Company name must be at least 2 characters.')
      return
    }

    // Email
    if (!profileForm.email.trim()) {
      setProfileMsg('Email address is required.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileForm.email.trim())) {
      setProfileMsg('Email address is not valid (e.g. name@company.com).')
      return
    }

    // Phone
    if (!profileForm.phone.trim()) {
      setProfileMsg('Phone number is required.')
      return
    }
    if (/[a-zA-Z]/.test(profileForm.phone.trim())) {
      setProfileMsg('Phone number must contain digits only — no letters allowed.')
      return
    }
    if (!/^\+?\d{9,15}$/.test(profileForm.phone.trim().replace(/\s/g, ''))) {
      setProfileMsg('Phone number must be 9–15 digits (optionally starting with +).')
      return
    }

    // Location
    if (!profileForm.state) {
      setProfileMsg('Please select a state / region.')
      return
    }
    if (!profileForm.city) {
      setProfileMsg('Please select a city.')
      return
    }

    // TIN
    if (profileForm.tin_number.trim()) {
      if (!/^\d+$/.test(profileForm.tin_number.trim())) {
        setProfileMsg('TIN number must contain digits only.')
        return
      }
      if (profileForm.tin_number.trim().length !== 10) {
        setProfileMsg(`TIN number must be exactly 10 digits (you entered ${profileForm.tin_number.trim().length}).`)
        return
      }
    }

    // Website
    if (profileForm.website.trim() && !/^https?:\/\/.+/.test(profileForm.website.trim())) {
      setProfileMsg('Website must start with http:// or https://')
      return
    }

    setProfileSaving(true)
    try {
      const res = await api.patch('/company/profile/', {
        organization_name: profileForm.organization_name.trim(),
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
        website: profileForm.website.trim() || '',
        state: profileForm.state,
        city: profileForm.city,
        tin_number: profileForm.tin_number.trim() || '',
        description: profileForm.description.trim() || '',
      })
      setCompanyProfile(res.data)
      setProfileMsg('Profile updated successfully.')
    } catch (err) {
      const errData = err.response?.data
      // Show specific field errors from backend (e.g. duplicate TIN)
      if (errData && typeof errData === 'object') {
        const firstKey = Object.keys(errData)[0]
        const val = errData[firstKey]
        setProfileMsg(`${firstKey}: ${Array.isArray(val) ? val[0] : val}`)
      } else {
        setProfileMsg(errData?.error || 'Failed to update profile. Please try again.')
      }
    } finally {
      setProfileSaving(false)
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

  const handleEditInternship = (internship) => {
    setEditingInternship(internship)
    setFeedbackMsg('')
    setSkillInput('')
    const description = (internship.description || '')
      .replace(/^\[(?:Paid|Unpaid) Internship\]\s*/, '')
    // Parse existing location "City - Subcity" or just "City"
    const locParts = (internship.location || '').split(' - ')
    const editCity = locParts[0] || ''
    const editSubcity = locParts[1] || ''
    setCreateForm({
      title: internship.title || '',
      description,
      requirements: internship.requirements || '',
      skills: [],
      city: editCity,
      subcity: editSubcity,
      internship_type: internship.internship_type || 'on-site',
      application_deadline: internship.application_deadline || '',
      start_date: internship.start_date || '',
      end_date: internship.end_date || '',
      available_positions: internship.available_positions || 1,
      accepts_non_academic: true,
      requires_recommendation_letter: false,
      requires_cv: true,
      min_cgpa: internship.min_cgpa || '',
    })
    setShowCreateModal(true)
  }

  const handleDeleteInternship = async (internship) => {
    try {
      await api.delete(`/company/internships/${internship.internship_id}/delete/`)
      await loadCompanyData()
    } catch (err) {
      setFeedbackMsg(err.response?.data?.error || 'Failed to delete internship.')
    }
  }

  const handleApplicationStatus = async (applicationId, newStatus) => {
    try {
      await api.patch(`/company/applications/${applicationId}/status/`, { status: newStatus })
      loadCompanyData()
    } catch (err) {
      setFeedbackMsg(t('comp.appUpdateFail', { detail: err.response?.data?.error || err.message }))
    }
  }

  const handleCreateOffer = async (e) => {
    e.preventDefault()
    if (!showOfferModal) return
    const today = new Date().toISOString().split('T')[0]
    if (!offerForm.interview_date) {
      setFeedbackMsg('Interview date is required.')
      return
    }
    if (!offerForm.interview_time.trim()) {
      setFeedbackMsg('Interview time is required.')
      return
    }
    if (!offerForm.interview_city) {
      setFeedbackMsg('Interview city is required.')
      return
    }
    if (!offerForm.interview_subcity.trim()) {
      setFeedbackMsg('Interview sub-city is required.')
      return
    }
    if (!offerForm.offer_message.trim()) {
      setFeedbackMsg('Offer message is required.')
      return
    }
    const locationStr = `${offerForm.interview_city} - ${offerForm.interview_subcity.trim()}`
    try {
      await api.post('/company/offers/create/', {
        application_id: showOfferModal.application_id,
        offer_date: today,
        response_deadline: null,
        interview_date: offerForm.interview_date,
        interview_time: offerForm.interview_time.trim(),
        interview_location: locationStr,
        offer_message: offerForm.offer_message.trim(),
      })
      setFeedbackMsg(t('comp.offerSent'))
      setShowOfferModal(null)
      setOfferForm({ interview_date: '', interview_time: '', interview_city: '', interview_subcity: '', offer_message: '' })
      loadCompanyData()
    } catch (err) {
      setFeedbackMsg(t('comp.offerFail', { detail: err.response?.data?.error || err.message }))
    }
  }

  const handleAssignAdvisor = async (e) => {
    e.preventDefault()
    if (!selectedPlacementForAdvisor || !selectedAdvisorId) return
    try {
      await api.post('/company/advisors/assign/', {
        placement_id: selectedPlacementForAdvisor.placement_id,
        advisor_id: Number(selectedAdvisorId),
      })
      setAdvisorFeedback(t('comp.advisorAssigned'))
      setSelectedPlacementForAdvisor(null)
      setSelectedAdvisorId('')
      loadCompanyData()
    } catch (err) {
      setAdvisorFeedback(t('comp.advisorAssignFail', { detail: err.response?.data?.error || err.message }))
    }
  }

  const handleDeleteAdvisor = async (advisor) => {
    try {
      await api.delete(`/company/advisors/${advisor.advisor_id}/delete/`)
      setAdvisorFeedback('Company advisor deleted successfully.')
      setSelectedAdvisor(null)
      await loadCompanyData()
    } catch (err) {
      setAdvisorFeedback(err.response?.data?.error || 'Failed to delete the company advisor.')
    }
  }

  const handleIssueCertificate = async (e) => {
    e.preventDefault()
    setCertFeedback('')
    if (!certIssueForm.placement_id) { setCertFeedback('Please select a candidate.'); return }
    if (!certIssueForm.certificate_number.trim()) { setCertFeedback('Certificate number is required.'); return }
    if (!certIssueForm.file) { setCertFeedback('Please upload a certificate PDF file.'); return }
    if (!certIssueForm.issue_date) { setCertFeedback('Issue date is required.'); return }
    setCertIssuing(true)
    try {
      const fd = new FormData()
      fd.append('placement_id', certIssueForm.placement_id)
      fd.append('certificate_number', certIssueForm.certificate_number.trim())
      fd.append('issue_date', certIssueForm.issue_date)
      fd.append('certificate_file', certIssueForm.file)
      await api.post('/certificates/create/', fd)
      setCertFeedback('Certificate issued successfully. The candidate can now view it in their dashboard.')
      setCertIssueForm({ placement_id: '', certificate_number: '', issue_date: new Date().toISOString().split('T')[0], file: null })
      loadCompanyData()
    } catch (err) {
      const d = err.response?.data
      setCertFeedback(typeof d === 'object' ? (d.error || JSON.stringify(d)) : 'Failed to issue certificate.')
    } finally {
      setCertIssuing(false)
    }
  }

  const handleRegisterAdvisor = async (e) => {
    e.preventDefault()
    setAdvisorFeedback('')

    // Validate names — letters only
    if (!advisorForm.first_name.trim()) { setAdvisorFeedback('First name is required.'); return }
    if (!/^[a-zA-Z\u00C0-\u017E\s'-]{2,}$/.test(advisorForm.first_name.trim())) { setAdvisorFeedback('First name must contain letters only (min 2 characters).'); return }
    if (!advisorForm.last_name.trim()) { setAdvisorFeedback('Last name is required.'); return }
    if (!/^[a-zA-Z\u00C0-\u017E\s'-]{2,}$/.test(advisorForm.last_name.trim())) { setAdvisorFeedback('Last name must contain letters only (min 2 characters).'); return }

    // Validate phone — digits only, 9–15 digits
    if (!advisorForm.phone_number.trim()) { setAdvisorFeedback('Phone number is required.'); return }
    if (/[a-zA-Z]/.test(advisorForm.phone_number.trim())) { setAdvisorFeedback('Phone number must contain digits only — no letters.'); return }
    if (!/^\+?\d{9,15}$/.test(advisorForm.phone_number.trim().replace(/\s/g, ''))) { setAdvisorFeedback('Phone number must be 9–15 digits (optionally starting with +).'); return }

    // Validate specialization
    if (!advisorForm.specialization.trim()) { setAdvisorFeedback('Specialization is required.'); return }
    if (advisorForm.specialization.trim().length < 3) { setAdvisorFeedback('Specialization must be at least 3 characters.'); return }

    try {
      await api.post('/company/advisors/register/', advisorForm)
      setAdvisorForm({ first_name: '', last_name: '', email: '', phone_number: '', specialization: '' })
      setAdvisorFeedback(t('comp.advisorRegistered'))
      setShowRegisterForm(false)
      await loadCompanyData()
    } catch (err) {
      setAdvisorFeedback(err.response?.data?.error || t('comp.advisorFailed'))
    }
  }

  const handlePlacementAction = async (e) => {
    e.preventDefault()
    if (!actionPlacement) return
    const { type, placement } = actionPlacement

    try {
      if (type === 'activate') {
        await api.patch(`/company/placements/${placement.placement_id}/activate/`, {
          actual_start_date: actionDate,
        })
        setFeedbackMsg(t('comp.placementActivated'))
      } else if (type === 'complete') {
        await api.patch(`/company/placements/${placement.placement_id}/complete/`, {
          actual_end_date: actionDate,
        })
        setFeedbackMsg(t('comp.placementCompleted'))
      } else if (type === 'cert') {
        if (!certForm.file) {
          setFeedbackMsg(t('comp.selectPdfAlert'))
          return
        }
        const fd = new FormData()
        fd.append('placement_id', placement.placement_id)
        fd.append('certificate_number', certForm.certificate_number)
        fd.append('certificate_file', certForm.file)

        await api.post('/certificates/create/', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        setFeedbackMsg(t('comp.certIssued'))
      }

      setActionPlacement(null)
      loadCompanyData()
    } catch (err) {
      setFeedbackMsg(t('comp.actionFailed', { detail: err.response?.data?.error || err.message }))
    }
  }

  if (rejectionError) {
    return (
      <div className="dashboard-layout">
        <Navbar />
        <div className="dashboard-content" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '65vh' }}>
          <div style={{ maxWidth: '600px', width: '100%', background: '#1E1917', border: '1px solid #FF8A80', borderRadius: '12px', padding: '36px', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.4)' }}>
            <div style={{ fontSize: '52px', marginBottom: '16px' }}>🚫</div>
            <h2 style={{ color: '#FF8A80', marginBottom: '12px', fontSize: '24px' }}>{t('comp.rejectedTitle')}</h2>
            <p style={{ color: '#ffffff', lineHeight: '1.6', marginBottom: '20px', fontSize: '15px' }}>
              {rejectionError}
            </p>
            <p style={{ color: '#ffffff', fontSize: '13px', marginBottom: '28px' }}>
              {t('comp.rejectedSub')}
            </p>
            <div style={{ display: 'flex', gap: '14px', justifyContent: 'center' }}>
              <Link to="/" style={{ padding: '10px 24px', borderRadius: '8px', background: '#2E231D', color: '#ffffff', textDecoration: 'none', border: '1px solid #3A302B', fontWeight: 500 }}>
                {t('common.returnHome')}
              </Link>
              <button
                onClick={() => {
                  localStorage.removeItem('access')
                  localStorage.removeItem('refresh')
                  localStorage.removeItem('user')
                  window.location.href = '/'
                }}
                style={{ padding: '10px 24px', borderRadius: '8px', background: '#B91C1C', color: '#ffffff', border: 'none', cursor: 'pointer', fontWeight: 600 }}
              >
                {t('nav.signOut')}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const companyPendingCount = applications.filter((a) => ['pending', 'coordinator_approved', 'under_review'].includes(a.status)).length
  const companyApprovedCount = applications.filter((a) => ['shortlisted', 'offered'].includes(a.status)).length

  const navItems = [
    {
      id: 'profile',
      icon: '👤',
      label: 'Profile',
    },
    {
      id: 'internships',
      icon: '🏢',
      label: formatNavLabel(t('comp.tabInternships', { count: internships.length })),
      badge: internships.length,
    },
    {
      id: 'applications',
      icon: '👥',
      label: formatNavLabel(t('comp.tabApplications', { count: applications.length })),
      badge: applications.length,
    },
    {
      id: 'placements',
      icon: '🎓',
      label: formatNavLabel(t('comp.tabPlacements', { count: placements.length })),
      badge: placements.length,
    },
    {
      id: 'advisors',
      icon: '👔',
      label: formatNavLabel(t('comp.tabAdvisors', { count: advisors.length })),
      badge: advisors.length,
    },
    {
      id: 'certificates',
      icon: '🏅',
      label: 'Certificates',
      badge: placements.filter(pl => pl.status === 'completed').length,
    },
  ]

  return (
    <>
      <DashboardShell
        avatarSrc={companyProfile?.logo || null}
        avatarInitials="CO"
        sidebarName={companyProfile?.organization_name || t('comp.title')}
        sidebarSub={t('comp.badge')}
        navItems={navItems}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        heroBadge={t('comp.badge')}
        heroTitle={t('comp.title')}
        heroSub={t('comp.subtitle')}
        heroActions={(() => {
          const companyDisplayName = companyProfile?.organization_name || user?.email || ''
          const companyFacts = [
            companyProfile?.email || user?.email || '',
            companyProfile?.phone || '',
            [companyProfile?.city, companyProfile?.state].filter(Boolean).join(' · ') || companyProfile?.address || '',
            companyProfile?.website || '',
          ].filter(Boolean)
          return (
            <div className="dash-chat-user-wrap">
              <div className="dash-chat-user">
                <strong>{companyDisplayName}</strong>
                {companyFacts.length > 0 && <span>{companyFacts.join(' · ')}</span>}
              </div>
            </div>
          )
        })()}
        kpis={[
          { label: t('comp.statPostings'), value: internships.length, accent: true },
          { label: t('comp.statApprovedApps'), value: companyApprovedCount },
          { label: t('comp.statPendingApps'), value: companyPendingCount },
        ]}
      >

        {/* Tab: Profile */}
        {activeTab === 'profile' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ marginBottom: '20px' }}>
              <div>
                <h2>Company Profile</h2>
                <p className="section-desc">Update your company information and logo.</p>
              </div>
            </div>

            <div className="profile-view-grid">
              {/* Logo card */}
              <div className="profile-photo-card">
                <div className="profile-photo-frame" style={{ borderRadius: '14px', overflow: 'hidden' }}>
                  {companyProfile?.logo
                    ? <img src={companyProfile.logo} alt="Company logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <span style={{ fontSize: '36px', fontWeight: 800 }}>{(companyProfile?.organization_name || 'C').slice(0, 1).toUpperCase()}</span>
                  }
                </div>
                <div className="profile-photo-meta">
                  <h3>{companyProfile?.organization_name || 'Company'}</h3>
                  <p>{companyProfile?.email}</p>
                </div>
                <div className="profile-photo-actions">
                  <label className="doc-upload-btn">
                    {logoUploading ? 'Uploading...' : companyProfile?.logo ? 'Change Logo' : 'Add Logo'}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.gif"
                      style={{ display: 'none' }}
                      disabled={logoUploading}
                      onChange={(e) => {
                        if (e.target.files?.[0]) handleCompanyLogoUpload(e.target.files[0])
                        e.target.value = ''
                      }}
                    />
                  </label>
                </div>
                {logoMsg && <div className="feedback-banner" style={{ width: '100%', marginTop: '8px', marginBottom: 0, fontSize: '12px' }}>{logoMsg}</div>}
                <div className="profile-meta-pills">
                  <div className="profile-meta-pill">
                    <small>State</small>
                    <strong>{companyProfile?.state || '—'}</strong>
                  </div>
                  <div className="profile-meta-pill">
                    <small>City</small>
                    <strong>{companyProfile?.city || '—'}</strong>
                  </div>
                </div>
              </div>

              {/* Edit form */}
              <div className="dash-card">
                <div className="dash-card-head">
                  <div className="dash-card-title-row">
                    <span className="dash-card-icon">🏢</span>
                    <div>
                      <h3>Company Information</h3>
                      <p className="dash-sub">Edit your company details below</p>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleProfileSave} className="dash-form" style={{ marginTop: 0 }}>
                  <div className="form-field">
                    <label>Company Name *</label>
                    <input
                      type="text"
                      value={profileForm.organization_name}
                      onChange={(e) => setProfileForm({ ...profileForm, organization_name: e.target.value })}
                      required
                      maxLength={255}
                      style={{ maxWidth: '400px' }}
                    />
                  </div>

                  <div className="form-row" style={{ gap: '12px' }}>
                    <div className="form-field">
                      <label>Email Address *</label>
                      <input
                        type="email"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label>Phone Number *</label>
                      <input
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        placeholder="e.g. 0911234567"
                        required
                        maxLength={15}
                      />
                    </div>
                  </div>

                  <div className="form-field">
                    <label>Website</label>
                    <input
                      type="url"
                      value={profileForm.website}
                      onChange={(e) => setProfileForm({ ...profileForm, website: e.target.value })}
                      placeholder="https://example.com"
                      style={{ maxWidth: '400px' }}
                    />
                  </div>

                  <div className="form-row" style={{ gap: '12px' }}>
                    <div className="form-field">
                      <label>State / Region *</label>
                      <select
                        value={profileForm.state}
                        onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value, city: '' })}
                        required
                      >
                        <option value="">Select state / region</option>
                        {ETHIOPIAN_STATES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label>City *</label>
                      <select
                        value={profileForm.city}
                        onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                        required
                        disabled={!profileForm.state}
                      >
                        <option value="">Select city</option>
                        {(ETHIOPIAN_CITIES_BY_STATE[profileForm.state] || []).map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-field">
                    <label>TIN Number</label>
                    <input
                      type="text"
                      value={profileForm.tin_number}
                      onChange={(e) => setProfileForm({ ...profileForm, tin_number: e.target.value.replace(/\D/g, '') })}
                      placeholder="10-digit TIN number"
                      maxLength={10}
                      style={{ maxWidth: '220px' }}
                    />
                  </div>

                  <div className="form-field">
                    <label>Description</label>
                    <textarea
                      rows={4}
                      value={profileForm.description}
                      onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
                      placeholder="Brief description of your company..."
                      maxLength={2000}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                    <button type="submit" className="btn-confirm" disabled={profileSaving}>
                      {profileSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                  {profileMsg && <div className="feedback-banner" style={{ marginTop: '12px' }}>{profileMsg}</div>}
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
                    <button type="submit" className="btn-confirm" style={{ marginTop: '8px' }} disabled={pwSaving}>
                      {pwSaving ? 'Saving...' : 'Update Password'}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Tab 1: Internships */}
        {activeTab === 'internships' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>{companyProfile?.organization_name || t('comp.managedTitle')}</h2>
                <p className="section-desc">{t('comp.managedDesc')}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button onClick={() => { resetCreateForm(); setShowCreateModal(true) }} className="primary-button">
                  {t('comp.postNewBtn')}
                </button>
              </div>
            </div>

            {loading ? (
              <p className="loading-text">{t('comp.loadingInternships')}</p>
            ) : internships.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('comp.noInternships')}</p>
                <button onClick={() => { resetCreateForm(); setShowCreateModal(true) }} className="primary-button" style={{ marginTop: '10px' }}>
                  {t('comp.postFirstBtn')}
                </button>
              </div>
            ) : (
              <div className="cards-grid">
                {internships.map((intn) => (
                  <div key={intn.internship_id} className="job-card">
                    <div className="job-card-top">
                      <span className={`status-badge status-${intn.status}`}>
                        {translateStatus(intn.status)}
                      </span>
                      <span className="job-type-pill">{intn.internship_type ? translateStatus(intn.internship_type) : t('comp.fullTime')}</span>
                    </div>

                    <h3>{intn.title}</h3>
                    <p className="job-desc">{intn.description}</p>
                    <p className="job-reqs"><strong>{t('comp.requirements')}</strong> {intn.requirements || t('common.na')}</p>

                    <div className="job-meta-row">
                      <span>📍 {intn.location || 'Addis Ababa'}</span>
                      <span>{t('comp.positionsLabel', { count: intn.available_positions })}</span>
                      <span>{t('comp.deadlineLabel', { date: intn.application_deadline || t('cand.open') })}</span>
                      {intn.min_cgpa && <span>{t('cand.minCgpaLabel', { cgpa: intn.min_cgpa })}</span>}
                    </div>

                    <div className="job-card-actions" style={{ marginTop: '15px' }}>
                      <button
                        onClick={() => handleEditInternship(intn)}
                        className="btn-sm secondary"
                        style={{ marginRight: '6px' }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteInternship(intn)}
                        className="btn-sm btn-reject"
                        style={{ marginRight: '6px' }}
                      >
                        Delete
                      </button>
                      {intn.status === 'draft' && (
                        <button
                          onClick={() => handleInternshipStatus(intn.internship_id, 'published')}
                          className="btn-sm btn-accept"
                        >
                          {t('comp.publishBtn')}
                        </button>
                      )}
                      {intn.status === 'published' && (
                        <button
                          onClick={() => handleInternshipStatus(intn.internship_id, 'closed')}
                          className="btn-sm btn-reject"
                        >
                          {t('comp.closeBtn')}
                        </button>
                      )}
                      {intn.status === 'closed' && (
                        <button
                          onClick={() => handleInternshipStatus(intn.internship_id, 'published')}
                          className="btn-sm secondary"
                        >
                          {t('comp.reopenBtn')}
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
                <h2>{t('comp.atsTitle')}</h2>
                <p className="section-desc">{t('comp.atsDesc')}</p>
              </div>
            </div>

            {applications.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('comp.noApps')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>{t('comp.colCandidate')}</th>
                      <th>{t('comp.colAppliedRole')}</th>
                      <th>{t('comp.colAcademics')}</th>
                      <th>Documents</th>
                      <th>{t('comp.colStatus')}</th>
                      <th>{t('comp.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((app) => (
                      <tr key={app.application_id}>
                        <td>
                          <strong>{app.applicant?.user?.first_name} {app.applicant?.user?.last_name}</strong>
                          <div style={{ fontSize: '11px', color: '#ffffff' }}>
                            {app.applicant?.user?.email}
                          </div>
                          {app.applicant?.category && (
                            <span className="job-type-pill" style={{ marginTop: '4px', display: 'inline-block', fontSize: '10px' }}>
                              {translateRole(app.applicant.category)}
                            </span>
                          )}
                        </td>
                        <td>{app.internship?.title || t('cand.internshipNum', { id: app.internship_id })}</td>
                        <td>
                          {app.applicant?.university ? translateUniversity(app.applicant.university) : t('common.na')}<br />
                          <small style={{ color: '#ffffff' }}>{app.applicant?.department ? translateDepartment(app.applicant.department) : ''} (CGPA: {app.applicant?.cgpa || t('common.na')})</small>
                        </td>
                        <td style={{ maxWidth: '260px', fontSize: '12px', color: '#ffffff' }}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {app.recommendation_message_id ? (
                              <>
                                <button type="button" onClick={() => viewAuthenticatedFile(`/recommendation-chat/attachments/${app.recommendation_message_id}/download/`, app.recommendation_letter_name || 'recommendation_letter.pdf')} className="btn-sm btn-accept" style={{ fontSize: '11px', padding: '4px 8px' }}>📄 Rec. Letter</button>
                                <button type="button" onClick={() => downloadAuthenticatedFile(`/recommendation-chat/attachments/${app.recommendation_message_id}/download/`, app.recommendation_letter_name || 'recommendation_letter.pdf')} className="btn-sm secondary" style={{ fontSize: '11px', padding: '4px 8px' }}>↓</button>
                              </>
                            ) : app.profile_rec_document_id ? (
                              <>
                                <button type="button" onClick={() => viewAuthenticatedFile(`/candidate/documents/${app.profile_rec_document_id}/download/`, app.profile_rec_document_name || 'recommendation_letter.pdf')} className="btn-sm btn-accept" style={{ fontSize: '11px', padding: '4px 8px' }}>📄 Rec. Letter</button>
                                <button type="button" onClick={() => downloadAuthenticatedFile(`/candidate/documents/${app.profile_rec_document_id}/download/`, app.profile_rec_document_name || 'recommendation_letter.pdf')} className="btn-sm secondary" style={{ fontSize: '11px', padding: '4px 8px' }}>↓</button>
                              </>
                            ) : (
                              <span style={{ fontSize: '11px', color: '#FF8A80' }}>No rec. letter</span>
                            )}
                            {app.has_cv ? (
                              <>
                                <button type="button" onClick={() => viewAuthenticatedFile(`/applications/${app.application_id}/cv/`, app.cv_file_name || 'cv.pdf')} className="btn-sm btn-accept" style={{ fontSize: '11px', padding: '4px 8px' }}>📋 CV</button>
                                <button type="button" onClick={() => downloadAuthenticatedFile(`/applications/${app.application_id}/cv/`, app.cv_file_name || 'cv.pdf')} className="btn-sm secondary" style={{ fontSize: '11px', padding: '4px 8px' }}>↓</button>
                              </>
                            ) : (
                              <span style={{ fontSize: '11px', color: '#FF8A80' }}>No CV</span>
                            )}
                            {app.portfolio_url && (
                              <a href={app.portfolio_url} target="_blank" rel="noreferrer" style={{ fontSize: '11px', color: '#FFB877', textDecoration: 'underline', alignSelf: 'center' }}>
                                {t('comp.portfolioLink')}
                              </a>
                            )}

                            {/* Degree Certificate — graduate interns only */}
                            {app.is_graduate_intern && (
                              app.has_degree_certificate ? (
                                <>
                                  <button type="button" onClick={() => viewAuthenticatedFile(`/candidate/documents/${app.degree_certificate_document_id}/download/`, app.degree_certificate_file_name || 'degree_certificate.pdf')} className="btn-sm btn-accept" style={{ fontSize: '11px', padding: '4px 8px' }}>🎓 Degree</button>
                                  <button type="button" onClick={() => downloadAuthenticatedFile(`/candidate/documents/${app.degree_certificate_document_id}/download/`, app.degree_certificate_file_name || 'degree_certificate.pdf')} className="btn-sm secondary" style={{ fontSize: '11px', padding: '4px 8px' }}>↓</button>
                                </>
                              ) : (
                                <span style={{ fontSize: '11px', color: '#FF8A80' }}>No Degree Cert.</span>
                              )
                            )}
                          </div>
                        </td>
                        <td>
                          <span className={`status-badge status-${app.status}`}>
                            {translateStatus(app.status)}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            {['offered', 'rejected', 'placed'].includes(app.status) ? (
                              <span style={{ fontSize: '12px', color: '#ffffff' }}>
                                {app.status === 'offered' ? '✓ Offer sent' : app.status === 'rejected' ? '✗ Rejected' : '✓ Placed'}
                              </span>
                            ) : (
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                <button
                                  onClick={() => handleApplicationStatus(app.application_id, 'shortlisted')}
                                  className="btn-sm btn-accept"
                                  disabled={app.status === 'shortlisted'}
                                >
                                  {t('comp.shortlistBtn')}
                                </button>
                                <button
                                  onClick={() => handleApplicationStatus(app.application_id, 'rejected')}
                                  className="btn-sm btn-reject"
                                >
                                  {t('comp.rejectBtn')}
                                </button>
                                <button
                                  onClick={() => setShowOfferModal(app)}
                                  className="btn-sm"
                                  style={{ background: '#D9731A', color: '#fff', border: 'none', whiteSpace: 'nowrap' }}
                                >
                                  {t('comp.extendOfferBtn')}
                                </button>
                              </div>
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

        {/* Tab 3: Placements & Supervision */}
        {activeTab === 'placements' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>{t('comp.placementsTitle')}</h2>
                <p className="section-desc">{t('comp.placementsDesc')}</p>
              </div>
              <button onClick={loadCompanyData} className="refresh-btn">{t('common.refresh')}</button>
            </div>

            {placements.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('comp.noPlacements')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Role</th>
                      <th>Start Date</th>
                      <th>End Date</th>
                      <th>Advisor Assigned</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {placements.map((pl) => {
                      const statusColor = pl.status === 'completed' ? '#86EFAC' : pl.status === 'active' ? '#FFB877' : '#ffffff'
                      const statusBg = pl.status === 'completed' ? 'rgba(134,239,172,0.12)' : pl.status === 'active' ? 'rgba(255,184,119,0.12)' : '#2E231D'
                      const statusLabel = pl.status === 'completed' ? 'Completed' : pl.status === 'active' ? 'Ongoing' : 'Scheduled'
                      return (
                        <tr key={pl.placement_id}>
                          <td>
                            <strong>{pl.candidate_name}</strong>
                            <div style={{ fontSize: '11px', color: '#ffffff' }}>{pl.candidate_email}</div>
                          </td>
                          <td>{pl.internship_title}</td>
                          <td style={{ fontSize: '12px' }}>{pl.start_date || '—'}</td>
                          <td style={{ fontSize: '12px' }}>{pl.end_date || '—'}</td>
                          <td>
                            {pl.advisor_name ? (
                              <span style={{ color: '#FFB877', fontSize: '12px' }}>✓ {pl.advisor_name}</span>
                            ) : (
                              <button
                                onClick={() => setSelectedPlacementForAdvisor(pl)}
                                className="btn-sm"
                                style={{ background: '#2E231D', color: '#fff', fontSize: '11px' }}
                              >
                                {t('comp.assignAdvisorBtn')}
                              </button>
                            )}
                          </td>
                          <td>
                            <span style={{ fontSize: '12px', fontWeight: 700, color: statusColor, background: statusBg, padding: '3px 10px', borderRadius: '6px', border: `1px solid ${statusColor}33` }}>
                              {statusLabel}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 4: Advisors */}
        {activeTab === 'advisors' && (
          <section className="dash-section">
            {selectedAdvisor ? (
              /* Advisor Detail View */
              <div>
                <button type="button" onClick={() => setSelectedAdvisor(null)} style={{ background: '#2E231D', border: '1px solid #3A302B', color: '#ffffff', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', marginBottom: '20px', fontWeight: 500 }}>
                  ← Back to Advisors
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                  {/* Advisor profile */}
                  <div className="dash-card" style={{ padding: '20px' }}>
                    <h3 style={{ color: '#FFB877', marginBottom: '14px' }}>👔 Advisor Profile</h3>
                    <div style={{ display: 'grid', gap: '10px', fontSize: '13px', color: '#fff' }}>
                      <div><span style={{ color: '#8A7A6E' }}>Name: </span><strong>{selectedAdvisor.first_name} {selectedAdvisor.last_name}</strong></div>
                      <div><span style={{ color: '#8A7A6E' }}>Email: </span>{selectedAdvisor.email}</div>
                      {selectedAdvisor.phone && <div><span style={{ color: '#8A7A6E' }}>Phone: </span>{selectedAdvisor.phone}</div>}
                      <div><span style={{ color: '#8A7A6E' }}>Specialization: </span>{selectedAdvisor.specialization || 'General Mentor'}</div>
                    </div>
                    <button type="button" onClick={() => handleDeleteAdvisor(selectedAdvisor)} className="btn-sm btn-reject" style={{ marginTop: '16px' }}>
                      Delete Advisor
                    </button>
                    {advisorFeedback && <div className="feedback-banner" style={{ marginTop: '10px' }}>{advisorFeedback}</div>}
                  </div>
                  {/* Assigned candidates */}
                  <div className="dash-card" style={{ padding: '20px' }}>
                    <h3 style={{ color: '#FFB877', marginBottom: '14px' }}>👥 Assigned Candidates</h3>
                    {placements.filter(pl => pl.advisor_id === selectedAdvisor.advisor_id).length === 0 ? (
                      <p style={{ color: '#ffffff', fontSize: '13px' }}>No candidates assigned yet.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {placements.filter(pl => pl.advisor_id === selectedAdvisor.advisor_id).map(pl => (
                          <div key={pl.placement_id} style={{ background: '#1E1917', border: '1px solid #3A302B', borderRadius: '8px', padding: '12px' }}>
                            <strong style={{ color: '#ffffff' }}>{pl.candidate_name}</strong>
                            <div style={{ fontSize: '12px', color: '#ffffff', marginTop: '4px' }}>{pl.internship_title}</div>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: pl.status === 'completed' ? '#86EFAC' : '#FFB877', marginTop: '6px', display: 'inline-block' }}>
                              {pl.status === 'completed' ? 'Completed' : pl.status === 'active' ? 'Ongoing' : 'Scheduled'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Advisors List */
              <>
                <div className="section-header-row" style={{ marginBottom: '20px' }}>
                  <div>
                    <h2>{t('comp.advisorsTitle')}</h2>
                    <p className="section-desc">{t('comp.advisorsDesc')}</p>
                  </div>
                  <button type="button" onClick={() => setShowRegisterForm(true)} className="primary-button">
                    {t('comp.registerAdvisorBtn')}
                  </button>
                </div>

                {advisorFeedback && <div className="feedback-banner" style={{ marginBottom: '16px' }}>{advisorFeedback}</div>}

                {advisors.length === 0 ? (
                  <div className="empty-state-box"><p>{t('comp.noAdvisors')}</p></div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {advisors.map((adv) => (
                      <button
                        key={adv.advisor_id}
                        type="button"
                        onClick={() => { setSelectedAdvisor(adv); setAdvisorFeedback('') }}
                        style={{ display: 'flex', alignItems: 'center', gap: '14px', background: '#1E1917', border: '1px solid #3A302B', borderRadius: '10px', padding: '14px 18px', cursor: 'pointer', textAlign: 'left', width: '100%', transition: 'border-color 0.15s' }}
                      >
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#2E231D', border: '1px solid #FFB877', color: '#FFB877', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', flexShrink: 0 }}>
                          {(adv.first_name || '').slice(0,1)}{(adv.last_name || '').slice(0,1)}
                        </div>
                        <div style={{ flex: 1 }}>
                          <strong style={{ color: '#ffffff', display: 'block' }}>{adv.first_name} {adv.last_name}</strong>
                          <span style={{ fontSize: '12px', color: '#FFB877' }}>{adv.specialization || t('comp.generalMentor')}</span>
                        </div>
                        <span style={{ fontSize: '12px', color: '#FFB877', fontWeight: 500 }}>View details →</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* Tab 5: Certificates */}
        {activeTab === 'certificates' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ marginBottom: '20px' }}>
              <div>
                <h2>🏅 Issue Certificates</h2>
                <p className="section-desc">Issue completion certificates to candidates who have finished their internship.</p>
              </div>
            </div>

            {certFeedback && <div className="feedback-banner" style={{ marginBottom: '16px' }}>{certFeedback}</div>}

            {placements.filter(pl => pl.status === 'completed').length === 0 ? (
              <div className="empty-state-box">
                <p>No completed internships yet. Candidates appear here once their internship is marked complete by the advisor.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
                {placements.filter(pl => pl.status === 'completed').map(pl => (
                  <div key={pl.placement_id} className="dash-card" style={{ padding: '18px' }}>
                    <div style={{ marginBottom: '12px' }}>
                      <strong style={{ color: '#ffffff', display: 'block', fontSize: '15px' }}>{pl.candidate_name}</strong>
                      <span style={{ fontSize: '12px', color: '#FFB877' }}>{pl.internship_title}</span>
                      <div style={{ fontSize: '11px', color: '#ffffff', marginTop: '4px' }}>{pl.candidate_email}</div>
                    </div>
                    {pl.has_certificate ? (
                      <span style={{ fontSize: '13px', color: '#86EFAC', fontWeight: 700 }}>✓ Certificate already issued</span>
                    ) : (
                      <form onSubmit={handleIssueCertificate} className="dash-form" style={{ marginTop: 0 }}>
                        <input type="hidden" value={pl.placement_id} onChange={() => {}} />
                        <div className="form-field" style={{ marginBottom: '8px' }}>
                          <label style={{ fontSize: '12px' }}>Certificate Number *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. CERT-2027-001"
                            value={certIssueForm.placement_id === pl.placement_id ? certIssueForm.certificate_number : ''}
                            onChange={(e) => setCertIssueForm({ placement_id: pl.placement_id, certificate_number: e.target.value, issue_date: certIssueForm.placement_id === pl.placement_id ? certIssueForm.issue_date : new Date().toISOString().split('T')[0], file: certIssueForm.placement_id === pl.placement_id ? certIssueForm.file : null })}
                          />
                        </div>
                        <div className="form-field" style={{ marginBottom: '8px' }}>
                          <label style={{ fontSize: '12px' }}>Issue Date *</label>
                          <input
                            type="date"
                            required
                            value={certIssueForm.placement_id === pl.placement_id ? certIssueForm.issue_date : new Date().toISOString().split('T')[0]}
                            onChange={(e) => setCertIssueForm(prev => ({ ...prev, placement_id: pl.placement_id, issue_date: e.target.value }))}
                          />
                        </div>
                        <div className="form-field" style={{ marginBottom: '12px' }}>
                          <label style={{ fontSize: '12px' }}>Certificate PDF *</label>
                          <input
                            type="file"
                            accept=".pdf"
                            required
                            onChange={(e) => setCertIssueForm(prev => ({ ...prev, placement_id: pl.placement_id, file: e.target.files?.[0] || null }))}
                          />
                        </div>
                        <button
                          type="submit"
                          className="btn-confirm"
                          style={{ width: '100%' }}
                          disabled={certIssuing || certIssueForm.placement_id !== pl.placement_id}
                          onClick={() => setCertIssueForm(prev => ({ ...prev, placement_id: pl.placement_id }))}
                        >
                          {certIssuing && certIssueForm.placement_id === pl.placement_id ? 'Issuing...' : '🏅 Issue Certificate'}
                        </button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </DashboardShell>

      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-card modal-wide">
            <h3>{editingInternship ? 'Edit Opportunity' : t('comp.createModalTitle')}</h3>
            <p className="modal-sub">{t('comp.createModalSub')}</p>

            {feedbackMsg && <div className="feedback-banner">{feedbackMsg}</div>}

            <form onSubmit={handleCreateInternship} className="dash-form">
              <div className="form-field">
                <label>{t('comp.jobTitle')}</label>
                <input
                  required
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  placeholder={t('comp.jobTitlePh')}
                />
              </div>

              <div className="form-field">
                <label>{t('comp.roleDesc')} *</label>
                <textarea
                  rows={3}
                  required
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder={t('comp.roleDescPh')}
                />
              </div>

              <div className="form-field">
                <label>Required Skills *</label>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ',') && skillInput.trim()) {
                        e.preventDefault()
                        const skill = skillInput.trim().replace(/,$/, '')
                        if (skill && !createForm.skills.includes(skill)) {
                          setCreateForm({ ...createForm, skills: [...createForm.skills, skill] })
                        }
                        setSkillInput('')
                      }
                    }}
                    placeholder="Type a skill and press Enter or comma"
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn-sm btn-accept"
                    style={{ whiteSpace: 'nowrap' }}
                    onClick={() => {
                      const skill = skillInput.trim().replace(/,$/, '')
                      if (skill && !createForm.skills.includes(skill)) {
                        setCreateForm({ ...createForm, skills: [...createForm.skills, skill] })
                      }
                      setSkillInput('')
                    }}
                  >
                    + Add
                  </button>
                </div>
                {createForm.skills.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {createForm.skills.map((skill) => (
                      <span key={skill} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#2E231D', border: '1px solid #FFB877', color: '#FFB877', borderRadius: '20px', padding: '3px 10px', fontSize: '12px' }}>
                        {skill}
                        <button
                          type="button"
                          onClick={() => setCreateForm({ ...createForm, skills: createForm.skills.filter(s => s !== skill) })}
                          style={{ background: 'none', border: 'none', color: '#FF8A80', cursor: 'pointer', padding: '0 0 0 2px', fontSize: '13px', lineHeight: 1 }}
                        >×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label>{t('comp.location')} — City *</label>
                  <select
                    required
                    value={createForm.city}
                    onChange={(e) => setCreateForm({ ...createForm, city: e.target.value, subcity: '' })}
                  >
                    <option value="">Select city</option>
                    {ETHIOPIAN_STATES.flatMap(s => ETHIOPIAN_CITIES_BY_STATE[s] || []).filter((v, i, a) => a.indexOf(v) === i).sort().map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Sub-city / Area</label>
                  <input
                    type="text"
                    value={createForm.subcity}
                    onChange={(e) => setCreateForm({ ...createForm, subcity: e.target.value })}
                    placeholder="e.g. Bole, Kirkos..."
                    disabled={!createForm.city}
                  />
                </div>
                <div className="form-field">
                  <label>{t('comp.workplace')}</label>
                  <select
                    value={createForm.internship_type}
                    onChange={(e) => setCreateForm({ ...createForm, internship_type: e.target.value })}
                  >
                    <option value="on-site">{t('comp.optOnsite')}</option>
                    <option value="remote">{t('comp.optRemote')}</option>
                    <option value="hybrid">{t('comp.optHybrid')}</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label>{t('comp.openings')}</label>
                  <input
                    type="number"
                    min="1"
                    value={createForm.available_positions}
                    onChange={(e) => setCreateForm({ ...createForm, available_positions: e.target.value })}
                    required
                  />
                </div>
                <FreeDateInput
                  label={t('comp.appDeadline')}
                  value={createForm.application_deadline}
                  onChange={(val) => setCreateForm({ ...createForm, application_deadline: val })}
                  required
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>

              <div className="form-row">
                <FreeDateInput
                  label={t('comp.startDate')}
                  value={createForm.start_date}
                  onChange={(val) => setCreateForm({ ...createForm, start_date: val })}
                />
                <FreeDateInput
                  label={t('comp.endDate')}
                  value={createForm.end_date}
                  onChange={(val) => setCreateForm({ ...createForm, end_date: val })}
                />
              </div>

              <div className="form-field" style={{ marginTop: '12px' }}>
                <label>{t('comp.minCgpa')}</label>
                <input
                  type="number"
                  step="0.01"
                  min="1.50"
                  max="4.00"
                  placeholder="2.50"
                  value={createForm.min_cgpa}
                  onChange={(e) => setCreateForm({ ...createForm, min_cgpa: e.target.value })}
                />
              </div>

              <div className="modal-buttons" style={{ marginTop: '20px' }}>
                <button type="button" onClick={() => { setShowCreateModal(false); resetCreateForm() }} className="btn-cancel">
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn-confirm">
                  {editingInternship ? 'Save Changes' : t('comp.publishInternship')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Advisor Modal */}
      {showRegisterForm && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '520px' }}>
            <h3>Register Company Advisor</h3>
            <p className="modal-sub">A secure temporary password will be sent to the advisor's email.</p>
            {advisorFeedback && <div className="feedback-banner">{advisorFeedback}</div>}
            <form onSubmit={handleRegisterAdvisor} className="dash-form">
              <div className="form-row">
                <div className="form-field"><label>First Name *</label><input required placeholder="First name" value={advisorForm.first_name} onChange={(e) => setAdvisorForm({ ...advisorForm, first_name: e.target.value })} /></div>
                <div className="form-field"><label>Last Name *</label><input required placeholder="Last name" value={advisorForm.last_name} onChange={(e) => setAdvisorForm({ ...advisorForm, last_name: e.target.value })} /></div>
              </div>
              <div className="form-row">
                <div className="form-field"><label>Email Address *</label><input required type="email" placeholder="advisor@company.com" value={advisorForm.email} onChange={(e) => setAdvisorForm({ ...advisorForm, email: e.target.value })} /></div>
                <div className="form-field"><label>Phone Number *</label><input required type="tel" placeholder="+251..." value={advisorForm.phone_number} onChange={(e) => setAdvisorForm({ ...advisorForm, phone_number: e.target.value })} /></div>
              </div>
              <div className="form-field"><label>Specialization *</label><input required placeholder="e.g. Software Engineering" value={advisorForm.specialization} onChange={(e) => setAdvisorForm({ ...advisorForm, specialization: e.target.value })} /></div>
              <div className="modal-buttons">
                <button type="button" onClick={() => { setShowRegisterForm(false); setAdvisorFeedback('') }} className="btn-cancel">Cancel</button>
                <button type="submit" className="btn-confirm">{t('comp.registerAdvisorBtn')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showOfferModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{t('comp.offerModalTitle')}</h3>
            <p className="modal-sub">
              {t('comp.offerTo', { name: `${showOfferModal.applicant?.user?.first_name || ''} ${showOfferModal.applicant?.user?.last_name || ''}`.trim() })}
            </p>
            {feedbackMsg && <div className="feedback-banner">{feedbackMsg}</div>}

            <form onSubmit={handleCreateOffer} className="dash-form">
              <div className="form-row">
                <FreeDateInput
                  label="Interview Date *"
                  value={offerForm.interview_date}
                  onChange={(val) => setOfferForm({ ...offerForm, interview_date: val })}
                  required
                  min={new Date().toISOString().split('T')[0]}
                />
                <div className="form-field">
                  <label>Interview Time *</label>
                  <input
                    type="text"
                    placeholder="e.g. 10:30 AM"
                    required
                    value={offerForm.interview_time}
                    onChange={(e) => setOfferForm({ ...offerForm, interview_time: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label>Interview City *</label>
                  <select
                    required
                    value={offerForm.interview_city}
                    onChange={(e) => setOfferForm({ ...offerForm, interview_city: e.target.value, interview_subcity: '' })}
                  >
                    <option value="">Select city</option>
                    {ETHIOPIAN_STATES.flatMap(s => ETHIOPIAN_CITIES_BY_STATE[s] || []).filter((v,i,a) => a.indexOf(v) === i).sort().map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Sub-city / Area *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bole, Kirkos..."
                    value={offerForm.interview_subcity}
                    onChange={(e) => setOfferForm({ ...offerForm, interview_subcity: e.target.value })}
                    disabled={!offerForm.interview_city}
                  />
                </div>
              </div>

              <div className="form-field">
                <label>Offer Message *</label>
                <textarea
                  rows={3}
                  required
                  value={offerForm.offer_message}
                  onChange={(e) => setOfferForm({ ...offerForm, offer_message: e.target.value })}
                  placeholder="Welcome message, next steps, or additional instructions..."
                />
              </div>

              <div className="modal-buttons">
                <button type="button" onClick={() => setShowOfferModal(null)} className="btn-cancel">
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn-confirm">
                  {t('comp.sendOfferBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedPlacementForAdvisor && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{t('comp.assignModalTitle')}</h3>
            <p className="modal-sub">{t('comp.assignModalSub', { id: selectedPlacementForAdvisor.placement_id })}</p>

            <form onSubmit={handleAssignAdvisor} className="dash-form">
              <div className="form-field">
                <label>{t('comp.selectAdvisor')}</label>
                <select
                  value={selectedAdvisorId}
                  onChange={(e) => setSelectedAdvisorId(e.target.value)}
                  required
                >
                  <option value="">{t('comp.chooseAdvisor')}</option>
                  {advisors.map((adv) => (
                    <option key={adv.advisor_id} value={adv.advisor_id}>
                      {adv.first_name || adv.user?.first_name} {adv.last_name || adv.user?.last_name}
                      {adv.specialization ? ` - ${adv.specialization}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="modal-buttons">
                <button type="button" onClick={() => setSelectedPlacementForAdvisor(null)} className="btn-cancel">
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn-confirm">
                  {t('comp.confirmAssign')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {actionPlacement && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>
              {actionPlacement.type === 'activate' && t('comp.actModalActivate')}
              {actionPlacement.type === 'complete' && t('comp.actModalComplete')}
              {actionPlacement.type === 'cert' && t('comp.actModalCert')}
            </h3>

            <form onSubmit={handlePlacementAction} className="dash-form">
              {actionPlacement.type !== 'cert' ? (
                <FreeDateInput
                  label={actionPlacement.type === 'activate' ? t('comp.actualStartDate') : t('comp.actualEndDate')}
                  value={actionDate}
                  onChange={(val) => setActionDate(val)}
                  required
                />
              ) : (
                <>
                  <div className="form-field">
                    <label>{t('comp.certNumber')}</label>
                    <input
                      placeholder={t('comp.certNumberPh')}
                      value={certForm.certificate_number}
                      onChange={(e) => setCertForm({ ...certForm, certificate_number: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>{t('comp.certFile')}</label>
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
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn-confirm">
                  {t('comp.confirmSave')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
