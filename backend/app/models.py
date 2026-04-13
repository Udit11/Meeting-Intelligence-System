from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.ext.declarative import declarative_base
from app.database import Base
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

# SQLAlchemy Models

class Project(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    transcript = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    current_stage = Column(Integer, default=1)
    stage1_approved = Column(Boolean, default=False)
    stage2_approved = Column(Boolean, default=False)
    stage3_approved = Column(Boolean, default=False)
    stage4_approved = Column(Boolean, default=False)
    stage5_approved = Column(Boolean, default=False)

    # Relationships
    stage1_output = relationship("Stage1Output", back_populates="project", uselist=False)
    clarifications = relationship("Clarification", back_populates="project")
    sow = relationship("SOW", back_populates="project", uselist=False)
    tasks = relationship("Task", back_populates="project")
    sprints = relationship("Sprint", back_populates="project")
    jira_config = relationship("JiraConfig", back_populates="project", uselist=False)

class Stage1Output(Base):
    __tablename__ = "stage1_outputs"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    project_name = Column(String)
    client_name = Column(String)
    vendor_name = Column(String)
    modules = Column(JSON)  # List of dicts
    requirements = Column(JSON)
    integrations = Column(JSON)
    constraints = Column(JSON)
    assumptions = Column(JSON)
    unknowns = Column(JSON)
    confidence_scores = Column(JSON)

    project = relationship("Project", back_populates="stage1_output")

class Clarification(Base):
    __tablename__ = "clarifications"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    question = Column(Text)
    answer = Column(Text, nullable=True)
    resolved = Column(Boolean, default=False)
    context = Column(Text)
    status = Column(String, default="active")  # active, resolved, skipped
    skip_reason = Column(Text, nullable=True)
    parent_question_id = Column(Integer, ForeignKey("clarifications.id"), nullable=True)
    is_user_question = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = relationship("Project", back_populates="clarifications")
    parent_question = relationship("Clarification", remote_side=[id])
    child_questions = relationship("Clarification", back_populates="parent_question")

class SOW(Base):
    __tablename__ = "sows"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    executive_summary = Column(Text)
    in_scope = Column(JSON)
    out_of_scope = Column(JSON)
    deliverables = Column(JSON)
    integrations = Column(JSON)
    constraints = Column(JSON)
    assumptions = Column(JSON)
    open_items = Column(JSON)
    timeline = Column(JSON)
    version = Column(Integer, default=1)
    feedback = Column(Text, nullable=True)
    changelog = Column(JSON, default=list)  # List of changes per version
    approved = Column(Boolean, default=False)

    project = relationship("Project", back_populates="sow")

class Task(Base):
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    title = Column(String)
    description = Column(Text)
    module = Column(String)
    task_type = Column(String)  # Story/Task/Epic
    priority = Column(String)
    story_points = Column(Integer)
    dependencies = Column(JSON)
    acceptance_criteria = Column(JSON)
    sprint_id = Column(Integer, ForeignKey("sprints.id"), nullable=True)

    project = relationship("Project", back_populates="tasks")
    sprint = relationship("Sprint", back_populates="tasks")

class Sprint(Base):
    __tablename__ = "sprints"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    name = Column(String)
    start_date = Column(DateTime)
    end_date = Column(DateTime)
    story_points = Column(Integer, default=0)

    project = relationship("Project", back_populates="sprints")
    tasks = relationship("Task", back_populates="sprint")

class JiraConfig(Base):
    __tablename__ = "jira_configs"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    domain = Column(String)
    email = Column(String)
    api_token = Column(String)
    project_key = Column(String)

    project = relationship("Project", back_populates="jira_config")

# Pydantic Models

class ProjectCreate(BaseModel):
    name: str
    transcript: str

class ProjectResponse(BaseModel):
    id: int
    name: str
    current_stage: int
    stage1_approved: bool
    stage2_approved: bool
    stage3_approved: bool
    stage4_approved: bool
    stage5_approved: bool

class Module(BaseModel):
    name: str
    description: str
    priority: str
    deadline: Optional[str]

class Requirement(BaseModel):
    description: str
    module: str
    type: str

class Stage1OutputCreate(BaseModel):
    project_name: str
    client_name: str
    vendor_name: str
    modules: List[Module]
    requirements: List[Requirement]
    integrations: List[str]
    constraints: List[str]
    assumptions: List[str]
    unknowns: List[str]
    confidence_scores: dict

class ClarificationCreate(BaseModel):
    question: str
    context: str
    parent_question_id: Optional[int] = None
    is_user_question: bool = False

class ClarificationUpdate(BaseModel):
    answer: Optional[str] = None
    resolved: bool = False
    status: Optional[str] = None  # active, resolved, skipped
    skip_reason: Optional[str] = None

class SOWCreate(BaseModel):
    executive_summary: str
    in_scope: List[str]
    out_of_scope: List[str]
    deliverables: List[dict]
    integrations: List[dict]
    constraints: List[str]
    assumptions: List[str]
    open_items: List[str]
    timeline: dict

class TaskCreate(BaseModel):
    title: str
    description: str
    module: str
    task_type: str
    priority: str
    story_points: int
    dependencies: List[int]
    acceptance_criteria: List[str]

class SprintCreate(BaseModel):
    name: str
    start_date: datetime
    end_date: datetime

class JiraConfigCreate(BaseModel):
    domain: str
    email: str
    api_token: str
    project_key: str

# Jira Integration Models
class JiraConnectionTest(BaseModel):
    success: bool
    message: str
    project_name: Optional[str] = None

class JiraEpicPreview(BaseModel):
    module: str
    epic_name: str
    epic_description: str

class JiraIssuePreview(BaseModel):
    title: str
    description: str
    issue_type: str
    epic_key: Optional[str] = None
    story_points: Optional[int] = None
    acceptance_criteria: List[str]

class JiraSprintPreview(BaseModel):
    name: str
    start_date: str
    end_date: str
    issues: List[str]  # Issue titles

class JiraBatchPreview(BaseModel):
    epics: List[JiraEpicPreview]
    issues: List[JiraIssuePreview]
    sprints: List[JiraSprintPreview]

class JiraCreationResult(BaseModel):
    success: bool
    jira_key: Optional[str] = None
    jira_url: Optional[str] = None
    error: Optional[str] = None

class JiraBatchResult(BaseModel):
    batch_type: str  # "epics", "issues", "sprints"
    total_items: int
    successful: int
    failed: int
    results: List[JiraCreationResult]

class JiraSyncSummary(BaseModel):
    total_epics: int
    total_issues: int
    total_sprints: int
    created_epics: List[dict]  # {key, url, module}
    created_issues: List[dict]  # {key, url, title}
    created_sprints: List[dict]  # {id, name, issues_count}