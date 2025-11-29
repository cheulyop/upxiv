import os
from openai import AsyncOpenAI
from typing import List, Dict, Optional, AsyncGenerator
from dotenv import load_dotenv

load_dotenv()

class LLMService:
    def __init__(self):
        api_key = os.getenv("UPSTAGE_API_KEY")
        if not api_key:
            raise ValueError("UPSTAGE_API_KEY is not set")
            
        self.client = AsyncOpenAI(
            api_key=api_key,
            base_url="https://api.upstage.ai/v1/solar"
        )
        self.model = "solar-pro" # Alias for latest stable pro model

    async def chat_stream(
        self, 
        messages: List[Dict[str, str]], 
        context_text: Optional[str] = None,
        rag_context: Optional[str] = None
    ) -> AsyncGenerator[str, None]:
        """
        Stream chat completion.
        
        Args:
            messages: List of {"role": "user"|"assistant", "content": "..."}
            context_text: The full text of the 'active' paper (if any).
            rag_context: Snippets from other papers (if in library mode).
        """
        
        system_content = "You are an AI research assistant helping a user understand scientific papers."
        
        if context_text:
            system_content += f"\n\n=== CURRENT PAPER ===\n{context_text}\n=====================\n"
            system_content += "Answer questions primarily based on the Current Paper."
            
        if rag_context:
            system_content += f"\n\n=== LIBRARY CONTEXT ===\n{rag_context}\n=======================\n"
            system_content += "Use the Library Context to answer comparative questions."

        # Prepend system message
        full_messages = [{"role": "system", "content": system_content}] + messages

        try:
            stream = await self.client.chat.completions.create(
                model=self.model,
                messages=full_messages,
                stream=True
            )
            
            async for chunk in stream:
                if chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content
                    
        except Exception as e:
            print(f"LLM Error: {e}")
            yield f"[Error: {str(e)}]"
