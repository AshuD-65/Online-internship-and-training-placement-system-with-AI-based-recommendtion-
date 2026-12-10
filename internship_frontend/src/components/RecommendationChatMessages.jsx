import React, { useState } from 'react'

export default function RecommendationChatMessages({
  messages,
  loading,
  emptyText,
  lang,
  t,
  onDownload,
  onEditMessage,
  onDeleteMessage,
  maxHeight = '380px',
}) {
  const [editingId, setEditingId] = useState(null)
  const [editDraft, setEditDraft] = useState('')
  const [busyId, setBusyId] = useState(null)

  const handleSave = async (msg) => {
    const trimmed = editDraft.trim()
    if (!trimmed && !msg.has_attachment) {
      alert(t('chat.editEmptyErr'))
      return
    }
    setBusyId(msg.message_id)
    try {
      await onEditMessage(msg, trimmed)
      setEditingId(null)
      setEditDraft('')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (msg) => {
    if (!window.confirm(t('chat.confirmDeleteMsg'))) return
    setBusyId(msg.message_id)
    try {
      await onDeleteMessage(msg)
      if (editingId === msg.message_id) {
        setEditingId(null)
        setEditDraft('')
      }
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return <p className="loading-text">{t('cand.loadingRecs')}</p>
  }

  return (
    <div
      style={{
        maxHeight,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        padding: '12px',
        background: 'rgba(15, 23, 42, 0.55)',
        borderRadius: '10px',
        border: '1px solid rgba(148, 163, 184, 0.16)',
        marginBottom: '14px',
      }}
    >
      {messages.length === 0 ? (
        <p style={{ color: '#94a3b8', fontSize: '13px', textAlign: 'center', margin: '24px 0' }}>
          {emptyText}
        </p>
      ) : (
        messages.map((msg) => {
          const isEditing = editingId === msg.message_id
          const isBusy = busyId === msg.message_id
          return (
            <div
              key={msg.message_id}
              style={{
                alignSelf: msg.is_mine ? 'flex-end' : 'flex-start',
                maxWidth: '78%',
                minWidth: isEditing ? '260px' : undefined,
                background: msg.is_recommendation_letter
                  ? 'rgba(16, 185, 129, 0.18)'
                  : msg.is_mine
                    ? 'rgba(57, 120, 246, 0.22)'
                    : 'rgba(30, 41, 59, 0.9)',
                border: msg.is_recommendation_letter
                  ? '1px solid rgba(16, 185, 129, 0.5)'
                  : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '10px',
                padding: '10px 14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '4px', fontSize: '11px', color: '#94a3b8' }}>
                <strong>{msg.sender_name}</strong>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>{new Date(msg.created_at).toLocaleString(lang === 'am' ? 'am-ET' : undefined)}</span>
                  {msg.is_mine && !isEditing && (
                    <span style={{ display: 'inline-flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(msg.message_id)
                          setEditDraft(msg.message_text || '')
                        }}
                        disabled={isBusy}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#93c5fd',
                          fontSize: '11px',
                          cursor: 'pointer',
                          padding: 0,
                          textDecoration: 'underline',
                        }}
                      >
                        {t('chat.editBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(msg)}
                        disabled={isBusy}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#fca5a5',
                          fontSize: '11px',
                          cursor: 'pointer',
                          padding: 0,
                          textDecoration: 'underline',
                        }}
                      >
                        {t('chat.deleteBtn')}
                      </button>
                    </span>
                  )}
                </div>
              </div>

              {msg.is_recommendation_letter && (
                <div style={{ marginBottom: '6px' }}>
                  <span className="status-badge status-approved">{t('cand.officialLetterBadge')}</span>
                </div>
              )}

              {isEditing ? (
                <div style={{ marginTop: '6px' }}>
                  <textarea
                    rows={3}
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: '#0b1326',
                      border: '1px solid #3b82f6',
                      color: '#f8fafc',
                      fontSize: '13px',
                      boxSizing: 'border-box',
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '6px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null)
                        setEditDraft('')
                      }}
                      className="btn-sm secondary"
                      disabled={isBusy}
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave(msg)}
                      className="btn-sm btn-accept"
                      disabled={isBusy}
                    >
                      {t('chat.saveBtn')}
                    </button>
                  </div>
                </div>
              ) : (
                msg.message_text && (
                  <p style={{ margin: '0 0 6px', fontSize: '14px', color: '#f1f5f9', whiteSpace: 'pre-wrap' }}>
                    {msg.message_text}
                  </p>
                )
              )}

              {msg.has_attachment && (
                <button
                  type="button"
                  onClick={() => onDownload(msg)}
                  className="btn-sm btn-accept"
                  style={{ marginTop: '4px' }}
                >
                  📎 {t('cand.downloadFile', { name: msg.attachment_name })}
                </button>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}
