import api from '../api/client'

export async function downloadAuthenticatedFile(url, fallbackName = 'document.pdf') {
  const response = await api.get(url, { responseType: 'blob' })
  const disposition = response.headers?.['content-disposition'] || ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const fileName = match?.[1] || fallbackName

  const blobUrl = window.URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(blobUrl)
}

export async function viewAuthenticatedFile(url, fallbackName = 'document.pdf') {
  const response = await api.get(url, { responseType: 'blob' })
  const disposition = response.headers?.['content-disposition'] || ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const fileName = match?.[1] || fallbackName
  const blobUrl = window.URL.createObjectURL(response.data)
  const newWindow = window.open(blobUrl, '_blank', 'noopener,noreferrer')
  if (!newWindow) {
    const link = document.createElement('a')
    link.href = blobUrl
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
  }
  window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000)
}
