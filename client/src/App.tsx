import { useEffect, useState } from 'react'
import { Feed } from './components/Feed'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'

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
    <div className="min-h-screen bg-background text-foreground font-sans antialiased">
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 max-w-screen-2xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-2 font-bold tracking-tight">
             <span className="text-xl">ArXiv Recommender</span>
          </div>
          <div className="flex items-center space-x-4">
             {user ? (
                 <div className="flex items-center gap-4">
                     <span className="text-sm text-muted-foreground hidden sm:inline">
                         {user.email}
                     </span>
                     <Button 
                        variant="ghost"
                        size="sm"
                        onClick={handleSignOut}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20"
                     >
                         Sign Out
                     </Button>
                 </div>
             ) : (
                 <Button 
                    variant="ghost"
                    size="sm"
                    onClick={handleSignIn}
                 >
                     Sign In
                 </Button>
             )}
          </div>
        </div>
      </header>
      
      <main className="flex-1">
        <Feed />
      </main>
    </div>
  )
}

export default App
