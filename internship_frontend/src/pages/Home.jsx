import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import Navbar from '../components/Navbar'
import { useLanguage } from '../context/LanguageContext'
import api from '../api/client'

function AnimatedNumber({ value, reduceMotion = false }) {
  const [displayValue, setDisplayValue] = useState(reduceMotion ? value : 0)

  useEffect(() => {
    if (reduceMotion) { setDisplayValue(value); return }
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

function ReviewCarousel({ reviews, reduceMotion }) {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    if (reduceMotion) return
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % reviews.length)
    }, 4000)
    return () => clearInterval(timer)
  }, [reviews.length, reduceMotion])

  const prev = () => setCurrent((c) => (c - 1 + reviews.length) % reviews.length)
  const next = () => setCurrent((c) => (c + 1) % reviews.length)

  const visible = [
    reviews[current],
    reviews[(current + 1) % reviews.length],
    reviews[(current + 2) % reviews.length],
  ]

  return (
    <div style={{ position: 'relative' }}>
      <div className="review-card-grid">
        {visible.map((review, i) => (
          <motion.article
            className="review-card"
            key={`${review.name}-${current}-${i}`}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.4, delay: i * 0.08 }}
          >
            <div className="review-stars">{'★★★★★'}</div>
            <blockquote>"{review.quote}"</blockquote>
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
      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px', alignItems: 'center' }}>
        <button onClick={prev} style={{ background: '#2E231D', border: '1px solid #4A392C', color: '#FFB877', borderRadius: '50%', width: '36px', height: '36px', cursor: 'pointer', fontSize: '16px' }}>‹</button>
        {reviews.map((_, i) => (
          <button key={i} onClick={() => setCurrent(i)} style={{ width: '8px', height: '8px', borderRadius: '50%', border: 'none', background: i === current ? '#FFB877' : '#4A392C', cursor: 'pointer', padding: 0 }} />
        ))}
        <button onClick={next} style={{ background: '#2E231D', border: '1px solid #4A392C', color: '#FFB877', borderRadius: '50%', width: '36px', height: '36px', cursor: 'pointer', fontSize: '16px' }}>›</button>
      </div>
    </div>
  )
}

function DashboardPreview({ reduceMotion, t }) {
  const [opportunities, setOpportunities] = useState([])
  const [opportunityCount, setOpportunityCount] = useState(0)
  const [candidateCount, setCandidateCount] = useState(0)
  const [companyCount, setCompanyCount] = useState(0)

  useEffect(() => {
    let active = true
    const loadData = async () => {
      try {
        const [internRes, statsRes] = await Promise.allSettled([
          api.get('/internships/?include_closed=true'),
          api.get('/stats/'),
        ])
        if (!active) return
        if (internRes.status === 'fulfilled') {
          const all = Array.isArray(internRes.value.data) ? internRes.value.data : []
          const ranked = [...all]
            .sort((a, b) => (b.application_count || 0) - (a.application_count || 0))
            .slice(0, 3)
          setOpportunities(ranked)
        }
        if (statsRes.status === 'fulfilled') {
          const s = statsRes.value.data
          setOpportunityCount(s.internship_count || 0)
          setCandidateCount(s.candidate_count || 0)
          setCompanyCount(s.company_count || 0)
        }
      } catch {
        if (active) setOpportunities([])
      }
    }
    loadData()
    const interval = window.setInterval(loadData, 30000)
    return () => { active = false; window.clearInterval(interval) }
  }, [])

  return (
    <div className="preview-scene" aria-label={t('home.previewAria')}>
      <div className="scene-glow" />
      <motion.div className="orbit orbit-a" animate={reduceMotion ? {} : { rotate: 360 }} transition={{ duration: 42, repeat: Infinity, ease: 'linear' }} />
      <motion.div className="orbit orbit-b" animate={reduceMotion ? {} : { rotate: -360 }} transition={{ duration: 55, repeat: Infinity, ease: 'linear' }} />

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
                <small>Number of opportunities</small>
                <strong><AnimatedNumber value={opportunityCount} reduceMotion={reduceMotion} /></strong>
                <span className="stat-up">Live total</span>
              </div>
              <div>
                <small>Number of candidates</small>
                <strong><AnimatedNumber value={candidateCount} reduceMotion={reduceMotion} /></strong>
                <span>Registered</span>
              </div>
              <div>
                <small>Number of companies</small>
                <strong><AnimatedNumber value={companyCount} reduceMotion={reduceMotion} /></strong>
                <span className="stat-up">Approved</span>
              </div>
            </div>
            <div className="preview-section-head">
              <strong>Top opportunities chosen by candidates</strong>
              <span>● Live</span>
            </div>
            {opportunities.length > 0 ? opportunities.map((item, index) => (
              <motion.div
                className="opportunity-row"
                key={item.internship_id}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35 + index * 0.12 }}
              >
                <div className={`company-symbol ${index % 2 ? 'symbol-violet' : 'symbol-blue'}`}>
                  {String(index + 1)}
                </div>
                <div className="opportunity-info">
                  <strong>{item.title}</strong>
                </div>
                <b>{item.application_count || 0}<small>picks</small></b>
              </motion.div>
            )) : (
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
        <span className="chip-icon">✦</span><div><small>Live applications</small></div>
      </motion.div>
      <motion.div className="float-chip chip-opportunity"
        animate={reduceMotion ? {} : { y: [0, 10, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon chip-icon-green">↗</span><div><small>Database updates</small></div>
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
  const [contactError, setContactError] = React.useState('')
  const [contactSending, setContactSending] = React.useState(false)

  const handleContactSubmit = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const name = form.name.value.trim()
    if (/[^A-Za-z\s'.,\-]/.test(name)) {
      setContactError('Name must contain letters only.')
      return
    }
    setContactSending(true)
    setContactError('')
    setContactSent(false)
    try {
      await api.post('/contact/', {
        name,
        email: form.email.value.trim(),
        subject: form.subject.value.trim(),
        message: form.message.value.trim(),
      })
      setContactSent(true)
      form.reset()
    } catch (err) {
      setContactError(err.response?.data?.error || 'Failed to send message. Please try again.')
    } finally {
      setContactSending(false)
    }
  }

  const features = [
    { number: '01', icon: '⌕', title: t('home.feat1Title'), description: t('home.feat1Desc'), tag: t('home.feat1Tag') },
    { number: '02', icon: '✳', title: t('home.feat2Title'), description: t('home.feat2Desc'), tag: t('home.feat2Tag') },
    { number: '03', icon: '↗', title: t('home.feat3Title'), description: t('home.feat3Desc'), tag: t('home.feat3Tag') },
  ]

  const steps = [
    ['01', t('home.step1Title'), t('home.step1Desc')],
    ['02', t('home.step2Title'), t('home.step2Desc')],
    ['03', t('home.step3Title'), t('home.step3Desc')],
    ['04', t('home.step4Title'), t('home.step4Desc')],
  ]

  const reveal = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 28 },
    visible: { opacity: 1, y: 0, transition: { duration: reduceMotion ? 0 : 0.65 } },
  }

  return (
    <div className="app">
      <Navbar languageOnly />

      <main className="home-sections">
        {/* SECTION 1: HERO */}
        <section className="hero-section">
          <div className="hero-grid" />
          <div className="hero-content">
            <motion.div className="eyebrow" initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
              <span className="eyebrow-line" /> {t('home.eyebrow')}
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.12 }}>
              {t('home.heroTitle1')}<br />{t('home.heroTitle2')} <span>{t('home.heroTitleSpan')}</span>
            </motion.h1>
            <motion.p className="hero-description" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.28 }}>
              {t('home.heroDesc')}
            </motion.p>
            <motion.div className="hero-actions" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.4 }}>
              <Link to="/register" className="primary-button">{t('home.exploreBtn')} <span>↗</span></Link>
              <Link to="/login" className="secondary-button"><span className="play-icon">→</span> {t('home.signInBtn')}</Link>
            </motion.div>
            <motion.div
              className="hero-role-portals"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.52 }}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', marginTop: '24px', maxWidth: '520px' }}
            >
              <Link to="/register?type=candidate" style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '12px 14px', borderRadius: '10px', background: '#1E1917', border: '1px solid #3A302B', textDecoration: 'none', color: '#ffffff' }}>
                <span style={{ fontSize: '18px' }}>🎓</span>
                <strong style={{ fontSize: '13px', color: '#ffffff' }}>{t('home.roleCandidate')}</strong>
                <span style={{ fontSize: '11px', color: '#ffffff' }}>{t('home.roleCandidateSub')}</span>
              </Link>
              <Link to="/register?type=company" style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '12px 14px', borderRadius: '10px', background: '#1E1917', border: '1px solid #3A302B', textDecoration: 'none', color: '#ffffff' }}>
                <span style={{ fontSize: '18px' }}>🏢</span>
                <strong style={{ fontSize: '13px', color: '#ffffff' }}>{t('home.roleCompany')}</strong>
                <span style={{ fontSize: '11px', color: '#ffffff' }}>{t('home.roleCompanySub')}</span>
              </Link>
              <Link to="/register?type=coordinator" style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '12px 14px', borderRadius: '10px', background: '#1E1917', border: '1px solid #3A302B', textDecoration: 'none', color: '#ffffff' }}>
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
              <Link to="/register?type=candidate" className="primary-button" style={{ margin: 0 }}>{t('home.ctaCandidate')} <span>↗</span></Link>
              <Link to="/register?type=company" className="secondary-button" style={{ margin: 0 }}>{t('home.ctaCompany')} <span>↗</span></Link>
              <Link to="/register?type=coordinator" className="secondary-button" style={{ margin: 0 }}>{t('home.ctaCoordinator')} <span>↗</span></Link>
            </div>
          </motion.div>
        </section>

        {/* SECTION 5: REVIEWS */}
        <section className="home-reviews" id="reviews">
          <motion.div className="section-heading" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }}>
            <span className="section-kicker">COMMUNITY STORIES</span>
            <h2>Trusted by students, coordinators,<br />and <em>companies</em></h2>
            <p>Real experiences from people using InternConnect to discover opportunities and build stronger placement pathways.</p>
          </motion.div>
          <ReviewCarousel reviews={reviews} reduceMotion={reduceMotion} />
        </section>

        {/* SECTION 6: CONTACT */}
        <section className="home-contact" id="contact">
          <motion.div className="contact-shell" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }}>
            <div className="contact-copy">
              <span className="section-kicker">CONTACT US</span>
              <h2>Let&apos;s start a <em>conversation</em></h2>
              <p>Questions about registration, opportunities, or university partnerships? Send us a message and our team will help.</p>
              <div className="contact-details">
                <a href="mailto:dagimawitkelem129@gmail.com"><span>✉</span><div><small>Email</small><strong>dagimawitkelem129@gmail.com</strong></div></a>
                <a href="tel:+251965586329"><span>☎</span><div><small>Phone</small><strong>0965586329</strong></div></a>
              </div>
            </div>
            <form className="contact-form" onSubmit={handleContactSubmit}>
              <div className="contact-form-row">
                <label>Name *<input name="name" required placeholder="Your name" pattern="[A-Za-z\s'.,\-]+" title="Name must contain letters only" onChange={(e) => { const v = e.target.value; if (/[^A-Za-z\s'.,\-]/.test(v)) e.target.setCustomValidity('Name must contain letters only.'); else e.target.setCustomValidity(''); }} /></label>
                <label>Email *<input name="email" type="email" required placeholder="you@example.com" /></label>
              </div>
              <label>Subject *<input name="subject" required placeholder="How can we help?" /></label>
              <label>Message *<textarea name="message" rows="5" required placeholder="Tell us more..." /></label>
              <button type="submit" className="primary-button" disabled={contactSending}>
                {contactSending ? 'Sending...' : 'Send Message'} {!contactSending && <span>↗</span>}
              </button>
              {contactSent && <div className="contact-success" role="status">✓ Message sent successfully. We will get back to you soon.</div>}
              {contactError && <div className="feedback-banner" role="alert" style={{ marginTop: '10px' }}>{contactError}</div>}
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
