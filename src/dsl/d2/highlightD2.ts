export type D2TokenKind = 'comment' | 'string' | 'arrow' | 'punctuation' | 'keyword';

export interface D2Token {
  readonly kind: D2TokenKind;
  readonly line: number;
  readonly col: number;
  readonly endCol: number;
}

const D2_KEYWORDS = new Set([
  'shape', 'style', 'icon', 'label', 'link', 'tooltip', 'near', 'width', 'height',
  'direction', 'constraint', 'source-arrowhead', 'target-arrowhead',
  'grid-rows', 'grid-columns', 'grid-gap', 'vertical-gap', 'horizontal-gap',
  'fill', 'fill-pattern', 'stroke', 'stroke-width', 'stroke-dash', 'border-radius',
  'opacity', 'shadow', '3d', 'multiple', 'double-border', 'animated', 'filled',
  'font', 'font-size', 'font-color', 'bold', 'italic', 'underline', 'text-transform',
  'true', 'false', 'sql_table', 'class', 'sequence_diagram', 'image', 'text',
]);

/** Tokenize D2 source per line while preserving every UTF-16 offset for overlay highlighting. */
export function tokenizeD2(source: string): readonly D2Token[] {
  const tokens: D2Token[] = [];
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let inBlockFence: string | null = null;
  let inBlockComment = false;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx]!;
    const lineNo = lineIdx + 1;

    if (inBlockComment) {
      const endIdx = line.indexOf('"""');
      if (endIdx !== -1 && line[endIdx - 1] !== '\\') {
        tokens.push({ kind: 'comment', line: lineNo, col: 1, endCol: endIdx + 4 });
        inBlockComment = false;
      } else if (line.length > 0) {
        tokens.push({ kind: 'comment', line: lineNo, col: 1, endCol: line.length + 1 });
      }
      continue;
    }

    if (inBlockFence !== null) {
      const endIdx = line.indexOf(inBlockFence);
      if (endIdx !== -1) {
        tokens.push({ kind: 'string', line: lineNo, col: 1, endCol: endIdx + inBlockFence.length + 1 });
        inBlockFence = null;
      } else if (line.length > 0) {
        tokens.push({ kind: 'string', line: lineNo, col: 1, endCol: line.length + 1 });
      }
      continue;
    }

    let i = 0;
    while (i < line.length) {
      const ch = line[i]!;
      if (ch === ' ' || ch === '\t') { i++; continue; }

      // Comment `# ...` (not escaped `\#`)
      if (ch === '#' && (i === 0 || line[i - 1] !== '\\')) {
        tokens.push({ kind: 'comment', line: lineNo, col: i + 1, endCol: line.length + 1 });
        break;
      }

      // Block comment `""" ... """`
      if (line.startsWith('"""', i)) {
        let j = i + 3;
        let closed = false;
        while (j < line.length) {
          if (line[j] === '\\' && j + 1 < line.length) { j += 2; continue; }
          if (line.startsWith('"""', j)) { j += 3; closed = true; break; }
          j++;
        }
        tokens.push({ kind: 'comment', line: lineNo, col: i + 1, endCol: j + 1 });
        i = j;
        if (!closed) { inBlockComment = true; break; }
        continue;
      }

      // Quoted string
      if (ch === '"' || ch === "'") {
        const start = i++;
        while (i < line.length && line[i] !== ch) {
          if (line[i] === '\\' && i + 1 < line.length) i += 2;
          else i++;
        }
        if (i < line.length) i++;
        tokens.push({ kind: 'string', line: lineNo, col: start + 1, endCol: i + 1 });
        continue;
      }

      // Pipe block `|md` / `||ts`
      if (ch === '|') {
        const match = /^(\|+)[^\s|]*/.exec(line.slice(i));
        if (match) {
          const fence = match[1]!;
          const afterOpen = i + match[0].length;
          const closeIdx = line.indexOf(fence, afterOpen);
          if (closeIdx !== -1) {
            tokens.push({ kind: 'string', line: lineNo, col: i + 1, endCol: closeIdx + fence.length + 1 });
            i = closeIdx + fence.length;
          } else {
            tokens.push({ kind: 'string', line: lineNo, col: i + 1, endCol: line.length + 1 });
            inBlockFence = fence;
            break;
          }
          continue;
        }
      }

      // Connection operators
      const slice3 = line.slice(i, i + 3);
      if (slice3 === '<->') {
        tokens.push({ kind: 'arrow', line: lineNo, col: i + 1, endCol: i + 4 });
        i += 3;
        continue;
      }
      const slice2 = line.slice(i, i + 2);
      if (slice2 === '->' || slice2 === '<-' || slice2 === '--') {
        tokens.push({ kind: 'arrow', line: lineNo, col: i + 1, endCol: i + 3 });
        i += 2;
        continue;
      }

      // Punctuation
      if ('{}:;.[ ]'.includes(ch) && ch !== ' ') {
        tokens.push({ kind: 'punctuation', line: lineNo, col: i + 1, endCol: i + 2 });
        i++;
        continue;
      }

      // Word / keyword
      const wordMatch = /^[A-Za-z0-9_-]+/.exec(line.slice(i));
      if (wordMatch) {
        const word = wordMatch[0];
        if (D2_KEYWORDS.has(word.toLowerCase())) {
          tokens.push({ kind: 'keyword', line: lineNo, col: i + 1, endCol: i + word.length + 1 });
        }
        i += word.length;
        continue;
      }

      i++;
    }
  }

  return tokens;
}

export const D2_AUTOCOMPLETE_WORDS: readonly string[] = [
  'shape: rectangle',
  'shape: square',
  'shape: oval',
  'shape: circle',
  'shape: diamond',
  'shape: parallelogram',
  'shape: hexagon',
  'shape: cylinder',
  'shape: queue',
  'shape: package',
  'shape: step',
  'shape: callout',
  'shape: stored_data',
  'shape: person',
  'shape: c4-person',
  'shape: page',
  'shape: document',
  'shape: cloud',
  'shape: text',
  'shape: image',
  'shape: sql_table',
  'shape: class',
  'shape: sequence_diagram',
  'icon: https://icons.d2lang.com/',
  'style.fill:',
  'style.fill-pattern:',
  'style.stroke:',
  'style.stroke-width:',
  'style.stroke-dash:',
  'style.border-radius:',
  'style.opacity:',
  'style.shadow: true',
  'style.3d: true',
  'style.multiple: true',
  'style.double-border: true',
  'style.animated: true',
  'style.font: mono',
  'style.font-size:',
  'style.font-color:',
  'style.bold: true',
  'style.italic: true',
  'style.underline: true',
  'style.text-transform:',
  'source-arrowhead.shape:',
  'target-arrowhead.shape:',
  'grid-rows:',
  'grid-columns:',
  'grid-gap:',
  'vertical-gap:',
  'horizontal-gap:',
];
