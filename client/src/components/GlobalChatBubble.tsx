import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function GlobalChatBubble() {
    return (
        <div className="fixed bottom-6 right-6 z-50">
            <Button 
                size="icon" 
                className="h-14 w-14 rounded-full shadow-lg bg-primary hover:bg-primary/90 text-primary-foreground transition-all hover:scale-105"
            >
                <MessageCircle className="h-7 w-7" />
            </Button>
        </div>
    );
}