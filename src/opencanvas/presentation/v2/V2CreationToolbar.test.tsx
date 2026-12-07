import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { V2CreationToolbar, type V2Tool } from './V2CreationToolbar';
import { DEFAULT_TOOL_CONFIG } from './v2ToolCatalog';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const toolbar = (onPlaceShape = vi.fn(), onToolChange = vi.fn()) => {
  render(
    <V2CreationToolbar
      tool="select"
      toolConfig={DEFAULT_TOOL_CONFIG}
      onToolChange={onToolChange}
      onPickShape={vi.fn()}
      onPlaceShape={onPlaceShape}
      onPickConnector={vi.fn()}
      onInsertIcon={vi.fn()}
      iconsOpen={false}
      onIconsOpenChange={vi.fn()}
      moreOpen={false}
      onMoreOpenChange={vi.fn()}
      onPickMore={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Shapes options' }));
  return { onPlaceShape, onToolChange };
};

describe('V2CreationToolbar Shapes (D2)', () => {
  it('Enter on a cell places that shape (the keyboard has no canvas to click)', () => {
    const { onPlaceShape, onToolChange } = toolbar();
    fireEvent.click(screen.getByRole('option', { name: 'Rectangle' }), { detail: 0 });
    expect(onToolChange).toHaveBeenCalledWith('rectangle');
    expect(onPlaceShape).toHaveBeenCalledWith('rectangle', false);
  });

  it('Enter on Square arms Square and places a 1:1 rectangle', () => {
    const { onPlaceShape, onToolChange } = toolbar();
    fireEvent.click(screen.getByRole('option', { name: 'Square' }), { detail: 0 });
    expect(onToolChange).toHaveBeenCalledWith('square');
    expect(onPlaceShape).toHaveBeenCalledWith('rectangle', true);
  });

  it('a pointer click only arms the tool', () => {
    const { onPlaceShape } = toolbar();
    fireEvent.click(screen.getByRole('option', { name: 'Oval' }), { detail: 1 });
    expect(onPlaceShape).not.toHaveBeenCalled();
  });

  it('one click on a tool button arms its last-used variant; the corner opens the grid (U1-05)', () => {
    const onToolChange = vi.fn();
    const bar = (tool: V2Tool) => (
      <V2CreationToolbar
        tool={tool}
        toolConfig={DEFAULT_TOOL_CONFIG}
        onToolChange={onToolChange}
        onPickShape={vi.fn()}
        onPlaceShape={vi.fn()}
        onPickConnector={vi.fn()}
        onInsertIcon={vi.fn()}
        iconsOpen={false}
        onIconsOpenChange={vi.fn()}
        moreOpen={false}
        onMoreOpenChange={vi.fn()}
        onPickMore={vi.fn()}
      />
    );
    const { rerender } = render(bar('select'));
    const shapes = screen.getByRole('button', { name: 'Shapes', exact: true } as never);
    expect(shapes).not.toHaveAttribute('aria-haspopup');
    fireEvent.click(shapes);
    expect(onToolChange).toHaveBeenLastCalledWith('square');
    expect(screen.queryByRole('option')).toBeNull();
    rerender(bar('ellipse'));
    rerender(bar('select'));
    fireEvent.click(shapes);
    expect(onToolChange).toHaveBeenLastCalledWith('ellipse');
    fireEvent.click(screen.getByRole('button', { name: 'Connector' }));
    expect(onToolChange).toHaveBeenLastCalledWith('connector');
    expect(screen.getByRole('button', { name: 'Connector options' })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Connector options' }));
    expect(screen.getByRole('option', { name: 'Bidirectional (<->)' })).toBeTruthy();
  });

  it('shows D2 objects in the Insert menu and excludes removed non-D2 tools', () => {
    render(
      <V2CreationToolbar
        tool="select"
        toolConfig={DEFAULT_TOOL_CONFIG}
        onToolChange={vi.fn()}
        onPickShape={vi.fn()}
        onPlaceShape={vi.fn()}
        onPickConnector={vi.fn()}
        onInsertIcon={vi.fn()}
        iconsOpen={false}
        onIconsOpenChange={vi.fn()}
        moreOpen={true}
        onMoreOpenChange={vi.fn()}
        onPickMore={vi.fn()}
      />,
    );
    expect(screen.getByRole('option', { name: 'SQL Table' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'UML Class' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Sequence Diagram' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Grid Diagram' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Image (URL)' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Markdown' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Code block' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Draw' })).toBeNull();
  });

  it('arrow keys move tool to tool, past the corner buttons, which are no tab stop', () => {
    render(
      <V2CreationToolbar
        tool="select"
        toolConfig={DEFAULT_TOOL_CONFIG}
        onToolChange={vi.fn()}
        onPickShape={vi.fn()}
        onPlaceShape={vi.fn()}
        onPickConnector={vi.fn()}
        onInsertIcon={vi.fn()}
        iconsOpen={false}
        onIconsOpenChange={vi.fn()}
        moreOpen={false}
        onMoreOpenChange={vi.fn()}
        onPickMore={vi.fn()}
      />,
    );
    const named = (name: string) => screen.getByRole('button', { name, exact: true } as never);
    named('Select').focus();
    fireEvent.keyDown(named('Select'), { key: 'ArrowDown' });
    expect(named('Shapes')).toHaveFocus();
    fireEvent.keyDown(named('Shapes'), { key: 'ArrowDown' });
    expect(named('Connector')).toHaveFocus();
    fireEvent.keyDown(named('Connector'), { key: 'ArrowUp' });
    expect(named('Shapes')).toHaveFocus();
    expect(named('Shapes options')).toHaveAttribute('tabindex', '-1');
  });
});

describe('V2CreationToolbar Select', () => {
  it('lays Select and Hand out cleanly without Comment tool', () => {
    render(
      <V2CreationToolbar
        tool="select"
        toolConfig={DEFAULT_TOOL_CONFIG}
        onToolChange={vi.fn()}
        onPickShape={vi.fn()}
        onPlaceShape={vi.fn()}
        onPickConnector={vi.fn()}
        onInsertIcon={vi.fn()}
        iconsOpen={false}
        onIconsOpenChange={vi.fn()}
        moreOpen={false}
        onMoreOpenChange={vi.fn()}
        onPickMore={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Select options' }));
    const cells = screen.getAllByRole('option');
    expect(cells.map((cell) => cell.getAttribute('aria-label'))).toEqual(['Select', 'Hand']);
  });
});
