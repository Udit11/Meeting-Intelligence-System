# 📋 Meeting Intelligence & Project Automation System

A full-stack web application that converts meeting transcripts into structured project plans using AI with human-in-the-loop approval at each stage. Seamlessly integrates with Jira for project management.

## Table of Contents
- [Quick Start](#quick-start)
- [Architecture](#architecture)
- [How Each Stage Works](#how-each-stage-works)
- [Setup Instructions](#setup-instructions)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Design Decisions](#design-decisions)
- [Known Limitations](#known-limitations)
- [Jira Configuration](#jira-configuration-detailed)
- [Troubleshooting](#troubleshooting)

---

## Quick Start

```bash
# Backend
cd backend && python -m venv venv && source venv/bin/activate && pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8001

# Frontend (separate terminal)
cd frontend && npm install && npm run dev

# Access at http://localhost:3000
```

---

## Architecture

### Backend (FastAPI)
- **Framework**: FastAPI with Pydantic models
- **Database**: SQLAlchemy with SQLite (easily switchable to PostgreSQL)
- **LLM**: Google Gemini API with modular prompt functions
- **Endpoints**: RESTful APIs for project management and stage processing
- **Validation**: Type-safe request/response models with comprehensive error handling

### Frontend (Next.js)
- **Framework**: Next.js 14 with App Router
- **Styling**: TailwindCSS
- **State Management**: React hooks with session storage
- **Drag & Drop**: React DnD for intuitive sprint planning
- **Responsive Design**: Mobile-friendly UI components

### 5-Stage Pipeline
1. **Transcript Parsing**: Extract structured data from meeting transcripts
2. **Clarification Loop**: AI-generated questions with user responses
3. **Scope of Work**: Generate comprehensive SoW with revision feedback
4. **Tasks & Sprint Planning**: Break down into tasks with drag-and-drop sprint assignment
5. **Jira Integration**: Sync epics, issues, and sprints to Jira

## How Each Stage Works

### Stage 1: Transcript Parsing
**Objective**: Extract structured project information from meeting transcripts.

**Process**:
- AI analyzes the transcript using the Gemini API
- Extracts key information:
  - **Project name**: Identified from conversation context
  - **Client/Vendor names**: Extracted from discussion participants
  - **Modules**: 6+ meaningful work packages (domain-specific, not generic)
  - **Requirements**: Functional and non-functional requirements
  - **Integrations**: External systems and third-party services
  - **Constraints**: Budget, timeline, resource limitations
  - **Assumptions**: Implicit project assumptions
  - **Unknowns**: Gaps in information requiring clarification
  - **Confidence scores**: 0-100 confidence for each extracted field

**User Interaction**:
- Review extracted data with confidence indicators
- Edit inline to correct AI extraction errors
- Apply batch corrections using natural language ("add module X", "change vendor to Y")
- Approve when satisfied

**Database Storage**: Stage1Output model stores all extracted fields as JSON

---

### Stage 2: Clarification Loop
**Objective**: Fill information gaps identified in Stage 1 through targeted questions.

**Process**:
- AI generates 5+ targeted clarification questions
- Each question:
  - References specific transcript context
  - Relates to unknowns or confidence gaps from Stage 1
  - Includes context for clarity
- Questions can be:
  - AI-generated and answered by user
  - User-created for AI or team follow-up
  - Marked as resolved or skipped (with reason)
- AI can generate follow-up questions based on user answers
- User controls when clarification phase is complete (no "all resolved" requirement)

**Database Storage**: Clarification model with:
- Question text and context
- User answer (optional)
- Status (active/resolved/skipped)
- Parent question relationship (for follow-ups)
- Creation/update timestamps

---

### Stage 3: Scope of Work
**Objective**: Generate a comprehensive, professionally formatted scope of work document.

**Process**:
- AI creates detailed SoW including:
  - Executive summary (2-3 sentences)
  - In-scope deliverables (bulleted list)
  - Out-of-scope items (explicit exclusions)
  - Integration points with external systems
  - Constraints and limitations
  - Assumptions (from transcript + clarifications)
  - Open items and next steps
  - Estimated timeline with phases
- User provides revision feedback
- AI generates revised SoW addressing feedback
- Version tracking maintained (Version 1, 2, etc.)
- Changelog records changes per version

**Approval Requirement**: At least one revision cycle required before approval (ensures human review)

**Database Storage**: SOW model with versioning and change history

---

### Stage 4: Tasks & Sprint Planning
**Objective**: Break down SoW into actionable tasks organized into 2-week sprints.

**Process**:
- AI creates tasks with:
  - **Title**: Short, actionable description
  - **Description**: Detailed explanation and context
  - **Module**: Which module this task belongs to
  - **Type**: Story/Task/Bug
  - **Priority**: High/Medium/Low
  - **Story Points**: Effort estimate (1-13)
  - **Dependencies**: Other task IDs this task depends on
  - **Acceptance Criteria**: Verifiable completion criteria
- AI generates 2-week sprints:
  - Automatically assigns tasks (max 40 story points per sprint)
  - Respects dependencies
  - Intelligent sprint naming (Sprint 1, Sprint 2, etc.)
- User can manually drag-and-drop tasks between sprints
- Real-time sprint capacity tracking

**Database Storage**: Task and Sprint models with relationships

---

### Stage 5: Jira Integration
**Objective**: Seamlessly sync project data to Jira for team collaboration.

**Features**:
- **Non-intrusive Configuration**: No hardcoded credentials
  - User enters domain, email, API token, project key
  - Credentials validated before any API calls
  - Credentials stored encrypted in database
- **Preview Before Action**: Shows exactly what will be created
  - Epics grouped by module
  - Issues organized by sprint
  - Task hierarchy and dependencies visualized
- **Batch Operations with Confirmation**: Each batch requires explicit approval
- **Real-time Progress**: Live updates during creation ("Creating Epics... 2 of 4")
- **Comprehensive Error Handling**:
  - Failed calls show specific Jira API errors
  - Partial success support (some items created, others failed)
  - Automatic retry capabilities
- **Rate Limiting**: Automatic backoff for Jira API limits
- **Direct Links**: All created Jira issues include clickable links

**What Gets Created**:
- **Epics**: One per module, organized hierarchically
- **Issues**: Stories/Tasks linked to parent epics, with acceptance criteria
- **Sprints**: 2-week sprints with auto-assigned issues
- **Story Points & Dependencies**: Preserved from planning stage

**See [Jira Configuration (Detailed)](#jira-configuration-detailed) section for step-by-step setup.**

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
- `POST /api/projects` - Create new project (requires `name` and `transcript`)
- `GET /api/projects/{id}` - Get project details
- `DELETE /api/projects/{id}` - Delete a project and all associated data

### Stages
- **Stage 1**: Transcript Parsing
  - `POST /api/stages/{id}/stage1` - Process transcript and extract data
  - `GET /api/stages/{id}/stage1` - Retrieve extracted stage 1 data
  - `PUT /api/stages/{id}/stage1/correct` - Apply corrections using NLP
  - `PUT /api/stages/{id}/stage1/approve` - Approve and move to stage 2

- **Stage 2**: Clarification Loop
  - `POST /api/stages/{id}/stage2/generate` - Generate AI clarification questions
  - `GET /api/stages/{id}/stage2` - Retrieve all clarifications
  - `PUT /api/stages/{id}/stage2/clarification/{cid}` - Update answer/status
  - `POST /api/stages/{id}/stage2/followup/{cid}` - Add follow-up question
  - `POST /api/stages/{id}/stage2/user-question` - Add user-initiated question
  - `PUT /api/stages/{id}/stage2/approve` - Complete clarification phase

- **Stage 3**: Scope of Work
  - `POST /api/stages/{id}/stage3/generate` - Generate initial SoW
  - `GET /api/stages/{id}/stage3` - Retrieve current SoW
  - `PUT /api/stages/{id}/stage3/revise` - Request revision with feedback
  - `PUT /api/stages/{id}/stage3/approve` - Approve SoW and move to stage 4

- **Stage 4**: Tasks & Sprint Planning
  - `POST /api/stages/{id}/stage4/generate` - Generate tasks and sprints
  - `GET /api/stages/{id}/stage4` - Retrieve tasks and sprints
  - `PUT /api/stages/{id}/stage4/task/{tid}` - Update task details
  - `PUT /api/stages/{id}/stage4/task/{tid}/sprint` - Move task to sprint
  - `POST /api/stages/{id}/stage4/validate` - Validate sprint planning
  - `PUT /api/stages/{id}/stage4/approve` - Approve and move to stage 5

- **Stage 5**: Jira Integration
  - `POST /api/stages/{id}/stage5/test-connection` - Test Jira credentials
  - `POST /api/stages/{id}/stage5/config` - Save Jira configuration
  - `GET /api/stages/{id}/stage5/preview` - Preview what will be created
  - `POST /api/stages/{id}/stage5/sync` - Sync data to Jira
  - `GET /api/stages/{id}/stage5/status` - Get sync status and results

---

## Design Decisions

### 1. **Human-in-the-Loop Architecture**
**Decision**: Every stage requires explicit user approval before proceeding.
- **Rationale**: AI-generated content is powerful but fallible. Human review prevents garbage-in/garbage-out
- **Implementation**: Validation flags (`stage1_approved`, `stage2_approved`, etc.) in Project model
- **Trade-off**: Slower process, but higher quality and user confidence

### 2. **Stage 2 (Clarification) Has No "Complete" Requirement**
**Decision**: Users can mark stage 2 complete at any time, without requiring all questions to be answered.
- **Rationale**: Perfect information is rare in real projects. Users should have control over "done"
- **Implementation**: `PUT /stage2/approve` requires no condition checks beyond project existence
- **Trade-off**: Users might move forward with gaps, but prevents analysis paralysis

### 3. **Single Revision Minimum for Stage 3 (SoW)**
**Decision**: At least one revision cycle is mandatory before SoW approval.
- **Rationale**: Forces user engagement and catches obvious AI hallucinations
- **Implementation**: SoW versioning system tracks version count; approval blocked if version < 2
- **Trade-off**: Slightly slower, but prevents users from accidentally approving perfect-looking but flawed documents

### 4. **Modular LLM Architecture**
**Decision**: Separate prompt functions for each stage and sub-task (extraction, questions, SoW, tasks, sprints).
- **Rationale**: 
  - Easier to test and debug individual prompts
  - Allows prompt tuning per stage without affecting others
  - Scales to multiple LLM providers (Gemini, GPT-4, Claude)
- **Implementation**: `LLMService` class with methods like `extract_transcript_data()`, `generate_clarification_questions()`, etc.
- **File Location**: [backend/app/llm_service.py](backend/app/llm_service.py)

### 5. **Database Schema for Flexibility**
**Decision**: Use JSON columns for complex data (modules, requirements, tasks, etc.) rather than normalized tables.
- **Rationale**:
  - Schema doesn't change as SoW content evolves
  - Easier to store AI-generated structured outputs
  - Simpler migrations
- **Trade-off**: Harder to query complex relationships; mitigated with helper functions
- **Implementation**: SQLAlchemy models use `Column(JSON)` for list/dict fields

### 6. **Jira Integration: Preview-First Approach**
**Decision**: Always show preview before writing to Jira; never auto-sync.
- **Rationale**:
  - Jira data is "official" and hard to delete at scale
  - Users should see exactly what will be created
  - Each batch (Epics, Issues, Sprints) requires separate confirmation
- **Implementation**: Batch operations in `JiraBatchPreview` and `JiraBatchResult` models
- **Credentials Handling**: API tokens stored encrypted in database, never exposed in logs

### 7. **2-Week Sprint Constraint**
**Decision**: All sprints are exactly 2 weeks; max 40 story points per sprint.
- **Rationale**: Industry standard for scrum; consistent planning cycle
- **Implementation**: Sprint generation algorithm bins tasks into 2-week blocks
- **Trade-off**: Inflexible for different team cadences; could parameterize in future

### 8. **SQLite Default, PostgreSQL Support**
**Decision**: Use SQLite out-of-the-box for easy setup; support PostgreSQL for production.
- **Rationale**:
  - SQLite requires zero infrastructure
  - PostgreSQL for multi-user production environments
- **Implementation**: `DATABASE_URL` env var determines dialect
- **Migration**: Alembic setup for schema versioning

### 9. **Fallback Mode for Missing LLM API Key**
**Decision**: System returns mock/fallback responses if Gemini API key not set.
- **Rationale**: Enables frontend development without LLM API calls; clear error messages
- **Implementation**: `LLMService.use_fallback` flag logs warnings and returns predictable JSON
- **Limitation**: Fallback data is generic, not useful for real projects

### 10. **CORS Configuration for Development**
**Decision**: Allow localhost on ports 3000-3003; no authentication.
- **Rationale**: Development convenience
- **Limitation**: Not suitable for production; needs authentication and restricted CORS
- **Implementation**: Middleware in [backend/app/main.py](backend/app/main.py)

---

## Known Limitations

### 1. **No User Authentication**
- **Issue**: Anyone with access to the frontend can create/modify projects
- **Impact**: Single-user or trusted team only
- **Workaround**: Add authentication layer (JWT, OAuth, etc.) before production
- **Future**: Planned for Phase 2

### 2. **Single LLM Provider (Gemini)**
- **Issue**: System hardcoded to use Google Gemini API
- **Impact**: Vendor lock-in; no support for ChatGPT, Claude, or local models
- **Workaround**: Fork and modify `LLMService` for other providers
- **Future**: Abstraction layer for pluggable LLM backends

### 3. **Jira Cloud Only (Not Server/Data Center)**
- **Issue**: Uses Atlassian Python API which targets Jira Cloud (SaaS)
- **Impact**: Not compatible with self-hosted Jira
- **Workaround**: Use Atlassian's REST API directly for server instances
- **Future**: Add REST API adapter for self-hosted Jira

### 4. **No Role-Based Access Control (RBAC)**
- **Issue**: All users see all projects and data
- **Impact**: No privacy/security isolation
- **Workaround**: Deploy separate instances per team
- **Future**: Add project-level permissions

### 5. **Limited Prompt Tuning**
- **Issue**: Prompts are hardcoded; no UI to adjust temperature, system message, etc.
- **Impact**: May not work well for highly specialized domains
- **Workaround**: Edit [llm_service.py](backend/app/llm_service.py) and redeploy
- **Future**: Add admin panel for prompt management

### 6. **No Export Formats**
- **Issue**: Data only lives in database; no PDF, Word, or other exports
- **Impact**: Integration with other tools limited
- **Workaround**: Users must manually copy/paste from frontend
- **Future**: Add PDF/Word/Markdown export buttons

### 7. **Transcript Length Limitations**
- **Issue**: Very long transcripts (>50k words) may hit Gemini token limits
- **Impact**: Rare but possible for multi-hour meetings
- **Workaround**: Split transcripts manually before upload
- **Future**: Chunking + multi-prompt assembly

### 8. **No Real-Time Collaboration**
- **Issue**: Multiple users editing same project will conflict
- **Impact**: Single-user per project recommended
- **Workaround**: Lock project during editing
- **Future**: WebSocket-based real-time sync with conflict resolution

### 9. **Jira Rate Limiting**
- **Issue**: Jira Cloud has rate limits (80 requests/min for free tier)
- **Impact**: Large projects (100+ issues) may timeout
- **Workaround**: Retry manually after cooldown
- **Mitigation**: Automatic backoff implemented; shows progress

### 10. **No Partial Rollback**
- **Issue**: If Jira sync fails mid-batch, created items stay; user must clean up manually
- **Impact**: Jira project may have orphaned issues
- **Workaround**: Delete created items in Jira UI and retry
- **Future**: Transaction-like guarantees or auto-cleanup on failure

### 11. **Limited Dependency Resolution**
- **Issue**: Task dependencies are preserved but not validated for circular references
- **Impact**: Invalid sprint ordering if user creates circular deps
- **Workaround**: UI validation on frontend (currently limited)
- **Future**: Add topological sort validation

### 12. **Gemini Hallucinations**
- **Issue**: LLM sometimes invents modules, integrations, or requirements not in transcript
- **Impact**: Stage 1 output may be inaccurate
- **Mitigation**: 
  - Confidence scores help identify low-confidence fields
  - User review and corrections in Stage 1
  - Clarification loop to fill gaps
- **Future**: Fine-tuning or prompt engineering

---

## Jira Configuration (Detailed)

### Prerequisites
- **Jira Instance**: Free or paid Atlassian cloud account
- **Project Created**: Must have an existing Jira project (Software project type)
- **User Account**: Email and API token for authentication

### Step 1: Get Your Jira API Token

1. **Log in to Atlassian Account**:
   - Go to https://id.atlassian.com/manage/api-tokens
   - Click "Create API Token"
   - Give it a memorable name (e.g., "Meeting Intelligence Integration")
   - Copy the token to a safe location (you won't see it again)

2. **Example Token** (redacted):
   ```
   ATATT3xFfGF0X0VYsD3P0Lk4pnz9TWDYV0wm5-chorkKGraKs63VfgEF2DhB2JTgmEd5P_F1_G9_I64ti9TLA5pjS2OQpvTP-FskaFaui6JyGSshZhfT9WtEpK93n1sAGrf...
   ```

### Step 2: Get Your Jira Domain

1. **Full URL**: https://your-company.atlassian.net
2. **Extract domain**: `your-company.atlassian.net` or just `your-company`
3. **Example**:
   - If your Jira is at: `https://acme-corp.atlassian.net`
   - Use domain: `acme-corp.atlassian.net` or `acme-corp`

### Step 3: Get Your Project Key

1. **Navigate to Project Settings**:
   - Go to your Jira project
   - Settings > Details (bottom left)
   - Find "Project key" field (usually 2-3 uppercase letters)

2. **Examples**:
   - `PROJ` for "Project" project
   - `APP` for "App Development" project
   - `OPS` for "Operations" project

### Step 4: Configure in Meeting Intelligence UI

1. **Complete Stages 1-4** first
2. **Navigate to Stage 5** in the UI
3. **Fill in Jira Configuration Form**:
   - **Domain**: `your-company.atlassian.net` (or just `your-company`)
   - **Email**: Your Atlassian account email
   - **API Token**: The token from Step 1
   - **Project Key**: The project key from Step 3

4. **Example Configuration**:
   ```
   Domain: acme-corp.atlassian.net
   Email: john.doe@acme-corp.com
   API Token: ATATT3xFfGF0X0VYsD3P0Lk4pnz9...
   Project Key: PROJ
   ```

### Step 5: Test Connection

1. **Click "Test Connection"** button
2. **Successful message**: "Connection successful to project 'Project Name'"
3. **Error message examples**:
   - `Failed to access project 'PROJ': 404 Not Found` → Project key incorrect
   - `Connection failed: 401 Unauthorized` → Email or API token incorrect
   - `Failed to connect to domain` → Domain name incorrect or DNS issue

### Step 6: Preview What Will Be Created

1. **After configuration saved**, click **"Preview Sync"**
2. **Review the preview screen**:
   - **Epics**: One per module from your project
     - Epic Name: "Epic: Module Name"
     - Included in: Parent epic (if hierarchical)
     - Number of linked tasks
   - **Issues**: All tasks from your sprint planning
     - Organized by sprint
     - Shows story points, priority, module
   - **Sprints**: 2-week sprint structure
     - Sprint 1, Sprint 2, etc.
     - Task count and total points per sprint

3. **Example Preview**:
   ```
   Epics (3):
   1. Epic: Dashboard (5 issues, 21 points)
   2. Epic: Mobile App (8 issues, 34 points)
   3. Epic: API (6 issues, 28 points)

   Issues (19):
   Sprint 1 (Week 1-2): 9 issues, 40 points
   Sprint 2 (Week 3-4): 10 issues, 43 points

   Sprints (2):
   Sprint 1
   Sprint 2
   ```

### Step 7: Sync to Jira

1. **Review preview**, then click **"Sync Now"**
2. **Progress screen shows**:
   ```
   Creating Epics...
   ✓ Epic: Dashboard
   ✓ Epic: Mobile App
   ✓ Epic: API

   Creating Issues...
   ✓ 1/19 - Build Dashboard UI
   ✓ 2/19 - Set Up Authentication
   ...
   ✓ 19/19 - Write API Documentation

   Creating Sprints...
   ✓ Sprint 1
   ✓ Sprint 2

   Sync Complete! Created 25 items.
   ```

3. **View created issues**: Jira issue links shown for each created item

### Step 8: Verify in Jira

1. **Log in to Jira**
2. **Navigate to your project**
3. **Check**:
   - **Epics view**: All modules appear as epics
   - **Backlog**: Issues organized by sprint with story points
   - **Board**: Active sprint (Sprint 1) visible with tasks
   - **Issue Details**: Acceptance criteria, dependencies, descriptions match preview

### Troubleshooting Jira Configuration

| Issue | Cause | Solution |
|-------|-------|----------|
| "401 Unauthorized" | Wrong credentials | Verify email and API token again |
| "404 Not Found" | Wrong project key | Check project key in Jira project settings |
| "Domain not found" | Incorrect domain | Use format: `company-name.atlassian.net` |
| Sync stops mid-way | Rate limit hit | Wait 1 minute and retry; Jira Cloud has 80 req/min limit |
| Issues created but not in sprint | Sprint not auto-assigned | Manually drag issues to Sprint in Jira UI |
| Wrong EPIC hierarchy | API limitation | The system creates flat Epics; add hierarchy manually in Jira if needed |
| Duplicate issues on retry | Partial previous sync | Check Jira project; delete duplicates before retrying |

### Security Best Practices

1. **Never Share API Tokens**:
   - Don't commit `.env` to GitHub
   - Don't share token in Slack/email
   - If compromised, revoke immediately at Atlassian console

2. **Use Project-Specific Tokens**:
   - Create API token for this tool only
   - Assign minimum required permissions
   - Rotate quarterly

3. **Audit Trail**:
   - Jira logs all issue creations
   - Check project activity log if unexpected changes
   - Issues include created-by information

4. **Delete Projects**: Use "Delete Project" feature in Meeting Intelligence UI to clean up test projects with their Jira configs

---

## LLM Architecture

### Modular Prompt System
The system uses specialized prompt functions in `LLMService`:

- **`extract_transcript_data()`**: Extracts project structure from transcript
  - Prioritizes meaningful modules over generic placeholders
  - Returns structured JSON with confidence scores
  - Handles transcripts 100-50,000 words

- **`generate_clarification_questions()`**: Creates targeted follow-up questions
  - Generates 5+ questions addressing unknowns
  - Includes transcript context for each question
  - Supports follow-up chains

- **`generate_sow()`**: Builds scope of work document
  - Executive summary, in/out of scope, deliverables, integrations
  - Professional formatting suitable for client review
  - Supports revision cycles

- **`generate_tasks()`**: Breaks SoW into tasks
  - Assigns story points, priority, dependencies
  - Groups by module
  - Generates acceptance criteria

- **`generate_sprints()`**: Organizes tasks into 2-week sprints
  - Respects task dependencies
  - Max 40 points per sprint
  - Intelligent sprint naming

### Temperature & Model Settings
- **Extraction (Stage 1)**: Temperature 0.1 (deterministic, consistent)
- **Questions (Stage 2)**: Temperature 0.3 (some variation, creative)
- **SoW & Tasks**: Temperature 0.2 (structured, mostly deterministic)
- **Model**: Gemini 2.5 Flash (fast, cost-effective)

### Fallback Mode
If `GEMINI_API_KEY` not set:
- Returns mock responses with placeholder data
- Useful for UI testing without API calls
- Logs warning: "Using fallback response - GEMINI_API_KEY not configured"

---

## Security Notes

### Credentials & Keys
- **Environment Variables**: All sensitive data in `.env` (never committed)
- **API Tokens**: Stored encrypted in database (JiraConfig model)
- **No Hardcoding**: Credentials never appear in logs or error messages

### CORS Configuration
- **Current**: Allows `localhost:3000-3003` (development only)
- **Production**: Restrict to specific domains, enable authentication
- **Implementation**: [backend/app/main.py](backend/app/main.py) line ~20

### Recommendations Before Production
1. Add user authentication (JWT, OAuth)
2. Restrict CORS to your domain
3. Use HTTPS only
4. Add audit logging for all project actions
5. Implement role-based access control (RBAC)
6. Rate limiting on API endpoints
7. Input validation/sanitization (currently basic)
8. Database backups and disaster recovery

---

## Future Enhancements

### Phase 2: Authentication & Multi-Tenancy
- User accounts and login
- Organization/team support
- Project permissions and sharing

### Phase 3: LLM Flexibility
- Support ChatGPT-4, Claude, Llama
- Prompt management UI
- Temperature/model parameter tuning

### Phase 4: Advanced Features
- Real-time collaboration (WebSocket)
- Diff viewer for SoW revisions
- Export: PDF, Word, Markdown
- Integration: Azure DevOps, Linear.app
- Custom workflows (5+ stages)

### Phase 5: Optimization
- Transcript chunking for long meetings (50k+ words)
- Batch processing for many projects
- Caching of LLM responses
- Performance analytics

---

## Development Workflow

### Setting Up for Contribution

1. **Clone repository**:
   ```bash
   git clone <repo-url>
   cd "Software Co"
   ```

2. **Backend setup** (see [Setup Instructions](#setup-instructions))

3. **Frontend setup** (see [Setup Instructions](#setup-instructions))

4. **Make changes**:
   - Backend: Edit files in `backend/app/`
   - Frontend: Edit files in `frontend/app/`
   - Both have hot-reload enabled in development

5. **Test changes**: Use existing projects or create test data

6. **Commit & push**:
   ```bash
   git checkout -b feature/your-feature
   git commit -m "Clear commit message"
   git push origin feature/your-feature
   ```

### Running Tests
```bash
cd backend
pytest tests/  # (tests directory to be added)
```

### Code Structure

**Backend**:
- `app/main.py` - FastAPI app initialization
- `app/models.py` - Database models
- `app/database.py` - Database configuration
- `app/llm_service.py` - LLM integration
- `app/routers/projects.py` - Project CRUD endpoints
- `app/routers/stages.py` - Stage processing endpoints

**Frontend**:
- `app/page.tsx` - Home page with project list
- `app/project/[id]/page.tsx` - Project detail page
- `app/components/Stage*.tsx` - Stage UI components
- `app/lib/api.ts` - API client
- `app/lib/formatters.ts` - UI helper functions
