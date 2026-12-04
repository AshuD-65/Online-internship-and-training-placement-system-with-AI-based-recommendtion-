import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetMode, setResetMode] = useState(false)
  const [resetStep, setResetStep] = useState('request')
  const [resetChannel, setResetChannel] = useState('email')
  const [resetDestination, setResetDestination] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [resetPassword, setResetPassword] = useState('')
  const [resetMessage, setResetMessage] = useState('')
  const { user, isAuthenticated, login, getDashboardPath } = useAuth()
  const navigate = useNavigate()

  // If already authenticated, redirect immediately to the user's dashboard
  useEffect(() => {
    if (isAuthenticated && user?.role) {
      navigate(getDashboardPath(user.role), { replace: true })
    }
  }, [isAuthenticated, user, navigate, getDashboardPath])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const loggedUser = await login(email.trim(), password)
      const targetPath = getDashboardPath(loggedUser.role)
      navigate(targetPath, { replace: true })
    } catch (err) {
      console.error(err)
      const msg =
        err.response?.data?.error ||
        err.response?.data?.detail ||
        'Invalid credentials. Please verify your email and password.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = async (e) => {
    e.preventDefault(); setResetMessage('')
    try {
      if (resetStep === 'request') {
        const res = await api.post('/password-reset/request/', { channel: resetChannel, destination: resetDestination })
        setResetMessage(res.data.message); setResetStep('confirm')
      } else {
        if (!/^\d{6}$/.test(resetCode.trim())) {
          setResetMessage('Enter the 6-digit reset code.')
          return
        }
        if (!resetPassword || !resetPassword.trim() || resetPassword.length < 8 || !/[A-Za-z]/.test(resetPassword) || !/\d/.test(resetPassword)) {
          setResetMessage('Password must be at least 8 characters and include at least 1 letter and 1 number.')
          return
        }
        const res = await api.post('/password-reset/confirm/', { channel: resetChannel, destination: resetDestination, code: resetCode.trim(), password: resetPassword })
        setResetMessage(res.data.message); setResetCode(''); setResetPassword(''); setResetMode(false); setResetStep('request')
      }
    } catch (err) { setResetMessage(err.response?.data?.error || 'Password reset failed.') }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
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
        <h2>Welcome back</h2>
        <p>Sign in to access your dashboard and opportunities.</p>

        {error && <div className="auth-error-banner">{error}</div>}

        {!resetMode && <form onSubmit={handleSubmit} className="auth-form-single">
          <div className="form-field">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              placeholder="e.g. candidate@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" disabled={submitting} className="auth-submit-btn">
            {submitting ? 'Signing in...' : 'Sign In ↗'}
          </button>
        </form>}

        {resetMode && <form onSubmit={handleReset} className="auth-form-single">
          {resetStep === 'request' ? <>
            <div className="form-field"><label>Reset through</label><select value={resetChannel} onChange={(e) => setResetChannel(e.target.value)}><option value="email">Email</option><option value="phone">SMS phone number</option></select></div>
            <div className="form-field"><label>{resetChannel === 'email' ? 'Account email' : 'Account phone number'}</label><input type={resetChannel === 'email' ? 'email' : 'tel'} value={resetDestination} onChange={(e) => setResetDestination(e.target.value)} required /></div>
          </> : <>
            <div className="form-field"><label>6 digit reset code</label><input inputMode="numeric" value={resetCode} onChange={(e) => setResetCode(e.target.value)} required /></div>
            <div className="form-field"><label>New password (8+ chars, min 1 letter &amp; 1 number)</label><input type="password" minLength={8} placeholder="e.g. Pass1234" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} required /></div>
          </>}
          {resetMessage && <div className="auth-error-banner">{resetMessage}</div>}
          <button type="submit" className="auth-submit-btn">{resetStep === 'request' ? 'Send reset code' : 'Update password'}</button>
          <button type="button" className="refresh-btn" onClick={() => { setResetMode(false); setResetMessage('') }}>Back to sign in</button>
        </form>}

        {!resetMode && <p style={{ textAlign: 'right', marginTop: 12 }}><button type="button" className="refresh-btn" onClick={() => { setResetMode(true); setResetMessage('') }}>Forgot password?</button></p>}

        <p className="auth-footer">
          Don't have an account? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </div>
  )
}
