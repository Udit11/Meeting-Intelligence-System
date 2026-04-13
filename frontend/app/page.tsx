'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { apiCall } from './lib/api'
import { saveSessionState } from './lib/sessionStorage'
import { LoadingIndicator, ErrorState } from './components/UIComponents'
import {
  Section,
  SectionContainer,
  SectionHeader,
  SectionGrid,
} from './components/Section'
import { Card, CardBody, CardFooter } from './components/Card'
import { Button } from './components/Button'
import { Badge } from './components/Badge'

interface Project {
  id: number
  name: string
  current_stage: number
  stage1_approved: boolean
  stage2_approved: boolean
  stage3_approved: boolean
  stage4_approved: boolean
  stage5_approved: boolean
}

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([])
  const [newProjectName, setNewProjectName] = useState('')
  const [transcript, setTranscript] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    fetchProjects()
  }, [])

  const fetchProjects = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await apiCall('/api/projects')
      setProjects(data || [])
    } catch (err) {
      setError('Failed to load projects. Please try again.')
      console.error('Error fetching projects:', err)
    } finally {
      setLoading(false)
    }
  }

  const createProject = async () => {
    if (!newProjectName.trim() || !transcript.trim()) {
      setCreateError('Please enter a project name and transcript.')
      return
    }

    try {
      setCreating(true)
      setCreateError(null)
      const result = await apiCall('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name: newProjectName, transcript }),
      })

      setProjects([...projects, result])
      setNewProjectName('')
      setTranscript('')
      setShowForm(false)

      // Save to session
      saveSessionState({ currentProjectId: result.id, currentStage: 1 })
    } catch (err) {
      setCreateError('Failed to create project. Please try again.')
      console.error('Error creating project:', err)
    } finally {
      setCreating(false)
    }
  }

  const deleteProject = async (projectId: number, projectName: string) => {
    if (
      !confirm(
        `Are you sure you want to delete "${projectName}"? This action cannot be undone.`
      )
    ) {
      return
    }

    try {
      await apiCall(`/api/projects/${projectId}`, { method: 'DELETE' })
      setProjects(projects.filter((p) => p.id !== projectId))
    } catch (err) {
      setError('Failed to delete project. Please try again.')
      console.error('Error deleting project:', err)
    }
  }

  const getStageProgress = (project: Project) => {
    const approvedStages = [
      project.stage1_approved,
      project.stage2_approved,
      project.stage3_approved,
      project.stage4_approved,
      project.stage5_approved,
    ].filter(Boolean).length
    return {
      completed: approvedStages,
      total: 5,
      current: project.current_stage,
    }
  }

  const stageNames = ['Parsing', 'Clarification', 'SOW', 'Sprint', 'Jira']

  if (loading) {
    return (
      <Section variant="light">
        <SectionContainer>
          <LoadingIndicator message="Loading projects..." size="large" />
        </SectionContainer>
      </Section>
    )
  }

  return (
    <>
      {/* Hero Section */}
      <Section variant="gradient">
        <SectionContainer maxWidth="xl">
          <div className="py-8">
            <h1 className="text-5xl md:text-6xl font-extrabold text-white mb-6 leading-tight">
              Meeting Intelligence System
            </h1>
            <p className="text-xl text-white/90 mb-8 max-w-2xl leading-relaxed">
              Transform meeting transcripts and discovery notes into structured,
              actionable implementation plans with AI-powered analysis.
            </p>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => setShowForm(true)}
            >
              Create New Project
            </Button>
          </div>
        </SectionContainer>
      </Section>

      {/* Main Content */}
      <Section variant="light">
        <SectionContainer maxWidth="xl">
          {/* Create Project Section */}
          {showForm && (
            <div className="mb-12 animate-fade-in-up">
              <Card className="border-2 border-primary-300">
                <CardBody className="p-8">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-3xl font-bold text-neutral-900">
                      Create New Project
                    </h2>
                    <button
                      onClick={() => setShowForm(false)}
                      className="text-neutral-500 hover:text-neutral-700 text-2xl leading-none"
                    >
                      ×
                    </button>
                  </div>

                  {createError && (
                    <ErrorState
                      message={createError}
                      onRetry={() => setCreateError(null)}
                    />
                  )}

                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-semibold text-neutral-900 mb-2">
                        Project Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g., E-Commerce Platform Migration"
                        value={newProjectName}
                        onChange={(e) => setNewProjectName(e.target.value)}
                        className="input"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-neutral-900 mb-2">
                        Meeting Transcript
                      </label>
                      <textarea
                        placeholder="Paste your meeting transcript here. The system will analyze it to extract key information, requirements, constraints, and dependencies..."
                        value={transcript}
                        onChange={(e) => setTranscript(e.target.value)}
                        rows={10}
                        className="textarea"
                      />
                      <p className="text-xs text-neutral-600 mt-2">
                        💡 Supports meeting transcripts, discovery notes, and technical discussions
                      </p>
                    </div>

                    <Button
                      onClick={createProject}
                      disabled={
                        creating ||
                        !newProjectName.trim() ||
                        !transcript.trim()
                      }
                      isLoading={creating}
                      fullWidth
                      size="lg"
                    >
                      {creating ? 'Creating Project...' : 'Create Project & Start Analysis'}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            </div>
          )}

          {/* No Projects CTA */}
          {projects.length === 0 && !showForm && (
            <div className="mb-12">
              <Card className="border-2 border-dashed border-neutral-300 bg-neutral-50">
                <CardBody className="p-12 text-center">
                  <div className="mb-4">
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
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                    </div>
                    <h3 className="text-2xl font-bold text-neutral-900 mb-2">
                      No Projects Yet
                    </h3>
                    <p className="text-neutral-700 mb-2">
                      Create your first project to transform a transcript into an implementation plan
                    </p>
                    <p className="text-neutral-600 text-sm">
                      Upload a transcript and we'll automatically extract requirements, constraints,
                      and dependencies for your project
                    </p>
                  </div>
                  {!showForm && (
                    <Button
                      onClick={() => setShowForm(true)}
                      size="lg"
                      className="mt-6"
                    >
                      Create Your First Project
                    </Button>
                  )}
                </CardBody>
              </Card>
            </div>
          )}

          {/* Projects Section */}
          {projects.length > 0 && (
            <div>
              <div className="mb-8">
                <h2 className="text-3xl font-bold text-neutral-900">
                  Your Projects
                </h2>
                <p className="text-neutral-600 mt-2">
                  {projects.length} project{projects.length !== 1 ? 's' : ''}
                </p>
              </div>

              {error && <ErrorState message={error} onRetry={fetchProjects} />}

              <SectionGrid columns={3} gap="lg">
                {projects.map((project) => {
                  const progress = getStageProgress(project)
                  const progressPercent = (progress.completed / progress.total) * 100
                  const isCompleted = progress.completed === progress.total

                  return (
                    <div key={project.id} className="group relative">
                      <Link href={`/project/${project.id}`}>
                        <Card
                          interactive
                          className="h-full flex flex-col hover:shadow-lg"
                        >
                          <CardBody className="p-6 flex-1 flex flex-col">
                            {/* Header */}
                            <div className="mb-4">
                              <h3 className="text-lg font-bold text-neutral-900 line-clamp-2 mb-3">
                                {project.name}
                              </h3>
                              <Badge
                                variant={
                                  isCompleted ? 'success' : 'primary'
                                }
                                size="md"
                              >
                                {isCompleted
                                  ? '✓ Completed'
                                  : `Stage ${progress.current}`}
                              </Badge>
                            </div>

                            {/* Stage Progress */}
                            <div className="mb-6 flex-1">
                              <div className="flex gap-1.5 mb-3">
                                {stageNames.map((stage, idx) => {
                                  const stageNum = idx + 1
                                  const isComplete =
                                    stageNum <= progress.completed
                                  const isCurrent =
                                    stageNum === progress.current

                                  return (
                                    <div
                                      key={idx}
                                      className={`flex-1 h-2 rounded-full transition-all ${
                                        isComplete
                                          ? 'bg-green-500'
                                          : isCurrent
                                            ? 'bg-gradient-primary'
                                            : 'bg-neutral-200'
                                      }`}
                                      title={stage}
                                    />
                                  )
                                })}
                              </div>
                              <div className="flex items-center justify-between">
                                <p className="text-sm font-medium text-neutral-700">
                                  {progress.completed} of {progress.total} stages
                                </p>
                                <p className="text-sm font-bold text-primary-600">
                                  {Math.round(progressPercent)}%
                                </p>
                              </div>
                            </div>

                            {/* CTA */}
                            <Button
                              variant="outline"
                              size="md"
                              fullWidth
                              className="mt-auto"
                            >
                              {isCompleted ? 'View Summary' : 'Continue →'}
                            </Button>
                          </CardBody>
                        </Card>
                      </Link>

                      {/* Delete Button */}
                      <button
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          deleteProject(project.id, project.name)
                        }}
                        className="absolute top-4 right-4 p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                        title="Delete project"
                      >
                        <svg
                          className="w-5 h-5"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </button>
                    </div>
                  )
                })}
              </SectionGrid>
            </div>
          )}
        </SectionContainer>
      </Section>
    </>
  )
}
