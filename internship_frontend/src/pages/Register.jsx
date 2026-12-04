import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { ETHIOPIAN_UNIVERSITIES, UNIVERSITY_DEPARTMENTS } from '../data/ethiopianUniversities'
import { useLanguage } from '../context/LanguageContext'

const ROLE_PARAM_MAP = {
  candidate: 'candidate',
  student: 'candidate',
  independent: 'candidate',
  company: 'company',
  organization: 'company',
  coordinator: 'coordinator',
}

const CURRENT_YEAR = new Date().getFullYear()
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NAME_REGEX = /^[A-Za-z][A-Za-z\s'.-]*$/
const PHONE_CHARS_REGEX = /^\+?[0-9\s\-()]+$/
const STAFF_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9/_-]*$/
const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i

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

const emptyCandidateFields = () => ({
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

export default function Register() {
  const navigate = useNavigate()
  const { t, toggleLang, translateUniversity, translateDepartment } = useLanguage()

  const ROLE_TABS = [
    { id: 'candidate', label: t('reg.tabCandidate') },
    { id: 'company', label: t('reg.tabCompany') },
    { id: 'coordinator', label: t('reg.tabCoordinator') },
  ]

  const initialRawType = (new URLSearchParams(window.location.search).get('type') || 'candidate').toLowerCase()
  const [accountType, setAccountType] = useState(() => ROLE_PARAM_MAP[initialRawType] || 'candidate')
  const [candidateCategory, setCandidateCategory] = useState(() =>
    initialRawType === 'independent' ? '3' : '1'
  )

  const [studentData, setStudentData] = useState(emptyCandidateFields)
  const [independentData, setIndependentData] = useState(emptyCandidateFields)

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

  const [coordinatorData, setCoordinatorData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    staff_id: '',
    university_name: '',
    department: '',
    password: '',
    confirmPassword: '',
  })

  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const validatePersonName = (value, label) => {
    const cleaned = (value || '').trim()
    if (!cleaned) return t('val.req', { label })
    if (cleaned.length < 2) return t('val.minLen', { label, min: 2 })
    if (cleaned.length > 100) return t('val.maxLen', { label, max: 100 })
    if (!NAME_REGEX.test(cleaned)) return t('val.lettersOnly', { label })
    return ''
  }

  const validateEmailField = (value, label) => {
    const cleaned = (value || '').trim()
    if (!cleaned) return t('val.req', { label })
    if (!EMAIL_REGEX.test(cleaned)) return t('val.validEmail', { label: label.toLowerCase() })
    return ''
  }

  const validatePhoneField = (value, label) => {
    const cleaned = (value || '').trim()
    if (!cleaned) return t('val.req', { label })
    if (!PHONE_CHARS_REGEX.test(cleaned)) return t('val.validPhone', { label: label.toLowerCase() })
    const digits = cleaned.replace(/\D/g, '')
    if (digits.length < 9 || digits.length > 15) return t('val.phoneDigits', { label })
    return ''
  }

  const validateTextField = (value, label, minLen = 2, maxLen = 255) => {
    const cleaned = (value || '').trim()
    if (!cleaned) return t('val.req', { label })
    if (cleaned.length < minLen) return t('val.minLen', { label, min: minLen })
    if (cleaned.length > maxLen) return t('val.maxLen', { label, max: maxLen })
    return ''
  }

  const validateCgpaField = (value) => {
    const raw = String(value ?? '').trim()
    if (!raw) return t('val.req', { label: 'CGPA' })
    const num = Number(raw)
    if (Number.isNaN(num) || num < 1.5 || num > 4) return t('val.cgpaRange')
    return ''
  }

  const validateYearField = (value, label, minYear, maxYear) => {
    const raw = String(value ?? '').trim()
    if (!raw) return t('val.req', { label })
    if (!/^\d{4}$/.test(raw)) return t('val.yearDigits', { label: label.toLowerCase() })
    const year = Number(raw)
    if (year < minYear || year > maxYear) {
      return t('val.yearRange', { label, min: minYear, max: maxYear })
    }
    return ''
  }

  const validatePasswordPair = (password, confirmPassword) => {
    const errors = {}
    if (!password) {
      errors.password = t('val.req', { label: t('reg.passwordReq').replace(' *', '') })
    } else if (!password.trim()) {
      errors.password = t('val.pwBlank')
    } else if (password.length < 8) {
      errors.password = t('val.pwMin')
    } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errors.password = t('val.pwComplexity')
    }

    if (!confirmPassword) {
      errors.confirmPassword = t('val.pwConfirmReq')
    } else if (password !== confirmPassword) {
      errors.confirmPassword = t('val.pwMatch')
    }
    return errors
  }

  const switchRole = (roleId) => {
    setAccountType(roleId)
    setError('')
    setFieldErrors({})
  }

  const handleCategoryChange = (e) => {
    const nextCategory = e.target.value
    const prevIsStudent = candidateCategory === '1'
    const nextIsStudent = nextCategory === '1'

    if (prevIsStudent && !nextIsStudent) {
      setIndependentData((prev) => ({
        ...prev,
        firstName: prev.firstName || studentData.firstName,
        lastName: prev.lastName || studentData.lastName,
        email: prev.email || studentData.email,
        phoneNumber: prev.phoneNumber || studentData.phoneNumber,
      }))
    } else if (!prevIsStudent && nextIsStudent) {
      setStudentData((prev) => ({
        ...prev,
        firstName: prev.firstName || independentData.firstName,
        lastName: prev.lastName || independentData.lastName,
        email: prev.email || independentData.email,
        phoneNumber: prev.phoneNumber || independentData.phoneNumber,
      }))
    }

    setCandidateCategory(nextCategory)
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

  const validateCandidateSingleField = (name, value, isStudent) => {
    if (name === 'graduationYear') {
      return isStudent
        ? validateYearField(value, t('lbl.expectedGradYear'), CURRENT_YEAR, CURRENT_YEAR + 8)
        : validateYearField(value, t('lbl.gradYear'), 1995, CURRENT_YEAR)
    }
    if (name === 'cgpa') {
      return validateCgpaField(value)
    }
    return ''
  }

  const handleStudentChange = (e) => {
    const { name, value } = e.target
    setStudentData((prev) => ({ ...prev, [name]: value }))
    if (name === 'graduationYear' && value.trim().length >= 4) {
      const msg = validateCandidateSingleField(name, value, true)
      setFieldErrors((prev) => {
        const next = { ...prev }
        if (msg) next.graduationYear = msg
        else delete next.graduationYear
        return next
      })
      return
    }
    clearFieldError(name)
  }

  const handleIndependentChange = (e) => {
    const { name, value } = e.target
    setIndependentData((prev) => ({ ...prev, [name]: value }))
    if (name === 'graduationYear' && value.trim().length >= 4) {
      const msg = validateCandidateSingleField(name, value, false)
      setFieldErrors((prev) => {
        const next = { ...prev }
        if (msg) next.graduationYear = msg
        else delete next.graduationYear
        return next
      })
      return
    }
    clearFieldError(name)
  }

  const handleCandidateBlur = (isStudent) => (e) => {
    const { name, value } = e.target
    if (name === 'graduationYear' || name === 'cgpa') {
      const msg = validateCandidateSingleField(name, value, isStudent)
      setFieldErrors((prev) => {
        const next = { ...prev }
        if (msg) next[name] = msg
        else delete next[name]
        return next
      })
    }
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

  const validateCandidateForm = (formState, isStudent) => {
    const errs = {}
    const fn = validatePersonName(formState.firstName, t('lbl.firstName'))
    if (fn) errs.firstName = fn
    const ln = validatePersonName(formState.lastName, t('lbl.lastName'))
    if (ln) errs.lastName = ln
    const em = validateEmailField(formState.email, t('lbl.email'))
    if (em) errs.email = em
    const ph = validatePhoneField(formState.phoneNumber, t('lbl.phone'))
    if (ph) errs.phoneNumber = ph

    if (!formState.university || !ETHIOPIAN_UNIVERSITIES.includes(formState.university)) {
      errs.university = t('val.selectUniversity')
    }
    if (!formState.department || !UNIVERSITY_DEPARTMENTS.includes(formState.department)) {
      errs.department = t('val.selectDepartment')
    }

    const cgpa = validateCgpaField(formState.cgpa)
    if (cgpa) errs.cgpa = cgpa

    const yr = isStudent
      ? validateYearField(formState.graduationYear, t('lbl.expectedGradYear'), CURRENT_YEAR, CURRENT_YEAR + 8)
      : validateYearField(formState.graduationYear, t('lbl.gradYear'), 1995, CURRENT_YEAR)
    if (yr) errs.graduationYear = yr

    const pwErrs = validatePasswordPair(formState.password, formState.confirmPassword)
    if (pwErrs.password) errs.password = pwErrs.password
    if (pwErrs.confirmPassword) errs.confirmPassword = pwErrs.confirmPassword
    return errs
  }

  const validateCompanyForm = () => {
    const errs = {}
    const name = validateTextField(companyData.organizationName, t('lbl.companyName'))
    if (name) errs.organizationName = name
    const em = validateEmailField(companyData.orgEmail, t('lbl.companyEmail'))
    if (em) errs.orgEmail = em
    const ph = validatePhoneField(companyData.phone, t('lbl.companyPhone'))
    if (ph) errs.phone = ph
    const loc = validateTextField(companyData.address, t('lbl.location'))
    if (loc) errs.address = loc
    const web = companyData.website.trim()
    if (web && !URL_REGEX.test(web)) {
      errs.website = t('val.validUrl')
    }
    if (companyData.description.trim().length > 2000) {
      errs.description = t('val.maxLen', { label: t('reg.companyDesc'), max: 2000 })
    }
    const pwErrs = validatePasswordPair(companyData.adminPassword, companyData.adminConfirmPassword)
    if (pwErrs.password) errs.adminPassword = pwErrs.password
    if (pwErrs.confirmPassword) errs.adminConfirmPassword = pwErrs.confirmPassword
    return errs
  }

  const validateCoordinatorForm = () => {
    const errs = {}
    const fn = validatePersonName(coordinatorData.first_name, t('lbl.firstName'))
    if (fn) errs.first_name = fn
    const ln = validatePersonName(coordinatorData.last_name, t('lbl.lastName'))
    if (ln) errs.last_name = ln
    const em = validateEmailField(coordinatorData.email, t('lbl.email'))
    if (em) errs.email = em
    const ph = validatePhoneField(coordinatorData.phone_number, t('lbl.phone'))
    if (ph) errs.phone_number = ph
    const sid = coordinatorData.staff_id.trim()
    if (!sid) {
      errs.staff_id = t('val.staffIdReq')
    } else if (sid.length < 2 || sid.length > 100) {
      errs.staff_id = t('val.staffIdLen')
    } else if (!STAFF_ID_REGEX.test(sid)) {
      errs.staff_id = t('val.staffIdChars')
    }
    if (!coordinatorData.university_name || !ETHIOPIAN_UNIVERSITIES.includes(coordinatorData.university_name)) {
      errs.university_name = t('val.selectUniversity')
    }
    if (!coordinatorData.department || !UNIVERSITY_DEPARTMENTS.includes(coordinatorData.department)) {
      errs.department = t('val.selectDepartment')
    }
    const pwErrs = validatePasswordPair(coordinatorData.password, coordinatorData.confirmPassword)
    if (pwErrs.password) errs.password = pwErrs.password
    if (pwErrs.confirmPassword) errs.confirmPassword = pwErrs.confirmPassword
    return errs
  }

  const handleCandidateSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const isStudent = candidateCategory === '1'
    const formState = isStudent ? studentData : independentData
    const errs = validateCandidateForm(formState, isStudent)
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setError(t('reg.fixErrors'))
      return
    }
    setSubmitting(true)
    try {
      await api.post('/register/', {
        first_name: formState.firstName.trim(),
        last_name: formState.lastName.trim(),
        email: formState.email.trim(),
        phone_number: formState.phoneNumber.trim(),
        category_id: Number(candidateCategory),
        university: formState.university,
        department: formState.department,
        cgpa: parseFloat(formState.cgpa),
        graduation_year: parseInt(formState.graduationYear, 10),
        password: formState.password,
      })
      setSuccess('candidate')
    } catch (err) {
      console.error(err)
      const parsed = extractApiError(err, t('reg.errConnCandidate'))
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
      setError(t('reg.fixErrors'))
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
      const parsed = extractApiError(err, t('reg.errConnCompany'))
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
      setError(t('reg.fixErrors'))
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
        department: coordinatorData.department,
        password: coordinatorData.password,
      })
      setSuccess('coordinator')
    } catch (err) {
      console.error(err)
      const parsed = extractApiError(err, t('reg.errConnCoord'))
      setFieldErrors(parsed.fields)
      setError(parsed.banner)
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass = (name) => (fieldErrors[name] ? 'input-invalid' : '')
  const isStudentCategory = candidateCategory === '1'
  const activeCandidateData = isStudentCategory ? studentData : independentData
  const handleActiveCandidateChange = isStudentCategory ? handleStudentChange : handleIndependentChange

  return (
    <div className="auth-page">
      <div className="auth-card register-wide">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '8px' }}>
          <Link to="/" className="brand" style={{ margin: 0 }}>
            <span className="brand-mark">i</span>
            <span>{t('brand.intern')}</span>
            <b>{t('brand.connect')}</b>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              className="lang-toggle-btn"
              onClick={toggleLang}
              title={t('lang.toggleTitle')}
            >
              🌐 {t('lang.switchTo')}
            </button>
            <Link to="/" style={{ color: '#94a3b8', fontSize: '13px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
              {t('common.home')}
            </Link>
          </div>
        </div>

        <h2>{t('reg.title')}</h2>
        <p>{t('reg.subtitle')}</p>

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

        {success === 'candidate' && (
          <div className="auth-success-card">
            <h3>{t('reg.succCandTitle')}</h3>
            <p>{t('reg.succCandDesc')}</p>
            <button
              onClick={() => navigate('/login')}
              className="primary-button"
              style={{ width: '100%', marginTop: '20px' }}
            >
              {t('reg.succCandBtn')}
            </button>
          </div>
        )}

        {success === 'company' && (
          <div className="auth-success-card">
            <h3>{t('reg.succCompTitle')}</h3>
            <p style={{ color: '#8bb3ff', marginTop: '10px', lineHeight: '1.6' }}>
              {t('reg.succCompDesc')}
            </p>
            <div style={{ margin: '18px 0', padding: '14px', borderRadius: '10px', background: 'rgba(91, 140, 255, 0.1)', border: '1px solid rgba(91, 140, 255, 0.25)', fontSize: '13px', color: '#c5d3ea' }}>
              {t('reg.succCompInfo')}
            </div>
            <button
              onClick={() => navigate('/login')}
              className="primary-button"
              style={{ width: '100%', marginTop: '12px' }}
            >
              {t('reg.goToSignIn')}
            </button>
          </div>
        )}

        {success === 'coordinator' && (
          <div className="auth-success-card">
            <h3>{t('reg.succCoordTitle')}</h3>
            <p>{t('reg.succCoordDesc')}</p>
            <button
              onClick={() => navigate('/login')}
              className="primary-button"
              style={{ width: '100%', marginTop: '16px' }}
            >
              {t('reg.goToSignIn')}
            </button>
          </div>
        )}

        {/* 1. Candidate Registration Form */}
        {!success && accountType === 'candidate' && (
          <form onSubmit={handleCandidateSubmit} className="register-form" noValidate>
            <div className="form-group">
              <label>{t('reg.firstName')}</label>
              <input
                name="firstName"
                className={inputClass('firstName')}
                value={activeCandidateData.firstName}
                onChange={handleActiveCandidateChange}
                placeholder="Abebe"
                required
              />
              {fieldErrors.firstName && <span className="field-error">{fieldErrors.firstName}</span>}
            </div>

            <div className="form-group">
              <label>{t('reg.lastName')}</label>
              <input
                name="lastName"
                className={inputClass('lastName')}
                value={activeCandidateData.lastName}
                onChange={handleActiveCandidateChange}
                placeholder="Kebede"
                required
              />
              {fieldErrors.lastName && <span className="field-error">{fieldErrors.lastName}</span>}
            </div>

            <div className="form-group">
              <label>{t('reg.email')}</label>
              <input
                type="email"
                name="email"
                className={inputClass('email')}
                value={activeCandidateData.email}
                onChange={handleActiveCandidateChange}
                placeholder={isStudentCategory ? 'student@university.edu.et' : 'applicant@example.com'}
                required
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="form-group">
              <label>{t('reg.phone')}</label>
              <input
                type="tel"
                name="phoneNumber"
                className={inputClass('phoneNumber')}
                value={activeCandidateData.phoneNumber}
                onChange={handleActiveCandidateChange}
                placeholder="+251 91 123 4567"
                required
              />
              {fieldErrors.phoneNumber && <span className="field-error">{fieldErrors.phoneNumber}</span>}
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('reg.categoryLabel')}</label>
              <select
                name="categoryId"
                value={candidateCategory}
                onChange={handleCategoryChange}
                required
              >
                <option value="1">{t('reg.catStudent')}</option>
                <option value="3">{t('reg.catIndependent')}</option>
                <option value="2">{t('reg.catGraduate')}</option>
              </select>
            </div>

            {isStudentCategory ? (
              <>
                <div className="form-group">
                  <label>{t('reg.university')}</label>
                  <select
                    name="university"
                    className={inputClass('university')}
                    value={studentData.university}
                    onChange={handleStudentChange}
                    required
                  >
                    <option value="">{t('reg.selectUniversity')}</option>
                    {ETHIOPIAN_UNIVERSITIES.map((uni) => (
                      <option key={uni} value={uni}>
                        {translateUniversity(uni)}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.university && <span className="field-error">{fieldErrors.university}</span>}
                </div>

                <div className="form-group">
                  <label>{t('reg.departmentMajor')}</label>
                  <select
                    name="department"
                    className={inputClass('department')}
                    value={studentData.department}
                    onChange={handleStudentChange}
                    required
                  >
                    <option value="">{t('reg.selectDeptMajor')}</option>
                    {UNIVERSITY_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {translateDepartment(dept)}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.department && <span className="field-error">{fieldErrors.department}</span>}
                </div>

                <div className="form-group">
                  <label>{t('reg.cgpa')}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1.5"
                    max="4.00"
                    name="cgpa"
                    className={inputClass('cgpa')}
                    value={studentData.cgpa}
                    onChange={handleStudentChange}
                    onBlur={handleCandidateBlur(true)}
                    placeholder="3.50"
                    required
                  />
                  {fieldErrors.cgpa && <span className="field-error">{fieldErrors.cgpa}</span>}
                </div>

                <div className="form-group">
                  <label>{t('reg.expectedGradYear', { min: CURRENT_YEAR, max: CURRENT_YEAR + 8 })}</label>
                  <input
                    type="number"
                    name="graduationYear"
                    className={inputClass('graduationYear')}
                    value={studentData.graduationYear}
                    onChange={handleStudentChange}
                    onBlur={handleCandidateBlur(true)}
                    placeholder={String(CURRENT_YEAR + 1)}
                    min={CURRENT_YEAR}
                    max={CURRENT_YEAR + 8}
                    required
                  />
                  {fieldErrors.graduationYear && (
                    <span className="field-error">{fieldErrors.graduationYear}</span>
                  )}
                </div>

                <div className="form-group">
                  <label>{t('reg.password')}</label>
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
                  <label>{t('reg.confirmPassword')}</label>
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
              </>
            ) : (
              <>
                <div className="form-group">
                  <label>{t('reg.universityName')}</label>
                  <select
                    name="university"
                    className={inputClass('university')}
                    value={independentData.university}
                    onChange={handleIndependentChange}
                    required
                  >
                    <option value="">{t('reg.selectUniSimple')}</option>
                    {ETHIOPIAN_UNIVERSITIES.map((uni) => (
                      <option key={uni} value={uni}>
                        {translateUniversity(uni)}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.university && <span className="field-error">{fieldErrors.university}</span>}
                </div>

                <div className="form-group">
                  <label>{t('reg.departmentMajor')}</label>
                  <select
                    name="department"
                    className={inputClass('department')}
                    value={independentData.department}
                    onChange={handleIndependentChange}
                    required
                  >
                    <option value="">{t('reg.selectDeptMajor')}</option>
                    {UNIVERSITY_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {translateDepartment(dept)}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.department && <span className="field-error">{fieldErrors.department}</span>}
                </div>

                <div className="form-group">
                  <label>{t('reg.cgpa')}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1.5"
                    max="4.00"
                    name="cgpa"
                    className={inputClass('cgpa')}
                    value={independentData.cgpa}
                    onChange={handleIndependentChange}
                    onBlur={handleCandidateBlur(false)}
                    placeholder="3.50"
                    required
                  />
                  {fieldErrors.cgpa && <span className="field-error">{fieldErrors.cgpa}</span>}
                </div>

                <div className="form-group">
                  <label>{t('reg.gradYear', { max: CURRENT_YEAR })}</label>
                  <input
                    type="number"
                    name="graduationYear"
                    className={inputClass('graduationYear')}
                    value={independentData.graduationYear}
                    onChange={handleIndependentChange}
                    onBlur={handleCandidateBlur(false)}
                    placeholder={String(CURRENT_YEAR - 1)}
                    min={1995}
                    max={CURRENT_YEAR}
                    required
                  />
                  {fieldErrors.graduationYear && <span className="field-error">{fieldErrors.graduationYear}</span>}
                </div>

                <div className="form-group">
                  <label>{t('reg.password')}</label>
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
                  <label>{t('reg.confirmPassword')}</label>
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
              </>
            )}

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? t('reg.submittingCandidate') : t('reg.submitCandidate')}
            </button>
          </form>
        )}

        {/* 2. Company Registration Form */}
        {!success && accountType === 'company' && (
          <form onSubmit={handleCompanySubmit} className="register-form" noValidate>
            <div className="form-group">
              <label>{t('reg.companyName')}</label>
              <input
                name="organizationName"
                className={inputClass('organizationName')}
                value={companyData.organizationName}
                onChange={handleCompanyChange}
                placeholder="Innovatech Solutions"
                required
              />
              {fieldErrors.organizationName && <span className="field-error">{fieldErrors.organizationName}</span>}
            </div>

            <div className="form-group">
              <label>{t('reg.companyEmail')}</label>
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
              <label>{t('reg.companyPhone')}</label>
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
              <label>{t('reg.website')}</label>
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
              <label>{t('reg.location')}</label>
              <input
                name="address"
                className={inputClass('address')}
                value={companyData.address}
                onChange={handleCompanyChange}
                placeholder="Bole, Addis Ababa"
                required
              />
              {fieldErrors.address && <span className="field-error">{fieldErrors.address}</span>}
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('reg.companyDesc')}</label>
              <textarea
                name="description"
                rows={2}
                className={inputClass('description')}
                value={companyData.description}
                onChange={handleCompanyChange}
                placeholder={t('reg.companyDescPlaceholder')}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--line)', font: 'inherit' }}
              />
              {fieldErrors.description && <span className="field-error">{fieldErrors.description}</span>}
            </div>

            <div className="form-group">
              <label>{t('reg.passwordReq')}</label>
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
              <label>{t('reg.confirmPassword')}</label>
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
              {submitting ? t('reg.submittingCompany') : t('reg.submitCompany')}
            </button>
          </form>
        )}

        {/* 3. University Coordinator Registration Form */}
        {!success && accountType === 'coordinator' && (
          <form onSubmit={handleCoordinatorSubmit} className="register-form" noValidate>
            <div className="form-group">
              <label>{t('reg.firstName')}</label>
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
              <label>{t('reg.lastName')}</label>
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
              <label>{t('reg.email')}</label>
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
              <label>{t('reg.phone')}</label>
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

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('reg.staffId')}</label>
              <input
                name="staff_id"
                className={inputClass('staff_id')}
                value={coordinatorData.staff_id}
                onChange={handleCoordinatorChange}
                placeholder="AAU/COORD/001"
                required
              />
              {fieldErrors.staff_id && <span className="field-error">{fieldErrors.staff_id}</span>}
            </div>

            <div className="form-group">
              <label>{t('reg.university')}</label>
              <select
                name="university_name"
                className={inputClass('university_name')}
                value={coordinatorData.university_name}
                onChange={handleCoordinatorChange}
                required
              >
                <option value="">{t('reg.selectUniversity')}</option>
                {ETHIOPIAN_UNIVERSITIES.map((uni) => (
                  <option key={uni} value={uni}>
                    {translateUniversity(uni)}
                  </option>
                ))}
              </select>
              {fieldErrors.university_name && <span className="field-error">{fieldErrors.university_name}</span>}
            </div>

            <div className="form-group">
              <label>{t('reg.department')}</label>
              <select
                name="department"
                className={inputClass('department')}
                value={coordinatorData.department}
                onChange={handleCoordinatorChange}
                required
              >
                <option value="">{t('reg.selectDept')}</option>
                {UNIVERSITY_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {translateDepartment(dept)}
                  </option>
                ))}
              </select>
              {fieldErrors.department && <span className="field-error">{fieldErrors.department}</span>}
            </div>

            <div className="form-group">
              <label>{t('reg.password')}</label>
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
              <label>{t('reg.confirmPassword')}</label>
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
              {submitting ? t('reg.submittingCoordinator') : t('reg.submitCoordinator')}
            </button>
          </form>
        )}

        <p className="auth-footer">
          {t('reg.alreadyHave')} <Link to="/login">{t('reg.signInLink')}</Link>
        </p>
      </div>
    </div>
  )
}
