'use client'

import { useState, useEffect } from 'react'
import { apiCall } from '../lib/api'
import { StageContainer } from './StageContainer'
import { LoadingIndicator, ErrorState } from './UIComponents'

interface SOW {
  executive_summary: string
  in_scope: string[]
  out_of_scope: string[]
  deliverables: any[]
  integrations: any[]
  constraints: string[]
  assumptions: string[]
  open_items: string[]
  timeline: any
  version: number
  changelog: any[]
  approved: boolean
}

interface Props {
  projectId: number
  onApprove: () => void
  onBack?: () => void
}

export default function Stage3({ projectId, onApprove, onBack }: Props) {
  const [sow, setSow] = useState<SOW | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')
  const [showChangelog, setShowChangelog] = useState(false)

  useEffect(() => {
    fetchSOW()
  }, [])

  const fetchSOW = async () => {
    try {
      setInitialLoading(true)
      setError(null)
      const data = await apiCall(`/api/stages/${projectId}/stage3`)
      setSow(data)
    } catch (error) {
      setError('Failed to load SoW. You can generate a new one.')
      console.error('SoW not yet generated')
    } finally {
      setInitialLoading(false)
    }
  }

  const generateSOW = async () => {
    setLoading(true)
    setError(null)
    try {
      await apiCall(`/api/stages/${projectId}/stage3/generate`, { method: 'POST' })
      await fetchSOW()
    } catch (error) {
      setError('Failed to generate SoW. Please try again.')
      console.error('Error generating SoW:', error)
    } finally {
      setLoading(false)
    }
  }

  const reviseSOW = async () => {
    if (!feedback.trim()) return
    try {
      setError(null)
      await apiCall(`/api/stages/${projectId}/stage3/revise`, {
        method: 'PUT',
        body: JSON.stringify({ feedback }),
      })
      await fetchSOW()
      setFeedback('')
    } catch (error) {
      setError('Failed to revise SoW. Please try again.')
      console.error('Error revising SoW:', error)
    }
  }

  const downloadSOW = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8001'}/api/stages/${projectId}/stage3/download`)
      if (!response.ok) throw new Error('Download failed')
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `sow-project-${projectId}-v${sow?.version}.md`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      setError('Failed to download SoW.')
      console.error('Error downloading SoW:', error)
    }
  }

  const approveStage3 = async () => {
    try {
      setError(null)
      await apiCall(`/api/stages/${projectId}/stage3/approve`, { method: 'PUT' })
      await fetchSOW()
      onApprove()
    } catch (error) {
      setError((error as Error).message || 'Failed to approve SoW.')
      console.error('Error approving stage 3:', error)
    }
  }

  if (initialLoading) {
    return (
      <StageContainer
        title="Stage 3: Statement of Work"
        stageNumber={3}
        onApprove={approveStage3}
        onBack={onBack}
        isLoading={true}
      >
        <p className="text-gray-600">Loading SoW...</p>
      </StageContainer>
    )
  }

  if (!sow) {
    return (
      <StageContainer
        title="Stage 3: Statement of Work"
        stageNumber={3}
        onApprove={approveStage3}
        onBack={onBack}
        error={error ? { message: error, onRetry: generateSOW } : undefined}
      >
        <div className="text-center py-8">
          <p className="text-gray-600 mb-6">Generate a comprehensive Statement of Work from your clarifications and analysis.</p>
          <button
            onClick={generateSOW}
            disabled={loading}
            className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 mx-auto"
          >
            {loading && <span className="animate-spin">⏳</span>}
            {loading ? 'Generating SoW...' : 'Generate SoW'}
          </button>
        </div>
      </StageContainer>
    )
  }

  return (
    <StageContainer
      title={`Stage 3: Statement of Work (v${sow.version})`}
      stageNumber={3}
      onApprove={approveStage3}
      onBack={onBack}
      approveDisabled={false}
    >
      {error && <ErrorState message={error} onRetry={() => setError(null)} />}

      <div className="flex justify-between items-center mb-6">
        <div className="flex gap-2">
          <button
            onClick={() => setShowChangelog(!showChangelog)}
            className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 text-sm"
          >
            {showChangelog ? 'Hide' : 'Show'} Changelog
          </button>
          {sow.approved && (
            <button
              onClick={downloadSOW}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 text-sm flex items-center gap-2"
            >
              📥 Download
            </button>
          )}
        </div>
        {sow.approved && (
          <span className="bg-green-100 text-green-800 px-4 py-2 rounded-full font-semibold text-sm">
            ✅ Approved
          </span>
        )}
      </div>
      
      {showChangelog && sow.changelog.length > 0 && (
        <div className="boundary-section mb-6">
          <h3 className="font-semibold mb-4 text-gray-900">Revision History</h3>
          <div className="space-y-4">
            {sow.changelog.map((entry, index) => (
              <div key={index} className="border-l-4 border-blue-500 pl-4 py-2">
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-medium text-gray-900">Version {entry.version}</span>
                  <span className="text-xs text-gray-500">{new Date(entry.timestamp).toLocaleDateString()}</span>
                </div>
                <p className="text-sm text-gray-700 mb-2">{entry.feedback}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="boundary-section mb-6">
        <h3 className="font-semibold mb-3 text-gray-900">📋 Executive Summary</h3>
        <p className="text-gray-700 leading-relaxed">{sow.executive_summary}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="boundary-section">
          <h3 className="font-semibold mb-3 text-gray-900">✅ In Scope</h3>
          <ul className="space-y-2">
            {sow.in_scope.map((item, index) => (
              <li key={index} className="flex gap-2 text-gray-700">
                <span className="text-green-600 flex-shrink-0">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="boundary-section">
          <h3 className="font-semibold mb-3 text-gray-900">⛔ Out of Scope</h3>
          <ul className="space-y-2">
            {sow.out_of_scope.map((item, index) => (
              <li key={index} className="flex gap-2 text-gray-700">
                <span className="text-red-600 flex-shrink-0">✗</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="boundary-section mb-6">
        <h3 className="font-semibold mb-4 text-gray-900">📦 Deliverables</h3>
        <div className="space-y-4">
          {sow.deliverables.map((deliverable, index) => (
            <div key={index} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
              <h4 className="font-medium text-gray-900 mb-2">{deliverable.name}</h4>
              <p className="text-gray-700 text-sm mb-3">{deliverable.description}</p>
              <div>
                <h5 className="font-medium text-xs text-gray-700 mb-1">Acceptance Criteria:</h5>
                <ul className="space-y-1">
                  {deliverable.acceptance_criteria?.map((criteria: string, i: number) => (
                    <li key={i} className="text-sm text-gray-600 flex gap-2">
                      <span className="flex-shrink-0">•</span>
                      <span>{criteria}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="boundary-section">
          <h3 className="font-semibold mb-3 text-gray-900">⚙️ Constraints</h3>
          <ul className="space-y-2">
            {sow.constraints.map((item, index) => (
              <li key={index} className="text-gray-700 text-sm flex gap-2">
                <span className="flex-shrink-0">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="boundary-section">
          <h3 className="font-semibold mb-3 text-gray-900">💭 Assumptions</h3>
          <ul className="space-y-2">
            {sow.assumptions.map((item, index) => (
              <li key={index} className="text-gray-700 text-sm flex gap-2">
                <span className="flex-shrink-0">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {!sow.approved && (
        <div className="boundary-section border-l-4 border-l-yellow-500">
          <h3 className="font-semibold mb-3 text-gray-900">✏️ Feedback for Revision</h3>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Suggest changes to the SoW..."
            className="w-full p-3 border border-gray-300 rounded-lg mb-3 text-sm"
            rows={3}
          />
          <button
            onClick={reviseSOW}
            disabled={!feedback.trim()}
            className="bg-yellow-600 text-white px-4 py-2 rounded-lg hover:bg-yellow-700 disabled:opacity-50 text-sm"
          >
            Request Revision
          </button>
        </div>
      )}
    </StageContainer>
  )
}
