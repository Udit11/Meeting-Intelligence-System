from atlassian import Jira
from app.models import JiraConfig
from app.database import SessionLocal
import json
import requests
from requests.auth import HTTPBasicAuth

db = SessionLocal()
config = db.query(JiraConfig).filter(JiraConfig.project_id == 1).first()

if config:
    # Try v2 API endpoint (for Server/Data Center)
    url = f"https://{config.domain}/rest/api/2/issue"
    
    headers = {
        "Content-Type": "application/json",
    }
    
    payload = {
        "fields": {
            "project": {
                "key": "KAN"
            },
            "summary": "Test Epic V2",
            "issuetype": {
                "name": "Epic"
            },
            "description": "Test via Jira v2 API"
        }
    }
    
    print(f"Attempting v2 API POST to {url}")
    print(f"Payload: {json.dumps(payload, indent=2)}")
    
    # Use basic auth with email and API token
    auth = HTTPBasicAuth(config.email, config.api_token)
    
    try:
        response = requests.post(url, json=payload, headers=headers, auth=auth)
        print(f"Status code: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code == 201:
            result = response.json()
            print(f"Success! Created: {result.get('key')}")
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
else:
    print("No JiraConfig found")
