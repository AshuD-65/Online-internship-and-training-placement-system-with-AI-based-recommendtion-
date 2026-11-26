import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'

export default function Navbar() {
  const { user, logout, getDashboardPath } = useAuth()
  const navigate = useNavigate()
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
        <span>Intern</span>
        <b>Connect</b>
      </Link>

      <div className="nav-links">
        {user ? (
          <>
            <Link to="/" className="nav-link" style={{ color: '#94a3b8' }}>
              Home
            </Link>
            <Link to={getDashboardPath(user.role)} className="nav-current">
              Dashboard
            </Link>
            <div className="nav-role-badge">{user.role}</div>

            {/* Notification Bell */}
            <div className="notif-wrapper">
              <button
                type="button"
                className="notif-bell-btn"
                onClick={() => setShowNotifications(!showNotifications)}
                title="Notifications"
              >
                🔔
                {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
              </button>

              {showNotifications && (
                <div className="notif-dropdown">
                  <div className="notif-header">
                    <strong>Notifications</strong>
                    <button onClick={fetchNotifications} className="notif-refresh">↻</button>
                  </div>
                  <div className="notif-list">
                    {notifications.length === 0 ? (
                      <p className="notif-empty">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.notification_id}
                          className={`notif-item ${n.is_read ? 'read' : 'unread'}`}
                          onClick={() => !n.is_read && markAsRead(n.notification_id)}
                        >
                          <div className="notif-item-top">
                            <strong>{n.title}</strong>
                            <small>{new Date(n.created_at).toLocaleDateString()}</small>
                          </div>
                          <p>{n.message}</p>
                          {!n.is_read && <span className="notif-dot">● Unread</span>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="user-email-label">{user.email}</span>
            <button onClick={logout} className="logout-btn">
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link to="/" className="nav-current">Home</Link>
            <a href="#features">Platform</a>
            <a href="#how-it-works">How it works</a>
            <Link to="/login" className="nav-login">Sign in</Link>
            <Link to="/register" className="nav-button">
              Get started <span>↗</span>
            </Link>
          </>
        )}
      </div>
    </nav>
  )
}
