import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import Navbar from '../components/Navbar'
import { useLanguage } from '../context/LanguageContext'
import api from '../api/client'

function AnimatedNumber({ value, reduceMotion = false }) {
  const [displayValue, setDisplayValue] = useState(reduceMotion ? value : 0)

  useEffect(() => {
    if (reduceMotion) {
      setDisplayValue(value)
      return
    }
    let frame = 0
    const duration = 900
    const startedAt = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - startedAt) / duration, 1)
      setDisplayValue(Math.round(value * (1 - Math.pow(1 - progress, 3))))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, reduceMotion])

  return <>{displayValue.toLocaleString()}</>
}

function DashboardPreview({ reduceMotion, t }) {
  const [opportunities, setOpportunities] = useState([])
  const [openCount, setOpenCount] = useState(0)
  const [applicationCount, setApplicationCount] = useState(0)

  useEffect(() => {
    let active = true
    const loadLiveOpportunities = async () => {
      try {
        const res = await api.get('/internships/?include_closed=true')
        const all = Array.isArray(res.data) ? res.data : []
        const ranked = [...all]
          .sort((a, b) => (b.application_count || 0) - (a.application_count || 0))
          .slice(0, 3)
        if (active) {
          setOpportunities(ranked)
          setOpenCount(all.length)
          setApplicationCount(all.reduce((sum, item) => sum + (item.application_count || 0), 0))
        }
      } catch {
        if (active) {
          setOpportunities([])
          setOpenCount(0)
          setApplicationCount(0)
        }
      }
    }
    loadLiveOpportunities()
    const interval = window.setInterval(loadLiveOpportunities, 30000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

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
              <div>
                <small>Database opportunities</small>
                <strong><AnimatedNumber value={openCount} reduceMotion={reduceMotion} /></strong>
                <span className="stat-up">Live total</span>
              </div>
              <div>
                <small>Student choices</small>
                <strong><AnimatedNumber value={applicationCount} reduceMotion={reduceMotion} /></strong>
                <span>Applications received</span>
              </div>
              <div>
                <small>Top opportunity</small>
                <strong><AnimatedNumber value={opportunities[0]?.application_count || 0} reduceMotion={reduceMotion} /></strong>
                <span className="stat-up">Most selected</span>
              </div>
            </div>
            <div className="preview-section-head">
              <strong>Top opportunities chosen by students</strong>
              <span>● Live</span>
            </div>
            {opportunities.length > 0 ? opportunities.map((item, index) => {
              const companyName = item.organization_name || item.organization?.organization_name || 'Company'
              const logo = item.organization?.logo
              return (
                <motion.div
                  className="opportunity-row"
                  key={item.internship_id}
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.35 + index * 0.12 }}
                >
                  {logo ? (
                    <img className="company-symbol live-company-logo" src={logo} alt="" />
                  ) : (
                    <div className={`company-symbol ${index % 2 ? 'symbol-violet' : 'symbol-blue'}`}>
                      {companyName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="opportunity-info">
                    <strong>{item.title}</strong>
                    <small>
                      {companyName} · {item.location || 'Location flexible'}
                    </small>
                  </div>
                  <b>{item.application_count || 0}<small>students</small></b>
                </motion.div>
              )
            }) : (
              <div className="opportunity-row opportunity-empty">
                <div className="company-symbol symbol-blue">✦</div>
                <div className="opportunity-info">
                  <strong>Waiting for live opportunities</strong>
                  <small>Published opportunities will appear here automatically.</small>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <motion.div className="float-chip chip-match"
        animate={reduceMotion ? {} : { y: [0, -12, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon">✦</span><div><small>Live applications</small><strong><AnimatedNumber value={applicationCount} reduceMotion={reduceMotion} /> student choices</strong></div>
      </motion.div>
      <motion.div className="float-chip chip-opportunity"
        animate={reduceMotion ? {} : { y: [0, 10, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon chip-icon-green">↗</span><div><small>Database updates</small><strong><AnimatedNumber value={openCount} reduceMotion={reduceMotion} /> live records</strong></div>
      </motion.div>
    </div>
  )
}

export default function Home() {
  const { t } = useLanguage()
  const reduceMotion = useReducedMotion()

  const reviews = [
    { name: 'Dawit Kebede', role: 'Software Engineering Student', initials: 'DK', quote: 'InternConnect helped me find an opportunity that matched my skills and apply with a clear, organized process.', rating: 5 },
    { name: 'Hana Alemu', role: 'University Coordinator', initials: 'HA', quote: 'The approval workflow is simple, transparent, and makes it easier to support students from our department.', rating: 5 },
    { name: 'Samuel Tesfaye', role: 'Company Hiring Partner', initials: 'ST', quote: 'We can review strong candidates quickly and manage opportunities without losing important applicant details.', rating: 5 },
  ]

  const [contactSent, setContactSent] = React.useState(false)

  const handleContactSubmit = (event) => {
    event.preventDefault()
    setContactSent(true)
    event.currentTarget.reset()
  }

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
      <Navbar languageOnly />

      <main className="home-sections">
        {/* SECTION 1: HERO */}
        <section className="hero-section">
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
                    background: '#1E1917',
                    border: '1px solid #3A302B',
                    textDecoration: 'none',
                    color: '#ffffff',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>🎓</span>
                  <strong style={{ fontSize: '13px', color: '#ffffff' }}>{t('home.roleCandidate')}</strong>
                  <span style={{ fontSize: '11px', color: '#ffffff' }}>{t('home.roleCandidateSub')}</span>
                </Link>

                <Link
                  to="/register?type=company"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: '#1E1917',
                    border: '1px solid #3A302B',
                    textDecoration: 'none',
                    color: '#ffffff',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>🏢</span>
                  <strong style={{ fontSize: '13px', color: '#ffffff' }}>{t('home.roleCompany')}</strong>
                  <span style={{ fontSize: '11px', color: '#ffffff' }}>{t('home.roleCompanySub')}</span>
                </Link>

                <Link
                  to="/register?type=coordinator"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: '#1E1917',
                    border: '1px solid #3A302B',
                    textDecoration: 'none',
                    color: '#ffffff',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>🏛️</span>
                  <strong style={{ fontSize: '13px', color: '#ffffff' }}>{t('home.roleCoordinator')}</strong>
                  <span style={{ fontSize: '11px', color: '#ffffff' }}>{t('home.roleCoordinatorSub')}</span>
                </Link>
              </motion.div>
            </div>

            <DashboardPreview reduceMotion={reduceMotion} t={t} />
            <div className="hero-bottom-note"><span /> {t('home.bottomNote')} <span /></div>
        </section>

        {/* SECTION 2: FEATURES */}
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

        {/* SECTION 3: HOW IT WORKS */}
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

        {/* SECTION 4: FINAL CTA */}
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

        <section className="home-reviews" id="reviews">
          <motion.div className="section-heading" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }}>
            <span className="section-kicker">COMMUNITY STORIES</span>
            <h2>Trusted by students, coordinators,<br />and <em>companies</em></h2>
            <p>Real experiences from people using InternConnect to discover opportunities and build stronger placement pathways.</p>
          </motion.div>

          <div className="review-card-grid">
            {reviews.map((review, index) => (
              <motion.article
                className="review-card"
                key={review.name}
                variants={reveal}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.25 }}
                transition={{ delay: index * 0.12 }}
              >
                <div className="review-stars" aria-label={`${review.rating} out of 5 stars`}>
                  {'★★★★★'}
                </div>
                <blockquote>“{review.quote}”</blockquote>
                <div className="review-person">
                  <span className="review-avatar">{review.initials}</span>
                  <div>
                    <strong>{review.name}</strong>
                    <small>{review.role}</small>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="home-contact" id="contact">
          <motion.div className="contact-shell" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }}>
            <div className="contact-copy">
              <span className="section-kicker">CONTACT US</span>
              <h2>Let&apos;s start a <em>conversation</em></h2>
              <p>Questions about registration, opportunities, or university partnerships? Send us a message and our team will help.</p>
              <div className="contact-details">
                <a href="mailto:support@internconnect.com"><span>✉</span><div><small>Email</small><strong>support@internconnect.com</strong></div></a>
                <a href="tel:+251111234567"><span>☎</span><div><small>Phone</small><strong>+251 11 123 4567</strong></div></a>
              </div>
            </div>

            <form className="contact-form" onSubmit={handleContactSubmit}>
              <div className="contact-form-row">
                <label>
                  Name
                  <input name="name" required placeholder="Your name" />
                </label>
                <label>
                  Email
                  <input name="email" type="email" required placeholder="you@example.com" />
                </label>
              </div>
              <label>
                Subject
                <input name="subject" required placeholder="How can we help?" />
              </label>
              <label>
                Message
                <textarea name="message" rows="5" required placeholder="Tell us more..." />
              </label>
              <button type="submit" className="primary-button">Send Message <span>↗</span></button>
              {contactSent && <div className="contact-success" role="status">Thank you. Your message has been prepared successfully.</div>}
            </form>
          </motion.div>
        </section>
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
