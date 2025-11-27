import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { Paper } from '../types';
import { PaperCard } from './PaperCard';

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
    <div className="space-y-6">
        {/* Search Bar */}
        <div className="flex justify-center pt-6">
            <form onSubmit={handleSearch} className="w-full max-w-2xl flex gap-2">
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search for papers (e.g., 'transformer attention')..."
                    className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:text-white"
                />
                <button 
                    type="submit"
                    className="px-6 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition"
                    disabled={loading}
                >
                    {loading ? 'Searching...' : 'Search'}
                </button>
            </form>
        </div>

        {/* Error State */}
        {error && (
            <div className="text-center text-red-500 p-8 bg-red-50 rounded-lg mx-auto max-w-2xl">
                <p>Error: {error}</p>
                <button 
                    onClick={() => fetchPapers(searchQuery)}
                    className="mt-4 px-4 py-2 bg-red-100 text-red-700 rounded hover:bg-red-200 transition"
                >
                    Retry
                </button>
            </div>
        )}

        {/* Loading State (Initial) */}
        {loading && papers.length === 0 && (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        )}

        {/* Results */}
        {!loading && papers.length === 0 && !error && (
            <div className="text-center text-gray-500 p-12">
                No papers found. {searchQuery ? "Try a different query." : "Run the ingestion script to add some data!"}
            </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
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
