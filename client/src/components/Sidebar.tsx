import { BookOpen, ChevronRight, LayoutGrid, Library, Settings, LogOut, User as UserIcon, MessageSquare, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/AuthModal';

const API_URL = 'http://localhost:8000';

interface SidebarProps {
  selectedCategory: string | null;
  setSelectedCategory: (category: string | null) => void;
  categories: Category[];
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

export function Sidebar({ selectedCategory, setSelectedCategory, categories }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === '/';
  // const [categories, setCategories] = useState<Category[]>([]); // Removed internal state
  const [recentChats, setRecentChats] = useState<ChatSession[]>([]);
  const { user, signOut } = useAuth();
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  // Removed internal fetchCategories useEffect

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
  }, [user, location.pathname, location.search]);

  const handleCategoryClick = (categoryId: string | null) => {
      setSelectedCategory(selectedCategory === categoryId ? null : categoryId);
  };

  const deleteChat = async (e: React.MouseEvent, sessionId: string) => {
      e.preventDefault();
      e.stopPropagation();
      
      if (!user) return;
      if (!confirm("Are you sure you want to delete this chat session?")) return;

      try {
          const res = await fetch(`${API_URL}/chat/sessions/${sessionId}?user_id=${user.id}`, {
              method: 'DELETE',
          });
          
          if (res.ok) {
              setRecentChats(prev => prev.filter(c => c.id !== sessionId));
              // If we are currently on the deleted chat, navigate away
              if (location.search.includes(sessionId)) {
                   // Remove session_id from URL but keep paper path if on paper page, 
                   // or just go home? Let's keep it simple: refresh page or remove param.
                   // Actually, if we delete the session, the context is gone.
                   // Navigating to the same paper without session_id starts a new chat.
                   const params = new URLSearchParams(location.search);
                   if (params.get('session_id') === sessionId) {
                       params.delete('session_id');
                       navigate({ pathname: location.pathname, search: params.toString() });
                   }
              }
          } else {
              console.error("Failed to delete chat");
          }
      } catch (error) {
          console.error("Error deleting chat:", error);
      }
  };

  return (
    <aside className="w-64 border-r-2 border-gray-200 bg-white overflow-y-auto flex-shrink-0 flex flex-col h-full font-sans">
      {/* 1. Global Navigation (Always Visible) */}
      <div className="p-5 border-b border-gray-100 flex-shrink-0">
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

      {/* 2. Global Filters & History (Scrollable Area) */}
      <div className="flex-1 overflow-y-auto min-h-0 flex flex-col">
          {/* Categories */}
          <div className="p-5 pb-2">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-4 h-4 text-gray-600" />
              <h2 className="text-xs font-bold text-gray-900 uppercase tracking-wide">Categories</h2>
            </div>
            <div className="space-y-1.5">
               <button 
                  className={cn(
                    "w-full px-3 py-2 text-xs font-medium transition-all text-left border-2 border-transparent flex justify-between items-center group",
                    selectedCategory === null && isHome
                      ? "bg-gray-100 text-gray-900 font-bold" 
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  )}
                  onClick={() => handleCategoryClick(null)}
               >
                   All Categories
                   {selectedCategory === null && isHome && <ChevronRight className="w-3 h-3 text-gray-900" />}
               </button>
               {categories.map((cat) => (
                 <button 
                   key={cat.id}
                   className={cn(
                     "w-full px-3 py-2 text-xs font-medium transition-all text-left border-2 border-transparent flex justify-between items-center group",
                      selectedCategory === cat.id && isHome
                          ? "bg-gray-100 text-gray-900 font-bold"
                          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                   )}
                   onClick={() => handleCategoryClick(cat.id)}
                 >
                   <span>
                      <span className="font-bold">{cat.id}</span>
                      {cat.label !== cat.id && <span className="ml-1 opacity-75 hidden xl:inline"> - {cat.label}</span>}
                   </span>
                   {selectedCategory === cat.id && isHome && <ChevronRight className="w-3 h-3 text-gray-900" />}
                 </button>
               ))}
            </div>
          </div>

          {/* Recent Research */}
          {recentChats.length > 0 && (
              <div className="p-5 pt-2 mt-auto border-t border-gray-100">
                  <div className="flex items-center gap-2 mb-3">
                      <MessageSquare className="w-4 h-4 text-gray-600" />
                      <h2 className="text-xs font-bold text-gray-900 uppercase tracking-wide">Recent Research</h2>
                  </div>
                  <div className="space-y-1">
                      {recentChats.map(chat => (
                          <div key={chat.id} className="group relative flex items-center">
                              <Link
                                  to={`/paper/${chat.paper_id}?session_id=${chat.id}`}
                                  className={cn(
                                      "block w-full px-3 py-2 text-xs font-medium rounded-md transition-all text-left truncate pr-8",
                                      location.search.includes(chat.id) 
                                        ? "bg-indigo-50 text-indigo-700 font-semibold" 
                                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                                  )}
                                  title={chat.title}
                              >
                                  {chat.title}
                              </Link>
                              <button
                                  onClick={(e) => deleteChat(e, chat.id)}
                                  className="absolute right-1 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md opacity-0 group-hover:opacity-100 transition-all"
                                  title="Delete chat"
                              >
                                  <Trash2 className="w-3.5 h-3.5" />
                              </button>
                          </div>
                      ))}
                  </div>
              </div>
          )}
      </div>

      {/* 3. User Auth (Bottom) */}
      <div className="p-5 border-t border-gray-100 bg-gray-50/50 flex-shrink-0">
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
