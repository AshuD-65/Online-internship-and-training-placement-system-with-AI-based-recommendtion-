import React from 'react'
import { Navigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth()
  const { t, translateRole } = useLanguage()

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#080d1b', color: '#8aaeff' }}>
        <p>{t('common.loadingApp')}</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div style={{ minHeight: '100vh', padding: '60px 20px', textAlign: 'center', background: '#080d1b', color: '#f4f7ff' }}>
        <h2>{t('common.accessDenied')}</h2>
        <p style={{ color: '#9baac3', marginTop: '12px' }}>
          {t('common.accessDeniedMsg', { role: translateRole(user.role) })}
        </p>
        <Link to="/" style={{ display: 'inline-block', marginTop: '20px', padding: '8px 18px', background: '#3b82f6', color: '#fff', borderRadius: '6px', textDecoration: 'none' }}>
          {t('common.returnHome')}
        </Link>
      </div>
    )
  }

  return children
}
