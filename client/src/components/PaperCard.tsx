import { Calendar, ExternalLink, Heart, User } from 'lucide-react';
import { useState } from 'react';
import type { Paper } from '../types';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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
    <Card className="flex flex-col h-full hover:shadow-lg transition-shadow duration-300">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start mb-2">
          <Badge variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 hover:bg-blue-200 dark:hover:bg-blue-800">
            {paper.category || 'Uncategorized'}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLike}
            className={cn(
              "rounded-full h-8 w-8",
              isLiked 
                ? "text-red-500 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30" 
                : "text-gray-400 hover:text-red-500"
            )}
            aria-label={isLiked ? "Unlike" : "Like"}
          >
            <Heart className={cn("w-5 h-5", isLiked && "fill-current")} />
          </Button>
        </div>
        <CardTitle className="text-xl font-bold leading-tight">
          {paper.title}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-grow">
        <div className="flex items-center text-sm text-muted-foreground mb-4 space-x-4">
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

        <div className="text-muted-foreground text-sm">
          <p className={cn("transition-all duration-300", isExpanded ? "" : "line-clamp-3")}>
            {paper.abstract}
          </p>
          {paper.abstract && paper.abstract.length > 150 && (
             <Button 
               variant="link"
               onClick={toggleAbstract}
               className="p-0 h-auto font-medium mt-1"
             >
               {isExpanded ? "Show less" : "Read more"}
             </Button>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-0">
        {paper.pdf_url && (
            <Button asChild variant="outline" size="sm" className="w-full">
                <a 
                    href={paper.pdf_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    View PDF
                </a>
            </Button>
        )}
      </CardFooter>
    </Card>
  );
}
