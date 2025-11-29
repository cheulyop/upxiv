import { Sidebar } from '@/components/Sidebar';
import { GlobalChatBubble } from '@/components/GlobalChatBubble';
import { Outlet, useLocation } from 'react-router-dom';
import { useState } from 'react';

interface Category {
    id: string;
    label: string;
}

export function RootLayout() {
  const location = useLocation();
  // We can lift the filter state here so it persists when navigating back to Home
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sidebarCategories, setSidebarCategories] = useState<Category[]>([]);

  // Hide chat bubble on Workspace view (which starts with /paper/)
  const isWorkspace = location.pathname.startsWith('/paper/');

  return (
    <div className="flex h-screen bg-background overflow-hidden font-sans text-foreground">
        {/* Global Sidebar (Navigation + Contextual Filters) */}
        {!isWorkspace && (
             <Sidebar 
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                categories={sidebarCategories}
             />
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-auto relative">
            {/* The Outlet renders the child route (Home, Library, etc.) */}
            {/* We pass the filter state down via context or props if possible, 
                but for now we might need to rely on the Home page pulling from a shared store 
                or pass it via Outlet context. */}
            <Outlet context={{ 
                searchQuery, 
                setSearchQuery, 
                selectedCategory,
                setSidebarCategories 
            }} />
            
            {/* Global Assistant Chat Bubble */}
            {!isWorkspace && <GlobalChatBubble />}
        </main>
    </div>
  );
}
