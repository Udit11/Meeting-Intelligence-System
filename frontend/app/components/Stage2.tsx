'use client'

import { useState, useEffect } from 'react'
import { apiCall } from '../lib/api'
import { StageContainer } from './StageContainer'
import { LoadingIndicator, ErrorState } from './UIComponents'
import { Card, CardBody, CardHeader } from './Card'
import { Badge } from './Badge'
import { Button } from './Button'
import { Section, SectionGrid } from './Section'
import { Clarification } from '../../../shared/types'

interface Props {
  projectId: number
  onApprove: () => void
  onBack?: () => void
}

export default function Stage2({ projectId, onApprove, onBack }: Props) {
  const [clarifications, setClarifications] = useState<Clarification[]>([])
  const [initialLoading, setInitialLoading] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showUserQuestionForm, setShowUserQuestionForm] = useState(false)
  const [userQuestion, setUserQuestion] = useState('')
  const [userQuestionContext, setUserQuestionContext] = useState('')
  const [skipReason, setSkipReason] = useState('')
  const [showSkipForm, setShowSkipForm] = useState<number | null>(null)
  const [followupQuestion, setFollowupQuestion] = useState('')
  const [showFollowupForm, setShowFollowupForm] = useState<number | null>(null)

  useEffect(() => {
    fetchClarifications(true)
  }, [])

  const fetchClarifications = async (isInitial = false) => {
    try {
      if (isInitial) setInitialLoading(true)
      setError(null)
      const data = await apiCall(`/api/stages/${projectId}/stage2`)
      setClarifications(data || [])
    } catch (error) {
      setError('Failed to load clarification questions. Please try again.')
      console.error('Error fetching clarifications:', error)
    } finally {
      if (isInitial) setInitialLoading(false)
    }
  }

  const generateClarifications = async () => {
    setLoading(true)
    setError(null)
    try {
      await apiCall(`/api/stages/${projectId}/stage2/generate`, { method: 'POST' })
      await fetchClarifications()
    } catch (error) {
      setError('Failed to generate clarification questions. Please try again.')
      console.error('Error generating clarifications:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateClarification = async (
    id: number,
    answer: string,
    resolved: boolean,
    status?: string,
    skipReason?: string
  ) => {
    try {
      setActionError(null)
      const updateData: any = { answer, resolved }
      if (status) updateData.status = status
      if (skipReason) updateData.skip_reason = skipReason

      await apiCall(`/api/stages/${projectId}/stage2/clarification/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updateData),
      })
      await fetchClarifications()
    } catch (error) {
      setActionError('Failed to update question. Please try again.')
      console.error('Error updating clarification:', error)
    }
  }

  const skipQuestion = async (id: number) => {
    if (!skipReason.trim()) return
    await updateClarification(id, '', true, 'skipped', skipReason)
    setShowSkipForm(null)
    setSkipReason('')
  }

  const addFollowupQuestion = async (parentId: number) => {
    if (!followupQuestion.trim()) return
    try {
      setActionError(null)
      await apiCall(`/api/stages/${projectId}/stage2/followup/${parentId}`, {
        method: 'POST',
        body: JSON.stringify({
          question: followupQuestion,
          context: 'AI-generated followup based on user answer',
          is_user_question: false,
        }),
      })
      await fetchClarifications()
      setShowFollowupForm(null)
      setFollowupQuestion('')
    } catch (error) {
      setActionError('Failed to add follow-up. Please try again.')
      console.error('Error adding followup:', error)
    }
  }

  const addUserQuestion = async () => {
    if (!userQuestion.trim()) return
    try {
      setActionError(null)
      await apiCall(`/api/stages/${projectId}/stage2/user-question`, {
        method: 'POST',
        body: JSON.stringify({
          question: userQuestion,
          context: userQuestionContext || 'User-initiated question',
          is_user_question: true,
        }),
      })
      await fetchClarifications()
      setShowUserQuestionForm(false)
      setUserQuestion('')
      setUserQuestionContext('')
    } catch (error) {
      setActionError('Failed to add question. Please try again.')
      console.error('Error adding user question:', error)
    }
  }

  const approveStage2 = async () => {
    try {
      setError(null)
      await apiCall(`/api/stages/${projectId}/stage2/approve`, {
        method: 'PUT',
      })
      onApprove()
    } catch (error) {
      setError('Failed to approve stage. Please try again.')
      console.error('Error approving stage 2:', error)
    }
  }

  const getStatusVariant = (status: string, resolved: boolean) => {
    if (status === 'skipped') return 'neutral'
    if (resolved) return 'success'
    return 'warning'
  }

  const getStatusIcon = (status: string, resolved: boolean) => {
    if (status === 'skipped') return '🚫'
    if (resolved) return '✅'
    return '⏳'
  }

  // Group clarifications by conversation threads
  const threadedClarifications = clarifications.reduce(
    (acc, clarification) => {
      if (!clarification.parent_question_id) {
        acc[clarification.id] = [clarification]
      } else {
        if (!acc[clarification.parent_question_id]) {
          acc[clarification.parent_question_id] = []
        }
        acc[clarification.parent_question_id].push(clarification)
      }
      return acc
    },
    {} as Record<number, Clarification[]>
  )

  if (initialLoading) {
    return (
      <StageContainer
        title="Clarification & Discovery"
        stageNumber={2}
        onApprove={approveStage2}
        onBack={onBack}
        isLoading={true}
      />
    )
  }

  const resolvedCount = clarifications.filter(
    (c) => c.resolved || c.status === 'skipped'
  ).length
  const totalCount = clarifications.length
  const progressPercent = totalCount > 0 ? (resolvedCount / totalCount) * 100 : 0

  return (
    <StageContainer
      title="Clarification & Discovery"
      stageNumber={2}
      onApprove={approveStage2}
      onBack={onBack}
    >
      {/* Progress Card */}
      <Card className="border-2 border-primary-200 bg-gradient-to-r from-primary-50 to-white">
        <CardBody className="p-6">
          <div className="flex items-center justify-between gap-6">
            <div>
              <p className="text-sm font-semibold text-primary-600 uppercase tracking-widest mb-2">
                Questions Addressed
              </p>
              <p className="text-4xl font-extrabold text-neutral-900">
                {resolvedCount}
                <span className="text-lg text-neutral-600 font-normal"> of {totalCount}</span>
              </p>
            </div>
            <div className="relative w-32 h-32">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth="6"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="url(#gradient)"
                  strokeWidth="6"
                  strokeDasharray={`${(progressPercent / 100) * 251} 251`}
                  style={{ transition: 'stroke-dasharray 0.5s ease' }}
                />
                <defs>
                  <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5865ff" />
                    <stop offset="100%" stopColor="#9333ea" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-extrabold text-primary-600">
                  {Math.round(progressPercent)}%
                </span>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      {error && (
        <ErrorState message={error} onRetry={() => fetchClarifications()} />
      )}

      {actionError && (
        <ErrorState message={actionError} onRetry={() => setActionError(null)} />
      )}

      {/* Generate or Show Questions */}
      {totalCount === 0 ? (
        <Card className="border-2 border-dashed border-neutral-300 bg-neutral-50">
          <CardBody className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary-100 mb-4">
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
                  d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-neutral-900 mb-2">
              No Questions Yet
            </h3>
            <p className="text-neutral-600 mb-6">
              Generate clarification questions to fill gaps in your project analysis
            </p>
            <Button
              onClick={generateClarifications}
              isLoading={loading}
              size="lg"
            >
              Generate Clarification Questions
            </Button>
          </CardBody>
        </Card>
      ) : (
        <>
          {/* User Question Form Button */}
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-bold text-neutral-900">Questions in Discussion</h3>
            <Button
              onClick={() => setShowUserQuestionForm(!showUserQuestionForm)}
              variant="secondary"
              size="md"
            >
              + Add Question
            </Button>
          </div>

          {/* User Question Form */}
          {showUserQuestionForm && (
            <Card className="border-2 border-secondary-200 bg-secondary-50">
              <CardHeader>
                <h3 className="font-bold text-neutral-900">Add Your Own Question</h3>
              </CardHeader>
              <CardBody>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-neutral-900 mb-2">
                      Your Question
                    </label>
                    <input
                      type="text"
                      placeholder="What would you like to know?"
                      value={userQuestion}
                      onChange={(e) => setUserQuestion(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-neutral-900 mb-2">
                      Context (Optional)
                    </label>
                    <textarea
                      placeholder="Provide any context for your question..."
                      value={userQuestionContext}
                      onChange={(e) => setUserQuestionContext(e.target.value)}
                      className="textarea"
                      rows={2}
                    />
                  </div>
                  <div className="flex gap-3">
                    <Button
                      onClick={addUserQuestion}
                      disabled={!userQuestion.trim()}
                    >
                      Add Question
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowUserQuestionForm(false)
                        setUserQuestion('')
                        setUserQuestionContext('')
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          {/* Clarification Threads */}
          <div className="space-y-6">
            {Object.entries(threadedClarifications).map(([rootId, thread]) => (
              <div key={rootId}>
                {thread.map((clarification, index) => {
                  const isResolved =
                    clarification.resolved || clarification.status === 'skipped'
                  const statusVariant = getStatusVariant(
                    clarification.status,
                    clarification.resolved
                  )

                  return (
                    <div key={clarification.id} className={index === 0 ? '' : 'mt-3 ml-6 border-l-2 border-primary-200 pl-0'}>
                      <Card
                        className={`${
                          clarification.is_user_question
                            ? 'border-secondary-200 bg-secondary-50'
                            : 'border-neutral-200'
                        }`}
                      >
                        <CardBody className="p-4 md:p-6">
                          <div className="flex items-start justify-between gap-4 mb-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                {clarification.is_user_question && (
                                  <Badge variant="secondary" size="sm">
                                    Your Question
                                  </Badge>
                                )}
                                <Badge variant={statusVariant} size="sm">
                                  {getStatusIcon(clarification.status, clarification.resolved)}{' '}
                                  {clarification.status === 'skipped'
                                    ? 'Skipped'
                                    : clarification.resolved
                                      ? 'Resolved'
                                      : 'Pending'}
                                </Badge>
                              </div>
                              <h4 className="font-semibold text-neutral-900 text-lg mb-2">
                                {clarification.question}
                              </h4>
                              {clarification.context && (
                                <p className="text-sm text-neutral-600 italic mb-3">
                                  {clarification.context}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Answer Input */}
                          {!isResolved && (
                            <div className="space-y-3">
                              <textarea
                                placeholder="Provide your answer..."
                                defaultValue={clarification.answer || ''}
                                onChange={(e) => {
                                  // Store in state for update
                                  const newClarifications = [...clarifications]
                                  const idx = newClarifications.findIndex(
                                    (c) => c.id === clarification.id
                                  )
                                  if (idx >= 0) {
                                    newClarifications[idx].answer = e.target.value
                                  }
                                }}
                                className="textarea"
                                rows={2}
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={(e) => {
                                    const textarea = (e.target as HTMLElement)
                                      .closest('.space-y-3')
                                      ?.querySelector('textarea')
                                    const answer = (textarea as HTMLTextAreaElement)
                                      ?.value || ''
                                    updateClarification(
                                      clarification.id,
                                      answer,
                                      true
                                    )
                                  }}
                                >
                                  Mark as Resolved
                                </Button>
                                {showSkipForm === clarification.id ? (
                                  <div className="flex-1 flex gap-2">
                                    <input
                                      type="text"
                                      placeholder="Why skip?"
                                      value={skipReason}
                                      onChange={(e) => setSkipReason(e.target.value)}
                                      className="input flex-1"
                                    />
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        skipQuestion(clarification.id)
                                      }
                                      disabled={!skipReason.trim()}
                                    >
                                      Skip
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setShowSkipForm(clarification.id)
                                      setSkipReason('')
                                    }}
                                  >
                                    Skip
                                  </Button>
                                )}
                              </div>
                            </div>
                          )}

                          {clarification.answer && (
                            <div className="mt-4 p-3 bg-neutral-100 rounded-lg">
                              <p className="text-sm font-semibold text-neutral-600 mb-1">
                                Answer:
                              </p>
                              <p className="text-neutral-900">
                                {clarification.answer}
                              </p>
                            </div>
                          )}

                          {clarification.status === 'skipped' &&
                            clarification.skip_reason && (
                              <div className="mt-4 p-3 bg-neutral-100 rounded-lg">
                                <p className="text-sm font-semibold text-neutral-600 mb-1">
                                  Skip Reason:
                                </p>
                                <p className="text-neutral-900">
                                  {clarification.skip_reason}
                                </p>
                              </div>
                            )}

                          {/* Add Followup Option */}
                          {isResolved && showFollowupForm !== clarification.id && (
                            <div className="mt-4 pt-4 border-t border-neutral-200">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setShowFollowupForm(clarification.id)
                                  setFollowupQuestion('')
                                }}
                              >
                                + Add Follow-up
                              </Button>
                            </div>
                          )}

                          {/* Followup Form */}
                          {showFollowupForm === clarification.id && (
                            <div className="mt-4 pt-4 border-t border-neutral-200 space-y-3">
                              <textarea
                                placeholder="Follow-up question..."
                                value={followupQuestion}
                                onChange={(e) =>
                                  setFollowupQuestion(e.target.value)
                                }
                                className="textarea"
                                rows={2}
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    addFollowupQuestion(clarification.id)
                                  }
                                  disabled={!followupQuestion.trim()}
                                >
                                  Add Follow-up
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setShowFollowupForm(null)
                                    setFollowupQuestion('')
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          )}
                        </CardBody>
                      </Card>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </StageContainer>
  )
}
