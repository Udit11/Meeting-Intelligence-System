'use client'

import { useState, useEffect } from 'react'
import { apiCall } from '../lib/api'
import { StageContainer } from './StageContainer'
import { LoadingIndicator, ErrorState, ConfidenceIndicator } from './UIComponents'
import { Card, CardBody, CardHeader } from './Card'
import { Badge, BadgeGroup } from './Badge'
import { Button } from './Button'
import { Section, SectionContainer, SectionHeader, SectionGrid } from './Section'

interface Stage1Data {
  project_name: string
  client_name: string
  vendor_name: string
  modules: any[]
  requirements: any[]
  integrations: string[]
  constraints: string[]
  assumptions: string[]
  unknowns: string[]
  confidence_scores: any
}

interface Props {
  projectId: number
  onApprove: () => void
  onBack?: () => void
}

export default function Stage1({ projectId, onApprove, onBack }: Props) {
  const [data, setData] = useState<Stage1Data | null>(null)
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const [correctionPrompt, setCorrectionPrompt] = useState('')
  const [applyingCorrections, setApplyingCorrections] = useState(false)
  const [correctionError, setCorrectionError] = useState<string | null>(null)
  const [reviewed, setReviewed] = useState(false)

  useEffect(() => {
    fetchStage1()
  }, [])

  const fetchStage1 = async () => {
    try {
      setInitialLoading(true)
      setError(null)
      const data = await apiCall(`/api/stages/${projectId}/stage1`)
      setData(data)
    } catch (error) {
      setError('Failed to load existing analysis. You can process the transcript fresh.')
      console.error('Stage 1 not yet processed:', error)
    } finally {
      setInitialLoading(false)
    }
  }

  const processStage1 = async () => {
    setLoading(true)
    try {
      setError(null)
      await apiCall(`/api/stages/${projectId}/stage1`, { method: 'POST' })
      await fetchStage1()
      setRetryCount(0)
    } catch (error) {
      setError('Failed to process transcript. Please check the file and try again.')
      setRetryCount((prev) => prev + 1)
      console.error('Error processing stage 1:', error)
    } finally {
      setLoading(false)
    }
  }

  const applyCorrections = async () => {
    if (!correctionPrompt.trim()) return

    setApplyingCorrections(true)
    setCorrectionError(null)
    try {
      await apiCall(`/api/stages/${projectId}/stage1/correct`, {
        method: 'PUT',
        body: JSON.stringify({ correction: correctionPrompt }),
      })
      await fetchStage1()
      setCorrectionPrompt('')
      setReviewed(false)
    } catch (error) {
      setCorrectionError('Failed to apply corrections. Please try again.')
      console.error('Error applying corrections:', error)
    } finally {
      setApplyingCorrections(false)
    }
  }

  const approveStage1 = async () => {
    try {
      setError(null)
      await apiCall(`/api/stages/${projectId}/stage1/approve`, {
        method: 'PUT',
      })
      onApprove()
    } catch (error) {
      setError('Failed to approve stage. Please try again.')
      console.error('Error approving stage 1:', error)
    }
  }

  // Show initial loading
  if (initialLoading) {
    return (
      <StageContainer
        title="Transcript Parsing & Analysis"
        stageNumber={1}
        onApprove={approveStage1}
        onBack={onBack}
        isLoading={true}
      />
    )
  }

  // Show processing prompt if no data exists
  if (!data) {
    return (
      <StageContainer
        title="Transcript Parsing & Analysis"
        stageNumber={1}
        onApprove={approveStage1}
        onBack={onBack}
        error={
          error ? { message: error, onRetry: processStage1 } : undefined
        }
      >
        <div className="text-center py-16">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary-100 mb-6">
            <svg
              className="w-8 h-8 text-primary-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
          </div>
          <p className="text-lg text-neutral-700 mb-8">
            No analysis yet. Process your transcript to extract key information.
          </p>
          <Button
            onClick={processStage1}
            isLoading={loading}
            size="lg"
          >
            {loading ? 'Processing Transcript...' : 'Process Transcript'}
          </Button>
        </div>
      </StageContainer>
    )
  }

  return (
    <StageContainer
      title="Transcript Parsing & Analysis"
      stageNumber={1}
      onApprove={approveStage1}
      onBack={onBack}
      approveDisabled={!reviewed}
      isDirty={reviewed}
    >
      {/* Project Information Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="text-2xl">📋</div>
            <div>
              <h3 className="text-xl font-bold text-neutral-900">
                Project Information
              </h3>
              <p className="text-sm text-neutral-600 mt-1">
                Core details extracted from your transcript
              </p>
            </div>
          </div>
        </CardHeader>
        <CardBody>
          <SectionGrid columns={3} gap="md">
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-neutral-900">
                Project Name
              </label>
              <input
                type="text"
                value={data.project_name}
                onChange={(e) =>
                  setData({ ...data, project_name: e.target.value })
                }
                className="input"
              />
              <ConfidenceIndicator
                score={data.confidence_scores?.project_name || 0}
                label="Project"
              />
            </div>
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-neutral-900">
                Client Name
              </label>
              <input
                type="text"
                value={data.client_name}
                onChange={(e) =>
                  setData({ ...data, client_name: e.target.value })
                }
                className="input"
              />
              <ConfidenceIndicator
                score={data.confidence_scores?.client_name || 0}
                label="Client"
              />
            </div>
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-neutral-900">
                Vendor/Developer
              </label>
              <input
                type="text"
                value={data.vendor_name}
                onChange={(e) =>
                  setData({ ...data, vendor_name: e.target.value })
                }
                className="input"
              />
              <ConfidenceIndicator
                score={data.confidence_scores?.vendor_name || 0}
                label="Vendor"
              />
            </div>
          </SectionGrid>
        </CardBody>
      </Card>

      {/* Modules Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3 justify-between">
            <div className="flex items-center gap-3">
              <div className="text-2xl">📦</div>
              <div>
                <h3 className="text-xl font-bold text-neutral-900">
                  Identified Modules
                </h3>
                <p className="text-sm text-neutral-600 mt-1">
                  Major work packages and their characteristics
                </p>
              </div>
            </div>
            <Badge variant="primary">{data.modules.length}</Badge>
          </div>
        </CardHeader>
        <CardBody>
          <div className="space-y-4">
            {data.modules.length === 0 ? (
              <p className="text-neutral-500 text-center py-8">
                No modules identified
              </p>
            ) : (
              data.modules.map((module, index) => (
                <Card
                  key={index}
                  className="border-primary-200 bg-primary-50"
                >
                  <CardBody className="p-4">
                    <SectionGrid columns={2} gap="md">
                      <div>
                        <label className="block text-xs font-bold text-neutral-600 uppercase mb-2">
                          Module Name
                        </label>
                        <input
                          type="text"
                          value={module.name || ''}
                          onChange={(e) => {
                            const newModules = [...data.modules]
                            newModules[index].name = e.target.value
                            setData({ ...data, modules: newModules })
                          }}
                          className="input"
                          placeholder="Module Name"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-neutral-600 uppercase mb-2">
                          Priority
                        </label>
                        <select
                          value={module.priority || 'Medium'}
                          onChange={(e) => {
                            const newModules = [...data.modules]
                            newModules[index].priority = e.target.value
                            setData({ ...data, modules: newModules })
                          }}
                          className="input"
                        >
                          <option>High</option>
                          <option>Medium</option>
                          <option>Low</option>
                        </select>
                      </div>
                    </SectionGrid>
                    <div className="mt-4">
                      <label className="block text-xs font-bold text-neutral-600 uppercase mb-2">
                        Description
                      </label>
                      <textarea
                        value={module.description || ''}
                        onChange={(e) => {
                          const newModules = [...data.modules]
                          newModules[index].description = e.target.value
                          setData({ ...data, modules: newModules })
                        }}
                        className="textarea"
                        placeholder="Description"
                        rows={3}
                      />
                    </div>
                  </CardBody>
                </Card>
              ))
            )}
          </div>
        </CardBody>
      </Card>

      {/* Requirements Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3 justify-between">
            <div className="flex items-center gap-3">
              <div className="text-2xl">✅</div>
              <div>
                <h3 className="text-xl font-bold text-neutral-900">
                  Requirements
                </h3>
                <p className="text-sm text-neutral-600 mt-1">
                  Functional and non-functional requirements
                </p>
              </div>
            </div>
            <Badge variant="success">{data.requirements.length}</Badge>
          </div>
        </CardHeader>
        <CardBody>
          <div className="space-y-3">
            {data.requirements.length === 0 ? (
              <p className="text-neutral-500 text-center py-8">
                No requirements identified
              </p>
            ) : (
              data.requirements.map((req, index) => (
                <Card key={index} className="border-green-200 bg-green-50">
                  <CardBody className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <p className="text-neutral-900 font-medium mb-3">
                          {req.description || 'Unnamed requirement'}
                        </p>
                        <BadgeGroup>
                          <Badge variant="info" size="sm">
                            Module: {req.module || 'Unspecified'}
                          </Badge>
                          <Badge variant="info" size="sm">
                            Type: {req.type || 'Functional'}
                          </Badge>
                        </BadgeGroup>
                      </div>
                      <ConfidenceIndicator
                        score={data.confidence_scores?.requirements?.[index] || 0}
                        label="Req"
                      />
                    </div>
                  </CardBody>
                </Card>
              ))
            )}
          </div>
        </CardBody>
      </Card>

      {/* Key Information Grid */}
      <SectionGrid columns={2} gap="lg">
        {/* Integrations */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3 justify-between">
              <div className="flex items-center gap-3">
                <div className="text-2xl">🔗</div>
                <h3 className="text-lg font-bold text-neutral-900">
                  Integrations
                </h3>
              </div>
              <Badge variant="secondary">{data.integrations.length}</Badge>
            </div>
          </CardHeader>
          <CardBody>
            <div className="space-y-2">
              {data.integrations.length === 0 ? (
                <p className="text-neutral-500 text-sm italic">
                  No integrations identified
                </p>
              ) : (
                data.integrations.map((integration, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-secondary-100 rounded-lg border border-secondary-200"
                  >
                    <span className="text-neutral-900 font-medium text-sm">
                      {integration}
                    </span>
                    <ConfidenceIndicator
                      score={
                        data.confidence_scores?.integrations?.[index] || 0
                      }
                      label=""
                    />
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>

        {/* Constraints */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3 justify-between">
              <div className="flex items-center gap-3">
                <div className="text-2xl">⚙️</div>
                <h3 className="text-lg font-bold text-neutral-900">
                  Constraints
                </h3>
              </div>
              <Badge variant="warning">{data.constraints.length}</Badge>
            </div>
          </CardHeader>
          <CardBody>
            <div className="space-y-2">
              {data.constraints.length === 0 ? (
                <p className="text-neutral-500 text-sm italic">
                  No constraints identified
                </p>
              ) : (
                data.constraints.map((constraint, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-yellow-100 rounded-lg border border-yellow-200"
                  >
                    <span className="text-neutral-900 font-medium text-sm">
                      {constraint}
                    </span>
                    <ConfidenceIndicator
                      score={
                        data.confidence_scores?.constraints?.[index] || 0
                      }
                      label=""
                    />
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>

        {/* Assumptions */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3 justify-between">
              <div className="flex items-center gap-3">
                <div className="text-2xl">💭</div>
                <h3 className="text-lg font-bold text-neutral-900">
                  Assumptions
                </h3>
              </div>
              <Badge variant="info">{data.assumptions.length}</Badge>
            </div>
          </CardHeader>
          <CardBody>
            <div className="space-y-2">
              {data.assumptions.length === 0 ? (
                <p className="text-neutral-500 text-sm italic">
                  No assumptions identified
                </p>
              ) : (
                data.assumptions.map((assumption, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-blue-100 rounded-lg border border-blue-200"
                  >
                    <span className="text-neutral-900 font-medium text-sm">
                      {assumption}
                    </span>
                    <ConfidenceIndicator
                      score={
                        data.confidence_scores?.assumptions?.[index] || 0
                      }
                      label=""
                    />
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>

        {/* Unknowns */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3 justify-between">
              <div className="flex items-center gap-3">
                <div className="text-2xl">❓</div>
                <h3 className="text-lg font-bold text-neutral-900">
                  Unknowns & Gaps
                </h3>
              </div>
              <Badge variant="error">{data.unknowns.length}</Badge>
            </div>
          </CardHeader>
          <CardBody>
            <div className="space-y-2">
              {data.unknowns.length === 0 ? (
                <p className="text-neutral-500 text-sm italic">
                  No gaps identified
                </p>
              ) : (
                data.unknowns.map((unknown, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-red-100 rounded-lg border border-red-200"
                  >
                    <span className="text-neutral-900 font-medium text-sm">
                      {unknown}
                    </span>
                    <ConfidenceIndicator
                      score={data.confidence_scores?.unknowns?.[index] || 0}
                      label=""
                    />
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>
      </SectionGrid>

      {/* Corrections Section */}
      <Card className="border-2 border-primary-200">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="text-2xl">✏️</div>
            <div>
              <h3 className="text-lg font-bold text-neutral-900">
                Review & Corrections
              </h3>
              <p className="text-sm text-neutral-600 mt-1">
                Let AI know about any corrections or refinements needed
              </p>
            </div>
          </div>
        </CardHeader>
        <CardBody>
          {correctionError && (
            <ErrorState
              message={correctionError}
              onRetry={() => setCorrectionError(null)}
            />
          )}
          <textarea
            value={correctionPrompt}
            onChange={(e) => setCorrectionPrompt(e.target.value)}
            placeholder="e.g., 'The project name should be X, not Y. Also add these additional integrations: ...'"
            className="textarea mb-4"
            rows={4}
          />
          <div className="flex gap-3">
            <Button
              onClick={applyCorrections}
              isLoading={applyingCorrections}
              disabled={!correctionPrompt.trim()}
              variant="secondary"
            >
              Apply Corrections
            </Button>
            <Button
              onClick={() => {
                setReviewed(true)
                setCorrectionPrompt('')
              }}
              variant="outline"
            >
              Mark as Reviewed
            </Button>
          </div>
        </CardBody>
      </Card>
    </StageContainer>
  )
}
