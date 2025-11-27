import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { Paper } from '../types';
import { PaperCard } from './PaperCard';
import AnimatedCube from './AnimatedCube';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';

const API_URL = 'http://localhost:8000';

export function Feed() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [likedPaperIds, setLikedPaperIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchPapers = useCallback(async (query: string = '') => {
    try {
      setLoading(true);
      setError(null);
      
      const url = new URL(`${API_URL}/papers/feed`);
      if (query) {
        url.searchParams.append('q', query);
      }
      // You can add limit/offset here if needed
      url.searchParams.append('limit', '20');

      const response = await fetch(url.toString());
      if (!response.ok) {
        throw new Error(`API Error: ${response.statusText}`);
      }
      
      const data = await response.json();
      setPapers(data);

    } catch (err: any) {
      console.error("Fetch error:", err);
      setError(err.message || 'Failed to fetch papers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    async function init() {
        // 1. Get User
        const { data: { user } } = await supabase.auth.getUser();
        setUserId(user?.id || null);

        // 2. Fetch Papers (Initial Load)
        await fetchPapers();

        // 3. Fetch User Likes (if logged in)
        if (user) {
            const { data: likesData, error: likesError } = await supabase
                .from('interactions')
                .select('paper_id')
                .eq('user_id', user.id)
                .eq('liked', true);
            
            if (likesError) {
                console.error('Error fetching likes:', likesError);
            } else if (likesData) {
                setLikedPaperIds(new Set(likesData.map(i => i.paper_id)));
            }
        }
    }

    init();
    
    // Listen for auth changes
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
             setUserId(session?.user.id || null);
             if (event === 'SIGNED_IN') {
                 // Optionally reload likes here
             }
        }
    });

    return () => {
        authListener.subscription.unsubscribe();
    };

  }, [fetchPapers]);

  const handleSearch = (e: React.FormEvent) => {
      e.preventDefault();
      fetchPapers(searchQuery);
  };

  const handleLike = async (paperId: string, liked: boolean) => {
      if (!userId) {
          alert("Please sign in to like papers.");
          return; 
      }

      // Optimistic update
      const newLikedIds = new Set(likedPaperIds);
      if (liked) {
          newLikedIds.add(paperId);
      } else {
          newLikedIds.delete(paperId);
      }
      setLikedPaperIds(newLikedIds);

      try {
          // Use the API for feedback if available, or Supabase directly
          // Using API as per plan to move logic to server
          const response = await fetch(`${API_URL}/papers/feedback`, {
              method: 'POST',
              headers: {
                  'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                  user_id: userId,
                  paper_id: paperId,
                  liked: liked
              })
          });

          if (!response.ok) {
              throw new Error("Failed to submit feedback");
          }

      } catch (err) {
          console.error("Failed to save like:", err);
          // Revert optimistic update
          const revertedIds = new Set(likedPaperIds);
          if (liked) revertedIds.delete(paperId);
          else revertedIds.add(paperId);
          setLikedPaperIds(revertedIds);
          alert("Failed to save like.");
      }
  };

  return (
    <div className="space-y-12 pb-12">
        {/* Hero Section */}
        <div className="relative overflow-hidden bg-background pt-16 md:pt-24 lg:pt-32 pb-8">
            <div className="container px-4 md:px-6 relative z-10">
                <div className="grid gap-12 lg:grid-cols-2 lg:gap-8 items-center">
                    <div className="flex flex-col justify-center space-y-8">
                        <div className="space-y-4">
                            <h1 className="text-4xl font-bold tracking-tighter sm:text-5xl xl:text-6xl/none bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70">
                                Learn Research Papers
                            </h1>
                            <p className="max-w-[600px] text-muted-foreground md:text-xl leading-relaxed">
                                Curated ArXiv papers powered by AI. Discover, read, and track the latest research in machine learning and computer science.
                            </p>
                        </div>
                        
                        {/* Search Bar - Moved inside Hero */}
                        <form onSubmit={handleSearch} className="w-full max-w-lg flex items-center gap-2 relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search papers (e.g., 'transformer attention')..."
                                className="flex-1 pl-10 pr-4 py-3 h-12 bg-background border border-border rounded-xl focus:ring-2 focus:ring-ring focus:outline-none transition-all shadow-sm hover:border-foreground/20"
                            />
                            <Button 
                                type="submit"
                                size="lg"
                                className="h-12 px-6 rounded-xl font-medium"
                                disabled={loading}
                            >
                                {loading ? '...' : 'Search'}
                            </Button>
                        </form>
                    </div>
                    
                    {/* Animated Cube */}
                    <div className="flex justify-center lg:justify-end items-center py-12 lg:py-0">
                        <AnimatedCube />
                    </div>
                </div>
            </div>
            
            {/* Background elements if needed, kept simple for now */}
        </div>

        {/* Error State */}
        {error && (
            <div className="container px-4">
                <div className="text-center text-red-500 p-8 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900 rounded-xl mx-auto max-w-2xl">
                    <p className="font-medium">Error: {error}</p>
                    <Button 
                        onClick={() => fetchPapers(searchQuery)}
                        variant="outline"
                        className="mt-4 border-red-200 text-red-700 hover:bg-red-100 hover:text-red-900"
                    >
                        Retry
                    </Button>
                </div>
            </div>
        )}

        {/* Loading State (Initial) */}
        {loading && papers.length === 0 && (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
            </div>
        )}

        {/* Results */}
        {!loading && papers.length === 0 && !error && (
            <div className="container px-4 text-center text-muted-foreground p-12 bg-muted/30 rounded-xl border border-border border-dashed mx-auto max-w-4xl">
                <p className="text-lg">No papers found.</p>
                <p className="text-sm mt-2">{searchQuery ? "Try a different query." : "Run the ingestion script to add some data!"}</p>
            </div>
        )}

        <div className="container px-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {papers.map((paper) => (
                <PaperCard 
                    key={paper.id} 
                    paper={paper} 
                    isLiked={likedPaperIds.has(paper.id)}
                    onLike={handleLike} 
                />
            ))}
        </div>
    </div>
  );
}