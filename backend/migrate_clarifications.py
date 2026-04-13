#!/usr/bin/env python3
"""
Database migration script to add new columns to clarifications table for enhanced Stage 2 functionality.
Run this script to update the database schema.
"""

import sqlite3
from datetime import datetime

def migrate_clarifications_table():
    """Add new columns to clarifications table"""

    # Connect to database
    conn = sqlite3.connect('meeting_intelligence.db')
    cursor = conn.cursor()

    try:
        # Check if columns already exist
        cursor.execute("PRAGMA table_info(clarifications)")
        columns = [column[1] for column in cursor.fetchall()]

        # Add new columns if they don't exist
        if 'status' not in columns:
            print("Adding status column...")
            cursor.execute("ALTER TABLE clarifications ADD COLUMN status TEXT DEFAULT 'active'")

        if 'skip_reason' not in columns:
            print("Adding skip_reason column...")
            cursor.execute("ALTER TABLE clarifications ADD COLUMN skip_reason TEXT")

        if 'parent_question_id' not in columns:
            print("Adding parent_question_id column...")
            cursor.execute("ALTER TABLE clarifications ADD COLUMN parent_question_id INTEGER REFERENCES clarifications(id)")

        if 'is_user_question' not in columns:
            print("Adding is_user_question column...")
            cursor.execute("ALTER TABLE clarifications ADD COLUMN is_user_question BOOLEAN DEFAULT 0")

        if 'created_at' not in columns:
            print("Adding created_at column...")
            cursor.execute("ALTER TABLE clarifications ADD COLUMN created_at DATETIME")
            # Set default values for existing records
            cursor.execute("UPDATE clarifications SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL")

        if 'updated_at' not in columns:
            print("Adding updated_at column...")
            cursor.execute("ALTER TABLE clarifications ADD COLUMN updated_at DATETIME")
            # Set default values for existing records
            cursor.execute("UPDATE clarifications SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL")

        # Update existing records to have proper status
        print("Updating existing records...")
        cursor.execute("""
            UPDATE clarifications
            SET status = CASE
                WHEN resolved = 1 THEN 'resolved'
                ELSE 'active'
            END,
            updated_at = CURRENT_TIMESTAMP
            WHERE status IS NULL OR status = ''
        """)

        conn.commit()
        print("Migration completed successfully!")

    except Exception as e:
        print(f"Migration failed: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()

if __name__ == "__main__":
    print("Starting database migration for clarifications table...")
    migrate_clarifications_table()
    print("Migration complete!")