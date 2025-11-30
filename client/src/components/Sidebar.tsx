import { BookOpen, ChevronRight, LayoutGrid, Library, Settings, LogOut, User as UserIcon, MessageSquare, Trash2, Globe, FileText, ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/AuthModal';
import { useChatUI } from '@/context/ChatUIContext';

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
    mode: 'global' | 'paper';
}

export function Sidebar({ selectedCategory, setSelectedCategory, categories }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { openBubble } = useChatUI();
  const isHome = location.pathname === '/';
  const [recentChats, setRecentChats] = useState<ChatSession[]>([]);
  const { user, signOut } = useAuth();
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(true);
  const [isRecentChatsOpen, setIsRecentChatsOpen] = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(false);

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
                  setRecentChats(data);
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
    <aside 
        className={cn(
            "border-r border-border bg-card overflow-y-auto overflow-x-hidden flex-shrink-0 flex flex-col h-full font-sans transition-all duration-300 ease-in-out",
            isCollapsed ? "w-16" : "w-64"
        )}
    >
      {/* 1. Global Navigation (Always Visible) */}
      <div className="p-4 border-b border-border flex-shrink-0">
         <div className={cn("flex items-center mb-6 text-xl font-bold tracking-tight text-foreground transition-all", isCollapsed ? "justify-center" : "justify-between")}>
             {!isCollapsed && <span className="whitespace-nowrap">UpXiv</span>}
             <button 
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
                title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
             >
                {isCollapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-4 h-4" />}
             </button>
         </div>
         
         <nav className="space-y-1">
            <Link 
              to="/" 
              className={cn(
                "flex items-center gap-3 rounded-md text-sm font-medium transition-colors group relative whitespace-nowrap h-9",
                isHome ? "bg-secondary-background text-secondary-foreground" : "text-muted-foreground hover:bg-secondary-background/60 hover:text-foreground",
                isCollapsed ? "justify-center w-9 mx-auto" : "px-3"
              )}
              title={isCollapsed ? "Discover" : undefined}
            >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Discover</span>}
            </Link>
            <Link 
              to="/library" 
              className={cn(
                "flex items-center gap-3 rounded-md text-sm font-medium transition-colors group relative whitespace-nowrap h-9",
                location.pathname === '/library' ? "bg-secondary-background text-secondary-foreground" : "text-muted-foreground hover:bg-secondary-background/60 hover:text-foreground",
                isCollapsed ? "justify-center w-9 mx-auto" : "px-3"
              )}
              title={isCollapsed ? "My Library" : undefined}
            >
                <Library className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>My Library</span>}
            </Link>
             <button 
              className={cn(
                  "flex items-center gap-3 rounded-md text-sm font-medium text-muted-foreground hover:bg-secondary-background/60 hover:text-foreground transition-colors text-left group relative whitespace-nowrap h-9",
                  isCollapsed ? "justify-center w-9 mx-auto" : "px-3 w-full"
              )}
              title={isCollapsed ? "Settings" : undefined}
            >
                <Settings className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Settings</span>}
            </button>
         </nav>
      </div>

      {/* 2. Global Filters & History (Scrollable Area) */}
      <div className="flex-1 overflow-y-auto min-h-0 flex flex-col scrollbar-hide">
          {/* Categories */}
          <div className={cn("py-2", isCollapsed ? "px-2" : "px-5")}>
            {!isCollapsed ? (
                <button 
                    onClick={() => setIsCategoriesOpen(!isCategoriesOpen)}
                    className="flex items-center justify-between w-full mb-3 group whitespace-nowrap h-9"
                >
                    <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-muted-foreground" />
                        <h2 className="text-xs font-bold text-foreground uppercase tracking-wide">Categories</h2>
                    </div>
                    <div className={`transition-transform duration-200 ${isCategoriesOpen ? 'rotate-180' : ''}`}>
                        <ChevronDown className="w-3 h-3 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </div>
                </button>
            ) : (
                <button 
                    onClick={() => setIsCategoriesOpen(!isCategoriesOpen)}
                    className={cn(
                        "flex justify-center w-9 mx-auto mb-3 rounded-md hover:bg-muted transition-colors h-9 items-center",
                        isCategoriesOpen ? "text-foreground" : "text-muted-foreground"
                    )}
                    title="Toggle Categories"
                >
                     <BookOpen className="w-4 h-4" />
                </button>
            )}
            
            <div 
                className={cn(
                    "grid transition-all duration-300 ease-in-out",
                    isCategoriesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                )}
            >
                <div className="overflow-hidden">
                    <div className={cn("space-y-1 pb-2", isCollapsed && "space-y-1")}>
                        <button 
                            className={cn(
                                "text-xs font-medium rounded-md transition-all border-2 border-transparent flex items-center group whitespace-nowrap h-9",
                                isCollapsed ? "justify-center w-9 mx-auto" : "px-3 w-full justify-between",
                                selectedCategory === null && isHome
                                ? "bg-secondary-background text-secondary-foreground font-bold" 
                                : "text-muted-foreground hover:bg-secondary-background/60 hover:text-foreground"
                            )}
                            onClick={() => handleCategoryClick(null)}
                            title={isCollapsed ? "All Categories" : undefined}
                        >
                            {!isCollapsed ? (
                                <>
                                    <span>All Categories</span>
                                    {selectedCategory === null && isHome && <ChevronRight className="w-3 h-3 text-secondary-foreground" />}
                                </>
                            ) : (
                                <span className="font-bold">ALL</span>
                            )}
                        </button>
                        {categories.map((cat) => (
                            <button 
                            key={cat.id}
                            className={cn(
                                "text-xs font-medium rounded-md transition-all border-2 border-transparent flex items-center group whitespace-nowrap h-9",
                                isCollapsed ? "justify-center w-9 mx-auto" : "px-3 w-full justify-between",
                                selectedCategory === cat.id && isHome
                                    ? "bg-secondary-background text-secondary-foreground font-bold"
                                    : "text-muted-foreground hover:bg-secondary-background/60 hover:text-foreground"
                            )}
                            onClick={() => handleCategoryClick(cat.id)}
                            title={isCollapsed ? cat.label : undefined}
                            >
                            {!isCollapsed ? (
                                <>
                                    <span>
                                        <span className="font-bold">{cat.id}</span>
                                        {cat.label !== cat.id && <span className="ml-1 opacity-75 hidden xl:inline"> - {cat.label}</span>}
                                    </span>
                                    {selectedCategory === cat.id && isHome && <ChevronRight className="w-3 h-3 text-secondary-foreground" />}
                                </>
                            ) : (
                                <span className="font-bold">{cat.id}</span>
                            )}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
          </div>

          <div className={cn("border-t border-border/50", isCollapsed ? "mx-2" : "mx-5")} />

          {/* Recent Chats */}
          <div className={cn("py-2", isCollapsed ? "px-2" : "px-5")}>
               {!isCollapsed ? (
                  <button 
                        onClick={() => setIsRecentChatsOpen(!isRecentChatsOpen)}
                        className="flex items-center justify-between w-full mb-3 group whitespace-nowrap h-9"
                    >
                        <div className="flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-muted-foreground" />
                            <h2 className="text-xs font-bold text-foreground uppercase tracking-wide">Recent Chats</h2>
                        </div>
                        <div className={`transition-transform duration-200 ${isRecentChatsOpen ? 'rotate-180' : ''}`}>
                                <ChevronDown className="w-3 h-3 text-muted-foreground group-hover:text-foreground transition-colors" />
                        </div>
                    </button>
               ) : (
                   <button
                       onClick={() => setIsRecentChatsOpen(!isRecentChatsOpen)}
                       className={cn(
                           "flex justify-center w-9 mx-auto mb-3 rounded-md hover:bg-muted transition-colors h-9 items-center",
                           isRecentChatsOpen ? "text-foreground" : "text-muted-foreground"
                       )}
                       title="Toggle Recent Chats"
                   >
                       <MessageSquare className="w-4 h-4" />
                   </button>
               )}
              
              <div
                className={cn(
                    "grid transition-all duration-300 ease-in-out",
                    isRecentChatsOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                )}
              >
                <div className="overflow-hidden">
                    <div className="space-y-1 pb-2">
                        {recentChats.length === 0 ? (
                            !isCollapsed && <p className="text-xs text-muted-foreground italic px-2 py-1 whitespace-nowrap h-9 flex items-center">No recent chats</p>
                        ) : (
                            recentChats.map(chat => {
                                const isPaper = chat.mode === 'paper' && chat.paper_id;
                                
                                return (
                                    <div key={chat.id} className="group relative flex items-center justify-center">
                                        {isPaper ? (
                                            <Link
                                                to={`/paper/${chat.paper_id}?session_id=${chat.id}`}
                                                className={cn(
                                                    "flex items-center rounded-md transition-all text-left whitespace-nowrap h-9",
                                                    isCollapsed ? "justify-center w-9 mx-auto" : "px-3 w-full text-xs font-medium truncate pr-8",
                                                    location.search.includes(chat.id) 
                                                        ? "bg-primary/10 text-primary font-semibold" 
                                                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                                )}
                                                title={chat.title}
                                            >
                                                <FileText className="w-3 h-3 shrink-0 opacity-70" />
                                                {!isCollapsed && <span className="truncate ml-2">{chat.title}</span>}
                                            </Link>
                                        ) : (
                                            <button
                                                onClick={() => openBubble(chat.id)}
                                                className={cn(
                                                    "flex items-center rounded-md transition-all text-left whitespace-nowrap h-9",
                                                    isCollapsed ? "justify-center w-9 mx-auto" : "px-3 w-full text-xs font-medium truncate pr-8",
                                                    "text-muted-foreground hover:bg-muted hover:text-foreground"
                                                )}
                                                title={chat.title}
                                            >
                                                <Globe className="w-3 h-3 shrink-0 opacity-70" />
                                                {!isCollapsed && <span className="truncate ml-2">{chat.title}</span>}
                                            </button>
                                        )}
                                        
                                        {!isCollapsed && (
                                            <button
                                                onClick={(e) => deleteChat(e, chat.id)}
                                                className="absolute right-1 p-1.5 text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 rounded-md opacity-0 group-hover:opacity-100 transition-all top-1"
                                                title="Delete chat"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
              </div>
          </div>
      </div>

      {/* 3. User Auth (Bottom) */}
      <div className={cn("border-t border-border bg-muted/40 flex-shrink-0 transition-all", isCollapsed ? "p-2" : "p-5")}>
        {user ? (
            <div className={cn("flex items-center", isCollapsed ? "justify-center flex-col gap-2" : "gap-3")}>
                <div 
                    className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0 cursor-default"
                    title={user.email}
                >
                    {user.email?.[0].toUpperCase()}
                </div>
                {!isCollapsed && (
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{user.email}</p>
                        <button 
                            onClick={() => signOut()}
                            className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1 mt-0.5"
                        >
                            <LogOut className="w-3 h-3" />
                            Sign Out
                        </button>
                    </div>
                )}
                {isCollapsed && (
                    <button 
                        onClick={() => signOut()}
                        className="text-muted-foreground hover:text-destructive p-1"
                        title="Sign Out"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                )}
            </div>
        ) : (
            <AuthModal isOpen={isAuthOpen} onOpenChange={setIsAuthOpen}>
                <button 
                    className={cn(
                        "flex items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors shadow-sm",
                        isCollapsed ? "w-10 h-10 p-0" : "w-full gap-2 px-4 py-2.5"
                    )}
                    title={isCollapsed ? "Sign In" : undefined}
                >
                    <UserIcon className="w-4 h-4" />
                    {!isCollapsed && "Sign In"}
                </button>
            </AuthModal>
        )}
      </div>
    </aside>
  );
}
