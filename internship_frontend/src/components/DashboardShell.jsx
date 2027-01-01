import React from 'react'
import { Link } from 'react-router-dom'
import Navbar from './Navbar'
import { useLanguage } from '../context/LanguageContext'

export const formatNavLabel = (str) =>
  String(str || '')
    .replace(/^\S+\s+/, '')
    .replace(/\s*\(\d+\)\s*$/, '')

export default function DashboardShell({
  avatarSrc,
  avatarInitials,
  sidebarName,
  sidebarSub,
  navItems,
  activeTab,
  onTabChange,
  sidebarFooterExtra,
  heroBadge,
  heroTitle,
  heroSub,
  heroDetails,
  heroActions,
  kpis = [],
  children,
}) {
  const { t } = useLanguage()

  return (
    <div className="dashboard-layout modern-dash">
      <Navbar fullWidth />

      <div className="dash-shell">
        <aside className="dash-sidebar">
          <div className="dash-sidebar-profile">
            <div className="dash-avatar">
              {avatarSrc ? (
                <img src={avatarSrc} alt={sidebarName || 'Profile'} className="dash-avatar-img" />
              ) : (
                <span>{avatarInitials || 'U'}</span>
              )}
            </div>
            <div className="dash-sidebar-identity">
              <strong>{sidebarName}</strong>
              <small>{sidebarSub}</small>
            </div>
          </div>

          <nav className="dash-nav" aria-label={heroBadge}>
            {navItems.map((item) => {
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`dash-nav-btn ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    onTabChange(item.id)
                    if (item.onSelect) item.onSelect()
                  }}
                >
                  <span className="dash-nav-icon" aria-hidden="true">{item.icon}</span>
                  <span className="dash-nav-label">{item.label}</span>
                  {item.badge !== null && item.badge !== undefined && (
                    <span
                      className="dash-nav-badge"
                      style={item.badgeRed ? {
                        background: '#FF4444',
                        color: '#fff',
                        borderRadius: '50%',
                        minWidth: '18px',
                        height: '18px',
                        fontSize: '11px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 4px',
                        lineHeight: 1,
                      } : undefined}
                    >
                      {item.badgeRed && item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {sidebarFooterExtra}

          <div className="dash-sidebar-footer">
            <Link to="/" className="dash-back-home">
              {t('common.backHome')}
            </Link>
          </div>
        </aside>

        <main className="dash-workspace">
          <header className="dash-hero-banner">
            <div className="dash-hero-info">
              {heroBadge && <span className="dash-badge">{heroBadge}</span>}
              <h1>{heroTitle}</h1>
              {heroSub && <p className="dash-sub">{heroSub}</p>}
              {heroDetails && <p className="dash-hero-details">{heroDetails}</p>}
              {heroActions && <div className="dash-hero-actions">{heroActions}</div>}
            </div>

            {kpis.length > 0 && (
              <div
                className="dash-kpi-grid"
                style={{ gridTemplateColumns: `repeat(${Math.min(kpis.length, 5)}, minmax(105px, 1fr))` }}
              >
                {kpis.map((kpi, idx) => (
                  <div key={idx} className={`dash-kpi-card ${kpi.accent ? 'accent' : ''}`}>
                    <span className="stat-label">{kpi.label}</span>
                    <strong className="stat-value" style={kpi.valueColor ? { color: kpi.valueColor } : undefined}>
                      {kpi.value}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </header>

          {children}
        </main>
      </div>
    </div>
  )
}
