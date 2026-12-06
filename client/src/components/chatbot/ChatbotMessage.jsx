import { Link } from 'react-router-dom';
import { FiUser, FiAlertCircle, FiHome } from 'react-icons/fi';
import ChatbotKosCard from './ChatbotKosCard';

function renderFormattedContent(text, isUser) {
  if (!text) return null;

  const lines = text.split('\n');
  const linkClass = isUser
    ? 'font-semibold text-[var(--jk-wood-200)] underline underline-offset-2'
    : 'font-semibold text-[var(--jk-wood-600)] hover:text-[var(--jk-ink)] underline underline-offset-2';

  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();

    if (!trimmed) {
      return <div key={lineIdx} className="h-1.5" />;
    }

    const headerMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headerMatch) {
      return (
        <h4
          key={lineIdx}
          className={`mt-1.5 mb-0.5 text-xs font-bold sm:text-sm ${
            isUser ? 'text-white' : 'text-[var(--jk-ink)]'
          }`}
        >
          {headerMatch[2]}
        </h4>
      );
    }

    const parts = [];
    const inlineRegex = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|(\/kos\/\d+)/g;
    let lastIndex = 0;
    let match;

    while ((match = inlineRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.substring(lastIndex, match.index));
      }

      const [, linkText, linkUrl, boldText, plainKosLink] = match;

      if (linkText && linkUrl) {
        if (linkUrl.startsWith('/kos/')) {
          parts.push(
            <Link key={`${lineIdx}-${match.index}`} to={linkUrl} className={linkClass}>
              {linkText}
            </Link>
          );
        } else {
          parts.push(
            <a
              key={`${lineIdx}-${match.index}`}
              href={linkUrl}
              target="_blank"
              rel="noreferrer"
              className={linkClass}
            >
              {linkText}
            </a>
          );
        }
      } else if (boldText) {
        parts.push(
          <strong
            key={`${lineIdx}-${match.index}`}
            className={isUser ? 'font-bold text-white' : 'font-bold text-[var(--jk-ink)]'}
          >
            {boldText}
          </strong>
        );
      } else if (plainKosLink) {
        parts.push(
          <Link key={`${lineIdx}-${match.index}`} to={plainKosLink} className={linkClass}>
            {plainKosLink}
          </Link>
        );
      }

      lastIndex = inlineRegex.lastIndex;
    }

    if (lastIndex < line.length) {
      parts.push(line.substring(lastIndex));
    }

    const isBullet = /^[•\-*]\s/.test(trimmed);
    const isNumbered = /^\d+\.\s/.test(trimmed);

    if (isBullet || isNumbered) {
      return (
        <div key={lineIdx} className="relative my-0.5 pl-3 text-xs leading-relaxed sm:text-sm">
          <span
            className={`mr-1.5 select-none font-bold ${
              isUser ? 'text-[var(--jk-wood-200)]' : 'text-[var(--jk-wood-500)]'
            }`}
            aria-hidden="true"
          >
            •
          </span>
          {parts}
        </div>
      );
    }

    return (
      <p key={lineIdx} className="my-0.5 text-xs leading-relaxed sm:text-sm">
        {parts}
      </p>
    );
  });
}

export default function ChatbotMessage({ message, onPromptSelect }) {
  if (!message) return null;

  const isUser = message.role === 'user';
  const hasKosCards = Array.isArray(message.kos) && message.kos.length > 0;

  return (
    <div className={`my-2 flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`flex max-w-[92%] items-start gap-2.5 sm:max-w-[86%] ${
          isUser ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Role indicator without AI-slop robot/CPU glyph */}
        <div
          aria-hidden="true"
          className={`mt-0.5 flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-[10px] text-xs font-bold ${
            isUser
              ? 'bg-[var(--jk-wood-500)] text-white'
              : 'border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
          }`}
        >
          {isUser ? <FiUser className="h-4 w-4" /> : 'JJ'}
        </div>

        <div className="flex flex-1 flex-col space-y-2 overflow-hidden">
          <div
            className={`rounded-[14px] px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm ${
              isUser
                ? 'rounded-tr-[4px] bg-[var(--jk-wood-500)] text-white'
                : 'rounded-tl-[4px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-[var(--jk-ink)]'
            }`}
          >
            {renderFormattedContent(message.content, isUser)}

            {message.fallback_applied && message.fallback_reason && (
              <div className="mt-2.5 flex items-start gap-2 rounded-[10px] border border-[var(--jk-warn-fill)]/30 bg-[var(--jk-warn-bg)] p-2.5 text-[11px] leading-normal text-[var(--jk-warn-text)]">
                <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <strong>Penyesuaian Kriteria:</strong> {message.fallback_reason}
                </div>
              </div>
            )}
          </div>

          {hasKosCards && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--jk-ink)]">
                  <FiHome className="h-3.5 w-3.5 text-[var(--jk-sage-600)]" aria-hidden="true" />
                  <span>Rekomendasi Kos ({message.kos.length})</span>
                </span>
                <span className="rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                  Data Database
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {message.kos.map((kos) => (
                  <ChatbotKosCard
                    key={kos.id}
                    kos={kos}
                    onAskAbout={onPromptSelect}
                  />
                ))}
              </div>
            </div>
          )}

          {message.timestamp && (
            <span
              className={`select-none px-1 text-[11px] text-[var(--jk-muted)] ${
                isUser ? 'text-right' : 'text-left'
              }`}
            >
              {message.timestamp}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
