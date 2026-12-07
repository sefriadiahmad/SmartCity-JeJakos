import { useState } from 'react';
import { FiCheck } from 'react-icons/fi';
import { getPhotoUrl } from '../../utils/imageUrl';

function SenderAvatar({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-[11px] font-bold text-[var(--jk-sage-700)]"
      >
        {(name || 'U')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Pengirim'}
      width={28}
      height={28}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="h-7 w-7 shrink-0 rounded-full border border-[var(--jk-sage-200)] object-cover"
    />
  );
}

export default function MessageBubble({ message, isOwn }) {
  if (!message) return null;

  const timeFormatted = message.created_at
    ? new Date(message.created_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const senderPhoto = message.sender?.photo_url ? getPhotoUrl(message.sender.photo_url) : null;

  return (
    <div className={`my-1.5 flex w-full ${isOwn ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`flex max-w-[85%] items-end gap-2 sm:max-w-[75%] ${
          isOwn ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {!isOwn && <SenderAvatar src={senderPhoto} name={message.sender?.name} />}

        <div
          className={`break-words rounded-[16px] px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm ${
            isOwn
              ? 'rounded-br-[4px] bg-[var(--jk-wood-500)] text-white'
              : 'rounded-bl-[4px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-[var(--jk-ink)]'
          }`}
        >
          {!isOwn && message.sender?.name && (
            <p className="mb-0.5 text-[11px] font-bold text-[var(--jk-sage-700)]">
              {message.sender.name}
            </p>
          )}

          <p className="whitespace-pre-wrap">{message.content}</p>

          <div
            className={`jk-tabular mt-1 flex items-center justify-end gap-1 text-[10px] ${
              isOwn ? 'text-[#FBF7F0]/80' : 'text-[var(--jk-muted)]'
            }`}
          >
            <span>{timeFormatted}</span>
            {isOwn && (
              <span
                title={message.is_read ? 'Sudah dibaca' : 'Terkirim'}
                aria-label={message.is_read ? 'Sudah dibaca' : 'Terkirim'}
                className="inline-flex items-center"
              >
                {message.is_read ? (
                  <>
                    <FiCheck className="h-3 w-3" aria-hidden="true" />
                    <FiCheck className="-ml-1.5 h-3 w-3" aria-hidden="true" />
                  </>
                ) : (
                  <FiCheck className="h-3 w-3" aria-hidden="true" />
                )}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
