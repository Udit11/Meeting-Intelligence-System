import React from 'react'

type SectionVariant = 'light' | 'dark' | 'gradient' | 'gray'

interface SectionProps {
  children: React.ReactNode
  variant?: SectionVariant
  className?: string
  id?: string
}

export function Section({
  children,
  variant = 'light',
  className = '',
  id,
}: SectionProps) {
  const baseClasses = 'py-16 px-4 md:px-8 lg:px-12'

  const variants = {
    light: 'bg-white text-neutral-900',
    dark: 'bg-neutral-900 text-white',
    gradient: 'bg-gradient-primary text-white',
    gray: 'bg-neutral-50 text-neutral-900',
  }

  return (
    <section
      id={id}
      className={`${baseClasses} ${variants[variant]} ${className}`}
    >
      {children}
    </section>
  )
}

interface SectionContainerProps {
  children: React.ReactNode
  maxWidth?: 'md' | 'lg' | 'xl' | '2xl'
  className?: string
}

export function SectionContainer({
  children,
  maxWidth = 'lg',
  className = '',
}: SectionContainerProps) {
  const widths = {
    md: 'max-w-3xl',
    lg: 'max-w-4xl',
    xl: 'max-w-5xl',
    '2xl': 'max-w-6xl',
  }

  return (
    <div className={`${widths[maxWidth]} mx-auto ${className}`}>
      {children}
    </div>
  )
}

interface SectionHeaderProps {
  title: string
  description?: string
  subtitle?: string
  align?: 'left' | 'center' | 'right'
  className?: string
}

export function SectionHeader({
  title,
  description,
  subtitle,
  align = 'left',
  className = '',
}: SectionHeaderProps) {
  const alignClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
  }

  return (
    <div className={`mb-12 ${alignClasses[align]} ${className}`}>
      {subtitle && (
        <p className="text-sm font-semibold text-primary-600 uppercase tracking-widest mb-2">
          {subtitle}
        </p>
      )}
      <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
        {title}
      </h2>
      {description && (
        <p className="text-lg text-neutral-600 max-w-2xl mx-auto">
          {description}
        </p>
      )}
    </div>
  )
}

interface SectionGridProps {
  children: React.ReactNode
  columns?: 1 | 2 | 3 | 4
  gap?: 'sm' | 'md' | 'lg'
  className?: string
}

export function SectionGrid({
  children,
  columns = 3,
  gap = 'md',
  className = '',
}: SectionGridProps) {
  const gridCols = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4',
  }

  const gaps = {
    sm: 'gap-4',
    md: 'gap-6',
    lg: 'gap-8',
  }

  return (
    <div className={`grid ${gridCols[columns]} ${gaps[gap]} ${className}`}>
      {children}
    </div>
  )
}

export default Section
