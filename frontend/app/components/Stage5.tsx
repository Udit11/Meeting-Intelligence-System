'use client'

import { useState, useEffect } from 'react'
import { apiCall } from '../lib/api'

interface Props {
  projectId: number
  onApprove: () => void
  onBack?: () => void
}

interface JiraConfig {
  domain: string
  email: string
  api_token: string
  project_key: string
}

interface JiraConnectionTest {
  success: boolean
  message: string
  project_name?: string
}

interface JiraEpicPreview {
  module: string
  epic_name: string
  epic_description: string
}

interface JiraIssuePreview {
  title: string
  description: string
  issue_type: string
  epic_key?: string
  story_points?: number
  acceptance_criteria: string[]
}

interface JiraSprintPreview {
  name: string
  start_date: string
  end_date: string
  issues: string[]
}

interface JiraBatchPreview {
  epics: JiraEpicPreview[]
  issues: JiraIssuePreview[]
  sprints: JiraSprintPreview[]
}

interface JiraCreationResult {
  success: boolean
  jira_key?: string
  jira_url?: string
  error?: string
}

interface JiraBatchResult {
  batch_type: string
  total_items: number
  successful: number
  failed: number
  results: JiraCreationResult[]
}

interface JiraSyncSummary {
  total_epics: number
  total_issues: number
  total_sprints: number
  created_epics: Array<{key: string, url: string, module: string}>
  created_issues: Array<{key: string, url: string, title: string}>
  created_sprints: Array<{id: string, name: string, issues_count: number}>
}

type SyncStep = 'config' | 'preview' | 'epics' | 'issues' | 'sprints' | 'complete'

export default function Stage5({ projectId, onApprove, onBack }: Props) {
  const [currentStep, setCurrentStep] = useState<SyncStep>('config')
  const [visitedSteps, setVisitedSteps] = useState<Set<SyncStep>>(new Set(['config']))
  const [config, setConfig] = useState<JiraConfig>({
    domain: '',
    email: '',
    api_token: '',
    project_key: ''
  })
  const [connectionTest, setConnectionTest] = useState<JiraConnectionTest | null>(null)
  const [preview, setPreview] = useState<JiraBatchPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState('')
  const [batchResults, setBatchResults] = useState<JiraBatchResult[]>([])
  const [syncSummary, setSyncSummary] = useState<JiraSyncSummary | null>(null)

  useEffect(() => {
    // Load existing config and restore visited steps from session
    loadExistingConfig()
    
    // Restore visited steps from session storage
    const savedSteps = sessionStorage.getItem(`stage5_visited_${projectId}`)
    if (savedSteps) {
      try {
        const steps = JSON.parse(savedSteps)
        setVisitedSteps(new Set(steps))
        const savedStep = sessionStorage.getItem(`stage5_current_${projectId}`)
        if (savedStep) {
          setCurrentStep(savedStep as SyncStep)
        }
      } catch (e) {
        console.error('Error restoring stage 5 steps:', e)
      }
    }
  }, [projectId])

  const loadExistingConfig = async () => {
    try {
      // This would need a new endpoint to get existing config
      // For now, we'll start fresh
    } catch (error) {
      console.error('Error loading config:', error)
    }
  }

  const testConnection = async () => {
    setLoading(true)
    try {
      const result: JiraConnectionTest = await apiCall(`/api/stages/${projectId}/stage5/test-connection`, {
        method: 'POST',
        body: JSON.stringify(config),
      })
      setConnectionTest(result)
    } catch (error) {
      console.error('Error testing connection:', error)
      setConnectionTest({
        success: false,
        message: 'Failed to test connection'
      })
    }
    setLoading(false)
  }

  const saveConfig = async () => {
    if (!connectionTest?.success) {
      alert('Please test the connection first')
      return
    }

    setLoading(true)
    try {
      await apiCall(`/api/stages/${projectId}/stage5/config`, {
        method: 'POST',
        body: JSON.stringify(config),
      })
      moveToNextStep('preview')
      loadPreview()
    } catch (error) {
      console.error('Error saving config:', error)
    }
    setLoading(false)
  }

  const loadPreview = async () => {
    setLoading(true)
    try {
      const result: JiraBatchPreview = await apiCall(`/api/stages/${projectId}/stage5/preview`)
      setPreview(result)
    } catch (error) {
      console.error('Error loading preview:', error)
    }
    setLoading(false)
  }

  const createBatch = async (batchType: 'epics' | 'issues' | 'sprints') => {
    setLoading(true)
    setProgress(`Creating ${batchType}...`)

    try {
      const endpoint = `/api/stages/${projectId}/stage5/create-${batchType}`
      const result: JiraBatchResult = await apiCall(endpoint, { method: 'POST' })

      setBatchResults(prev => [...prev, result])

      if (result.failed > 0) {
        if (batchType === 'sprints') {
          // For sprints, check if this is a Kanban board or other board limitation
          const allKanbanErrors = result.results.every(r => !r.success && 
            (r.error?.toLowerCase().includes('board') || r.error?.toLowerCase().includes('kanban')))
          
          if (allKanbanErrors) {
            // Board doesn't support sprints - auto-proceed
            completeStepAndMove('sprints', 'complete')
            loadSyncSummary()
          } else if (result.successful > 0) {
            // Some sprints created - allow proceeding
            completeStepAndMove('sprints', 'complete')
            loadSyncSummary()
          } else {
            alert(`${result.failed} ${batchType} failed to create. Check the results below.`)
          }
        } else {
          alert(`${result.failed} ${batchType} failed to create. Check the results below.`)
          // Don't auto-advance for real failures - let user review
        }
      } else {
        // Move to next step on success
        if (batchType === 'epics') {
          completeStepAndMove('epics', 'issues')
        } else if (batchType === 'issues') {
          completeStepAndMove('issues', 'sprints')
        } else if (batchType === 'sprints') {
          completeStepAndMove('sprints', 'complete')
          loadSyncSummary()
        }
      }

    } catch (error) {
      console.error(`Error creating ${batchType}:`, error)
      alert(`Failed to create ${batchType}`)
    }

    setLoading(false)
    setProgress('')
  }

  const loadSyncSummary = async () => {
    // This would load the final summary, but for now we'll use the batch results
    const summary: JiraSyncSummary = {
      total_epics: batchResults.find(r => r.batch_type === 'epics')?.successful || 0,
      total_issues: batchResults.find(r => r.batch_type === 'issues')?.successful || 0,
      total_sprints: batchResults.find(r => r.batch_type === 'sprints')?.successful || 0,
      created_epics: batchResults.find(r => r.batch_type === 'epics')?.results.filter(r => r.success).map((r, i) => ({
        key: r.jira_key || '',
        url: r.jira_url || '',
        module: `Module ${i + 1}`
      })) || [],
      created_issues: batchResults.find(r => r.batch_type === 'issues')?.results.filter(r => r.success).map((r, i) => ({
        key: r.jira_key || '',
        url: r.jira_url || '',
        title: `Task ${i + 1}`
      })) || [],
      created_sprints: batchResults.find(r => r.batch_type === 'sprints')?.results.filter(r => r.success).map((r, i) => ({
        id: r.jira_key || '',
        name: `Sprint ${i + 1}`,
        issues_count: 0
      })) || []
    }
    setSyncSummary(summary)
  }

  const approveStage5 = async () => {
    try {
      setLoading(true)
      await apiCall(`/api/stages/${projectId}/stage5/approve`, { method: 'PUT' })
      
      // Clear session storage for this project
      sessionStorage.removeItem(`stage5_visited_${projectId}`)
      sessionStorage.removeItem(`stage5_current_${projectId}`)
      
      // Call parent callback
      if (onApprove) {
        onApprove()
      }
    } catch (error) {
      console.error('Error approving stage 5:', error)
      alert('Failed to complete project. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  const goToStep = (step: SyncStep) => {
    // Allow navigation to any visited step or current step
    if (visitedSteps.has(step)) {
      setCurrentStep(step)
      sessionStorage.setItem(`stage5_current_${projectId}`, step)
    }
  }

  const isStepAccessible = (step: SyncStep): boolean => {
    return visitedSteps.has(step)
  }

  const moveToNextStep = (nextStep: SyncStep) => {
    // Mark the next step as visited and move to it
    const newVisited = new Set([...visitedSteps, nextStep])
    setVisitedSteps(newVisited)
    setCurrentStep(nextStep)
    
    // Persist to session storage
    sessionStorage.setItem(`stage5_visited_${projectId}`, JSON.stringify(Array.from(newVisited)))
    sessionStorage.setItem(`stage5_current_${projectId}`, nextStep)
  }

  const completeStepAndMove = (completedStep: SyncStep, nextStep: SyncStep) => {
    // Mark both current and next step as visited
    const newVisited = new Set([...visitedSteps, completedStep, nextStep])
    setVisitedSteps(newVisited)
    setCurrentStep(nextStep)
    
    // Persist to session storage
    sessionStorage.setItem(`stage5_visited_${projectId}`, JSON.stringify(Array.from(newVisited)))
    sessionStorage.setItem(`stage5_current_${projectId}`, nextStep)
  }

  const renderConfigStep = () => (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-lg font-medium text-blue-800 mb-2">Jira Setup Instructions</h3>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• Create a free Jira account at <a href="https://www.atlassian.com/software/jira" target="_blank" rel="noopener noreferrer" className="underline">atlassian.com</a></li>
          <li>• Generate an API token at <a href="https://id.atlassian.com/manage-api-tokens" target="_blank" rel="noopener noreferrer" className="underline">id.atlassian.com/manage-api-tokens</a></li>
          <li>• Use your Jira domain (e.g., yourcompany.atlassian.net)</li>
          <li>• Project key is the short code for your project (e.g., PROJ)</li>
        </ul>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Jira Domain</label>
          <input
            type="text"
            value={config.domain}
            onChange={(e) => setConfig({ ...config, domain: e.target.value })}
            placeholder="yourcompany.atlassian.net"
            className="w-full p-3 border border-gray-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            value={config.email}
            onChange={(e) => setConfig({ ...config, email: e.target.value })}
            className="w-full p-3 border border-gray-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">API Token</label>
          <input
            type="password"
            value={config.api_token}
            onChange={(e) => setConfig({ ...config, api_token: e.target.value })}
            className="w-full p-3 border border-gray-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Project Key</label>
          <input
            type="text"
            value={config.project_key}
            onChange={(e) => setConfig({ ...config, project_key: e.target.value })}
            placeholder="PROJ"
            className="w-full p-3 border border-gray-300 rounded-lg"
          />
        </div>
      </div>

      <div className="flex space-x-4">
        <button
          onClick={testConnection}
          disabled={loading || !config.domain || !config.email || !config.api_token || !config.project_key}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Testing...' : 'Test Connection'}
        </button>

        {connectionTest && (
          <div className={`p-3 rounded-lg ${connectionTest.success ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
            {connectionTest.message}
            {connectionTest.project_name && <div className="text-sm mt-1">Project: {connectionTest.project_name}</div>}
          </div>
        )}
      </div>

      {connectionTest?.success && (
        <button
          onClick={saveConfig}
          disabled={loading}
          className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
        >
          Save Config & Continue
        </button>
      )}
    </div>
  )

  const renderPreviewStep = () => (
    <div className="space-y-6">
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h3 className="text-lg font-medium text-yellow-800 mb-2">Preview: What will be created in Jira</h3>
        <p className="text-sm text-yellow-700">
          Review the items below. You'll be asked to confirm each batch before creation begins.
        </p>
      </div>

      {preview && (
        <div className="space-y-6">
          <div className="bg-gray-50 p-4 rounded-lg">
            <h4 className="font-medium mb-3">Epics ({preview.epics.length})</h4>
            <div className="space-y-2">
              {preview.epics.map((epic, index) => (
                <div key={index} className="bg-white p-3 rounded border">
                  <div className="font-medium">{epic.epic_name}</div>
                  <div className="text-sm text-gray-600">{epic.epic_description}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gray-50 p-4 rounded-lg">
            <h4 className="font-medium mb-3">Issues ({preview.issues.length})</h4>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {preview.issues.slice(0, 5).map((issue, index) => (
                <div key={index} className="bg-white p-3 rounded border">
                  <div className="font-medium">{issue.title}</div>
                  <div className="text-sm text-gray-600">{issue.issue_type} • {issue.story_points} points</div>
                </div>
              ))}
              {preview.issues.length > 5 && (
                <div className="text-sm text-gray-500 text-center py-2">
                  ... and {preview.issues.length - 5} more issues
                </div>
              )}
            </div>
          </div>

          <div className="bg-gray-50 p-4 rounded-lg">
            <h4 className="font-medium mb-3">Sprints ({preview.sprints.length})</h4>
            <div className="space-y-2">
              {preview.sprints.map((sprint, index) => (
                <div key={index} className="bg-white p-3 rounded border">
                  <div className="font-medium">{sprint.name}</div>
                  <div className="text-sm text-gray-600">
                    {new Date(sprint.start_date).toLocaleDateString()} - {new Date(sprint.end_date).toLocaleDateString()}
                    • {sprint.issues.length} issues
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <button
        onClick={() => setCurrentStep('epics')}
        className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
      >
        Start Creating Epics
      </button>
    </div>
  )

  const renderBatchStep = (step: 'epics' | 'issues' | 'sprints', title: string, description: string) => (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-lg font-medium text-blue-800 mb-2">{title}</h3>
        <p className="text-sm text-blue-700">{description}</p>
      </div>

      {progress && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            <span className="text-blue-800">{progress}</span>
          </div>
        </div>
      )}

      <button
        onClick={() => createBatch(step)}
        disabled={loading}
        className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
      >
        {loading ? 'Creating...' : `Create ${title}`}
      </button>
    </div>
  )

  const renderResults = () => {
    const sprintResults = batchResults.find(r => r.batch_type === 'sprints')
    const allSprintBoardErrors = sprintResults && 
      sprintResults.results.every(r => !r.success && r.error?.toLowerCase().includes('board'))
    
    return (
    <div className="space-y-6">
      {allSprintBoardErrors ? (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h3 className="text-lg font-medium text-yellow-800 mb-2">⚠️ Board Limitation</h3>
          <p className="text-sm text-yellow-700 mb-3">
            Your Jira board does not support sprints. This is typical for Kanban boards. 
            Epic and issues have been successfully created, but they cannot be organized into sprints.
          </p>
          <p className="text-sm text-yellow-700">
            To use sprints, you would need to switch to a Scrum board in your Jira project settings.
          </p>
        </div>
      ) : (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="text-lg font-medium text-green-800 mb-2">Jira Integration Complete!</h3>
          <p className="text-sm text-green-700">
            All items have been successfully created in Jira. Review the results below.
          </p>
        </div>
      )}

      {batchResults.map((result, index) => (
        <div key={index} className="bg-gray-50 p-4 rounded-lg">
          <h4 className="font-medium mb-3 capitalize">{result.batch_type} Results</h4>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{result.successful}</div>
              <div className="text-sm text-gray-600">Successful</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-600">{result.failed}</div>
              <div className="text-sm text-gray-600">Failed</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{result.total_items}</div>
              <div className="text-sm text-gray-600">Total</div>
            </div>
          </div>

          {result.results.map((itemResult, itemIndex) => (
            <div key={itemIndex} className={`p-3 rounded mb-2 ${itemResult.success ? 'bg-green-50' : (allSprintBoardErrors && result.batch_type === 'sprints') ? 'bg-yellow-50' : 'bg-red-50'}`}>
              {itemResult.success ? (
                <div>
                  <a
                    href={itemResult.jira_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {itemResult.jira_key}
                  </a>
                </div>
              ) : (
                <div className={allSprintBoardErrors && result.batch_type === 'sprints' ? 'text-yellow-800' : 'text-red-800'}>
                  <div className="font-medium">{allSprintBoardErrors && result.batch_type === 'sprints' ? 'Skipped' : 'Failed'}</div>
                  <div className="text-sm">{itemResult.error}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      ))}

      <button
        onClick={approveStage5}
        disabled={loading}
        className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Completing...' : 'Complete Project'}
      </button>
    </div>
  ) }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-6">
      <h2 className="text-2xl font-bold mb-6">Stage 5: Jira Integration</h2>

      {/* Progress Steps */}
      <div className="flex items-center space-x-4 mb-8 overflow-x-auto pb-2">
        {[
          { key: 'config' as SyncStep, label: 'Configure' },
          { key: 'preview' as SyncStep, label: 'Preview' },
          { key: 'epics' as SyncStep, label: 'Epics' },
          { key: 'issues' as SyncStep, label: 'Issues' },
          { key: 'sprints' as SyncStep, label: 'Sprints' },
          { key: 'complete' as SyncStep, label: 'Complete' }
        ].map((step, index) => {
          const isAccessible = isStepAccessible(step.key)
          const isCurrentStep = currentStep === step.key
          const shouldShowLock = !isAccessible
          
          return (
            <div key={step.key} className="flex items-center flex-shrink-0">
              <button
                onClick={() => goToStep(step.key)}
                disabled={!isAccessible}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-200 ${
                  isCurrentStep 
                    ? 'bg-gradient-primary text-white shadow-md' 
                    : isAccessible && !shouldShowLock
                      ? 'bg-green-500 text-white hover:bg-green-600 cursor-pointer' 
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
                title={shouldShowLock ? 'Complete previous steps first' : `${step.label}`}
              >
                {shouldShowLock ? '🔒' : isAccessible && !isCurrentStep ? '✓' : index + 1}
              </button>
              <span 
                className={`ml-2 text-sm whitespace-nowrap ${
                  isCurrentStep 
                    ? 'text-primary-600 font-medium' 
                    : isAccessible
                      ? 'text-gray-700 cursor-pointer hover:text-primary-600'
                      : 'text-gray-400 cursor-not-allowed'
                }`}
              >
                {step.label}
              </span>
              {index < 5 && <div className="w-6 h-0.5 mx-2 bg-gray-300 flex-shrink-0"></div>}
            </div>
          )
        })}
      </div>

      {/* Step Content */}
      {currentStep === 'config' && renderConfigStep()}
      {currentStep === 'preview' && renderPreviewStep()}
      {currentStep === 'epics' && renderBatchStep('epics', 'Create Epics', 'Epics will be created for each module to organize your work.')}
      {currentStep === 'issues' && renderBatchStep('issues', 'Create Issues', 'Tasks will be created as Stories/Tasks and linked to their parent epics.')}
      {currentStep === 'sprints' && renderBatchStep('sprints', 'Create Sprints', 'Sprints will be created and issues will be assigned to the correct sprints.')}
      {currentStep === 'complete' && renderResults()}

      {/* Navigation */}
      <div className="flex justify-between items-center mt-8 pt-6 border-t">
        <div>
          {onBack && currentStep === 'config' && (
            <button
              onClick={onBack}
              className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300"
            >
              Back
            </button>
          )}
        </div>
        <div className="text-sm text-gray-500">
          {currentStep !== 'complete' && 'Proceed through each step to complete the Jira integration'}
        </div>
      </div>
    </div>
  )
}