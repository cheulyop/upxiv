import { Calendar, ExternalLink, Bookmark, User, MessageSquare, Sparkles, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Paper } from '../types';
import { cn, formatRelativeTime } from '@/lib/utils';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MathText } from './MathText';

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
    <Card className="flex flex-col h-full border border-border shadow-none rounded-xl hover:border-foreground/20 transition-colors bg-card">
      <CardHeader className="pb-3 pt-5 px-5">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="font-normal rounded-md px-2.5 py-0.5">
              {paper.category || 'Uncategorized'}
            </Badge>
            {paper.categories && paper.categories.length > 0 && (
              <>
                {paper.categories
                  .filter(c => c !== paper.category)
                  .slice(0, 2)
                  .map(cat => (
                    <Badge key={cat} variant="outline" className="font-normal rounded-md px-2.5 py-0.5 text-muted-foreground border-muted-foreground/30">
                      {cat}
                    </Badge>
                  ))}
                {paper.categories.filter(c => c !== paper.category).length > 2 && (
                   <span className="text-[10px] text-muted-foreground">+{paper.categories.filter(c => c !== paper.category).length - 2}</span>
                )}
              </>
            )}
            {paper.is_ingested ? (
              <div title="Indexed for Global Chat">
                <Sparkles className="w-4 h-4 text-blue-600" />
              </div>
            ) : (
              <div title="Indexing content...">
                <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLike}
            className={cn(
              "rounded-full h-8 w-8 hover:bg-muted",
              isLiked 
                ? "text-primary hover:text-primary/90" 
                : "text-muted-foreground hover:text-foreground"
            )}
            aria-label={isLiked ? "Remove from Library" : "Save to Library"}
          >
            <Bookmark className={cn("w-4 h-4", isLiked && "fill-current")} />
          </Button>
        </div>
        <CardTitle className="text-xl font-bold leading-tight tracking-tight mb-2">
            <Link to={`/paper/${paper.id}`} className="hover:underline decoration-primary/50 underline-offset-4 transition-all block">
                <MathText content={paper.title} isInline={true} />
            </Link>
        </CardTitle>
        <div className="flex items-center text-xs text-muted-foreground space-x-4">
          <div className="flex items-center" title={paper.published_at ? new Date(paper.published_at).toLocaleString() : ''}>
            <Calendar className="w-3.5 h-3.5 mr-1.5 opacity-70" />
            <span>{paper.published_at ? formatRelativeTime(paper.published_at) : 'Unknown Date'}</span>
          </div>
          {paper.authors && paper.authors.length > 0 && (
            <div className="flex items-center truncate max-w-[200px]" title={paper.authors.join(', ')}>
              <User className="w-3.5 h-3.5 mr-1.5 opacity-70 flex-shrink-0" />
              <span className="truncate">{paper.authors[0]} {paper.authors.length > 1 && `+ ${paper.authors.length - 1} others`}</span>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-grow px-5 pb-2">
        <div className="text-muted-foreground text-sm leading-relaxed">
          <div className={cn("transition-all duration-300", isExpanded ? "" : "line-clamp-3")}>
             <MathText content={paper.abstract} isInline={true} />
          </div>
          {paper.abstract && paper.abstract.length > 150 && (
             <Button 
               variant="link"
               onClick={toggleAbstract}
               className="p-0 h-auto font-medium mt-2 text-foreground/80 hover:text-foreground"
             >
               {isExpanded ? "Show less" : "Read more"}
             </Button>
          )}
        </div>
      </CardContent>

      <CardFooter className="px-5 pb-5 pt-4 grid grid-cols-2 gap-3">
        <Button asChild variant="default" size="sm" className="w-full rounded-lg font-medium shadow-sm">
            <Link to={`/paper/${paper.id}`}>
                <MessageSquare className="w-4 h-4 mr-2" />
                Chat
            </Link>
        </Button>
        {paper.pdf_url && (
            <Button asChild variant="outline" size="sm" className="w-full rounded-lg border-border hover:bg-muted hover:text-foreground font-medium">
                <a 
                    href={paper.pdf_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    PDF
                </a>
            </Button>
        )}
      </CardFooter>
    </Card>
  );
}