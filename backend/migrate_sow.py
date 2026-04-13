#!/usr/bin/env python3
"""
Database migration script to add new columns to sow table for enhanced Stage 3 functionality.
Run this script to update the database schema.
"""

import sqlite3

def migrate_sow_table():
    """Add new columns to sow table"""

    # Connect to database
    conn = sqlite3.connect('meeting_intelligence.db')
    cursor = conn.cursor()

    try:
        # Check if columns already exist
        cursor.execute("PRAGMA table_info(sows)")
        columns = [column[1] for column in cursor.fetchall()]

        # Add new columns if they don't exist
        if 'changelog' not in columns:
            print("Adding changelog column...")
            cursor.execute("ALTER TABLE sows ADD COLUMN changelog TEXT DEFAULT '[]'")

        if 'approved' not in columns:
            print("Adding approved column...")
            cursor.execute("ALTER TABLE sows ADD COLUMN approved BOOLEAN DEFAULT 0")

        conn.commit()
        print("Migration completed successfully!")

    except Exception as e:
        print(f"Migration failed: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()

if __name__ == "__main__":
    print("Starting database migration for sows table...")
    migrate_sow_table()
    print("Migration complete!")