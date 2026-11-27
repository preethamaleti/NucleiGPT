import sqlite3
import json
from datetime import datetime

DB_NAME = "chat_history.db"

def init_db():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    
    # Create conversations table
    c.execute('''
        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            title TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Create messages table
    c.execute('''
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            file_url TEXT,
            file_name TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE
        )
    ''')
    
    conn.commit()
    conn.close()

def get_db_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn

def create_conversation(conversation_id, user_id, title):
    conn = get_db_connection()
    c = conn.cursor()
    c.execute(
        "INSERT INTO conversations (id, user_id, title) VALUES (?, ?, ?)",
        (conversation_id, user_id, title)
    )
    conn.commit()
    conn.close()
    return {"id": conversation_id, "user_id": user_id, "title": title}

def get_conversations(user_id):
    conn = get_db_connection()
    c = conn.cursor()
    c.execute(
        "SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC",
        (user_id,)
    )
    rows = c.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_messages(conversation_id):
    conn = get_db_connection()
    c = conn.cursor()
    c.execute(
        "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        (conversation_id,)
    )
    rows = c.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def add_message(conversation_id, role, content, file_url=None, file_name=None):
    conn = get_db_connection()
    c = conn.cursor()
    c.execute(
        '''INSERT INTO messages (conversation_id, role, content, file_url, file_name) 
           VALUES (?, ?, ?, ?, ?)''',
        (conversation_id, role, content, file_url, file_name)
    )
    # Update conversation timestamp
    c.execute(
        "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (conversation_id,)
    )
    conn.commit()
    conn.close()
    return {"status": "ok"}

def delete_conversation(conversation_id):
    conn = get_db_connection()
    c = conn.cursor()
    c.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))
    conn.commit()
    conn.close()
