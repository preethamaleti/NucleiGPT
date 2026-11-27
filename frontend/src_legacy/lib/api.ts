
const API_URL = 'http://localhost:8000';

export interface GenerateRequest {
    prompt: string;
    use_rag?: boolean;
    max_new_tokens?: number;
    temperature?: number;
    top_p?: number;
}

export interface GenerateResponse {
    response: string;
}

export interface UploadResponse {
    status: string;
    message: string;
}

export const api = {
    async sendMessage(prompt: string, useRag: boolean = false): Promise<string> {
        try {
            const response = await fetch(`${API_URL}/generate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    prompt,
                    use_rag: useRag,
                }),
            });

            if (!response.ok) {
                throw new Error(`API error: ${response.statusText}`);
            }

            const data: GenerateResponse = await response.json();
            return data.response;
        } catch (error) {
            console.error('API sendMessage error:', error);
            throw error;
        }
    },

    async uploadDocument(file: File): Promise<UploadResponse> {
        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch(`${API_URL}/upload`, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                throw new Error(`Upload error: ${response.statusText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('API uploadDocument error:', error);
            throw error;
        }
    }
};
