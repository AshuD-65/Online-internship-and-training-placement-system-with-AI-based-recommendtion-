import React from 'react'
import { Navigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth()
  const { t, translateRole } = useLanguage()

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#141110', color: '#ffffff' }}>
        <p>{t('common.loadingApp')}</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div style={{ minHeight: '100vh', padding: '60px 20px', textAlign: 'center', background: '#141110', color: '#ffffff' }}>
        <h2>{t('common.accessDenied')}</h2>
        <p style={{ color: '#ffffff', marginTop: '12px' }}>
          {t('common.accessDeniedMsg', { role: translateRole(user.role) })}
        </p>
        <Link to="/" style={{ display: 'inline-block', marginTop: '20px', padding: '8px 18px', background: 'linear-gradient(120deg, #E07A1F, #B85A14)', color: '#ffffff', borderRadius: '6px', textDecoration: 'none' }}>
          {t('common.returnHome')}
        </Link>
      </div>
    )
  }

  return children
}
