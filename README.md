# Meeting Intelligence & Project Automation System

A full-stack web application that converts meeting transcripts into structured project plans with human-in-the-loop approval at each stage.

## Architecture Overview

### Backend (FastAPI)
- **Framework**: FastAPI with Pydantic models
- **Database**: SQLAlchemy with SQLite (easily switchable to PostgreSQL)
- **LLM**: Google Gemini API with modular prompt functions
- **Endpoints**: RESTful APIs for project management and stage processing

### Frontend (Next.js)
- **Framework**: Next.js 14 with App Router
- **Styling**: TailwindCSS
- **State Management**: React hooks
- **Drag & Drop**: React DnD for sprint planning

### Stages Pipeline
1. **Transcript Parsing**: Extract structured data from meeting transcripts
2. **Clarification Loop**: AI-generated questions with user responses
3. **Scope of Work**: Generate comprehensive SoW with revision feedback
4. **Tasks & Sprint Planning**: Break down into tasks with drag-and-drop sprint assignment
5. **Jira Integration**: Sync epics, issues, and sprints to Jira

## How Each Stage Works

### Stage 1: Transcript Parsing
- AI analyzes the transcript using modular prompts
- Extracts: project name, client/vendor, modules, requirements, integrations, constraints, assumptions, unknowns
- Displays with confidence scores
- User can edit inline and approve

### Stage 2: Clarification Loop
- AI generates 5+ targeted questions based on transcript and extracted data
- Questions reference specific transcript context
- User answers and marks as resolved
- AI can follow up; user controls when done

### Stage 3: Scope of Work
- Generates executive summary, in/out of scope, deliverables, integrations, constraints, assumptions, timeline
- User provides feedback for revision
- Requires at least one revision before approval

### Stage 4: Tasks & Sprint Planning
- Breaks SoW into tasks with title, description, module, type, priority, story points, dependencies, acceptance criteria
- Creates 2-week sprints (max 40 points)
- Drag-and-drop interface for task assignment
- Intelligent sprint naming

### Stage 5: Jira Integration
- **Free Jira Setup**: Works with Atlassian free tier (atlassian.com/software/jira)
- **Secure Configuration**: User enters domain, email, API token, project key (never hardcoded)
- **Connection Testing**: Validates credentials before any writes
- **Batch Preview**: Shows exactly what will be created (Epics → Issues → Sprints)
- **User Confirmation**: Each batch requires explicit approval before creation
- **Live Progress**: Real-time updates during creation ("Creating Epics... 2 of 4")
- **Comprehensive Error Handling**: Failed calls show specific errors with retry options
- **Rate Limiting**: Automatic backoff for API limits with user notification
- **Partial Failure Support**: Shows successful vs failed items separately
- **Direct Links**: Every created Jira issue includes clickable links
- **What Gets Created**:
  - Epic for each module (organized by module)
  - Issues (Stories/Tasks) linked to parent epics
  - Sprints with issues automatically assigned
  - Story points, acceptance criteria, and dependencies preserved

## Setup Instructions

### Prerequisites
- Python 3.8+
- Node.js 18+
- Google Gemini API key (get from [Google AI Studio](https://makersuite.google.com/app/apikey))
- Git

### Step 1: Clone and Navigate
```bash
cd Software\ Co
```

### Step 2: Backend Setup

#### 2.1 Create Python Virtual Environment
```bash
# Windows
cd backend
py -3.12 -m venv venv
venv\Scripts\activate

# macOS/Linux
cd backend
python3.12 -m venv venv
source venv/bin/activate
```

#### 2.2 Install Python Dependencies
```bash
pip install -r requirements.txt
```

#### 2.3 Configure Environment Variables
Create or update `.env` file in the `backend/` directory:
```
DATABASE_URL=sqlite:///./meeting_intelligence.db
GEMINI_API_KEY=your_api_key_here
JIRA_API=your_jira_token_here  # Optional, only needed for Jira integration
```

Get your Gemini API key from [Google AI Studio](https://makersuite.google.com/app/apikey).

**Note**: If `GEMINI_API_KEY` is not set, the system will use fallback mode with mock data.

### Step 3: Frontend Setup

#### 3.1 Install Node Dependencies
```bash
# From the root directory (Software Co/)
cd frontend
npm install
```

#### 3.2 Build or Run in Development Mode
Development mode with hot reload:
```bash
npm run dev
```

Production build:
```bash
npm run build
npm run start
```

### Database
- **SQLite** (default): Used out-of-the-box for easy setup. Database file: `meeting_intelligence.db`
- **PostgreSQL**: To use PostgreSQL instead, update `DATABASE_URL` in `.env`:
  ```
  DATABASE_URL=postgresql://user:password@localhost/meeting_intelligence
  ```

## Running the Application

### From Project Root (`d:\Software Co` or equivalent)

#### Terminal 1: Start Backend
```bash
cd backend
# Activate virtual environment (if not already active)
venv\Scripts\activate  # Windows
# or
source venv/bin/activate  # macOS/Linux

# Start FastAPI server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

Expected output:
```
INFO:     Uvicorn running on http://127.0.0.1:8001
INFO:     Application startup complete
```

#### Terminal 2: Start Frontend
```bash
cd frontend
npm run dev
```

Expected output:
```
> meeting-intelligence@0.1.0 dev
> next dev

  ▲ Next.js 14.0.0
  - Local:        http://localhost:3000
  - Environments: .env.local

✓ Ready in 2.5s
```

### Access the Application
Once both servers are running, open your browser and navigate to:
```
http://localhost:3000
```

The frontend will automatically connect to the backend at `http://127.0.0.1:8001`.

### Troubleshooting

**Frontend can't connect to backend:**
- Ensure backend is running on port 8001
- Check that `http://127.0.0.1:8001` is accessible
- Clear browser cache and try again

**Database errors:**
- Ensure the `backend/` directory has write permissions
- Delete `meeting_intelligence.db` to reset the database
- Check `DATABASE_URL` in `.env` is correct

**Port conflicts:**
- Backend: Change port 8001 in the `uvicorn` command (e.g., `--port 8002`)
- Frontend: Set `PORT=3001` environment variable before running `npm run dev`

**Missing dependencies:**
- Backend: Re-run `pip install -r requirements.txt`
- Frontend: Re-run `npm install` and clear cache: `npm cache clean --force`

## API Endpoints

### Projects
- `GET /api/projects` - List all projects
- `POST /api/projects` - Create new project
- `GET /api/projects/{id}` - Get project details

### Stages
- `POST /api/stages/{id}/stage1` - Process transcript
- `GET /api/stages/{id}/stage1` - Get stage 1 output
- `PUT /api/stages/{id}/stage1/approve` - Approve stage 1
- Similar endpoints for stages 2-5

## LLM Architecture

Modular prompt functions:
- `extraction`: Structured data extraction from transcript
- `classification`: Categorize requirements and modules
- `question_generation`: Create clarification questions
- `sow_generation`: Build scope of work document
- `task_breakdown`: Create tasks from SoW
- `sprint_allocation`: Assign tasks to sprints

## Security Notes
- API keys stored in environment variables
- No authentication implemented (add as needed)
- CORS configured for localhost development

## Future Enhancements
- Add user authentication
- Support multiple LLM providers
- Add real-time collaboration
- Implement diff viewer for SoW revisions
- Add export functionality (PDF, etc.)