import { useEffect, useState, useRef } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Globe, Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Paper } from '@/types';
import AnimatedCube from '@/components/AnimatedCube';
import { useAuth } from '@/context/AuthContext';

export default function Workspace() {
    const { id } = useParams();
    const [, setSearchParams] = useSearchParams();
    const [paper, setPaper] = useState<Paper | null>(null);
    const [loading, setLoading] = useState(true);
    const [chatMode, setChatMode] = useState<'paper' | 'global'>('paper');
    const [messages, setMessages] = useState<{role: 'user' | 'ai', text: string}[]>([
        { role: 'ai', text: 'Hello! I can help you understand this paper. Ask me anything about the methodology, results, or specific equations.' }
    ]);
    const [input, setInput] = useState('');
    const [sessionId, setSessionId] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const { user } = useAuth();

    useEffect(() => {
        if (id) {
            fetchPaper(id);
        }
    }, [id]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const fetchPaper = async (paperId: string) => {
        try {
            setLoading(true);
            const res = await fetch(`http://localhost:8000/papers/${paperId}`);
            if (!res.ok) throw new Error('Failed to fetch paper');
            const data = await res.json();
            setPaper(data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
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
            const res = await fetch('http://localhost:8000/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: apiMessages,
                    mode: chatMode,
                    paper_id: id,
                    user_id: user?.id,
                    session_id: sessionId
                })
            });

            if (!res.body) throw new Error("No response body");

            // Capture new session ID if we don't have one
            const newSessionId = res.headers.get('X-Session-ID');
            if (newSessionId && !sessionId) {
                setSessionId(newSessionId);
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

    // Transform generic PDF URL to embeddable version if needed (ArXiv specific)
    // ArXiv URLs are usually https://arxiv.org/pdf/xxxx.xxxx
    // Sometimes adding .pdf helps, or using a different viewer.
    // We will use the raw URL for now.
    const pdfUrl = paper.pdf_url;

    return (
        <div className="flex h-screen overflow-hidden bg-background">
            {/* Left Pane: PDF Viewer (60%) */}
            <div className="w-[60%] flex flex-col border-r border-border h-full relative">
                {/* Header */}
                <div className="h-14 border-b border-border flex items-center px-4 bg-card/50 backdrop-blur-sm absolute top-0 left-0 right-0 z-10">
                    <Link to="/" className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm font-medium transition-colors">
                        <ArrowLeft className="w-4 h-4" />
                        Back to Feed
                    </Link>
                    <div className="ml-4 truncate font-medium text-sm text-foreground/80" title={paper.title}>
                        {paper.title}
                    </div>
                </div>

                {/* PDF Frame */}
                <div className="flex-1 bg-gray-100 pt-14 h-full">
                    {pdfUrl ? (
                        <iframe 
                            src={pdfUrl} 
                            className="w-full h-full border-none" 
                            title="PDF Viewer"
                        />
                    ) : (
                        <div className="flex items-center justify-center h-full text-muted-foreground">
                            PDF URL not available
                        </div>
                    )}
                </div>
            </div>

            {/* Right Pane: Chat (40%) */}
            <div className="w-[40%] flex flex-col h-full bg-card">
                
                {/* Chat Messages */}
                <div 
                    ref={scrollRef}
                    className="flex-1 overflow-y-auto p-4 space-y-4 pt-14"
                >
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
                                        remarkPlugins={[remarkGfm]}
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
