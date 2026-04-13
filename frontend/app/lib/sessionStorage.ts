// Session storage utilities for saving and persisting state across page refreshes

const SESSION_KEY = 'meetingIntel_session'

interface SessionState {
  currentProjectId?: number
  currentStage?: number
  stageData?: Record<string, any>
  lastUpdated: number
}

export function saveSessionState(state: Partial<SessionState>) {
  try {
    const existing = getSessionState()
    const newState: SessionState = {
      ...existing,
      ...state,
      lastUpdated: Date.now(),
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(newState))
  } catch (error) {
    console.error('Error saving session state:', error)
  }
}

export function getSessionState(): SessionState {
  try {
    const stored = localStorage.getItem(SESSION_KEY)
    return stored ? JSON.parse(stored) : { lastUpdated: Date.now() }
  } catch (error) {
    console.error('Error reading session state:', error)
    return { lastUpdated: Date.now() }
  }
}

export function clearSessionState() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch (error) {
    console.error('Error clearing session state:', error)
  }
}

export function cacheStageData(projectId: number, stage: number, data: any) {
  try {
    const state = getSessionState()
    if (!state.stageData) {
      state.stageData = {}
    }
    const key = `project_${projectId}_stage_${stage}`
    state.stageData[key] = {
      data,
      timestamp: Date.now(),
    }
    saveSessionState(state)
  } catch (error) {
    console.error('Error caching stage data:', error)
  }
}

export function getCachedStageData(projectId: number, stage: number, maxAge?: number) {
  try {
    const state = getSessionState()
    if (!state.stageData) return null
    
    const key = `project_${projectId}_stage_${stage}`
    const cached = state.stageData[key]
    
    if (!cached) return null
    
    // Check if cache is stale (optional maxAge in milliseconds)
    if (maxAge && Date.now() - cached.timestamp > maxAge) {
      return null
    }
    
    return cached.data
  } catch (error) {
    console.error('Error retrieving cached stage data:', error)
    return null
  }
}
