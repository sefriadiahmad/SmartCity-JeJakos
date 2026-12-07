/**
 * Lightweight, dependency-free Markdown parser for JeJakos chatbot responses.
 * Handles headings, horizontal rules, blockquotes, ordered & unordered lists
 * (including nested sub-lists), bold, italic, bold+italic, strikethrough,
 * inline code, Markdown links, plain internal routes, and parentheses cleanly.
 */

const INTERNAL_ROUTE_RE = /^(\/kos\/\d+|\/bookings|\/invoices|\/login)(?![A-Za-z0-9_/-])/;
const EXTERNAL_URL_RE = /^https?:\/\/[^\s<>]+/i;
const HEADING_RE = /^(#{1,4})\s+(.+)$/;
const HR_RE = /^(?:---+|\*\*\*+|___+)$/;
const BLOCKQUOTE_RE = /^>\s?(.*)$/;
const ORDERED_ITEM_RE = /^([ \t]*)(\d+)[.)][ \t]+(.+)$/;
const UNORDERED_ITEM_RE = /^([ \t]*)(?:[•\-*+]|–|—)[ \t]+(.+)$/;

function isWordChar(ch) {
  return Boolean(ch && /[A-Za-z0-9]/.test(ch));
}

function getIndentWidth(spaces) {
  let width = 0;
  for (const ch of spaces || '') {
    width += ch === '\t' ? 2 : 1;
  }
  return width;
}

function normalizeBoldPairsInLine(line) {
  if (!line || !line.includes('**')) return line;

  // Match sequential **...** pairs from left to right so closing ** never pairs with next opening **
  let result = '';
  let i = 0;
  while (i < line.length) {
    const openIdx = line.indexOf('**', i);
    if (openIdx === -1) {
      result += line.slice(i);
      break;
    }

    // Preserve triple asterisks ***...*** untouched
    if (line[openIdx + 2] === '*') {
      result += line.slice(i, openIdx + 3);
      i = openIdx + 3;
      continue;
    }

    const closeIdx = line.indexOf('**', openIdx + 2);
    if (closeIdx === -1) {
      result += line.slice(i);
      break;
    }

    result += line.slice(i, openIdx);
    const inner = line.slice(openIdx + 2, closeIdx);
    const leadingWs = inner.match(/^[ \t]+/)?.[0] || '';
    const trailingWs = inner.match(/[ \t]+$/)?.[0] || '';
    const trimmedInner = inner.trim();

    if (!trimmedInner) {
      result += ' ';
    } else {
      const prevChar = result[result.length - 1];
      const nextChar = line[closeIdx + 2];
      const before = leadingWs && prevChar && !/\s/.test(prevChar) ? ' ' : '';
      const after = trailingWs && nextChar && !/[\s,.;:!?)]/.test(nextChar) ? ' ' : '';
      result += `${before}**${trimmedInner}**${after}`;
    }

    i = closeIdx + 2;
  }

  return result;
}

/**
 * Clean common spacing/marker artifacts so both fresh and previously saved logs render neatly
 */
export function normalizeChatbotText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';

  return rawText
    .replace(/\r\n?/g, '\n')
    .replace(/^([ \t]*)[•\-*+][ \t]+(\d+[.)][ \t]+)/gm, '$1$2')
    .replace(/^([ \t]*)[•][ \t]+[-*+][ \t]+/gm, '$1- ')
    .replace(/^([ \t]*)[-•*+][ \t]+[•][ \t]+/gm, '$1- ')
    .replace(/^([ \t]*-)(\*\*)/gm, '$1 $2')
    .replace(/^([ \t]*\d+[.)])(\*\*|[A-Za-z])/gm, '$1 $2')
    .split('\n')
    .map(normalizeBoldPairsInLine)
    .join('\n')
    .replace(/\([ \t]+/g, '(')
    .replace(/[ \t]+\)/g, ')')
    .replace(/(Rp\.?\s*[\d.,]+)[ \t]*\/[ \t]*(bulan|tahun|bln|thn)\b/gi, '$1/$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function findClosingToken(str, delim, fromIndex, { requireWordBoundaryAfter = false } = {}) {
  const delimLen = delim.length;
  let idx = str.indexOf(delim, fromIndex);

  while (idx !== -1) {
    const prevChar = str[idx - 1];
    const nextChar = str[idx + delimLen];

    const hasContent = idx > fromIndex;
    const validPrev = prevChar && !/\s/.test(prevChar);
    const validSingleStar =
      delim !== '*' || (prevChar !== '*' && nextChar !== '*');
    const validSingleUnderscore =
      delim !== '_' || (prevChar !== '_' && nextChar !== '_');
    const validAfterBoundary = !requireWordBoundaryAfter || !isWordChar(nextChar);

    if (
      hasContent &&
      validPrev &&
      validSingleStar &&
      validSingleUnderscore &&
      validAfterBoundary
    ) {
      return idx;
    }

    idx = str.indexOf(delim, idx + 1);
  }

  return -1;
}

function findMarkdownLinkEnd(str, startIndex) {
  // Find matching ']' allowing balanced brackets inside label
  let bracketDepth = 0;
  let bracketEnd = -1;
  for (let idx = startIndex; idx < str.length; idx += 1) {
    if (str[idx] === '[') bracketDepth += 1;
    else if (str[idx] === ']') {
      bracketDepth -= 1;
      if (bracketDepth === 0) {
        bracketEnd = idx;
        break;
      }
    }
  }

  if (bracketEnd <= startIndex + 1 || str[bracketEnd + 1] !== '(') {
    return null;
  }

  // Find matching ')' allowing balanced parens inside URL
  let parenDepth = 0;
  let parenEnd = -1;
  for (let idx = bracketEnd + 1; idx < str.length; idx += 1) {
    if (str[idx] === '(') parenDepth += 1;
    else if (str[idx] === ')') {
      parenDepth -= 1;
      if (parenDepth === 0) {
        parenEnd = idx;
        break;
      }
    } else if (/\s/.test(str[idx])) {
      break;
    }
  }

  if (parenEnd === -1) return null;

  const label = str.slice(startIndex + 1, bracketEnd);
  const href = str.slice(bracketEnd + 2, parenEnd).trim();
  if (!href) return null;

  return { label, href, endIndex: parenEnd + 1 };
}

function trimExternalUrl(rawUrl) {
  let url = rawUrl;
  while (url.length > 0) {
    const last = url[url.length - 1];
    if (/[.,;:!?]/.test(last)) {
      url = url.slice(0, -1);
      continue;
    }
    if (last === ')') {
      const openCount = (url.match(/\(/g) || []).length;
      const closeCount = (url.match(/\)/g) || []).length;
      if (closeCount > openCount) {
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return url;
}

/**
 * Parse inline Markdown tokens (links, bold, italic, bold+italic, strikethrough, code, routes)
 */
export function parseInlineTokens(text, depth = 0) {
  if (!text) return [];
  if (depth >= 4) {
    return [{ type: 'text', value: text }];
  }

  const tokens = [];
  let buffer = '';

  const flushText = () => {
    if (buffer) {
      tokens.push({ type: 'text', value: buffer });
      buffer = '';
    }
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : '';

    // 1. Inline code: `...`
    if (ch === '`') {
      const closeIdx = text.indexOf('`', i + 1);
      if (closeIdx > i + 1) {
        const content = text.slice(i + 1, closeIdx);
        const trimmedContent = content.trim();
        flushText();
        if (INTERNAL_ROUTE_RE.test(trimmedContent) && trimmedContent === trimmedContent.match(INTERNAL_ROUTE_RE)?.[0]) {
          tokens.push({
            type: 'link',
            href: trimmedContent,
            internal: true,
            children: [{ type: 'text', value: trimmedContent }],
          });
        } else {
          tokens.push({ type: 'code', value: content });
        }
        i = closeIdx + 1;
        continue;
      }
    }

    // 2. Markdown link: [label](href)
    if (ch === '[') {
      const linkMatch = findMarkdownLinkEnd(text, i);
      if (linkMatch) {
        const isInternal = linkMatch.href.startsWith('/') && !linkMatch.href.startsWith('//');
        const isExternal = /^https?:\/\//i.test(linkMatch.href);
        if (isInternal || isExternal) {
          flushText();
          tokens.push({
            type: 'link',
            href: linkMatch.href,
            internal: isInternal,
            children: parseInlineTokens(linkMatch.label, depth + 1),
          });
          i = linkMatch.endIndex;
          continue;
        }
      }
    }

    // 3. Bold + Italic: ***...***
    if (text.startsWith('***', i) && text[i + 3] && !/\s/.test(text[i + 3])) {
      const closeIdx = findClosingToken(text, '***', i + 3);
      if (closeIdx !== -1) {
        flushText();
        tokens.push({
          type: 'strong_em',
          children: parseInlineTokens(text.slice(i + 3, closeIdx), depth + 1),
        });
        i = closeIdx + 3;
        continue;
      }
    }

    // 4. Bold + Italic: ___...___
    if (
      text.startsWith('___', i) &&
      !isWordChar(prev) &&
      text[i + 3] &&
      !/\s/.test(text[i + 3])
    ) {
      const closeIdx = findClosingToken(text, '___', i + 3, {
        requireWordBoundaryAfter: true,
      });
      if (closeIdx !== -1) {
        flushText();
        tokens.push({
          type: 'strong_em',
          children: parseInlineTokens(text.slice(i + 3, closeIdx), depth + 1),
        });
        i = closeIdx + 3;
        continue;
      }
    }

    // 5. Bold: **...**
    if (text.startsWith('**', i)) {
      if (text[i + 2] && !/\s/.test(text[i + 2])) {
        let closeIdx = findClosingToken(text, '**', i + 2);
        // Handle bold ending with nested italic (**Kos *Putra*** -> inner "Kos *Putra*")
        if (closeIdx !== -1 && text[closeIdx + 2] === '*') {
          const innerCandidate = text.slice(i + 2, closeIdx);
          const singleStarCount = (innerCandidate.match(/\*/g) || []).length;
          if (singleStarCount % 2 === 1) {
            closeIdx += 1;
          }
        }
        if (closeIdx !== -1) {
          flushText();
          tokens.push({
            type: 'strong',
            children: parseInlineTokens(text.slice(i + 2, closeIdx), depth + 1),
          });
          i = closeIdx + 2;
          continue;
        }
      }
      // Strip stray unmatched ** instead of showing raw asterisks
      i += 2;
      continue;
    }

    // 6. Bold: __...__
    if (
      text.startsWith('__', i) &&
      !isWordChar(prev) &&
      text[i + 2] &&
      !/\s/.test(text[i + 2])
    ) {
      const closeIdx = findClosingToken(text, '__', i + 2, {
        requireWordBoundaryAfter: true,
      });
      if (closeIdx !== -1) {
        flushText();
        tokens.push({
          type: 'strong',
          children: parseInlineTokens(text.slice(i + 2, closeIdx), depth + 1),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    // 7. Strikethrough: ~~...~~
    if (text.startsWith('~~', i) && text[i + 2] && !/\s/.test(text[i + 2])) {
      const closeIdx = findClosingToken(text, '~~', i + 2);
      if (closeIdx !== -1) {
        flushText();
        tokens.push({
          type: 'del',
          children: parseInlineTokens(text.slice(i + 2, closeIdx), depth + 1),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    // 8. Italic: *...*
    if (ch === '*' && text[i + 1] && text[i + 1] !== '*' && !/\s/.test(text[i + 1])) {
      const closeIdx = findClosingToken(text, '*', i + 1);
      if (closeIdx !== -1) {
        flushText();
        tokens.push({
          type: 'em',
          children: parseInlineTokens(text.slice(i + 1, closeIdx), depth + 1),
        });
        i = closeIdx + 1;
        continue;
      }
    }

    // 9. Italic: _..._ (respect word boundaries so snake_case is untouched)
    if (
      ch === '_' &&
      !isWordChar(prev) &&
      text[i + 1] &&
      text[i + 1] !== '_' &&
      !/\s/.test(text[i + 1])
    ) {
      const closeIdx = findClosingToken(text, '_', i + 1, {
        requireWordBoundaryAfter: true,
      });
      if (closeIdx !== -1) {
        flushText();
        tokens.push({
          type: 'em',
          children: parseInlineTokens(text.slice(i + 1, closeIdx), depth + 1),
        });
        i = closeIdx + 1;
        continue;
      }
    }

    // 10. Plain internal SPA routes (/kos/:id, /bookings, /invoices, /login)
    if (ch === '/' && !isWordChar(prev)) {
      const routeMatch = text.slice(i).match(INTERNAL_ROUTE_RE);
      if (routeMatch) {
        flushText();
        tokens.push({
          type: 'link',
          href: routeMatch[1],
          internal: true,
          children: [{ type: 'text', value: routeMatch[1] }],
        });
        i += routeMatch[1].length;
        continue;
      }
    }

    // 11. Plain external URLs (http:// or https://)
    if ((ch === 'h' || ch === 'H') && !isWordChar(prev)) {
      const urlMatch = text.slice(i).match(EXTERNAL_URL_RE);
      if (urlMatch) {
        const cleanUrl = trimExternalUrl(urlMatch[0]);
        if (cleanUrl.length > 8) {
          flushText();
          tokens.push({
            type: 'link',
            href: cleanUrl,
            internal: false,
            children: [{ type: 'text', value: cleanUrl }],
          });
          i += cleanUrl.length;
          continue;
        }
      }
    }

    buffer += ch;
    i += 1;
  }

  flushText();
  return tokens;
}

/**
 * Parse Markdown text into structured blocks (paragraphs, headings, blockquotes,
 * horizontal rules, and ordered/unordered lists with nested sub-items).
 */
export function parseMarkdownBlocks(rawText) {
  const normalized = normalizeChatbotText(rawText);
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const blocks = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (HR_RE.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(HEADING_RE);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        content: headingMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (BLOCKQUOTE_RE.test(trimmed)) {
      const quoteLines = [];
      while (i < lines.length && BLOCKQUOTE_RE.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(BLOCKQUOTE_RE, '$1'));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        content: quoteLines.join('\n').trim(),
      });
      continue;
    }

    // Ordered list (with nested sub-bullets & single blank line tolerance between numbered items)
    const orderedMatch = line.match(ORDERED_ITEM_RE);
    if (orderedMatch) {
      const items = [];
      const baseIndent = getIndentWidth(orderedMatch[1]);

      while (i < lines.length) {
        const curLine = lines[i];
        const curTrimmed = curLine.trim();

        if (!curTrimmed) {
          // Look ahead across blank line: continue ordered list if next non-empty line is an ordered item
          let nextIdx = i + 1;
          while (nextIdx < lines.length && !lines[nextIdx].trim()) {
            nextIdx += 1;
          }
          if (nextIdx < lines.length && ORDERED_ITEM_RE.test(lines[nextIdx])) {
            i = nextIdx;
            continue;
          }
          break;
        }

        const itemOrdered = curLine.match(ORDERED_ITEM_RE);
        if (itemOrdered && getIndentWidth(itemOrdered[1]) <= baseIndent + 1) {
          items.push({
            number: parseInt(itemOrdered[2], 10),
            content: itemOrdered[3].trim(),
            children: [],
          });
          i += 1;
          continue;
        }

        // Sub-bullet belonging to the current numbered item (indented or immediately following without blank line)
        const itemUnordered = curLine.match(UNORDERED_ITEM_RE);
        if (itemUnordered && items.length > 0) {
          items[items.length - 1].children.push({
            content: itemUnordered[2].trim(),
          });
          i += 1;
          continue;
        }

        // Indented continuation line of the current numbered item or its last sub-bullet
        if (getIndentWidth(curLine.match(/^([ \t]*)/)?.[1]) >= baseIndent + 2 && items.length > 0) {
          const currentItem = items[items.length - 1];
          if (currentItem.children.length > 0) {
            const lastChild = currentItem.children[currentItem.children.length - 1];
            lastChild.content = `${lastChild.content} ${curTrimmed}`;
          } else {
            currentItem.content = `${currentItem.content} ${curTrimmed}`;
          }
          i += 1;
          continue;
        }

        break;
      }

      blocks.push({ type: 'ordered_list', items });
      continue;
    }

    // Unordered list (supports nested indented sub-bullets)
    const unorderedMatch = line.match(UNORDERED_ITEM_RE);
    if (unorderedMatch) {
      const items = [];
      const baseIndent = getIndentWidth(unorderedMatch[1]);

      while (i < lines.length) {
        const curLine = lines[i];
        const curTrimmed = curLine.trim();

        if (!curTrimmed) {
          let nextIdx = i + 1;
          while (nextIdx < lines.length && !lines[nextIdx].trim()) {
            nextIdx += 1;
          }
          if (nextIdx < lines.length && UNORDERED_ITEM_RE.test(lines[nextIdx])) {
            i = nextIdx;
            continue;
          }
          break;
        }

        const itemUnordered = curLine.match(UNORDERED_ITEM_RE);
        if (itemUnordered) {
          const indent = getIndentWidth(itemUnordered[1]);
          if (indent >= baseIndent + 2 && items.length > 0) {
            items[items.length - 1].children.push({
              content: itemUnordered[2].trim(),
            });
          } else {
            items.push({
              content: itemUnordered[2].trim(),
              children: [],
            });
          }
          i += 1;
          continue;
        }

        // Indented continuation line
        if (getIndentWidth(curLine.match(/^([ \t]*)/)?.[1]) >= baseIndent + 2 && items.length > 0) {
          const currentItem = items[items.length - 1];
          if (currentItem.children.length > 0) {
            const lastChild = currentItem.children[currentItem.children.length - 1];
            lastChild.content = `${lastChild.content} ${curTrimmed}`;
          } else {
            currentItem.content = `${currentItem.content} ${curTrimmed}`;
          }
          i += 1;
          continue;
        }

        break;
      }

      blocks.push({ type: 'unordered_list', items });
      continue;
    }

    // Paragraph (group consecutive plain text lines)
    const paraLines = [];
    while (i < lines.length) {
      const curLine = lines[i];
      const curTrimmed = curLine.trim();
      if (
        !curTrimmed ||
        HR_RE.test(curTrimmed) ||
        HEADING_RE.test(curTrimmed) ||
        BLOCKQUOTE_RE.test(curTrimmed) ||
        ORDERED_ITEM_RE.test(curLine) ||
        UNORDERED_ITEM_RE.test(curLine)
      ) {
        break;
      }
      paraLines.push(curTrimmed);
      i += 1;
    }

    if (paraLines.length > 0) {
      blocks.push({
        type: 'paragraph',
        lines: paraLines,
      });
    }
  }

  return blocks;
}
