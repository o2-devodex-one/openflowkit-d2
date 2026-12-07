import { describe, expect, it } from 'vitest';
import { D2_SHAPES } from '../../../dsl/d2/d2Catalog';
import {
  CONNECTOR_D2_SPEC, CONNECTOR_OPTIONS, INSERT_SECTIONS, POINTER_OPTIONS, SHAPE_OPTIONS, SHAPE_SECTIONS, TEXT_CODE_OPTIONS,
} from './v2ToolCatalog';
import { LIBRARY_SHAPES } from '../../domain/nodes/shapeNode';

describe('v2 tool catalog (D2)', () => {
  it('offers the 15 picker D2 shapes plus Square/Rectangle/Oval = all 18 official D2 shapes once', () => {
    const ids = SHAPE_OPTIONS.map((option) => option.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(15);
    expect(ids.every((id) => (LIBRARY_SHAPES as readonly string[]).includes(id))).toBe(true);
    expect(ids).not.toContain('rectangle');
    expect(ids).not.toContain('ellipse');
    const allShapes = SHAPE_SECTIONS.flatMap((section) => section.options.map((o) => o.id.replace('tool:', '')));
    expect(allShapes).toHaveLength(D2_SHAPES.length);
  });

  it('Basic lists Square, Rectangle (R), and Oval (O)', () => {
    const basic = SHAPE_SECTIONS[0]!.options;
    expect(basic.map((option) => [option.id, option.label, option.shortcut])).toEqual([
      ['tool:square', 'Square', undefined],
      ['tool:rectangle', 'Rectangle', 'R'],
      ['tool:ellipse', 'Oval', 'O'],
    ]);
  });

  it('maps D2 connector tools onto D2 connection operators', () => {
    expect(CONNECTOR_OPTIONS.map((option) => option.id)).toEqual(['forward', 'bidirectional', 'line', 'backward']);
    expect(CONNECTOR_D2_SPEC.forward.op).toBe('->');
    expect(CONNECTOR_D2_SPEC.bidirectional.op).toBe('<->');
    expect(CONNECTOR_D2_SPEC.line.op).toBe('--');
    expect(CONNECTOR_D2_SPEC.backward.op).toBe('<-');
  });

  it('Insert offers D2 Special Objects, Image URL, and Text & Code options with unique labels', () => {
    const ids = INSERT_SECTIONS.flatMap((section) => section.options.map((option) => option.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('d2:sql_table');
    expect(ids).toContain('d2:class');
    expect(ids).toContain('d2:sequence');
    expect(ids).toContain('d2:grid');
    expect(ids).toContain('d2:container');
    expect(ids).toContain('d2:image');
    for (const t of TEXT_CODE_OPTIONS) {
      expect(ids).toContain(`text:${t.id}`);
    }
    const names = INSERT_SECTIONS.flatMap((section) => section.options.map((option) => option.label));
    expect(new Set(names).size).toBe(names.length);
  });

  it('offers only Select and Hand in pointer flyout', () => {
    expect(POINTER_OPTIONS.map((o) => o.id)).toEqual(['select', 'hand']);
  });
});
