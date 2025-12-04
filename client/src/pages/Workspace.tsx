import { useEffect, useState, useRef } from 'react';
import { API_BASE_URL } from '@/lib/api';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Globe, Send, History, Plus, X, FileText, ExternalLink } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import type { Paper } from '@/types';
import AnimatedCube from '@/components/AnimatedCube';
import { useAuth } from '@/context/AuthContext';
import { useChatUI } from '@/context/ChatUIContext';
import { Button } from '@/components/ui/button';

interface ChatSession {
    id: string;
    title: string;
    updated_at: string;
}

export default function Workspace() {
    const { id } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const sessionIdParam = searchParams.get('session_id');
    
    const [paper, setPaper] = useState<Paper | null>(null);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<'markdown' | 'pdf'>('pdf');
    const [chatMode, setChatMode] = useState<'paper' | 'global'>('paper');
    
    // Chat State
    const [messages, setMessages] = useState<{role: 'user' | 'ai', text: string}[]>([]);
    const [input, setInput] = useState('');
    const [sessionId, setSessionId] = useState<string | null>(sessionIdParam);
    const sessionIdRef = useRef<string | null>(sessionIdParam);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [paperSessions, setPaperSessions] = useState<ChatSession[]>([]);
    
    const scrollRef = useRef<HTMLDivElement>(null);
    const { user } = useAuth();
    const { setSessionId: setGlobalSessionId } = useChatUI();

    // Sync ref with state
    useEffect(() => {
        sessionIdRef.current = sessionId;
    }, [sessionId]);

    // Reset state when paper ID changes or session ID changes
    useEffect(() => {
        if (id) {
            fetchPaper(id);
            // If session ID provided in URL, load it.
            if (sessionIdParam) {
                // If it's a new session ID from URL (navigation) OR we just mounted (sessionId state matches param but maybe messages empty)
                if (sessionIdParam !== sessionIdRef.current || messages.length === 0) {
                    setSessionId(sessionIdParam);
                    setGlobalSessionId(sessionIdParam);
                    loadSessionMessages(sessionIdParam);
                }
            } else {
                // Only reset if we truly are on a "new chat" URL and we have a session active
                // preventing accidental resets during transitions
                if (sessionIdRef.current) {
                    setSessionId(null);
                    setGlobalSessionId(null);
                    setMessages([]);
                } else if (messages.length === 0) {
                     // Initial load of new chat - keep empty
                     // setMessages([]); 
                }
            }
        }
    }, [id, sessionIdParam]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const fetchPaper = async (paperId: string) => {
        try {
            setLoading(true);
            const res = await fetch(`${API_BASE_URL}/papers/${paperId}`);
            if (!res.ok) throw new Error('Failed to fetch paper');
            const data = await res.json();
            setPaper(data);
            if (data.full_text) {
                setViewMode('markdown');
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchPaperSessions = async () => {
        if (!user || !id) return;
        try {
            const res = await fetch(`${API_BASE_URL}/chat/sessions?user_id=${user.id}`);
            if (res.ok) {
                const data = await res.json();
                // Client-side filter for now since the API returns all user sessions
                const relevant = data.filter((s: any) => s.paper_id === id);
                setPaperSessions(relevant);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const loadSessionMessages = async (sid: string) => {
        try {
            const res = await fetch(`${API_BASE_URL}/chat/sessions/${sid}/messages`);
            if (res.ok) {
                const data = await res.json();
                setMessages(data.map((m: any) => ({ 
                    role: m.role === 'assistant' ? 'ai' : 'user', 
                    text: m.content 
                })));
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleHistoryToggle = () => {
        if (!historyOpen) {
            fetchPaperSessions();
        }
        setHistoryOpen(!historyOpen);
    };

    const switchSession = (sid: string) => {
        setSearchParams(params => {
            params.set('session_id', sid);
            return params;
        });
        setHistoryOpen(false);
    };

    const handleNewChat = () => {
        setSearchParams(params => {
            params.delete('session_id');
            return params;
        });
        setHistoryOpen(false);
    };

    const handleSend = async () => {
        if (!input.trim()) return;
        
        const userMsg = { role: 'user' as const, text: input };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        
        // Prepare API request
        const apiMessages = [...messages, userMsg].map(m => ({
            role: m.role === 'ai' ? 'assistant' : 'user', // Map 'ai' to 'assistant' for API
            content: m.text
        }));

        setMessages(prev => [...prev, { role: 'ai', text: '' }]); // Placeholder for stream

        try {
            const res = await fetch(`${API_BASE_URL}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: apiMessages,
                    mode: chatMode,
                    paper_id: id,
                    user_id: user?.id,
                    session_id: sessionIdRef.current
                })
            });

            if (!res.body) throw new Error("No response body");

            // Capture new session ID if we don't have one
            const newSessionId = res.headers.get('X-Session-ID');
            if (newSessionId && !sessionIdRef.current) {
                setSessionId(newSessionId);
                setGlobalSessionId(newSessionId);
                // Update URL without reloading
                setSearchParams(prev => {
                    prev.set('session_id', newSessionId);
                    return prev;
                });
            }

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let aiResponse = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                
                const chunk = decoder.decode(value);
                aiResponse += chunk;
                
                // Update the last message (AI placeholder)
                setMessages(prev => {
                    const newMsgs = [...prev];
                    newMsgs[newMsgs.length - 1] = { role: 'ai', text: aiResponse };
                    return newMsgs;
                });
            }
        } catch (error) {
            console.error("Chat error:", error);
            setMessages(prev => {
                const newMsgs = [...prev];
                newMsgs[newMsgs.length - 1] = { role: 'ai', text: "Sorry, I encountered an error connecting to the AI." };
                return newMsgs;
            });
        }
    };

    if (loading) return (
        <div className="flex flex-col h-screen items-center justify-center gap-4">
            <AnimatedCube className="w-16 h-16" />
            <div className="text-muted-foreground animate-pulse">Loading Workspace...</div>
        </div>
    );
    if (!paper) return <div className="flex h-screen items-center justify-center">Paper not found</div>;

    const pdfProxyUrl = `${API_BASE_URL}/papers/${paper.id}/pdf`;
    const arxivHtmlUrl = `https://arxiv.org/html/${paper.id}`;

    return (
        <div className="flex h-screen overflow-hidden bg-background">
            {/* Left Pane: PDF/Article Viewer (60%) */}
            <div className="w-[60%] flex flex-col border-r border-border h-full relative">
                {/* Header */}
                <div className="h-14 border-b border-border flex items-center justify-between px-4 bg-card/50 backdrop-blur-sm absolute top-0 left-0 right-0 z-10">
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                        <Link to="/" className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm font-medium transition-colors shrink-0">
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div className="truncate font-medium text-sm text-foreground/80" title={paper.title}>
                            {paper.title}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-4">
                        {/* View Mode Toggle */}
                        <div className="flex items-center bg-muted/50 rounded-lg p-1">
                            <button 
                                onClick={() => setViewMode('markdown')}
                                disabled={!paper.full_text}
                                className={`flex items-center px-2 py-1 rounded-md text-xs font-medium transition-all ${
                                    viewMode === 'markdown' 
                                        ? 'bg-background shadow-sm text-foreground' 
                                        : 'text-muted-foreground hover:text-foreground disabled:opacity-50'
                                }`}
                                title={!paper.full_text ? "Full text not available yet" : "Read Markdown"}
                            >
                                Markdown
                            </button>
                            <button 
                                onClick={() => setViewMode('pdf')}
                                className={`flex items-center px-2 py-1 rounded-md text-xs font-medium transition-all ${
                                    viewMode === 'pdf' 
                                        ? 'bg-background shadow-sm text-foreground' 
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                                title="View PDF"
                            >
                                PDF
                            </button>
                            <a 
                                href={arxivHtmlUrl}
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="flex items-center px-2 py-1 rounded-md text-xs font-medium transition-all text-muted-foreground hover:text-foreground hover:bg-background/50"
                                title="Open ArXiv HTML (New Tab)"
                            >
                                HTML
                            </a>
                        </div>
                    </div>
                </div>

                {/* Content Area (PDF or Full Text) */}
                <div className="flex-1 bg-background pt-14 h-full overflow-y-auto">
                    {viewMode === 'markdown' && paper.full_text ? (
                        <div className="max-w-4xl mx-auto p-8">
                            <article className="prose prose-slate max-w-none dark:prose-invert headings:scroll-mt-20">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm, remarkMath]}
                                    rehypePlugins={[rehypeKatex]}
                                    components={{
                                        code: ({node, inline, className, children, ...props}: any) => {
                                            return !inline ? (
                                                <pre className="bg-muted p-4 rounded-lg overflow-x-auto my-4 text-sm">
                                                    <code className={className} {...props}>
                                                        {children}
                                                    </code>
                                                </pre>
                                            ) : (
                                                <code className="bg-muted px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
                                                    {children}
                                                </code>
                                            );
                                        },
                                        img: ({node, ...props}) => (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img {...props} className="rounded-lg border border-border mx-auto my-4" />
                                        ),
                                        // Handle math block styling
                                        div: ({node, className, children, ...props}) => {
                                            if (className?.includes('math-display')) {
                                                return <div className="overflow-x-auto my-4 py-2 flex justify-center" {...props}>{children}</div>;
                                            }
                                            return <div className={className} {...props}>{children}</div>;
                                        }
                                    }}
                                >
                                    {paper.full_text}
                                </ReactMarkdown>
                            </article>
                        </div>
                    ) : (
                        // PDF View
                        paper.pdf_url ? (
                            <iframe 
                                src={pdfProxyUrl} 
                                className="w-full h-full border-none" 
                                title="PDF Viewer"
                            />
                        ) : (
                            <div className="flex items-center justify-center h-full text-muted-foreground">
                                Content not available
                            </div>
                        )
                    )}
                </div>
            </div>

            {/* Right Pane: Chat (40%) */}
            <div className="w-[40%] flex flex-col h-full bg-card relative">
                
                {/* Chat Header Controls */}
                <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-card">
                    <div className="text-sm font-medium text-muted-foreground">
                        Research Assistant
                    </div>
                    <div className="flex items-center gap-1">
                        {user && (
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={handleHistoryToggle}>
                                <History className="w-4 h-4" />
                            </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={handleNewChat} title="New Chat">
                            <Plus className="w-4 h-4" />
                        </Button>
                    </div>
                </div>

                {/* History Popover (Absolute) */}
                {historyOpen && (
                    <div className="absolute top-12 right-2 w-64 bg-card border border-border rounded-lg shadow-xl z-20 max-h-[300px] flex flex-col animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between p-3 border-b border-border bg-muted/30">
                            <span className="text-xs font-semibold">Previous Chats</span>
                            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => setHistoryOpen(false)}>
                                <X className="w-3 h-3" />
                            </Button>
                        </div>
                        <div className="overflow-y-auto p-1">
                            {paperSessions.length === 0 ? (
                                <div className="text-center py-4 text-xs text-muted-foreground">No history for this paper.</div>
                            ) : (
                                paperSessions.map(session => (
                                    <button
                                        key={session.id}
                                        onClick={() => switchSession(session.id)}
                                        className={`w-full text-left p-2 rounded text-xs hover:bg-muted transition-colors truncate ${
                                            sessionId === session.id ? 'bg-primary/10 text-primary font-medium' : 'text-foreground'
                                        }`}
                                    >
                                        {session.title}
                                        <div className="text-[10px] text-muted-foreground mt-0.5">
                                            {new Date(session.updated_at).toLocaleDateString()}
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Chat Messages */}
                <div 
                    ref={scrollRef}
                    className="flex-1 overflow-y-auto p-4 space-y-4"
                >
                    {messages.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6 opacity-60">
                            <AnimatedCube className="h-16 w-16 mb-4" />
                            <p className="text-sm font-medium text-muted-foreground">
                                Ask me anything about this paper.<br/>
                                I can explain equations, summarize results, and more.
                            </p>
                        </div>
                    )}
                    {messages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                                msg.role === 'user' 
                                    ? 'bg-primary text-primary-foreground rounded-br-none' 
                                    : 'bg-muted text-foreground rounded-bl-none'
                            }`}>
                                {msg.role === 'ai' && !msg.text ? (
                                    <div className="flex items-center gap-3 py-1">
                                        <AnimatedCube className="w-8 h-8 min-h-0" />
                                        <span className="text-muted-foreground animate-pulse">Thinking...</span>
                                    </div>
                                ) : (
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm, remarkMath]}
                                        rehypePlugins={[rehypeKatex]}
                                        components={{
                                            p: ({children}) => <p className="mb-2 last:mb-0">{children}</p>,
                                            ul: ({children}) => <ul className="list-disc pl-4 mb-2 last:mb-0">{children}</ul>,
                                            ol: ({children}) => <ol className="list-decimal pl-4 mb-2 last:mb-0">{children}</ol>,
                                            li: ({children}) => <li className="mb-1">{children}</li>,
                                            a: ({href, children}) => (
                                                <a 
                                                    href={href} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer" 
                                                    className="underline underline-offset-2 hover:opacity-80"
                                                >
                                                    {children}
                                                </a>
                                            ),
                                            code: ({node, inline, className, children, ...props}: any) => {
                                                return !inline ? (
                                                    <pre className="bg-black/10 p-2 rounded-md overflow-x-auto mb-2 last:mb-0 text-xs">
                                                        <code className={className} {...props}>
                                                            {children}
                                                        </code>
                                                    </pre>
                                                ) : (
                                                    <code className="bg-black/10 px-1 py-0.5 rounded text-xs font-mono" {...props}>
                                                        {children}
                                                    </code>
                                                );
                                            },
                                            blockquote: ({children}) => (
                                                <blockquote className="border-l-2 border-primary/50 pl-4 italic mb-2">
                                                    {children}
                                                </blockquote>
                                            ),
                                        }}
                                    >
                                        {msg.text}
                                    </ReactMarkdown>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Chat Input */}
                <div className="p-4 border-t border-border mt-auto">
                    <div className="flex items-center w-full bg-muted/50 border border-input rounded-xl p-1.5 focus-within:ring-1 focus-within:ring-ring transition-all">
                        {/* Chat Mode Toggle */}
                        <div className="flex items-center bg-background/50 rounded-lg p-1 mr-2 shrink-0">
                            <button 
                                onClick={() => setChatMode('paper')}
                                className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-all ${
                                    chatMode === 'paper' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Paper</span>
                            </button>
                            <button 
                                onClick={() => setChatMode('global')}
                                className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-all ${
                                    chatMode === 'global' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <Globe className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Library</span>
                            </button>
                        </div>

                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                            placeholder={`Ask about ${chatMode === 'paper' ? 'this paper' : 'your library'}...`}
                            className="flex-1 bg-transparent border-none focus:outline-none text-sm px-2 py-1.5 min-w-0"
                        />
                        
                        <button 
                            onClick={handleSend}
                            disabled={!input.trim()}
                            className="p-1.5 text-primary hover:bg-background rounded-lg transition-colors disabled:opacity-50 shrink-0"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="mt-2 flex justify-between items-center text-xs text-muted-foreground px-1">
                        <span>Markdown supported</span>
                        <span>Cmd + Enter to send</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
