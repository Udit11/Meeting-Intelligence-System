import React from 'react'
import { ApprovalButton, ErrorState, LoadingIndicator } from './UIComponents'
import { Button } from './Button'
import { Badge } from './Badge'

interface StageContainerProps {
  title: string
  stageNumber: number
  children: React.ReactNode
  onApprove: () => void
  onBack?: () => void
  isLoading?: boolean
  isDirty?: boolean
  error?: {
    message: string
    details?: string
    onRetry?: () => void
  }
  approveDisabled?: boolean
  approvingLabel?: string
}

export function StageContainer({
  title,
  stageNumber,
  children,
  onApprove,
  onBack,
  isLoading = false,
  isDirty = false,
  error,
  approveDisabled = false,
  approvingLabel = 'Approving...',
}: StageContainerProps) {
  const [isApproving, setIsApproving] = React.useState(false)

  const handleApprove = async () => {
    setIsApproving(true)
    try {
      await onApprove()
    } finally {
      setIsApproving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
        {/* Header */}
        <div className="border-b border-neutral-200 px-6 md:px-8 py-6 md:py-8 flex items-start md:items-center justify-between gap-4 bg-gradient-to-r from-primary-50 to-white">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <Badge variant="primary" size="md">
                Stage {stageNumber}
              </Badge>
              <span className="text-sm font-medium text-neutral-600">of 5</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-neutral-900 leading-tight">
              {title}
            </h2>
          </div>
          {onBack && (
            <Button
              variant="outline"
              size="md"
              onClick={onBack}
              className="flex-shrink-0"
            >
              ← Back
            </Button>
          )}
        </div>

        {/* Content Area */}
        <div className="px-6 md:px-8 py-8 min-h-96">
          {isLoading ? (
            <LoadingIndicator message="Loading stage data..." size="large" />
          ) : error ? (
            <ErrorState
              message={error.message}
              details={error.details}
              onRetry={error.onRetry}
            />
          ) : (
            <div className="space-y-8">{children}</div>
          )}
        </div>

        {/* Footer with Approval */}
        {!isLoading && !error && (
          <div className="border-t border-neutral-200 px-6 md:px-8 py-6 bg-neutral-50 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="text-sm text-neutral-600">
              {isDirty && (
                <Badge variant="warning" size="md">
                  ⚠️ Unsaved Changes
                </Badge>
              )}
            </div>
            <ApprovalButton
              onClick={handleApprove}
              disabled={approveDisabled || isApproving}
              loading={isApproving}
              variant="primary"
              label={approvingLabel === 'Approving...' ? undefined : approvingLabel}
            />
          </div>
        )}
      </div>
    </div>
  )
}
