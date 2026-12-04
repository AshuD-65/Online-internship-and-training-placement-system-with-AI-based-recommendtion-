import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import Navbar from '../components/Navbar'
import { useLanguage } from '../context/LanguageContext'

function DashboardPreview({ reduceMotion, t }) {
  return (
    <div className="preview-scene" aria-label={t('home.previewAria')}>
      <div className="scene-glow" />
      <motion.div
        className="orbit orbit-a"
        animate={reduceMotion ? {} : { rotate: 360 }}
        transition={{ duration: 42, repeat: Infinity, ease: 'linear' }}
      />
      <motion.div
        className="orbit orbit-b"
        animate={reduceMotion ? {} : { rotate: -360 }}
        transition={{ duration: 55, repeat: Infinity, ease: 'linear' }}
      />

      <motion.div
        className="dashboard-window"
        initial={{ opacity: 0, y: 35, rotateY: -8, rotateX: 5 }}
        animate={{ opacity: 1, y: 0, rotateY: 0, rotateX: 0 }}
        transition={{ duration: 1, delay: 0.25, ease: 'easeOut' }}
        whileHover={reduceMotion ? {} : { y: -7, rotateY: -2, rotateX: 1 }}
      >
        <div className="window-topbar">
          <div className="window-brand">
            <span className="brand-mark">i</span> {t('brand.intern')}{t('brand.connect')}
          </div>
          <div className="window-dots"><i /><i /><i /></div>
        </div>
        <div className="window-body">
          <aside className="preview-sidebar">
            <span className="sidebar-active">▦</span>
            <span>⌕</span><span>♡</span><span>▤</span><span>⚙</span>
            <div className="sidebar-avatar">S</div>
          </aside>
          <div className="preview-main">
            <div className="preview-welcome">
              <div>
                <small>{t('home.previewKicker')}</small>
                <h3>{t('home.previewWelcome')} <span>✦</span></h3>
                <p>{t('home.previewSub')}</p>
              </div>
              <div className="preview-profile">C</div>
            </div>
            <div className="preview-stats">
              <div><small>{t('home.previewAiMatch')}</small><strong>94%</strong><span className="stat-up">{t('home.previewHighCompat')}</span></div>
              <div><small>{t('home.previewOpenRoles')}</small><strong>18</strong><span>{t('home.previewActivePostings')}</span></div>
              <div><small>{t('home.previewApps')}</small><strong>03</strong><span>{t('home.previewInReview')}</span></div>
            </div>
            <div className="preview-section-head"><strong>{t('home.previewRecsTitle')}</strong><span>{t('home.previewViewAll')}</span></div>
            <div className="opportunity-row">
              <div className="company-symbol symbol-blue">T</div>
              <div className="opportunity-info"><strong>{t('home.previewJob1Title')}</strong><small>{t('home.previewJob1Meta')}</small></div>
              <b>94% <small>{t('home.previewMatchWord')}</small></b>
            </div>
            <div className="opportunity-row">
              <div className="company-symbol symbol-violet">A</div>
              <div className="opportunity-info"><strong>{t('home.previewJob2Title')}</strong><small>{t('home.previewJob2Meta')}</small></div>
              <b>89% <small>{t('home.previewMatchWord')}</small></b>
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div className="float-chip chip-match"
        animate={reduceMotion ? {} : { y: [0, -12, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon">✦</span><div><small>{t('home.chipMatchTitle')}</small><strong>{t('home.chipMatchSub')}</strong></div>
      </motion.div>
      <motion.div className="float-chip chip-opportunity"
        animate={reduceMotion ? {} : { y: [0, 10, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon chip-icon-green">↗</span><div><small>{t('home.chipOppTitle')}</small><strong>{t('home.chipOppSub')}</strong></div>
      </motion.div>
    </div>
  )
}

export default function Home() {
  const { t } = useLanguage()
  const reduceMotion = useReducedMotion()
  const [activeSection, setActiveSection] = useState(0)

  const features = [
    {
      number: '01',
      icon: '⌕',
      title: t('home.feat1Title'),
      description: t('home.feat1Desc'),
      tag: t('home.feat1Tag'),
    },
    {
      number: '02',
      icon: '✳',
      title: t('home.feat2Title'),
      description: t('home.feat2Desc'),
      tag: t('home.feat2Tag'),
    },
    {
      number: '03',
      icon: '↗',
      title: t('home.feat3Title'),
      description: t('home.feat3Desc'),
      tag: t('home.feat3Tag'),
    },
  ]

  const steps = [
    ['01', t('home.step1Title'), t('home.step1Desc')],
    ['02', t('home.step2Title'), t('home.step2Desc')],
    ['03', t('home.step3Title'), t('home.step3Desc')],
    ['04', t('home.step4Title'), t('home.step4Desc')],
  ]

  useEffect(() => {
    if (reduceMotion) return
    const timer = setInterval(() => {
      setActiveSection((prev) => (prev + 1) % 4)
    }, 9000)
    return () => clearInterval(timer)
  }, [reduceMotion])

  const reveal = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 28 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: reduceMotion ? 0 : 0.65 },
    },
  }

  return (
    <div className="app">
      <Navbar />

      <main className="presentation-stage">
        {/* SLIDE 1: HERO */}
        <section className={`presentation-slide ${activeSection === 0 ? 'active' : ''}`}>
          <main className="hero-section">
            <div className="hero-grid" />
            <div className="hero-content">
              <motion.div className="eyebrow"
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}>
                <span className="eyebrow-line" /> {t('home.eyebrow')}
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.12 }}>
                {t('home.heroTitle1')}<br />{t('home.heroTitle2')} <span>{t('home.heroTitleSpan')}</span>
              </motion.h1>

              <motion.p className="hero-description"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.28 }}>
                {t('home.heroDesc')}
              </motion.p>

              <motion.div className="hero-actions"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.4 }}>
                <Link to="/register" className="primary-button">{t('home.exploreBtn')} <span>↗</span></Link>
                <Link to="/login" className="secondary-button"><span className="play-icon">→</span> {t('home.signInBtn')}</Link>
              </motion.div>

              <motion.div
                className="hero-role-portals"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.52 }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '10px',
                  marginTop: '24px',
                  maxWidth: '520px',
                }}
              >
                <Link
                  to="/register?type=candidate"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    textDecoration: 'none',
                    color: '#e2e8f0',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>🎓</span>
                  <strong style={{ fontSize: '13px' }}>{t('home.roleCandidate')}</strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{t('home.roleCandidateSub')}</span>
                </Link>

                <Link
                  to="/register?type=company"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    textDecoration: 'none',
                    color: '#e2e8f0',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>🏢</span>
                  <strong style={{ fontSize: '13px' }}>{t('home.roleCompany')}</strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{t('home.roleCompanySub')}</span>
                </Link>

                <Link
                  to="/register?type=coordinator"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    textDecoration: 'none',
                    color: '#e2e8f0',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>🏛️</span>
                  <strong style={{ fontSize: '13px' }}>{t('home.roleCoordinator')}</strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{t('home.roleCoordinatorSub')}</span>
                </Link>
              </motion.div>
            </div>

            <DashboardPreview reduceMotion={reduceMotion} t={t} />
            <div className="hero-bottom-note"><span /> {t('home.bottomNote')} <span /></div>
          </main>
        </section>

        {/* SLIDE 2: FEATURES */}
        <section className={`presentation-slide ${activeSection === 1 ? 'active' : ''}`}>
          <section className="features" id="features">
            <motion.div className="section-heading" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }}>
              <span className="section-kicker">{t('home.featuresKicker')}</span>
              <h2>{t('home.featuresTitle1')}<br />{t('home.featuresTitle2')} <em>{t('home.featuresTitleEm')}</em></h2>
              <p>{t('home.featuresDesc')}</p>
            </motion.div>

            <div className="feature-grid">
              {features.map((feature, index) => (
                <motion.article className="feature-card" key={feature.number}
                  variants={reveal} initial="hidden" whileInView="visible"
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ delay: index * 0.12 }}
                  whileHover={reduceMotion ? {} : { y: -9, transition: { duration: 0.25 } }}>
                  <div className="feature-top"><span>{feature.number}</span><div className="feature-icon">{feature.icon}</div></div>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <div className="feature-tag">{feature.tag}<span>↗</span></div>
                </motion.article>
              ))}
            </div>
          </section>
        </section>

        {/* SLIDE 3: HOW IT WORKS */}
        <section className={`presentation-slide ${activeSection === 2 ? 'active' : ''}`}>
          <section className="how-it-works" id="how-it-works">
            <div className="how-layout">
              <motion.div className="how-intro" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                <span className="section-kicker">{t('home.howKicker')}</span>
                <h2>{t('home.howTitle1')}<br />{t('home.howTitle2')} <em>{t('home.howTitleEm')}</em></h2>
                <p>{t('home.howDesc')}</p>
                <Link to="/register" className="text-link">{t('home.howLink')} <span>↗</span></Link>
              </motion.div>

              <div className="steps-grid">
                {steps.map((step, index) => (
                  <motion.div className="step-card" key={step[0]}
                    variants={reveal} initial="hidden" whileInView="visible"
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ delay: index * 0.1 }}>
                    <span className="step-number">{step[0]}</span>
                    <div className="step-line" />
                    <h3>{step[1]}</h3><p>{step[2]}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        </section>

        {/* SLIDE 4: FINAL CTA */}
        <section className={`presentation-slide ${activeSection === 3 ? 'active' : ''}`}>
          <section className="final-cta">
            <div className="cta-orb cta-orb-one" /><div className="cta-orb cta-orb-two" />
            <motion.div variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <span className="section-kicker">{t('home.ctaKicker')}</span>
              <h2>{t('home.ctaTitle1')}<br /><em>{t('home.ctaTitleEm')}</em></h2>
              <p>{t('home.ctaDesc')}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', marginTop: '24px' }}>
                <Link to="/register?type=candidate" className="primary-button" style={{ margin: 0 }}>
                  {t('home.ctaCandidate')} <span>↗</span>
                </Link>
                <Link to="/register?type=company" className="secondary-button" style={{ margin: 0 }}>
                  {t('home.ctaCompany')} <span>↗</span>
                </Link>
                <Link to="/register?type=coordinator" className="secondary-button" style={{ margin: 0 }}>
                  {t('home.ctaCoordinator')} <span>↗</span>
                </Link>
              </div>
            </motion.div>
          </section>
        </section>

        {/* Carousel indicator controls */}
        <div className="slide-navigation" aria-label={t('home.slideNavAria')}>
          {[0, 1, 2, 3].map((index) => (
            <button
              type="button"
              key={index}
              className={activeSection === index ? 'active' : ''}
              onClick={() => setActiveSection(index)}
              aria-label={t('home.goToSlide', { n: index + 1 })}
            />
          ))}
        </div>
      </main>

      <footer className="site-footer">
        <Link to="/" className="brand">
          <span className="brand-mark">i</span><span>{t('brand.intern')}</span><b>{t('brand.connect')}</b>
        </Link>
        <p>{t('home.footerDesc')}</p>
        <small>{t('home.footerCopy')}</small>
      </footer>
    </div>
  )
}
