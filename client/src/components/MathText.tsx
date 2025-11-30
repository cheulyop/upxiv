import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

interface MathTextProps {
    content: string;
    className?: string;
    isInline?: boolean; // If true, renders as span and avoids block elements
}

export function MathText({ content, className, isInline = false }: MathTextProps) {
    const Wrapper = isInline ? 'span' : 'div';

    return (
        <Wrapper className={cn(className)}>
            <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
                components={
                    isInline
                        ? {
                            p: ({ node, ...props }) => <span {...props} />,
                            div: ({ node, ...props }) => <span {...props} />,
                        }
                        : undefined
                }
            >
                {content}
            </ReactMarkdown>
        </Wrapper>
    );
}
