// Reusable UI components for common patterns
import React from 'react'
import { Button } from './Button'
import { Badge } from './Badge'

interface LoadingIndicatorProps {
  message?: string
  size?: 'small' | 'medium' | 'large'
}

export function LoadingIndicator({
  message = 'Processing...',
  size = 'medium',
}: LoadingIndicatorProps) {
  const spinnerSize = {
    small: 'w-4 h-4',
    medium: 'w-8 h-8',
    large: 'w-12 h-12',
  }[size]

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className={`${spinnerSize} mb-4`}>
        <svg
          className="animate-spin text-primary-600"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      </div>
      <p className="text-neutral-600 text-sm font-medium">{message}</p>
    </div>
  )
}

interface ErrorStateProps {
  message: string
  onRetry?: () => void
  details?: string
}

export function ErrorState({ message, onRetry, details }: ErrorStateProps) {
  return (
    <div className="bg-red-50 border-l-4 border-red-500 rounded-lg p-6 mb-4">
      <div className="flex items-start gap-4">
        <div className="text-red-600 font-bold text-2xl">⚠️</div>
        <div className="flex-1">
          <h3 className="font-bold text-red-900 mb-1 text-lg">{message}</h3>
          {details && <p className="text-red-700 text-sm mb-4 leading-relaxed">{details}</p>}
          {onRetry && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onRetry}
              className="bg-red-600 hover:bg-red-700"
            >
              Try Again
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

interface StageProgressIndicatorProps {
  stages: Array<{
    number: number
    name: string
    status: 'complete' | 'active' | 'locked'
  }>
  currentStage: number
  onStageClick?: (stageNumber: number) => void
}

export function StageProgressIndicator({
  stages,
  currentStage,
  onStageClick,
}: StageProgressIndicatorProps) {
  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-6 mb-6">
      <h3 className="text-sm font-bold text-neutral-900 mb-6 uppercase tracking-widest text-primary-600">
        Progress
      </h3>
      <div className="space-y-4">
        {stages.map((stage) => {
          const isComplete = stage.status === 'complete'
          const isActive = stage.status === 'active'
          const isLocked = stage.status === 'locked'
          const isClickable = isComplete || isActive
          const canClick = isClickable && isActive === false

          return (
            <button
              key={stage.number}
              onClick={() => {
                if (canClick && onStageClick) {
                  onStageClick(stage.number)
                }
              }}
              disabled={!canClick}
              className={`w-full flex items-center gap-4 p-3 rounded-lg transition-all duration-200 ${
                canClick
                  ? 'cursor-pointer hover:bg-primary-50'
                  : isActive
                    ? ''
                    : 'cursor-not-allowed'
              }`}
            >
              <div
                className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-200 ${
                  isComplete
                    ? 'bg-green-100 text-green-700'
                    : isActive
                      ? 'bg-gradient-primary text-white shadow-md'
                      : 'bg-neutral-100 text-neutral-500'
                }`}
              >
                {isComplete ? '✓' : isActive ? stage.number : isLocked ? '🔒' : stage.number}
              </div>
              <div className="flex-1 text-left">
                <p
                  className={`font-medium ${isLocked ? 'text-neutral-400' : 'text-neutral-900'}`}
                >
                  Stage {stage.number}: {stage.name}
                </p>
              </div>
              <Badge
                variant={
                  isComplete
                    ? 'success'
                    : isActive
                      ? 'primary'
                      : 'neutral'
                }
                size="sm"
              >
                {isComplete ? 'Complete' : isActive ? 'Active' : 'Locked'}
              </Badge>
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface ApprovalButtonProps {
  onClick: () => void
  disabled?: boolean
  loading?: boolean
  variant?: 'primary' | 'secondary'
  label?: string
}

export function ApprovalButton({
  onClick,
  disabled = false,
  loading = false,
  variant = 'primary',
  label,
}: ApprovalButtonProps) {
  const defaultLabel =
    variant === 'primary' ? 'Continue to Next Stage' : 'Approve & Continue'

  return (
    <Button
      onClick={onClick}
      disabled={disabled || loading}
      isLoading={loading}
      variant={variant === 'primary' ? 'primary' : 'secondary'}
      size="lg"
      fullWidth
    >
      {label || defaultLabel}
    </Button>
  )
}

interface ConfidenceIndicatorProps {
  score: number
  label?: string
  showPercentage?: boolean
}

export function ConfidenceIndicator({
  score,
  label = 'Confidence',
  showPercentage = true,
}: ConfidenceIndicatorProps) {
  const percentage = Math.round(score * 100)
  let variant: 'success' | 'warning' | 'error' = 'error'
  let icon = '❌'

  if (score >= 0.8) {
    variant = 'success'
    icon = '✓'
  } else if (score >= 0.6) {
    variant = 'warning'
    icon = '⚠'
  }

  return (
    <Badge variant={variant} size="md">
      <span>{icon}</span>
      <span>
        {label}
        {showPercentage && `: ${percentage}%`}
      </span>
    </Badge>
  )
}

interface TabsProps {
  tabs: Array<{
    id: string
    label: string
    content: React.ReactNode
    badge?: string
  }>
  defaultTab?: string
}

export function Tabs({ tabs, defaultTab }: TabsProps) {
  const [activeTab, setActiveTab] = React.useState(defaultTab || tabs[0]?.id)

  return (
    <div>
      <div className="border-b border-neutral-200 mb-6">
        <div className="flex gap-6 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-1 py-3 font-semibold border-b-2 transition-all duration-200 flex items-center gap-2 whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {tab.label}
              {tab.badge && (
                <Badge variant="primary" size="sm">
                  {tab.badge}
                </Badge>
              )}
            </button>
          ))}
        </div>
      </div>
      <div>
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={activeTab === tab.id ? 'block animate-fade-in-up' : 'hidden'}
          >
            {tab.content}
          </div>
        ))}
      </div>
    </div>
  )
}
