import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { V2CanvasWelcome } from './V2Workspace';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

describe('V2CanvasWelcome', () => {
  it('offers Diagram as code and templates, without Architecture model or GitHub repo map', () => {
    const onOpen = vi.fn();
    render(<MemoryRouter initialEntries={['/d/x']}><Routes><Route path="*" element={<V2CanvasWelcome onOpen={onOpen} />} /></Routes></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Diagram as code' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Architecture model' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Map a GitHub repo' })).toBeNull();
  });
});
