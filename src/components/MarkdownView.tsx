import type { ReactNode } from 'react';

export interface MarkdownViewProps {
  content: string;
  className?: string;
}

interface Block {
  type: 'heading' | 'code' | 'list' | 'olist' | 'blockquote' | 'paragraph';
  level?: number;
  language?: string;
  lines: string[];
}

function parseMarkdownBlocks(markdown: string): Block[] {
  const normalized = markdown.replace(/\r\n/g, '\n');
  const rawLines = normalized.split('\n');
  const blocks: Block[] = [];

  let i = 0;
  while (i < rawLines.length) {
    const line = rawLines[i] ?? '';
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < rawLines.length) {
        const current = rawLines[i] ?? '';
        if (current.trim().startsWith('```')) {
          i += 1;
          break;
        }
        codeLines.push(current);
        i += 1;
      }
      blocks.push({ type: 'code', language, lines: codeLines });
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch?.[1] && headingMatch[2]) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        lines: [headingMatch[2]],
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < rawLines.length) {
        const current = (rawLines[i] ?? '').trim();
        if (!current.startsWith('>')) {
          break;
        }
        quoteLines.push(current.replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length) {
        const current = (rawLines[i] ?? '').trim();
        const match = /^[-*]\s+(.+)$/.exec(current);
        if (!match?.[1]) {
          break;
        }
        items.push(match[1]);
        i += 1;
      }
      blocks.push({ type: 'list', lines: items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length) {
        const current = (rawLines[i] ?? '').trim();
        const match = /^\d+\.\s+(.+)$/.exec(current);
        if (!match?.[1]) {
          break;
        }
        items.push(match[1]);
        i += 1;
      }
      blocks.push({ type: 'olist', lines: items });
      continue;
    }

    // Paragraph
    const paragraphLines: string[] = [];
    while (i < rawLines.length) {
      const current = rawLines[i] ?? '';
      const currTrim = current.trim();
      if (
        !currTrim ||
        currTrim.startsWith('```') ||
        /^(#{1,3})\s+/.test(currTrim) ||
        currTrim.startsWith('>') ||
        /^[-*]\s+/.test(currTrim) ||
        /^\d+\.\s+/.test(currTrim)
      ) {
        break;
      }
      paragraphLines.push(currTrim);
      i += 1;
    }
    blocks.push({ type: 'paragraph', lines: paragraphLines });
  }

  return blocks;
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\((https?:\/\/[^)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const full = match[0];
    if (full.startsWith('`') && full.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[13px] font-medium text-[#0F172A] border border-[#E2E8F0]"
        >
          {full.slice(1, -1)}
        </code>,
      );
    } else if (full.startsWith('**') && full.endsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-semibold text-[#0F172A]">
          {full.slice(2, -2)}
        </strong>,
      );
    } else if (full.startsWith('*') && full.endsWith('*')) {
      tokens.push(
        <em key={key++} className="italic">
          {full.slice(1, -1)}
        </em>,
      );
    } else if (match[2] && match[3]) {
      tokens.push(
        <a
          key={key++}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#2563EB] underline underline-offset-2 hover:text-[#1D4ED8]"
        >
          {match[2]}
        </a>,
      );
    }

    lastIndex = match.index + full.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export function MarkdownView({ content, className = '' }: MarkdownViewProps) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className={`space-y-4 text-[14px] leading-[22px] text-[#0F172A] ${className}`}>
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          const text = block.lines[0] ?? '';
          if (block.level === 1) {
            return (
              <h1
                key={index}
                className="text-[20px] font-bold leading-[28px] tracking-[-0.02em] text-[#0F172A] pt-1"
              >
                {renderInline(text)}
              </h1>
            );
          }
          if (block.level === 2) {
            return (
              <h2
                key={index}
                className="text-[17px] font-semibold leading-[24px] tracking-[-0.01em] text-[#0F172A] pt-2"
              >
                {renderInline(text)}
              </h2>
            );
          }
          return (
            <h3 key={index} className="text-[15px] font-semibold leading-[22px] text-[#0F172A] pt-1">
              {renderInline(text)}
            </h3>
          );
        }

        if (block.type === 'code') {
          return (
            <div key={index} className="overflow-hidden rounded-[8px] border border-[#E2E8F0]">
              {block.language && (
                <div className="border-b border-[#E2E8F0] bg-[#F1F5F9] px-3 py-1 text-[11px] font-mono-code font-medium uppercase tracking-wider text-[#475569]">
                  {block.language}
                </div>
              )}
              <pre className="overflow-x-auto bg-[#0F172A] p-4 text-[13px] leading-[20px] text-[#F8FAFC]">
                <code>{block.lines.join('\n')}</code>
              </pre>
            </div>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={index}
              className="border-l-4 border-[#2563EB] bg-[#EFF6FF] px-4 py-2.5 text-[#1E3A8A] rounded-r-[8px]"
            >
              {block.lines.map((l, i) => (
                <p key={i}>{renderInline(l)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'list') {
          return (
            <ul key={index} className="list-disc space-y-1.5 pl-5 text-[#334155]">
              {block.lines.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === 'olist') {
          return (
            <ol key={index} className="list-decimal space-y-1.5 pl-5 text-[#334155]">
              {block.lines.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={index} className="text-[#334155]">
            {renderInline(block.lines.join(' '))}
          </p>
        );
      })}
    </div>
  );
}
