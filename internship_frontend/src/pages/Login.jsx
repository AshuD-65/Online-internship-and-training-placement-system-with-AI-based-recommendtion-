import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'

export default function Login() {
  const { login, getDashboardPath } = useAuth()
  const { t, toggleLang } = useLanguage()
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

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const res = await api.post('/login/', {
        email: email.trim(),
        password,
      })

      const data = res.data
      login(data.access, data.refresh, {
        user_id: data.user_id,
        email: data.email,
        role: data.role,
      })

      const targetPath = getDashboardPath(data.role)
      navigate(targetPath, { replace: true })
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
    <div className="auth-page">
      <div className="auth-card">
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

            <div className="form-field">
              <label htmlFor="password">{t('login.passwordLabel')}</label>
              <input
                id="password"
                type="password"
                placeholder={t('login.passwordPlaceholder')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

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
                <div className="form-field">
                  <label>{t('login.newPasswordLabel')}</label>
                  <input
                    type="password"
                    minLength={8}
                    placeholder={t('login.newPasswordPlaceholder')}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    required
                  />
                </div>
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
  )
}
