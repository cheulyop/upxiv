import { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Plus, History, Loader2, User, ChevronLeft, Globe, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import AnimatedCube from './AnimatedCube';
import { useNavigate } from 'react-router-dom';
import { useChatUI } from '@/context/ChatUIContext';

const API_URL = 'http://localhost:8000';

interface Message {
    role: 'user' | 'assistant';
    content: string;
}

interface Session {
    id: string;
    title: string;
    updated_at: string;
    mode: 'global' | 'paper';
    paper_id?: string;
}

export function GlobalChatBubble() {
    const { isBubbleOpen, openBubble, closeBubble, activeBubbleSessionId } = useChatUI();
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [, setIsLoading] = useState(false);
    const [isStreaming, setIsStreaming] = useState(false);
    
    const { user } = useAuth();
    const navigate = useNavigate();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Sync context active session with local state
    useEffect(() => {
        if (activeBubbleSessionId && isBubbleOpen) {
            loadSession(activeBubbleSessionId);
        } else if (activeBubbleSessionId && !currentSessionId) {
             // Pre-load if we don't have one, even if closed? 
             // Maybe better to just wait for open to avoid stale data.
             // But original logic was:
             // loadSession(activeBubbleSessionId);
        }
    }, [activeBubbleSessionId, isBubbleOpen]);

    // Scroll to bottom
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isStreaming]);

    // Focus input on open
    useEffect(() => {
        if (isBubbleOpen) {
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isBubbleOpen]);

    // Fetch Sessions
    useEffect(() => {
        if (isBubbleOpen && isHistoryOpen && user) {
            fetchSessions();
        }
    }, [isBubbleOpen, isHistoryOpen, user]);

    const fetchSessions = async () => {
        if (!user) return;
        try {
            const res = await fetch(`${API_URL}/chat/sessions?user_id=${user.id}`);
            if (res.ok) {
                const data = await res.json();
                setSessions(data);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleSessionClick = (session: Session) => {
        if (session.paper_id) {
            // Navigate to paper workspace
            navigate(`/paper/${session.paper_id}?session_id=${session.id}`);
            closeBubble();
        } else {
            // Load global session in bubble
            openBubble(session.id); // This updates context, triggers useEffect -> loadSession
        }
    };

    const loadSession = async (sessionId: string) => {
        try {
            setIsLoading(true);
            const res = await fetch(`${API_URL}/chat/sessions/${sessionId}/messages`);
            if (res.ok) {
                const data = await res.json();
                setMessages(data.map((m: any) => ({ role: m.role, content: m.content })));
                setCurrentSessionId(sessionId);
                setIsHistoryOpen(false);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const startNewChat = () => {
        setMessages([]);
        setCurrentSessionId(null);
        setIsHistoryOpen(false);
        inputRef.current?.focus();
    };

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!input.trim() || isStreaming) return;

        const userMsg = input.trim();
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
        setIsStreaming(true);

        try {
            const res = await fetch(`${API_URL}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: messages.concat([{ role: 'user', content: userMsg }]),
                    mode: 'global', // Bubble is always global mode
                    user_id: user?.id,
                    session_id: currentSessionId
                })
            });

            if (!res.ok) throw new Error(res.statusText);
            if (!res.body) throw new Error("No body");

            // Check for Session ID header to update state if it's a new session
            const newSessionId = res.headers.get('X-Session-ID');
            if (newSessionId && !currentSessionId) {
                setCurrentSessionId(newSessionId);
            }

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let assistantMsg = '';

            setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value);
                assistantMsg += chunk;
                
                setMessages(prev => {
                    const newArr = [...prev];
                    newArr[newArr.length - 1] = { role: 'assistant', content: assistantMsg };
                    return newArr;
                });
            }

        } catch (e) {
            console.error(e);
            setMessages(prev => [...prev, { role: 'assistant', content: "Sorry, I encountered an error. Please try again." }]);
        } finally {
            setIsStreaming(false);
            // Refresh sessions list if we just created a new one
            if (!currentSessionId && user) {
                fetchSessions(); // Background refresh
            }
        }
    };

    if (!isBubbleOpen) {
        return (
            <div className="fixed bottom-6 right-6 z-50">
                <Button 
                    onClick={() => openBubble()}
                    size="icon" 
                    className="h-14 w-14 rounded-full shadow-lg bg-primary hover:bg-primary/90 text-primary-foreground transition-all hover:scale-105"
                >
                    <MessageCircle className="h-7 w-7" />
                </Button>
            </div>
        );
    }

    return (
        <div className="fixed bottom-6 right-6 z-50 flex items-end gap-4">
            <Card className="w-[380px] h-[600px] flex flex-col shadow-2xl border-border animate-in slide-in-from-bottom-10 fade-in duration-300 overflow-hidden bg-card">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-border bg-muted/80 backdrop-blur">
                    <div className="flex items-center gap-2">
                        {isHistoryOpen ? (
                            <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-muted" onClick={() => setIsHistoryOpen(false)}>
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                        ) : (
                            <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm text-foreground">Research Assistant</span>
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-1">
                        {isHistoryOpen && (
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted"
                                onClick={startNewChat}
                                title="New Chat"
                            >
                                <Plus className="h-4 w-4" />
                            </Button>
                        )}
                        {!isHistoryOpen && user && (
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted"
                                onClick={() => setIsHistoryOpen(true)}
                                title="Chat History"
                            >
                                <History className="h-4 w-4" />
                            </Button>
                        )}
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted" 
                            onClick={() => closeBubble()}
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-hidden relative bg-card">
                    {isHistoryOpen ? (
                        <div className="absolute inset-0 overflow-y-auto p-2 space-y-2">
                            {sessions.length === 0 ? (
                                <p className="text-center text-xs text-muted-foreground py-8">No history yet.</p>
                            ) : (
                                sessions.map(session => (
                                    <button
                                        key={session.id}
                                        onClick={() => handleSessionClick(session)}
                                        className={cn(
                                            "w-full text-left p-3 rounded-lg text-sm hover:bg-muted transition-colors border border-transparent flex items-start gap-3",
                                            currentSessionId === session.id && "bg-primary/10 border-primary/20 text-primary"
                                        )}
                                    >
                                        <div className="shrink-0 mt-0.5 text-muted-foreground">
                                            {session.paper_id ? <FileText className="h-4 w-4" /> : <Globe className="h-4 w-4" />}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-medium truncate">{session.title}</div>
                                            <div className="text-[10px] text-muted-foreground mt-1 flex justify-between">
                                                <span>{new Date(session.updated_at).toLocaleDateString()}</span>
                                                {session.paper_id && <span className="text-primary/70">Open Paper</span>}
                                            </div>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    ) : (
                        <div className="absolute inset-0 flex flex-col">
                            {/* Messages Area */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                {messages.length === 0 && (
                                    <div className="h-full flex flex-col items-center justify-center text-center p-6 opacity-60">
                                        <AnimatedCube className="h-24 w-24 mb-4" />
                                        <p className="text-sm font-medium text-muted-foreground">
                                            Ask me anything about the research papers in the database.
                                        </p>
                                    </div>
                                )}
                                {messages.map((m, i) => (
                                    <div 
                                        key={i} 
                                        className={cn(
                                            "flex gap-3 text-sm",
                                            m.role === 'user' ? "flex-row-reverse" : "flex-row"
                                        )}
                                    >
                                        <div className={cn(
                                            "h-8 w-8 rounded-full flex items-center justify-center shrink-0",
                                            m.role === 'user' ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                                        )}>
                                            {m.role === 'user' ? <User className="h-4 w-4" /> : <AnimatedCube className="h-6 w-6 min-h-0" />}
                                        </div>
                                        <div className={cn(
                                            "rounded-2xl px-4 py-2 max-w-[85%] leading-relaxed",
                                            m.role === 'user' 
                                                ? "bg-primary text-primary-foreground" 
                                                : "bg-muted text-foreground"
                                        )}>
                                            {m.role === 'assistant' ? (
                                                <div className="prose prose-sm dark:prose-invert max-w-none prose-p:leading-relaxed prose-pre:bg-muted-foreground/20 prose-pre:text-foreground">
                                                    <ReactMarkdown 
                                                        remarkPlugins={[remarkGfm, remarkMath]}
                                                        rehypePlugins={[rehypeKatex]}
                                                    >
                                                        {m.content}
                                                    </ReactMarkdown>
                                                </div>
                                            ) : (
                                                m.content
                                            )}
                                        </div>
                                    </div>
                                ))}
                                {isStreaming && messages[messages.length - 1]?.role !== 'assistant' && (
                                    <div className="flex gap-3 text-sm">
                                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                            <AnimatedCube className="h-6 w-6 min-h-0" />
                                        </div>
                                        <div className="bg-muted rounded-2xl px-4 py-2">
                                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                        </div>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            {/* Input Area */}
                            <div className="p-3 bg-card border-t border-border">
                                <form onSubmit={handleSubmit} className="flex gap-2">
                                    <Input
                                        ref={inputRef}
                                        value={input}
                                        onChange={e => setInput(e.target.value)}
                                        placeholder="Type your question..."
                                        className="flex-1 focus-visible:ring-ring border-border"
                                        disabled={isStreaming}
                                    />
                                    <Button 
                                        type="submit" 
                                        size="icon" 
                                        disabled={!input.trim() || isStreaming}
                                        className="bg-primary hover:bg-primary/90 text-primary-foreground"
                                    >
                                        <Send className="h-4 w-4" />
                                    </Button>
                                </form>
                                {!user && (
                                    <p className="text-[10px] text-center text-muted-foreground mt-2">
                                        Sign in to save chat history.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </Card>
        </div>
    );
}