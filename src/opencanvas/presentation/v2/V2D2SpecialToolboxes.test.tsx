import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { d2CategoryOfNode } from '../../../dsl/d2/d2Catalog';
import { serializePageToD2 } from '../../../dsl/d2/serializePageToD2';
import { validateD2 } from '../../../services/d2/d2Engine';
import { applyDocumentCommand } from '../../domain/commands/execute';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneDocumentV1 } from '../../domain/document/types';
import {
  createD2GridDiagramCommands,
  createD2ImageNode,
  createD2SequenceDiagramCommands,
  createD2SqlTableNode,
  createD2TextNode,
  createD2UmlClassNode,
} from '../../domain/nodes/d2SpecialNodes';
import { V2D2SpecialToolbox } from './V2D2SpecialToolboxes';
import { V2NodeNotePopover } from './V2NodeNotePopover';
import { V2NodePageLinkPopover } from './V2NodePageLinkPopover';
import { createEmptyV2Document, mintV2Id } from './v2Document';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

describe('V2D2SpecialToolboxes + D2 validation', () => {
  it('supports editing Text/Code, Image, SQL Table, UML Class, Sequence Diagram, and Grid Diagram while keeping valid D2', async () => {
    let doc = createEmptyV2Document('d2-special-ui');
    const run = (cmd: DocumentCommand) => {
      doc = applyDocumentCommand(doc, cmd).document;
    };
    const insertNode = (node: ReturnType<typeof createD2TextNode>) => {
      const p = doc.pages[0]!;
      run({ kind: 'insert-node', id: `ins:${node.id}`, label: 'Insert node', pageId: p.id, index: p.nodes.length, node });
    };

    const p0 = () => doc.pages[0]!;
    insertNode(createD2TextNode(p0(), { id: 'n-md', kind: 'markdown', at: { x: 0, y: 0 } }));
    insertNode(createD2ImageNode(p0(), { id: 'n-img', at: { x: 200, y: 0 }, url: 'https://icons.d2lang.com/dev/react.svg', label: 'Frontend' }));
    insertNode(createD2SqlTableNode(p0(), { id: 'n-sql', at: { x: 400, y: 0 } }));
    insertNode(createD2UmlClassNode(p0(), { id: 'n-cls', at: { x: 600, y: 0 } }));
    const seq = createD2SequenceDiagramCommands(p0(), { at: { x: 0, y: 240 }, mintId: mintV2Id });
    run(seq.command);
    const grid = createD2GridDiagramCommands(p0(), { at: { x: 500, y: 240 }, mintId: mintV2Id });
    run(grid.command);

    for (const id of ['n-md', 'n-img', 'n-sql', 'n-cls', seq.containerId, grid.containerId]) {
      function Harness() {
        const [stateDoc, setStateDoc] = useState<SceneDocumentV1>(doc);
        const page = stateDoc.pages[0]!;
        const node = page.nodes.find((n) => n.id === id)!;
        return (
          <V2D2SpecialToolbox
            category={d2CategoryOfNode(node)}
            page={page}
            node={node}
            open
            onToggle={vi.fn()}
            onClose={vi.fn()}
            commit={(cmd) => {
              run(cmd);
              setStateDoc(doc);
            }}
          />
        );
      }
      const category = d2CategoryOfNode(p0().nodes.find((n) => n.id === id)!);
      const { unmount } = render(<Harness />);
      if (category === 'markdown') {
        const box = screen.getByRole('textbox', { name: 'Block content' });
        fireEvent.change(box, { target: { value: '# Architecture' } });
        fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
        // Clicking Apply again with unchanged content must be a safe no-op.
        fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
      } else if (category === 'image') {
        const input = screen.getByRole('textbox', { name: 'Image label' });
        fireEvent.change(input, { target: { value: 'Web App' } });
        fireEvent.blur(input);
      } else if (category === 'sql_table') {
        const col1 = screen.getByRole('textbox', { name: 'Column 1 name' });
        // Blurring without modifying must not emit a no-op set-node error.
        fireEvent.blur(col1);
        fireEvent.change(col1, { target: { value: 'account_id' } });
        fireEvent.blur(col1);
        const input = screen.getByRole('textbox', { name: 'Table name' });
        fireEvent.change(input, { target: { value: 'accounts' } });
        fireEvent.blur(input);
      } else if (category === 'class') {
        const f1 = screen.getByRole('textbox', { name: 'Field 1' });
        fireEvent.focus(f1);
        fireEvent.blur(f1);
        fireEvent.click(screen.getByRole('button', { name: 'Add field' }));
        const f3 = screen.getByRole('textbox', { name: 'Field 3' }) as HTMLInputElement;
        expect(f3.value).not.toContain('+');
        const vis3 = screen.getByRole('combobox', { name: 'Field 3 visibility' }) as HTMLSelectElement;
        expect(vis3.value).toBe('');
        fireEvent.change(vis3, { target: { value: '-' } });
        const input = screen.getByRole('textbox', { name: 'Class name' });
        fireEvent.change(input, { target: { value: 'AccountService' } });
        fireEvent.blur(input);
      } else if (category === 'sequence_diagram') {
        const input = screen.getByRole('textbox', { name: 'Sequence title' });
        fireEvent.change(input, { target: { value: 'Auth Flow' } });
        fireEvent.blur(input);
      } else if (category === 'grid') {
        fireEvent.click(screen.getByRole('button', { name: 'Add cell' }));
        const rowsInput = screen.getByRole('spinbutton', { name: 'Grid rows' });
        fireEvent.change(rowsInput, { target: { value: '3' } });
        fireEvent.keyDown(rowsInput, { key: 'Enter' });
      }
      unmount();
    }

    const d2 = serializePageToD2(p0());
    const report = await validateD2(d2);
    expect(report.valid).toBe(true);
    expect(d2).toContain('accounts');
    expect(d2).toContain('account_id');
    expect(d2).toContain('AccountService');
    expect(d2).toContain('-field');
    expect(d2).toContain('shape: sequence_diagram');
    expect(d2).toContain('grid-rows: 3');
  });
});

describe('V2NodeNotePopover', () => {
  it('creates, previews, edits, and deletes Markdown notes without affecting valid D2 output', async () => {
    let doc = createEmptyV2Document('d2-notes');
    const run = (cmd: DocumentCommand) => {
      doc = applyDocumentCommand(doc, cmd).document;
    };
    const node = createD2TextNode(doc.pages[0]!, { id: 'n-1', kind: 'text', at: { x: 0, y: 0 } });
    run({ kind: 'insert-node', id: 'ins:n-1', label: 'Insert', pageId: doc.pages[0]!.id, index: 0, node });

    const { rerender } = render(
      <V2NodeNotePopover page={doc.pages[0]!} node={doc.pages[0]!.nodes[0]!} commit={run} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Note' }));
    const box = screen.getByRole('textbox', { name: 'Markdown note' });
    fireEvent.change(box, { target: { value: '# API Docs\n- Rate limit **100/s**' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));

    rerender(<V2NodeNotePopover page={doc.pages[0]!} node={doc.pages[0]!.nodes[0]!} commit={run} />);
    expect(doc.pages[0]!.nodes[0]!.metadata.note).toBe('# API Docs\n- Rate limit **100/s**');
    expect(screen.getByText('API Docs')).toBeTruthy();

    const d2 = serializePageToD2(doc.pages[0]!);
    expect(d2).toContain('"""');
    expect(d2).toContain('# API Docs');
    expect((await validateD2(d2)).valid).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    rerender(<V2NodeNotePopover page={doc.pages[0]!} node={doc.pages[0]!.nodes[0]!} commit={run} />);
    expect(doc.pages[0]!.nodes[0]!.metadata.note).toBeUndefined();
  });
});

describe('V2NodePageLinkPopover', () => {
  it('supports create+link, Go to Page navigation, and remove link across all 3 states and exports D2 line comment', async () => {
    let doc = createEmptyV2Document('d2-links');
    const run = (cmd: DocumentCommand) => {
      doc = applyDocumentCommand(doc, cmd).document;
    };
    const node = createD2TextNode(doc.pages[0]!, { id: 'n-1', kind: 'text', at: { x: 0, y: 0 } });
    run({ kind: 'insert-node', id: 'ins:n-1', label: 'Insert', pageId: doc.pages[0]!.id, index: 0, node: { ...node, content: { ...node.content, label: 'Billing' } } });
    const onSelectPage = vi.fn();

    const { rerender } = render(
      <V2NodePageLinkPopover document={doc} page={doc.pages[0]!} node={doc.pages[0]!.nodes[0]!} commit={run} onSelectPage={onSelectPage} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Page link' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create & link page' }));

    expect(doc.pages).toHaveLength(2);
    const linkedId = doc.pages[0]!.nodes[0]!.metadata.pageLink;
    expect(linkedId).toBe(doc.pages[1]!.id);

    const d2 = serializePageToD2(doc.pages[0]!, { pages: doc.pages });
    expect(d2).toContain(`# Page link: ${doc.pages[1]!.name}`);
    expect((await validateD2(d2)).valid).toBe(true);

    rerender(
      <V2NodePageLinkPopover document={doc} page={doc.pages[0]!} node={doc.pages[0]!.nodes[0]!} commit={run} onSelectPage={onSelectPage} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Go to Page/ }));
    expect(onSelectPage).toHaveBeenCalledWith(linkedId);

    fireEvent.click(screen.getByRole('button', { name: /Page link/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove link' }));
    rerender(
      <V2NodePageLinkPopover document={doc} page={doc.pages[0]!} node={doc.pages[0]!.nodes[0]!} commit={run} onSelectPage={onSelectPage} />,
    );
    expect(doc.pages[0]!.nodes[0]!.metadata.pageLink).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Create & link page' })).toBeTruthy();
  });
});
