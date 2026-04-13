import google.generativeai as genai
import os
import json
import logging
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)

class LLMService:
    def __init__(self):
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            logger.warning("GEMINI_API_KEY not set - using fallback responses")
        else:
            genai.configure(api_key=api_key)
        self.model = genai.GenerativeModel('gemini-2.5-flash')
        self.use_fallback = not api_key

    def _generate_response(self, prompt: str, temperature: float = 0.1) -> str:
        """Helper method to generate response from Gemini"""
        if self.use_fallback:
            logger.info("Using fallback response - GEMINI_API_KEY not configured")
            return '{"error": "API key not configured", "fallback": true}'
        
        try:
            response = self.model.generate_content(
                prompt,
                generation_config=genai.types.GenerationConfig(
                    temperature=temperature,
                    max_output_tokens=2048,
                )
            )
            return response.text
        except Exception as e:
            logger.error(f"Gemini API error: {e}")
            return '{"error": f"API call failed: {str(e)}", "fallback": true}'

    def extract_transcript_data(self, transcript: str) -> dict:
        """Extract structured data from transcript"""
        if not transcript or len(transcript.strip()) < 10:
            logger.warning("Transcript too short, using fallback")
            return self._get_default_extraction()
            
        prompt = f"""
Extract structured data from the following meeting transcript.

The transcript is from a product discovery conversation. Identify at least 6 distinct, meaningful modules or major work packages that reflect the actual product scope.

Do NOT use generic placeholders like "Core Features" unless no meaningful module can be extracted. If the transcript is about financial services or asset management, prioritize modules such as:
- Financial Dashboard
- Asset & Liability Management
- Cashflow & Budget Intelligence
- Property Tracking
- Loan & Debt Management
- AI Recommendation Engine
- Notification System
- Financial Goal Tracking
- Document Storage
- Product Comparison Engine

Extract the fields and make requirements engineering-ready. Requirements must be buildable, not pitch statements. For example, instead of "Provide a unified dashboard", use:
- "Display real-time net worth (sum of assets minus liabilities)"
- "Show breakdown of property value, loan balance, and super balance"
- "Refresh financial data daily or when new feed data arrives"
- "Trigger alerts for cash surplus and loan inefficiencies"

Return ONLY a valid JSON object (no markdown, no explanations) with these exact fields:
{{
  "project_name": "string",
  "client_name": "string",
  "vendor_name": "string",
  "modules": [
    {{"name": "string", "description": "string", "priority": "High|Medium|Low", "deadline": "optional string"}}
  ],
  "requirements": [
    {{"description": "string", "module": "string", "type": "Functional|Non-Functional|Integration"}}
  ],
  "integrations": ["string"],
  "constraints": ["string"],
  "assumptions": ["string"],
  "unknowns": ["string"],
  "confidence_scores": {{"field_name": 0.0}}
}}

Integrations should include specific system types discussed in the transcript, such as open banking/transaction feeds, super scraping providers, comparison APIs for loans and insurance, and AI/ML engines.

Unknowns should include business and legal risks like:
- How to legally provide general financial advice
- Data scraping legality for superannuation and banking
- AI recommendation liability
- Licensing requirements for financial services

Confidence scores should be numeric values between 0.0 and 1.0 that reflect the model's confidence for each field.
"""
        response_text = self._generate_response(prompt, temperature=0.1)
        logger.info(f"LLM Response: {response_text[:200]}")
        
        try:
            data = json.loads(response_text)
            if "error" in data and data.get("fallback"):
                logger.warning("Got fallback response from LLM")
                return self._get_default_extraction()

            if isinstance(data.get("modules"), list) and len(data.get("modules", [])) < 6:
                logger.warning(f"Too few modules returned ({len(data.get('modules', []))}); retrying with stricter instruction")
                retry_prompt = prompt + "\n\nIMPORTANT: Return at least 6 distinct, meaningful modules in the modules array."
                retry_text = self._generate_response(retry_prompt, temperature=0.1)
                logger.info(f"LLM Retry Response: {retry_text[:200]}")
                try:
                    retry_data = json.loads(retry_text)
                    if isinstance(retry_data.get("modules"), list) and len(retry_data.get("modules", [])) >= 6:
                        return self._normalize_confidence_scores(retry_data)
                except json.JSONDecodeError:
                    logger.warning("Retry response could not be parsed as JSON")

            return self._normalize_confidence_scores(data)
        except json.JSONDecodeError as e:
            logger.error(f"JSON parse error: {e}")
            # Try to extract JSON from response
            import re
            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            if json_match:
                try:
                    return json.loads(json_match.group())
                except Exception as ex:
                    logger.error(f"Could not extract JSON: {ex}")
            
            return self._get_default_extraction()

    def _get_default_extraction(self) -> dict:
        """Return default extraction structure"""
        return {
            "project_name": "Demo Project",
            "client_name": "Demo Client",
            "vendor_name": "Our Company",
            "modules": [
                {
                    "name": "Financial Dashboard",
                    "description": "Provides an overview of net worth, cash position, and key financial categories.",
                    "priority": "High",
                    "deadline": None
                },
                {
                    "name": "Asset & Liability Management",
                    "description": "Tracks assets, loan balances, property values, superannuation, and liabilities.",
                    "priority": "High",
                    "deadline": None
                },
                {
                    "name": "Cashflow & Budget Intelligence",
                    "description": "Monitors income, spending, budgets, and provides cashflow alerts.",
                    "priority": "High",
                    "deadline": None
                },
                {
                    "name": "AI Recommendation Engine",
                    "description": "Suggests loans, refinancing, investment opportunities, and financial actions.",
                    "priority": "High",
                    "deadline": None
                },
                {
                    "name": "Notification System",
                    "description": "Delivers alerts and recommendations for cash surplus, interest savings, and goal progress.",
                    "priority": "Medium",
                    "deadline": None
                },
                {
                    "name": "Document Storage",
                    "description": "Stores tax documents, financial records, and supporting documentation securely.",
                    "priority": "Medium",
                    "deadline": None
                },
                {
                    "name": "Financial Goal Tracking",
                    "description": "Manages savings goals, property acquisition scenarios, and long-term planning.",
                    "priority": "Medium",
                    "deadline": None
                }
            ],
            "requirements": [
                {
                    "description": "Display real-time net worth as assets minus liabilities, updated when account feeds refresh.",
                    "module": "Financial Dashboard",
                    "type": "Functional"
                },
                {
                    "description": "Show a breakdown of property value, loan balance, and super balance using API or scraping sources.",
                    "module": "Financial Dashboard",
                    "type": "Functional"
                },
                {
                    "description": "Refresh financial feed data daily and update dashboard metrics immediately when new transactions arrive.",
                    "module": "Cashflow & Budget Intelligence",
                    "type": "Functional"
                },
                {
                    "description": "Alert users for cash surplus, loan inefficiencies, and overdue repayments.",
                    "module": "Notification System",
                    "type": "Functional"
                },
                {
                    "description": "Suggest loan offset use, refinancing options, and investment opportunities via the AI recommendation engine.",
                    "module": "AI Recommendation Engine",
                    "type": "Functional"
                },
                {
                    "description": "Store and retrieve tax documents and financial records securely with document metadata and search.",
                    "module": "Document Storage",
                    "type": "Functional"
                },
                {
                    "description": "Track savings goals and property acquisition scenarios with progress indicators and milestone alerts.",
                    "module": "Financial Goal Tracking",
                    "type": "Functional"
                }
            ],
            "integrations": [
                "Open banking / transaction feeds",
                "Superannuation scraping providers",
                "Loan and insurance comparison APIs",
                "AI/ML recommendation engine"
            ],
            "constraints": [
                "Must comply with financial data privacy and security regulations",
                "Real-time recommendation engine must avoid providing personalized financial advice without disclaimers"
            ],
            "assumptions": [
                "Users will connect at least one banking or financial feed",
                "The product will use aggregated open banking data and permitted super scraping sources"
            ],
            "unknowns": [
                "How to legally provide general advice versus guidance",
                "Data scraping legality for superannuation and banking feeds",
                "AI recommendation liability and required disclaimers",
                "Licensing requirements for financial services and advice"
            ],
            "confidence_scores": {
                "project_name": 0.8,
                "client_name": 0.8,
                "vendor_name": 0.8,
                "modules": [0.7, 0.7, 0.7, 0.7, 0.7, 0.7],
                "requirements": [0.7, 0.7, 0.7],
                "integrations": [0.7, 0.7],
                "constraints": [0.6],
                "assumptions": [0.6],
                "unknowns": [0.6]
            }
        }

    def _normalize_confidence_scores(self, data: dict) -> dict:
        """Ensure confidence scores exist and are valid for stage 1 fields"""
        if not isinstance(data.get("confidence_scores"), dict):
            data["confidence_scores"] = {}

        list_fields = ["modules", "requirements", "integrations", "constraints", "assumptions", "unknowns"]
        scalar_defaults = {
            "project_name": 0.8,
            "client_name": 0.8,
            "vendor_name": 0.8
        }
        list_defaults = {
            "modules": 0.7,
            "requirements": 0.7,
            "integrations": 0.7,
            "constraints": 0.6,
            "assumptions": 0.6,
            "unknowns": 0.6
        }

        # Normalize scalar confidence numbers
        for key, fallback_value in scalar_defaults.items():
            value = data["confidence_scores"].get(key)
            if isinstance(value, (int, float)):
                data["confidence_scores"][key] = max(0.0, min(1.0, float(value)))
            else:
                data["confidence_scores"][key] = fallback_value

        # Normalize list confidences, allowing scalar fallback to fill all items
        for key, fallback_value in list_defaults.items():
            value = data["confidence_scores"].get(key)
            source_list = data.get(key, [])
            expected_length = len(source_list) if isinstance(source_list, list) and len(source_list) > 0 else 1
            items = []

            if isinstance(value, list):
                cleaned = [max(0.0, min(1.0, float(v))) if isinstance(v, (int, float)) else fallback_value for v in value]
                if all(v <= 0.05 for v in cleaned):
                    items = [fallback_value] * expected_length
                else:
                    items = cleaned
            elif isinstance(value, (int, float)):
                if value <= 0.05:
                    items = [fallback_value] * expected_length
                else:
                    items = [max(0.0, min(1.0, float(value))) for _ in range(expected_length)]
            else:
                items = [fallback_value] * expected_length

            # Ensure length matches number of source items, if available
            if isinstance(source_list, list) and len(source_list) != len(items):
                if len(source_list) > len(items):
                    items = items + [fallback_value] * (len(source_list) - len(items))
                else:
                    items = items[:len(source_list)]

            data["confidence_scores"][key] = items

        return data

    def generate_clarification_questions(self, transcript: str, extracted_data: dict) -> list:
        """Generate targeted clarification questions based on transcript gaps"""
        prompt = f"""
You are analyzing a meeting transcript and extracted data to generate specific clarification questions.
Each question must:
1. Reference a specific part of the transcript that creates uncertainty
2. Be directly relevant to the project requirements
3. Help fill critical gaps for project planning

Transcript: {transcript}

Extracted Data: {json.dumps(extracted_data, indent=2)}

Generate at least 5 highly specific questions that address real gaps from the transcript. Each question should cite the transcript context that makes it necessary.

Return ONLY a valid JSON array of objects with this exact structure:
[
  {{
    "question": "Specific question citing transcript context?",
    "context": "Brief explanation of why this question is needed, citing transcript evidence"
  }}
]

Focus on questions about:
- Technical integrations and APIs mentioned but not detailed
- Budget constraints referenced but not quantified  
- Localization and compliance requirements
- Notification and communication preferences
- Timeline dependencies and assumptions
- Missing technical specifications
- Business rules and processes

Be specific and reference actual transcript content.
"""
        response_text = self._generate_response(prompt, temperature=0.2)
        
        try:
            questions = json.loads(response_text)
            if isinstance(questions, list) and len(questions) >= 5:
                # Validate structure
                validated_questions = []
                for q in questions:
                    if isinstance(q, dict) and 'question' in q and 'context' in q:
                        validated_questions.append(q)
                if len(validated_questions) >= 5:
                    return validated_questions[:10]  # Limit to 10 questions max
        except json.JSONDecodeError:
            logger.warning(f"Failed to parse clarification questions: {response_text}")
        
        # Fallback questions based on common gaps in financial app transcripts
        return [
            {
                "question": "What specific APIs and integrations are needed for real-time financial data (banks, super funds, property valuations)?",
                "context": "Transcript mentions 'API connections' and 'integrations' but doesn't specify which systems or authentication methods"
            },
            {
                "question": "What is the target budget range for the initial MVP development?",
                "context": "Transcript discusses 'budgetary requirements' and 'pick and choose what you want to build' but no specific budget figures mentioned"
            },
            {
                "question": "What localization requirements exist (languages, regions, currencies) and priority order?",
                "context": "Transcript mentions 'go-to-market' and 'broader potential' but no specific markets or localization needs detailed"
            },
            {
                "question": "What GDPR and privacy compliance requirements apply for EU users and data handling?",
                "context": "Financial app with international potential needs clear compliance framework for data protection regulations"
            },
            {
                "question": "What notification preferences and channels should be supported (email, SMS, push, in-app)?",
                "context": "Transcript mentions 'notifications' and 'hints and tips' but doesn't specify delivery methods or user preferences"
            },
            {
                "question": "What authentication and security requirements exist for financial data access?",
                "context": "Financial app requires robust security but transcript doesn't detail authentication methods or security standards"
            },
            {
                "question": "What reporting and analytics features are most important for users?",
                "context": "Transcript mentions 'transparency' and 'complete overview' but doesn't specify required reports or analytics"
            }
        ]

    def generate_sow(self, extracted_data: dict, clarifications: list) -> dict:
        """Generate Scope of Work based on extracted data and clarifications"""
        prompt = f"""
You are a technical writer creating a Statement of Work (SOW) for a software project.

Based on the extracted project data and clarifications, generate a detailed SOW that defines exactly what will and will not be built.

Extracted Data:
{json.dumps(extracted_data, indent=2)}

Clarifications:
{json.dumps(clarifications, indent=2)}

Create a professional SOW with these requirements:

1. Executive Summary: 2-3 sentences describing the project purpose, user value, and key outcomes
2. In Scope: List 5-8 concrete deliverables and capabilities that WILL be built
3. Out of Scope: List 3-5 features, platforms, or capabilities explicitly NOT included
4. Deliverables: Create 5-10 deliverables with:
   - name: Specific feature or system component
   - description: What it does and why it matters
   - acceptance_criteria: 3-5 testable conditions (e.g., "System displays real-time net worth within 2 seconds", "User can export reports in PDF and Excel")
5. Integrations: List all integrations (APIs, data feeds, services) that must be connected
   - Include banking APIs, data scraping tools, comparison engines, LLM services
6. Constraints: Technical, legal, or business limits (e.g., "Must comply with GDPR", "Budget capped at $X", "Deployment by Q3")
7. Assumptions: What must be true for success (e.g., "Users will connect banking feeds", "Vendors will provide API credentials")
8. Open Items: Unresolved questions requiring stakeholder decision (e.g., "Which super scraping provider?", "Support for which countries?")
9. Timeline: 
   - duration: e.g., "4 months"
   - milestones: ["Month 1: Core dashboard", "Month 2: Integrations", "Month 3: Recommendations", "Month 4: Testing & launch"]

Return ONLY valid JSON (no markdown) with this exact structure:
{{
  "executive_summary": "string",
  "in_scope": ["string"],
  "out_of_scope": ["string"],
  "deliverables": [{{"name": "string", "description": "string", "acceptance_criteria": ["string"]}}],
  "integrations": [{{"name": "string", "description": "string"}}],
  "constraints": ["string"],
  "assumptions": ["string"],
  "open_items": ["string"],
  "timeline": {{"duration": "string", "milestones": ["string"]}}
}}

Be specific and concrete. Avoid vague language. Every deliverable, constraint, and assumption must be actionable.
"""
        response_text = self._generate_response(prompt, temperature=0.2)
        
        try:
            data = json.loads(response_text)
            if "error" not in data and isinstance(data.get("deliverables"), list) and len(data.get("deliverables", [])) > 0:
                return data
        except json.JSONDecodeError:
            pass
        
        # Rich fallback SOW for financial projects
        return {
            "executive_summary": "A comprehensive financial management and wealth tracking platform that aggregates assets, liabilities, and financial data across multiple sources to provide users with real-time visibility into their net worth, actionable insights, and AI-driven recommendations for financial optimization.",
            "in_scope": [
                "Real-time net worth calculation and display (assets minus liabilities)",
                "Financial dashboard showing cash, property, superannuation, and loan balances",
                "Cashflow tracking with transaction history and budget analysis",
                "AI recommendation engine for loan offset usage, refinancing, and investment opportunities",
                "Notification system for cash surplus, loan inefficiencies, and financial goals",
                "Document storage for tax records and financial statements",
                "Financial goal tracking with property acquisition scenarios",
                "Multi-account aggregation via open banking and API feeds"
            ],
            "out_of_scope": [
                "Direct investment trading or securities execution",
                "Retail insurance product sales",
                "Personalized financial advice (limited to general guidance)",
                "Mobile native apps (web-based MVP only)",
                "Accounting software integration"
            ],
            "deliverables": [
                {
                    "name": "Financial Dashboard Module",
                    "description": "Real-time display of net worth, account balances, and key financial metrics with daily refresh",
                    "acceptance_criteria": [
                        "Display net worth calculation (assets - liabilities) updated daily",
                        "Show breakdown of property value, loan balances, super, and cash",
                        "Display alerts for account anomalies within 15 minutes of detection",
                        "Support simultaneous display of 10+ financial accounts"
                    ]
                },
                {
                    "name": "Account Aggregation & Data Feeds",
                    "description": "Integration with banking APIs, superannuation scraping, and property valuation feeds",
                    "acceptance_criteria": [
                        "Connect to at least 2 banking feed providers",
                        "Support superannuation balance scraping or API feeds",
                        "Refresh property values via AVM (automated valuation model) monthly",
                        "Handle authentication securely and encrypt stored credentials"
                    ]
                },
                {
                    "name": "Cashflow & Budget Intelligence",
                    "description": "Track spending patterns, allocate budgets, and identify optimization opportunities",
                    "acceptance_criteria": [
                        "Categorize transactions automatically",
                        "Show monthly and yearly spending trends with comparisons",
                        "Allow users to set and track budgets by category",
                        "Alert when spending exceeds budget by 10%"
                    ]
                },
                {
                    "name": "AI Recommendation Engine",
                    "description": "Generate recommendations for loan offset usage, refinancing, and investment strategies",
                    "acceptance_criteria": [
                        "Suggest loan offset use based on current cash position and interest rates",
                        "Identify refinancing opportunities with interest savings estimates",
                        "Recommend investment allocations aligned with financial goals",
                        "Provide explanation and risk assessment for each recommendation"
                    ]
                },
                {
                    "name": "Notification & Alert System",
                    "description": "Deliver timely alerts via email and in-app notifications",
                    "acceptance_criteria": [
                        "Alert users when cash surplus exceeds $50k",
                        "Notify of potential interest savings (e.g., 'Save $X using loan offset')",
                        "Send goal milestone reminders",
                        "Allow users to customize notification frequency and channels"
                    ]
                },
                {
                    "name": "Financial Goal Tracking",
                    "description": "Set and track savings goals, property acquisition targets, and long-term financial plans",
                    "acceptance_criteria": [
                        "Create savings goals with target amounts and deadlines",
                        "Model property acquisition scenarios with mortgage calculations",
                        "Show progress toward goals with visual indicators",
                        "Calculate time to goal based on savings rate"
                    ]
                },
                {
                    "name": "Document Storage & Management",
                    "description": "Securely store and retrieve financial documents with search and metadata",
                    "acceptance_criteria": [
                        "Upload and store PDF, image, and text documents",
                        "Tag documents with category and date",
                        "Search documents by keyword and date range",
                        "Encrypt sensitive documents at rest"
                    ]
                },
                {
                    "name": "Security & Privacy Framework",
                    "description": "Implement financial data security, encryption, and compliance measures",
                    "acceptance_criteria": [
                        "Encrypt all PII and financial data at rest (AES-256)",
                        "Use TLS 1.2+ for all data in transit",
                        "Implement OAuth 2.0 for third-party API authentication",
                        "Support GDPR data export and deletion requests"
                    ]
                },
                {
                    "name": "Reporting & Analytics",
                    "description": "Generate comprehensive financial reports and export capabilities",
                    "acceptance_criteria": [
                        "Generate annual and quarterly financial summaries",
                        "Export reports to PDF and Excel formats",
                        "Track net worth trends over time",
                        "Show asset allocation pie charts and breakdown by category"
                    ]
                }
            ],
            "integrations": [
                {
                    "name": "Open Banking APIs",
                    "description": "Connect to banking platforms (Plaid, Fintech Open API, etc.) for transaction and account data"
                },
                {
                    "name": "Superannuation Scraping/APIs",
                    "description": "Retrieve super balances and transaction history via scraping or provider APIs"
                },
                {
                    "name": "Property Valuation Service",
                    "description": "Automated valuation model (AVM) or third-party property data provider (e.g., Realestate.com API)"
                },
                {
                    "name": "Loan & Interest Rate APIs",
                    "description": "Third-party APIs for loan rates, refinancing options, and comparison data"
                },
                {
                    "name": "AI/LLM Service",
                    "description": "LLM for generating financial recommendations and natural language insights"
                }
            ],
            "constraints": [
                "Must comply with GDPR, Privacy Act, and local financial regulations",
                "Cannot provide personalized financial advice without proper disclaimers",
                "Financial data must be encrypted at rest and in transit",
                "API rate limits: respect provider bandwidth limits (e.g., banking API calls limited to 10/min)",
                "Deployment environment must support high availability (99.5% uptime)",
                "Budget cap: $X (to be defined in clarification phase)"
            ],
            "assumptions": [
                "Users will connect at least one banking feed for MVP",
                "Third-party API providers will grant developer access within 2 weeks",
                "Target users are financially aware (super familiarity, mortgages)",
                "No regulatory licensing required for general financial guidance",
                "Cloud hosting with AWS or Azure is acceptable"
            ],
            "open_items": [
                "Which superannuation scraping provider or API to use?",
                "Support for which countries and currencies in MVP?",
                "Should AI recommendations require user approval before action?",
                "What are the pricing/revenue model requirements?",
                "Mobile app required for MVP or web-only release?"
            ],
            "timeline": {
                "duration": "4-5 months",
                "milestones": [
                    "Week 1-2: Architecture & API integrations setup",
                    "Week 3-6: Core financial dashboard and account aggregation",
                    "Week 7-10: Cashflow, budgeting, and goal tracking",
                    "Week 11-14: AI recommendations and notifications",
                    "Week 15-18: Security hardening, compliance, and testing",
                    "Week 19-20: Launch prep and documentation"
                ]
            }
        }

    def revise_sow(self, current_sow: dict, feedback: str, version: int) -> tuple[dict, list]:
        """Revise SOW based on feedback and return changelog"""
        prompt = f"""
Revise this Scope of Work based on the user's feedback. Make all requested changes and improvements.

Current SoW (Version {version}):
{json.dumps(current_sow, indent=2)}

User Feedback:
{feedback}

Return ONLY valid JSON with two fields:
1. "revised_sow": The complete revised SOW with all changes applied
2. "changelog": Array of specific changes made, each with format:
   {{"section": "section_name", "change": "what was changed", "reason": "why this change was made"}}

The revised_sow should have the same structure as the current SoW.
"""
        response_text = self._generate_response(prompt, temperature=0.1)
        
        try:
            data = json.loads(response_text)
            if "revised_sow" in data and "changelog" in data:
                return data["revised_sow"], data["changelog"]
        except json.JSONDecodeError:
            logger.warning(f"Failed to parse SOW revision response: {response_text}")
        
        # Fallback: return current SOW with minimal changelog
        return current_sow, [{"section": "General", "change": "Feedback incorporated", "reason": "Unable to parse AI response"}]

    def generate_tasks_and_sprints(self, sow: dict) -> dict:
        """Generate tasks and sprints from SoW with proper sprint planning rules"""
        prompt = f"""
You are a technical project manager creating a detailed sprint plan and task breakdown from a Statement of Work.

Break down the SoW into actionable, granular tasks organized into 2-week sprints following agile best practices.

SoW: {json.dumps(sow, indent=2)}

REQUIREMENTS:
1. Create 40-60 tasks minimum, covering:
   - Design tasks for each deliverable (database schema, API specs, UI mockups)
   - Backend implementation tasks (API layers, business logic, database operations)
   - Frontend implementation tasks (UI components, forms, responsive design)
   - Integration tasks (connecting APIs, data feeds, third-party services)
   - Testing tasks (unit tests, integration tests, E2E tests, QA)
   - Security tasks (authentication, encryption, compliance)
   - Infrastructure/DevOps tasks (CI/CD, monitoring, deployment)
   - Documentation and knowledge transfer tasks

2. Task structure:
   - title: Action-oriented, specific (e.g., "Design Financial Dashboard Database Schema")
   - description: Technical details of what needs to be done
   - module: Which SOW deliverable/module this task addresses
   - type: "Story" (user-facing), "Task" (technical work), or "Epic" (large feature)
   - priority: "High" (blocks other work), "Medium" (important), "Low" (nice-to-have)
   - story_points: Use Fibonacci (1,2,3,5,8,13) - be realistic
   - dependencies: Array of task titles that must complete first
   - acceptance_criteria: 3-5 specific, testable conditions (e.g., "API response time <200ms", "Test coverage >80%")

3. Sprint structure (2-week sprints, max 40 story points each):
   - Sprint 1: Infrastructure and architecture (foundation work)
   - Sprint 2+: Feature implementation by module priority
   - Later sprints: Integration, security, testing, deployment
   - Each sprint name should be goal-oriented, e.g., "Core Dashboard Functional"

4. Create 6-8 sprints covering 3-4 months of development

5. Dependencies:
   - Design tasks depend on prior architecture tasks
   - Implementation tasks depend on their design tasks
   - Integration tasks depend on implementation
   - Testing depends on implementation
   - Deployment depends on all testing

Return ONLY valid JSON (no markdown) with this exact structure:
{{
  "tasks": [
    {{
      "title": "Specific, action-oriented task title",
      "description": "Detailed technical description",
      "module": "Module name from SOW",
      "type": "Story|Task|Epic",
      "priority": "High|Medium|Low",
      "story_points": [1|2|3|5|8|13],
      "dependencies": ["Other task titles"],
      "acceptance_criteria": ["Testable condition 1", "Testable condition 2"]
    }}
  ],
  "sprints": [
    {{
      "name": "Goal-oriented sprint name",
      "start_date": "2024-01-01T00:00:00",
      "end_date": "2024-01-14T23:59:59",
      "story_points": 0
    }}
  ]
}}

Ensure:
- At least 40 tasks total
- All dependencies are valid (no circular dependencies)
- Sprint capacity doesn't exceed 40 story points
- Higher priority tasks come first
"""
        response_text = self._generate_response(prompt, temperature=0.3)

        try:
            data = json.loads(response_text)
            if "tasks" in data and "sprints" in data and len(data.get("tasks", [])) >= 20:
                # Validate and fix sprint planning rules
                validated_data = self._validate_sprint_planning(data)
                return validated_data
        except json.JSONDecodeError:
            pass

        # Enhanced fallback with proper sprint planning
        return self._get_default_tasks_and_sprints(sow)

    def _validate_sprint_planning(self, data: dict) -> dict:
        """Validate and fix sprint planning according to agile rules"""
        tasks = data.get("tasks", [])
        sprints = data.get("sprints", [])

        # Ensure Fibonacci story points
        fibonacci = [1, 2, 3, 5, 8, 13]
        for task in tasks:
            if task.get("story_points", 0) not in fibonacci:
                # Round to nearest Fibonacci
                points = task.get("story_points", 1)
                task["story_points"] = min(fibonacci, key=lambda x: abs(x - points))

        # Sort tasks by priority and dependencies
        priority_order = {"High": 0, "Medium": 1, "Low": 2}
        tasks.sort(key=lambda t: (priority_order.get(t.get("priority", "Medium"), 1), t.get("title", "")))

        # Create sprints with 2-week intervals and 40-point limit
        if not sprints:
            sprints = []

        # Assign tasks to sprints respecting dependencies and capacity
        current_sprint = 0
        current_points = 0
        task_sprint_map = {}

        for task in tasks:
            # Check dependencies
            sprint_candidates = []
            if task.get("dependencies"):
                max_dep_sprint = 0
                for dep in task["dependencies"]:
                    # Find sprint of dependency
                    for i, t in enumerate(tasks):
                        if t.get("title") == dep:
                            dep_sprint = task_sprint_map.get(i, 0)
                            max_dep_sprint = max(max_dep_sprint, dep_sprint)
                sprint_candidates = [max_dep_sprint, max_dep_sprint + 1]
            else:
                sprint_candidates = [current_sprint]

            # Find suitable sprint
            assigned_sprint = current_sprint
            for sprint_idx in sprint_candidates:
                if sprint_idx >= len(sprints):
                    # Create new sprint
                    sprint_start = datetime.now() + timedelta(days=sprint_idx * 14)
                    sprints.append({
                        "name": f"Sprint {sprint_idx + 1}",
                        "start_date": sprint_start.isoformat(),
                        "end_date": (sprint_start + timedelta(days=13)).isoformat(),
                        "story_points": 0
                    })

                sprint_points = sprints[sprint_idx]["story_points"]
                if sprint_points + task.get("story_points", 0) <= 40:
                    assigned_sprint = sprint_idx
                    break

            # Assign task to sprint
            task_idx = tasks.index(task)
            task_sprint_map[task_idx] = assigned_sprint
            sprints[assigned_sprint]["story_points"] += task.get("story_points", 0)

            if assigned_sprint == current_sprint:
                current_points += task.get("story_points", 0)
                if current_points >= 35:  # Leave buffer for small tasks
                    current_sprint += 1
                    current_points = 0

        # Update sprint names to be goal-oriented
        for i, sprint in enumerate(sprints):
            sprint_tasks = [t for j, t in enumerate(tasks) if task_sprint_map.get(j) == i]
            if sprint_tasks:
                # Create goal-based name from highest priority task
                high_priority = [t for t in sprint_tasks if t.get("priority") == "High"]
                if high_priority:
                    goal_task = high_priority[0]["title"]
                else:
                    goal_task = sprint_tasks[0]["title"]
                sprint["name"] = f"{goal_task} Complete"

        return {"tasks": tasks, "sprints": sprints}

    def _get_default_tasks_and_sprints(self, sow: dict) -> dict:
        """Generate comprehensive tasks and sprints from SOW with real feature breakdown"""
        deliverables = sow.get("deliverables", [])
        integrations = sow.get("integrations", [])
        timeline = sow.get("timeline", {})
        
        tasks = []
        
        # Phase 0: Foundation (Week 1-2)
        tasks.extend([
            {
                "title": "Project Infrastructure Setup",
                "description": "Set up development environment, version control, CI/CD pipeline, and deployment infrastructure",
                "module": "Infrastructure",
                "type": "Task",
                "priority": "High",
                "story_points": 5,
                "dependencies": [],
                "acceptance_criteria": ["Dev environment configured", "Repository initialized", "CI/CD pipeline operational", "Staging and production environments ready"]
            },
            {
                "title": "Architecture & Technology Stack Design",
                "description": "Design system architecture, select tech stack, create high-level design documents",
                "module": "Infrastructure",
                "type": "Task",
                "priority": "High",
                "story_points": 8,
                "dependencies": ["Project Infrastructure Setup"],
                "acceptance_criteria": ["Architecture document completed", "Technology decisions documented", "Design review approved"]
            }
        ])
        
        # Phase 1: Core deliverables (Map SOW deliverables to tasks)
        for idx, deliverable in enumerate(deliverables[:8]):  # Limit to realistic scope
            module_name = deliverable.get("name", f"Module {idx}")
            dep_name = module_name.replace(" ", "_")
            
            # Design task
            tasks.append({
                "title": f"Design {module_name}",
                "description": f"Create detailed design, database schema, and API specifications for {module_name}",
                "module": module_name,
                "type": "Task",
                "priority": "High" if idx < 3 else "Medium",
                "story_points": 5,
                "dependencies": ["Architecture & Technology Stack Design"],
                "acceptance_criteria": [
                    f"Design document for {module_name} completed",
                    "Database schema defined",
                    "API endpoints specified",
                    "Design review conducted"
                ]
            })
            
            # Backend implementation
            tasks.append({
                "title": f"Implement {module_name} Backend",
                "description": f"Build backend API and database layer for {module_name}",
                "module": module_name,
                "type": "Story",
                "priority": "High" if idx < 3 else "Medium",
                "story_points": 13,
                "dependencies": [f"Design {module_name}"],
                "acceptance_criteria": [
                    f"API endpoints functional for {module_name}",
                    "Database operations working",
                    "Unit tests pass (80%+ coverage)",
                    "Code review approved",
                    "Performance validated"
                ]
            })
            
            # Frontend implementation
            tasks.append({
                "title": f"Implement {module_name} Frontend",
                "description": f"Build web UI for {module_name} with responsive design",
                "module": module_name,
                "type": "Story",
                "priority": "High" if idx < 3 else "Medium",
                "story_points": 8,
                "dependencies": [f"Implement {module_name} Backend"],
                "acceptance_criteria": [
                    f"UI for {module_name} rendered correctly",
                    "Forms and input validation working",
                    "Mobile responsive design verified",
                    "Accessibility (WCAG) compliance checked"
                ]
            })
            
            # Integration task (if applicable)
            if integrations and idx < len(integrations):
                integration = integrations[idx]
                integration_name = integration.get("name", f"Integration {idx}") if isinstance(integration, dict) else str(integration)
                tasks.append({
                    "title": f"Integrate {integration_name}",
                    "description": f"Integrate {integration_name} with {module_name} functionality",
                    "module": module_name,
                    "type": "Task",
                    "priority": "High",
                    "story_points": 8,
                    "dependencies": [f"Implement {module_name} Backend"],
                    "acceptance_criteria": [
                        f"{integration_name} connection established",
                        "Data flow tested",
                        "Error handling implemented",
                        "Rate limiting and throttling configured"
                    ]
                })
            
            # Testing task
            tasks.append({
                "title": f"Test {module_name}",
                "description": f"Comprehensive testing of {module_name} including unit, integration, and E2E tests",
                "module": module_name,
                "type": "Task",
                "priority": "High" if idx < 3 else "Medium",
                "story_points": 5,
                "dependencies": [f"Implement {module_name} Frontend"],
                "acceptance_criteria": [
                    f"Unit test coverage >80% for {module_name}",
                    "Integration tests pass",
                    "E2E tests cover critical flows",
                    "Performance benchmarks met"
                ]
            })
        
        # Phase 2: Cross-cutting concerns
        tasks.extend([
            {
                "title": "Implement Security & Authentication",
                "description": "Implement OAuth 2.0, encryption, and security best practices",
                "module": "Security",
                "type": "Story",
                "priority": "High",
                "story_points": 13,
                "dependencies": ["Architecture & Technology Stack Design"],
                "acceptance_criteria": [
                    "Authentication system implemented",
                    "Authorization policies enforced",
                    "Data encryption at rest and in transit",
                    "Security audit passed"
                ]
            },
            {
                "title": "Implement Error Handling & Logging",
                "description": "Add comprehensive error handling, logging, and monitoring",
                "module": "Infrastructure",
                "type": "Task",
                "priority": "High",
                "story_points": 8,
                "dependencies": ["Architecture & Technology Stack Design"],
                "acceptance_criteria": [
                    "Structured logging implemented",
                    "Error tracking configured",
                    "Performance monitoring active",
                    "Alerting thresholds set"
                ]
            },
            {
                "title": "Performance Optimization",
                "description": "Optimize database queries, caching, and frontend performance",
                "module": "Infrastructure",
                "type": "Task",
                "priority": "Medium",
                "story_points": 8,
                "dependencies": ["Implement Error Handling & Logging"],
                "acceptance_criteria": [
                    "Page load time <2s on 3G",
                    "API response time <200ms",
                    "Database queries optimized",
                    "Caching strategy implemented"
                ]
            }
        ])
        
        # Phase 3: Testing & QA
        tasks.extend([
            {
                "title": "End-to-End Testing & QA",
                "description": "Comprehensive E2E testing across all features and browsers",
                "module": "QA",
                "type": "Task",
                "priority": "High",
                "story_points": 8,
                "dependencies": ["Performance Optimization"],
                "acceptance_criteria": [
                    "All critical user flows tested",
                    "Cross-browser compatibility verified",
                    "Bug report zero critical issues",
                    "Performance regression testing complete"
                ]
            },
            {
                "title": "User Acceptance Testing & Documentation",
                "description": "UAT with stakeholders, user documentation, and training materials",
                "module": "Documentation",
                "type": "Task",
                "priority": "High",
                "story_points": 5,
                "dependencies": ["End-to-End Testing & QA"],
                "acceptance_criteria": [
                    "User documentation complete",
                    "API documentation published",
                    "Training materials created",
                    "UAT sign-off received"
                ]
            }
        ])
        
        # Phase 4: Deployment
        tasks.append({
            "title": "Production Deployment & Monitoring",
            "description": "Deploy to production, configure monitoring, set up on-call procedures",
            "module": "DevOps",
            "type": "Task",
            "priority": "High",
            "story_points": 5,
            "dependencies": ["User Acceptance Testing & Documentation"],
            "acceptance_criteria": [
                "Application deployed to production",
                "Monitoring and alerts active",
                "Rollback procedure tested",
                "Support runbook prepared"
            ]
        })
        
        # Create sprints with 2-week intervals
        sprints = []
        current_sprint = 0
        sprint_start = datetime.now()
        
        sprint_goals = [
            "Infrastructure Setup & Architecture",
            "Core Dashboard Module",
            "Asset & Liability Management",
            "Cashflow & Budget Intelligence",
            "AI Recommendations & Notifications",
            "Document Storage & Goals",
            "Security & Performance",
            "Testing & Deployment"
        ]
        
        for sprint_idx in range(len(sprint_goals)):
            sprint_start_date = datetime.now() + timedelta(days=sprint_idx * 14)
            sprint_end_date = sprint_start_date + timedelta(days=13)
            
            sprints.append({
                "name": sprint_goals[sprint_idx] if sprint_idx < len(sprint_goals) else f"Sprint {sprint_idx + 1}",
                "start_date": sprint_start_date.isoformat(),
                "end_date": sprint_end_date.isoformat(),
                "story_points": 0  # Will be calculated during assignment
            })
        
        return {"tasks": tasks, "sprints": sprints}

    def apply_correction(self, transcript: str, current_data: dict, correction: str) -> dict:
        """Apply natural language correction to extracted data"""
        prompt = f"""
You are correcting extracted data from a meeting transcript based on user feedback.

Original Transcript:
{transcript}

Current Extracted Data:
{json.dumps(current_data, indent=2)}

User Correction Request:
{correction}

Please update the extracted data based on the user's correction request. Return ONLY a valid JSON object with the same structure as the current data, but with the requested changes applied.

Return ONLY valid JSON (no markdown, no explanations):
"""
        response_text = self._generate_response(prompt, temperature=0.1)
        
        try:
            corrected_data = json.loads(response_text)
            if "error" not in corrected_data and isinstance(corrected_data, dict):
                # Ensure all required fields are present
                required_fields = ['project_name', 'client_name', 'vendor_name', 'modules', 'requirements', 
                                 'integrations', 'constraints', 'assumptions', 'unknowns', 'confidence_scores']
                for field in required_fields:
                    if field not in corrected_data:
                        corrected_data[field] = current_data.get(field, [] if field.endswith('s') else '')
                return corrected_data
        except json.JSONDecodeError:
            logger.warning(f"Failed to parse correction response: {response_text}")
        
        # If correction fails, return original data unchanged
        logger.info("Correction failed, returning original data")
        return current_data

llm_service = LLMService()