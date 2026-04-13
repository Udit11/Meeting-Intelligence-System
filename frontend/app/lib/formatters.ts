// Utilities for formatting AI output in readable, structured ways

export interface FormattedModule {
  name: string
  description: string
  priority: 'High' | 'Medium' | 'Low'
  deadline?: string
}

export interface FormattedRequirement {
  description: string
  module: string
  type: string
}

export function formatJSON(data: any, indent: number = 2): string {
  try {
    return JSON.stringify(data, null, indent)
  } catch {
    return String(data)
  }
}

export function formatModules(modules: any[]): FormattedModule[] {
  if (!Array.isArray(modules)) return []
  return modules.map((m: any) => ({
    name: m.name || 'Unnamed',
    description: m.description || 'No description',
    priority: m.priority || 'Medium',
    deadline: m.deadline,
  }))
}

export function formatRequirements(requirements: any[]): FormattedRequirement[] {
  if (!Array.isArray(requirements)) return []
  return requirements.map((r: any) => ({
    description: r.description || 'No description',
    module: r.module || 'Unspecified',
    type: r.type || 'Functional',
  }))
}

export function formatConfidenceScore(score: number): {
  percentage: number
  level: 'High' | 'Medium' | 'Low'
  icon: string
  color: string
} {
  const percentage = Math.round(score * 100)
  let level: 'High' | 'Medium' | 'Low' = 'Low'
  let icon = '❌'
  let color = 'text-red-600'

  if (score >= 0.8) {
    level = 'High'
    icon = '✓'
    color = 'text-green-600'
  } else if (score >= 0.6) {
    level = 'Medium'
    icon = '⚠'
    color = 'text-yellow-600'
  }

  return { percentage, level, icon, color }
}

export function formatList(items: any[]): string[] {
  if (!Array.isArray(items)) return []
  return items.map((item) => {
    if (typeof item === 'string') return item
    if (typeof item === 'object' && item.description) return item.description
    return String(item)
  })
}

export function formatSOWSummary(sow: any) {
  return {
    executiveSummary: sow.executive_summary || '',
    inScope: formatList(sow.in_scope || []),
    outOfScope: formatList(sow.out_of_scope || []),
    deliverables: formatList(sow.deliverables || []),
    constraints: formatList(sow.constraints || []),
    assumptions: formatList(sow.assumptions || []),
    openItems: formatList(sow.open_items || []),
    timeline: sow.timeline || {},
  }
}

export function truncateText(text: string, maxLength: number = 150): string {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength) + '...'
}
