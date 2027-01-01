import React, { useState, useEffect } from 'react'
import DashboardShell, { formatNavLabel } from '../components/DashboardShell'
import api from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useAuth } from '../context/AuthContext'
import PasswordInput from '../components/PasswordInput'

export default function AdminDashboard() {
  const { lang, t, translateRole, translateStatus, translateUniversity, translateDepartment } = useLanguage()
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('organizations')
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

  const [orgForm, setOrgForm] = useState({
    organization_name: '',
    org_email: '',
    phone: '',
    address: '',
    website: '',
    description: '',
    admin_first_name: '',
    admin_last_name: '',
    admin_email: '',
    admin_password: '',
  })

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
    setSubmitting(true)
    try {
      await api.post('/platform/organizations/create/', orgForm)
      showNotice('success', t('adm.orgCreatedNotice', { name: orgForm.organization_name }))
      setShowOrgModal(false)
      setOrgForm({
        organization_name: '',
        org_email: '',
        phone: '',
        address: '',
        website: '',
        description: '',
        admin_first_name: '',
        admin_last_name: '',
        admin_email: '',
        admin_password: '',
      })
      loadAllAdminData()
    } catch (err) {
      showNotice('error', t('adm.orgCreateFail', { detail: err.response?.data?.error || err.message }))
    } finally {
      setSubmitting(false)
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
        heroSub={t('adm.subtitle')}
        heroActions={
          <>
            <div className="dash-chat-user-wrap" style={{ marginBottom: '10px' }}>
              <div className="dash-chat-user">
                <strong>{user?.email || t('adm.title')}</strong>
                <span>{t('adm.badge')} · {user?.email || ''}</span>
              </div>
            </div>
            <button
              type="button"
              className="action-btn"
              style={{ background: 'linear-gradient(135deg, #E07A1F, #B85A14)', color: '#ffffff', border: 'none' }}
              onClick={() => setShowOrgModal(true)}
            >
              {t('adm.provisionBtn')}
            </button>
            <button
              type="button"
              className="action-btn"
              style={{ background: '#2E231D', color: '#ffffff', border: '1px solid #3A302B' }}
              onClick={() => setShowSkillModal(true)}
            >
              {t('adm.addSkillBtn')}
            </button>
            <button
              type="button"
              className="action-btn"
              style={{ background: '#2E231D', color: '#ffffff', border: '1px solid #3A302B' }}
              onClick={() => setShowBroadcastModal(true)}
            >
              {t('adm.broadcastBtn')}
            </button>
          </>
        }
        kpis={[
          { label: t('adm.statPending'), value: pendingOrgs, accent: true, valueColor: pendingOrgs > 0 ? '#F28C28' : '#FFB877' },
          { label: t('adm.statCoords'), value: coordinators.length },
          { label: t('adm.statUsers'), value: users.length },
          { label: t('adm.statSkills'), value: skills.length },
          { label: t('adm.statLogs'), value: auditLogs.length },
        ]}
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
                        <td>{org.address || t('common.na')}</td>
                        <td>
                          <span className={`status-badge status-${org.approval_status}`}>
                            {translateStatus(org.approval_status)}
                          </span>
                        </td>
                        <td><small>{new Date(org.created_at).toLocaleDateString(lang === 'am' ? 'am-ET' : undefined)}</small></td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            {org.approval_status !== 'approved' && (
                              <button
                                onClick={() => handleOrgApproval(org.organization_id, 'approved')}
                                className="btn-sm btn-accept"
                              >
                                {t('adm.approve')}
                              </button>
                            )}
                            {org.approval_status !== 'rejected' && (
                              <button
                                onClick={() => handleOrgApproval(org.organization_id, 'rejected')}
                                className="btn-sm btn-reject"
                              >
                                {t('adm.reject')}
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
                      <th>{t('adm.colCoordId')}</th>
                      <th>{t('adm.colUniName')}</th>
                      <th>{t('adm.colDept')}</th>
                      <th>{t('adm.colCoordName')}</th>
                      <th>{t('adm.colOfficialEmail')}</th>
                      <th>{t('adm.colPhone')}</th>
                      <th>{t('adm.colVerifs')}</th>
                      <th>Status</th>
                      <th>{t('adm.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coordinators.map((c) => (
                      <tr key={c.coordinator_id}>
                        <td><code>{c.staff_id || '—'}</code></td>
                        <td><strong>{translateUniversity(c.university_name)}</strong></td>
                        <td>{c.department ? translateDepartment(c.department) : t('coord.generalStudies')}</td>
                        <td>{c.first_name} {c.last_name}</td>
                        <td>{c.email}</td>
                        <td>{c.phone_number || t('common.na')}</td>
                        <td>
                          <span className="role-pill-sm" style={{ background: '#2E231D', color: '#FFB877' }}>
                            {t('adm.requestsCount', { count: c.verifications_count })}
                          </span>
                        </td>
                        <td>
                          <span className={`status-badge status-${c.approval_status === 'approved' ? 'approved' : c.approval_status === 'rejected' ? 'rejected' : 'pending'}`}>
                            {c.approval_status || 'approved'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {(c.approval_status === 'pending' || !c.approval_status) && (
                              <>
                                <button
                                  className="btn-sm btn-accept"
                                  onClick={async () => {
                                    try {
                                      await api.patch(`/platform/coordinators/${c.coordinator_id}/approval/`, { approval_status: 'approved' })
                                      showNotice('success', `${c.first_name} ${c.last_name} approved.`)
                                      loadAllAdminData()
                                    } catch (err) {
                                      showNotice('error', err.response?.data?.error || 'Failed.')
                                    }
                                  }}
                                >
                                  Approve
                                </button>
                                <button
                                  className="btn-sm btn-reject"
                                  onClick={async () => {
                                    try {
                                      await api.patch(`/platform/coordinators/${c.coordinator_id}/approval/`, { approval_status: 'rejected' })
                                      showNotice('success', `${c.first_name} ${c.last_name} rejected.`)
                                      loadAllAdminData()
                                    } catch (err) {
                                      showNotice('error', err.response?.data?.error || 'Failed.')
                                    }
                                  }}
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            <button
                              className="btn-sm"
                              style={{ background: '#2E231D', border: '1px solid #3A302B', color: '#FFB877' }}
                              onClick={() => setSelectedUserForPassword({ user_id: c.user_id, email: c.email })}
                            >
                              {t('adm.resetPassword')}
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
              <h4 style={{ color: '#FFB877', margin: '14px 0 8px', fontSize: '14px' }}>{t('adm.orgDetails')}</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-field">
                  <label>{t('adm.orgName')}</label>
                  <input
                    type="text"
                    required
                    value={orgForm.organization_name}
                    onChange={(e) => setOrgForm({ ...orgForm, organization_name: e.target.value })}
                    placeholder={t('adm.orgNamePh')}
                  />
                </div>
                <div className="form-field">
                  <label>{t('adm.orgEmail')}</label>
                  <input
                    type="email"
                    required
                    value={orgForm.org_email}
                    onChange={(e) => setOrgForm({ ...orgForm, org_email: e.target.value })}
                    placeholder={t('adm.orgEmailPh')}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                <div className="form-field">
                  <label>{t('adm.website')}</label>
                  <input
                    type="text"
                    value={orgForm.website}
                    onChange={(e) => setOrgForm({ ...orgForm, website: e.target.value })}
                    placeholder="https://company.com"
                  />
                </div>
                <div className="form-field">
                  <label>{t('adm.phone')}</label>
                  <input
                    type="text"
                    value={orgForm.phone}
                    onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })}
                    placeholder="+251 115 000 000"
                  />
                </div>
              </div>

              <div className="form-field" style={{ marginTop: '10px' }}>
                <label>{t('adm.officeAddress')}</label>
                <input
                  type="text"
                  value={orgForm.address}
                  onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })}
                  placeholder={t('adm.officeAddressPh')}
                />
              </div>

              <h4 style={{ color: '#FFB877', margin: '20px 0 8px', fontSize: '14px' }}>{t('adm.adminAccount')}</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-field">
                  <label>{t('adm.adminFirst')}</label>
                  <input
                    type="text"
                    required
                    value={orgForm.admin_first_name}
                    onChange={(e) => setOrgForm({ ...orgForm, admin_first_name: e.target.value })}
                    placeholder={t('comp.advFirstName')}
                  />
                </div>
                <div className="form-field">
                  <label>{t('adm.adminLast')}</label>
                  <input
                    type="text"
                    required
                    value={orgForm.admin_last_name}
                    onChange={(e) => setOrgForm({ ...orgForm, admin_last_name: e.target.value })}
                    placeholder={t('comp.advLastName')}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                <div className="form-field">
                  <label>{t('adm.adminEmail')}</label>
                  <input
                    type="email"
                    required
                    value={orgForm.admin_email}
                    onChange={(e) => setOrgForm({ ...orgForm, admin_email: e.target.value })}
                    placeholder="admin@company.com"
                  />
                </div>
                <PasswordInput
                  label={t('adm.adminPass')}
                  required
                  value={orgForm.admin_password}
                  onChange={(e) => setOrgForm({ ...orgForm, admin_password: e.target.value })}
                  placeholder={t('adm.tempPassPh')}
                />
              </div>

              <div className="modal-buttons" style={{ marginTop: '24px' }}>
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#3A302B', color: '#fff', border: 'none' }}
                  onClick={() => setShowOrgModal(false)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="action-btn"
                  style={{ background: 'linear-gradient(135deg, #E07A1F, #B85A14)', color: '#ffffff', border: 'none' }}
                >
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
