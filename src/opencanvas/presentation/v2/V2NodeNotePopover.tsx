import { useState } from 'react';
import { IconNotes, IconTrash } from '@tabler/icons-react';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneNode, ScenePage } from '../../domain/document/types';
import { buildSetNodeNoteCommand, getNodeNote, hasNodeNote } from '../../domain/nodes/nodeMetadata';
import { Button, Icon, Segmented } from '../design-system';
import { parseInline, parseMarkdown, type MdInline } from './assistantMarkdown';
import { StyleButton } from './V2StyleControls';

interface V2NodeNotePopoverProps {
  readonly page: ScenePage;
  readonly node: SceneNode;
  readonly commit: (command: DocumentCommand) => void;
}

function renderInlines(inlines: readonly MdInline[]): React.ReactNode {
  return inlines.map((part, idx) => {
    if (part.kind === 'code') return <code key={idx}>{part.text}</code>;
    if (part.kind === 'strong') return <strong key={idx}>{part.text}</strong>;
    if (part.kind === 'em') return <em key={idx}>{part.text}</em>;
    if (part.kind === 'link') return <a key={idx} href={part.href} target="_blank" rel="noreferrer">{part.text}</a>;
    return <span key={idx}>{part.text}</span>;
  });
}

function MarkdownPreview({ source }: { readonly source: string }): React.JSX.Element {
  const blocks = parseMarkdown(source);
  if (blocks.length === 0) {
    return <p className="ofk-caption">No note yet. Switch to Edit to write Markdown notes.</p>;
  }
  return (
    <div className="ofk-d2-note-preview">
      {blocks.map((block, idx) => {
        if (block.kind === 'h') {
          const Tag = block.level === 1 ? 'h3' : block.level === 2 ? 'h4' : 'h5';
          return <Tag key={idx}>{renderInlines(block.inline)}</Tag>;
        }
        if (block.kind === 'ul' || block.kind === 'ol') {
          const List = block.kind === 'ul' ? 'ul' : 'ol';
          return <List key={idx}>{block.items.map((item, ii) => <li key={ii}>{renderInlines(item)}</li>)}</List>;
        }
        if (block.kind === 'pre') {
          return <pre key={idx}><code>{block.text}</code></pre>;
        }
        if (block.kind === 'p') {
          return (
            <p key={idx}>
              {block.lines.map((line, li) => (
                <span key={li}>{li > 0 ? <br /> : null}{renderInlines(line.length ? line : parseInline(''))}</span>
              ))}
            </p>
          );
        }
        return null;
      })}
    </div>
  );
}

export function V2NodeNotePopover({ page, node, commit }: V2NodeNotePopoverProps): React.JSX.Element {
  const saved = getNodeNote(node);
  const exists = hasNodeNote(node);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'preview' | 'edit'>(() => (exists ? 'preview' : 'edit'));
  const [draft, setDraft] = useState(saved);
  const [trackedNodeId, setTrackedNodeId] = useState(node.id);
  if (trackedNodeId !== node.id) {
    setTrackedNodeId(node.id);
    setDraft(saved);
    setMode(exists ? 'preview' : 'edit');
  }

  const save = () => {
    const cmd = buildSetNodeNoteCommand(page, node.id, draft);
    if (cmd) commit(cmd);
    setMode('preview');
  };

  const clearNote = () => {
    setDraft('');
    const cmd = buildSetNodeNoteCommand(page, node.id, '');
    if (cmd) commit(cmd);
    setMode('edit');
  };

  return (
    <StyleButton
      label={exists ? 'Note (active)' : 'Note'}
      panelTitle="Shape note (Markdown)"
      open={open}
      onToggle={() => {
        if (!open) {
          setDraft(saved);
          setMode(exists ? 'preview' : 'edit');
        }
        setOpen((v) => !v);
      }}
      onClose={() => setOpen(false)}
      panelClassName="ofk-style-panel--wide"
      preview={<span className="ofk-d2-badge-icon" data-active={exists || undefined}><Icon icon={IconNotes} /></span>}>
      <div className="ofk-d2-note-bar">
        <Segmented<'preview' | 'edit'> label="Note mode" value={mode} onChange={setMode}
          options={[{ value: 'preview', label: 'View' }, { value: 'edit', label: 'Edit' }]} />
        {exists ? (
          <Button variant="quiet" onClick={clearNote}><Icon icon={IconTrash} /> Delete</Button>
        ) : null}
      </div>
      {mode === 'preview' ? (
        <MarkdownPreview source={draft} />
      ) : (
        <>
          <textarea className="ofk-d2-textarea" aria-label="Markdown note" rows={6}
            placeholder={'# Notes\n- Markdown supported (`**bold**`, lists, links, code)'}
            value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="ofk-d2-toolbox-actions">
            <Button variant="quiet" onClick={() => { setDraft(saved); setMode('preview'); }}>Cancel</Button>
            <Button variant="primary" onClick={save}>Save note</Button>
          </div>
        </>
      )}
    </StyleButton>
  );
}
