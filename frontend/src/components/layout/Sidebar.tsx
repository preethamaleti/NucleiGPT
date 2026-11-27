import { Plus, MessageSquare, Trash2, Atom } from 'lucide-react';
import { Conversation } from '@/lib/api';
import { cn } from '@/lib/utils';

interface SidebarProps {
    conversations: Conversation[];
    currentChatId: string | null;
    onSelectChat: (id: string) => void;
    onNewChat: () => void;
    onDeleteChat: (id: string) => void;
}

export function Sidebar({ conversations, currentChatId, onSelectChat, onNewChat, onDeleteChat }: SidebarProps) {
    return (
        <div className="w-[300px] h-full flex flex-col border-r border-white/5 bg-black/20 backdrop-blur-xl shrink-0">

            {/* Header */}
            <div className="p-6">
                <div className="flex items-center gap-3 mb-8">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-blue-500/20 flex items-center justify-center border border-white/10 shadow-[0_0_15px_rgba(74,222,128,0.1)]">
                        <Atom className="w-6 h-6 text-primary animate-pulse" />
                    </div>
                    <div>
                        <h1 className="font-bold text-lg tracking-tight">Nuclear<span className="text-primary">AI</span></h1>
                        <p className="text-xs text-muted-foreground">Research Assistant</p>
                    </div>
                </div>

                <button
                    onClick={onNewChat}
                    className="w-full flex items-center justify-center gap-2 bg-primary/10 hover:bg-primary/20 border border-primary/20 text-primary py-3 rounded-xl transition-all duration-300 font-medium group"
                >
                    <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
                    <span>New Research</span>
                </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground px-2 mb-3 uppercase tracking-wider">History</h3>

                {conversations.length === 0 ? (
                    <div className="text-center py-10 opacity-50">
                        <p className="text-sm">No recent history</p>
                    </div>
                ) : (
                    conversations.map((chat) => (
                        <div
                            key={chat.id}
                            className={cn(
                                "group relative flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all duration-200 border border-transparent",
                                currentChatId === chat.id
                                    ? "bg-white/5 border-white/10 shadow-lg"
                                    : "hover:bg-white/5 hover:border-white/5"
                            )}
                            onClick={() => onSelectChat(chat.id)}
                        >
                            <MessageSquare className={cn(
                                "w-4 h-4 shrink-0 transition-colors",
                                currentChatId === chat.id ? "text-primary" : "text-muted-foreground group-hover:text-primary/70"
                            )} />

                            <div className="flex-1 min-w-0 overflow-hidden">
                                <p className={cn(
                                    "text-sm font-medium truncate",
                                    currentChatId === chat.id ? "text-white" : "text-muted-foreground group-hover:text-gray-200"
                                )}>
                                    {chat.title || 'Untitled Research'}
                                </p>
                                <p className="text-[10px] text-muted-foreground truncate opacity-60">
                                    {new Date(chat.updated_at).toLocaleDateString()}
                                </p>
                            </div>

                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteChat(chat.id);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/20 hover:text-red-400 rounded-lg transition-all"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ))
                )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-white/5">
                <div className="flex items-center gap-3 p-2 rounded-xl bg-white/5 border border-white/5">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500" />
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">Researcher</p>
                        <p className="text-xs text-muted-foreground">Pro License</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
