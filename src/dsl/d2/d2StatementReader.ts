import type { D2ConnectionOp } from './d2Catalog';

export const BLOCK_MARK = '\uE000';
export const QUOTED_MARK = '\uE001';
export const plainSeg = (s: string) => s.replace(QUOTED_MARK, '');

export interface D2Item {
  readonly paths: readonly (readonly string[])[];
  readonly ops: readonly D2ConnectionOp[];
  readonly value?: string;
  readonly blockLang?: string;
  readonly block?: readonly D2Item[];
  readonly line: number;
}

export const D2_RESERVED_FIELDS = new Set([
  'shape', 'label', 'icon', 'link', 'tooltip', 'near', 'width', 'height', 'style', 'class', 'classes', 'vars',
  'direction', 'constraint', 'source-arrowhead', 'target-arrowhead', 'layers', 'scenarios', 'steps',
  'top', 'left', 'grid-rows', 'grid-columns', 'grid-gap', 'vertical-gap', 'horizontal-gap', 'filled',
]);

function dedentBlock(raw: string): string {
  const lines = raw.replace(/^\r?\n/, '').replace(/\r?\n[ \t]*$/, '').split('\n');
  const indents = lines.filter((l) => l.trim().length > 0).map((l) => /^ */.exec(l)![0].length);
  const minIndent = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(minIndent)).join('\n');
}

export class D2StatementReader {
  private index = 0;
  private depth = 0;
  line = 1;
  readonly problems: { line: number; message: string }[] = [];

  constructor(private readonly text: string) {}

  private peek(offset = 0): string {
    return this.text[this.index + offset] ?? '';
  }

  private skipSpace(newlines: boolean): void {
    for (;;) {
      const char = this.peek();
      if (char === ' ' || char === '\t' || char === '\r') this.index++;
      else if (char === '\\' && this.peek(1) === '\n') { this.index += 2; this.line++; }
      else if (newlines && (char === '\n' || char === ';')) { if (char === '\n') this.line++; this.index++; }
      else if (char === '#') { while (this.peek() && this.peek() !== '\n') this.index++; }
      else if (newlines && char === '"' && this.peek(1) === '"' && this.peek(2) === '"') {
        this.index += 3;
        while (this.peek()) {
          if (this.peek() === '\\' && this.peek(1)) {
            if (this.peek(1) === '\n') this.line++;
            this.index += 2;
            continue;
          }
          if (this.peek() === '"' && this.peek(1) === '"' && this.peek(2) === '"') {
            this.index += 3;
            break;
          }
          if (this.peek() === '\n') this.line++;
          this.index++;
        }
      }
      else return;
    }
  }

  private arrowAt(): D2ConnectionOp | null {
    const rest = this.text.slice(this.index, this.index + 3);
    if (rest.startsWith('<->')) return '<->';
    if (rest.startsWith('->')) return '->';
    if (rest.startsWith('<-')) return '<-';
    if (rest.startsWith('--')) return '--';
    return null;
  }

  private quoted(): string {
    const close = this.peek();
    this.index++;
    let value = '';
    while (this.peek() && this.peek() !== close) {
      if (this.peek() === '\\' && this.peek(1)) {
        value += this.peek(1) === 'n' ? '\n' : this.peek(1);
        this.index += 2;
        continue;
      }
      if (this.peek() === '\n') {
        this.problems.push({ line: this.line, message: 'Unclosed string literal' });
        return value;
      }
      value += this.peek();
      this.index++;
    }
    this.index++;
    return value;
  }

  private path(): string[] {
    const segments: string[] = [];
    let current = '';
    for (;;) {
      this.skipSpace(false);
      const char = this.peek();
      if ((char === '"' || char === "'") && current.trim() === '') {
        current = QUOTED_MARK + this.quoted();
        continue;
      }
      if (char === '\\' && this.peek(1) === '#') {
        current += '#';
        this.index += 2;
        continue;
      }
      if (!char || ':{};\n#}'.includes(char) || this.arrowAt()) break;
      if (char === '.') { segments.push(current.trim()); current = ''; this.index++; continue; }
      current += char;
      this.index++;
      while (this.peek() === ' ' || this.peek() === '\t') {
        const after = this.text.slice(this.index).match(/^[ \t]+(.)/)?.[1] ?? '';
        if (!after || ':{};\n#.'.includes(after) || this.text.slice(this.index).trimStart().match(/^(<->|->|<-|--)/)) break;
        current += this.peek();
        this.index++;
      }
    }
    if (current.trim() || segments.length) segments.push(current.trim());
    return segments;
  }

  private value(): { value?: string; blockLang?: string } {
    this.skipSpace(false);
    const char = this.peek();
    if (!char || char === '{' || char === '}' || char === '\n' || char === ';') return {};
    if (char === '"' || char === "'") return { value: this.quoted() };
    if (char === '|') {
      const pipes = /^\|+/.exec(this.text.slice(this.index))![0];
      const open = /^\|+`?[^\s|`]*/.exec(this.text.slice(this.index))![0];
      const hasBacktick = open.startsWith(`${pipes}\``);
      const lang = open.slice(pipes.length + (hasBacktick ? 1 : 0)).trim();
      this.index += open.length;
      const closeToken = hasBacktick ? `\`${pipes}` : pipes;
      const end = this.text.indexOf(closeToken, this.index);
      const body = end === -1 ? this.text.slice(this.index) : this.text.slice(this.index, end);
      this.line += (body.match(/\n/g) ?? []).length;
      this.index = end === -1 ? this.text.length : end + closeToken.length;
      return { value: `${BLOCK_MARK}${dedentBlock(body)}`, blockLang: lang || 'md' };
    }
    let val = '';
    let bracketDepth = 0;
    while (this.peek() && !'{}\n'.includes(this.peek()) && !(this.peek() === ';' && bracketDepth === 0) && !(this.peek() === '#' && /\s$/.test(val))) {
      if (this.peek() === '[') bracketDepth++;
      else if (this.peek() === ']' && bracketDepth > 0) bracketDepth--;
      if (this.peek() === '\\' && this.peek(1) === 'n') { val += '\n'; this.index += 2; continue; }
      val += this.peek();
      this.index++;
    }
    return { value: val.trim() };
  }

  private skipBlock(): void {
    for (let depth = 1; this.peek() && depth > 0; this.index++) {
      if (this.peek() === '{') depth++;
      else if (this.peek() === '}') depth--;
      else if (this.peek() === '\n') this.line++;
    }
  }

  items(): D2Item[] {
    const out: D2Item[] = [];
    for (;;) {
      this.skipSpace(true);
      const char = this.peek();
      if (!char) return out;
      if (char === '}') { this.index++; return out; }
      const line = this.line;
      if (char === '(') {
        const end = this.text.indexOf('\n', this.index);
        const raw = this.text.slice(this.index, end === -1 ? this.text.length : end);
        this.index = end === -1 ? this.text.length : end;
        if (raw.trimEnd().endsWith('{')) this.skipBlock();
        continue;
      }
      const paths = [this.path()];
      const ops: D2ConnectionOp[] = [];
      for (;;) {
        this.skipSpace(false);
        const op = this.arrowAt();
        if (!op) break;
        this.index += op.length;
        ops.push(op);
        paths.push(this.path());
      }
      let value: string | undefined;
      let blockLang: string | undefined;
      this.skipSpace(false);
      if (this.peek() === ':') {
        this.index++;
        const parsed = this.value();
        value = parsed.value;
        blockLang = parsed.blockLang;
        this.skipSpace(false);
      }
      let block: D2Item[] | undefined;
      if (this.peek() === '{') {
        this.index++;
        if (++this.depth > 200) throw new RangeError('D2 nesting exceeded 200 levels');
        block = this.items();
        this.depth--;
      }
      if (paths[0]!.length === 0 && value === undefined && !block) {
        while (this.peek() && this.peek() !== '\n') this.index++;
        continue;
      }
      out.push({
        paths,
        ops,
        line,
        ...(value !== undefined ? { value } : {}),
        ...(blockLang ? { blockLang } : {}),
        ...(block ? { block } : {}),
      });
    }
  }
}
