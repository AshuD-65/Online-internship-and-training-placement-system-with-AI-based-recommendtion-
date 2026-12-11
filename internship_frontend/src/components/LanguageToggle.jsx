import React, { useId } from 'react'
import { useLanguage } from '../context/LanguageContext'

function UkFlagIcon() {
  const clipId = useId()
  return (
    <svg
      className="lang-flag-svg"
      viewBox="0 0 60 36"
      width="20"
      height="13"
      aria-hidden="true"
    >
      <clipPath id={clipId}>
        <rect width="60" height="36" rx="3" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect width="60" height="36" fill="#012169" />
        <path d="M0,0 L60,36 M60,0 L0,36" stroke="#FFFFFF" strokeWidth="7" />
        <path d="M0,0 L60,36 M60,0 L0,36" stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 V36 M0,18 H60" stroke="#FFFFFF" strokeWidth="11" />
        <path d="M30,0 V36 M0,18 H60" stroke="#C8102E" strokeWidth="6.5" />
      </g>
    </svg>
  )
}

function EthiopiaFlagIcon() {
  const clipId = useId()
  return (
    <svg
      className="lang-flag-svg"
      viewBox="0 0 60 36"
      width="20"
      height="13"
      aria-hidden="true"
    >
      <clipPath id={clipId}>
        <rect width="60" height="36" rx="3" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect width="60" height="12" y="0" fill="#078930" />
        <rect width="60" height="12" y="12" fill="#FCDD09" />
        <rect width="60" height="12" y="24" fill="#DA121A" />
        <circle cx="30" cy="18" r="7.5" fill="#0F47AF" />
        <polygon
          points="30,12 31.6,16.5 36.3,16.5 32.5,19.3 33.9,23.8 30,21.1 26.1,23.8 27.5,19.3 23.7,16.5 28.4,16.5"
          fill="#FCDD09"
        />
      </g>
    </svg>
  )
}

export default function LanguageToggle() {
  const { lang, setLang } = useLanguage()

  return (
    <div className="lang-toggle-group" role="group" aria-label="Language toggle">
      <button
        type="button"
        className={`lang-toggle-btn ${lang === 'en' ? 'active' : ''}`}
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        title="Switch language to English (EN)"
      >
        <UkFlagIcon />
        <span>EN</span>
      </button>
      <button
        type="button"
        className={`lang-toggle-btn ${lang === 'am' ? 'active' : ''}`}
        onClick={() => setLang('am')}
        aria-pressed={lang === 'am'}
        title="ቋንቋውን ወደ አማርኛ ቀይር (AM)"
      >
        <EthiopiaFlagIcon />
        <span>AM</span>
      </button>
    </div>
  )
}
