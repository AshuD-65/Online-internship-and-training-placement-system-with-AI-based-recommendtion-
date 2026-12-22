import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
import api from '../api/client'
import FreeDateInput from '../components/FreeDateInput'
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
    location: '',
    internship_type: 'on-site',
    compensation_type: 'paid',
    application_deadline: '',
    start_date: '',
    end_date: '',
    available_positions: 1,
    accepts_non_academic: true,
    requires_recommendation_letter: true,
    requires_cv: true,
    min_cgpa: '',
  })

  const [applications, setApplications] = useState([])
  const [showOfferModal, setShowOfferModal] = useState(null)
  const [offerForm, setOfferForm] = useState({
    offer_date: new Date().toISOString().split('T')[0],
    response_deadline: '',
    interview_date: '',
    interview_time: '',
    interview_location: '',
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
  const [rejectionError, setRejectionError] = useState(null)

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
      if (profileRes.status === 'fulfilled') setCompanyProfile(profileRes.value.data)
    } catch (err) {
      console.error('Failed to load company portal data', err)
    } finally {
      setLoading(false)
    }
  }

  const resetCreateForm = () => {
    setEditingInternship(null)
    setFeedbackMsg('')
    setCreateForm({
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
      accepts_non_academic: true,
      requires_recommendation_letter: true,
      requires_cv: true,
      min_cgpa: '',
    })
  }

  const handleCreateInternship = async (e) => {
    e.preventDefault()
    setFeedbackMsg('')

    if (!createForm.location.trim()) {
      setFeedbackMsg('Location is required.')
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

    const compTag = createForm.compensation_type === 'unpaid' ? '[Unpaid Internship]' : '[Paid Internship]'
    const userDesc = createForm.description.trim()
    const finalDesc = userDesc ? `${compTag} ${userDesc}` : compTag

    const payload = {
      title: createForm.title.trim(),
      description: finalDesc,
      requirements: createForm.requirements.trim() || null,
      location: createForm.location.trim(),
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
      setEditingInternship(null)
      setCreateForm({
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
        accepts_non_academic: true,
        requires_recommendation_letter: true,
        requires_cv: true,
        min_cgpa: '',
      })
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
    setFeedbackMsg('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.post('/profile/picture/', formData)
      setCompanyProfile((prev) => ({ ...(prev || {}), logo: res.data?.profile_picture }))
      setFeedbackMsg('Company logo updated successfully.')
    } catch (err) {
      setFeedbackMsg(err.response?.data?.error || 'Failed to upload company logo.')
    } finally {
      setLogoUploading(false)
    }
  }

  const handleEditInternship = (internship) => {
    setEditingInternship(internship)
    setFeedbackMsg('')
    const description = (internship.description || '')
      .replace(/^\[(?:Paid|Unpaid) Internship\]\s*/, '')
    setCreateForm({
      title: internship.title || '',
      description,
      requirements: internship.requirements || '',
      location: internship.location || '',
      internship_type: internship.internship_type || 'on-site',
      compensation_type: (internship.description || '').includes('[Unpaid Internship]') ? 'unpaid' : 'paid',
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
    if (!offerForm.offer_date) {
      setFeedbackMsg('Offer date is required.')
      return
    }
    const today = new Date().toISOString().split('T')[0]
    if (offerForm.offer_date < today) {
      setFeedbackMsg('Offer date cannot be in the past.')
      return
    }
    try {
      await api.post('/company/offers/create/', {
        application_id: showOfferModal.application_id,
        offer_date: offerForm.offer_date,
        response_deadline: offerForm.response_deadline || null,
        interview_date: offerForm.interview_date || null,
        interview_time: offerForm.interview_time.trim() || null,
        interview_location: offerForm.interview_location.trim() || null,
        offer_message: offerForm.offer_message.trim() || null,
      })
      setFeedbackMsg(t('comp.offerSent'))
      setShowOfferModal(null)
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
      await loadCompanyData()
    } catch (err) {
      setAdvisorFeedback(err.response?.data?.error || 'Failed to delete the company advisor.')
    }
  }

  const handleRegisterAdvisor = async (e) => {
    e.preventDefault()
    setAdvisorFeedback('')
    try {
      await api.post('/company/advisors/register/', advisorForm)
      setAdvisorForm({ first_name: '', last_name: '', email: '', phone_number: '', specialization: '' })
      setAdvisorFeedback(t('comp.advisorRegistered'))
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
            companyProfile?.city || companyProfile?.address || '',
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

        {/* Tab 1: Internships */}
        {activeTab === 'internships' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {companyProfile?.logo ? (
                  <img
                    src={companyProfile.logo}
                    alt={companyProfile.organization_name || 'Company logo'}
                    style={{ width: '58px', height: '58px', borderRadius: '12px', objectFit: 'cover', border: '1px solid #4A392C', background: '#fff' }}
                  />
                ) : (
                  <div style={{ width: '58px', height: '58px', borderRadius: '12px', display: 'grid', placeItems: 'center', background: '#2E231D', border: '1px solid #4A392C', color: '#FFB877', fontWeight: 800 }}>
                    {(companyProfile?.organization_name || 'C').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2>{companyProfile?.organization_name || t('comp.managedTitle')}</h2>
                  <p className="section-desc">{t('comp.managedDesc')}</p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label className="doc-upload-btn" style={{ margin: 0 }}>
                  {logoUploading ? 'Uploading...' : companyProfile?.logo ? 'Change Logo' : 'Add Company Logo'}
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
                      <th>{t('comp.colPlacementId')}</th>
                      <th>{t('comp.colCandidateRole')}</th>
                      <th>{t('comp.colDates')}</th>
                      <th>{t('comp.colAdvisorAssigned')}</th>
                      <th>{t('comp.colStatus')}</th>
                      <th>{t('comp.colWorkflow')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {placements.map((pl) => (
                      <tr key={pl.placement_id}>
                        <td><strong>#{pl.placement_id}</strong></td>
                        <td>
                          <strong>{pl.offer?.application?.applicant?.user?.first_name} {pl.offer?.application?.applicant?.user?.last_name}</strong>
                          <div style={{ fontSize: '11px', color: '#ffffff' }}>
                            {pl.offer?.application?.internship?.title}
                          </div>
                        </td>
                        <td>
                          <small>{t('comp.startLabel', { val: pl.actual_start_date || t('comp.scheduled') })}</small><br />
                          <small>{t('comp.endLabel', { val: pl.actual_end_date || t('comp.ongoing') })}</small>
                        </td>
                        <td>
                          {pl.advisor_assignment?.advisor?.user ? (
                            <span style={{ color: '#FFB877' }}>
                              ✓ {pl.advisor_assignment.advisor.user.first_name} {pl.advisor_assignment.advisor.user.last_name}
                            </span>
                          ) : (
                            <button
                              onClick={() => setSelectedPlacementForAdvisor(pl)}
                              className="btn-sm"
                              style={{ background: '#2E231D', color: '#fff' }}
                            >
                              {t('comp.assignAdvisorBtn')}
                            </button>
                          )}
                        </td>
                        <td>
                          <span className={`status-badge status-${pl.status}`}>
                            {translateStatus(pl.status)}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {pl.status === 'scheduled' && (
                              <button
                                onClick={() => setActionPlacement({ type: 'activate', placement: pl })}
                                className="btn-sm btn-accept"
                              >
                                {t('comp.activatePlacement')}
                              </button>
                            )}

                            {pl.status === 'active' && (
                              <button
                                onClick={() => setActionPlacement({ type: 'complete', placement: pl })}
                                className="btn-sm btn-accept"
                              >
                                {t('comp.completePlacement')}
                              </button>
                            )}

                            {pl.status === 'completed' && (
                              <button
                                onClick={() => setActionPlacement({ type: 'cert', placement: pl })}
                                className="btn-sm"
                                style={{ background: '#B85A14', color: '#fff', border: 'none' }}
                              >
                                {t('comp.issueCert')}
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
                <h2>{t('comp.advisorsTitle')}</h2>
                <p className="section-desc">{t('comp.advisorsDesc')}</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
              {/* Register form — left column */}
              <form onSubmit={handleRegisterAdvisor} className="dash-card" style={{ flex: '0 0 420px', maxWidth: '50%', minWidth: '280px', padding: 20 }}>
                <div className="dash-card-head" style={{ marginBottom: 14 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>Register a company advisor</h3>
                    <p className="dash-sub" style={{ marginBottom: 0 }}>The system creates a secure temporary password and sends it to the advisor email.</p>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-field"><label>First name *</label><input placeholder="First name" value={advisorForm.first_name} onChange={(e) => setAdvisorForm({ ...advisorForm, first_name: e.target.value })} required /></div>
                  <div className="form-field"><label>Last name *</label><input placeholder="Last name" value={advisorForm.last_name} onChange={(e) => setAdvisorForm({ ...advisorForm, last_name: e.target.value })} required /></div>
                </div>
                <div className="form-row">
                  <div className="form-field"><label>Email address *</label><input type="email" placeholder="advisor@company.com" value={advisorForm.email} onChange={(e) => setAdvisorForm({ ...advisorForm, email: e.target.value })} required /></div>
                  <div className="form-field"><label>Phone number</label><input type="tel" placeholder="+251..." value={advisorForm.phone_number} onChange={(e) => setAdvisorForm({ ...advisorForm, phone_number: e.target.value })} /></div>
                </div>
                <div className="form-field"><label>Specialization</label><input placeholder="Example: Software Engineering" value={advisorForm.specialization} onChange={(e) => setAdvisorForm({ ...advisorForm, specialization: e.target.value })} /></div>
                <button type="submit" className="btn-confirm" style={{ width: '100%', marginTop: '8px' }}>{t('comp.registerAdvisorBtn')}</button>
                {advisorFeedback && <div className="feedback-banner" role="status" style={{ marginTop: '10px' }}>{advisorFeedback}</div>}
              </form>

              {/* Registered advisors — right column */}
              <div style={{ flex: '1 1 320px', minWidth: '280px' }}>
                <h3 style={{ marginBottom: '14px', fontSize: '15px', color: '#FFB877' }}>
                  Registered Advisors ({advisors.length})
                </h3>
                {advisors.length === 0 ? (
                  <div className="empty-state-box">
                    <p>{t('comp.noAdvisors')}</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {advisors.map((adv) => (
                      <div key={adv.advisor_id} className="advisor-directory-card">
                        <div className="advisor-directory-avatar">
                          {(adv.first_name || adv.user?.first_name || 'A').slice(0, 1)}
                          {(adv.last_name || adv.user?.last_name || '').slice(0, 1)}
                        </div>
                        <div className="advisor-directory-content">
                          <h3>{adv.first_name || adv.user?.first_name} {adv.last_name || adv.user?.last_name}</h3>
                          <span className="advisor-specialty">{adv.specialization || t('comp.generalMentor')}</span>
                          <div className="advisor-contact">
                            <span>✉ {adv.email || adv.user?.email}</span>
                            {(adv.phone || adv.user?.phone_number) && <span>☎ {adv.phone || adv.user?.phone_number}</span>}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteAdvisor(adv)}
                            className="btn-sm btn-reject"
                          >
                            Delete Advisor
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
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
                <label>{t('comp.roleDesc')}</label>
                <textarea
                  rows={3}
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder={t('comp.roleDescPh')}
                />
              </div>

              <div className="form-field">
                <label>{t('comp.reqSkills')}</label>
                <textarea
                  rows={2}
                  required
                  value={createForm.requirements}
                  onChange={(e) => setCreateForm({ ...createForm, requirements: e.target.value })}
                  placeholder={t('comp.reqSkillsPh')}
                />
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label>{t('comp.location')} *</label>
                  <select
                    required
                    value={createForm.location}
                    onChange={(e) => setCreateForm({ ...createForm, location: e.target.value })}
                  >
                    <option value="">Select city / location</option>
                    <option value="Addis Ababa">Addis Ababa</option>
                    <option value="Adama">Adama</option>
                    <option value="Arba Minch">Arba Minch</option>
                    <option value="Awasa">Awasa</option>
                    <option value="Bahir Dar">Bahir Dar</option>
                    <option value="Dessie">Dessie</option>
                    <option value="Dire Dawa">Dire Dawa</option>
                    <option value="Gondar">Gondar</option>
                    <option value="Harar">Harar</option>
                    <option value="Jimma">Jimma</option>
                    <option value="Mekelle">Mekelle</option>
                    <option value="Nekemte">Nekemte</option>
                    <option value="Shashamane">Shashamane</option>
                    <option value="Remote">Remote</option>
                  </select>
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
                <div className="form-field">
                  <label>{t('comp.compensation')}</label>
                  <select
                    value={createForm.compensation_type || 'paid'}
                    onChange={(e) => setCreateForm({ ...createForm, compensation_type: e.target.value })}
                  >
                    <option value="paid">{t('comp.optPaid')}</option>
                    <option value="unpaid">{t('comp.optUnpaid')}</option>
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

      {showOfferModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{t('comp.offerModalTitle')}</h3>
            <p className="modal-sub">
              {t('comp.offerTo', { name: `${showOfferModal.applicant?.user?.first_name || ''} ${showOfferModal.applicant?.user?.last_name || ''}`.trim() })}
            </p>
            {feedbackMsg && <div className="feedback-banner">{feedbackMsg}</div>}

            <form onSubmit={handleCreateOffer} className="dash-form">
              <FreeDateInput
                label={t('comp.offerDate')}
                value={offerForm.offer_date}
                onChange={(val) => setOfferForm({ ...offerForm, offer_date: val })}
                required
              />

              <FreeDateInput
                label={t('comp.responseDeadline')}
                value={offerForm.response_deadline}
                onChange={(val) => setOfferForm({ ...offerForm, response_deadline: val })}
                min={new Date().toISOString().split('T')[0]}
              />

              <div className="form-row">
                <FreeDateInput
                  label="Interview Date"
                  value={offerForm.interview_date}
                  onChange={(val) => setOfferForm({ ...offerForm, interview_date: val })}
                  min={new Date().toISOString().split('T')[0]}
                />
                <div className="form-field">
                  <label>Interview Time</label>
                  <input
                    type="text"
                    placeholder="10:30 AM"
                    value={offerForm.interview_time}
                    onChange={(e) => setOfferForm({ ...offerForm, interview_time: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-field">
                <label>Interview Location</label>
                <select
                  value={offerForm.interview_location}
                  onChange={(e) => setOfferForm({ ...offerForm, interview_location: e.target.value })}
                >
                  <option value="">Select interview location</option>
                  <option value="Addis Ababa">Addis Ababa</option>
                  <option value="Adama">Adama</option>
                  <option value="Arba Minch">Arba Minch</option>
                  <option value="Awasa">Awasa</option>
                  <option value="Bahir Dar">Bahir Dar</option>
                  <option value="Dessie">Dessie</option>
                  <option value="Dire Dawa">Dire Dawa</option>
                  <option value="Gondar">Gondar</option>
                  <option value="Harar">Harar</option>
                  <option value="Jimma">Jimma</option>
                  <option value="Mekelle">Mekelle</option>
                  <option value="Nekemte">Nekemte</option>
                  <option value="Shashamane">Shashamane</option>
                  <option value="Company Office">Company Office</option>
                </select>
              </div>

              <div className="form-field">
                <label>Offer Message</label>
                <textarea
                  rows={3}
                  value={offerForm.offer_message}
                  onChange={(e) => setOfferForm({ ...offerForm, offer_message: e.target.value })}
                  placeholder="Additional instructions or welcome message"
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
