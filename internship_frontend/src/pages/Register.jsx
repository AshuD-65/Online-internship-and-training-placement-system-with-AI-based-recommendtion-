import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import {
  ETHIOPIAN_UNIVERSITIES,
  UNIVERSITY_DEPARTMENTS,
  UNIVERSITY_DEPARTMENTS_BY_UNIVERSITY,
} from '../data/ethiopianUniversities'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from '../components/LanguageToggle'
import PasswordInput from '../components/PasswordInput'

const ROLE_PARAM_MAP = {
  candidate: 'candidate',
  student: 'candidate',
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
const ETHIOPIAN_STATES = [
  'Addis Ababa',
  'Afar',
  'Amhara',
  'Benishangul-Gumuz',
  'Central Ethiopia',
  'Dire Dawa',
  'Gambela',
  'Harari',
  'Oromia',
  'Sidama',
  'South Ethiopia',
  'South West Ethiopia',
  'Somali',
  'Tigray',
]
const ETHIOPIAN_CITIES = [
  'Addis Ababa',
]
const ETHIOPIAN_CITIES_BY_STATE = {
  'Addis Ababa': ['Addis Ketema', 'Akaky Kaliti', 'Arada', 'Bole', 'Gullele', 'Kirkos', 'Kolfe Keranio', 'Lemi Kura', 'Lideta', 'Nifas Silk-Lafto', 'Yeka'],
  Afar: ['Asaita', 'Awash', 'Abala', 'Dubti', 'Logiya', 'Mille', 'Samara', 'Semera'],
  Amhara: ['Bahir Dar', 'Debark', 'Debre Birhan', 'Debre Markos', 'Dessie', 'Gondar', 'Kombolcha', 'Woldia'],
  'Benishangul-Gumuz': ['Assosa', 'Bambasi', 'Gilgel Beles', 'Metekel'],
  'Central Ethiopia': ['Hosaena', 'Durame', 'Wolkite', 'Alaba', 'Butajira'],
  'Dire Dawa': ['Dire Dawa', 'Dechatu', 'Gende Koricha', 'Sabian'],
  Gambela: ['Gambela', 'Itang', 'Pugnido'],
  Harari: ['Harar', 'Aweday', 'Dire Teyara'],
  Oromia: ['Adama', 'Arsi Negele', 'Assela', 'Bishoftu', 'Burayu', 'Chiro', 'Gimbi', 'Jimma', 'Nekemte', 'Shashamane', 'Woliso'],
  Sidama: ['Hawassa', 'Bensa', 'Dilla', 'Yirgalem'],
  'South Ethiopia': ['Arba Minch', 'Sodo', 'Boditi', 'Jinka', 'Wolaita Sodo'],
  'South West Ethiopia': ['Mizan Aman', 'Tepi', 'Bonga', 'Masha'],
  Somali: ['Jijiga', 'Degehabur', 'Dollo Ado', 'Gode', 'Kabridahar', 'Kelafo'],
  Tigray: ['Mekelle', 'Adigrat', 'Axum', 'Shire', 'Humera', 'Adwa'],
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

const emptyCandidateFields = () => ({
  firstName: '',
  lastName: '',
  email: '',
  phoneNumber: '',
  password: '',
  confirmPassword: '',
  university: '',
  department: '',
  cgpa: '',
  graduationYear: '',
})

export default function Register() {
  const navigate = useNavigate()
  const { t, translateUniversity, translateDepartment } = useLanguage()

  const ROLE_TABS = [
    { id: 'candidate', label: t('reg.tabCandidate') },
    { id: 'company', label: t('reg.tabCompany') },
    { id: 'coordinator', label: t('reg.tabCoordinator') },
  ]

  const initialRawType = (new URLSearchParams(window.location.search).get('type') || 'candidate').toLowerCase()
  const [accountType, setAccountType] = useState(() => ROLE_PARAM_MAP[initialRawType] || 'candidate')
  const [candidateCategory, setCandidateCategory] = useState(() =>
    initialRawType === 'student' ? '1' : ''
  )
  const [candidateStudentType, setCandidateStudentType] = useState('')

  const [candidateData, setCandidateData] = useState(emptyCandidateFields)

  const [companyData, setCompanyData] = useState({
    organizationName: '',
    orgEmail: '',
    phone: '',
    website: '',
    state: '',
    city: '',
    tinNumber: '',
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

  const handleCategoryChange = (e) => {
    setCandidateCategory(e.target.value)
    setCandidateStudentType('')
    setCandidateData((prev) => ({ ...prev, graduationYear: '', university: '', department: '' }))
    setError('')
    setFieldErrors({})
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

  const handleCandidateChange = (e) => {
    const { name, value } = e.target
    if (name === 'university') {
      setCandidateData((prev) => ({ ...prev, university: value, department: '' }))
      clearFieldError(name)
      clearFieldError('department')
      return
    }
    setCandidateData((prev) => ({ ...prev, [name]: value }))
    if (name === 'graduationYear' && candidateCategory && value.trim().length >= 4) {
      const msg = validateCandidateSingleField(name, value, candidateCategory === '1')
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

  const handleCandidateBlur = (e) => {
    const { name, value } = e.target
    if ((name === 'graduationYear' || name === 'cgpa') && candidateCategory) {
      const msg = validateCandidateSingleField(name, value, candidateCategory === '1')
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
    setCompanyData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'state' ? { city: '' } : {}),
    }))
    clearFieldError(name)
  }

  const handleCoordinatorChange = (e) => {
    const { name, value } = e.target
    setCoordinatorData((prev) => ({ ...prev, [name]: value }))
    clearFieldError(name)
  }

  const validateCandidateForm = () => {
    const errs = {}
    const fn = validatePersonName(candidateData.firstName, t('lbl.firstName'))
    if (fn) errs.firstName = fn
    const ln = validatePersonName(candidateData.lastName, t('lbl.lastName'))
    if (ln) errs.lastName = ln
    const em = validateEmailField(candidateData.email, t('lbl.email'))
    if (em) errs.email = em
    const ph = validatePhoneField(candidateData.phoneNumber, t('lbl.phone'))
    if (ph) errs.phoneNumber = ph

    const pwErrs = validatePasswordPair(candidateData.password, candidateData.confirmPassword)
    if (pwErrs.password) errs.password = pwErrs.password
    if (pwErrs.confirmPassword) errs.confirmPassword = pwErrs.confirmPassword

    if (!['1', '2'].includes(candidateCategory)) {
      errs.categoryId = t('val.selectCategory')
      return errs
    }
    if (candidateCategory === '1' && !candidateStudentType) {
      errs.studentType = 'Please select academic or personal student.'
      return errs
    }

    const isStudent = candidateCategory === '1'
    if (!candidateData.university || !ETHIOPIAN_UNIVERSITIES.includes(candidateData.university)) {
      errs.university = t('val.selectUniversity')
    }
    const departmentOptions =
      UNIVERSITY_DEPARTMENTS_BY_UNIVERSITY[candidateData.university] || UNIVERSITY_DEPARTMENTS
    if (!candidateData.department || !departmentOptions.includes(candidateData.department)) {
      errs.department = t('val.selectDepartment')
    }

    const cgpa = validateCgpaField(candidateData.cgpa)
    if (cgpa) errs.cgpa = cgpa

    const yr = isStudent
      ? validateYearField(candidateData.graduationYear, t('lbl.expectedGradYear'), CURRENT_YEAR, CURRENT_YEAR + 8)
      : validateYearField(candidateData.graduationYear, t('lbl.gradYear'), 1995, CURRENT_YEAR)
    if (yr) errs.graduationYear = yr

    return errs
  }

  const validateCompanyForm = () => {
    const errs = {}
    const name = validateTextField(companyData.organizationName, t('lbl.companyName'))
    if (name) errs.organizationName = name
    const em = validateEmailField(companyData.orgEmail, t('lbl.companyEmail'))
    if (em) errs.orgEmail = em
    const pwErrs = validatePasswordPair(companyData.adminPassword, companyData.adminConfirmPassword)
    if (pwErrs.password) errs.adminPassword = pwErrs.password
    if (pwErrs.confirmPassword) errs.adminConfirmPassword = pwErrs.confirmPassword
    const ph = validatePhoneField(companyData.phone, t('lbl.companyPhone'))
    if (ph) errs.phone = ph
    if (!companyData.state) errs.state = 'Please select a state.'
    if (!companyData.city) errs.city = 'Please select a city.'
    if (!/^\d{10}$/.test(companyData.tinNumber.trim())) errs.tinNumber = 'TIN number must contain 10 digits.'
    const web = companyData.website.trim()
    if (web && !URL_REGEX.test(web)) {
      errs.website = t('val.validUrl')
    }
    if (companyData.description.trim().length > 2000) {
      errs.description = t('val.maxLen', { label: t('reg.companyDesc'), max: 2000 })
    }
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
    const pwErrs = validatePasswordPair(coordinatorData.password, coordinatorData.confirmPassword)
    if (pwErrs.password) errs.password = pwErrs.password
    if (pwErrs.confirmPassword) errs.confirmPassword = pwErrs.confirmPassword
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
    return errs
  }

  const handleCandidateSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const errs = validateCandidateForm()
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setError(t('reg.fixErrors'))
      return
    }
    setSubmitting(true)
    try {
      await api.post('/register/', {
        first_name: candidateData.firstName.trim(),
        last_name: candidateData.lastName.trim(),
        email: candidateData.email.trim(),
        phone_number: candidateData.phoneNumber.trim(),
        category_id: candidateCategory === '1'
          ? (candidateStudentType === 'personal' ? 4 : 1)
          : Number(candidateCategory),
        university: candidateData.university,
        department: candidateData.department,
        cgpa: parseFloat(candidateData.cgpa),
        graduation_year: parseInt(candidateData.graduationYear, 10),
        password: candidateData.password,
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
        ...(parsed.fields.category_id ? { categoryId: parsed.fields.category_id } : {}),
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
        state: companyData.state,
        city: companyData.city,
        tin_number: companyData.tinNumber.trim(),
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
  const hasChosenCategory = candidateCategory === '1' || candidateCategory === '2'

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
            <LanguageToggle />
            <Link to="/" style={{ color: '#ffffff', fontSize: '13px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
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
            <p style={{ color: '#ffffff', marginTop: '10px', lineHeight: '1.6' }}>
              {t('reg.succCompDesc')}
            </p>
            <div style={{ margin: '18px 0', padding: '14px', borderRadius: '10px', background: '#3A2411', border: '1px solid rgba(242, 140, 40, 0.45)', fontSize: '13px', color: '#ffffff' }}>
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
            <p>Your coordinator account has been submitted. A <strong>Platform Admin</strong> must approve your account before you can sign in. You will be able to log in once approved.</p>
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
                value={candidateData.firstName}
                onChange={handleCandidateChange}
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
                value={candidateData.lastName}
                onChange={handleCandidateChange}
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
                value={candidateData.email}
                onChange={handleCandidateChange}
                placeholder="student@university.edu.et"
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
                value={candidateData.phoneNumber}
                onChange={handleCandidateChange}
                placeholder="+251 91 123 4567"
                required
              />
              {fieldErrors.phoneNumber && <span className="field-error">{fieldErrors.phoneNumber}</span>}
            </div>

            <div className="form-group">
              <PasswordInput
                label={t('reg.password')}
                name="password"
                className={inputClass('password')}
                value={candidateData.password}
                onChange={handleCandidateChange}
                minLength={8}
                required
              />
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            <div className="form-group">
              <PasswordInput
                label={t('reg.confirmPassword')}
                name="confirmPassword"
                className={inputClass('confirmPassword')}
                value={candidateData.confirmPassword}
                onChange={handleCandidateChange}
                minLength={8}
                required
              />
              {fieldErrors.confirmPassword && <span className="field-error">{fieldErrors.confirmPassword}</span>}
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('reg.categoryLabel')}</label>
              <select
                name="categoryId"
                className={inputClass('categoryId')}
                value={candidateCategory}
                onChange={handleCategoryChange}
                required
              >
                <option value="">{t('reg.selectCategory')}</option>
                <option value="1">{t('reg.catStudent')}</option>
                <option value="2">{t('reg.catGraduate')}</option>
              </select>
              {fieldErrors.categoryId && <span className="field-error">{fieldErrors.categoryId}</span>}
            </div>

            {candidateCategory === '1' && (
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label>Internship for *</label>
                <select
                  value={candidateStudentType}
                  onChange={(e) => setCandidateStudentType(e.target.value)}
                  className={inputClass('studentType')}
                  required
                >
                  <option value="">Select Internship for</option>
                  <option value="academic">Academic use</option>
                  <option value="personal">Personal use</option>
                </select>
                {fieldErrors.studentType && <span className="field-error">{fieldErrors.studentType}</span>}
              </div>
            )}

            {hasChosenCategory && (
              <>
                <div className="form-group">
                  <label>{t('reg.university')}</label>
                  <select
                    name="university"
                    className={inputClass('university')}
                    value={candidateData.university}
                    onChange={handleCandidateChange}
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
                    value={candidateData.department}
                    onChange={handleCandidateChange}
                    required
                  >
                    <option value="">{t('reg.selectDeptMajor')}</option>
                    {(UNIVERSITY_DEPARTMENTS_BY_UNIVERSITY[candidateData.university] || UNIVERSITY_DEPARTMENTS).map((dept) => (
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
                    value={candidateData.cgpa}
                    onChange={handleCandidateChange}
                    onBlur={handleCandidateBlur}
                    placeholder="3.50"
                    required
                  />
                  {fieldErrors.cgpa && <span className="field-error">{fieldErrors.cgpa}</span>}
                </div>

                <div className="form-group">
                  <label>
                    {isStudentCategory
                      ? t('reg.expectedGradYear', { min: CURRENT_YEAR, max: CURRENT_YEAR + 8 })
                      : t('reg.gradYear', { max: CURRENT_YEAR })}
                  </label>
                  <input
                    type="number"
                    name="graduationYear"
                    className={inputClass('graduationYear')}
                    value={candidateData.graduationYear}
                    onChange={handleCandidateChange}
                    onBlur={handleCandidateBlur}
                    placeholder={isStudentCategory ? String(CURRENT_YEAR + 1) : String(CURRENT_YEAR - 1)}
                    min={isStudentCategory ? CURRENT_YEAR : 1995}
                    max={isStudentCategory ? CURRENT_YEAR + 8 : CURRENT_YEAR}
                    required
                  />
                  {fieldErrors.graduationYear && (
                    <span className="field-error">{fieldErrors.graduationYear}</span>
                  )}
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
              <PasswordInput
                label={t('reg.passwordReq')}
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
              <PasswordInput
                label={t('reg.confirmPassword')}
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

            <div className="form-group">
              <label>State / Region *</label>
              <select
                name="state"
                className={inputClass('state')}
                value={companyData.state}
                onChange={handleCompanyChange}
                required
              >
                <option value="">Select state / region</option>
                {ETHIOPIAN_STATES.map((state) => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
              {fieldErrors.state && <span className="field-error">{fieldErrors.state}</span>}
            </div>

            <div className="form-group">
              <label>City *</label>
              <select
                name="city"
                className={inputClass('city')}
                value={companyData.city}
                onChange={handleCompanyChange}
                required
              >
                <option value="">Select city</option>
                {(ETHIOPIAN_CITIES_BY_STATE[companyData.state] || ETHIOPIAN_CITIES).map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
              {fieldErrors.city && <span className="field-error">{fieldErrors.city}</span>}
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Company TIN Number *</label>
              <input
                name="tinNumber"
                inputMode="numeric"
                className={inputClass('tinNumber')}
                value={companyData.tinNumber}
                onChange={handleCompanyChange}
                placeholder="10-digit TIN number"
                maxLength={10}
                required
              />
              {fieldErrors.tinNumber && <span className="field-error">{fieldErrors.tinNumber}</span>}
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

            <div className="form-group">
              <PasswordInput
                label={t('reg.password')}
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
              <PasswordInput
                label={t('reg.confirmPassword')}
                name="confirmPassword"
                className={inputClass('confirmPassword')}
                value={coordinatorData.confirmPassword}
                onChange={handleCoordinatorChange}
                minLength={8}
                required
              />
              {fieldErrors.confirmPassword && <span className="field-error">{fieldErrors.confirmPassword}</span>}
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
