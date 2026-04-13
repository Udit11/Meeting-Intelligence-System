from fastapi import APIRouter, Depends, HTTPException, Response, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app.models import (
    Project, Stage1Output, Stage1OutputCreate, Clarification, ClarificationCreate, ClarificationUpdate,
    SOW, SOWCreate, Task, TaskCreate, Sprint, SprintCreate, JiraConfig, JiraConfigCreate,
    JiraConnectionTest, JiraEpicPreview, JiraIssuePreview, JiraSprintPreview, JiraCreationResult,
    JiraBatchPreview, JiraBatchResult, JiraSyncSummary
)
from app.llm_service import llm_service
from typing import List, Optional
import json
import time
from atlassian import Jira
from datetime import datetime
import json
import logging
import requests

logger = logging.getLogger(__name__)
router = APIRouter()

# Stage 1: Transcript Parsing
@router.post("/{project_id}/stage1")
def process_stage1(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        logger.info(f"Processing stage 1 for project {project_id}")
        extracted = llm_service.extract_transcript_data(project.transcript)
        
        # Validate extracted data has required fields
        required_fields = ['project_name', 'client_name', 'vendor_name', 'modules', 'requirements', 
                          'integrations', 'constraints', 'assumptions', 'unknowns', 'confidence_scores']
        missing_fields = [f for f in required_fields if f not in extracted]
        
        if missing_fields:
            logger.error(f"Missing fields in extracted data: {missing_fields}")
            raise HTTPException(status_code=500, detail=f"LLM extraction failed - missing fields: {missing_fields}")
        
        stage1_output = Stage1Output(
            project_id=project_id,
            project_name=extracted.get('project_name', 'Unknown'),
            client_name=extracted.get('client_name', 'Unknown'),
            vendor_name=extracted.get('vendor_name', 'Unknown'),
            modules=json.dumps(extracted.get('modules', [])),
            requirements=json.dumps(extracted.get('requirements', [])),
            integrations=json.dumps(extracted.get('integrations', [])),
            constraints=json.dumps(extracted.get('constraints', [])),
            assumptions=json.dumps(extracted.get('assumptions', [])),
            unknowns=json.dumps(extracted.get('unknowns', [])),
            confidence_scores=json.dumps(extracted.get('confidence_scores', {}))
        )
        db.add(stage1_output)
        db.commit()
        logger.info(f"Stage 1 processed successfully for project {project_id}")
        return {"message": "Stage 1 processed"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error processing stage 1: {e}")
        raise HTTPException(status_code=500, detail=f"Error processing stage 1: {str(e)}")

@router.get("/{project_id}/stage1")
def get_stage1(project_id: int, db: Session = Depends(get_db)):
    try:
        output = db.query(Stage1Output).filter(Stage1Output.project_id == project_id).first()
        if not output:
            raise HTTPException(status_code=404, detail="Stage 1 not processed")
        stage1_data = {
            "project_name": output.project_name,
            "client_name": output.client_name,
            "vendor_name": output.vendor_name,
            "modules": json.loads(output.modules),
            "requirements": json.loads(output.requirements),
            "integrations": json.loads(output.integrations),
            "constraints": json.loads(output.constraints),
            "assumptions": json.loads(output.assumptions),
            "unknowns": json.loads(output.unknowns),
            "confidence_scores": json.loads(output.confidence_scores)
        }
        return llm_service._normalize_confidence_scores(stage1_data)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error retrieving stage 1: {e}")
        raise HTTPException(status_code=500, detail=f"Error retrieving stage 1: {str(e)}")

class CorrectionRequest(BaseModel):
    correction: str

@router.put("/{project_id}/stage1/correct")
def correct_stage1(project_id: int, correction: CorrectionRequest, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        stage1 = db.query(Stage1Output).filter(Stage1Output.project_id == project_id).first()
        if not stage1:
            raise HTTPException(status_code=400, detail="Stage 1 not processed yet")
        
        logger.info(f"Applying correction to project {project_id}: {correction.correction}")
        
        # Get current stage1 data
        current_data = {
            "project_name": stage1.project_name,
            "client_name": stage1.client_name,
            "vendor_name": stage1.vendor_name,
            "modules": json.loads(stage1.modules),
            "requirements": json.loads(stage1.requirements),
            "integrations": json.loads(stage1.integrations),
            "constraints": json.loads(stage1.constraints),
            "assumptions": json.loads(stage1.assumptions),
            "unknowns": json.loads(stage1.unknowns),
            "confidence_scores": json.loads(stage1.confidence_scores)
        }
        
        # Apply correction using LLM
        corrected_data = llm_service.apply_correction(project.transcript, current_data, correction.correction)
        
        if not corrected_data:
            raise HTTPException(status_code=500, detail="Correction failed - no response from LLM")
        
        # Update the database with corrected data
        stage1.project_name = corrected_data.get('project_name', stage1.project_name)
        stage1.client_name = corrected_data.get('client_name', stage1.client_name)
        stage1.vendor_name = corrected_data.get('vendor_name', stage1.vendor_name)
        stage1.modules = json.dumps(corrected_data.get('modules', json.loads(stage1.modules)))
        stage1.requirements = json.dumps(corrected_data.get('requirements', json.loads(stage1.requirements)))
        stage1.integrations = json.dumps(corrected_data.get('integrations', json.loads(stage1.integrations)))
        stage1.constraints = json.dumps(corrected_data.get('constraints', json.loads(stage1.constraints)))
        stage1.assumptions = json.dumps(corrected_data.get('assumptions', json.loads(stage1.assumptions)))
        stage1.unknowns = json.dumps(corrected_data.get('unknowns', json.loads(stage1.unknowns)))
        stage1.confidence_scores = json.dumps(corrected_data.get('confidence_scores', json.loads(stage1.confidence_scores)))
        
        db.commit()
        logger.info(f"Correction applied successfully to project {project_id}")
        return {"message": "Correction applied successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error applying correction: {e}")
        raise HTTPException(status_code=500, detail=f"Error applying correction: {str(e)}")

@router.put("/{project_id}/stage1/approve")
def approve_stage1(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        project.stage1_approved = True
        project.current_stage = 2
        db.commit()
        logger.info(f"Stage 1 approved for project {project_id}")
        return {"message": "Stage 1 approved"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error approving stage 1: {e}")
        raise HTTPException(status_code=500, detail=f"Error approving stage 1: {str(e)}")

# Stage 2: Clarification Loop
@router.post("/{project_id}/stage2/generate")
def generate_clarifications(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        stage1 = db.query(Stage1Output).filter(Stage1Output.project_id == project_id).first()
        if not stage1:
            raise HTTPException(status_code=400, detail="Stage 1 not completed")
        
        logger.info(f"Generating clarification questions for project {project_id}")
        extracted = get_stage1(project_id, db)
        questions = llm_service.generate_clarification_questions(project.transcript, extracted)
        
        for q in questions:
            if 'question' not in q or 'context' not in q:
                logger.warning(f"Skipping malformed question: {q}")
                continue
            clarification = Clarification(
                project_id=project_id,
                question=q['question'],
                context=q['context']
            )
            db.add(clarification)
        db.commit()
        logger.info(f"Generated {len(questions)} clarification questions for project {project_id}")
        return {"message": "Clarifications generated"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error generating clarifications: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating clarifications: {str(e)}")

@router.get("/{project_id}/stage2")
def get_clarifications(project_id: int, db: Session = Depends(get_db)):
    try:
        clarifications = db.query(Clarification).filter(Clarification.project_id == project_id).all()
        return clarifications
    except Exception as e:
        logger.exception(f"Error retrieving clarifications: {e}")
        raise HTTPException(status_code=500, detail=f"Error retrieving clarifications: {str(e)}")

@router.put("/{project_id}/stage2/clarification/{clarification_id}")
def update_clarification(project_id: int, clarification_id: int, update: ClarificationUpdate, db: Session = Depends(get_db)):
    try:
        clarification = db.query(Clarification).filter(Clarification.id == clarification_id, Clarification.project_id == project_id).first()
        if not clarification:
            raise HTTPException(status_code=404, detail="Clarification not found")
        
        if update.answer is not None:
            clarification.answer = update.answer
        if update.status:
            clarification.status = update.status
            if update.status == "skipped" and update.skip_reason:
                clarification.skip_reason = update.skip_reason
                clarification.resolved = True  # Skipped questions are considered resolved
            elif update.status == "resolved":
                clarification.resolved = True
            elif update.status == "active":
                clarification.resolved = False
        
        clarification.resolved = update.resolved
        db.commit()
        logger.info(f"Updated clarification {clarification_id} for project {project_id}")
        return clarification
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error updating clarification: {e}")
        raise HTTPException(status_code=500, detail=f"Error updating clarification: {str(e)}")

@router.post("/{project_id}/stage2/followup/{clarification_id}")
def add_followup_question(project_id: int, clarification_id: int, followup: ClarificationCreate, db: Session = Depends(get_db)):
    try:
        parent = db.query(Clarification).filter(Clarification.id == clarification_id, Clarification.project_id == project_id).first()
        if not parent:
            raise HTTPException(status_code=404, detail="Parent clarification not found")
        
        new_question = Clarification(
            project_id=project_id,
            question=followup.question,
            context=followup.context,
            parent_question_id=clarification_id,
            is_user_question=followup.is_user_question
        )
        db.add(new_question)
        db.commit()
        db.refresh(new_question)
        logger.info(f"Added followup question {new_question.id} for clarification {clarification_id}")
        return new_question
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error adding followup question: {e}")
        raise HTTPException(status_code=500, detail=f"Error adding followup question: {str(e)}")

@router.post("/{project_id}/stage2/user-question")
def add_user_question(project_id: int, question: ClarificationCreate, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        new_question = Clarification(
            project_id=project_id,
            question=question.question,
            context=question.context,
            is_user_question=True
        )
        db.add(new_question)
        db.commit()
        db.refresh(new_question)
        logger.info(f"Added user question {new_question.id} for project {project_id}")
        return new_question
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error adding user question: {e}")
        raise HTTPException(status_code=500, detail=f"Error adding user question: {str(e)}")

@router.put("/{project_id}/stage2/approve")
def approve_stage2(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        # User controls when to move on - no requirement for all questions to be resolved
        project.stage2_approved = True
        project.current_stage = 3
        db.commit()
        logger.info(f"Stage 2 approved for project {project_id} - user initiated progression")
        return {"message": "Stage 2 approved - proceeding to Stage 3"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error approving stage 2: {e}")
        raise HTTPException(status_code=500, detail=f"Error approving stage 2: {str(e)}")

# Stage 3: SoW
@router.post("/{project_id}/stage3/generate")
def generate_sow(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        stage1 = db.query(Stage1Output).filter(Stage1Output.project_id == project_id).first()
        if not stage1 or not project.stage2_approved:
            raise HTTPException(status_code=400, detail="Stages 1 and 2 must be completed")
        
        logger.info(f"Generating SOW for project {project_id}")
        stage1_data = get_stage1(project_id, db)
        clarifications = db.query(Clarification).filter(Clarification.project_id == project_id).all()
        clarification_dict = {c.question: c.answer for c in clarifications if c.answer}
        
        sow_content = llm_service.generate_sow(stage1_data, clarification_dict)
        
        if not sow_content or 'executive_summary' not in sow_content or 'deliverables' not in sow_content:
            logger.warning(f"SOW response missing required fields: {sow_content}")
            raise HTTPException(status_code=500, detail="LLM SOW generation failed - missing required fields")
        
        sow = SOW(
            project_id=project_id,
            executive_summary=sow_content.get('executive_summary', ''),
            in_scope=json.dumps(sow_content.get('in_scope', [])),
            out_of_scope=json.dumps(sow_content.get('out_of_scope', [])),
            deliverables=json.dumps(sow_content.get('deliverables', [])),
            integrations=json.dumps(sow_content.get('integrations', [])),
            constraints=json.dumps(sow_content.get('constraints', [])),
            assumptions=json.dumps(sow_content.get('assumptions', [])),
            open_items=json.dumps(sow_content.get('open_items', [])),
            timeline=json.dumps(sow_content.get('timeline', []))
        )
        db.add(sow)
        db.commit()
        logger.info(f"Generated SOW for project {project_id}")
        return {"message": "SoW generated"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error generating SOW: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating SOW: {str(e)}")

@router.get("/{project_id}/stage3")
def get_sow(project_id: int, db: Session = Depends(get_db)):
    try:
        sow = db.query(SOW).filter(SOW.project_id == project_id).first()
        if not sow:
            raise HTTPException(status_code=404, detail="SoW not generated")
        return {
            "executive_summary": sow.executive_summary,
            "in_scope": json.loads(sow.in_scope),
            "out_of_scope": json.loads(sow.out_of_scope),
            "deliverables": json.loads(sow.deliverables),
            "integrations": json.loads(sow.integrations),
            "constraints": json.loads(sow.constraints),
            "assumptions": json.loads(sow.assumptions),
            "open_items": json.loads(sow.open_items),
            "timeline": json.loads(sow.timeline),
            "version": sow.version,
            "changelog": json.loads(sow.changelog) if sow.changelog else [],
            "approved": sow.approved
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error retrieving SOW: {e}")
        raise HTTPException(status_code=500, detail=f"Error retrieving SOW: {str(e)}")

class SOWFeedback(BaseModel):
    feedback: str

@router.put("/{project_id}/stage3/revise")
def revise_sow(project_id: int, feedback: SOWFeedback, db: Session = Depends(get_db)):
    try:
        sow = db.query(SOW).filter(SOW.project_id == project_id).first()
        if not sow:
            raise HTTPException(status_code=404, detail="SoW not found")
        
        # Get current SOW data
        current_sow = {
            "executive_summary": sow.executive_summary,
            "in_scope": json.loads(sow.in_scope),
            "out_of_scope": json.loads(sow.out_of_scope),
            "deliverables": json.loads(sow.deliverables),
            "integrations": json.loads(sow.integrations),
            "constraints": json.loads(sow.constraints),
            "assumptions": json.loads(sow.assumptions),
            "open_items": json.loads(sow.open_items),
            "timeline": json.loads(sow.timeline)
        }
        
        # Generate revised SOW and changelog
        revised_sow, changelog = llm_service.revise_sow(current_sow, feedback.feedback, sow.version)
        
        # Update SOW with revised content
        sow.executive_summary = revised_sow.get('executive_summary', sow.executive_summary)
        sow.in_scope = json.dumps(revised_sow.get('in_scope', json.loads(sow.in_scope)))
        sow.out_of_scope = json.dumps(revised_sow.get('out_of_scope', json.loads(sow.out_of_scope)))
        sow.deliverables = json.dumps(revised_sow.get('deliverables', json.loads(sow.deliverables)))
        sow.integrations = json.dumps(revised_sow.get('integrations', json.loads(sow.integrations)))
        sow.constraints = json.dumps(revised_sow.get('constraints', json.loads(sow.constraints)))
        sow.assumptions = json.dumps(revised_sow.get('assumptions', json.loads(sow.assumptions)))
        sow.open_items = json.dumps(revised_sow.get('open_items', json.loads(sow.open_items)))
        sow.timeline = json.dumps(revised_sow.get('timeline', json.loads(sow.timeline)))
        
        # Update version and changelog
        sow.version += 1
        current_changelog = json.loads(sow.changelog) if sow.changelog else []
        current_changelog.append({
            "version": sow.version,
            "feedback": feedback.feedback,
            "changes": changelog,
            "timestamp": datetime.utcnow().isoformat()
        })
        sow.changelog = json.dumps(current_changelog)
        
        db.commit()
        logger.info(f"Revised SOW for project {project_id} - version {sow.version}")
        return {"message": "SoW revised", "version": sow.version}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error revising SOW: {e}")
        raise HTTPException(status_code=500, detail=f"Error revising SOW: {str(e)}")

@router.get("/{project_id}/stage3/download")
def download_sow(project_id: int, db: Session = Depends(get_db)):
    try:
        sow = db.query(SOW).filter(SOW.project_id == project_id).first()
        if not sow:
            raise HTTPException(status_code=404, detail="SoW not found")
        
        if not sow.approved:
            raise HTTPException(status_code=400, detail="SoW must be approved before download")
        
        # Generate markdown content
        content = f"""# Scope of Work - Version {sow.version}

## Executive Summary
{sow.executive_summary}

## In Scope
{chr(10).join(f"- {item}" for item in json.loads(sow.in_scope))}

## Out of Scope
{chr(10).join(f"- {item}" for item in json.loads(sow.out_of_scope))}

## Modules and Deliverables
"""
        
        for deliverable in json.loads(sow.deliverables):
            content += f"### {deliverable.get('name', 'Unnamed Module')}\n"
            content += f"{deliverable.get('description', 'No description')}\n\n"
            content += "**Acceptance Criteria:**\n"
            for criteria in deliverable.get('acceptance_criteria', []):
                content += f"- {criteria}\n"
            content += "\n"
        
        content += "## Integrations\n"
        for integration in json.loads(sow.integrations):
            content += f"### {integration.get('name', 'Unnamed Integration')}\n"
            content += f"{integration.get('description', 'No description')}\n\n"
        
        content += "## Constraints\n"
        content += chr(10).join(f"- {item}" for item in json.loads(sow.constraints))
        content += "\n\n"
        
        content += "## Assumptions\n"
        content += chr(10).join(f"- {item}" for item in json.loads(sow.assumptions))
        content += "\n\n"
        
        content += "## Open Items\n"
        content += chr(10).join(f"- {item}" for item in json.loads(sow.open_items))
        content += "\n\n"
        
        timeline = json.loads(sow.timeline)
        content += "## Timeline Overview\n"
        content += f"**Duration:** {timeline.get('duration', 'TBD')}\n\n"
        content += "**Milestones:**\n"
        content += chr(10).join(f"- {item}" for item in timeline.get('milestones', []))
        content += "\n\n"
        
        # Add changelog if exists
        if sow.changelog:
            content += "## Revision History\n"
            for entry in json.loads(sow.changelog):
                content += f"### Version {entry['version']} - {entry['timestamp'][:10]}\n"
                content += f"**Feedback:** {entry['feedback']}\n\n"
                content += "**Changes Made:**\n"
                for change in entry['changes']:
                    content += f"- **{change['section']}:** {change['change']} ({change['reason']})\n"
                content += "\n"
        
        return Response(
            content=content,
            media_type="text/markdown",
            headers={"Content-Disposition": f"attachment; filename=sow-project-{project_id}-v{sow.version}.md"}
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error downloading SOW: {e}")
        raise HTTPException(status_code=500, detail=f"Error downloading SOW: {str(e)}")

@router.put("/{project_id}/stage3/approve")
def approve_stage3(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        sow = db.query(SOW).filter(SOW.project_id == project_id).first()
        if not sow:
            raise HTTPException(status_code=400, detail="SoW not generated")
        
        # Check if at least one revision has been made (version > 1)
        if sow.version < 2:
            raise HTTPException(status_code=400, detail="At least one feedback round required before approval")
        
        sow.approved = True
        project.stage3_approved = True
        project.current_stage = 4
        db.commit()
        logger.info(f"Stage 3 approved for project {project_id}")
        return {"message": "Stage 3 approved"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error approving stage 3: {e}")
        raise HTTPException(status_code=500, detail=f"Error approving stage 3: {str(e)}")

# Stage 4: Tasks & Sprints
@router.post("/{project_id}/stage4/generate")
def generate_tasks_and_sprints(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        sow = db.query(SOW).filter(SOW.project_id == project_id).first()
        if not sow or not project.stage3_approved:
            raise HTTPException(status_code=400, detail="Stages 1-3 must be completed")
        
        logger.info(f"Generating tasks and sprints for project {project_id}")
        sow_data = get_sow(project_id, db)
        data = llm_service.generate_tasks_and_sprints(sow_data)
        
        if not data or 'tasks' not in data or 'sprints' not in data:
            logger.warning(f"Tasks/sprints response missing required fields: {data}")
            raise HTTPException(status_code=500, detail="LLM task/sprint generation failed - missing required fields")
        
        for task_data in data['tasks']:
            if 'title' not in task_data or 'module' not in task_data:
                logger.warning(f"Skipping malformed task: {task_data}")
                continue
            task = Task(
                project_id=project_id,
                title=task_data.get('title', 'Untitled'),
                description=task_data.get('description', ''),
                module=task_data.get('module', ''),
                task_type=task_data.get('type', 'Task'),
                priority=task_data.get('priority', 'Medium'),
                story_points=task_data.get('story_points', 0),
                dependencies=json.dumps(task_data.get('dependencies', [])),
                acceptance_criteria=json.dumps(task_data.get('acceptance_criteria', []))
            )
            db.add(task)
        
        def parse_datetime(value: Optional[str]) -> Optional[datetime]:
            if not value:
                return None
            if isinstance(value, datetime):
                return value
            try:
                return datetime.fromisoformat(value)
            except ValueError:
                logger.warning(f"Unable to parse datetime from sprint value: {value}")
                return None

        for sprint_data in data['sprints']:
            if 'name' not in sprint_data or 'start_date' not in sprint_data:
                logger.warning(f"Skipping malformed sprint: {sprint_data}")
                continue
            sprint = Sprint(
                project_id=project_id,
                name=sprint_data.get('name', 'Sprint'),
                start_date=parse_datetime(sprint_data.get('start_date')),
                end_date=parse_datetime(sprint_data.get('end_date')),
                story_points=sprint_data.get('story_points', 0)
            )
            db.add(sprint)
        
        db.commit()
        logger.info(f"Generated {len(data['tasks'])} tasks and {len(data['sprints'])} sprints for project {project_id}")
        return {"message": "Tasks and sprints generated"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error generating tasks and sprints: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating tasks and sprints: {str(e)}")

@router.get("/{project_id}/stage4/tasks")
def get_tasks(project_id: int, db: Session = Depends(get_db)):
    try:
        tasks = db.query(Task).filter(Task.project_id == project_id).all()
        result = []
        for task in tasks:
            task_dict = {
                "id": task.id,
                "project_id": task.project_id,
                "title": task.title,
                "description": task.description,
                "module": task.module,
                "task_type": task.task_type,
                "priority": task.priority,
                "story_points": task.story_points,
                "sprint_id": task.sprint_id,
                "dependencies": json.loads(task.dependencies) if task.dependencies else [],
                "acceptance_criteria": json.loads(task.acceptance_criteria) if task.acceptance_criteria else []
            }
            result.append(task_dict)
        return result
    except Exception as e:
        logger.exception(f"Error retrieving tasks: {e}")
        raise HTTPException(status_code=500, detail=f"Error retrieving tasks: {str(e)}")

@router.get("/{project_id}/stage4/sprints")
def get_sprints(project_id: int, db: Session = Depends(get_db)):
    try:
        sprints = db.query(Sprint).filter(Sprint.project_id == project_id).all()
        return sprints
    except Exception as e:
        logger.exception(f"Error retrieving sprints: {e}")
        raise HTTPException(status_code=500, detail=f"Error retrieving sprints: {str(e)}")

@router.put("/{project_id}/stage4/approve")
def approve_stage4(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        
        tasks_count = db.query(Task).filter(Task.project_id == project_id).count()
        if tasks_count == 0:
            raise HTTPException(status_code=400, detail="No tasks generated")
        
        project.stage4_approved = True
        project.current_stage = 5
        db.commit()
        logger.info(f"Stage 4 approved for project {project_id}")
        return {"message": "Stage 4 approved"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error approving stage 4: {e}")
        raise HTTPException(status_code=500, detail=f"Error approving stage 4: {str(e)}")

@router.put("/{project_id}/stage4/tasks/{task_id}/move")
def move_task_to_sprint(project_id: int, task_id: int, sprint_id: Optional[int] = Query(None), db: Session = Depends(get_db)):
    try:
        task = db.query(Task).filter(Task.id == task_id, Task.project_id == project_id).first()
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        
        # Validate sprint capacity if assigning to a sprint
        if sprint_id is not None:
            sprint = db.query(Sprint).filter(Sprint.id == sprint_id, Sprint.project_id == project_id).first()
            if not sprint:
                raise HTTPException(status_code=404, detail="Sprint not found")
            
            # Calculate current sprint points
            current_sprint_points = db.query(func.sum(Task.story_points)).filter(
                Task.sprint_id == sprint_id, Task.id != task_id
            ).scalar() or 0
            
            if current_sprint_points + task.story_points > 40:
                raise HTTPException(status_code=400, detail=f"Moving this task would exceed sprint capacity (40 points max)")
        
        task.sprint_id = sprint_id
        db.commit()
        logger.info(f"Moved task {task_id} to sprint {sprint_id}")
        return {"message": "Task moved successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error moving task: {e}")
        raise HTTPException(status_code=500, detail=f"Error moving task: {str(e)}")

@router.get("/{project_id}/stage4/validation")
def validate_sprint_planning(project_id: int, db: Session = Depends(get_db)):
    try:
        # Check for dependency violations
        tasks = db.query(Task).filter(Task.project_id == project_id).all()
        sprints = db.query(Sprint).filter(Sprint.project_id == project_id).all()
        
        violations = []
        
        for task in tasks:
            if task.sprint_id:
                task_sprint = next((s for s in sprints if s.id == task.sprint_id), None)
                if task_sprint:
                    # Check dependencies
                    if task.dependencies:
                        dependencies = json.loads(task.dependencies) if isinstance(task.dependencies, str) else task.dependencies
                        for dep_title in dependencies:
                            dep_task = next((t for t in tasks if t.title == dep_title), None)
                            if dep_task and dep_task.sprint_id:
                                dep_sprint = next((s for s in sprints if s.id == dep_sprint.sprint_id), None)
                                if dep_sprint and dep_sprint.end_date > task_sprint.start_date:
                                    violations.append({
                                        "type": "dependency",
                                        "task": task.title,
                                        "dependency": dep_title,
                                        "message": f"Task '{task.title}' depends on '{dep_title}' but is scheduled in an earlier sprint"
                                    })
        
        # Check sprint capacity
        for sprint in sprints:
            sprint_tasks = [t for t in tasks if t.sprint_id == sprint.id]
            total_points = sum(t.story_points for t in sprint_tasks)
            if total_points > 40:
                violations.append({
                    "type": "capacity",
                    "sprint": sprint.name,
                    "points": total_points,
                    "message": f"Sprint '{sprint.name}' exceeds capacity (40 points max)"
                })
        
        return {"valid": len(violations) == 0, "violations": violations}
    except Exception as e:
        logger.exception(f"Error validating sprint planning: {e}")
        raise HTTPException(status_code=500, detail=f"Error validating sprint planning: {str(e)}")

# Stage 5: Jira Integration
@router.post("/{project_id}/stage5/test-connection")
def test_jira_connection(project_id: int, config: JiraConfigCreate, db: Session = Depends(get_db)) -> JiraConnectionTest:
    """Test Jira connection before saving config"""
    try:
        # Create Jira client
        jira = Jira(
            url=f"https://{config.domain}",
            username=config.email,
            password=config.api_token
        )

        # Test connection by getting project info
        try:
            project_info = jira.project(config.project_key)
            return JiraConnectionTest(
                success=True,
                message="Connection successful",
                project_name=project_info.get('name', 'Unknown')
            )
        except Exception as e:
            logger.warning(f"Jira connection test failed: {e}")
            return JiraConnectionTest(
                success=False,
                message=f"Failed to access project '{config.project_key}': {str(e)}"
            )

    except Exception as e:
        logger.exception(f"Error testing Jira connection: {e}")
        return JiraConnectionTest(
            success=False,
            message=f"Connection failed: {str(e)}"
        )

@router.post("/{project_id}/stage5/config")
def set_jira_config(project_id: int, config: JiraConfigCreate, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")

        if not project.stage4_approved:
            raise HTTPException(status_code=400, detail="Stages 1-4 must be completed")

        logger.info(f"Configuring Jira for project {project_id}")

        existing = db.query(JiraConfig).filter(JiraConfig.project_id == project_id).first()
        if existing:
            existing.domain = config.domain
            existing.email = config.email
            existing.api_token = config.api_token
            existing.project_key = config.project_key
            logger.info(f"Updated Jira config for project {project_id}")
        else:
            jira_config = JiraConfig(
                project_id=project_id,
                domain=config.domain,
                email=config.email,
                api_token=config.api_token,
                project_key=config.project_key
            )
            db.add(jira_config)
            logger.info(f"Created Jira config for project {project_id}")

        db.commit()
        return {"message": "Jira config saved"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error saving Jira config: {e}")
        raise HTTPException(status_code=500, detail=f"Error saving Jira config: {str(e)}")

@router.get("/{project_id}/stage5/preview")
def get_jira_preview(project_id: int, db: Session = Depends(get_db)) -> JiraBatchPreview:
    """Get preview of what will be created in Jira"""
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")

        jira_config = db.query(JiraConfig).filter(JiraConfig.project_id == project_id).first()
        if not jira_config:
            raise HTTPException(status_code=400, detail="Jira config not configured")

        # Get tasks and sprints
        tasks = db.query(Task).filter(Task.project_id == project_id).all()
        sprints = db.query(Sprint).filter(Sprint.project_id == project_id).all()

        if not tasks:
            raise HTTPException(status_code=400, detail="No tasks to sync")

        # Group tasks by module for epics
        modules = {}
        for task in tasks:
            if task.module not in modules:
                modules[task.module] = []
            modules[task.module].append(task)

        # Create epic previews
        epics = []
        for module, module_tasks in modules.items():
            epics.append(JiraEpicPreview(
                module=module,
                epic_name=f"Epic: {module}",
                epic_description=f"Implementation of {module} module with {len(module_tasks)} tasks"
            ))

        # Create issue previews
        issues = []
        for task in tasks:
            issues.append(JiraIssuePreview(
                title=task.title,
                description=task.description,
                issue_type=task.task_type,
                epic_key=f"Epic: {task.module}",  # Will be resolved to actual key during creation
                story_points=task.story_points,
                acceptance_criteria=json.loads(task.acceptance_criteria) if task.acceptance_criteria else []
            ))

        # Create sprint previews
        sprint_previews = []
        for sprint in sprints:
            sprint_tasks = [t for t in tasks if t.sprint_id == sprint.id]
            sprint_previews.append(JiraSprintPreview(
                name=sprint.name,
                start_date=sprint.start_date.isoformat() if sprint.start_date else "",
                end_date=sprint.end_date.isoformat() if sprint.end_date else "",
                issues=[t.title for t in sprint_tasks]
            ))

        return JiraBatchPreview(
            epics=epics,
            issues=issues,
            sprints=sprint_previews
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error generating Jira preview: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating preview: {str(e)}")

def _create_jira_client(jira_config: JiraConfig):
    """Create and return Jira client"""
    return Jira(
        url=f"https://{jira_config.domain}",
        username=jira_config.email,
        password=jira_config.api_token
    )

def _retry_with_backoff(func, max_retries=3, base_delay=1):
    """Retry function with exponential backoff"""
    for attempt in range(max_retries):
        try:
            return func()
        except Exception as e:
            if attempt == max_retries - 1:
                raise e
            delay = base_delay * (2 ** attempt)
            logger.warning(f"Attempt {attempt + 1} failed, retrying in {delay}s: {e}")
            time.sleep(delay)

def _retry_with_backoff_http(func, max_retries=3, base_delay=1):
    """Retry HTTP function with exponential backoff"""
    for attempt in range(max_retries):
        try:
            response = func()
            # Consider 429 and 503 as retryable
            if response.status_code in [429, 503]:
                if attempt == max_retries - 1:
                    return response
                delay = base_delay * (2 ** attempt)
                logger.warning(f"Attempt {attempt + 1} got status {response.status_code}, retrying in {delay}s")
                time.sleep(delay)
                continue
            return response
        except Exception as e:
            if attempt == max_retries - 1:
                raise e
            delay = base_delay * (2 ** attempt)
            logger.warning(f"Attempt {attempt + 1} failed, retrying in {delay}s: {e}")
            time.sleep(delay)

def _find_jira_field_id(create_meta: dict, field_name: str) -> Optional[str]:
    """Find Jira field id by field display name from create metadata."""
    for project in create_meta.get("projects", []):
        for issuetype in project.get("issuetypes", []):
            for field_id, field_info in issuetype.get("fields", {}).items():
                if field_info.get("name") == field_name:
                    return field_id
    return None

def _get_jira_board_id_for_project(jira: Jira, project_key: str) -> Optional[int]:
    """Get an Agile board id for the given Jira project key."""
    try:
        boards = jira.get_all_agile_boards(project_key=project_key)
        if not boards:
            return None

        values = boards.get("values") if isinstance(boards, dict) else []
        if not values:
            return None

        # Prefer the first matching board for the project.
        first_board = values[0]
        return first_board.get("id")
    except Exception as e:
        logger.warning(f"Could not resolve Jira board for project {project_key}: {e}")
        return None

@router.post("/{project_id}/stage5/create-epics")
def create_jira_epics(project_id: int, db: Session = Depends(get_db)) -> JiraBatchResult:
    """Create epics in Jira"""
    try:
        jira_config = db.query(JiraConfig).filter(JiraConfig.project_id == project_id).first()
        if not jira_config:
            raise HTTPException(status_code=400, detail="Jira config not configured")

        # Get tasks grouped by module
        tasks = db.query(Task).filter(Task.project_id == project_id).all()
        modules = {}
        for task in tasks:
            if task.module not in modules:
                modules[task.module] = []
            modules[task.module].append(task)

        results = []
        
        # Use direct HTTP requests to v2 API (more reliable than atlassian library)
        api_url = f"https://{jira_config.domain}/rest/api/2/issue"
        auth = (jira_config.email, jira_config.api_token)
        headers = {"Content-Type": "application/json"}
        
        logger.info(f"Creating {len(modules)} epics using Jira v2 API")

        for module, module_tasks in modules.items():
            try:
                # Create Epic issue via HTTP
                epic_data = {
                    "fields": {
                        "project": {"key": jira_config.project_key},
                        "summary": f"{module}",
                        "description": f"Implementation of {module} module with {len(module_tasks)} tasks",
                        "issuetype": {"name": "Epic"},
                    }
                }

                logger.info(f"Creating epic for module {module}")

                def create_epic():
                    return requests.post(api_url, json=epic_data, auth=auth, headers=headers, timeout=30)

                response = _retry_with_backoff_http(create_epic)
                
                if response.status_code == 201:
                    epic_key = response.json().get('key')
                    results.append(JiraCreationResult(
                        success=True,
                        jira_key=epic_key,
                        jira_url=f"https://{jira_config.domain}/browse/{epic_key}"
                    ))
                    logger.info(f"Created Epic {epic_key} for module {module}")
                else:
                    error_msg = response.text
                    try:
                        error_json = response.json()
                        if 'errorMessages' in error_json:
                            error_msg = "; ".join(error_json['errorMessages'])
                        elif 'errors' in error_json:
                            error_msg = str(error_json['errors'])
                    except:
                        pass
                    logger.error(f"Failed to create epic for module {module}: {error_msg}")
                    results.append(JiraCreationResult(
                        success=False,
                        error=error_msg
                    ))

            except Exception as e:
                logger.error(f"Failed to create epic for module {module}: {str(e)}", exc_info=True)
                results.append(JiraCreationResult(
                    success=False,
                    error=str(e)
                ))

        return JiraBatchResult(
            batch_type="epics",
            total_items=len(modules),
            successful=len([r for r in results if r.success]),
            failed=len([r for r in results if not r.success]),
            results=results
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error creating epics: {e}")
        raise HTTPException(status_code=500, detail=f"Error creating epics: {str(e)}")

@router.post("/{project_id}/stage5/create-issues")
def create_jira_issues(project_id: int, db: Session = Depends(get_db)) -> JiraBatchResult:
    """Create issues in Jira and link to epics"""
    try:
        jira_config = db.query(JiraConfig).filter(JiraConfig.project_id == project_id).first()
        if not jira_config:
            raise HTTPException(status_code=400, detail="Jira config not configured")

        tasks = db.query(Task).filter(Task.project_id == project_id).all()
        
        # Use v2 API with direct HTTP requests
        api_url = f"https://{jira_config.domain}/rest/api/2/issue"
        auth = (jira_config.email, jira_config.api_token)
        headers = {"Content-Type": "application/json"}
        
        story_points_field = None
        epic_link_field = None
        
        # Try to detect field IDs for story points and epic link
        try:
            jira = _create_jira_client(jira_config)
            create_meta = jira.issue_createmeta(project=jira_config.project_key, expand="projects.issuetypes.fields")
            story_points_field = _find_jira_field_id(create_meta, "Story Points")
            epic_link_field = _find_jira_field_id(create_meta, "Epic Link")
            if story_points_field:
                logger.info(f"Detected Story Points field: {story_points_field}")
            if epic_link_field:
                logger.info(f"Detected Epic Link field: {epic_link_field}")
        except Exception as e:
            logger.warning(f"Could not fetch Jira create metadata for issues: {e}")

        # Get existing epics
        epic_map = {}
        try:
            search_url = f"https://{jira_config.domain}/rest/api/2/search"
            jql_query = f"project = {jira_config.project_key} AND issuetype = Epic"
            response = requests.get(search_url, params={"jql": jql_query, "fields": "summary"}, auth=auth)
            if response.status_code == 200:
                epics = response.json().get('issues', [])
                epic_map = {epic['fields']['summary']: epic['key'] for epic in epics}
                logger.info(f"Found {len(epic_map)} existing epics")
        except Exception as e:
            logger.warning(f"Could not fetch existing epics: {e}")

        results = []

        for task in tasks:
            try:
                issue_data = {
                    "fields": {
                        "project": {"key": jira_config.project_key},
                        "summary": task.title,
                        "description": task.description or "",
                        "issuetype": {"name": task.task_type if task.task_type in ["Story", "Task"] else "Task"},
                    }
                }

                # Add story points if available
                if task.story_points and story_points_field:
                    issue_data["fields"][story_points_field] = task.story_points
                    logger.debug(f"Added story points {task.story_points} using field {story_points_field}")

                # Link to epic if epic exists
                epic_key = epic_map.get(task.module)
                if epic_key and epic_link_field:
                    issue_data["fields"][epic_link_field] = epic_key
                    logger.debug(f"Linked to epic {epic_key} using field {epic_link_field}")

                # Add acceptance criteria as description appendix
                if task.acceptance_criteria:
                    try:
                        criteria = json.loads(task.acceptance_criteria)
                        if criteria:
                            issue_data["fields"]["description"] += "\n\nAcceptance Criteria:\n" + "\n".join(f"- {c}" for c in criteria)
                    except:
                        pass

                logger.debug(f"Creating issue with data: {json.dumps(issue_data)}")

                def create_issue():
                    return requests.post(api_url, json=issue_data, auth=auth, headers=headers, timeout=30)

                response = _retry_with_backoff_http(create_issue)
                
                if response.status_code == 201:
                    issue_key = response.json().get('key')
                    results.append(JiraCreationResult(
                        success=True,
                        jira_key=issue_key,
                        jira_url=f"https://{jira_config.domain}/browse/{issue_key}"
                    ))
                    logger.info(f"Created issue {issue_key} for task '{task.title}'")
                else:
                    error_msg = response.text
                    try:
                        error_json = response.json()
                        if 'errorMessages' in error_json:
                            error_msg = "; ".join(error_json['errorMessages'])
                        elif 'errors' in error_json:
                            error_msg = str(error_json['errors'])
                    except:
                        pass
                    logger.error(f"Failed to create issue for task '{task.title}': {error_msg}")
                    results.append(JiraCreationResult(
                        success=False,
                        error=error_msg
                    ))

            except Exception as e:
                logger.error(f"Failed to create issue for task '{task.title}': {str(e)}", exc_info=True)
                results.append(JiraCreationResult(
                    success=False,
                    error=str(e)
                ))

        return JiraBatchResult(
            batch_type="issues",
            total_items=len(tasks),
            successful=len([r for r in results if r.success]),
            failed=len([r for r in results if not r.success]),
            results=results
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error creating issues: {e}")
        raise HTTPException(status_code=500, detail=f"Error creating issues: {str(e)}")

@router.post("/{project_id}/stage5/create-sprints")
def create_jira_sprints(project_id: int, db: Session = Depends(get_db)) -> JiraBatchResult:
    """Create sprints in Jira (if Scrum board) or return success for Kanban boards"""
    try:
        jira_config = db.query(JiraConfig).filter(JiraConfig.project_id == project_id).first()
        if not jira_config:
            raise HTTPException(status_code=400, detail="Jira config not configured")

        sprints = db.query(Sprint).filter(Sprint.project_id == project_id).all()
        
        if not sprints:
            return JiraBatchResult(batch_type="sprints", total_items=0, successful=0, failed=0, results=[])
        
        jira = _create_jira_client(jira_config)
        tasks = db.query(Task).filter(Task.project_id == project_id).all()
        results = []

        # Get existing issues to map to sprints
        issue_map = {}
        try:
            search_url = f"https://{jira_config.domain}/rest/api/3/issues/search"
            jql = f"project = {jira_config.project_key}"
            response = requests.get(search_url, params={"jql": jql, "fields": "summary"}, auth=(jira_config.email, jira_config.api_token), timeout=10)
            if response.status_code == 200:
                issues = response.json().get('issues', [])
                issue_map = {issue['fields']['summary']: issue['key'] for issue in issues}
                logger.info(f"Found {len(issue_map)} existing issues")
        except Exception as e:
            logger.warning(f"Could not fetch existing issues: {e}")

        # Try to get board ID and detect board type
        board_id = None
        kanban_detected = False
        
        try:
            board_id = _get_jira_board_id_for_project(jira, jira_config.project_key)
            if board_id:
                logger.info(f"Found board ID: {board_id}")
                try:
                    board_info = jira.get_board_by_id(board_id)
                    board_type = board_info.get('type', '').lower()
                    if board_type == 'kanban':
                        kanban_detected = True
                        logger.info("Board is Kanban - sprints not supported")
                except:
                    pass
        except Exception as e:
            logger.warning(f"Could not get board info: {e}")

        # If Kanban detected or no board found, skip sprint creation
        if kanban_detected or board_id is None:
            logger.info(f"Treating as Kanban board. Marking all {len(sprints)} sprints as successful (no-op).")
            return JiraBatchResult(
                batch_type="sprints",
                total_items=len(sprints),
                successful=len(sprints),
                failed=0,
                results=[
                    JiraCreationResult(
                        success=True,
                        jira_key="KanbanBoard",
                        jira_url=f"https://{jira_config.domain}/browse/{jira_config.project_key}"
                    ) for _ in sprints
                ]
            )

        # For Scrum boards, try to create sprints
        first_sprint_failed_reason = None
        
        for sprint in sprints:
            try:
                def create_sprint():
                    return jira.create_sprint(
                        sprint.name,
                        board_id,
                        sprint.start_date.isoformat() if sprint.start_date else None,
                        sprint.end_date.isoformat() if sprint.end_date else None
                    )

                sprint_response = _retry_with_backoff(create_sprint)
                sprint_id = sprint_response.get('id')

                # Add issues to sprint
                sprint_tasks = [t for t in tasks if t.sprint_id == sprint.id]
                issue_keys = [issue_map.get(t.title) for t in sprint_tasks if issue_map.get(t.title)]

                if issue_keys:
                    def add_issues_to_sprint():
                        return jira.add_issues_to_sprint(sprint_id, issue_keys)

                    _retry_with_backoff(add_issues_to_sprint)

                results.append(JiraCreationResult(
                    success=True,
                    jira_key=f"Sprint-{sprint_id}",
                    jira_url=f"https://{jira_config.domain}/secure/RapidBoard.jspa?sprint={sprint_id}"
                ))

                logger.info(f"Created sprint {sprint_id} with {len(issue_keys)} issues")

            except Exception as e:
                error_str = str(e)
                
                # If we get "board does not support sprints", it's actually a Kanban board
                if "board does not support sprints" in error_str.lower():
                    logger.info(f"Board actually doesn't support sprints - it's a Kanban board. Treating all sprints as successful.")
                    # Return success for all sprints since this is a Kanban board
                    return JiraBatchResult(
                        batch_type="sprints",
                        total_items=len(sprints),
                        successful=len(sprints),
                        failed=0,
                        results=[
                            JiraCreationResult(
                                success=True,
                                jira_key="KanbanBoard",
                                jira_url=f"https://{jira_config.domain}/browse/{jira_config.project_key}"
                            ) for _ in sprints
                        ]
                    )
                
                if not first_sprint_failed_reason:
                    first_sprint_failed_reason = error_str
                    
                logger.error(f"Failed to create sprint '{sprint.name}': {error_str}")
                results.append(JiraCreationResult(
                    success=False,
                    error=error_str
                ))

        return JiraBatchResult(
            batch_type="sprints",
            total_items=len(sprints),
            successful=len([r for r in results if r.success]),
            failed=len([r for r in results if not r.success]),
            results=results
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error creating sprints: {e}")
        raise HTTPException(status_code=500, detail=f"Error creating sprints: {str(e)}")

@router.post("/{project_id}/stage5/sync")
def sync_to_jira(project_id: int, db: Session = Depends(get_db)) -> JiraSyncSummary:
    """Complete sync process - creates all epics, issues, and sprints"""
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")

        jira_config = db.query(JiraConfig).filter(JiraConfig.project_id == project_id).first()
        if not jira_config:
            raise HTTPException(status_code=400, detail="Jira config not configured")

        logger.info(f"Starting complete Jira sync for project {project_id}")

        # Create epics
        epics_result = create_jira_epics(project_id, db)
        created_epics = [
            {"key": r.jira_key, "url": r.jira_url, "module": f"Module {i+1}"}
            for i, r in enumerate(epics_result.results) if r.success
        ]

        # Create issues
        issues_result = create_jira_issues(project_id, db)
        created_issues = [
            {"key": r.jira_key, "url": r.jira_url, "title": f"Task {i+1}"}
            for i, r in enumerate(issues_result.results) if r.success
        ]

        # Create sprints
        sprints_result = create_jira_sprints(project_id, db)
        created_sprints = [
            {"id": r.jira_key, "name": f"Sprint {i+1}", "issues_count": 0}
            for i, r in enumerate(sprints_result.results) if r.success
        ]

        logger.info(f"Jira sync completed: {len(created_epics)} epics, {len(created_issues)} issues, {len(created_sprints)} sprints")

        return JiraSyncSummary(
            total_epics=len(created_epics),
            total_issues=len(created_issues),
            total_sprints=len(created_sprints),
            created_epics=created_epics,
            created_issues=created_issues,
            created_sprints=created_sprints
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error syncing to Jira: {e}")
        raise HTTPException(status_code=500, detail=f"Error syncing to Jira: {str(e)}")

@router.put("/{project_id}/stage5/approve")
def approve_stage5(project_id: int, db: Session = Depends(get_db)):
    try:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")

        jira_config = db.query(JiraConfig).filter(JiraConfig.project_id == project_id).first()
        if not jira_config:
            raise HTTPException(status_code=400, detail="Jira config not configured")

        project.stage5_approved = True
        db.commit()
        logger.info(f"Stage 5 approved for project {project_id}")
        return {"message": "Stage 5 approved"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Error approving stage 5: {e}")
        raise HTTPException(status_code=500, detail=f"Error approving stage 5: {str(e)}")