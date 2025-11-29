import React, { createContext, useContext, useState, ReactNode } from 'react';

interface ChatUIContextType {
    isBubbleOpen: boolean;
    activeBubbleSessionId: string | null;
    openBubble: (sessionId?: string) => void;
    closeBubble: () => void;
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

    return (
        <ChatUIContext.Provider value={{ isBubbleOpen, activeBubbleSessionId, openBubble, closeBubble }}>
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
