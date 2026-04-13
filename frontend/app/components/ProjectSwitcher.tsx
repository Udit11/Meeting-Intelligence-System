import React, { useState } from 'react'

interface Project {
  id: number
  name: string
  current_stage: number
}

interface ProjectSwitcherProps {
  projects: Project[]
  currentProjectId: number
  onProjectChange: (projectId: number) => void
  onCreateNew?: () => void
}

export function ProjectSwitcher({
  projects,
  currentProjectId,
  onProjectChange,
  onCreateNew,
}: ProjectSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false)
  const currentProject = projects.find((p) => p.id === currentProjectId)

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg border border-gray-300 transition-colors"
      >
        <span className="text-sm font-medium text-gray-700">
          {currentProject?.name || 'Select Project'}
        </span>
        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-semibold">
          Stage {currentProject?.current_stage}
        </span>
        <span className="text-gray-500">{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="absolute top-full mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
          <div className="border-b border-gray-200">
            <div className="p-3">
              <p className="text-xs text-gray-500 font-semibold uppercase">Your Projects</p>
            </div>
            <div className="max-h-64 overflow-y-auto">
              {projects.length === 0 ? (
                <div className="p-4 text-center text-gray-500 text-sm">
                  No projects yet. Create one to get started.
                </div>
              ) : (
                projects.map((project) => (
                  <button
                    key={project.id}
                    onClick={() => {
                      onProjectChange(project.id)
                      setIsOpen(false)
                    }}
                    className={`w-full text-left px-4 py-3 border-b border-gray-100 hover:bg-blue-50 transition-colors flex items-center justify-between ${
                      project.id === currentProjectId ? 'bg-blue-50 border-l-4 border-l-blue-600' : ''
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{project.name}</p>
                      <p className="text-xs text-gray-500">
                        {project.current_stage === 5 ? 'Completed' : `Stage ${project.current_stage} of 5`}
                      </p>
                    </div>
                    {project.id === currentProjectId && (
                      <span className="ml-2 text-blue-600 font-bold">✓</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          {onCreateNew && (
            <button
              onClick={() => {
                onCreateNew()
                setIsOpen(false)
              }}
              className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors flex items-center gap-2 text-blue-600 font-medium"
            >
              <span className="text-lg">+</span> Create New Project
            </button>
          )}
        </div>
      )}

      {isOpen && <div onClick={() => setIsOpen(false)} className="fixed inset-0 z-40" />}
    </div>
  )
}
