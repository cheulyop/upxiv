import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { Paper } from '@/types';
import { Trash2, FileText, Calendar, Users } from 'lucide-react';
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

export default function Library() {
    const [papers, setPapers] = useState<Paper[]>([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const { selectedCategory, setSidebarCategories } = useOutletContext<LibraryContext>();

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
            const res = await fetch(`http://localhost:8000/library?user_id=${userId}`);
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

    const handleUnlike = async (paperId: string) => {
        if (!user) return;
        try {
            // Optimistic update
            setPapers(prev => prev.filter(p => p.id !== paperId));

            await fetch('http://localhost:8000/papers/feedback', {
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
                                <th className="h-12 px-4 font-medium text-muted-foreground w-[40%]">Title</th>
                                <th className="h-12 px-4 font-medium text-muted-foreground w-[30%]">Authors</th>
                                <th className="h-12 px-4 font-medium text-muted-foreground w-[15%]">Date</th>
                                <th className="h-12 px-4 font-medium text-muted-foreground text-right w-[15%]">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filteredPapers.map((paper) => (
                                <tr key={paper.id} className="group hover:bg-muted/50 transition-colors">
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
                                    <td className="p-4 align-top text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Button 
                                                variant="ghost" 
                                                size="sm"
                                                asChild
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
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
