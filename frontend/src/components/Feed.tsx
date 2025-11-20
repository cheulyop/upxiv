import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Paper } from '../types';
import { PaperCard } from './PaperCard';

export function Feed() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [likedPaperIds, setLikedPaperIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        
        // 1. Get User
        const { data: { user } } = await supabase.auth.getUser();
        setUserId(user?.id || null);

        // 2. Fetch Papers
        const { data: papersData, error: papersError } = await supabase
          .from('papers')
          .select('*')
          .order('published_at', { ascending: false })
          .limit(20);

        if (papersError) throw papersError;
        if (papersData) setPapers(papersData as Paper[]);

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

      } catch (err: any) {
        setError(err.message || 'Failed to fetch data');
      } finally {
        setLoading(false);
      }
    }

    init();
    
    // Listen for auth changes
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
            // Reload to update likes/user state
             // For simplicity, we just set user ID. In a real app, we'd refetch likes.
             setUserId(session?.user.id || null);
             if (event === 'SIGNED_IN') {
                 // Trigger refetch of likes? For now simple reload or just let it be.
                 window.location.reload();
             }
        }
    });

    return () => {
        authListener.subscription.unsubscribe();
    };

  }, []);

  const handleLike = async (paperId: string, liked: boolean) => {
      if (!userId) {
          alert("Please sign in to like papers.");
          return; // Optimistic update revert would be needed here in a real app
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
          // Determine if we need to insert or update
          // Actually, we can just upsert if we have a unique constraint on (user_id, paper_id)
          // Schema: unique(user_id, paper_id)
          
          const { error } = await supabase
            .from('interactions')
            .upsert({
                user_id: userId,
                paper_id: paperId,
                liked: liked,
                updated_at: new Date().toISOString() // If column exists, else ignored
            }, { onConflict: 'user_id,paper_id' });

          if (error) throw error;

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

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center text-red-500 p-8 bg-red-50 rounded-lg">
        <p>Error: {error}</p>
        <button 
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-red-100 text-red-700 rounded hover:bg-red-200 transition"
        >
            Retry
        </button>
      </div>
    );
  }

  if (papers.length === 0) {
      return (
          <div className="text-center text-gray-500 p-12">
              No papers found. Run the ingestion script to add some data!
          </div>
      )
  }

  return (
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
  );
}
