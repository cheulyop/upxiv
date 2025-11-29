import { BookOpen, ChevronRight, LayoutGrid, Library, Settings, LogOut, User as UserIcon, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLocation, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/AuthModal';

const API_URL = 'http://localhost:8000';

interface SidebarProps {
  selectedCategory: string | null;
  setSelectedCategory: (category: string | null) => void;
}

interface Category {
    id: string;
    label: string;
}

interface ChatSession {
    id: string;
    title: string;
    paper_id: string | null;
    updated_at: string;
}

export function Sidebar({ selectedCategory, setSelectedCategory }: SidebarProps) {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const [categories, setCategories] = useState<Category[]>([]);
  const [recentChats, setRecentChats] = useState<ChatSession[]>([]);
  const { user, signOut } = useAuth();
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  useEffect(() => {
      async function fetchCategories() {
          try {
              // We'll add this endpoint to the backend
              const response = await fetch(`${API_URL}/papers/categories`);
              if (response.ok) {
                  const data = await response.json();
                  // Map the simple string list to objects, or handle object list if API returns that
                  // For now assuming API returns list of strings like ["cs.AI", "cs.LG"]
                  const mapped = data.map((c: string) => ({ 
                      id: c, 
                      label: c // We can map codes to labels later or ask API to provide them
                  }));
                  setCategories(mapped);
              }
          } catch (error) {
              console.error("Failed to fetch categories", error);
          }
      }
      if (isHome) {
          fetchCategories();
      }
  }, [isHome]);

  // Fetch recent chats when user logs in
  useEffect(() => {
      async function fetchChats() {
          if (!user) {
              setRecentChats([]);
              return;
          }
          try {
              const res = await fetch(`${API_URL}/chat/sessions?user_id=${user.id}`);
              if (res.ok) {
                  const data = await res.json();
                  // Filter for paper chats only for now
                  setRecentChats(data.filter((s: ChatSession) => s.paper_id));
              }
          } catch (error) {
              console.error("Failed to fetch chats", error);
          }
      }
      fetchChats();
  }, [user]);

  return (
    <aside className="w-64 border-r-2 border-gray-200 bg-white overflow-y-auto flex-shrink-0 flex flex-col h-full font-sans">
      {/* 1. Global Navigation (Always Visible) */}
      <div className="p-5 border-b border-gray-100">
         <div className="flex items-center gap-2 mb-6 text-xl font-bold tracking-tight text-gray-900">
             <span>ArXiv Recommender</span>
         </div>
         
         <nav className="space-y-1">
            <Link 
              to="/" 
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                isHome ? "bg-gray-100 text-gray-900" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
                <LayoutGrid className="w-4 h-4" />
                Discover
            </Link>
            <Link 
              to="/library" 
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                location.pathname === '/library' ? "bg-gray-100 text-gray-900" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
                <Library className="w-4 h-4" />
                My Library
            </Link>
             <button 
              className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors text-left"
            >
                <Settings className="w-4 h-4" />
                Settings
            </button>
         </nav>
      </div>

      {/* 2. Contextual Filters (Only on Home) */}
      {isHome && (
          <div className="p-5 space-y-8 flex-1">
            {/* Categories */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="w-4 h-4 text-gray-600" />
                <h2 className="text-xs font-bold text-gray-900 uppercase tracking-wide">Categories</h2>
              </div>
              <div className="space-y-1.5 max-h-[calc(100vh-300px)] overflow-y-auto">
                 <button 
                    className={cn(
                      "w-full px-3 py-2 text-xs font-medium transition-all text-left border-2 border-transparent flex justify-between items-center group",
                      selectedCategory === null 
                        ? "bg-gray-100 text-gray-900 font-bold" 
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    )}
                    onClick={() => setSelectedCategory(null)}
                 >
                     All Categories
                     {selectedCategory === null && <ChevronRight className="w-3 h-3 text-gray-900" />}
                 </button>
                 {categories.map((cat) => (
                   <button 
                     key={cat.id}
                     className={cn(
                       "w-full px-3 py-2 text-xs font-medium transition-all text-left border-2 border-transparent flex justify-between items-center group",
                        selectedCategory === cat.id
                            ? "bg-gray-100 text-gray-900 font-bold"
                            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                     )}
                     onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}
                   >
                     <span>
                        <span className="font-bold">{cat.id}</span>
                        {/* We hide the label if it's the same as ID to avoid redundancy until we have real labels */}
                        {cat.label !== cat.id && <span className="ml-1 opacity-75 hidden xl:inline"> - {cat.label}</span>}
                     </span>
                     {selectedCategory === cat.id && <ChevronRight className="w-3 h-3 text-gray-900" />}
                   </button>
                 ))}
              </div>
            </div>
          </div>
      )}

      {/* 2.5 Recent Research (History) */}
      {!isHome && recentChats.length > 0 && (
          <div className="p-5 space-y-3 flex-1 overflow-hidden flex flex-col">
              <div className="flex items-center gap-2 mb-1">
                  <MessageSquare className="w-4 h-4 text-gray-600" />
                  <h2 className="text-xs font-bold text-gray-900 uppercase tracking-wide">Recent Research</h2>
              </div>
              <div className="space-y-1 overflow-y-auto pr-1">
                  {recentChats.map(chat => (
                      <Link
                          key={chat.id}
                          to={`/paper/${chat.paper_id}?session_id=${chat.id}`}
                          className={cn(
                              "block w-full px-3 py-2 text-xs font-medium rounded-md transition-all text-left truncate",
                              location.search.includes(chat.id) 
                                ? "bg-indigo-50 text-indigo-700 font-semibold" 
                                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                          )}
                          title={chat.title}
                      >
                          {chat.title}
                      </Link>
                  ))}
              </div>
          </div>
      )}

      {/* 3. User Auth (Bottom) */}
      <div className="mt-auto p-5 border-t border-gray-100 bg-gray-50/50">
        {user ? (
            <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs">
                    {user.email?.[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{user.email}</p>
                    <button 
                        onClick={() => signOut()}
                        className="text-xs text-gray-500 hover:text-red-600 flex items-center gap-1 mt-0.5"
                    >
                        <LogOut className="w-3 h-3" />
                        Sign Out
                    </button>
                </div>
            </div>
        ) : (
            <AuthModal isOpen={isAuthOpen} onOpenChange={setIsAuthOpen}>
                <button className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gray-900 text-white text-sm font-bold hover:bg-gray-800 transition-colors shadow-sm">
                    <UserIcon className="w-4 h-4" />
                    Sign In
                </button>
            </AuthModal>
        )}
      </div>
    </aside>
  );
}
