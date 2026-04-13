'use client'

import { useState, useEffect } from 'react'
import { apiCall } from '../lib/api'
import { DndProvider, useDrag, useDrop } from 'react-dnd'
import { HTML5Backend } from 'react-dnd-html5-backend'

interface Task {
  id: number
  title: string
  description: string
  module: string
  task_type: string
  priority: string
  story_points: number
  dependencies: string[]
  acceptance_criteria: string[]
  sprint_id: number | null
}

interface Sprint {
  id: number
  name: string
  start_date: string
  end_date: string
  story_points: number
}

interface ValidationResult {
  valid: boolean
  violations: Array<{
    type: string
    task?: string
    dependency?: string
    sprint?: string
    points?: number
    message: string
  }>
}

interface Props {
  projectId: number
  onApprove: () => void
  onBack?: () => void
}

function TaskCard({ task, onMove, onClick }: { task: Task; onMove: (taskId: number, sprintId: number | null) => void; onClick: (task: Task) => void }) {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'task',
    item: { id: task.id },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  }))

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'High': return 'bg-red-100 text-red-800'
      case 'Medium': return 'bg-yellow-100 text-yellow-800'
      case 'Low': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <div
      ref={drag as any}
      onClick={() => onClick(task)}
      className={`bg-white border border-gray-200 p-3 rounded-lg mb-2 cursor-pointer hover:shadow-md transition-shadow ${isDragging ? 'opacity-50' : ''}`}
    >
      <div className="flex justify-between items-start mb-2">
        <h4 className="font-medium text-sm">{task.title}</h4>
        <span className={`text-xs px-2 py-1 rounded-full ${getPriorityColor(task.priority)}`}>
          {task.priority}
        </span>
      </div>
      <p className="text-xs text-gray-600 mb-2 line-clamp-2">{task.description}</p>
      <div className="flex justify-between items-center text-xs">
        <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded">
          {task.story_points} pts
        </span>
        <span className="text-gray-500">{task.module}</span>
      </div>
      {task.dependencies && task.dependencies.length > 0 && (
        <div className="mt-2 text-xs text-gray-500">
          Dependencies: {task.dependencies.length}
        </div>
      )}
    </div>
  )
}

function SprintColumn({ sprint, tasks, onMove, onTaskClick }: { sprint: Sprint; tasks: Task[]; onMove: (taskId: number, sprintId: number | null) => void; onTaskClick: (task: Task) => void }) {
  const [{ isOver }, drop] = useDrop(() => ({
    accept: 'task',
    drop: (item: { id: number }) => onMove(item.id, sprint.id),
    collect: (monitor) => ({
      isOver: monitor.isOver(),
    }),
  }))

  const totalPoints = tasks.reduce((sum, task) => sum + task.story_points, 0)
  const isOverCapacity = totalPoints > 40

  return (
    <div
      ref={drop as any}
      className={`bg-gray-50 border-2 border-dashed p-4 rounded-lg min-h-96 ${isOver ? 'border-blue-400 bg-blue-50' : 'border-gray-300'} ${isOverCapacity ? 'border-red-400 bg-red-50' : ''}`}
    >
      <div className="mb-4">
        <h3 className="font-semibold text-lg">{sprint.name}</h3>
        <p className="text-sm text-gray-600">
          {new Date(sprint.start_date).toLocaleDateString()} - {new Date(sprint.end_date).toLocaleDateString()}
        </p>
        <div className={`text-sm font-medium ${isOverCapacity ? 'text-red-600' : 'text-gray-700'}`}>
          {totalPoints}/40 points {isOverCapacity && '(Over capacity!)'}
        </div>
      </div>
      <div className="space-y-2">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} onMove={onMove} onClick={onTaskClick} />
        ))}
      </div>
    </div>
  )
}

function Backlog({ tasks, onMove, onTaskClick }: { tasks: Task[]; onMove: (taskId: number, sprintId: number | null) => void; onTaskClick: (task: Task) => void }) {
  const [{ isOver }, drop] = useDrop(() => ({
    accept: 'task',
    drop: (item: { id: number }) => onMove(item.id, null),
    collect: (monitor) => ({
      isOver: monitor.isOver(),
    }),
  }))

  return (
    <div
      ref={drop as any}
      className={`bg-gray-50 border-2 border-dashed border-gray-300 p-4 rounded-lg min-h-96 ${isOver ? 'border-blue-400 bg-blue-50' : ''}`}
    >
      <h3 className="font-semibold text-lg mb-4">Backlog</h3>
      <div className="space-y-2">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} onMove={onMove} onClick={onTaskClick} />
        ))}
      </div>
    </div>
  )
}

function TaskDetailsModal({ task, onClose }: { task: Task | null; onClose: () => void }) {
  if (!task) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-96 overflow-y-auto">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xl font-bold">{task.title}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">×</button>
        </div>
        
        <div className="space-y-4">
          <div>
            <span className="font-medium">Type:</span> {task.task_type}
          </div>
          <div>
            <span className="font-medium">Module:</span> {task.module}
          </div>
          <div>
            <span className="font-medium">Priority:</span> {task.priority}
          </div>
          <div>
            <span className="font-medium">Story Points:</span> {task.story_points}
          </div>
          <div>
            <span className="font-medium">Description:</span>
            <p className="mt-1 text-gray-700">{task.description}</p>
          </div>
          
          {Array.isArray(task.dependencies) && task.dependencies.length > 0 && (
            <div>
              <span className="font-medium">Dependencies:</span>
              <ul className="mt-1 list-disc list-inside">
                {task.dependencies.map((dep, index) => (
                  <li key={index} className="text-gray-700">{String(dep)}</li>
                ))}
              </ul>
            </div>
          )}
          
          {Array.isArray(task.acceptance_criteria) && task.acceptance_criteria.length > 0 && (
            <div>
              <span className="font-medium">Acceptance Criteria:</span>
              <ul className="mt-1 list-disc list-inside">
                {task.acceptance_criteria.map((criteria, index) => (
                  <li key={index} className="text-gray-700">{String(criteria)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Stage4({ projectId, onApprove, onBack }: Props) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [sprints, setSprints] = useState<Sprint[]>([])
  const [loading, setLoading] = useState(false)
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board')
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [validation, setValidation] = useState<ValidationResult | null>(null)

  useEffect(() => {
    fetchTasksAndSprints()
  }, [])

  const fetchTasksAndSprints = async () => {
    try {
      const tasksData = await apiCall(`/api/stages/${projectId}/stage4/tasks`)
      const sprintsData = await apiCall(`/api/stages/${projectId}/stage4/sprints`)
      setTasks(tasksData)
      setSprints(sprintsData)
      if (tasksData.length > 0) {
        validatePlanning()
      }
    } catch (error) {
      console.error('Error fetching tasks and sprints:', error)
    }
  }

  const generateTasksAndSprints = async () => {
    setLoading(true)
    try {
      await apiCall(`/api/stages/${projectId}/stage4/generate`, { method: 'POST' })
      fetchTasksAndSprints()
    } catch (error) {
      console.error('Error generating tasks and sprints:', error)
    }
    setLoading(false)
  }

  const moveTask = async (taskId: number, sprintId: number | null) => {
    try {
      // Update local state immediately for responsive UI
      setTasks(tasks.map(task => task.id === taskId ? { ...task, sprint_id: sprintId } : task))
      
      // Call API to persist the change
      const url = sprintId 
        ? `/api/stages/${projectId}/stage4/tasks/${taskId}/move?sprint_id=${sprintId}`
        : `/api/stages/${projectId}/stage4/tasks/${taskId}/move`
      await apiCall(url, { method: 'PUT' })
      
      // Re-validate after move
      setTimeout(validatePlanning, 100)
    } catch (error) {
      console.error('Error moving task:', error)
      // Revert local state on error
      fetchTasksAndSprints()
    }
  }

  const validatePlanning = async () => {
    try {
      const result = await apiCall(`/api/stages/${projectId}/stage4/validation`)
      setValidation(result)
    } catch (error) {
      console.error('Error validating planning:', error)
    }
  }

  const approveStage4 = async () => {
    if (validation && !validation.valid) {
      alert('Please fix all validation issues before approving.')
      return
    }
    
    try {
      await apiCall(`/api/stages/${projectId}/stage4/approve`, { method: 'PUT' })
      onApprove()
    } catch (error) {
      console.error('Error approving stage 4:', error)
    }
  }

  const backlogTasks = tasks.filter(task => task.sprint_id === null)

  const renderBoardView = () => (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-6">
      <Backlog tasks={backlogTasks} onMove={moveTask} onTaskClick={setSelectedTask} />
      {sprints.map((sprint) => (
        <SprintColumn
          key={sprint.id}
          sprint={sprint}
          tasks={tasks.filter(task => task.sprint_id === sprint.id)}
          onMove={moveTask}
          onTaskClick={setSelectedTask}
        />
      ))}
    </div>
  )

  const renderTableView = () => (
    <div className="overflow-x-auto mb-6">
      <table className="min-w-full bg-white border border-gray-200">
        <thead>
          <tr className="bg-gray-50">
            <th className="px-4 py-2 text-left">Task</th>
            <th className="px-4 py-2 text-left">Type</th>
            <th className="px-4 py-2 text-left">Module</th>
            <th className="px-4 py-2 text-left">Priority</th>
            <th className="px-4 py-2 text-left">Points</th>
            <th className="px-4 py-2 text-left">Sprint</th>
            <th className="px-4 py-2 text-left">Dependencies</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const sprint = sprints.find(s => s.id === task.sprint_id)
            return (
              <tr key={task.id} className="border-t hover:bg-gray-50 cursor-pointer" onClick={() => setSelectedTask(task)}>
                <td className="px-4 py-2">{task.title}</td>
                <td className="px-4 py-2">{task.task_type}</td>
                <td className="px-4 py-2">{task.module}</td>
                <td className="px-4 py-2">
                  <span className={`px-2 py-1 rounded text-xs ${
                    task.priority === 'High' ? 'bg-red-100 text-red-800' :
                    task.priority === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-green-100 text-green-800'
                  }`}>
                    {task.priority}
                  </span>
                </td>
                <td className="px-4 py-2">{task.story_points}</td>
                <td className="px-4 py-2">{sprint?.name || 'Backlog'}</td>
                <td className="px-4 py-2">{task.dependencies?.length || 0}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="bg-white rounded-2xl shadow-sm p-6">
        <h2 className="text-2xl font-bold mb-6">Stage 4: Tasks & Sprint Planning</h2>
        
        {tasks.length === 0 && (
          <div className="text-center py-12">
            <button
              onClick={generateTasksAndSprints}
              disabled={loading}
              className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 text-lg font-medium"
            >
              {loading ? 'Generating Tasks & Sprints...' : 'Generate Tasks & Sprints from SoW'}
            </button>
            <p className="mt-4 text-gray-600">
              This will analyze your approved Scope of Work and create actionable tasks with sprint planning.
            </p>
          </div>
        )}

        {tasks.length > 0 && (
          <>
            {/* View Toggle */}
            <div className="flex justify-between items-center mb-6">
              <div className="flex space-x-2">
                <button
                  onClick={() => setViewMode('board')}
                  className={`px-4 py-2 rounded ${viewMode === 'board' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'}`}
                >
                  Board View
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`px-4 py-2 rounded ${viewMode === 'table' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'}`}
                >
                  Table View
                </button>
              </div>
              
              <button
                onClick={validatePlanning}
                className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              >
                Validate Planning
              </button>
            </div>

            {/* Validation Results */}
            {validation && (
              <div className={`mb-6 p-4 rounded-lg ${validation.valid ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                <h3 className={`font-medium ${validation.valid ? 'text-green-800' : 'text-red-800'}`}>
                  {validation.valid ? '✓ Planning is valid' : '⚠ Validation issues found'}
                </h3>
                {validation.violations.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {validation.violations.map((violation, index) => (
                      <li key={index} className="text-sm text-red-700">• {violation.message}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Tasks Display */}
            {viewMode === 'board' ? renderBoardView() : renderTableView()}
          </>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-4">
            {onBack && (
              <button
                onClick={onBack}
                className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300"
              >
                Back
              </button>
            )}
          </div>
          
          {tasks.length > 0 && (
            <button
              onClick={approveStage4}
              disabled={validation ? !validation.valid : false}
              className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Approve & Proceed to Jira Integration
            </button>
          )}
        </div>

        {/* Task Details Modal */}
        <TaskDetailsModal task={selectedTask} onClose={() => setSelectedTask(null)} />
      </div>
    </DndProvider>
  )
}