import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import LanguageToggle from '../components/LanguageToggle'
import PasswordInput from '../components/PasswordInput'

export default function Login() {
  const { login, getDashboardPath, updateUser } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetMode, setResetMode] = useState(false)
  const [resetStep, setResetStep] = useState('request')
  const [resetEmail, setResetEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [resetPassword, setResetPassword] = useState('')
  const [resetMessage, setResetMessage] = useState('')

  // First-login password change state
  const [showFirstLoginPopup, setShowFirstLoginPopup] = useState(false)
  const [firstLoginRole, setFirstLoginRole] = useState('')
  const [firstLoginTarget, setFirstLoginTarget] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [firstLoginError, setFirstLoginError] = useState('')
  const [firstLoginSubmitting, setFirstLoginSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const userInfo = await login(email.trim(), password)
      if (userInfo.must_change_password) {
        // Show password change popup before navigating
        setShowFirstLoginPopup(true)
        setFirstLoginRole(userInfo.role)
        setFirstLoginTarget(getDashboardPath(userInfo.role))
      } else {
        navigate(getDashboardPath(userInfo.role), { replace: true })
      }
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.detail ||
        t('login.invalidCredentials')
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleFirstLoginSubmit = async (e) => {
    e.preventDefault()
    setFirstLoginError('')
    if (newPassword.length < 8) { setFirstLoginError('Password must be at least 8 characters.'); return }
    if (newPassword !== confirmPassword) { setFirstLoginError('Passwords do not match.'); return }
    setFirstLoginSubmitting(true)
    try {
      await api.post('/auth/change-password/', { new_password: newPassword })
      updateUser({ must_change_password: false })
      navigate(firstLoginTarget, { replace: true })
    } catch (err) {
      setFirstLoginError(err.response?.data?.error || 'Failed to update password.')
    } finally {
      setFirstLoginSubmitting(false)
    }
  }

  const handleReset = async (e) => {
    e.preventDefault()
    setResetMessage('')
    try {
      if (resetStep === 'request') {
        const res = await api.post('/password-reset/request/', {
          channel: 'email',
          destination: resetEmail.trim(),
        })
        setResetMessage(res.data.message)
        setResetStep('confirm')
      } else {
        if (!/^\d{6}$/.test(resetCode.trim())) {
          setResetMessage(t('login.errInvalidCode'))
          return
        }
        if (
          !resetPassword ||
          !resetPassword.trim() ||
          resetPassword.length < 8 ||
          !/[A-Za-z]/.test(resetPassword) ||
          !/\d/.test(resetPassword)
        ) {
          setResetMessage(t('login.errWeakPassword'))
          return
        }
        const res = await api.post('/password-reset/confirm/', {
          channel: 'email',
          destination: resetEmail.trim(),
          code: resetCode.trim(),
          password: resetPassword,
        })
        setResetMessage(res.data.message)
        setResetCode('')
        setResetPassword('')
        setResetMode(false)
        setResetStep('request')
      }
    } catch (err) {
      setResetMessage(err.response?.data?.error || t('login.errResetFailed'))
    }
  }

  return (
    <>
    <div className="auth-page">
      <div className="auth-card">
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
        <h2>{t('login.title')}</h2>
        <p>{t('login.subtitle')}</p>

        {error && <div className="auth-error-banner">{error}</div>}

        {!resetMode && (
          <form onSubmit={handleSubmit} className="auth-form-single">
            <div className="form-field">
              <label htmlFor="email">{t('login.emailLabel')}</label>
              <input
                id="email"
                type="email"
                placeholder={t('login.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <PasswordInput
              label={t('login.passwordLabel')}
              id="password"
              placeholder={t('login.passwordPlaceholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button type="submit" disabled={submitting} className="auth-submit-btn">
              {submitting ? t('login.signingIn') : t('login.signInBtn')}
            </button>
          </form>
        )}

        {resetMode && (
          <form onSubmit={handleReset} className="auth-form-single">
            {resetStep === 'request' ? (
              <div className="form-field">
                <label>{t('login.resetEmailLabel')}</label>
                <input
                  type="email"
                  placeholder={t('login.resetEmailPlaceholder')}
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                />
              </div>
            ) : (
              <>
                <div className="form-field">
                  <label>{t('login.resetCodeLabel')}</label>
                  <input
                    inputMode="numeric"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    required
                  />
                </div>
                <PasswordInput
                  label={t('login.newPasswordLabel')}
                  minLength={8}
                  placeholder={t('login.newPasswordPlaceholder')}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  required
                />
              </>
            )}
            {resetMessage && <div className="auth-error-banner">{resetMessage}</div>}
            <button type="submit" className="auth-submit-btn">
              {resetStep === 'request' ? t('login.sendResetCode') : t('login.updatePassword')}
            </button>
            <button
              type="button"
              className="refresh-btn"
              onClick={() => {
                setResetMode(false)
                setResetStep('request')
                setResetMessage('')
              }}
            >
              {t('login.backToSignIn')}
            </button>
          </form>
        )}

        {!resetMode && (
          <p style={{ textAlign: 'right', marginTop: 12 }}>
            <button
              type="button"
              className="refresh-btn"
              onClick={() => {
                setResetMode(true)
                setResetStep('request')
                setResetMessage('')
              }}
            >
              {t('login.forgotBtn')}
            </button>
          </p>
        )}

        <p className="auth-footer">
          {t('login.noAccount')} <Link to="/register">{t('login.createAccount')}</Link>
        </p>
      </div>
    </div>

    {/* First-login password change popup */}
    {showFirstLoginPopup && (
      <div className="modal-backdrop">
        <div className="modal-card" style={{ maxWidth: '420px' }}>
          <h3>🔐 Create Your Password</h3>
          <p className="modal-sub" style={{ marginBottom: '20px' }}>
            Welcome! Your account was created by an administrator. Please set a new password before continuing.
          </p>
          {firstLoginError && (
            <div className="feedback-banner" style={{ background: 'rgba(255,138,128,0.15)', borderColor: '#FF8A80', color: '#FF8A80', marginBottom: '14px' }}>
              {firstLoginError}
            </div>
          )}
          <form onSubmit={handleFirstLoginSubmit} className="dash-form">
            <div className="form-field">
              <label>New Password *</label>
              <PasswordInput
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
            <div className="form-field">
              <label>Confirm New Password *</label>
              <PasswordInput
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
              />
            </div>
            <div className="modal-buttons" style={{ marginTop: '20px' }}>
              <button
                type="submit"
                className="btn-confirm"
                disabled={firstLoginSubmitting}
                style={{ width: '100%' }}
              >
                {firstLoginSubmitting ? 'Saving...' : 'Set Password & Continue'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </>
  )
}
