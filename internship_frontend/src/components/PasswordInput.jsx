import React, { useState } from 'react'

export default function PasswordInput({ label, className = '', ...props }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="password-input-wrap">
      {label && <label>{label}</label>}
      <div className="password-input-control">
        <input
          {...props}
          className={className}
          type={visible ? 'text' : 'password'}
        />
        <span
          role="button"
          tabIndex="0"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              setVisible((current) => !current)
            }
          }}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {visible ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.5 10.5a2 2 2 0 002 2" />
                <path d="M9.2 5.2A11 11 0 0112 5c5.5 0 9 7 9 7a15 15 0 01-2.1 3" />
                <path d="M6.6 6.6C4.2 8.4 3 12 3 12s3.5 7 9 7c1.1 0 2.1-.3 3-.7" />
              </>
            ) : (
              <>
                <path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </span>
      </div>
    </div>
  )
}
