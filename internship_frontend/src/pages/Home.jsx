import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import Navbar from '../components/Navbar'

const features = [
  {
    number: '01',
    icon: '⌕',
    title: 'Discover opportunities',
    description: 'Explore internship and training opportunities that align with your interests, goals, and career direction.',
    tag: 'Opportunity discovery'
  },
  {
    number: '02',
    icon: '✳',
    title: 'AI-powered matching',
    description: 'Get intelligent recommendations based on your skills, interests, and profile—not just keyword searches.',
    tag: 'Smart recommendations'
  },
  {
    number: '03',
    icon: '↗',
    title: 'Track your progress',
    description: 'Follow applications, placement activity, attendance, and progress from one organized workspace.',
    tag: 'Progress tracking'
  }
]

const steps = [
  ['01', 'Build your profile', 'Add your education, skills, interests, and career goals.'],
  ['02', 'Explore opportunities', 'Browse available internships and training placements.'],
  ['03', 'Get matched with AI', 'Discover opportunities that fit your profile.'],
  ['04', 'Apply and grow', 'Manage applications and follow your placement journey.']
]

function DashboardPreview({ reduceMotion }) {
  return (
    <div className="preview-scene" aria-label="Illustration of the InternConnect opportunity dashboard">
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
          <div className="window-brand"><span className="brand-mark">i</span> internconnect</div>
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
              <div><small>CAREER DASHBOARD</small><h3>Welcome back, Candidate <span>✦</span></h3><p>Here are AI recommendations picked for you.</p></div>
              <div className="preview-profile">C</div>
            </div>
            <div className="preview-stats">
              <div><small>AI MATCH</small><strong>94%</strong><span className="stat-up">High compatibility</span></div>
              <div><small>OPEN ROLES</small><strong>18</strong><span>Active postings</span></div>
              <div><small>APPLICATIONS</small><strong>03</strong><span>In review</span></div>
            </div>
            <div className="preview-section-head"><strong>AI Recommendations</strong><span>View all ↗</span></div>
            <div className="opportunity-row">
              <div className="company-symbol symbol-blue">T</div>
              <div className="opportunity-info"><strong>Full Stack Intern</strong><small>EthioTech · Addis Ababa</small></div>
              <b>94% <small>match</small></b>
            </div>
            <div className="opportunity-row">
              <div className="company-symbol symbol-violet">A</div>
              <div className="opportunity-info"><strong>Data Science Trainee</strong><small>Apex Labs · Remote</small></div>
              <b>89% <small>match</small></b>
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div className="float-chip chip-match"
        animate={reduceMotion ? {} : { y: [0, -12, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon">✦</span><div><small>AI MATCH SCORE</small><strong>94% compatibility</strong></div>
      </motion.div>
      <motion.div className="float-chip chip-opportunity"
        animate={reduceMotion ? {} : { y: [0, 10, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon chip-icon-green">↗</span><div><small>ACTIVE PLACEMENT</small><strong>Verified & supervised</strong></div>
      </motion.div>
    </div>
  )
}

export default function Home() {
  const reduceMotion = useReducedMotion()
  const [activeSection, setActiveSection] = useState(0)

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
      transition: { duration: reduceMotion ? 0 : 0.65 }
    }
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
                <span className="eyebrow-line" /> THE FUTURE OF CAREER CONNECTIONS
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.12 }}>
                Turn your potential<br />into your <span>next opportunity.</span>
              </motion.h1>

              <motion.p className="hero-description"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.28 }}>
                Find the right internship. Build real-world experience. Connect with organizations through intelligent AI recommendations and end-to-end placement tracking.
              </motion.p>

              <motion.div className="hero-actions"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.4 }}>
                <Link to="/register" className="primary-button">Explore opportunities <span>↗</span></Link>
                <Link to="/login" className="secondary-button"><span className="play-icon">→</span> Sign in to dashboard</Link>
              </motion.div>

              <motion.div
                className="hero-role-portals"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.52 }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                  gap: '10px',
                  marginTop: '24px',
                  maxWidth: '560px',
                }}
              >
                <Link
                  to="/register?type=student"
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
                  <strong style={{ fontSize: '13px' }}>University Student</strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Academic placements</span>
                </Link>

                <Link
                  to="/register?type=independent"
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
                  <span style={{ fontSize: '18px' }}>🚀</span>
                  <strong style={{ fontSize: '13px' }}>Independent</strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Graduate & open roles</span>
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
                  <strong style={{ fontSize: '13px' }}>Company</strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Post & hire talent</span>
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
                  <strong style={{ fontSize: '13px' }}>Coordinator</strong>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Accredit & monitor</span>
                </Link>
              </motion.div>
            </div>

            <DashboardPreview reduceMotion={reduceMotion} />
            <div className="hero-bottom-note"><span /> A smarter way to start your career <span /></div>
          </main>
        </section>

        {/* SLIDE 2: FEATURES */}
        <section className={`presentation-slide ${activeSection === 1 ? 'active' : ''}`}>
          <section className="features" id="features">
            <motion.div className="section-heading" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }}>
              <span className="section-kicker">THE INTERNCONNECT PLATFORM</span>
              <h2>Everything moves forward<br />when the right pieces <em>connect.</em></h2>
              <p>A unified experience connecting Candidates, Companies, University Coordinators, and Company Advisors.</p>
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
                <span className="section-kicker">A SIMPLE, CONNECTED JOURNEY</span>
                <h2>From discovery<br />to <em>certified placement.</em></h2>
                <p>From AI matching to supervised evaluation and completion certificates, InternConnect covers every milestone.</p>
                <Link to="/register" className="text-link">Start your journey <span>↗</span></Link>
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
              <span className="section-kicker">YOUR NEXT CHAPTER STARTS HERE</span>
              <h2>Ready to make your<br /><em>next move?</em></h2>
              <p>Build your profile, discover AI matches, and launch your career with InternConnect.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', marginTop: '24px' }}>
                <Link to="/register?type=student" className="primary-button" style={{ margin: 0 }}>
                  🎓 University Student <span>↗</span>
                </Link>
                <Link to="/register?type=independent" className="secondary-button" style={{ margin: 0 }}>
                  🚀 Independent Applicant <span>↗</span>
                </Link>
                <Link to="/register?type=company" className="secondary-button" style={{ margin: 0 }}>
                  🏢 Company Sign Up <span>↗</span>
                </Link>
                <Link to="/register?type=coordinator" className="secondary-button" style={{ margin: 0 }}>
                  🏛️ University Coordinator <span>↗</span>
                </Link>
              </div>
            </motion.div>
          </section>
        </section>

        {/* Carousel indicator controls */}
        <div className="slide-navigation" aria-label="Slide navigation">
          {[0, 1, 2, 3].map((index) => (
            <button
              type="button"
              key={index}
              className={activeSection === index ? 'active' : ''}
              onClick={() => setActiveSection(index)}
              aria-label={`Go to section ${index + 1}`}
            />
          ))}
        </div>
      </main>

      <footer className="site-footer">
        <Link to="/" className="brand">
          <span className="brand-mark">i</span><span>Intern</span><b>Connect</b>
        </Link>
        <p>Connecting potential with opportunity through AI.</p>
        <small>© 2026 InternConnect. All rights reserved.</small>
      </footer>
    </div>
  )
}
