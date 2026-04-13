'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { apiCall } from '../../lib/api'
import { saveSessionState, getSessionState } from '../../lib/sessionStorage'
import { StageProgressIndicator, LoadingIndicator, ErrorState } from '../../components/UIComponents'
import { ProjectSwitcher } from '../../components/ProjectSwitcher'
import { Section, SectionContainer } from '../../components/Section'
import { Button } from '../../components/Button'
import Stage1 from '../../components/Stage1'
import Stage2 from '../../components/Stage2'
import Stage3 from '../../components/Stage3'
import Stage4 from '../../components/Stage4'
import Stage5 from '../../components/Stage5'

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

export default function ProjectPage() {
  const { id } = useParams()
  const router = useRouter()
  const projectId = parseInt(id as string)

  const [project, setProject] = useState<Project | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [currentStage, setCurrentStage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoading(true)
        const projectData = await apiCall(`/api/projects/${projectId}`)
        setProject(projectData)

        const projectsData = await apiCall('/api/projects')
        setProjects(projectsData)

        const sessionState = getSessionState()
        const savedStage = sessionState.currentStage || projectData.current_stage
        setCurrentStage(savedStage)

        saveSessionState({ currentProjectId: projectId, currentStage: savedStage })
        setError(null)
      } catch (err) {
        console.error('Error fetching data:', err)
        setError('Failed to load project. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    if (projectId) {
      fetchInitialData()
    }
  }, [projectId])

  const handleProjectChange = async (newProjectId: number) => {
    router.push(`/project/${newProjectId}`)
  }

  const goBack = () => {
    const newStage = Math.max(1, currentStage - 1)
    setCurrentStage(newStage)
    saveSessionState({ currentStage: newStage })
  }

  const goToStage = (stageNumber: number) => {
    if (!project) return
    
    // Check if target stage has been approved
    const approvalMap: Record<number, boolean> = {
      1: project.stage1_approved,
      2: project.stage2_approved,
      3: project.stage3_approved,
      4: project.stage4_approved,
      5: project.stage5_approved,
    }
    
    const isStageApproved = approvalMap[stageNumber] || false
    const isStageCurrent = stageNumber === currentStage
    
    // Can navigate to: approved stages or current stage
    if (isStageApproved || isStageCurrent) {
      setCurrentStage(stageNumber)
      saveSessionState({ currentStage: stageNumber })
    }
  }

  const getStageStatus = (stageNum: number): 'complete' | 'active' | 'locked' => {
    if (!project) return 'locked'
    
    // Check if this stage has been approved (completed)
    const approvalMap: Record<number, boolean> = {
      1: project.stage1_approved,
      2: project.stage2_approved,
      3: project.stage3_approved,
      4: project.stage4_approved,
      5: project.stage5_approved,
    }
    
    const isApproved = approvalMap[stageNum] || false
    const isCurrent = stageNum === currentStage
    
    if (isApproved && !isCurrent) return 'complete'
    if (isCurrent) return 'active'
    return 'locked'
  }

  const stageNames = [
    'Transcript Parsing & Analysis',
    'Clarification & Discovery',
    'Statement of Work',
    'Sprint Planning',
    'Jira Integration',
  ]

  const stages = stageNames.map((name, idx) => ({
    number: idx + 1,
    name,
    status: getStageStatus(idx + 1),
  }))

  const renderStage = () => {
    const backProps = currentStage > 1 ? { onBack: goBack } : {}
    switch (currentStage) {
      case 1:
        return (
          <Stage1
            projectId={projectId}
            onApprove={() => {
              const newStage = 2
              setCurrentStage(newStage)
              saveSessionState({ currentStage: newStage })
            }}
            {...backProps}
          />
        )
      case 2:
        return (
          <Stage2
            projectId={projectId}
            onApprove={() => {
              const newStage = 3
              setCurrentStage(newStage)
              saveSessionState({ currentStage: newStage })
            }}
            {...backProps}
          />
        )
      case 3:
        return (
          <Stage3
            projectId={projectId}
            onApprove={() => {
              const newStage = 4
              setCurrentStage(newStage)
              saveSessionState({ currentStage: newStage })
            }}
            {...backProps}
          />
        )
      case 4:
        return (
          <Stage4
            projectId={projectId}
            onApprove={() => {
              const newStage = 5
              setCurrentStage(newStage)
              saveSessionState({ currentStage: newStage })
            }}
            {...backProps}
          />
        )
      case 5:
        return (
          <Stage5
            projectId={projectId}
            onApprove={async () => {
              // Refresh project data to get updated status
              try {
                const updatedProject = await apiCall(`/api/projects/${projectId}`)
                setProject(updatedProject)
                // Move to completion view
                setCurrentStage(6)
                saveSessionState({ currentStage: 6 })
              } catch (err) {
                console.error('Error refreshing project:', err)
                setError('Failed to complete project.')
              }
            }}
            {...backProps}
          />
        )
      default:
        return (
          <div className="text-center py-12">
            <p className="text-lg text-neutral-600">Project completed!</p>
          </div>
        )
    }
  }

  if (loading) {
    return (
      <Section variant="light">
        <SectionContainer>
          <LoadingIndicator message="Loading project..." size="large" />
        </SectionContainer>
      </Section>
    )
  }

  if (!project) {
    return (
      <Section variant="light">
        <SectionContainer>
          <div className="text-center py-16">
            <h2 className="text-2xl font-bold text-neutral-900 mb-4">
              Project Not Found
            </h2>
            <p className="text-neutral-600 mb-8">
              The project you're looking for doesn't exist or has been deleted.
            </p>
            <Button onClick={() => router.push('/')}>
              Back to Dashboard
            </Button>
          </div>
        </SectionContainer>
      </Section>
    )
  }

  return (
    <Section variant="light">
      <SectionContainer maxWidth="2xl">
        {/* Header with Project Info */}
        <div className="mb-8">
          <div className="flex items-start justify-between gap-6 mb-6">
            <div className="flex-1">
              <h1 className="text-4xl md:text-5xl font-extrabold text-neutral-900 mb-2">
                {project.name}
              </h1>
              <p className="text-lg text-neutral-600">
                Work through each stage methodically to build your complete project plan
              </p>
            </div>
            <ProjectSwitcher
              projects={projects}
              currentProjectId={projectId}
              onProjectChange={handleProjectChange}
            />
          </div>
        </div>

        {/* Two-Column Layout: Progress Sidebar + Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Progress Indicator Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24">
              <StageProgressIndicator
                stages={stages}
                currentStage={currentStage}
                onStageClick={goToStage}
              />
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {error && <ErrorState message={error} onRetry={() => setError(null)} />}
            {renderStage()}
          </div>
        </div>
      </SectionContainer>
    </Section>
  )
}