import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  baseTranslations,
  DEPARTMENT_LABELS_AM,
  ROLE_LABELS,
  STATUS_LABELS,
  UNIVERSITY_LABELS_AM,
} from '../i18n/translations'
import { dashboardTranslations } from '../i18n/dashboardTranslations'

const LanguageContext = createContext(null)

const MERGED_TRANSLATIONS = {
  en: { ...baseTranslations.en, ...dashboardTranslations.en },
  am: { ...baseTranslations.am, ...dashboardTranslations.am },
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('app_lang')
    return saved === 'en' || saved === 'am' ? saved : 'am'
  })

  useEffect(() => {
    localStorage.setItem('app_lang', lang)
    document.documentElement.lang = lang
    document.title = MERGED_TRANSLATIONS[lang]['app.title'] || 'InternConnect'
  }, [lang])

  const toggleLang = () => {
    setLang((prev) => (prev === 'am' ? 'en' : 'am'))
  }

  const t = (key, vars = {}) => {
    const dict = MERGED_TRANSLATIONS[lang] || MERGED_TRANSLATIONS.en
    let template = dict[key] ?? MERGED_TRANSLATIONS.en[key] ?? key
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{${k}}`, v ?? '')
    }
    return template
  }

  const translateRole = (role) => {
    if (!role) return ''
    return ROLE_LABELS[lang]?.[role] || role
  }

  const translateStatus = (status) => {
    if (!status) return ''
    const key = String(status).toLowerCase()
    return STATUS_LABELS[lang]?.[key] || String(status).toUpperCase()
  }

  const translateUniversity = (name) => {
    if (!name) return ''
    return lang === 'am' ? UNIVERSITY_LABELS_AM[name] || name : name
  }

  const translateDepartment = (name) => {
    if (!name) return ''
    return lang === 'am' ? DEPARTMENT_LABELS_AM[name] || name : name
  }

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        translateRole,
        translateStatus,
        translateUniversity,
        translateDepartment,
      }}
    >
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider')
  }
  return ctx
}
