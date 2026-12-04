import React, { useState, useEffect } from 'react'
import Navbar from '../components/Navbar'
import api from '../api/client'

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('organizations')
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState({ type: '', message: '' })

  // Platform Data
  const [organizations, setOrganizations] = useState([])
  const [coordinators, setCoordinators] = useState([])
  const [users, setUsers] = useState([])
  const [skills, setSkills] = useState([])
  const [auditLogs, setAuditLogs] = useState([])

  // Filters & Search
  const [orgFilter, setOrgFilter] = useState('all')
  const [userRoleFilter, setUserRoleFilter] = useState('all')
  const [userSearch, setUserSearch] = useState('')

  // Modals
  const [showOrgModal, setShowOrgModal] = useState(false)
  const [showSkillModal, setShowSkillModal] = useState(false)
  const [showBroadcastModal, setShowBroadcastModal] = useState(false)
  const [selectedUserForPassword, setSelectedUserForPassword] = useState(null)

  // Form States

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

      if (orgRes.status === 'fulfilled') {
        setOrganizations(orgRes.value.data.organizations || orgRes.value.data || [])
      }
      if (coordRes.status === 'fulfilled') {
        setCoordinators(coordRes.value.data.coordinators || coordRes.value.data || [])
      }
      if (userRes.status === 'fulfilled') {
        setUsers(userRes.value.data.users || userRes.value.data || [])
      }
      if (skillRes.status === 'fulfilled') {
        setSkills(skillRes.value.data.skills || skillRes.value.data || [])
      }
      if (logRes.status === 'fulfilled') {
        setAuditLogs(logRes.value.data.audit_logs || logRes.value.data || [])
      }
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

  // 1. Organization Approval
  const handleOrgApproval = async (orgId, status) => {
    try {
      await api.patch(`/platform/organizations/${orgId}/approval/`, { approval_status: status })
      showNotice('success', `Organization has been ${status}!`)
      loadAllAdminData()
    } catch (err) {
      showNotice('error', 'Approval action failed: ' + (err.response?.data?.error || err.message))
    }
  }

  // 3. Create Direct Organization & Admin
  const handleCreateOrganization = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/platform/organizations/create/', orgForm)
      showNotice('success', `Organization '${orgForm.organization_name}' created and authorized!`)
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
      showNotice('error', 'Failed to create organization: ' + (err.response?.data?.error || err.message))
    } finally {
      setSubmitting(false)
    }
  }

  // 4. Create Skill
  const handleCreateSkill = async (e) => {
    e.preventDefault()
    if (!newSkillName.trim()) return
    setSubmitting(true)
    try {
      await api.post('/platform/skills/create/', { skill_name: newSkillName.trim() })
      showNotice('success', `Skill '${newSkillName.trim()}' added to taxonomy!`)
      setNewSkillName('')
      setShowSkillModal(false)
      loadAllAdminData()
    } catch (err) {
      showNotice('error', 'Failed to add skill: ' + (err.response?.data?.error || err.message))
    } finally {
      setSubmitting(false)
    }
  }

  // 5. Delete Skill
  const handleDeleteSkill = async (skillId, skillName) => {
    if (!window.confirm(`Are you sure you want to remove '${skillName}' from the skills taxonomy?`)) return
    try {
      await api.delete(`/platform/skills/${skillId}/`)
      showNotice('success', `Skill '${skillName}' removed!`)
      loadAllAdminData()
    } catch (err) {
      showNotice('error', 'Failed to remove skill: ' + (err.response?.data?.error || err.message))
    }
  }

  // 6. Broadcast Announcement
  const handleBroadcast = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await api.post('/platform/broadcast/', broadcastForm)
      showNotice('success', res.data.message || 'Broadcast announcement delivered!')
      setShowBroadcastModal(false)
      setBroadcastForm({ title: '', message: '', target_role: 'all' })
      loadAllAdminData()
    } catch (err) {
      showNotice('error', 'Failed to broadcast announcement: ' + (err.response?.data?.error || err.message))
    } finally {
      setSubmitting(false)
    }
  }

  // 7. Reset User Password
  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (!selectedUserForPassword || !newPassword) return
    setSubmitting(true)
    try {
      await api.post(`/platform/users/${selectedUserForPassword.user_id}/reset-password/`, {
        new_password: newPassword,
      })
      showNotice('success', `Password for ${selectedUserForPassword.email} reset successfully!`)
      setSelectedUserForPassword(null)
      setNewPassword('')
      loadAllAdminData()
    } catch (err) {
      showNotice('error', 'Failed to reset password: ' + (err.response?.data?.error || err.message))
    } finally {
      setSubmitting(false)
    }
  }

  // Filtered Lists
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

  return (
    <div className="dashboard-layout">
      <Navbar />

      <div className="dashboard-content">
        {/* Hero Section */}
        <header className="dashboard-hero">
          <div className="dash-hero-info">
            <span className="dash-badge">Platform Administrator</span>
            <h1>System Governance & Operations</h1>
            <p className="dash-sub">
              Manage participating organizations, review university coordinators, govern user accounts, and oversee system taxonomies.
            </p>

            {/* Quick Action Buttons */}
            <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="action-btn"
                style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', border: 'none' }}
                onClick={() => setShowOrgModal(true)}
              >
                🏢 + Provision Company
              </button>
              <button
                type="button"
                className="action-btn"
                style={{ background: '#1e293b', color: '#cbd5e1', border: '1px solid #334155' }}
                onClick={() => setShowSkillModal(true)}
              >
                💡 + Add Skill
              </button>
              <button
                type="button"
                className="action-btn"
                style={{ background: '#1e293b', color: '#f59e0b', border: '1px solid #78350f' }}
                onClick={() => setShowBroadcastModal(true)}
              >
                📢 Broadcast Announcement
              </button>
            </div>
          </div>

          {/* Metric Stats */}
          <div className="dash-stats-grid">
            <div className="dash-stat-box">
              <span className="stat-label">Pending Approvals</span>
              <strong className="stat-value" style={{ color: pendingOrgs > 0 ? '#f59e0b' : '#38bdf8' }}>
                {pendingOrgs}
              </strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Coordinators</span>
              <strong className="stat-value">{coordinators.length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Total Users</span>
              <strong className="stat-value">{users.length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">AI Skills</span>
              <strong className="stat-value">{skills.length}</strong>
            </div>
            <div className="dash-stat-box">
              <span className="stat-label">Audit Logs</span>
              <strong className="stat-value">{auditLogs.length}</strong>
            </div>
          </div>
        </header>

        {/* Feedback Alert Banner */}
        {feedback.message && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '8px',
              marginBottom: '20px',
              fontWeight: 500,
              fontSize: '14px',
              background: feedback.type === 'error' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
              color: feedback.type === 'error' ? '#f87171' : '#34d399',
              border: `1px solid ${feedback.type === 'error' ? '#ef4444' : '#10b981'}`,
            }}
          >
            {feedback.message}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="dash-tabs">
          <button
            className={`dash-tab ${activeTab === 'organizations' ? 'active' : ''}`}
            onClick={() => setActiveTab('organizations')}
          >
            🏢 Organizations ({organizations.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'coordinators' ? 'active' : ''}`}
            onClick={() => setActiveTab('coordinators')}
          >
            🎓 University Coordinators ({coordinators.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            👥 Platform Users ({users.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'skills' ? 'active' : ''}`}
            onClick={() => setActiveTab('skills')}
          >
            💡 AI Skills Taxonomy ({skills.length})
          </button>
          <button
            className={`dash-tab ${activeTab === 'logs' ? 'active' : ''}`}
            onClick={() => setActiveTab('logs')}
          >
            📜 Audit Trail ({auditLogs.length})
          </button>
        </div>

        {/* Tab 1: Organizations */}
        {activeTab === 'organizations' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2>Participating Organizations</h2>
                <p className="section-desc">Review and approve company profiles authorized to recruit interns.</p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <select
                  value={orgFilter}
                  onChange={(e) => setOrgFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: '#131b2e',
                    border: '1px solid #243354',
                    color: '#e2e8f0',
                  }}
                >
                  <option value="all">All Statuses ({organizations.length})</option>
                  <option value="pending">Pending Review ({pendingOrgs})</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#3b82f6', color: '#fff', border: 'none', padding: '8px 14px' }}
                  onClick={() => setShowOrgModal(true)}
                >
                  + New Organization
                </button>
              </div>
            </div>

            {loading ? (
              <p className="loading-text">Loading organizations...</p>
            ) : filteredOrgs.length === 0 ? (
              <div className="empty-state-box">
                <p>No organizations match the selected criteria.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Organization</th>
                      <th>Contact Email</th>
                      <th>Location</th>
                      <th>Approval Status</th>
                      <th>Registered</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrgs.map((org) => (
                      <tr key={org.organization_id}>
                        <td>
                          <strong>{org.organization_name}</strong>
                          <div style={{ fontSize: '11px', color: '#8899b8' }}>{org.website || 'No website'}</div>
                        </td>
                        <td>{org.email}</td>
                        <td>{org.address || 'N/A'}</td>
                        <td>
                          <span className={`status-badge status-${org.approval_status}`}>
                            {org.approval_status.toUpperCase()}
                          </span>
                        </td>
                        <td><small>{new Date(org.created_at).toLocaleDateString()}</small></td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            {org.approval_status !== 'approved' && (
                              <button
                                onClick={() => handleOrgApproval(org.organization_id, 'approved')}
                                className="btn-sm btn-accept"
                              >
                                Approve
                              </button>
                            )}
                            {org.approval_status !== 'rejected' && (
                              <button
                                onClick={() => handleOrgApproval(org.organization_id, 'rejected')}
                                className="btn-sm btn-reject"
                              >
                                Reject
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
                <h2>University Coordinators</h2>
                <p className="section-desc">Institution representatives responsible for verifying students for academic internship placements.</p>
              </div>
            </div>

            {coordinators.length === 0 ? (
              <div className="empty-state-box">
                <p>No University Coordinators registered yet.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Coordinator ID</th>
                      <th>University Name</th>
                      <th>Department</th>
                      <th>Coordinator Name</th>
                      <th>Official Email</th>
                      <th>Phone</th>
                      <th>Verifications Handled</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coordinators.map((c) => (
                      <tr key={c.coordinator_id}>
                        <td><code>{c.staff_id || '—'}</code></td>
                        <td><strong>{c.university_name}</strong></td>
                        <td>{c.department || 'General / Academic'}</td>
                        <td>{c.first_name} {c.last_name}</td>
                        <td>{c.email}</td>
                        <td>{c.phone_number || 'N/A'}</td>
                        <td>
                          <span className="role-pill-sm" style={{ background: '#1e293b', color: '#38bdf8' }}>
                            {c.verifications_count} requests
                          </span>
                        </td>
                        <td>
                          <button
                            className="btn-sm"
                            style={{ background: '#1e293b', border: '1px solid #334155', color: '#93c5fd' }}
                            onClick={() => setSelectedUserForPassword({ user_id: c.user_id, email: c.email })}
                          >
                            Reset Password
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

        {/* Tab 3: Platform Users */}
        {activeTab === 'users' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2>System User Directory</h2>
                <p className="section-desc">All user accounts across Candidates, Company Admins, Advisors, Coordinators, and Platform Admins.</p>
              </div>

              {/* Filters */}
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Search user or email..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: '#131b2e',
                    border: '1px solid #243354',
                    color: '#e2e8f0',
                    width: '200px',
                  }}
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: '#131b2e',
                    border: '1px solid #243354',
                    color: '#e2e8f0',
                  }}
                >
                  <option value="all">All Roles ({users.length})</option>
                  <option value="Candidate">Candidates</option>
                  <option value="Company Admin">Company Admins</option>
                  <option value="Company Advisor">Company Advisors</option>
                  <option value="University Coordinator">University Coordinators</option>
                  <option value="Platform Admin">Platform Admins</option>
                </select>
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="empty-state-box">
                <p>No users matching the filters.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>User ID</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Assigned Role</th>
                      <th>Created Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.user_id}>
                        <td>#{u.user_id}</td>
                        <td><strong>{u.first_name} {u.last_name}</strong></td>
                        <td>{u.email}</td>
                        <td>{u.phone_number || 'N/A'}</td>
                        <td>
                          <span className="role-pill-sm">
                            {u.role?.role_name || u.role || 'User'}
                          </span>
                        </td>
                        <td><small>{new Date(u.created_at).toLocaleDateString()}</small></td>
                        <td>
                          <button
                            className="btn-sm"
                            style={{ background: '#1e293b', border: '1px solid #334155', color: '#93c5fd' }}
                            onClick={() => setSelectedUserForPassword({ user_id: u.user_id, email: u.email })}
                          >
                            Reset Password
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

        {/* Tab 4: AI Skills & Taxonomy */}
        {activeTab === 'skills' && (
          <section className="dash-section">
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2>AI Skill Taxonomy & Knowledge Base</h2>
                <p className="section-desc">Skills indexed by the AI matching engine to calculate suitability scores for candidates and positions.</p>
              </div>
              <button
                type="button"
                className="action-btn"
                style={{ background: '#3b82f6', color: '#fff', border: 'none', padding: '8px 14px' }}
                onClick={() => setShowSkillModal(true)}
              >
                + Add Skill
              </button>
            </div>

            {skills.length === 0 ? (
              <div className="empty-state-box">
                <p>No skills recorded in taxonomy.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px', marginTop: '16px' }}>
                {skills.map((s) => (
                  <div
                    key={s.skill_id}
                    style={{
                      background: '#0f172a',
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <strong style={{ color: '#f1f5f9', display: 'block' }}>{s.skill_name}</strong>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>
                        {s.usage_count} linked associations
                      </span>
                    </div>
                    {s.usage_count === 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSkill(s.skill_id, s.skill_name)}
                        title="Delete unused skill"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#ef4444',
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
                <h2>Security & Compliance Audit Trail</h2>
                <p className="section-desc">Immutable history of user logins, approvals, evaluations, certificates, and system updates.</p>
              </div>
            </div>

            {auditLogs.length === 0 ? (
              <div className="empty-state-box">
                <p>No audit logs recorded yet.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Action</th>
                      <th>Entity</th>
                      <th>Details</th>
                      <th>Origin IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.audit_id}>
                        <td><small>{new Date(log.created_at).toLocaleString()}</small></td>
                        <td>
                          <span className="log-action-tag">{log.action}</span>
                        </td>
                        <td>{log.entity_type ? `${log.entity_type} #${log.entity_id || ''}` : 'System'}</td>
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
      </div>

      {/* MODAL 2: Provision Company & Admin */}
      {showOrgModal && (
        <div className="modal-backdrop">
          <div className="modal-card modal-wide">
            <h3>Directly Provision Organization</h3>
            <p className="modal-sub">Create and automatically approve a corporate employer and its primary administrator account.</p>

            <form onSubmit={handleCreateOrganization}>
              <h4 style={{ color: '#93c5fd', margin: '14px 0 8px', fontSize: '14px' }}>🏢 Organization Details</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-field">
                  <label>Organization Name</label>
                  <input
                    type="text"
                    required
                    value={orgForm.organization_name}
                    onChange={(e) => setOrgForm({ ...orgForm, organization_name: e.target.value })}
                    placeholder="e.g. Ethio Telecom"
                  />
                </div>
                <div className="form-field">
                  <label>Organization Email</label>
                  <input
                    type="email"
                    required
                    value={orgForm.org_email}
                    onChange={(e) => setOrgForm({ ...orgForm, org_email: e.target.value })}
                    placeholder="info@ethiotelecom.et"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                <div className="form-field">
                  <label>Website</label>
                  <input
                    type="text"
                    value={orgForm.website}
                    onChange={(e) => setOrgForm({ ...orgForm, website: e.target.value })}
                    placeholder="https://company.com"
                  />
                </div>
                <div className="form-field">
                  <label>Phone</label>
                  <input
                    type="text"
                    value={orgForm.phone}
                    onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })}
                    placeholder="+251 115 000 000"
                  />
                </div>
              </div>

              <div className="form-field" style={{ marginTop: '10px' }}>
                <label>Office Address</label>
                <input
                  type="text"
                  value={orgForm.address}
                  onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })}
                  placeholder="Bole Sub-city, Addis Ababa"
                />
              </div>

              <h4 style={{ color: '#93c5fd', margin: '20px 0 8px', fontSize: '14px' }}>👤 Company Admin Account</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-field">
                  <label>Admin First Name</label>
                  <input
                    type="text"
                    required
                    value={orgForm.admin_first_name}
                    onChange={(e) => setOrgForm({ ...orgForm, admin_first_name: e.target.value })}
                    placeholder="First name"
                  />
                </div>
                <div className="form-field">
                  <label>Admin Last Name</label>
                  <input
                    type="text"
                    required
                    value={orgForm.admin_last_name}
                    onChange={(e) => setOrgForm({ ...orgForm, admin_last_name: e.target.value })}
                    placeholder="Last name"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                <div className="form-field">
                  <label>Admin Login Email</label>
                  <input
                    type="email"
                    required
                    value={orgForm.admin_email}
                    onChange={(e) => setOrgForm({ ...orgForm, admin_email: e.target.value })}
                    placeholder="admin@company.com"
                  />
                </div>
                <div className="form-field">
                  <label>Admin Password</label>
                  <input
                    type="password"
                    required
                    value={orgForm.admin_password}
                    onChange={(e) => setOrgForm({ ...orgForm, admin_password: e.target.value })}
                    placeholder="Temporary password"
                  />
                </div>
              </div>

              <div className="modal-buttons" style={{ marginTop: '24px' }}>
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#334155', color: '#fff', border: 'none' }}
                  onClick={() => setShowOrgModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="action-btn"
                  style={{ background: '#10b981', color: '#fff', border: 'none' }}
                >
                  {submitting ? 'Provisioning...' : 'Provision & Authorize ↗'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Add Skill */}
      {showSkillModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Add AI Taxonomy Skill</h3>
            <p className="modal-sub">Expand the recommendation engine vocabulary with new industry skills.</p>

            <form onSubmit={handleCreateSkill}>
              <div className="form-field">
                <label>Skill Name</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  placeholder="e.g. Cloud Computing, Kubernetes, Flutter"
                />
              </div>

              <div className="modal-buttons">
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#334155', color: '#fff', border: 'none' }}
                  onClick={() => setShowSkillModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="action-btn"
                  style={{ background: '#3b82f6', color: '#fff', border: 'none' }}
                >
                  {submitting ? 'Adding...' : 'Add Skill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Broadcast Announcement */}
      {showBroadcastModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>📢 Broadcast Platform Announcement</h3>
            <p className="modal-sub">Send a system-wide or role-targeted notification to active users.</p>

            <form onSubmit={handleBroadcast}>
              <div className="form-field">
                <label>Target Audience</label>
                <select
                  value={broadcastForm.target_role}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, target_role: e.target.value })}
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', background: '#131b2e', border: '1px solid #243354', color: '#fff' }}
                >
                  <option value="all">Everyone (All Platform Users)</option>
                  <option value="Candidate">All Candidates / Students</option>
                  <option value="Company Admin">All Company Admins</option>
                  <option value="University Coordinator">All University Coordinators</option>
                  <option value="Company Advisor">All Company Advisors</option>
                </select>
              </div>

              <div className="form-field" style={{ marginTop: '12px' }}>
                <label>Announcement Title</label>
                <input
                  type="text"
                  required
                  value={broadcastForm.title}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                  placeholder="e.g. Summer Internship Placement Window Open"
                />
              </div>

              <div className="form-field" style={{ marginTop: '12px' }}>
                <label>Message Content</label>
                <textarea
                  required
                  rows="4"
                  value={broadcastForm.message}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
                  placeholder="Provide important details, guidelines, or deadlines..."
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', background: '#131b2e', border: '1px solid #243354', color: '#fff' }}
                />
              </div>

              <div className="modal-buttons">
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#334155', color: '#fff', border: 'none' }}
                  onClick={() => setShowBroadcastModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="action-btn"
                  style={{ background: '#f59e0b', color: '#fff', border: 'none' }}
                >
                  {submitting ? 'Sending...' : 'Send Broadcast 📢'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: Reset Password */}
      {selectedUserForPassword && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Reset User Password</h3>
            <p className="modal-sub">
              Setting a new secure password for <strong>{selectedUserForPassword.email}</strong>.
            </p>

            <form onSubmit={handleResetPassword}>
              <div className="form-field">
                <label>New Password</label>
                <input
                  type="password"
                  required
                  autoFocus
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min. 6 characters)"
                />
              </div>

              <div className="modal-buttons">
                <button
                  type="button"
                  className="action-btn"
                  style={{ background: '#334155', color: '#fff', border: 'none' }}
                  onClick={() => {
                    setSelectedUserForPassword(null)
                    setNewPassword('')
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="action-btn"
                  style={{ background: '#3b82f6', color: '#fff', border: 'none' }}
                >
                  {submitting ? 'Resetting...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
