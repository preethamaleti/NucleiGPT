import { useState, useEffect } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { ChatArea } from '@/components/layout/ChatArea';
import { api, Conversation } from '@/lib/api';
import { Toaster } from 'sonner';

export default function App() {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [currentChatId, setCurrentChatId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        loadConversations();
    }, []);

    const loadConversations = async () => {
        try {
            const data = await api.getConversations();
            setConversations(data);
            if (data.length > 0 && !currentChatId) {
                // Optional: Auto-select most recent
                // setCurrentChatId(data[0].id);
            }
        } catch (error) {
            console.error('Failed to load history', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleNewChat = async () => {
        try {
            const newChat = await api.createConversation('New Research');
            setConversations([newChat, ...conversations]);
            setCurrentChatId(newChat.id);
        } catch (error) {
            console.error('Failed to create chat', error);
        }
    };

    const handleDeleteChat = async (id: string) => {
        try {
            await api.deleteConversation(id);
            setConversations(conversations.filter(c => c.id !== id));
            if (currentChatId === id) {
                setCurrentChatId(null);
            }
        } catch (error) {
            console.error('Failed to delete chat', error);
        }
    };

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
            <Sidebar
                conversations={conversations}
                currentChatId={currentChatId}
                onSelectChat={setCurrentChatId}
                onNewChat={handleNewChat}
                onDeleteChat={handleDeleteChat}
            />

            <main className="flex-1 flex flex-col min-w-0 bg-background/50 backdrop-blur-sm relative">
                {/* Background Effects */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute top-[-20%] right-[-10%] w-[500px] h-[500px] bg-primary/5 rounded-full blur-3xl opacity-50" />
                    <div className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-3xl opacity-50" />
                </div>

                <ChatArea
                    key={currentChatId} // Force re-mount on chat change to reset state
                    chatId={currentChatId}
                />
            </main>

            <Toaster position="top-right" theme="dark" />
        </div>
    );
}
