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
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'View'}
        </button>
      </div>
    </div>
  )
}
