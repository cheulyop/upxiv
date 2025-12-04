import { Feed } from '@/components/Feed';
import { useOutletContext } from 'react-router-dom';
import { useEffect } from 'react';
import { API_BASE_URL } from '@/lib/api';

interface Category {
    id: string;
    label: string;
}

interface HomeContextType {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    selectedCategory: string | null;
    setSidebarCategories: (categories: Category[]) => void;
}

export default function Home() {
    // Receive state from RootLayout
    const { searchQuery, setSearchQuery, selectedCategory, setSidebarCategories } = useOutletContext<HomeContextType>();

    useEffect(() => {
        async function fetchCategories() {
            try {
                const response = await fetch(`${API_BASE_URL}/papers/categories`);
                if (response.ok) {
                    const data = await response.json();
                    const mapped = data.map((c: string) => ({ 
                        id: c, 
                        label: c 
                    }));
                    setSidebarCategories(mapped);
                }
            } catch (error) {
                console.error("Failed to fetch categories", error);
            }
        }
        fetchCategories();
    }, []);

    return (
        <div className="min-h-full">
            <Feed 
                searchQuery={searchQuery} 
                setSearchQuery={setSearchQuery}
                category={selectedCategory} 
            />
        </div>
    );
}