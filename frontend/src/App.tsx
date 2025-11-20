import { useEffect, useState } from 'react'
import { Feed } from './components/Feed'
import { supabase } from '@/lib/supabase'

function App() {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignIn = async () => {
    // For hackathon/demo purposes, we'll try Google OAuth first
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
          redirectTo: window.location.origin
      }
    });
    if (error) {
        console.error("Auth error:", error);
        alert("Error signing in: " + error.message);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100">
      <header className="bg-white dark:bg-gray-800 shadow sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-blue-600 dark:text-blue-400 tracking-tight">
            ArXiv <span className="text-gray-900 dark:text-white">Recommender</span>
          </h1>
          <div className="flex items-center space-x-4">
             {user ? (
                 <div className="flex items-center gap-4">
                     <span className="text-sm text-gray-600 dark:text-gray-300 hidden sm:inline">
                         {user.email}
                     </span>
                     <button 
                        onClick={handleSignOut}
                        className="text-sm font-medium text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 transition"
                     >
                         Sign Out
                     </button>
                 </div>
             ) : (
                 <button 
                    onClick={handleSignIn}
                    className="text-sm font-medium text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 transition"
                 >
                     Sign In
                 </button>
             )}
          </div>
        </div>
      </header>
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Feed />
      </main>
    </div>
  )
}

export default App