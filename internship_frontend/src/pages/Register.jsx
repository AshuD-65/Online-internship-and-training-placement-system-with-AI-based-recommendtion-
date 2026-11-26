import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'

export default function Register() {
  const navigate = useNavigate()
  const [accountType, setAccountType] = useState(() => new URLSearchParams(window.location.search).get('type') || 'candidate')

  // Candidate Form
  const [candidateData, setCandidateData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
    categoryId: '1',
    university: '',
    department: '',
    cgpa: '',
    graduationYear: '',
    password: '',
    confirmPassword: '',
  })

  // Organization Form
  const [orgData, setOrgData] = useState({
    organizationName: '',
    orgEmail: '',
    phone: '',
    website: '',
    address: '',
    description: '',
    adminPassword: '',
    adminConfirmPassword: '',
  })
  const [coordinatorData, setCoordinatorData] = useState({ first_name: '', last_name: '', email: '', phone_number: '', university_name: '', department: '', password: '', confirmPassword: '' })

  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleCandidateChange = (e) => {
    const { name, value } = e.target
    setCandidateData((prev) => ({ ...prev, [name]: value }))
  }

  const handleOrgChange = (e) => {
    const { name, value } = e.target
    setOrgData((prev) => ({ ...prev, [name]: value }))
  }
  const handleCoordinatorChange = (e) => setCoordinatorData((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const handleCandidateSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (candidateData.password !== candidateData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (candidateData.password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }

    setSubmitting(true)

    try {
      const payload = {
        first_name: candidateData.firstName.trim(),
        last_name: candidateData.lastName.trim(),
        email: candidateData.email.trim(),
        phone_number: candidateData.phoneNumber.trim(),
        category_id: Number(candidateData.categoryId),
        password: candidateData.password,
        university: candidateData.categoryId === '3' ? null : candidateData.university.trim() || null,
        department: candidateData.categoryId === '3' ? null : candidateData.department.trim() || null,
        cgpa: candidateData.categoryId === '3' || !candidateData.cgpa ? null : parseFloat(candidateData.cgpa),
        graduation_year: candidateData.categoryId === '3' || !candidateData.graduationYear ? null : parseInt(candidateData.graduationYear, 10),
      }

      await api.post('/register/', payload)
      setSuccess('candidate')
    } catch (err) {
      console.error(err)
      const data = err.response?.data
      if (data) {
        if (typeof data === 'object') {
          const firstKey = Object.keys(data)[0]
          const msg = Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey]
          setError(`${firstKey}: ${msg}`)
        } else {
          setError(String(data))
        }
      } else {
        setError('Unable to register. Please check your connection and try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleOrgSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (orgData.adminPassword !== orgData.adminConfirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (orgData.adminPassword.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }

    setSubmitting(true)

    try {
      const payload = {
        organization_name: orgData.organizationName.trim(),
        org_email: orgData.orgEmail.trim(),
        phone: orgData.phone.trim() || null,
        website: orgData.website.trim() || null,
        address: orgData.address.trim() || null,
        description: orgData.description.trim() || null,
        admin_password: orgData.adminPassword,
      }

      await api.post('/organizations/register/', payload)
      setSuccess('organization')
    } catch (err) {
      console.error(err)
      const data = err.response?.data
      if (data) {
        if (typeof data === 'object') {
          const firstKey = Object.keys(data)[0]
          const msg = Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey]
          setError(`${firstKey}: ${msg}`)
        } else {
          setError(String(data))
        }
      } else {
        setError('Unable to register organization. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleCoordinatorSubmit = async (e) => {
    e.preventDefault(); setError('')
    if (coordinatorData.password !== coordinatorData.confirmPassword) { setError('Passwords do not match.'); return }
    setSubmitting(true)
    try {
      const { confirmPassword, ...payload } = coordinatorData
      await api.post('/coordinator/register/', payload)
      setSuccess('coordinator')
    } catch (err) {
      const data = err.response?.data; const key = data && Object.keys(data)[0]
      setError(data ? `${key}: ${Array.isArray(data[key]) ? data[key][0] : data[key]}` : 'Unable to register coordinator.')
    } finally { setSubmitting(false) }
  }

  return (
    <div className="auth-page">
      <div className="auth-card register-wide">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <Link to="/" className="brand" style={{ margin: 0 }}>
            <span className="brand-mark">i</span>
            <span>Intern</span>
            <b>Connect</b>
          </Link>
          <Link to="/" style={{ color: '#94a3b8', fontSize: '13px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
            ← Home
          </Link>
        </div>

        <h2>Create an account</h2>
        <p>Choose your account type to register on InternConnect.</p>

        {/* Account Type Toggle */}
        {!success && (
          <div className="role-switch-wrapper">
            <button
              type="button"
              className={`role-switch-btn ${accountType === 'candidate' ? 'active' : ''}`}
              onClick={() => { setAccountType('candidate'); setError(''); }}
            >
              🎓 Candidate / Student
            </button>
            <button
              type="button"
              className={`role-switch-btn ${accountType === 'organization' ? 'active' : ''}`}
              onClick={() => { setAccountType('organization'); setError(''); }}
            >
              🏢 Employer / Organization
            </button>
            <button type="button" className={`role-switch-btn ${accountType === 'coordinator' ? 'active' : ''}`} onClick={() => { setAccountType('coordinator'); setError('') }}>
              University Coordinator
            </button>
          </div>
        )}

        {/* Candidate Success */}
        {success === 'candidate' && (
          <div className="auth-success-card">
            <h3>🎉 Candidate Profile Created!</h3>
            <p>Your candidate account is ready. Sign in to browse and get AI recommendations.</p>
            <button
              onClick={() => navigate('/login')}
              className="primary-button"
              style={{ width: '100%', marginTop: '20px' }}
            >
              Sign In to Candidate Dashboard ↗
            </button>
          </div>
        )}

        {/* Organization Success */}
        {success === 'organization' && (
          <div className="auth-success-card">
            <h3>🏢 Organization Registration Submitted!</h3>
            <p style={{ color: '#8bb3ff', marginTop: '10px', lineHeight: '1.6' }}>
              Your company profile and administrator credentials have been created with <strong>pending approval</strong> status.
            </p>
            <div style={{ margin: '18px 0', padding: '14px', borderRadius: '10px', background: 'rgba(91, 140, 255, 0.1)', border: '1px solid rgba(91, 140, 255, 0.25)', fontSize: '13px', color: '#c5d3ea' }}>
              ℹ️ A Platform Administrator will review and approve your organization. Once approved, you can log in to post internships and hire candidates.
            </div>
            <button
              onClick={() => navigate('/login')}
              className="primary-button"
              style={{ width: '100%', marginTop: '12px' }}
            >
              Go to Sign In ↗
            </button>
          </div>
        )}
        {success === 'coordinator' && <div className="auth-success-card"><h3>Coordinator account created</h3><p>Your university coordinator account is ready. Sign in to review applications.</p><button onClick={() => navigate('/login')} className="primary-button">Go to Sign In</button></div>}

        {/* Candidate Registration Form */}
        {!success && accountType === 'candidate' && (
          <form onSubmit={handleCandidateSubmit} className="register-form">
            <div className="form-group">
              <label>First Name *</label>
              <input
                name="firstName"
                value={candidateData.firstName}
                onChange={handleCandidateChange}
                placeholder="Jane"
                required
              />
            </div>

            <div className="form-group">
              <label>Last Name *</label>
              <input
                name="lastName"
                value={candidateData.lastName}
                onChange={handleCandidateChange}
                placeholder="Doe"
                required
              />
            </div>

            <div className="form-group">
              <label>Email Address *</label>
              <input
                type="email"
                name="email"
                value={candidateData.email}
                onChange={handleCandidateChange}
                placeholder="jane@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <input
                type="tel"
                name="phoneNumber"
                value={candidateData.phoneNumber}
                onChange={handleCandidateChange}
                placeholder="+251 91 123 4567"
              />
            </div>

            <div className="form-group">
              <label>Applicant Category *</label>
              <select
                name="categoryId"
                value={candidateData.categoryId}
                onChange={handleCandidateChange}
                required
              >
                <option value="1">University Student</option>
                <option value="2">Graduate Intern</option>
                <option value="3">Independent Applicant</option>
              </select>
            </div>

            {candidateData.categoryId !== '3' && <>
            <div className="form-group">
              <label>University</label>
              <input
                name="university"
                value={candidateData.university}
                onChange={handleCandidateChange}
                placeholder="e.g. Addis Ababa University"
              />
            </div>

            <div className="form-group">
              <label>Department / Major</label>
              <input
                name="department"
                value={candidateData.department}
                onChange={handleCandidateChange}
                placeholder="e.g. Computer Science"
              />
            </div>

            <div className="form-group">
              <label>CGPA (Optional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4.00"
                name="cgpa"
                value={candidateData.cgpa}
                onChange={handleCandidateChange}
                placeholder="3.85"
              />
            </div>

            <div className="form-group">
              <label>Graduation Year</label>
              <input
                type="number"
                name="graduationYear"
                value={candidateData.graduationYear}
                onChange={handleCandidateChange}
                placeholder="2026"
              />
            </div>
            </>}

            <div className="form-group">
              <label>Password (min 8 chars) *</label>
              <input
                type="password"
                name="password"
                value={candidateData.password}
                onChange={handleCandidateChange}
                minLength={8}
                required
              />
            </div>

            <div className="form-group">
              <label>Confirm Password *</label>
              <input
                type="password"
                name="confirmPassword"
                value={candidateData.confirmPassword}
                onChange={handleCandidateChange}
                minLength={8}
                required
              />
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Creating candidate account...' : 'Create Candidate Account ↗'}
            </button>
          </form>
        )}

        {/* Organization Registration Form */}
        {!success && accountType === 'organization' && (
          <form onSubmit={handleOrgSubmit} className="register-form">
            <div className="form-group">
              <label>Company / Organization Name *</label>
              <input
                name="organizationName"
                value={orgData.organizationName}
                onChange={handleOrgChange}
                placeholder="e.g. Innovatech Solutions"
                required
              />
            </div>

            <div className="form-group">
              <label>Official Company Email *</label>
              <input
                type="email"
                name="orgEmail"
                value={orgData.orgEmail}
                onChange={handleOrgChange}
                placeholder="contact@innovatech.com"
                required
              />
            </div>

            <div className="form-group">
              <label>Company Phone Number</label>
              <input
                type="tel"
                name="phone"
                value={orgData.phone}
                onChange={handleOrgChange}
                placeholder="+251 11 654 3210"
              />
            </div>

            <div className="form-group">
              <label>Website URL</label>
              <input
                name="website"
                value={orgData.website}
                onChange={handleOrgChange}
                placeholder="https://innovatech.com"
              />
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Office Address / Location</label>
              <input
                name="address"
                value={orgData.address}
                onChange={handleOrgChange}
                placeholder="e.g. Bole Subcity, Addis Ababa"
              />
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Organization Description</label>
              <textarea
                name="description"
                rows={2}
                value={orgData.description}
                onChange={handleOrgChange}
                placeholder="Brief summary of company domain, industry, and placement opportunities..."
                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--line)', font: 'inherit' }}
              />
            </div>

            <div className="form-group">
              <label>Password *</label>
              <input
                type="password"
                name="adminPassword"
                value={orgData.adminPassword}
                onChange={handleOrgChange}
                minLength={8}
                required
              />
            </div>

            <div className="form-group">
              <label>Confirm Password *</label>
              <input
                type="password"
                name="adminConfirmPassword"
                value={orgData.adminConfirmPassword}
                onChange={handleOrgChange}
                minLength={8}
                required
              />
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Submitting organization...' : 'Register Organization for Vetting ↗'}
            </button>
          </form>
        )}

        {!success && accountType === 'coordinator' && <form onSubmit={handleCoordinatorSubmit} className="register-form">
          {['first_name', 'last_name', 'email', 'phone_number', 'university_name', 'department', 'password', 'confirmPassword'].map((field) => <div className="form-group" key={field}>
            <label>{field.replaceAll('_', ' ').replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}{['first_name','last_name','email','university_name','password','confirmPassword'].includes(field) ? ' *' : ''}</label>
            <input type={field.toLowerCase().includes('password') ? 'password' : field === 'email' ? 'email' : field === 'phone_number' ? 'tel' : 'text'} name={field} value={coordinatorData[field]} onChange={handleCoordinatorChange} required={['first_name','last_name','email','university_name','password','confirmPassword'].includes(field)} minLength={field.toLowerCase().includes('password') ? 8 : undefined} />
          </div>)}
          {error && <p className="auth-error">{error}</p>}
          <button type="submit" disabled={submitting}>{submitting ? 'Creating account...' : 'Register University Coordinator'}</button>
        </form>}

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign In</Link>
        </p>
      </div>
    </div>
  )
}
