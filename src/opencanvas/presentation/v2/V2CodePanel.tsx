import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { IconCopy, IconDownload } from '@tabler/icons-react';
import type { DslDiagnostic } from '../../../dsl/ast';
import { D2_AUTOCOMPLETE_WORDS, tokenizeD2, type D2Token } from '../../../dsl/d2/highlightD2';
import { Button, Icon, Panel, type ToastItem } from '../design-system';
import { downloadTextFile, slug } from './v2Export';

export function V2CodePanel({
  code,
  diagnostics,
  syncing = false,
  filename = 'diagram',
  onToast,
  onCodeChange,
  onClose,
  autoFocus = true,
  selectAll = false,
}: {
  code: string;
  diagnostics: readonly DslDiagnostic[];
  syncing?: boolean;
  filename?: string;
  onToast?: (toast: ToastItem) => void;
  onCodeChange: (code: string) => void;
  onClose: () => void;
  autoFocus?: boolean;
  selectAll?: boolean;
}) {
  const errors = code.trim() ? diagnostics.filter((item) => item.severity !== 'info') : [];
  const hasCode = code.trim().length > 0;
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
  }, []);
  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!autoFocus || !editor) return;
    editor.focus();
    if (selectAll) editor.select();
    else editor.setSelectionRange(editor.value.length, editor.value.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, at open
  }, []);

  const highlightRef = useRef<HTMLPreElement>(null);
  const [suggestions, setSuggestions] = useState<readonly string[]>([]);
  const [suggestionIndex, setSuggestionIndex] = useState(0);

  const objectNames = useMemo(() => {
    const out = new Set<string>();
    for (const rawLine of code.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const match = /^([A-Za-z0-9_-]+)/.exec(line);
      if (match) out.add(match[1]!);
    }
    return [...out];
  }, [code]);

  const highlighted = useMemo(() => {
    const byLine = new Map<number, D2Token[]>();
    for (const token of tokenizeD2(code)) {
      const arr = byLine.get(token.line) ?? [];
      arr.push(token);
      byLine.set(token.line, arr);
    }
    return code.replace(/\r\n?/g, '\n').split('\n').map((line, lineIndex) => {
      const parts: React.ReactNode[] = [];
      let cursor = 0;
      for (const token of byLine.get(lineIndex + 1) ?? []) {
        const start = token.col - 1;
        if (start > cursor) parts.push(line.slice(cursor, start));
        const raw = line.slice(start, token.endCol - 1);
        parts.push(<span key={`${start}:${token.endCol}`} data-token={token.kind}>{raw}</span>);
        cursor = token.endCol - 1;
      }
      parts.push(line.slice(cursor), '\n');
      return <span key={lineIndex}>{parts}</span>;
    });
  }, [code]);

  const openSuggestions = () => {
    setSuggestions([...objectNames, ...D2_AUTOCOMPLETE_WORDS]);
    setSuggestionIndex(0);
  };

  const insert = (text: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    if (document.execCommand?.('insertText', false, text)) return;
    editor.setRangeText(text, editor.selectionStart, editor.selectionEnd, 'end');
    onCodeChange(editor.value);
  };

  const chooseSuggestion = (value: string) => {
    insert(value);
    setSuggestions([]);
  };

  const copyCode = async () => {
    if (!hasCode) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
      onToast?.({ id: `d2-copy-${Date.now()}`, tone: 'success', title: 'D2 code copied' });
    } catch {
      onToast?.({ id: `d2-copy-${Date.now()}`, tone: 'danger', title: 'Couldn’t copy D2 code', description: 'This browser blocked the clipboard.' });
    }
  };

  const downloadD2 = () => {
    if (!hasCode) return;
    const d2Filename = `${slug(filename, 'diagram')}.d2`;
    downloadTextFile(d2Filename, code, 'text/plain');
    onToast?.({ id: `d2-dl-${Date.now()}`, tone: 'success', title: `${d2Filename} downloaded` });
  };

  return (
    <Panel title="Diagram as code" onClose={onClose} autoFocus={autoFocus} className="ofk-v2-workspace-panel ofk-v2-code-panel">
      <div className="ofk-v2-panel-stack">
        <div className="ofk-code-caption">
          <span>D2</span>
          <span>{syncing ? 'Syncing…' : 'Live sync'}</span>
          <div className="ofk-code-caption-actions">
            <Button variant="quiet" disabled={!hasCode} aria-label="Copy D2 code" onClick={() => { void copyCode(); }}>
              <Icon icon={IconCopy} /> {copied ? 'Copied' : 'Copy'}
            </Button>
            <Button variant="quiet" disabled={!hasCode} aria-label="Download D2 file" onClick={downloadD2}>
              <Icon icon={IconDownload} /> Download
            </Button>
          </div>
        </div>
        <div className="ofk-v2-code-editor-wrap">
          <pre ref={highlightRef} className="ofk-v2-code-highlight" aria-hidden="true">{highlighted}</pre>
          <textarea
            ref={editorRef}
            id="v2-code"
            className="ofk-v2-code-editor"
            spellCheck={false}
            value={code}
            aria-label="D2 diagram source"
            placeholder={'# D2 diagram\nclient -> api: Request\napi -> db: Query\ndb.shape: cylinder'}
            aria-describedby={errors.length ? 'v2-code-keys v2-code-diagnostics' : 'v2-code-keys'}
            aria-invalid={errors.some((item) => item.severity === 'error') || undefined}
            aria-autocomplete="list"
            aria-controls={suggestions.length ? 'v2-code-suggestions' : undefined}
            onScroll={(event) => {
              if (highlightRef.current) {
                highlightRef.current.scrollTop = event.currentTarget.scrollTop;
                highlightRef.current.scrollLeft = event.currentTarget.scrollLeft;
              }
            }}
            onChange={(event) => {
              onCodeChange(event.target.value);
              const ch = event.target.value[event.target.selectionStart - 1];
              if (ch === '.') openSuggestions();
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (suggestions.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
                event.preventDefault();
                setSuggestionIndex((current) => (current + (event.key === 'ArrowDown' ? 1 : suggestions.length - 1)) % suggestions.length);
                return;
              }
              if (suggestions.length && (event.key === 'Enter' || event.key === 'Tab')) {
                event.preventDefault();
                chooseSuggestion(suggestions[suggestionIndex]!);
                return;
              }
              if (suggestions.length && event.key === 'Escape') {
                event.preventDefault();
                setSuggestions([]);
                return;
              }
              if (event.ctrlKey && event.key === ' ') {
                event.preventDefault();
                openSuggestions();
                return;
              }
              if (event.key === 'Tab' && !event.shiftKey) {
                event.preventDefault();
                insert('  ');
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                event.currentTarget.closest('.ofk-panel')?.querySelector<HTMLElement>('.ofk-panel-header button')?.focus();
              }
            }}
          />
          <span id="v2-code-keys" className="ofk-visually-hidden">Tab indents. Esc leaves the editor.</span>
          {suggestions.length ? (
            <div id="v2-code-suggestions" role="listbox" className="ofk-v2-code-suggestions">
              {suggestions.slice(0, 12).map((suggestion, index) => (
                <button type="button" role="option" aria-selected={index === suggestionIndex} key={suggestion}
                  onPointerDown={(event) => event.preventDefault()} onClick={() => chooseSuggestion(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div id="v2-code-diagnostics" className="ofk-v2-code-diagnostics" aria-live="polite" hidden={errors.length === 0}>
          {errors.slice(0, 8).map((item, index) => (
            <button type="button" key={`${item.line}:${item.col}:${item.code}:${index}`} data-tone={item.severity} onClick={() => {
              const editor = editorRef.current;
              if (!editor) return;
              const offset = editor.value.split('\n').slice(0, item.line - 1).reduce((sum, line) => sum + line.length + 1, 0) + item.col - 1;
              editor.focus();
              editor.setSelectionRange(offset, offset + Math.max(1, item.endCol - item.col));
            }}>
              <span>{item.code}</span>
              <strong>Line {item.line}</strong>
              {item.message}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}
