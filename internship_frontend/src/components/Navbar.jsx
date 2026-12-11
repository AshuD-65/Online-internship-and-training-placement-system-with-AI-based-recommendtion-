import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../api/client'

export default function Navbar() {
  const { user, logout, getDashboardPath } = useAuth()
  const { lang, toggleLang, t, translateRole } = useLanguage()
  const [notifications, setNotifications] = useState([])
  const [showNotifications, setShowNotifications] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    if (user) {
      fetchNotifications()
    }
  }, [user])

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications/')
      const notifs = res.data.notifications || res.data || []
      setNotifications(notifs)
      const unread = notifs.filter((n) => !n.is_read).length
      setUnreadCount(unread)
    } catch (err) {
      console.error('Failed to load notifications', err)
    }
  }

  const markAsRead = async (notificationId) => {
    try {
      await api.patch(`/notifications/${notificationId}/read/`)
      setNotifications((prev) =>
        prev.map((n) =>
          n.notification_id === notificationId ? { ...n, is_read: true } : n
        )
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch (err) {
      console.error('Failed to mark notification as read', err)
    }
  }

  return (
    <nav className="navbar">
      <Link to={user ? getDashboardPath(user.role) : '/'} className="brand">
        <span className="brand-mark">i</span>
        <span>{t('brand.intern')}</span>
        <b>{t('brand.connect')}</b>
      </Link>

      <div className="nav-links">
        <button
          type="button"
          className="lang-toggle-btn"
          onClick={toggleLang}
          title={t('lang.toggleTitle')}
        >
          🌐 {t('lang.switchTo')}
        </button>

        {user ? (
          <>
            <Link to="/" className="nav-link" style={{ color: '#ffffff' }}>
              {t('nav.home')}
            </Link>
            <Link to={getDashboardPath(user.role)} className="nav-current">
              {t('nav.dashboard')}
            </Link>
            <div className="nav-role-badge">{translateRole(user.role)}</div>

            {/* Notification Bell */}
            <div className="notif-wrapper">
              <button
                type="button"
                className="notif-bell-btn"
                onClick={() => setShowNotifications(!showNotifications)}
                title={t('nav.notifications')}
              >
                🔔
                {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
              </button>

              {showNotifications && (
                <div className="notif-dropdown">
                  <div className="notif-header">
                    <strong>{t('nav.notifications')}</strong>
                    <button onClick={fetchNotifications} className="notif-refresh">↻</button>
                  </div>
                  <div className="notif-list">
                    {notifications.length === 0 ? (
                      <p className="notif-empty">{t('nav.noNotifications')}</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.notification_id}
                          className={`notif-item ${n.is_read ? 'read' : 'unread'}`}
                          onClick={() => !n.is_read && markAsRead(n.notification_id)}
                        >
                          <div className="notif-item-top">
                            <strong>{n.title}</strong>
                            <small>{new Date(n.created_at).toLocaleDateString(lang === 'am' ? 'am-ET' : undefined)}</small>
                          </div>
                          <p>{n.message}</p>
                          {!n.is_read && <span className="notif-dot">{t('nav.unread')}</span>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="user-email-label">{user.email}</span>
            <button onClick={logout} className="logout-btn">
              {t('nav.signOut')}
            </button>
          </>
        ) : (
          <>
            <Link to="/" className="nav-current">{t('nav.home')}</Link>
            <a href="#features">{t('nav.platform')}</a>
            <a href="#how-it-works">{t('nav.howItWorks')}</a>
            <Link to="/login" className="nav-login">{t('nav.signIn')}</Link>
            <Link to="/register" className="nav-button">
              {t('nav.getStarted')} <span>↗</span>
            </Link>
          </>
        )}
      </div>
    </nav>
  )
}
