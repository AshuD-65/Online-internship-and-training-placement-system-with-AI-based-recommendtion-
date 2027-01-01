import React, { useState, useEffect } from 'react'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
import api from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useAuth } from '../context/AuthContext'
import PasswordInput from '../components/PasswordInput'

export default function AdminDashboard() {
  const { lang, t, translateRole, translateStatus, translateUniversity, translateDepartment } = useLanguage()
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState({ type: '', message: '' })

  const [organizations, setOrganizations] = useState([])
  const [coordinators, setCoordinators] = useState([])
  const [users, setUsers] = useState([])
  const [skills, setSkills] = useState([])
  const [auditLogs, setAuditLogs] = useState([])

  const [orgFilter, setOrgFilter] = useState('all')
  const [userRoleFilter, setUserRoleFilter] = useState('all')
  const [userSearch, setUserSearch] = useState('')

  const [showOrgModal, setShowOrgModal] = useState(false)
  const [showSkillModal, setShowSkillModal] = useState(false)
  const [showBroadcastModal, setShowBroadcastModal] = useState(false)
  const [selectedUserForPassword, setSelectedUserForPassword] = useState(null)

  // Location data for new company form (consistent with registration)
  const ADM_STATES = [
    'Addis Ababa','Afar','Amhara','Benishangul-Gumuz','Central Ethiopia',
    'Dire Dawa','Gambela','Harari','Oromia','Sidama',
    'South Ethiopia','South West Ethiopia','Somali','Tigray',
  ]
  const ADM_CITIES_BY_STATE = {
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

  const [orgForm, setOrgForm] = useState({
    organization_name: '',
    org_email: '',
    phone: '',
    state: '',
    city: '',
    website: '',
    description: '',
    admin_first_name: '',
    admin_last_name: '',
    admin_email: '',
    admin_password: '',
  })
  const [orgFormError, setOrgFormError] = useState('')

  const [newSkillName, setNewSkillName] = useState('')
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    message: '',
    target_role: 'all',
  })
  const [newPassword, setNewPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadAllAdminData()
  }, [])

  const loadAllAdminData = async () => {
    setLoading(true)
    try {
      const [orgRes, coordRes, userRes, skillRes, logRes] = await Promise.allSettled([
        api.get('/platform/organizations/'),
        api.get('/platform/coordinators/'),
        api.get('/platform/users/'),
        api.get('/platform/skills/'),
        api.get('/platform/audit-logs/'),
      ])

      if (orgRes.status === 'fulfilled') setOrganizations(orgRes.value.data.organizations || orgRes.value.data || [])
      if (coordRes.status === 'fulfilled') setCoordinators(coordRes.value.data.coordinators || coordRes.value.data || [])
      if (userRes.status === 'fulfilled') setUsers(userRes.value.data.users || userRes.value.data || [])
      if (skillRes.status === 'fulfilled') setSkills(skillRes.value.data.skills || skillRes.value.data || [])
      if (logRes.status === 'fulfilled') setAuditLogs(logRes.value.data.audit_logs || logRes.value.data || [])
    } catch (err) {
      console.error('Failed to load admin platform data', err)
    } finally {
      setLoading(false)
    }
  }

  const showNotice = (type, message) => {
    setFeedback({ type, message })
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000)
  }

  const handleOrgApproval = async (orgId, status) => {
    try {
      await api.patch(`/platform/organizations/${orgId}/approval/`, { approval_status: status })
      showNotice('success', t('adm.orgStatusNotice', { status: translateStatus(status) }))
      loadAllAdminData()
    } catch (err) {
      showNotice('error', t('adm.approvalFail', { detail: err.response?.data?.error || err.message }))
    }
  }

  const handleCreateOrganization = async (e) => {
    e.preventDefault()
    setOrgFormError('')
    // Validation
    if (!orgForm.organization_name.trim() || orgForm.organization_name.trim().length < 2) { setOrgFormError('Company name must be at least 2 characters.'); return }
    if (!orgForm.org_email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orgForm.org_email)) { setOrgFormError('Valid company email is required.'); return }
    if (!orgForm.phone.trim()) { setOrgFormError('Phone number is required.'); return }
    if (/[a-zA-Z]/.test(orgForm.phone.trim())) { setOrgFormError('Phone number must contain digits only.'); return }
    if (!/^\+?\d{9,15}$/.test(orgForm.phone.trim().replace(/\s/g, ''))) { setOrgFormError('Phone number must be 9–15 digits.'); return }
    if (!orgForm.state) { setOrgFormError('Please select a state / region.'); return }
    if (!orgForm.city) { setOrgFormError('Please select a city.'); return }
    if (orgForm.website.trim() && !/^https?:\/\/.+/.test(orgForm.website.trim())) { setOrgFormError('Website must start with http:// or https://.'); return }
    if (!orgForm.admin_first_name.trim() || !/^[a-zA-Z\s'-]{2,}$/.test(orgForm.admin_first_name.trim())) { setOrgFormError('Admin first name must contain letters only (min 2 chars).'); return }
    if (!orgForm.admin_last_name.trim() || !/^[a-zA-Z\s'-]{2,}$/.test(orgForm.admin_last_name.trim())) { setOrgFormError('Admin last name must contain letters only (min 2 chars).'); return }
    if (!orgForm.admin_email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orgForm.admin_email)) { setOrgFormError('Valid admin login email is required.'); return }
    if (!orgForm.admin_password || orgForm.admin_password.length < 8) { setOrgFormError('Admin password must be at least 8 characters.'); return }

    setSubmitting(true)
    try {
      await api.post('/platform/organizations/create/', {
        ...orgForm,
        address: `${orgForm.city}, ${orgForm.state}`,
      })
      showNotice('success', t('adm.orgCreatedNotice', { name: orgForm.organization_name }))
      setShowOrgModal(false)
      setOrgFormError('')
      setOrgForm({
        organization_name: '', org_email: '', phone: '', state: '', city: '',
        website: '', description: '', admin_first_name: '', admin_last_name: '',
        admin_email: '', admin_password: '',
      })
      loadAllAdminData()
    } catch (err) {
      setOrgFormError(err.response?.data?.error || t('adm.orgCreateFail', { detail: '' }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteOrganization = async (org) => {
    if (!window.confirm(`Delete "${org.organization_name}"? This cannot be undone.`)) return
    try {
      await api.delete(`/platform/organizations/${org.organization_id}/delete/`)
      showNotice('success', `"${org.organization_name}" deleted.`)
      loadAllAdminData()
    } catch (err) {
      showNotice('error', err.response?.data?.error || 'Failed to delete organization.')
    }
  }

  const handleDeleteCoordinator = async (c) => {
    if (!window.confirm(`Delete coordinator "${c.first_name} ${c.last_name}"? This cannot be undone.`)) return
    try {
      await api.delete(`/platform/coordinators/${c.coordinator_id}/delete/`)
      showNotice('success', `Coordinator "${c.first_name} ${c.last_name}" deleted.`)
      loadAllAdminData()
    } catch (err) {
      showNotice('error', err.response?.data?.error || 'Failed to delete coordinator.')
    }
  }

  const handleCreateSkill = async (e) => {
    e.preventDefault()
    if (!newSkillName.trim()) return
    setSubmitting(true)
    try {
      await api.post('/platform/skills/create/', { skill_name: newSkillName.trim() })
      showNotice('success', t('adm.skillCreatedNotice', { name: newSkillName.trim() }))
      setNewSkillName('')
      setShowSkillModal(false)
      loadAllAdminData()
    } catch (err) {
      showNotice('error', t('adm.skillCreateFail', { detail: err.response?.data?.error || err.message }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteSkill = async (skillId, skillName) => {
    try {
      await api.delete(`/platform/skills/${skillId}/`)
      showNotice('success', t('adm.skillRemovedNotice', { name: skillName }))
      loadAllAdminData()
    } catch (err) {
      showNotice('error', t('adm.skillRemoveFail', { detail: err.response?.data?.error || err.message }))
    }
  }

  const handleBroadcast = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await api.post('/platform/broadcast/', broadcastForm)
      showNotice('success', res.data.message || t('adm.broadcastSent'))
      setShowBroadcastModal(false)
      setBroadcastForm({ title: '', message: '', target_role: 'all' })
      loadAllAdminData()
    } catch (err) {
      showNotice('error', t('adm.broadcastFail', { detail: err.response?.data?.error || err.message }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (!selectedUserForPassword || !newPassword) return
    setSubmitting(true)
    try {
      await api.post(`/platform/users/${selectedUserForPassword.user_id}/reset-password/`, {
        new_password: newPassword,
      })
      showNotice('success', t('adm.passResetSuccess', { email: selectedUserForPassword.email }))
      setSelectedUserForPassword(null)
      setNewPassword('')
      loadAllAdminData()
    } catch (err) {
      showNotice('error', t('adm.passResetFail', { detail: err.response?.data?.error || err.message }))
    } finally {
      setSubmitting(false)
    }
  }

  const pendingOrgs = organizations.filter((o) => o.approval_status === 'pending').length
  const approvedOrgs = organizations.filter((o) => o.approval_status === 'approved').length
  const approvedUsers = users.filter((u) => u.role?.role_name !== 'Platform Admin').length

  const filteredOrgs = organizations.filter((org) => {
    if (orgFilter === 'all') return true
    return org.approval_status === orgFilter
  })

  const filteredUsers = users.filter((u) => {
    const roleMatch =
      userRoleFilter === 'all' ||
      (u.role?.role_name || u.role) === userRoleFilter
    const nameStr = `${u.first_name || ''} ${u.last_name || ''} ${u.email || ''}`.toLowerCase()
    const searchMatch = !userSearch || nameStr.includes(userSearch.toLowerCase())
    return roleMatch && searchMatch
  })

  const adminNavItems = [
    {
      id: 'dashboard',
      icon: '📊',
      label: 'Dashboard',
    },
    {
      id: 'organizations',
      icon: '🏢',
      label: formatNavLabel(t('adm.tabOrgs', { count: organizations.length })),
      badge: organizations.length,
    },
    {
      id: 'coordinators',
      icon: '🏛️',
      label: formatNavLabel(t('adm.tabCoords', { count: coordinators.length })),
      badge: coordinators.length,
    },
    {
      id: 'users',
      icon: '👥',
      label: formatNavLabel(t('adm.tabUsers', { count: users.length })),
      badge: users.length,
    },
    {
      id: 'skills',
      icon: '🛠',
      label: formatNavLabel(t('adm.tabSkills', { count: skills.length })),
      badge: skills.length,
    },
    {
      id: 'logs',
      icon: '📜',
      label: formatNavLabel(t('adm.tabLogs', { count: auditLogs.length })),
      badge: auditLogs.length,
    },
  ]

  return (
    <>
      <DashboardShell
        avatarInitials="PA"
        sidebarName={t('adm.title')}
        sidebarSub={t('adm.badge')}
        navItems={adminNavItems}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        heroBadge={t('adm.badge')}
        heroTitle={t('adm.title')}
        heroSub="Manage participating companies, review university coordinators, govern user accounts, and oversee system taxonomies."
        heroActions={
          <div className="dash-chat-user-wrap">
            <div className="dash-chat-user">
              <strong>{user?.email || t('adm.title')}</strong>
              <span>{t('adm.badge')} · {user?.email || ''}</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setShowSkillModal(true)}
                className="primary-button" style={{ fontSize: '13px', padding: '8px 16px' }}>
                {t('adm.addSkillBtn')}
              </button>
              <button type="button" onClick={() => setShowBroadcastModal(true)}
                className="primary-button" style={{ fontSize: '13px', padding: '8px 16px' }}>
                {t('adm.broadcastBtn')}
              </button>
            </div>
          </div>
        }
        kpis={[]}
      >

        {feedback.message && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '8px',
              marginBottom: '20px',
              fontWeight: 500,
              fontSize: '14px',
              background: feedback.type === 'error' ? 'rgba(255, 138, 128, 0.15)' : 'rgba(134, 239, 172, 0.15)',
              color: feedback.type === 'error' ? '#FF8A80' : '#86EFAC',
              border: `1px solid ${feedback.type === 'error' ? '#FF8A80' : '#86EFAC'}`,
            }}
          >
            {feedback.message}
          </div>
        )}

        {/* Tab 0: Dashboard */}
        {activeTab === 'dashboard' && (
          <section className="dash-section">
            {/* Stats row — 3 cards only */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '32px' }}>
              <div className="dash-kpi-card accent">
                <span className="stat-label">Pending Approvals</span>
                <strong className="stat-value" style={{ color: pendingOrgs > 0 ? '#F28C28' : '#FFB877' }}>{pendingOrgs}</strong>
              </div>
              <div className="dash-kpi-card">
                <span className="stat-label">University Coordinators</span>
                <strong className="stat-value">{coordinators.length}</strong>
              </div>
              <div className="dash-kpi-card">
                <span className="stat-label">Approved Users</span>
                <strong className="stat-value" style={{ color: '#86EFAC' }}>{approvedUsers}</strong>
              </div>
            </div>

            {/* Overview panels */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
              {/* Pending companies */}
              <div className="dash-card" style={{ padding: '20px' }}>
                <h3 style={{ color: '#FFB877', marginBottom: '14px', fontSize: '15px' }}>
                  🏢 Companies Pending Approval ({pendingOrgs})
                </h3>
                {organizations.filter(o => o.approval_status === 'pending').length === 0 ? (
                  <p style={{ color: '#ffffff', fontSize: '13px' }}>All companies have been reviewed.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {organizations.filter(o => o.approval_status === 'pending').slice(0, 5).map(org => (
                      <div key={org.organization_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1E1917', borderRadius: '6px', padding: '8px 12px' }}>
                        <div>
                          <strong style={{ color: '#ffffff', fontSize: '13px' }}>{org.organization_name}</strong>
                          <div style={{ fontSize: '11px', color: '#ffffff' }}>{org.email}</div>
                        </div>
                        <button onClick={() => { setOrgFilter('pending'); setActiveTab('organizations') }} className="btn-sm btn-accept" style={{ fontSize: '11px' }}>Review</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pending coordinators */}
              <div className="dash-card" style={{ padding: '20px' }}>
                <h3 style={{ color: '#FFB877', marginBottom: '14px', fontSize: '15px' }}>
                  🏛️ Coordinators Pending ({coordinators.filter(c => c.approval_status === 'pending' || !c.approval_status).length})
                </h3>
                {coordinators.filter(c => c.approval_status === 'pending' || !c.approval_status).length === 0 ? (
                  <p style={{ color: '#ffffff', fontSize: '13px' }}>All coordinators have been reviewed.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {coordinators.filter(c => c.approval_status === 'pending' || !c.approval_status).slice(0, 5).map(c => (
                      <div key={c.coordinator_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1E1917', borderRadius: '6px', padding: '8px 12px' }}>
                        <div>
                          <strong style={{ color: '#ffffff', fontSize: '13px' }}>{c.first_name} {c.last_name}</strong>
                          <div style={{ fontSize: '11px', color: '#ffffff' }}>{c.university_name}</div>
                        </div>
                        <button onClick={() => setActiveTab('coordinators')} className="btn-sm btn-accept" style={{ fontSize: '11px' }}>Review</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Platform summary */}
              <div className="dash-card" style={{ padding: '20px' }}>
                <h3 style={{ color: '#FFB877', marginBottom: '14px', fontSize: '15px' }}>📊 Platform Summary</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: '#ffffff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Total Companies</span><strong style={{ color: '#FFB877' }}>{organizations.length}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Approved Companies</span><strong style={{ color: '#86EFAC' }}>{approvedOrgs}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Total Users</span><strong style={{ color: '#FFB877' }}>{users.length}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>AI Skills Registered</span><strong style={{ color: '#FFB877' }}>{skills.length}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Audit Log Entries</span><strong style={{ color: '#FFB877' }}>{auditLogs.length}</strong>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Tab 1: Organizations */}
        {activeTab === 'organizations' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2>{t('adm.orgsTitle')}</h2>
                <p className="section-desc">{t('adm.orgsDesc')}</p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <select
                  value={orgFilter}
                  onChange={(e) => setOrgFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: '#1E1917',
                    border: '1px solid #3A302B',
                    color: '#ffffff',
                  }}
                >
                  <option value="all">{t('adm.filterAllOrgs', { count: organizations.length })}</option>
                  <option value="pending">{t('adm.filterPendingOrgs', { count: pendingOrgs })}</option>
                  <option value="approved">{t('adm.filterApprovedOrgs')}</option>
                  <option value="rejected">{t('adm.filterRejectedOrgs')}</option>
                </select>
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#D9731A', color: '#fff', border: 'none', padding: '8px 14px' }}
                  onClick={() => setShowOrgModal(true)}
                >
                  {t('adm.newOrgBtn')}
                </button>
              </div>
            </div>

            {loading ? (
              <p className="loading-text">{t('adm.loadingOrgs')}</p>
            ) : filteredOrgs.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('adm.noOrgsMatch')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>{t('adm.colOrg')}</th>
                      <th>{t('adm.colEmail')}</th>
                      <th>{t('adm.colLocation')}</th>
                      <th>{t('adm.colApproval')}</th>
                      <th>{t('adm.colRegistered')}</th>
                      <th>{t('adm.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrgs.map((org) => (
                      <tr key={org.organization_id}>
                        <td>
                          <strong>{org.organization_name}</strong>
                          <div style={{ fontSize: '11px', color: '#ffffff' }}>{org.website || t('adm.noWebsite')}</div>
                        </td>
                        <td>{org.email}</td>
                        <td>{[org.city, org.state].filter(Boolean).join(', ') || t('common.na')}</td>
                        <td>
                          <span className={`status-badge status-${org.approval_status}`}>
                            {translateStatus(org.approval_status)}
                          </span>
                        </td>
                        <td><small>{new Date(org.created_at).toLocaleDateString(lang === 'am' ? 'am-ET' : undefined)}</small></td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            {org.approval_status !== 'approved' && (
                              <button onClick={() => handleOrgApproval(org.organization_id, 'approved')} className="btn-sm btn-accept">
                                {t('adm.approve')}
                              </button>
                            )}
                            {org.approval_status !== 'rejected' && (
                              <button onClick={() => handleOrgApproval(org.organization_id, 'rejected')} className="btn-sm btn-reject">
                                {t('adm.reject')}
                              </button>
                            )}
                            <button onClick={() => handleDeleteOrganization(org)} className="btn-sm btn-reject">
                              Delete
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

        {/* Tab 2: University Coordinators */}
        {activeTab === 'coordinators' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2>{t('adm.coordsTitle')}</h2>
                <p className="section-desc">{t('adm.coordsDesc')}</p>
              </div>
            </div>

            {coordinators.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('adm.noCoords')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>{t('adm.colUniName')}</th>
                      <th>{t('adm.colDept')}</th>
                      <th>{t('adm.colCoordName')}</th>
                      <th>{t('adm.colOfficialEmail')}</th>
                      <th>{t('adm.colPhone')}</th>
                      <th>Status</th>
                      <th>{t('adm.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coordinators.map((c) => (
                      <tr key={c.coordinator_id}>
                        <td><strong>{translateUniversity(c.university_name)}</strong></td>
                        <td>{c.department ? translateDepartment(c.department) : t('coord.generalStudies')}</td>
                        <td>{c.first_name} {c.last_name}</td>
                        <td>{c.email}</td>
                        <td>{c.phone_number || t('common.na')}</td>
                        <td>
                          <span className={`status-badge status-${c.approval_status === 'approved' ? 'approved' : c.approval_status === 'rejected' ? 'rejected' : 'pending'}`}>
                            {c.approval_status || 'approved'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {(c.approval_status === 'pending' || !c.approval_status) && (
                              <>
                                <button className="btn-sm btn-accept" onClick={async () => {
                                  try { await api.patch(`/platform/coordinators/${c.coordinator_id}/approval/`, { approval_status: 'approved' }); showNotice('success', `${c.first_name} ${c.last_name} approved.`); loadAllAdminData() }
                                  catch (err) { showNotice('error', err.response?.data?.error || 'Failed.') }
                                }}>Approve</button>
                                <button className="btn-sm btn-reject" onClick={async () => {
                                  try { await api.patch(`/platform/coordinators/${c.coordinator_id}/approval/`, { approval_status: 'rejected' }); showNotice('success', `${c.first_name} ${c.last_name} rejected.`); loadAllAdminData() }
                                  catch (err) { showNotice('error', err.response?.data?.error || 'Failed.') }
                                }}>Reject</button>
                              </>
                            )}
                            <button className="btn-sm btn-reject" onClick={() => handleDeleteCoordinator(c)}>Delete</button>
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

        {/* Tab 3: Platform Users */}
        {activeTab === 'users' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2>{t('adm.usersTitle')}</h2>
                <p className="section-desc">{t('adm.usersDesc')}</p>
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder={t('adm.searchUserPh')}
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: '#1E1917',
                    border: '1px solid #3A302B',
                    color: '#ffffff',
                    width: '200px',
                  }}
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: '#1E1917',
                    border: '1px solid #3A302B',
                    color: '#ffffff',
                  }}
                >
                  <option value="all">{t('adm.allRoles', { count: users.length })}</option>
                  <option value="Candidate">{t('adm.roleCandidates')}</option>
                  <option value="Company Admin">{t('adm.roleCompanyAdmins')}</option>
                  <option value="Company Advisor">{t('adm.roleAdvisors')}</option>
                  <option value="University Coordinator">{t('adm.roleCoords')}</option>
                  <option value="Platform Admin">{t('adm.rolePlatformAdmins')}</option>
                </select>
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('adm.noUsersMatch')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>{t('adm.colUserId')}</th>
                      <th>{t('adm.colName')}</th>
                      <th>{t('adm.colUserEmail')}</th>
                      <th>{t('adm.colPhone')}</th>
                      <th>{t('adm.colUserRole')}</th>
                      <th>{t('adm.colCreated')}</th>
                      <th>{t('adm.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.user_id}>
                        <td>#{u.user_id}</td>
                        <td><strong>{u.first_name} {u.last_name}</strong></td>
                        <td>{u.email}</td>
                        <td>{u.phone_number || t('common.na')}</td>
                        <td>
                          <span className="role-pill-sm">
                            {translateRole(u.role?.role_name || u.role || 'User')}
                          </span>
                        </td>
                        <td><small>{new Date(u.created_at).toLocaleDateString(lang === 'am' ? 'am-ET' : undefined)}</small></td>
                        <td>
                          <button
                            className="btn-sm"
                            style={{ background: '#2E231D', border: '1px solid #3A302B', color: '#FFB877' }}
                            onClick={() => setSelectedUserForPassword({ user_id: u.user_id, email: u.email })}
                          >
                            {t('adm.resetPassword')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 4: AI Skills */}
        {activeTab === 'skills' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2>{t('adm.skillsTitle')}</h2>
                <p className="section-desc">{t('adm.skillsDesc')}</p>
              </div>
              <button
                type="button"
                className="action-btn"
                style={{ background: '#D9731A', color: '#fff', border: 'none', padding: '8px 14px' }}
                onClick={() => setShowSkillModal(true)}
              >
                {t('cand.addSkillBtn')}
              </button>
            </div>

            {skills.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('adm.noSkills')}</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px', marginTop: '16px' }}>
                {skills.map((s) => (
                  <div
                    key={s.skill_id}
                    style={{
                      background: '#141110',
                      border: '1px solid #2E231D',
                      borderRadius: '8px',
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <strong style={{ color: '#ffffff', display: 'block' }}>{s.skill_name}</strong>
                      <span style={{ fontSize: '11px', color: '#ffffff' }}>
                        {t('adm.linkedAssoc', { count: s.usage_count })}
                      </span>
                    </div>
                    {s.usage_count === 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSkill(s.skill_id, s.skill_name)}
                        title={t('adm.deleteUnusedSkill')}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#FF8A80',
                          cursor: 'pointer',
                          fontSize: '16px',
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Tab 5: Audit Trail */}
        {activeTab === 'logs' && (
          <section className="dash-section">
            <div className="section-header-row">
              <div>
                <h2>{t('adm.logsTitle')}</h2>
                <p className="section-desc">{t('adm.logsDesc')}</p>
              </div>
            </div>

            {auditLogs.length === 0 ? (
              <div className="empty-state-box">
                <p>{t('adm.noLogs')}</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>{t('adm.colTime')}</th>
                      <th>{t('adm.colAction')}</th>
                      <th>{t('adm.colEntity')}</th>
                      <th>{t('adm.colDetails')}</th>
                      <th>{t('adm.colIp')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.audit_id}>
                        <td><small>{new Date(log.created_at).toLocaleString(lang === 'am' ? 'am-ET' : undefined)}</small></td>
                        <td>
                          <span className="log-action-tag">{log.action}</span>
                        </td>
                        <td>{log.entity_type ? `${log.entity_type} #${log.entity_id || ''}` : t('adm.systemEntity')}</td>
                        <td style={{ maxWidth: '320px', fontSize: '12px' }}>{log.details}</td>
                        <td><code>{log.ip_address || '127.0.0.1'}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </DashboardShell>

      {showOrgModal && (
        <div className="modal-backdrop">
          <div className="modal-card modal-wide">
            <h3>{t('adm.provTitle')}</h3>
            <p className="modal-sub">{t('adm.provSub')}</p>

            <form onSubmit={handleCreateOrganization}>
              {orgFormError && <div className="feedback-banner" style={{ marginBottom: '14px', background: 'rgba(255,138,128,0.15)', borderColor: '#FF8A80', color: '#FF8A80' }}>{orgFormError}</div>}
              <h4 style={{ color: '#FFB877', margin: '14px 0 8px', fontSize: '14px' }}>{t('adm.orgDetails')}</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-field">
                  <label>{t('adm.orgName')} *</label>
                  <input type="text" required value={orgForm.organization_name} onChange={(e) => setOrgForm({ ...orgForm, organization_name: e.target.value })} placeholder="e.g. Ethio Telecom" />
                </div>
                <div className="form-field">
                  <label>{t('adm.orgEmail')} *</label>
                  <input type="email" required value={orgForm.org_email} onChange={(e) => setOrgForm({ ...orgForm, org_email: e.target.value })} placeholder="company@email.com" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                <div className="form-field">
                  <label>Phone *</label>
                  <input type="tel" required value={orgForm.phone} onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })} placeholder="+251 115 000 000" />
                </div>
                <div className="form-field">
                  <label>{t('adm.website')}</label>
                  <input type="text" value={orgForm.website} onChange={(e) => setOrgForm({ ...orgForm, website: e.target.value })} placeholder="https://company.com" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                <div className="form-field">
                  <label>State / Region *</label>
                  <select required value={orgForm.state} onChange={(e) => setOrgForm({ ...orgForm, state: e.target.value, city: '' })} style={{ padding: '10px', borderRadius: '6px', background: '#1E1917', border: '1px solid #3A302B', color: '#fff' }}>
                    <option value="">Select state / region</option>
                    {ADM_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>City *</label>
                  <select required value={orgForm.city} onChange={(e) => setOrgForm({ ...orgForm, city: e.target.value })} disabled={!orgForm.state} style={{ padding: '10px', borderRadius: '6px', background: '#1E1917', border: '1px solid #3A302B', color: '#fff' }}>
                    <option value="">Select city</option>
                    {(ADM_CITIES_BY_STATE[orgForm.state] || []).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <h4 style={{ color: '#FFB877', margin: '20px 0 8px', fontSize: '14px' }}>{t('adm.adminAccount')}</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-field">
                  <label>{t('adm.adminFirst')} *</label>
                  <input type="text" required value={orgForm.admin_first_name} onChange={(e) => setOrgForm({ ...orgForm, admin_first_name: e.target.value })} placeholder="First name" />
                </div>
                <div className="form-field">
                  <label>{t('adm.adminLast')} *</label>
                  <input type="text" required value={orgForm.admin_last_name} onChange={(e) => setOrgForm({ ...orgForm, admin_last_name: e.target.value })} placeholder="Last name" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                <div className="form-field">
                  <label>{t('adm.adminEmail')} *</label>
                  <input type="email" required value={orgForm.admin_email} onChange={(e) => setOrgForm({ ...orgForm, admin_email: e.target.value })} placeholder="admin@company.com" />
                </div>
                <PasswordInput label={`${t('adm.adminPass')} *`} required value={orgForm.admin_password} onChange={(e) => setOrgForm({ ...orgForm, admin_password: e.target.value })} placeholder={t('adm.tempPassPh')} />
              </div>

              <div className="modal-buttons" style={{ marginTop: '24px' }}>
                <button type="button" className="action-btn" style={{ background: '#3A302B', color: '#fff', border: 'none' }} onClick={() => { setShowOrgModal(false); setOrgFormError('') }}>{t('common.cancel')}</button>
                <button type="submit" disabled={submitting} className="action-btn" style={{ background: 'linear-gradient(135deg, #E07A1F, #B85A14)', color: '#ffffff', border: 'none' }}>
                  {submitting ? t('adm.provisioning') : t('adm.provisionConfirm')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSkillModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{t('adm.skillModalTitle')}</h3>
            <p className="modal-sub">{t('adm.skillModalSub')}</p>

            <form onSubmit={handleCreateSkill}>
              <div className="form-field">
                <label>{t('adm.skillNameLabel')}</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  placeholder={t('adm.skillNamePh')}
                />
              </div>

              <div className="modal-buttons">
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#3A302B', color: '#fff', border: 'none' }}
                  onClick={() => setShowSkillModal(false)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="action-btn"
                  style={{ background: '#D9731A', color: '#fff', border: 'none' }}
                >
                  {submitting ? t('adm.adding') : t('adm.addSkillConfirm')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBroadcastModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{t('adm.broadcastTitle')}</h3>
            <p className="modal-sub">{t('adm.broadcastSub')}</p>

            <form onSubmit={handleBroadcast}>
              <div className="form-field">
                <label>{t('adm.targetAudience')}</label>
                <select
                  value={broadcastForm.target_role}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, target_role: e.target.value })}
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', background: '#1E1917', border: '1px solid #3A302B', color: '#fff' }}
                >
                  <option value="all">{t('adm.audAll')}</option>
                  <option value="Candidate">{t('adm.audCand')}</option>
                  <option value="Company Admin">{t('adm.audComp')}</option>
                  <option value="University Coordinator">{t('adm.audCoord')}</option>
                  <option value="Company Advisor">{t('adm.audAdv')}</option>
                </select>
              </div>

              <div className="form-field" style={{ marginTop: '12px' }}>
                <label>{t('adm.annTitle')}</label>
                <input
                  type="text"
                  required
                  value={broadcastForm.title}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                  placeholder={t('adm.annTitlePh')}
                />
              </div>

              <div className="form-field" style={{ marginTop: '12px' }}>
                <label>{t('adm.annMsg')}</label>
                <textarea
                  required
                  rows="4"
                  value={broadcastForm.message}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
                  placeholder={t('adm.annMsgPh')}
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', background: '#1E1917', border: '1px solid #3A302B', color: '#fff' }}
                />
              </div>

              <div className="modal-buttons">
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#3A302B', color: '#fff', border: 'none' }}
                  onClick={() => setShowBroadcastModal(false)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="action-btn"
                  style={{ background: 'linear-gradient(135deg, #E07A1F, #B85A14)', color: '#ffffff', border: 'none' }}
                >
                  {submitting ? t('adm.sending') : t('adm.sendBroadcast')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedUserForPassword && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>{t('adm.resetModalTitle')}</h3>
            <p className="modal-sub">
              {t('adm.resetModalSub', { email: selectedUserForPassword.email })}
            </p>

            <form onSubmit={handleResetPassword}>
              <PasswordInput
                label={t('adm.newPassLabel')}
                required
                autoFocus
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('adm.newPassPh')}
              />

              <div className="modal-buttons">
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#3A302B', color: '#fff', border: 'none' }}
                  onClick={() => {
                    setSelectedUserForPassword(null)
                    setNewPassword('')
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="action-btn"
                  style={{ background: '#D9731A', color: '#fff', border: 'none' }}
                >
                  {submitting ? t('adm.resetting') : t('adm.updatePassBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
