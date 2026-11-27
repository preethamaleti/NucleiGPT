import { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, FileText, Image, X, Atom, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  file_url?: string | null;
  file_name?: string | null;
  created_at: string;
}

interface ChatInterfaceProps {
  conversationId: string | null;
  onConversationCreated: (id: string) => void;
}

export function ChatInterface({ conversationId, onConversationCreated }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  useEffect(() => {
    if (conversationId) {
      fetchMessages();
    } else {
      setMessages([]);
    }
  }, [conversationId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const fetchMessages = async () => {
    if (!conversationId) return;

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching messages:', error);
    } else if (data) {
      const typedMessages: Message[] = data.map(m => ({
        id: m.id,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        file_url: m.file_url,
        file_name: m.file_name,
        created_at: m.created_at,
      }));
      setMessages(typedMessages);
    }
  };

  const uploadFile = async (file: File): Promise<string | null> => {
    if (!user) return null;

    const fileExt = file.name.split('.').pop();
    const filePath = `${user.id}/${Date.now()}.${fileExt}`;

    const { error } = await supabase.storage
      .from('research-files')
      .upload(filePath, file);

    if (error) {
      toast.error('Failed to upload file');
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('research-files')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const createConversation = async (): Promise<string | null> => {
    if (!user) return null;

    const { data, error } = await supabase
      .from('conversations')
      .insert({ user_id: user.id, title: input.slice(0, 50) || 'New Research' })
      .select()
      .single();

    if (error) {
      toast.error('Failed to create conversation');
      return null;
    }

    onConversationCreated(data.id);
    return data.id;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !selectedFile) || isLoading || !user) return;

    setIsLoading(true);
    let currentConversationId = conversationId;

    // Create conversation if needed
    if (!currentConversationId) {
      currentConversationId = await createConversation();
      if (!currentConversationId) {
        setIsLoading(false);
        return;
      }
    }

    // Upload file if selected
    let fileUrl: string | null = null;
    let fileName: string | null = null;
    if (selectedFile) {
      fileUrl = await uploadFile(selectedFile);
      fileName = selectedFile.name;
    }

    // Add user message
    const { data: savedUserMessage, error: userMsgError } = await supabase
      .from('messages')
      .insert({
        conversation_id: currentConversationId,
        role: 'user',
        content: input || `Uploaded file: ${fileName}`,
        file_url: fileUrl,
        file_name: fileName,
      })
      .select()
      .single();

    if (userMsgError || !savedUserMessage) {
      toast.error('Failed to send message');
      setIsLoading(false);
      return;
    }

    const typedUserMessage: Message = {
      id: savedUserMessage.id,
      role: savedUserMessage.role as 'user' | 'assistant',
      content: savedUserMessage.content,
      file_url: savedUserMessage.file_url,
      file_name: savedUserMessage.file_name,
      created_at: savedUserMessage.created_at,
    };

    setMessages(prev => [...prev, typedUserMessage]);
    setInput('');
    setSelectedFile(null);

    // Get AI response
    try {
      // If we have a selected file, upload it to the RAG backend first
      if (selectedFile) {
        try {
          await api.uploadDocument(selectedFile);
          toast.success('Document indexed for RAG');
        } catch (uploadError) {
          console.error('RAG Upload failed:', uploadError);
          toast.error('Failed to index document for RAG');
        }
      }

      const assistantContent = await api.sendMessage(
        input || (selectedFile ? `Analyze this document: ${selectedFile.name}` : ''),
        !!selectedFile // Enable RAG if a file is selected (or previously uploaded - simplified for now to just current file context)
      );

      // Save assistant message
      const { data: savedAssistantMessage, error: assistantMsgError } = await supabase
        .from('messages')
        .insert({
          conversation_id: currentConversationId,
          role: 'assistant',
          content: assistantContent,
        })
        .select()
        .single();

      if (!assistantMsgError && savedAssistantMessage) {
        const typedAssistantMessage: Message = {
          id: savedAssistantMessage.id,
          role: savedAssistantMessage.role as 'user' | 'assistant',
          content: savedAssistantMessage.content,
          file_url: savedAssistantMessage.file_url,
          file_name: savedAssistantMessage.file_name,
          created_at: savedAssistantMessage.created_at,
        };
        setMessages(prev => [...prev, typedAssistantMessage]);
      }

      // Update conversation title
      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', currentConversationId);

    } catch (error: any) {
      console.error('AI Error:', error);
      toast.error('Failed to get AI response');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        toast.error('File size must be less than 10MB');
        return;
      }
      setSelectedFile(file);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-background">
      {/* Messages Area */}
      <ScrollArea className="flex-1 p-6" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center animate-fade-in">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center mb-6 animate-pulse-glow">
              <Atom className="w-10 h-10 text-primary" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">
              Nuclear Science Research Assistant
            </h2>
            <p className="text-muted-foreground max-w-md mb-8">
              Upload research papers to extract structured information, or ask questions about nuclear physics, radiation, reactors, and more.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl">
              {[
                'Explain nuclear fission process',
                'What is radioactive decay?',
                'Compare PWR and BWR reactors',
                'Extract data from my research paper',
              ].map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => setInput(prompt)}
                  className="p-4 rounded-xl border border-border bg-card/50 hover:bg-card hover:border-primary/30 transition-all text-left text-sm text-muted-foreground hover:text-foreground"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6 max-w-4xl mx-auto">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-4 animate-fade-in",
                  message.role === 'assistant' ? 'flex-row' : 'flex-row-reverse'
                )}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className={cn(
                  "w-9 h-9 rounded-xl flex items-center justify-center shrink-0",
                  message.role === 'assistant'
                    ? "bg-primary/20 text-primary"
                    : "bg-accent/20 text-accent"
                )}>
                  {message.role === 'assistant' ? (
                    <Atom className="w-5 h-5" />
                  ) : (
                    <span className="text-sm font-semibold">U</span>
                  )}
                </div>
                <div className={cn(
                  "flex-1 rounded-2xl px-5 py-4 max-w-[80%]",
                  message.role === 'assistant'
                    ? "bg-card border border-border"
                    : "bg-primary/10 border border-primary/20"
                )}>
                  {message.file_name && (
                    <div className="flex items-center gap-2 mb-3 p-2 rounded-lg bg-muted/50">
                      <FileText className="w-4 h-4 text-primary" />
                      <span className="text-sm text-muted-foreground">{message.file_name}</span>
                    </div>
                  )}
                  <p className="text-foreground whitespace-pre-wrap leading-relaxed">
                    {message.content}
                  </p>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-4 animate-fade-in">
                <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center">
                  <Atom className="w-5 h-5 text-primary animate-spin" />
                </div>
                <div className="bg-card border border-border rounded-2xl px-5 py-4">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing...</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      {/* Input Area */}
      <div className="p-4 border-t border-border bg-card/50 backdrop-blur-sm">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
          {selectedFile && (
            <div className="mb-3 flex items-center gap-2 p-3 rounded-lg bg-muted/50 border border-border">
              {selectedFile.type.startsWith('image/') ? (
                <Image className="w-4 h-4 text-primary" />
              ) : (
                <FileText className="w-4 h-4 text-primary" />
              )}
              <span className="flex-1 text-sm truncate text-foreground">{selectedFile.name}</span>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="text-muted-foreground hover:text-destructive transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="flex items-end gap-3">
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              accept=".pdf,.txt,.doc,.docx,.png,.jpg,.jpeg"
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </Button>
            <div className="flex-1 relative">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                placeholder="Ask about nuclear science or upload a research paper..."
                className="w-full min-h-[52px] max-h-32 px-4 py-3.5 rounded-xl border border-border bg-secondary/50 text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all"
                rows={1}
              />
            </div>
            <Button
              type="submit"
              variant="glow"
              size="icon"
              disabled={(!input.trim() && !selectedFile) || isLoading}
              className="shrink-0 h-[52px] w-[52px]"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
