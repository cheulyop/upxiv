import { Calendar, ExternalLink, Heart, User } from 'lucide-react';
import { useState } from 'react';
import type { Paper } from '../types';
import { cn } from '../lib/utils';

interface PaperCardProps {
  paper: Paper;
  isLiked?: boolean;
  onLike?: (id: string, liked: boolean) => void;
}

export function PaperCard({ paper, isLiked = false, onLike }: PaperCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleLike = () => {
    if (onLike) {
      onLike(paper.id, !isLiked);
    }
  };

  const toggleAbstract = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-300 border border-gray-100 dark:border-gray-700 flex flex-col">
      <div className="p-6 flex flex-col flex-grow">
        <div className="flex justify-between items-start mb-2">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
            {paper.category || 'Uncategorized'}
          </span>
          <button
            onClick={handleLike}
            className={cn(
              "p-2 rounded-full transition-colors duration-200 focus:outline-none",
              isLiked 
                ? "text-red-500 bg-red-50 dark:bg-red-900/20" 
                : "text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            )}
            aria-label={isLiked ? "Unlike" : "Like"}
          >
            <Heart className={cn("w-5 h-5", isLiked && "fill-current")} />
          </button>
        </div>

        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2 leading-tight">
          {paper.title}
        </h3>

        <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-4 space-x-4">
          <div className="flex items-center">
            <Calendar className="w-4 h-4 mr-1" />
            <span>{paper.published_at ? new Date(paper.published_at).toLocaleDateString() : 'Unknown Date'}</span>
          </div>
          {paper.authors && paper.authors.length > 0 && (
            <div className="flex items-center truncate max-w-[200px]" title={paper.authors.join(', ')}>
              <User className="w-4 h-4 mr-1 flex-shrink-0" />
              <span className="truncate">{paper.authors[0]} {paper.authors.length > 1 && `+ ${paper.authors.length - 1} others`}</span>
            </div>
          )}
        </div>

        <div className="text-gray-600 dark:text-gray-300 text-sm mb-4 flex-grow">
          <p className={cn("transition-all duration-300", isExpanded ? "" : "line-clamp-3")}>
            {paper.abstract}
          </p>
          {paper.abstract && paper.abstract.length > 150 && (
             <button 
               onClick={toggleAbstract}
               className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-xs font-medium mt-1 focus:outline-none"
             >
               {isExpanded ? "Show less" : "Read more"}
             </button>
          )}
        </div>

        <div className="mt-auto pt-4 border-t border-gray-100 dark:border-gray-700">
            {paper.pdf_url && (
                <a 
                    href={paper.pdf_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                >
                    <ExternalLink className="w-4 h-4 mr-1" />
                    View PDF
                </a>
            )}
        </div>
      </div>
    </div>
  );
}
