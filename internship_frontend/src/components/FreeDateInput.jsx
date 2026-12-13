import React, { useState, useEffect, useRef } from 'react'
import { useLanguage } from '../context/LanguageContext'

export default function FreeDateInput({
  label,
  value,
  onChange,
  required = false,
  min,
}) {
  const { t } = useLanguage()
  const [day, setDay] = useState('')
  const [month, setMonth] = useState('')
  const [year, setYear] = useState('')

  const dayRef = useRef(null)
  const monthRef = useRef(null)
  const yearRef = useRef(null)
  const pickerRef = useRef(null)

  // Sync internal state when external value changes
  useEffect(() => {
    if (value && typeof value === 'string' && value.includes('-')) {
      const parts = value.split('-')
      if (parts.length === 3) {
        setYear(parts[0] || '')
        setMonth(parts[1] || '')
        setDay(parts[2] || '')
        return
      }
    }
    if (!value) {
      setDay('')
      setMonth('')
      setYear('')
    }
  }, [value])

  const emitDate = (d, m, y) => {
    const cleanD = (d || '').trim()
    const cleanM = (m || '').trim()
    const cleanY = (y || '').trim()

    if (!cleanD && !cleanM && !cleanY) {
      onChange('')
      return
    }

    if (cleanD && cleanM && cleanY && cleanY.length === 4) {
      const padD = cleanD.padStart(2, '0')
      const padM = cleanM.padStart(2, '0')
      onChange(`${cleanY}-${padM}-${padD}`)
    } else {
      // Incomplete date
      onChange('')
    }
  }

  const handleDayChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 2)
    if (raw === '' || (Number(raw) >= 0 && Number(raw) <= 31)) {
      setDay(raw)
      emitDate(raw, month, year)
      // Auto-advance if 2 digits entered or number > 3
      if (raw.length === 2 || (raw.length === 1 && Number(raw) > 3)) {
        monthRef.current?.focus()
      }
    }
  }

  const handleMonthChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 2)
    if (raw === '' || (Number(raw) >= 0 && Number(raw) <= 12)) {
      setMonth(raw)
      emitDate(day, raw, year)
      // Auto-advance if 2 digits entered or > 1
      if (raw.length === 2 || (raw.length === 1 && Number(raw) > 1)) {
        yearRef.current?.focus()
      }
    }
  }

  const handleYearChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 4)
    setYear(raw)
    emitDate(day, month, raw)
  }

  const handleKeyDown = (e, field) => {
    if (e.key === 'Backspace') {
      if (field === 'month' && !month) {
        dayRef.current?.focus()
      } else if (field === 'year' && !year) {
        monthRef.current?.focus()
      }
    }
  }

  const handlePaste = (e) => {
    const text = e.clipboardData.getData('text').trim()
    // Try matching YYYY-MM-DD or YYYY/MM/DD
    const isoMatch = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/)
    if (isoMatch) {
      e.preventDefault()
      const y = isoMatch[1]
      const m = isoMatch[2].padStart(2, '0')
      const d = isoMatch[3].padStart(2, '0')
      setYear(y); setMonth(m); setDay(d)
      onChange(`${y}-${m}-${d}`)
      return
    }
    // Try matching DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
    if (dmyMatch) {
      e.preventDefault()
      const d = dmyMatch[1].padStart(2, '0')
      const m = dmyMatch[2].padStart(2, '0')
      const y = dmyMatch[3]
      setYear(y); setMonth(m); setDay(d)
      onChange(`${y}-${m}-${d}`)
      return
    }
  }

  const handleCalendarPicker = (e) => {
    const picked = e.target.value
    if (picked) {
      const parts = picked.split('-')
      if (parts.length === 3) {
        setYear(parts[0])
        setMonth(parts[1])
        setDay(parts[2])
        onChange(picked)
      }
    }
  }

  const openCalendar = () => {
    if (pickerRef.current) {
      if (typeof pickerRef.current.showPicker === 'function') {
        pickerRef.current.showPicker()
      } else {
        pickerRef.current.focus()
        pickerRef.current.click()
      }
    }
  }

  const handleClear = () => {
    setDay('')
    setMonth('')
    setYear('')
    onChange('')
    if (pickerRef.current) {
      pickerRef.current.value = ''
    }
  }

  const hasContent = Boolean(day || month || year || value)

  return (
    <div className="form-field free-date-field" style={{ position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <label style={{ margin: 0, fontSize: '12px', fontWeight: 600, color: '#ffffff' }}>
          {label} {!required && <span style={{ color: '#ffffff', opacity: 0.85, fontWeight: 'normal', fontSize: '11px' }}>{t('common.optional')}</span>}
        </label>
        {hasContent && (
          <button
            type="button"
            onClick={handleClear}
            style={{
              background: 'none',
              border: 'none',
              color: '#FF8A80',
              fontSize: '11px',
              cursor: 'pointer',
              padding: '0 2px',
              textDecoration: 'underline',
            }}
            title={t('date.clearTitle')}
          >
            {t('common.clear')}
          </button>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          background: 'var(--bg, #141110)',
          border: '1px solid var(--line, #3A302B)',
          borderRadius: '8px',
          padding: '4px 8px',
          boxSizing: 'border-box',
          width: '100%',
        }}
      >
        <input
          ref={dayRef}
          type="text"
          inputMode="numeric"
          placeholder={t('date.dayPlaceholder')}
          value={day}
          onChange={handleDayChange}
          onKeyDown={(e) => handleKeyDown(e, 'day')}
          onPaste={handlePaste}
          style={{
            flex: '1',
            minWidth: '50px',
            textAlign: 'center',
            background: 'transparent',
            border: 'none',
            color: '#fff',
            fontSize: '13px',
            padding: '6px 2px',
            outline: 'none',
          }}
          title={t('date.dayTitle')}
        />
        <span style={{ color: '#FFB877', fontWeight: 600, userSelect: 'none' }}>/</span>
        <input
          ref={monthRef}
          type="text"
          inputMode="numeric"
          placeholder={t('date.monthPlaceholder')}
          value={month}
          onChange={handleMonthChange}
          onKeyDown={(e) => handleKeyDown(e, 'month')}
          onPaste={handlePaste}
          style={{
            flex: '1',
            minWidth: '60px',
            textAlign: 'center',
            background: 'transparent',
            border: 'none',
            color: '#fff',
            fontSize: '13px',
            padding: '6px 2px',
            outline: 'none',
          }}
          title={t('date.monthTitle')}
        />
        <span style={{ color: '#FFB877', fontWeight: 600, userSelect: 'none' }}>/</span>
        <input
          ref={yearRef}
          type="text"
          inputMode="numeric"
          placeholder={t('date.yearPlaceholder')}
          value={year}
          onChange={handleYearChange}
          onKeyDown={(e) => handleKeyDown(e, 'year')}
          onPaste={handlePaste}
          style={{
            flex: '1.3',
            minWidth: '65px',
            textAlign: 'center',
            background: 'transparent',
            border: 'none',
            color: '#fff',
            fontSize: '13px',
            padding: '6px 2px',
            outline: 'none',
          }}
          title={t('date.yearTitle')}
        />

        <button
          type="button"
          onClick={openCalendar}
          style={{
            background: '#2E231D',
            border: '1px solid #3A302B',
            borderRadius: '6px',
            padding: '4px 7px',
            color: '#ffffff',
            cursor: 'pointer',
            fontSize: '14px',
            lineHeight: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.2s',
          }}
          title={t('date.pickCalendar')}
        >
          📅
        </button>

        <input
          ref={pickerRef}
          type="date"
          value={value || ''}
          min={min}
          onChange={handleCalendarPicker}
          style={{
            position: 'absolute',
            opacity: 0,
            pointerEvents: 'none',
            width: 0,
            height: 0,
            bottom: 0,
            left: 0,
          }}
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
