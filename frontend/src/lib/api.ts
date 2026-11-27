
const API_URL = 'http://localhost:8000';

export interface Message {
    id: number;
    conversation_id: string;
    role: 'user' | 'assistant';
    content: string;
    created_at: string;
    file_url?: string;
    file_name?: string;
}

export interface Conversation {
    id: string;
    user_id: string;
    title: string;
    updated_at: string;
}

export interface GenerateResponse {
    response: string;
}

export interface UploadResponse {
    status: string;
    message: string;
}

export const api = {
    // History Endpoints
    async getConversations(userId: string = 'default'): Promise<Conversation[]> {
        const res = await fetch(`${API_URL}/history/conversations/${userId}`);
        if (!res.ok) throw new Error('Failed to fetch conversations');
        return res.json();
    },

    async createConversation(title: string): Promise<Conversation> {
        const res = await fetch(`${API_URL}/history/conversations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title }),
        });
        if (!res.ok) throw new Error('Failed to create conversation');
        return res.json();
    },

    async getMessages(conversationId: string): Promise<Message[]> {
        const res = await fetch(`${API_URL}/history/messages/${conversationId}`);
        if (!res.ok) throw new Error('Failed to fetch messages');
        return res.json();
    },

    async deleteConversation(conversationId: string): Promise<void> {
        const res = await fetch(`${API_URL}/history/conversations/${conversationId}`, {
            method: 'DELETE',
        });
        if (!res.ok) throw new Error('Failed to delete conversation');
    },

    // Chat & Upload
    async sendMessage(prompt: string, conversationId: string, useRag: boolean = false): Promise<string> {
        const res = await fetch(`${API_URL}/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                prompt,
                conversation_id: conversationId,
                use_rag: useRag,
            }),
        });
        if (!res.ok) throw new Error('Failed to send message');
        const data: GenerateResponse = await res.json();
        return data.response;
    },

    async uploadDocument(file: File): Promise<UploadResponse> {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch(`${API_URL}/upload`, {
            method: 'POST',
            body: formData,
        });
        if (!res.ok) throw new Error('Failed to upload document');
        return res.json();
    }
};
