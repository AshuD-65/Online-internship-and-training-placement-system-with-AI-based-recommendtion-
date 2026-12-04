import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { ETHIOPIAN_UNIVERSITIES } from '../data/ethiopianUniversities'

const ROLE_PARAM_MAP = {
  student: 'student',
  candidate: 'student',
  independent: 'independent',
  company: 'company',
  organization: 'company',
  coordinator: 'coordinator',
}

const ROLE_TABS = [
  { id: 'student', label: 'University Student' },
  { id: 'independent', label: 'Independent Applicant' },
  { id: 'company', label: 'Company' },
  { id: 'coordinator', label: 'University Coordinator' },
]

const CURRENT_YEAR = new Date().getFullYear()
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NAME_REGEX = /^[A-Za-z][A-Za-z\s'.-]*$/
const PHONE_CHARS_REGEX = /^\+?[0-9\s\-()]+$/
const STAFF_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9/_-]*$/
const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i

function validatePersonName(value, label) {
  const cleaned = (value || '').trim()
  if (!cleaned) return `${label} is required.`
  if (cleaned.length < 2) return `${label} must be at least 2 characters.`
  if (cleaned.length > 100) return `${label} must be 100 characters or fewer.`
  if (!NAME_REGEX.test(cleaned)) return `${label} must contain valid letters only.`
  return ''
}

function validateEmailField(value, label = 'Email address') {
  const cleaned = (value || '').trim()
  if (!cleaned) return `${label} is required.`
  if (!EMAIL_REGEX.test(cleaned)) return `Enter a valid ${label.toLowerCase()}.`
  return ''
}

function validatePhoneField(value, label = 'Phone number') {
  const cleaned = (value || '').trim()
  if (!cleaned) return `${label} is required.`
  if (!PHONE_CHARS_REGEX.test(cleaned)) return `Enter a valid ${label.toLowerCase()}.`
  const digits = cleaned.replace(/\D/g, '')
  if (digits.length < 9 || digits.length > 15) return `${label} must have 9 to 15 digits.`
  return ''
}

function validateTextField(value, label, minLen = 2, maxLen = 255) {
  const cleaned = (value || '').trim()
  if (!cleaned) return `${label} is required.`
  if (cleaned.length < minLen) return `${label} must be at least ${minLen} characters.`
  if (cleaned.length > maxLen) return `${label} must be ${maxLen} characters or fewer.`
  return ''
}

function validateCgpaField(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return 'CGPA is required.'
  const num = Number(raw)
  if (Number.isNaN(num) || num < 0 || num > 4) return 'CGPA must be between 0.00 and 4.00.'
  return ''
}

function validateYearField(value, label, minYear, maxYear) {
  const raw = String(value ?? '').trim()
  if (!raw) return `${label} is required.`
  if (!/^\d{4}$/.test(raw)) return `Enter a valid 4-digit ${label.toLowerCase()}.`
  const year = Number(raw)
  if (year < minYear || year > maxYear) {
    return `${label} must be between ${minYear} and ${maxYear}.`
  }
  return ''
}

function validatePasswordPair(password, confirmPassword) {
  const errors = {}
  if (!password) {
    errors.password = 'Password is required.'
  } else if (!password.trim()) {
    errors.password = 'Password cannot be blank spaces.'
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters.'
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must include at least one letter and one number.'
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm password is required.'
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.'
  }
  return errors
}

function extractApiError(err, fallbackMsg) {
  const data = err.response?.data
  if (!data) return { banner: fallbackMsg, fields: {} }
  if (typeof data === 'string') return { banner: data, fields: {} }
  if (typeof data === 'object') {
    const fields = {}
    let banner = ''
    for (const [key, val] of Object.entries(data)) {
      const msg = Array.isArray(val) ? val[0] : String(val)
      if (key === 'error' || key === 'detail' || key === 'non_field_errors') {
        if (!banner) banner = msg
      } else {
        fields[key] = msg
        if (!banner) banner = msg
      }
    }
    return { banner: banner || fallbackMsg, fields }
  }
  return { banner: fallbackMsg, fields: {} }
}

export default function Register() {
  const navigate = useNavigate()
  const [accountType, setAccountType] = useState(() => {
    const raw = (new URLSearchParams(window.location.search).get('type') || 'student').toLowerCase()
    return ROLE_PARAM_MAP[raw] || 'student'
  })

  // 1. University Student Form
  const [studentData, setStudentData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
    university: '',
    department: '',
    cgpa: '',
    expectedGraduationYear: '',
    password: '',
    confirmPassword: '',
  })

  // 2. Independent Applicant Form
  const [independentData, setIndependentData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
    university: '',
    department: '',
    cgpa: '',
    graduationYear: '',
    password: '',
    confirmPassword: '',
  })

  // 3. Company Form
  const [companyData, setCompanyData] = useState({
    organizationName: '',
    orgEmail: '',
    phone: '',
    website: '',
    address: '',
    description: '',
    adminPassword: '',
    adminConfirmPassword: '',
  })

  // 4. University Coordinator Form
  const [coordinatorData, setCoordinatorData] = useState({
    staff_id: '',
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    university_name: '',
    department: '',
    password: '',
    confirmPassword: '',
  })

  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const switchRole = (roleId) => {
    setAccountType(roleId)
    setError('')
    setFieldErrors({})
  }

  const clearFieldError = (name) => {
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[name]
        return next
      })
    }
    if (error) setError('')
  }

  const handleStudentChange = (e) => {
    const { name, value } = e.target
    setStudentData((prev) => ({ ...prev, [name]: value }))
    clearFieldError(name)
  }

  const handleIndependentChange = (e) => {
    const { name, value } = e.target
    setIndependentData((prev) => ({ ...prev, [name]: value }))
    clearFieldError(name)
  }

  const handleCompanyChange = (e) => {
    const { name, value } = e.target
    setCompanyData((prev) => ({ ...prev, [name]: value }))
    clearFieldError(name)
  }

  const handleCoordinatorChange = (e) => {
    const { name, value } = e.target
    setCoordinatorData((prev) => ({ ...prev, [name]: value }))
    clearFieldError(name)
  }

  const validateStudentForm = () => {
    const errs = {}
    const fn = validatePersonName(studentData.firstName, 'First name')
    if (fn) errs.firstName = fn
    const ln = validatePersonName(studentData.lastName, 'Last name')
    if (ln) errs.lastName = ln
    const em = validateEmailField(studentData.email, 'Email address')
    if (em) errs.email = em
    const ph = validatePhoneField(studentData.phoneNumber, 'Phone number')
    if (ph) errs.phoneNumber = ph
    if (!studentData.university || !ETHIOPIAN_UNIVERSITIES.includes(studentData.university)) {
      errs.university = 'Please select your Ethiopian university from the list.'
    }
    const dept = validateTextField(studentData.department, 'Department / Major')
    if (dept) errs.department = dept
    const cgpa = validateCgpaField(studentData.cgpa)
    if (cgpa) errs.cgpa = cgpa
    const yr = validateYearField(
      studentData.expectedGraduationYear,
      'Expected graduation year',
      CURRENT_YEAR - 1,
      CURRENT_YEAR + 8
    )
    if (yr) errs.expectedGraduationYear = yr
    const pwErrs = validatePasswordPair(studentData.password, studentData.confirmPassword)
    if (pwErrs.password) errs.password = pwErrs.password
    if (pwErrs.confirmPassword) errs.confirmPassword = pwErrs.confirmPassword
    return errs
  }

  const validateIndependentForm = () => {
    const errs = {}
    const fn = validatePersonName(independentData.firstName, 'First name')
    if (fn) errs.firstName = fn
    const ln = validatePersonName(independentData.lastName, 'Last name')
    if (ln) errs.lastName = ln
    const em = validateEmailField(independentData.email, 'Email address')
    if (em) errs.email = em
    const ph = validatePhoneField(independentData.phoneNumber, 'Phone number')
    if (ph) errs.phoneNumber = ph
    const univ = validateTextField(independentData.university, 'University name')
    if (univ) errs.university = univ
    const dept = validateTextField(independentData.department, 'Department / Major')
    if (dept) errs.department = dept
    const cgpa = validateCgpaField(independentData.cgpa)
    if (cgpa) errs.cgpa = cgpa
    const yr = validateYearField(independentData.graduationYear, 'Graduation year', 1970, CURRENT_YEAR + 1)
    if (yr) errs.graduationYear = yr
    const pwErrs = validatePasswordPair(independentData.password, independentData.confirmPassword)
    if (pwErrs.password) errs.password = pwErrs.password
    if (pwErrs.confirmPassword) errs.confirmPassword = pwErrs.confirmPassword
    return errs
  }

  const validateCompanyForm = () => {
    const errs = {}
    const name = validateTextField(companyData.organizationName, 'Company name')
    if (name) errs.organizationName = name
    const em = validateEmailField(companyData.orgEmail, 'Official company email')
    if (em) errs.orgEmail = em
    const ph = validatePhoneField(companyData.phone, 'Company phone number')
    if (ph) errs.phone = ph
    const loc = validateTextField(companyData.address, 'Office address / location')
    if (loc) errs.address = loc
    const web = companyData.website.trim()
    if (web && !URL_REGEX.test(web)) {
      errs.website = 'Enter a valid URL starting with http:// or https://.'
    }
    if (companyData.description.trim().length > 2000) {
      errs.description = 'Description must be 2000 characters or fewer.'
    }
    const pwErrs = validatePasswordPair(companyData.adminPassword, companyData.adminConfirmPassword)
    if (pwErrs.password) errs.adminPassword = pwErrs.password
    if (pwErrs.confirmPassword) errs.adminConfirmPassword = pwErrs.confirmPassword
    return errs
  }

  const validateCoordinatorForm = () => {
    const errs = {}
    const sid = coordinatorData.staff_id.trim()
    if (!sid) {
      errs.staff_id = 'Coordinator ID is required.'
    } else if (sid.length < 2 || sid.length > 100) {
      errs.staff_id = 'Coordinator ID must be between 2 and 100 characters.'
    } else if (!STAFF_ID_REGEX.test(sid)) {
      errs.staff_id = "Coordinator ID may only contain letters, numbers, '/', '-', and '_'."
    }
    const fn = validatePersonName(coordinatorData.first_name, 'First name')
    if (fn) errs.first_name = fn
    const ln = validatePersonName(coordinatorData.last_name, 'Last name')
    if (ln) errs.last_name = ln
    const em = validateEmailField(coordinatorData.email, 'Email address')
    if (em) errs.email = em
    const ph = validatePhoneField(coordinatorData.phone_number, 'Phone number')
    if (ph) errs.phone_number = ph
    if (!coordinatorData.university_name || !ETHIOPIAN_UNIVERSITIES.includes(coordinatorData.university_name)) {
      errs.university_name = 'Please select your university from the list.'
    }
    const dept = validateTextField(coordinatorData.department, 'Department')
    if (dept) errs.department = dept
    const pwErrs = validatePasswordPair(coordinatorData.password, coordinatorData.confirmPassword)
    if (pwErrs.password) errs.password = pwErrs.password
    if (pwErrs.confirmPassword) errs.confirmPassword = pwErrs.confirmPassword
    return errs
  }

  const handleStudentSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const errs = validateStudentForm()
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setError('Please fix the highlighted fields before submitting.')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/register/', {
        first_name: studentData.firstName.trim(),
        last_name: studentData.lastName.trim(),
        email: studentData.email.trim(),
        phone_number: studentData.phoneNumber.trim(),
        category_id: 1,
        university: studentData.university,
        department: studentData.department.trim(),
        cgpa: parseFloat(studentData.cgpa),
        graduation_year: parseInt(studentData.expectedGraduationYear, 10),
        password: studentData.password,
      })
      setSuccess('student')
    } catch (err) {
      console.error(err)
      const parsed = extractApiError(err, 'Unable to register. Please check your connection and try again.')
      const mappedFields = {
        ...parsed.fields,
        ...(parsed.fields.first_name ? { firstName: parsed.fields.first_name } : {}),
        ...(parsed.fields.last_name ? { lastName: parsed.fields.last_name } : {}),
        ...(parsed.fields.phone_number ? { phoneNumber: parsed.fields.phone_number } : {}),
        ...(parsed.fields.graduation_year ? { expectedGraduationYear: parsed.fields.graduation_year } : {}),
      }
      setFieldErrors(mappedFields)
      setError(parsed.banner)
    } finally {
      setSubmitting(false)
    }
  }

  const handleIndependentSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const errs = validateIndependentForm()
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setError('Please fix the highlighted fields before submitting.')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/register/', {
        first_name: independentData.firstName.trim(),
        last_name: independentData.lastName.trim(),
        email: independentData.email.trim(),
        phone_number: independentData.phoneNumber.trim(),
        category_id: 3,
        university: independentData.university.trim(),
        department: independentData.department.trim(),
        cgpa: parseFloat(independentData.cgpa),
        graduation_year: parseInt(independentData.graduationYear, 10),
        password: independentData.password,
      })
      setSuccess('independent')
    } catch (err) {
      console.error(err)
      const parsed = extractApiError(err, 'Unable to register. Please check your connection and try again.')
      const mappedFields = {
        ...parsed.fields,
        ...(parsed.fields.first_name ? { firstName: parsed.fields.first_name } : {}),
        ...(parsed.fields.last_name ? { lastName: parsed.fields.last_name } : {}),
        ...(parsed.fields.phone_number ? { phoneNumber: parsed.fields.phone_number } : {}),
        ...(parsed.fields.graduation_year ? { graduationYear: parsed.fields.graduation_year } : {}),
      }
      setFieldErrors(mappedFields)
      setError(parsed.banner)
    } finally {
      setSubmitting(false)
    }
  }

  const handleCompanySubmit = async (e) => {
    e.preventDefault()
    setError('')
    const errs = validateCompanyForm()
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setError('Please fix the highlighted fields before submitting.')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/organizations/register/', {
        organization_name: companyData.organizationName.trim(),
        org_email: companyData.orgEmail.trim(),
        phone: companyData.phone.trim(),
        website: companyData.website.trim() || '',
        address: companyData.address.trim(),
        description: companyData.description.trim() || '',
        admin_password: companyData.adminPassword,
      })
      setSuccess('company')
    } catch (err) {
      console.error(err)
      const parsed = extractApiError(err, 'Unable to register company. Please try again.')
      const mappedFields = {
        ...parsed.fields,
        ...(parsed.fields.organization_name ? { organizationName: parsed.fields.organization_name } : {}),
        ...(parsed.fields.org_email ? { orgEmail: parsed.fields.org_email } : {}),
        ...(parsed.fields.admin_password ? { adminPassword: parsed.fields.admin_password } : {}),
      }
      setFieldErrors(mappedFields)
      setError(parsed.banner)
    } finally {
      setSubmitting(false)
    }
  }

  const handleCoordinatorSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const errs = validateCoordinatorForm()
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setError('Please fix the highlighted fields before submitting.')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/coordinator/register/', {
        staff_id: coordinatorData.staff_id.trim(),
        first_name: coordinatorData.first_name.trim(),
        last_name: coordinatorData.last_name.trim(),
        email: coordinatorData.email.trim(),
        phone_number: coordinatorData.phone_number.trim(),
        university_name: coordinatorData.university_name,
        department: coordinatorData.department.trim(),
        password: coordinatorData.password,
      })
      setSuccess('coordinator')
    } catch (err) {
      console.error(err)
      const parsed = extractApiError(err, 'Unable to register coordinator. Please try again.')
      setFieldErrors(parsed.fields)
      setError(parsed.banner)
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass = (name) => (fieldErrors[name] ? 'input-invalid' : '')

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
        <p>Choose your role to register on InternConnect.</p>

        {/* Account Type Switcher: only chosen role highlights; others remain normal text */}
        {!success && (
          <div className="role-switch-wrapper" role="tablist" aria-label="Account role">
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={accountType === tab.id}
                className={`role-switch-btn ${accountType === tab.id ? 'active' : ''}`}
                onClick={() => switchRole(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* University Student Success */}
        {success === 'student' && (
          <div className="auth-success-card">
            <h3>🎉 University Student Profile Created!</h3>
            <p>Your student account is ready. Sign in to browse and get AI recommendations.</p>
            <button
              onClick={() => navigate('/login')}
              className="primary-button"
              style={{ width: '100%', marginTop: '20px' }}
            >
              Sign In to Student Dashboard ↗
            </button>
          </div>
        )}

        {/* Independent Applicant Success */}
        {success === 'independent' && (
          <div className="auth-success-card">
            <h3>🎉 Independent Applicant Profile Created!</h3>
            <p>Your applicant account is ready. Sign in to explore opportunities and AI recommendations.</p>
            <button
              onClick={() => navigate('/login')}
              className="primary-button"
              style={{ width: '100%', marginTop: '20px' }}
            >
              Sign In to Applicant Dashboard ↗
            </button>
          </div>
        )}

        {/* Company Success */}
        {success === 'company' && (
          <div className="auth-success-card">
            <h3>🏢 Company Registration Submitted!</h3>
            <p style={{ color: '#8bb3ff', marginTop: '10px', lineHeight: '1.6' }}>
              Your company profile and administrator credentials have been created with <strong>pending approval</strong> status.
            </p>
            <div style={{ margin: '18px 0', padding: '14px', borderRadius: '10px', background: 'rgba(91, 140, 255, 0.1)', border: '1px solid rgba(91, 140, 255, 0.25)', fontSize: '13px', color: '#c5d3ea' }}>
              ℹ️ A Platform Administrator will review and approve your company. Once approved, you can log in to post internships and hire candidates.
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

        {/* Coordinator Success */}
        {success === 'coordinator' && (
          <div className="auth-success-card">
            <h3>🏛️ University Coordinator Account Created</h3>
            <p>Your university coordinator account is ready. Sign in to verify students and review applications.</p>
            <button
              onClick={() => navigate('/login')}
              className="primary-button"
              style={{ width: '100%', marginTop: '16px' }}
            >
              Go to Sign In ↗
            </button>
          </div>
        )}

        {/* 1. University Student Registration Form */}
        {!success && accountType === 'student' && (
          <form onSubmit={handleStudentSubmit} className="register-form" noValidate>
            <div className="form-group">
              <label>First Name *</label>
              <input
                name="firstName"
                className={inputClass('firstName')}
                value={studentData.firstName}
                onChange={handleStudentChange}
                placeholder="Abebe"
                required
              />
              {fieldErrors.firstName && <span className="field-error">{fieldErrors.firstName}</span>}
            </div>

            <div className="form-group">
              <label>Last Name *</label>
              <input
                name="lastName"
                className={inputClass('lastName')}
                value={studentData.lastName}
                onChange={handleStudentChange}
                placeholder="Kebede"
                required
              />
              {fieldErrors.lastName && <span className="field-error">{fieldErrors.lastName}</span>}
            </div>

            <div className="form-group">
              <label>Email Address *</label>
              <input
                type="email"
                name="email"
                className={inputClass('email')}
                value={studentData.email}
                onChange={handleStudentChange}
                placeholder="student@university.edu.et"
                required
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="form-group">
              <label>Phone Number *</label>
              <input
                type="tel"
                name="phoneNumber"
                className={inputClass('phoneNumber')}
                value={studentData.phoneNumber}
                onChange={handleStudentChange}
                placeholder="+251 91 123 4567"
                required
              />
              {fieldErrors.phoneNumber && <span className="field-error">{fieldErrors.phoneNumber}</span>}
            </div>

            <div className="form-group">
              <label>University *</label>
              <select
                name="university"
                className={inputClass('university')}
                value={studentData.university}
                onChange={handleStudentChange}
                required
              >
                <option value="">Select Ethiopian university...</option>
                {ETHIOPIAN_UNIVERSITIES.map((uni) => (
                  <option key={uni} value={uni}>
                    {uni}
                  </option>
                ))}
              </select>
              {fieldErrors.university && <span className="field-error">{fieldErrors.university}</span>}
            </div>

            <div className="form-group">
              <label>Department / Major *</label>
              <input
                name="department"
                className={inputClass('department')}
                value={studentData.department}
                onChange={handleStudentChange}
                placeholder="e.g. Information Systems"
                required
              />
              {fieldErrors.department && <span className="field-error">{fieldErrors.department}</span>}
            </div>

            <div className="form-group">
              <label>CGPA (0.00 – 4.00) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4.00"
                name="cgpa"
                className={inputClass('cgpa')}
                value={studentData.cgpa}
                onChange={handleStudentChange}
                placeholder="3.50"
                required
              />
              {fieldErrors.cgpa && <span className="field-error">{fieldErrors.cgpa}</span>}
            </div>

            <div className="form-group">
              <label>Expected Graduation Year *</label>
              <input
                type="number"
                name="expectedGraduationYear"
                className={inputClass('expectedGraduationYear')}
                value={studentData.expectedGraduationYear}
                onChange={handleStudentChange}
                placeholder={String(CURRENT_YEAR + 1)}
                min={CURRENT_YEAR - 1}
                max={CURRENT_YEAR + 8}
                required
              />
              {fieldErrors.expectedGraduationYear && (
                <span className="field-error">{fieldErrors.expectedGraduationYear}</span>
              )}
            </div>

            <div className="form-group">
              <label>Password (min 8 chars) *</label>
              <input
                type="password"
                name="password"
                className={inputClass('password')}
                value={studentData.password}
                onChange={handleStudentChange}
                minLength={8}
                required
              />
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            <div className="form-group">
              <label>Confirm Password *</label>
              <input
                type="password"
                name="confirmPassword"
                className={inputClass('confirmPassword')}
                value={studentData.confirmPassword}
                onChange={handleStudentChange}
                minLength={8}
                required
              />
              {fieldErrors.confirmPassword && <span className="field-error">{fieldErrors.confirmPassword}</span>}
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Creating student account...' : 'Create Student Account ↗'}
            </button>
          </form>
        )}

        {/* 2. Independent Applicant Registration Form */}
        {!success && accountType === 'independent' && (
          <form onSubmit={handleIndependentSubmit} className="register-form" noValidate>
            <div className="form-group">
              <label>First Name *</label>
              <input
                name="firstName"
                className={inputClass('firstName')}
                value={independentData.firstName}
                onChange={handleIndependentChange}
                placeholder="Jane"
                required
              />
              {fieldErrors.firstName && <span className="field-error">{fieldErrors.firstName}</span>}
            </div>

            <div className="form-group">
              <label>Last Name *</label>
              <input
                name="lastName"
                className={inputClass('lastName')}
                value={independentData.lastName}
                onChange={handleIndependentChange}
                placeholder="Doe"
                required
              />
              {fieldErrors.lastName && <span className="field-error">{fieldErrors.lastName}</span>}
            </div>

            <div className="form-group">
              <label>Email Address *</label>
              <input
                type="email"
                name="email"
                className={inputClass('email')}
                value={independentData.email}
                onChange={handleIndependentChange}
                placeholder="applicant@example.com"
                required
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="form-group">
              <label>Phone Number *</label>
              <input
                type="tel"
                name="phoneNumber"
                className={inputClass('phoneNumber')}
                value={independentData.phoneNumber}
                onChange={handleIndependentChange}
                placeholder="+251 91 123 4567"
                required
              />
              {fieldErrors.phoneNumber && <span className="field-error">{fieldErrors.phoneNumber}</span>}
            </div>

            <div className="form-group">
              <label>University Name *</label>
              <input
                name="university"
                list="independent-universities"
                className={inputClass('university')}
                value={independentData.university}
                onChange={handleIndependentChange}
                placeholder="e.g. Addis Ababa University"
                required
              />
              <datalist id="independent-universities">
                {ETHIOPIAN_UNIVERSITIES.map((uni) => (
                  <option key={uni} value={uni} />
                ))}
              </datalist>
              {fieldErrors.university && <span className="field-error">{fieldErrors.university}</span>}
            </div>

            <div className="form-group">
              <label>Department / Major *</label>
              <input
                name="department"
                className={inputClass('department')}
                value={independentData.department}
                onChange={handleIndependentChange}
                placeholder="e.g. Computer Science"
                required
              />
              {fieldErrors.department && <span className="field-error">{fieldErrors.department}</span>}
            </div>

            <div className="form-group">
              <label>CGPA (0.00 – 4.00) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4.00"
                name="cgpa"
                className={inputClass('cgpa')}
                value={independentData.cgpa}
                onChange={handleIndependentChange}
                placeholder="3.50"
                required
              />
              {fieldErrors.cgpa && <span className="field-error">{fieldErrors.cgpa}</span>}
            </div>

            <div className="form-group">
              <label>Graduation Year *</label>
              <input
                type="number"
                name="graduationYear"
                className={inputClass('graduationYear')}
                value={independentData.graduationYear}
                onChange={handleIndependentChange}
                placeholder={String(CURRENT_YEAR - 1)}
                min={1970}
                max={CURRENT_YEAR + 1}
                required
              />
              {fieldErrors.graduationYear && <span className="field-error">{fieldErrors.graduationYear}</span>}
            </div>

            <div className="form-group">
              <label>Password (min 8 chars) *</label>
              <input
                type="password"
                name="password"
                className={inputClass('password')}
                value={independentData.password}
                onChange={handleIndependentChange}
                minLength={8}
                required
              />
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            <div className="form-group">
              <label>Confirm Password *</label>
              <input
                type="password"
                name="confirmPassword"
                className={inputClass('confirmPassword')}
                value={independentData.confirmPassword}
                onChange={handleIndependentChange}
                minLength={8}
                required
              />
              {fieldErrors.confirmPassword && <span className="field-error">{fieldErrors.confirmPassword}</span>}
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Creating applicant account...' : 'Create Independent Account ↗'}
            </button>
          </form>
        )}

        {/* 3. Company Registration Form */}
        {!success && accountType === 'company' && (
          <form onSubmit={handleCompanySubmit} className="register-form" noValidate>
            <div className="form-group">
              <label>Company Name *</label>
              <input
                name="organizationName"
                className={inputClass('organizationName')}
                value={companyData.organizationName}
                onChange={handleCompanyChange}
                placeholder="e.g. Innovatech Solutions"
                required
              />
              {fieldErrors.organizationName && <span className="field-error">{fieldErrors.organizationName}</span>}
            </div>

            <div className="form-group">
              <label>Official Company Email *</label>
              <input
                type="email"
                name="orgEmail"
                className={inputClass('orgEmail')}
                value={companyData.orgEmail}
                onChange={handleCompanyChange}
                placeholder="contact@innovatech.com"
                required
              />
              {fieldErrors.orgEmail && <span className="field-error">{fieldErrors.orgEmail}</span>}
            </div>

            <div className="form-group">
              <label>Company Phone Number *</label>
              <input
                type="tel"
                name="phone"
                className={inputClass('phone')}
                value={companyData.phone}
                onChange={handleCompanyChange}
                placeholder="+251 11 654 3210"
                required
              />
              {fieldErrors.phone && <span className="field-error">{fieldErrors.phone}</span>}
            </div>

            <div className="form-group">
              <label>Website URL</label>
              <input
                type="url"
                name="website"
                className={inputClass('website')}
                value={companyData.website}
                onChange={handleCompanyChange}
                placeholder="https://innovatech.com"
              />
              {fieldErrors.website && <span className="field-error">{fieldErrors.website}</span>}
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Office Address / Location *</label>
              <input
                name="address"
                className={inputClass('address')}
                value={companyData.address}
                onChange={handleCompanyChange}
                placeholder="e.g. Bole Subcity, Addis Ababa"
                required
              />
              {fieldErrors.address && <span className="field-error">{fieldErrors.address}</span>}
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Company Description</label>
              <textarea
                name="description"
                rows={2}
                className={inputClass('description')}
                value={companyData.description}
                onChange={handleCompanyChange}
                placeholder="Brief summary of company domain, industry, and placement opportunities..."
                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--line)', font: 'inherit' }}
              />
              {fieldErrors.description && <span className="field-error">{fieldErrors.description}</span>}
            </div>

            <div className="form-group">
              <label>Password *</label>
              <input
                type="password"
                name="adminPassword"
                className={inputClass('adminPassword')}
                value={companyData.adminPassword}
                onChange={handleCompanyChange}
                minLength={8}
                required
              />
              {fieldErrors.adminPassword && <span className="field-error">{fieldErrors.adminPassword}</span>}
            </div>

            <div className="form-group">
              <label>Confirm Password *</label>
              <input
                type="password"
                name="adminConfirmPassword"
                className={inputClass('adminConfirmPassword')}
                value={companyData.adminConfirmPassword}
                onChange={handleCompanyChange}
                minLength={8}
                required
              />
              {fieldErrors.adminConfirmPassword && (
                <span className="field-error">{fieldErrors.adminConfirmPassword}</span>
              )}
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Submitting company...' : 'Register Company ↗'}
            </button>
          </form>
        )}

        {/* 4. University Coordinator Registration Form */}
        {!success && accountType === 'coordinator' && (
          <form onSubmit={handleCoordinatorSubmit} className="register-form" noValidate>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Coordinator / Staff ID *</label>
              <input
                name="staff_id"
                className={inputClass('staff_id')}
                value={coordinatorData.staff_id}
                onChange={handleCoordinatorChange}
                placeholder="e.g. AAU/COORD/001"
                required
              />
              {fieldErrors.staff_id && <span className="field-error">{fieldErrors.staff_id}</span>}
            </div>

            <div className="form-group">
              <label>First Name *</label>
              <input
                name="first_name"
                className={inputClass('first_name')}
                value={coordinatorData.first_name}
                onChange={handleCoordinatorChange}
                placeholder="Dawit"
                required
              />
              {fieldErrors.first_name && <span className="field-error">{fieldErrors.first_name}</span>}
            </div>

            <div className="form-group">
              <label>Last Name *</label>
              <input
                name="last_name"
                className={inputClass('last_name')}
                value={coordinatorData.last_name}
                onChange={handleCoordinatorChange}
                placeholder="Tadesse"
                required
              />
              {fieldErrors.last_name && <span className="field-error">{fieldErrors.last_name}</span>}
            </div>

            <div className="form-group">
              <label>Email Address *</label>
              <input
                type="email"
                name="email"
                className={inputClass('email')}
                value={coordinatorData.email}
                onChange={handleCoordinatorChange}
                placeholder="coordinator@university.edu.et"
                required
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="form-group">
              <label>Phone Number *</label>
              <input
                type="tel"
                name="phone_number"
                className={inputClass('phone_number')}
                value={coordinatorData.phone_number}
                onChange={handleCoordinatorChange}
                placeholder="+251 91 123 4567"
                required
              />
              {fieldErrors.phone_number && <span className="field-error">{fieldErrors.phone_number}</span>}
            </div>

            <div className="form-group">
              <label>University *</label>
              <select
                name="university_name"
                className={inputClass('university_name')}
                value={coordinatorData.university_name}
                onChange={handleCoordinatorChange}
                required
              >
                <option value="">Select Ethiopian university...</option>
                {ETHIOPIAN_UNIVERSITIES.map((uni) => (
                  <option key={uni} value={uni}>
                    {uni}
                  </option>
                ))}
              </select>
              {fieldErrors.university_name && <span className="field-error">{fieldErrors.university_name}</span>}
            </div>

            <div className="form-group">
              <label>Department *</label>
              <input
                name="department"
                className={inputClass('department')}
                value={coordinatorData.department}
                onChange={handleCoordinatorChange}
                placeholder="e.g. Software Engineering"
                required
              />
              {fieldErrors.department && <span className="field-error">{fieldErrors.department}</span>}
            </div>

            <div className="form-group">
              <label>Password (min 8 chars) *</label>
              <input
                type="password"
                name="password"
                className={inputClass('password')}
                value={coordinatorData.password}
                onChange={handleCoordinatorChange}
                minLength={8}
                required
              />
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            <div className="form-group">
              <label>Confirm Password *</label>
              <input
                type="password"
                name="confirmPassword"
                className={inputClass('confirmPassword')}
                value={coordinatorData.confirmPassword}
                onChange={handleCoordinatorChange}
                minLength={8}
                required
              />
              {fieldErrors.confirmPassword && <span className="field-error">{fieldErrors.confirmPassword}</span>}
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Creating account...' : 'Register University Coordinator ↗'}
            </button>
          </form>
        )}

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign In</Link>
        </p>
      </div>
    </div>
  )
}
