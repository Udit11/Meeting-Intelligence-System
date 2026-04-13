// Shared types between frontend and backend

export interface Project {
  id: number
  name: string
  current_stage: number
  stage1_approved: boolean
  stage2_approved: boolean
  stage3_approved: boolean
  stage4_approved: boolean
  stage5_approved: boolean
}

export interface Module {
  name: string
  description: string
  priority: string
  deadline?: string
}

export interface Requirement {
  description: string
  module: string
  type: string
}

export interface Stage1Output {
  project_name: string
  client_name: string
  vendor_name: string
  modules: Module[]
  requirements: Requirement[]
  integrations: string[]
  constraints: string[]
  assumptions: string[]
  unknowns: string[]
  confidence_scores: Record<string, number>
}

export interface Clarification {
  id: number
  question: string
  answer: string | null
  resolved: boolean
  context: string
  status: string
  skip_reason?: string | null
  parent_question_id?: number | null
  is_user_question: boolean
  created_at: string
  updated_at: string
}

export interface SOW {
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

export interface Task {
  id: number
  title: string
  description: string
  module: string
  task_type: string
  priority: string
  story_points: number
  dependencies: number[]
  acceptance_criteria: string[]
  sprint_id: number | null
}

export interface Sprint {
  id: number
  name: string
  start_date: string
  end_date: string
  story_points: number
}

export interface JiraConfig {
  domain: string
  email: string
  api_token: string
  project_key: string
}

export interface JiraConnectionTest {
  success: boolean
  message: string
  project_name?: string
}

export interface JiraEpicPreview {
  module: string
  epic_name: string
  epic_description: string
}

export interface JiraIssuePreview {
  title: string
  description: string
  issue_type: string
  epic_key?: string
  story_points?: number
  acceptance_criteria: string[]
}

export interface JiraSprintPreview {
  name: string
  start_date: string
  end_date: string
  issues: string[]
}

export interface JiraBatchPreview {
  epics: JiraEpicPreview[]
  issues: JiraIssuePreview[]
  sprints: JiraSprintPreview[]
}

export interface JiraCreationResult {
  success: boolean
  jira_key?: string
  jira_url?: string
  error?: string
}

export interface JiraBatchResult {
  batch_type: string
  total_items: number
  successful: number
  failed: number
  results: JiraCreationResult[]
}

export interface JiraSyncSummary {
  total_epics: number
  total_issues: number
  total_sprints: number
  created_epics: Array<{key: string, url: string, module: string}>
  created_issues: Array<{key: string, url: string, title: string}>
  created_sprints: Array<{id: string, name: string, issues_count: number}>
}