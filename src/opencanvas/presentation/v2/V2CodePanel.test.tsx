import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { V2CodePanel } from './V2CodePanel';

const panel = (code: string, onCodeChange = vi.fn(), diagnostics: Parameters<typeof V2CodePanel>[0]['diagnostics'] = []) => render(
  <V2CodePanel code={code} diagnostics={diagnostics} onCodeChange={onCodeChange} onClose={vi.fn()} />,
);

describe('V2CodePanel', () => {
  it('highlights exactly the text the editor holds: CRLF, tabs, emoji and combining marks', () => {
    const code = '# D2 test\r\nCafé 🚀 -> "Ship\tit"\r\nB.shape: diamond';
    const { container } = panel(code);
    const editor = screen.getByRole('textbox', { name: 'D2 diagram source' }) as HTMLTextAreaElement;
    expect(container.querySelector('.ofk-v2-code-highlight')!.textContent!.replace(/\n$/, '')).toBe(editor.value.replace(/\r\n/g, '\n'));
  });

  it('uses D2 placeholder and removes diagram palette and Generate button', () => {
    panel('');
    const editor = screen.getByRole('textbox', { name: 'D2 diagram source' }) as HTMLTextAreaElement;
    expect(editor.placeholder).toContain('client -> api');
    expect(screen.queryByRole('button', { name: /Generate diagram/i })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: /Diagram palette/i })).toBeNull();
  });

  it('jumps to a diagnostic on its own line when the source has CRLF', () => {
    panel('a -> b\r\nBroken\r\nx.shape: unknown', vi.fn(), [{ code: 'E200', severity: 'error', line: 3, col: 10, endCol: 17, message: 'bad shape', source: 'parse' }]);
    const editor = screen.getByRole('textbox', { name: 'D2 diagram source' }) as HTMLTextAreaElement;
    fireEvent.click(screen.getByText('Line 3'));
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe('unknown');
  });

  it('leaves Enter to the input method while it is composing', () => {
    const onCodeChange = vi.fn();
    panel('client -> api', onCodeChange);
    const editor = screen.getByRole('textbox', { name: 'D2 diagram source' });
    fireEvent.keyDown(editor, { key: ' ', ctrlKey: true });
    expect(screen.getByRole('listbox')).toBeTruthy();
    fireEvent.keyDown(editor, { key: 'Enter', isComposing: true });
    expect(onCodeChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  it('is no keyboard trap: Esc leaves the editor for Close, Tab indents, Shift+Tab moves on (WCAG 2.1.2)', () => {
    const onClose = vi.fn();
    const onCodeChange = vi.fn();
    render(<V2CodePanel code="client" diagnostics={[]} onCodeChange={onCodeChange} onClose={onClose} />);
    const editor = screen.getByRole('textbox', { name: 'D2 diagram source' });
    expect(editor).toHaveAccessibleDescription(/Esc leaves the editor/);
    (editor as HTMLTextAreaElement).setSelectionRange(0, 0);
    fireEvent.keyDown(editor, { key: 'Tab', shiftKey: true });
    expect(onCodeChange).not.toHaveBeenCalled();
    fireEvent.keyDown(editor, { key: 'Tab' });
    expect(onCodeChange).toHaveBeenCalledWith('  client');
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Close panel' })).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Close panel' }), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('opens ready to paste over when selectAll is true, or leaves focus alone when autoFocus is false', () => {
    const { unmount } = render(<V2CodePanel code={'a -> b'} diagnostics={[]} selectAll onCodeChange={vi.fn()} onClose={vi.fn()} />);
    const editor = screen.getByRole('textbox', { name: 'D2 diagram source' }) as HTMLTextAreaElement;
    expect(editor).toHaveFocus();
    expect([editor.selectionStart, editor.selectionEnd]).toEqual([0, editor.value.length]);
    unmount();
    render(<V2CodePanel code="a -> b" diagnostics={[]} autoFocus={false} onCodeChange={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByRole('textbox', { name: 'D2 diagram source' })).not.toHaveFocus();
  });

  it('opens with caret at end by default so a keystroke does not overwrite source', () => {
    panel('a -> b');
    const editor = screen.getByRole('textbox', { name: 'D2 diagram source' }) as HTMLTextAreaElement;
    expect(editor).toHaveFocus();
    expect([editor.selectionStart, editor.selectionEnd]).toEqual([editor.value.length, editor.value.length]);
  });

  it('copies D2 code and downloads a .d2 file from the code panel header buttons', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const createObjectURL = vi.fn(() => 'blob:d2-url');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const onToast = vi.fn();

    render(
      <V2CodePanel
        code={'api -> db: query'}
        diagnostics={[]}
        filename="Service Flow"
        onToast={onToast}
        onCodeChange={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Copy D2 code' }));
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('api -> db: query'));
    expect(onToast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'success', title: 'D2 code copied' }));

    fireEvent.click(screen.getByRole('button', { name: 'Download D2 file' }));
    await vi.waitFor(() => expect(createObjectURL).toHaveBeenCalledOnce());
    expect(click).toHaveBeenCalledOnce();
    expect(onToast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'success', title: 'service-flow.d2 downloaded' }));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
