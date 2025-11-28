import { Feed } from '@/components/Feed';
import { useOutletContext } from 'react-router-dom';

interface HomeContextType {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    selectedCategory: string | null;
}

export default function Home() {
    // Receive state from RootLayout
    const { searchQuery, setSearchQuery, selectedCategory } = useOutletContext<HomeContextType>();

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
