import React from 'react'

interface CardProps {
  children: React.ReactNode
  className?: string
  interactive?: boolean
  href?: string
  onClick?: () => void
}

export function Card({
  children,
  className = '',
  interactive = false,
  href,
  onClick,
}: CardProps) {
  const baseClasses =
    'bg-white rounded-2xl border border-neutral-200 shadow-sm transition-all duration-300'
  const interactiveClasses = interactive
    ? 'hover:border-primary-300 hover:shadow-lg hover:-translate-y-1 cursor-pointer'
    : ''

  const finalClasses = `${baseClasses} ${interactiveClasses} ${className}`

  if (href) {
    return (
      <a href={href} className={finalClasses}>
        {children}
      </a>
    )
  }

  return (
    <div className={finalClasses} onClick={onClick}>
      {children}
    </div>
  )
}

interface CardHeaderProps {
  children: React.ReactNode
  className?: string
}

export function CardHeader({ children, className = '' }: CardHeaderProps) {
  return <div className={`px-6 py-4 border-b border-neutral-200 ${className}`}>{children}</div>
}

interface CardBodyProps {
  children: React.ReactNode
  className?: string
}

export function CardBody({ children, className = '' }: CardBodyProps) {
  return <div className={`px-6 py-4 ${className}`}>{children}</div>
}

interface CardFooterProps {
  children: React.ReactNode
  className?: string
}

export function CardFooter({ children, className = '' }: CardFooterProps) {
  return (
    <div className={`px-6 py-4 border-t border-neutral-200 flex justify-end gap-3 ${className}`}>
      {children}
    </div>
  )
}

export default Card
