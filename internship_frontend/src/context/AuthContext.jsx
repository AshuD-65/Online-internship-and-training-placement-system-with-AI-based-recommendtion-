import React, { createContext, useContext, useState, useEffect } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // Synchronously initialize state directly from localStorage so on refresh,
  // user and role are available immediately with no race conditions or flickering.
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('user_info')
      const token = localStorage.getItem('access_token')
      if (stored && token) {
        return JSON.parse(stored)
      }
    } catch (e) {
      console.error('Failed to parse user info from storage:', e)
      localStorage.removeItem('user_info')
    }
    return null
  })

  const [loading, setLoading] = useState(false)

  // Listen for storage events across tabs or local sync
  useEffect(() => {
    const syncUser = () => {
      try {
        const stored = localStorage.getItem('user_info')
        const token = localStorage.getItem('access_token')
        if (stored && token) {
          setUser(JSON.parse(stored))
        } else {
          setUser(null)
        }
      } catch {
        setUser(null)
      }
    }

    window.addEventListener('storage', syncUser)
    return () => window.removeEventListener('storage', syncUser)
  }, [])

  const login = async (email, password) => {
    const response = await api.post('/login/', { email, password })
    const data = response.data
    const userInfo = {
      user_id: data.user_id,
      email: data.email,
      role: data.role,
      must_change_password: data.must_change_password || false,
    }
    localStorage.setItem('access_token', data.access)
    localStorage.setItem('refresh_token', data.refresh)
    localStorage.setItem('user_info', JSON.stringify(userInfo))
    setUser(userInfo)
    return userInfo
  }

  const logout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('user_info')
    setUser(null)
    window.location.href = '/'
  }

  const updateUser = (updates) => {
    setUser((prev) => {
      if (!prev) return prev
      const next = { ...prev, ...updates }
      localStorage.setItem('user_info', JSON.stringify(next))
      return next
    })
  }

  const getDashboardPath = (role) => {
    switch (role) {
      case 'Candidate':
        return '/candidate'
      case 'Company Admin':
        return '/company'
      case 'Company Advisor':
        return '/advisor'
      case 'University Coordinator':
        return '/coordinator'
      case 'Platform Admin':
        return '/admin'
      default:
        return '/'
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        updateUser,
        getDashboardPath,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
