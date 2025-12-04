import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import type { Paper } from '../types';
import { PaperCard } from './PaperCard';
import AnimatedCube from './AnimatedCube';
import { Search, Loader2, RefreshCw, Sparkles, Clock } from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';

import { API_BASE_URL } from '@/lib/api';

const API_URL = API_BASE_URL;
const LIMIT = 24;

interface FeedProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  category: string | null;
}

export function Feed({ searchQuery, setSearchQuery, category }: FeedProps) {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [likedPaperIds, setLikedPaperIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false); // Initial load
  const [loadingMore, setLoadingMore] = useState(false); // Pagination load
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [mode, setMode] = useState<'latest' | 'for_you'>('latest');
  
  const observerTarget = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  // Debounce ref for search
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchSystemStatus = async () => {
    try {
        const res = await fetch(`${API_URL}/system/status`);
        const data = await res.json();
        if (data.last_updated) {
            setLastUpdated(data.last_updated);
        }
    } catch (e) {
        console.error("Failed to fetch system status", e);
    }
  };

  const fetchPapers = useCallback(async (offsetArg: number, isReset: boolean = false) => {
    try {
      if (mode === 'for_you' && !user) {
          if (isReset) setPapers([]);
          setHasMore(false);
          setLoading(false);
          return;
      }

      if (offsetArg === 0) {
          setLoading(true);
          fetchSystemStatus(); // Refresh status on fresh load
      }
      else setLoadingMore(true);
      
      setError(null);
      
      const url = new URL(`${API_URL}/papers/feed`);
      if (searchQuery) {
        url.searchParams.append('q', searchQuery);
      }
      if (category) {
          url.searchParams.append('category', category);
      }
      
      url.searchParams.append('mode', mode);
      if (user) {
          url.searchParams.append('user_id', user.id);
      }

      url.searchParams.append('limit', LIMIT.toString());
      url.searchParams.append('offset', offsetArg.toString());

      const response = await fetch(url.toString());
      if (!response.ok) {
        throw new Error(`API Error: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      // Deduplicate incoming data to ensure no internal duplicates
      const uniqueData = Array.from(new Map(data.map((item: Paper) => [item.id, item])).values());

      if (isReset) {
          setPapers(uniqueData as Paper[]);
      } else {
          setPapers(prev => {
              const existingIds = new Set(prev.map(p => p.id));
              const newPapers = (uniqueData as Paper[]).filter(p => !existingIds.has(p.id));
              return [...prev, ...newPapers];
          });
      }
      
      // If searching, we only show top matches (no pagination yet on backend for vector search)
      if (searchQuery) {
        setHasMore(false);
      } else {
        setHasMore(data.length === LIMIT);
      }

    } catch (err: any) {
      console.error("Fetch error:", err);
      setError(err.message || 'Failed to fetch papers');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [searchQuery, category, mode, user]);

  // Fetch Likes when User changes
  useEffect(() => {
    async function fetchLikes() {
        if (user) {
            const { data: likesData } = await supabase
                .from('interactions')
                .select('paper_id')
                .eq('user_id', user.id)
                .eq('liked', true);
            
            if (likesData) {
                setLikedPaperIds(new Set(likesData.map(i => i.paper_id)));
            }
        } else {
            setLikedPaperIds(new Set());
        }
    }
    fetchLikes();
  }, [user]);

  // Search/Category/Mode Change Effect
  useEffect(() => {
      // Clear timeout if exists (debounce)
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

      // Reset state immediately for better UX
      setPapers([]);
      setLoading(true);
      setHasMore(true);

      searchTimeoutRef.current = setTimeout(() => {
          fetchPapers(0, true);
      }, 300);

      return () => {
          if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      };
  }, [fetchPapers, mode]); // Add mode dependency explicitly although fetchPapers changes

  // Infinite Scroll Observer
  useEffect(() => {
      const observer = new IntersectionObserver(
          entries => {
              if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) {
                  fetchPapers(papers.length, false);
              }
          },
          { threshold: 0.5 }
      );

      if (observerTarget.current) {
          observer.observe(observerTarget.current);
      }

      return () => {
          if (observerTarget.current) {
              observer.unobserve(observerTarget.current);
          }
      };
  }, [hasMore, loading, loadingMore, papers.length, fetchPapers]);


  const handleLike = async (paperId: string, liked: boolean) => {
      if (!user) {
          alert("Please sign in to like papers.");
          return; 
      }
      const newLikedIds = new Set(likedPaperIds);
      if (liked) newLikedIds.add(paperId);
      else newLikedIds.delete(paperId);
      setLikedPaperIds(newLikedIds);

      try {
          await fetch(`${API_URL}/papers/feedback`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ user_id: user.id, paper_id: paperId, liked: liked })
          });
          
          // If in "For You" mode, maybe refreshing would be good? 
          // But that interrupts the user. Let's keep it static until refresh.
      } catch (err) {
          console.error("Failed to save like:", err);
      }
  };

  return (
    <div className="space-y-6 pb-12 pt-6">
        {/* Search Bar & Controls */}
        <div className="container px-6 space-y-4">
             {/* Feed Mode Toggle */}
            <div className="flex items-center space-x-2">
                <button
                    onClick={() => setMode('latest')}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-full text-sm font-medium transition-colors border ${mode === 'latest' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground border-border hover:bg-muted/50'}`}
                >
                    <Clock className="w-4 h-4" />
                    <span>Latest</span>
                </button>
                <button
                    onClick={() => setMode('for_you')}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-full text-sm font-medium transition-colors border ${mode === 'for_you' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground border-border hover:bg-muted/50'}`}
                >
                    <Sparkles className="w-4 h-4" />
                    <span>For You</span>
                </button>
            </div>

            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                <div className="relative w-full max-w-2xl">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input 
                        type="text" 
                        placeholder="Search papers (e.g., 'transformer', 'agents')..." 
                        className="w-full pl-10 pr-4 py-2.5 text-sm border-2 border-border focus:outline-none focus:border-foreground/40 transition-colors bg-card rounded-lg placeholder:text-muted-foreground/60 text-foreground shadow-sm"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                {lastUpdated && (
                    <div className="flex-shrink-0 flex items-center text-[10px] text-muted-foreground bg-muted px-3 py-1.5 rounded-full" title={new Date(lastUpdated).toLocaleString()}>
                        <RefreshCw className="w-3 h-3 mr-1.5 opacity-70" />
                        Updated {formatRelativeTime(lastUpdated)}
                    </div>
                )}
            </div>
        </div>

        {/* Error State */}
        {error && (
            <div className="container px-4">
                <div className="text-center text-destructive p-8 bg-destructive/10 border border-destructive/20 rounded-xl mx-auto max-w-2xl">
                    <p className="font-medium">Error: {error}</p>
                    <button onClick={() => fetchPapers(0, true)} className="mt-4 text-sm underline text-destructive">Retry</button>
                </div>
            </div>
        )}

        {/* Loading State (Initial) */}
        {loading && papers.length === 0 && (
            <div className="flex justify-center items-center min-h-[400px]">
                <div className="w-32 h-32">
                    <AnimatedCube />
                </div>
            </div>
        )}

        {/* Empty State / Not Logged In */}
        {!loading && papers.length === 0 && !error && (
            <div className="container px-4 text-center text-muted-foreground p-12 bg-muted/30 rounded-xl border border-border border-dashed mx-auto max-w-4xl">
                {mode === 'for_you' && !user ? (
                     <div className="space-y-3">
                         <Sparkles className="w-8 h-8 mx-auto text-primary/50" />
                         <p className="text-lg font-medium text-foreground">Personalized Recommendations</p>
                         <p className="text-sm">Sign in to get paper recommendations based on your likes.</p>
                     </div>
                ) : (
                    <>
                        <p className="text-lg">No papers found.</p>
                        <p className="text-sm mt-2">{searchQuery ? "Try a different query." : "Check back later for new papers!"}</p>
                    </>
                )}
            </div>
        )}

        {/* Results Grid */}
        <div className="container px-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {papers.map((paper) => (
                    <PaperCard 
                        key={paper.id} 
                        paper={paper} 
                        isLiked={likedPaperIds.has(paper.id)}
                        onLike={handleLike} 
                    />
                ))}
            </div>
            
            {/* Sentinel / Load More Spinner */}
            {hasMore && !loading && (
                <div ref={observerTarget} className="h-20 flex justify-center items-center mt-4">
                     {loadingMore && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
                </div>
            )}
             {/* End of Feed indicator (optional) */}
             {!hasMore && papers.length > 0 && (
                <div className="text-center text-muted-foreground text-sm py-8">
                    You've reached the end of the feed.
                </div>
            )}
        </div>
    </div>
  );
}