import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeSanitize from 'rehype-sanitize';
import 'katex/dist/katex.min.css';
import { cn } from '../lib/cn';

interface MarkdownViewProps {
  children: string;
  className?: string;
  inline?: boolean;
}

export function MarkdownView({ children, className, inline = false }: MarkdownViewProps) {
  return (
    <div className={cn('md-body', inline && 'md-inline', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeSanitize, rehypeKatex]}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
