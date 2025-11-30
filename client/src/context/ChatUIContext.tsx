import { createContext, useContext, useState, type ReactNode } from 'react';

interface ChatUIContextType {
    isBubbleOpen: boolean;
    activeBubbleSessionId: string | null;
    openBubble: (sessionId?: string) => void;
    closeBubble: () => void;
    setSessionId: (sessionId: string | null) => void;
}

const ChatUIContext = createContext<ChatUIContextType | undefined>(undefined);

export function ChatUIProvider({ children }: { children: ReactNode }) {
    const [isBubbleOpen, setIsBubbleOpen] = useState(false);
    const [activeBubbleSessionId, setActiveBubbleSessionId] = useState<string | null>(null);

    const openBubble = (sessionId?: string) => {
        setIsBubbleOpen(true);
        if (sessionId !== undefined) {
            setActiveBubbleSessionId(sessionId);
        }
    };

    const closeBubble = () => {
        setIsBubbleOpen(false);
    };

    const setSessionId = (sessionId: string | null) => {
        setActiveBubbleSessionId(sessionId);
    };

    return (
        <ChatUIContext.Provider value={{ isBubbleOpen, activeBubbleSessionId, openBubble, closeBubble, setSessionId }}>
            {children}
        </ChatUIContext.Provider>
    );
}

export function useChatUI() {
    const context = useContext(ChatUIContext);
    if (context === undefined) {
        throw new Error('useChatUI must be used within a ChatUIProvider');
    }
    return context;
}
