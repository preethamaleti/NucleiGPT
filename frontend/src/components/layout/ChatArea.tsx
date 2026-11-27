import { useState, useEffect, useRef } from 'react';
import { Send, Upload, Paperclip, Bot, User, FileText, Loader2, Sparkles } from 'lucide-react';
import { api, Message } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface ChatAreaProps {
    chatId: string | null;
}

export function ChatArea({ chatId }: ChatAreaProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (chatId) {
            loadMessages();
        }
    }, [chatId]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const scrollToBottom = () => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    };

    const loadMessages = async () => {
        if (!chatId) return;
        try {
            const msgs = await api.getMessages(chatId);
            setMessages(msgs);
        } catch (error) {
            console.error('Failed to load messages', error);
            toast.error('Failed to load chat history');
        }
    };

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if ((!input.trim() && !file) || isLoading || !chatId) return;

        setIsLoading(true);
        const userMsgContent = input; // capture current input
        setInput(''); // clear input immediately

        // Optimistic Update
        const optimisticMsg: Message = {
            id: Date.now(),
            conversation_id: chatId,
            role: 'user',
            content: userMsgContent || (file ? `Analysing ${file.name}...` : ''),
            created_at: new Date().toISOString(),
            file_name: file?.name,
        };
        setMessages(prev => [...prev, optimisticMsg]);
        setFile(null); // clear file

        try {
            // 1. Upload file if needed
            if (file) {
                try {
                    await api.uploadDocument(file);
                    toast.success('Document indexed');
                } catch (err) {
                    toast.error('Failed to upload document');
                }
            }

            // 2. Send Message
            const response = await api.sendMessage(userMsgContent, chatId, !!file);

            // 3. Add AI Response
            const aiMsg: Message = {
                id: Date.now() + 1,
                conversation_id: chatId,
                role: 'assistant',
                content: response,
                created_at: new Date().toISOString(),
            };
            setMessages(prev => [...prev, aiMsg]);

        } catch (error) {
            console.error('Failed to send message', error);
            toast.error('Failed to get response');
        } finally {
            setIsLoading(false);
        }
    };

    if (!chatId) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-background">
                <div className="w-24 h-24 rounded-3xl bg-primary/5 flex items-center justify-center mb-6 ring-1 ring-primary/20 shadow-[0_0_30px_rgba(74,222,128,0.05)] animate-in zoom-in-50 duration-500">
                    <Sparkles className="w-10 h-10 text-primary opacity-80" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Welcome to NuclearAI</h2>
                <p className="text-muted-foreground max-w-md">
                    Select an existing conversation from the history or start a new research session to begin.
                </p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-background relative z-10 text-card-foreground">

            {/* Messages */}
            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6"
            >
                {messages.map((msg, idx) => (
                    <div
                        key={msg.id || idx}
                        className={cn(
                            "flex gap-4 max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-300",
                            msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                        )}
                    >
                        {/* Avatar */}
                        <div className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border shadow-sm",
                            msg.role === 'assistant'
                                ? "bg-primary/10 border-primary/20 text-primary"
                                : "bg-secondary border-white/5 text-white"
                        )}>
                            {msg.role === 'assistant' ? <Bot className="w-5 h-5" /> : <User className="w-5 h-5" />}
                        </div>

                        {/* Bubble */}
                        <div className={cn(
                            "flex-1 px-5 py-3.5 rounded-2xl shadow-sm text-sm leading-relaxed",
                            msg.role === 'assistant'
                                ? "bg-card border border-border/50"
                                : "bg-primary/90 text-primary-foreground"
                        )}>
                            {msg.file_name && (
                                <div className="flex items-center gap-2 mb-3 p-2 rounded bg-black/10 border border-black/5 text-xs">
                                    <FileText className="w-3.5 h-3.5 opacity-70" />
                                    <span className="opacity-90 font-medium">{msg.file_name}</span>
                                </div>
                            )}
                            <div className="whitespace-pre-wrap">{msg.content}</div>
                        </div>
                    </div>
                ))}

                {isLoading && (
                    <div className="flex gap-4 max-w-3xl mx-auto animate-pulse">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                            <Loader2 className="w-4 h-4 text-primary animate-spin" />
                        </div>
                        <div className="bg-card border border-border/50 px-5 py-3.5 rounded-2xl">
                            <span className="text-sm text-muted-foreground flex items-center gap-2">
                                Thinking <span className="animate-bounce">.</span><span className="animate-bounce delay-75">.</span><span className="animate-bounce delay-150">.</span>
                            </span>
                        </div>
                    </div>
                )}
            </div>

            {/* Input Area */}
            <div className="p-4 border-t border-white/5 bg-background/80 backdrop-blur-lg">
                <form onSubmit={handleSend} className="max-w-3xl mx-auto relative flex items-end gap-2 bg-secondary/50 border border-white/5 rounded-2xl p-2 focus-within:ring-1 focus-within:ring-primary/30 transition-all shadow-lg">

                    <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />

                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={cn(
                            "p-3 rounded-xl hover:bg-white/5 text-muted-foreground hover:text-foreground transition-colors",
                            file && "text-primary bg-primary/10 hover:bg-primary/20"
                        )}
                        title="Upload Document"
                    >
                        {file ? <FileText className="w-5 h-5" /> : <Paperclip className="w-5 h-5" />}
                    </button>

                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSend(e);
                            }
                        }}
                        placeholder={file ? `Ask about ${file.name}...` : "Type a message..."}
                        className="flex-1 bg-transparent border-0 focus:ring-0 resize-none min-h-[44px] max-h-32 py-3 px-2 text-sm placeholder:text-muted-foreground"
                        rows={1}
                    />

                    <button
                        type="submit"
                        disabled={!input.trim() && !file || isLoading}
                        className="p-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-primary/20"
                    >
                        {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                    </button>
                </form>
                <div className="text-center mt-2">
                    <p className="text-[10px] text-muted-foreground/50">AI can make mistakes. Check important info.</p>
                </div>
            </div>
        </div>
    );
}
