import React from 'react'
import { Navigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth()

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#080d1b', color: '#8aaeff' }}>
        <p>Loading application...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div style={{ minHeight: '100vh', padding: '60px 20px', textAlign: 'center', background: '#080d1b', color: '#f4f7ff' }}>
        <h2>Access Denied</h2>
        <p style={{ color: '#9baac3', marginTop: '12px' }}>
          Your role ({user.role}) is not authorized to access this dashboard.
        </p>
        <Link to="/" style={{ display: 'inline-block', marginTop: '20px', padding: '8px 18px', background: '#3b82f6', color: '#fff', borderRadius: '6px', textDecoration: 'none' }}>
          ← Return Home
        </Link>
      </div>
    )
  }

  return children
}
