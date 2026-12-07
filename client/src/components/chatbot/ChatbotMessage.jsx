import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { FiUser, FiAlertCircle, FiHome } from 'react-icons/fi';
import ChatbotKosCard from './ChatbotKosCard';
import { parseInlineTokens, parseMarkdownBlocks } from '../../utils/chatbotMarkdown';

function renderInlineNodes(nodes, isUser, keyPrefix) {
  const linkClass = isUser
    ? 'font-semibold text-[var(--jk-cream-100)] underline underline-offset-2 hover:text-white'
    : 'font-semibold text-[var(--jk-wood-600)] underline underline-offset-2 hover:text-[var(--jk-ink)]';

  const strongClass = isUser
    ? 'font-bold text-white'
    : 'font-bold text-[var(--jk-ink)]';

  const codeClass = isUser
    ? 'rounded-[5px] bg-white/15 px-1.5 py-0.5 font-mono text-[0.9em] text-white'
    : 'rounded-[5px] border border-[var(--jk-sage-200)] bg-[var(--jk-cream-50)] px-1.5 py-0.5 font-mono text-[0.9em] text-[var(--jk-ink)]';

  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;

    switch (node.type) {
      case 'text':
        return <Fragment key={key}>{node.value}</Fragment>;
      case 'strong':
        return (
          <strong key={key} className={strongClass}>
            {renderInlineNodes(node.children, isUser, key)}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic">
            {renderInlineNodes(node.children, isUser, key)}
          </em>
        );
      case 'strong_em':
        return (
          <strong key={key} className={`${strongClass} italic`}>
            {renderInlineNodes(node.children, isUser, key)}
          </strong>
        );
      case 'del':
        return (
          <del key={key} className="line-through opacity-75">
            {renderInlineNodes(node.children, isUser, key)}
          </del>
        );
      case 'code':
        return (
          <code key={key} className={codeClass}>
            {node.value}
          </code>
        );
      case 'link':
        if (node.internal) {
          return (
            <Link key={key} to={node.href} className={linkClass}>
              {renderInlineNodes(node.children, isUser, key)}
            </Link>
          );
        }
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            {renderInlineNodes(node.children, isUser, key)}
          </a>
        );
      default:
        return null;
    }
  });
}

function renderInline(text, isUser, keyPrefix) {
  return renderInlineNodes(parseInlineTokens(text), isUser, keyPrefix);
}

function renderFormattedContent(text, isUser) {
  if (!text) return null;

  // Preserve user-typed text verbatim with clean line wrapping
  if (isUser) {
    return (
      <p className="whitespace-pre-wrap break-words text-xs leading-relaxed sm:text-sm">
        {text}
      </p>
    );
  }

  const blocks = parseMarkdownBlocks(text);
  if (blocks.length === 0) return null;

  return (
    <div className="space-y-2 text-xs leading-relaxed sm:text-sm">
      {blocks.map((block, blockIdx) => {
        const key = `blk-${blockIdx}`;

        if (block.type === 'hr') {
          return (
            <hr
              key={key}
              className="my-2 border-0 border-t border-[var(--jk-sage-200)]"
            />
          );
        }

        if (block.type === 'heading') {
          return (
            <h4
              key={key}
              className="pt-0.5 text-xs font-bold leading-snug text-[var(--jk-ink)] sm:text-sm"
            >
              {renderInline(block.content, false, key)}
            </h4>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={key}
              className="border-l-2 border-[var(--jk-wood-500)] bg-[var(--jk-sage-50)] py-1.5 pl-3 pr-2.5 text-xs italic text-[var(--jk-ink-body)]"
            >
              {block.content.split('\n').map((qLine, qIdx) => (
                <p key={`${key}-q-${qIdx}`} className={qIdx > 0 ? 'mt-1' : ''}>
                  {renderInline(qLine, false, `${key}-q-${qIdx}`)}
                </p>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'ordered_list') {
          const hasNestedDetails = block.items.some((it) => it.children.length > 0);
          return (
            <ol key={key} className={hasNestedDetails ? 'space-y-2.5' : 'space-y-1.5'}>
              {block.items.map((item, itemIdx) => (
                <li key={`${key}-ol-${itemIdx}`} className="flex items-start gap-2">
                  <span className="jk-tabular min-w-[1.35rem] shrink-0 text-right font-bold text-[var(--jk-wood-600)]">
                    {item.number}.
                  </span>
                  <div className="min-w-0 flex-1 break-words">
                    <div>{renderInline(item.content, false, `${key}-ol-${itemIdx}`)}</div>
                    {item.children.length > 0 && (
                      <ul className="mt-1 space-y-1">
                        {item.children.map((child, childIdx) => (
                          <li
                            key={`${key}-ol-${itemIdx}-sub-${childIdx}`}
                            className="flex items-start gap-2"
                          >
                            <span
                              className="mt-[0.52em] h-1.5 w-1.5 shrink-0 rounded-full border border-[var(--jk-sage-600)] bg-transparent"
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 break-words">
                              {renderInline(
                                child.content,
                                false,
                                `${key}-ol-${itemIdx}-sub-${childIdx}`
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === 'unordered_list') {
          return (
            <ul key={key} className="space-y-1.5">
              {block.items.map((item, itemIdx) => (
                <li key={`${key}-ul-${itemIdx}`} className="flex items-start gap-2">
                  <span
                    className="mt-[0.5em] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--jk-wood-500)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 break-words">
                    <div>{renderInline(item.content, false, `${key}-ul-${itemIdx}`)}</div>
                    {item.children.length > 0 && (
                      <ul className="mt-1 space-y-1">
                        {item.children.map((child, childIdx) => (
                          <li
                            key={`${key}-ul-${itemIdx}-sub-${childIdx}`}
                            className="flex items-start gap-2"
                          >
                            <span
                              className="mt-[0.52em] h-1.5 w-1.5 shrink-0 rounded-full border border-[var(--jk-sage-600)] bg-transparent"
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 break-words">
                              {renderInline(
                                child.content,
                                false,
                                `${key}-ul-${itemIdx}-sub-${childIdx}`
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          );
        }

        // Paragraph block
        return (
          <p key={key} className="break-words">
            {block.lines.map((pLine, lineIdx) => (
              <Fragment key={`${key}-p-${lineIdx}`}>
                {lineIdx > 0 && <br />}
                {renderInline(pLine, false, `${key}-p-${lineIdx}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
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

            {!isUser &&
              Array.isArray(message.personalization_applied) &&
              message.personalization_applied.length > 0 && (
                <p className="mt-2 border-t border-[var(--jk-sage-200)] pt-1.5 text-[11px] font-medium text-[var(--jk-sage-700)]">
                  Disesuaikan dengan preferensi akun Anda
                </p>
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
