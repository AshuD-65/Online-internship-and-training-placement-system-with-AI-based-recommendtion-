import React from 'react'
import { ETHIOPIAN_LOCATIONS } from '../data/ethiopianLocations'

/**
 * Two-level location picker.
 *
 * Props:
 *   value    – current full location string, e.g. "Addis Ababa - Bole"
 *   onChange – called with the new full string
 *   required – boolean
 *   label    – optional label override (default "Location")
 */
export default function LocationPicker({ value = '', onChange, required = false, label = 'Location' }) {
  // Parse stored value back into city + subcity
  const [city, subcity] = value.includes(' - ')
    ? value.split(' - ')
    : [value, '']

  const subcities = city ? (ETHIOPIAN_LOCATIONS[city] || []) : []

  const handleCityChange = (e) => {
    const newCity = e.target.value
    // Reset subcity when city changes
    onChange(newCity)
  }

  const handleSubcityChange = (e) => {
    const newSub = e.target.value
    onChange(newSub ? `${city} - ${newSub}` : city)
  }

  return (
    <div className="form-field">
      <label>{label}{required && ' *'}</label>
      <div style={{ display: 'flex', gap: '8px' }}>
        <select
          required={required}
          value={city}
          onChange={handleCityChange}
          style={{ flex: 1 }}
        >
          <option value="">Select city</option>
          {Object.keys(ETHIOPIAN_LOCATIONS).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        {subcities.length > 0 && (
          <select
            value={subcity}
            onChange={handleSubcityChange}
            style={{ flex: 1 }}
          >
            <option value="">Select sub-city / area</option>
            {subcities.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}
      </div>
    </div>
  )
}
