import React, { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Link
} from 'react-router-dom'

import { motion, useReducedMotion } from 'framer-motion'
import './App.css'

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
              <div><small>MONDAY, YOUR NEXT CHAPTER</small><h3>Welcome back, Samuel <span>✦</span></h3><p>Here are opportunities picked for you.</p></div>
              <div className="preview-profile">S</div>
            </div>
            <div className="preview-stats">
              <div><small>PROFILE MATCH</small><strong>92%</strong><span className="stat-up">↑ 8% this week</span></div>
              <div><small>OPEN ROLES</small><strong>24</strong><span>Across 6 categories</span></div>
              <div><small>APPLICATIONS</small><strong>08</strong><span>2 recently updated</span></div>
            </div>
            <div className="preview-section-head"><strong>Recommended for you</strong><span>View all ↗</span></div>
            <div className="opportunity-row">
              <div className="company-symbol symbol-blue">N</div>
              <div className="opportunity-info"><strong>Frontend Developer Intern</strong><small>NovaTech · Addis Ababa</small></div>
              <b>94% <small>match</small></b>
            </div>
            <div className="opportunity-row">
              <div className="company-symbol symbol-violet">A</div>
              <div className="opportunity-info"><strong>UI/UX Design Trainee</strong><small>Arc Studio · Hybrid</small></div>
              <b>89% <small>match</small></b>
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div className="float-chip chip-match"
        animate={reduceMotion ? {} : { y: [0, -12, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon">✦</span><div><small>AI MATCH SCORE</small><strong>92% compatibility</strong></div>
      </motion.div>
      <motion.div className="float-chip chip-opportunity"
        animate={reduceMotion ? {} : { y: [0, 10, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
        <span className="chip-icon chip-icon-green">↗</span><div><small>NEW OPPORTUNITY</small><strong>Your next step awaits</strong></div>
      </motion.div>
    </div>
  )
}

function Home() {
  const reduceMotion = useReducedMotion()
  const [activeSection, setActiveSection] = useState(0)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (reduceMotion) return

    let loadingTimer

    const displayTimer = setTimeout(() => {
      setIsLoading(true)

      loadingTimer = setTimeout(() => {
        setActiveSection((current) => (current + 1) % 4)
        setIsLoading(false)
      }, 1000)
    }, 8000)

    return () => {
      clearTimeout(displayTimer)
      clearTimeout(loadingTimer)
    }
  }, [activeSection, reduceMotion])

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
      <nav className="navbar">
        <Link to="/" className="brand">
          <span className="brand-mark">i</span>
          <span>Intern</span><b>Connect</b>
        </Link>
        <div className="nav-links">
          <Link to="/" className="nav-current">Home</Link>
          <a href="#features">Platform</a>
          <a href="#how-it-works">How it works</a>
          <Link to="/login" className="nav-login">Sign in</Link>
          <Link to="/register" className="nav-button">Get started <span>↗</span></Link>
        </div>
      </nav>

      <main className="presentation-stage">
        {/* SLIDE 1: HERO AND TRUST */}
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
                Find the right internship. Build real-world experience. Move forward with intelligent recommendations that connect your skills to meaningful opportunities.
              </motion.p>

              <motion.div className="hero-actions"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.4 }}>
                <Link to="/register" className="primary-button">Explore opportunities <span>↗</span></Link>
                <Link to="/login" className="secondary-button"><span className="play-icon">→</span> Sign in to your account</Link>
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
              <p>A clear, connected experience for discovering opportunities, finding your fit, and managing the journey.</p>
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
                <h2>From discovery<br />to <em>real experience.</em></h2>
                <p>Take each step with clarity. InternConnect brings the process together in one place.</p>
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

        {/* SLIDE 4: FINAL CALL TO ACTION */}
        <section className={`presentation-slide ${activeSection === 3 ? 'active' : ''}`}>
          <section className="final-cta">
            <div className="cta-orb cta-orb-one" /><div className="cta-orb cta-orb-two" />
            <motion.div variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <span className="section-kicker">YOUR NEXT CHAPTER STARTS HERE</span>
              <h2>Ready to make your<br /><em>next move?</em></h2>
              <p>Build your profile, discover opportunities, and take the next step with InternConnect.</p>
              <Link to="/register" className="primary-button">Create your account <span>↗</span></Link>
            </motion.div>
          </section>
        </section>

        <div className="slide-navigation" aria-label="Choose a section">
          {[0, 1, 2, 3].map((index) => (
            <button
              type="button"
              key={index}
              className={activeSection === index ? 'active' : ''}
              onClick={() => {
                setIsLoading(false)
                setActiveSection(index)
              }}
              aria-label={`Go to section ${index + 1}`}
            />
          ))}
        </div>
      </main>

      <footer className="site-footer">
        <Link to="/" className="brand">
          <span className="brand-mark">i</span><span>Intern</span><b>Connect</b>
        </Link>
        <p>Connecting potential with opportunity.</p>
        <small>© 2026 InternConnect. All rights reserved.</small>
      </footer>
    </div>
  )
}


function Login() {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="brand"><span className="brand-mark">i</span><span>Intern</span><b>Connect</b></Link>
        <h2>Welcome back</h2>
        <p>Sign in to continue to your account.</p>
        <form>
          <label>Email Address</label>
          <input type="email" placeholder="Enter your email" required />
          <label>Password</label>
          <input type="password" placeholder="Enter your password" required />
          <button type="submit">Sign In</button>
        </form>
        <p className="auth-footer">Don't have an account? <Link to="/register">Register</Link></p>
      </div>
    </div>
  )
}


function Register() {
  const [categoryId, setCategoryId] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    try {
      const response = await fetch('http://127.0.0.1:8000/api/register/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim(),
          phone_number: phoneNumber.trim(),
          password,
          category_id: Number(categoryId),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || data.message || 'Registration failed.')
        return
      }

      alert('Your account has been created successfully!')
      console.log('Registration successful:', data)

    } catch (err) {
      setError('Unable to connect to the server. Please try again.')
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="brand">
          <span className="brand-mark">i</span>
          <span>Intern</span>
          <b>Connect</b>
        </Link>

        <h2>Create your account</h2>
        <p>Join InternConnect and discover opportunities.</p>

        <form onSubmit={handleSubmit} className="register-form">
          <div className="form-group">
            <label>First Name</label>
            <input value={firstName} onChange={e => setFirstName(e.target.value)} required />
          </div>

          <div className="form-group">
            <label>Last Name</label>
            <input value={lastName} onChange={e => setLastName(e.target.value)} required />
          </div>

          <div className="form-group">
            <label>Email Address</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>

          <div className="form-group">
            <label>Phone Number</label>
            <input type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} required />
          </div>

          <div className="form-group">
            <label>Applicant Category</label>
            <select value={categoryId} onChange={e => setCategoryId(e.target.value)} required>
              <option value="">Select your category</option>
              <option value="1">University Student</option>
              <option value="2">Graduate Intern</option>
              <option value="3">Independent Applicant</option>
            </select>
          </div>

          <div className="form-group">
            <label>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required />
          </div>

          <div className="form-group">
            <label>Confirm Password</label>
            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} minLength={8} required />
          </div>

          {error && <p className="auth-error">{error}</p>}

          <button type="submit">Create Account</button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign In</Link>
        </p>
      </div>
    </div>
  )
}


function Dashboard({ role }) {
  return <main className="role-dashboard"><h1>{role} Dashboard</h1></main>
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/candidate" element={<Dashboard role="Candidate" />} />
        <Route path="/company" element={<Dashboard role="Company Admin" />} />
        <Route path="/advisor" element={<Dashboard role="Company Advisor" />} />
        <Route path="/coordinator" element={<Dashboard role="University Coordinator" />} />
        <Route path="/admin" element={<Dashboard role="Platform Admin" />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
