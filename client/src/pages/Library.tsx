import { useEffect, useState } from 'react';
import { API_BASE_URL } from '@/lib/api';
import { useOutletContext, Link } from 'react-router-dom';
import type { Paper } from '@/types';
import { Trash2, FileText, Calendar, Users, MessageSquare, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';

interface Category {
    id: string;
    label: string;
}

interface LibraryContext {
    selectedCategory: string | null;
    setSidebarCategories: (categories: Category[]) => void;
}

interface ChatSession {
    id: string;
    title: string;
    updated_at: string;
    paper_id: string | null;
}

export default function Library() {
    const [papers, setPapers] = useState<Paper[]>([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const { selectedCategory, setSidebarCategories } = useOutletContext<LibraryContext>();

    // Expansion State
    const [expandedPaperId, setExpandedPaperId] = useState<string | null>(null);
    const [sessionsCache, setSessionsCache] = useState<Record<string, ChatSession[]>>({});
    const [loadingSessions, setLoadingSessions] = useState(false);

    useEffect(() => {
        if (user) {
            fetchLibrary(user.id);
        } else {
            setLoading(false);
            setPapers([]);
            setSidebarCategories([]);
        }
    }, [user]);

    const fetchLibrary = async (userId: string) => {
        try {
            setLoading(true);
            const res = await fetch(`${API_BASE_URL}/library?user_id=${userId}`);
            if (!res.ok) throw new Error('Failed to fetch library');
            const data: Paper[] = await res.json();
            setPapers(data);

            // Extract unique categories for sidebar
            const uniqueCats = Array.from(new Set(data.map(p => p.category).filter(Boolean)));
            const mappedCats = uniqueCats.sort().map(c => ({
                id: c,
                label: c
            }));
            setSidebarCategories(mappedCats);

        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchPaperSessions = async (paperId: string) => {
        if (!user) return;
        // Return from cache if available
        if (sessionsCache[paperId]) return;

        setLoadingSessions(true);
        try {
            const res = await fetch(`${API_BASE_URL}/chat/sessions?user_id=${user.id}`);
            if (res.ok) {
                const allSessions: ChatSession[] = await res.json();
                const paperSessions = allSessions.filter(s => s.paper_id === paperId);
                
                setSessionsCache(prev => ({
                    ...prev,
                    [paperId]: paperSessions
                }));
            }
        } catch (e) {
            console.error("Error fetching sessions:", e);
        } finally {
            setLoadingSessions(false);
        }
    };

    const handleToggleExpand = async (paperId: string) => {
        if (expandedPaperId === paperId) {
            setExpandedPaperId(null);
        } else {
            setExpandedPaperId(paperId);
            await fetchPaperSessions(paperId);
        }
    };

    const handleUnlike = async (paperId: string) => {
        if (!user) return;
        try {
            // Optimistic update
            setPapers(prev => prev.filter(p => p.id !== paperId));

            await fetch(`${API_BASE_URL}/papers/feedback`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: user.id,
                    paper_id: paperId,
                    liked: false
                })
            });
        } catch (error) {
            console.error("Error unliking paper:", error);
            // Revert on error (could fetch library again)
            fetchLibrary(user.id);
        }
    };

    const filteredPapers = selectedCategory 
        ? papers.filter(p => p.category === selectedCategory)
        : papers;

    if (loading) return <div className="p-8 text-center text-muted-foreground">Loading library...</div>;
    if (!user) return <div className="p-8 text-center text-muted-foreground">Please log in to view your library.</div>;

    return (
        <div className="container mx-auto py-8 max-w-5xl">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">My Library</h1>
                    <p className="text-muted-foreground mt-1">
                        {filteredPapers.length} saved {filteredPapers.length === 1 ? 'paper' : 'papers'}
                        {selectedCategory && ` in ${selectedCategory}`}
                    </p>
                </div>
            </div>

            {filteredPapers.length === 0 ? (
                <div className="text-center py-16 border-2 border-dashed rounded-xl bg-muted/30">
                    <p className="text-lg font-medium text-foreground">No saved papers found</p>
                    <p className="text-sm text-muted-foreground mt-1">
                        {selectedCategory 
                            ? `No papers saved in category "${selectedCategory}".`
                            : "Like papers in the feed to save them here."}
                    </p>
                </div>
            ) : (
                <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-muted/50 border-b">
                            <tr>
                                <th className="h-12 w-10 px-4"></th> {/* Chevron Column */}
                                <th className="h-12 px-4 font-medium text-muted-foreground w-[40%]">Title</th>
                                <th className="h-12 px-4 font-medium text-muted-foreground w-[30%]">Authors</th>
                                <th className="h-12 px-4 font-medium text-muted-foreground w-[15%]">Date</th>
                                <th className="h-12 px-4 font-medium text-muted-foreground w-[15%]">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filteredPapers.map((paper) => (
                                <>
                                    <tr key={paper.id} className={`group hover:bg-muted/50 transition-colors ${expandedPaperId === paper.id ? 'bg-muted/30' : ''}`}>
                                        <td className="px-4 py-4 align-top">
                                            <button 
                                                onClick={() => handleToggleExpand(paper.id)}
                                                className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                            >
                                                {expandedPaperId === paper.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                            </button>
                                        </td>
                                        <td className="p-4 align-top">
                                            <div className="font-semibold text-foreground line-clamp-2 leading-tight">
                                                {paper.title}
                                            </div>
                                            <div className="flex gap-2 mt-2">
                                                <Badge variant="secondary" className="text-xs font-normal">
                                                    {paper.category || 'CS'}
                                                </Badge>
                                            </div>
                                        </td>
                                        <td className="p-4 align-top text-muted-foreground">
                                            <div className="flex items-start gap-2">
                                                <Users className="w-4 h-4 mt-0.5 shrink-0" />
                                                <span className="line-clamp-2">
                                                    {paper.authors ? paper.authors.join(', ') : 'Unknown'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-4 align-top text-muted-foreground whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4" />
                                                {paper.published_at ? new Date(paper.published_at).toLocaleDateString() : 'N/A'}
                                            </div>
                                        </td>
                                        <td className="p-4 align-top">
                                            <div className="flex items-center gap-1">
                                                <Button 
                                                    variant="ghost" 
                                                    size="sm"
                                                    asChild
                                                    className="text-primary hover:text-primary hover:bg-primary/10"
                                                    title="Start New Chat"
                                                >
                                                    <Link to={`/paper/${paper.id}`}>
                                                        <MessageSquare className="w-4 h-4" />
                                                    </Link>
                                                </Button>
                                                <Button 
                                                    variant="ghost" 
                                                    size="sm"
                                                    asChild
                                                    title="View PDF"
                                                >
                                                    <a href={paper.pdf_url || '#'} target="_blank" rel="noopener noreferrer">
                                                        <FileText className="w-4 h-4 text-blue-500" />
                                                    </a>
                                                </Button>
                                                <Button 
                                                    variant="ghost" 
                                                    size="sm"
                                                    onClick={() => handleUnlike(paper.id)}
                                                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                                    title="Remove from Library"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                    {/* Expanded History Row */}
                                    {expandedPaperId === paper.id && (
                                        <tr className="bg-muted/10 animate-in fade-in slide-in-from-top-1 duration-200">
                                            <td colSpan={5} className="p-0 border-b border-border">
                                                <div className="px-12 py-4 bg-muted/20">
                                                    <h3 className="text-xs font-semibold text-muted-foreground mb-3 flex items-center gap-2">
                                                        <MessageSquare className="w-3.5 h-3.5" />
                                                        Conversation History
                                                    </h3>
                                                    {loadingSessions && !sessionsCache[paper.id] ? (
                                                        <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                                                            <Loader2 className="w-3 h-3 animate-spin" />
                                                            Loading history...
                                                        </div>
                                                    ) : (
                                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                                             <Link 
                                                                to={`/paper/${paper.id}`}
                                                                className="flex flex-col p-3 rounded-lg border border-dashed border-border bg-background/50 hover:bg-background hover:border-primary/50 transition-all text-sm group text-center items-center justify-center min-h-[80px]"
                                                            >
                                                                <MessageSquare className="w-5 h-5 text-muted-foreground group-hover:text-primary mb-1" />
                                                                <span className="font-medium">Start New Chat</span>
                                                            </Link>
                                                            {sessionsCache[paper.id]?.map(session => (
                                                                <Link 
                                                                    key={session.id}
                                                                    to={`/paper/${paper.id}?session_id=${session.id}`}
                                                                    className="flex flex-col p-3 rounded-lg border border-border bg-background hover:border-primary/50 transition-all text-sm group"
                                                                >
                                                                    <div className="font-medium truncate mb-1 group-hover:text-primary">{session.title}</div>
                                                                    <div className="text-xs text-muted-foreground">
                                                                        Last active: {new Date(session.updated_at).toLocaleDateString()}
                                                                    </div>
                                                                </Link>
                                                            ))}
                                                            {sessionsCache[paper.id]?.length === 0 && (
                                                                <div className="flex items-center justify-center text-xs text-muted-foreground col-span-full py-4 italic">
                                                                    No previous conversations found.
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
