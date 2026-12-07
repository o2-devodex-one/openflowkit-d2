import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTestNode } from '../../testing/builders/documentBuilder';
import { createEmptyV2Document } from './v2Document';
import { computeShapeBadgePositions, syncShapeBadgeDomPositions, V2ShapeBadges } from './V2ShapeBadges';

describe('V2ShapeBadges', () => {
  it('moves note and page link badge positions together with dragged shapes and containers', () => {
    const container = createTestNode('grp', {
      kind: 'group',
      transform: { translation: { x: 100, y: 50 }, rotationRadians: 0, scale: { x: 1, y: 1 } },
      size: { width: 300, height: 200 },
    });
    const child = createTestNode('box', {
      parentId: 'grp',
      transform: { translation: { x: 20, y: 30 }, rotationRadians: 0, scale: { x: 1, y: 1 } },
      size: { width: 120, height: 60 },
      metadata: { note: 'Child note', pageLink: 'page-2' },
    });
    const base = createEmptyV2Document('badges-test');
    const page1 = { ...base.pages[0]!, nodes: [container, child] };
    const page2 = { ...base.pages[0]!, id: 'page-2', name: 'Page 2' };
    const doc = { ...base, pages: [page1, page2] };
    const camera = { x: 0, y: 0, zoom: 1 };

    const { container: root } = render(
      <V2ShapeBadges
        document={doc}
        page={page1}
        camera={camera}
        onSelectNode={vi.fn()}
      />,
    );

    const badgeEl = root.querySelector<HTMLElement>('[data-badge-node-id="box"]')!;
    // Initial top-right = (100+20+120, 50+30) = (240, 80) -> left=236px, top=70px
    expect(badgeEl.style.left).toBe('236px');
    expect(badgeEl.style.top).toBe('70px');

    const draggedGroup = {
      ...container,
      transform: { ...container.transform, translation: { x: 160, y: 110 } },
    };
    const nextPositions = computeShapeBadgePositions(page1, camera, [draggedGroup]);
    expect(nextPositions.get('box')).toEqual({ x: 300, y: 140 });

    syncShapeBadgeDomPositions(root, page1, camera, [draggedGroup]);
    expect(badgeEl.style.left).toBe('296px');
    expect(badgeEl.style.top).toBe('130px');
  });
});
