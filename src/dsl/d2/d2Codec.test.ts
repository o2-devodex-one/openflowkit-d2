import { afterAll, describe, expect, it } from 'vitest';
import type { ScenePage } from '../../opencanvas/domain/document/types';
import { disposeD2Engine, validateD2 } from '../../services/d2/d2Engine';
import { D2_ARROWHEAD_SHAPES, D2_SHAPES } from './d2Catalog';
import { tokenizeD2 } from './highlightD2';
import { parseD2ToPage } from './parseD2ToPage';
import { serializePageToD2 } from './serializePageToD2';

afterAll(async () => {
  await disposeD2Engine();
});

function emptyPage(): ScenePage {
  return {
    id: 'page-1',
    name: 'Page 1',
    diagramKind: 'd2',
    layers: [{ id: 'layer-1', name: 'Default', visible: true, locked: false }],
    nodes: [],
    connectors: [],
    metadata: {},
    extensions: {},
  };
}

describe('D2 codec (serializePageToD2 & parseD2ToPage)', () => {
  it('round-trips all 18 D2 shapes and compiles validly with @d2lang/d2', async () => {
    const source = D2_SHAPES.map((shape, idx) => `s${idx}: "Shape ${shape}" { shape: ${shape} }`).join('\n');
    const { page, diagnostics } = parseD2ToPage(source, emptyPage());
    expect(diagnostics).toEqual([]);
    expect(page.nodes).toHaveLength(D2_SHAPES.length);

    const serialized = serializePageToD2(page);
    const check = await validateD2(serialized);
    expect(check.valid, JSON.stringify(check.diagnostics)).toBe(true);
  });

  it('round-trips all 6 special D2 object types and compiles validly with @d2lang/d2', async () => {
    const source = [
      'plain_text: "Hello world" { shape: text }',
      'md_doc: ||md',
      '  # Architecture',
      '  - Service A | B',
      '||',
      'code_blk: ||ts',
      '  const x = a | b;',
      '||',
      'math_tex: |tex',
      '  \\sum_{i=1}^n i',
      '|',
      'logo: "React" {',
      '  shape: image',
      '  icon: https://icons.d2lang.com/dev/react.svg',
      '  width: 96',
      '  height: 96',
      '}',
      'users: "Users" {',
      '  shape: sql_table',
      '  id: int {constraint: primary_key}',
      '  org_id: int {constraint: [foreign_key; unique]}',
      '}',
      'service: "UserService" {',
      '  shape: class',
      '  +id: string',
      '  -secret: string',
      '  \\#protectedField: int',
      '  +save(name string): bool',
      '}',
      'flow: "Auth Flow" {',
      '  shape: sequence_diagram',
      '  alice: { shape: person }',
      '  db: { shape: cylinder }',
      '  alice -> db: "Query"',
      '  db."Reads index"',
      '}',
      'grid_box: "Components" {',
      '  grid-rows: 2',
      '  grid-columns: 2',
      '  grid-gap: 12',
      '  c1: "API"',
      '  c2: "Worker"',
      '  c3: "Cache"',
      '  c4: "Queue"',
      '}',
    ].join('\n');

    const { page, diagnostics } = parseD2ToPage(source, emptyPage());
    expect(diagnostics).toEqual([]);
    expect(page.nodes.some((n) => n.kind === 'er_entity')).toBe(true);
    expect(page.nodes.some((n) => n.kind === 'class')).toBe(true);
    expect(page.nodes.some((n) => n.kind === 'image')).toBe(true);
    expect(page.nodes.some((n) => n.kind === 'text' && n.content.d2TextKind === 'markdown')).toBe(true);
    expect(page.nodes.some((n) => n.kind === 'text' && n.content.d2TextKind === 'code')).toBe(true);
    expect(page.nodes.some((n) => n.kind === 'text' && n.content.d2TextKind === 'latex')).toBe(true);
    expect(page.nodes.some((n) => n.content.d2Kind === 'sequence_diagram')).toBe(true);
    expect(page.nodes.some((n) => n.content.d2Kind === 'grid')).toBe(true);

    const serialized = serializePageToD2(page);
    expect(serialized).toContain('\\#protectedField');
    expect(serialized).toContain('||md');
    expect(serialized).toContain('||ts');

    const check = await validateD2(serialized);
    expect(check.valid, `${serialized}\n---\n${JSON.stringify(check.diagnostics)}`).toBe(true);
  });

  it('round-trips all 11 D2 arrowheads and valid style properties', async () => {
    const connLines = D2_ARROWHEAD_SHAPES.map((head, idx) =>
      `a -> b: "edge ${idx}" {\n  source-arrowhead.shape: ${head}\n  target-arrowhead.shape: ${head}\n  style.animated: true\n  style.stroke-dash: 4\n}`,
    );
    const source = [
      'a: "Box A" {',
      '  shape: rectangle',
      '  style: {',
      '    fill: "#e0f2fe"',
      '    fill-pattern: dots',
      '    stroke: "#0284c7"',
      '    stroke-width: 2',
      '    border-radius: 12',
      '    shadow: true',
      '    3d: true',
      '    multiple: true',
      '    double-border: true',
      '    font: mono',
      '    font-size: 16',
      '    bold: true',
      '    italic: true',
      '    underline: true',
      '    text-transform: uppercase',
      '    opacity: 0.9',
      '  }',
      '}',
      'b: "Box B" { shape: oval; style.double-border: true }',
      ...connLines,
    ].join('\n');

    const { page } = parseD2ToPage(source, emptyPage());
    expect(page.connectors).toHaveLength(D2_ARROWHEAD_SHAPES.length);
    const serialized = serializePageToD2(page);
    const check = await validateD2(serialized);
    expect(check.valid, JSON.stringify(check.diagnostics)).toBe(true);
  });

  it('exports Markdown notes as block comments and page links as line comments in valid D2 while preserving metadata across re-parses', async () => {
    const initial = parseD2ToPage('api: "API Gateway"\ndb: "Database" { shape: cylinder }\napi -> db', emptyPage()).page;
    const withMeta: ScenePage = {
      ...initial,
      nodes: initial.nodes.map((node) =>
        node.metadata.d2Key === 'api'
          ? { ...node, metadata: { ...node.metadata, note: '## Gateway\nHandles auth with """ quotes', pageLink: 'page-2' } }
          : node,
      ),
    };
    const pages: readonly ScenePage[] = [
      withMeta,
      { ...emptyPage(), id: 'page-2', name: 'Gateway Details' },
    ];

    const serialized = serializePageToD2(withMeta, { pages });
    expect(serialized).toContain('"""');
    expect(serialized).toContain('## Gateway');
    expect(serialized).toContain('Handles auth');
    expect(serialized).toContain('# Page link: Gateway Details');

    const check = await validateD2(serialized);
    expect(check.valid, `${serialized}\n---\n${JSON.stringify(check.diagnostics)}`).toBe(true);

    const reparsed = parseD2ToPage(`${serialized}\ndb -> cache`, withMeta);
    expect(reparsed.diagnostics).toEqual([]);
    const apiNode = reparsed.page.nodes.find((n) => n.metadata.d2Key === 'api');
    expect(apiNode?.metadata.note).toBe('## Gateway\nHandles auth with """ quotes');
    expect(apiNode?.metadata.pageLink).toBe('page-2');
    expect(reparsed.page.nodes.some((n) => n.metadata.d2Key === 'cache')).toBe(true);
  });

  it('tokenizes D2 source including block and line comments without dropping characters', () => {
    const src = '"""\nblock comment\n"""\na -> b: "hi" # comment\nstyle.fill: "#fff"';
    const tokens = tokenizeD2(src);
    expect(tokens.some((t) => t.kind === 'arrow')).toBe(true);
    expect(tokens.some((t) => t.kind === 'string')).toBe(true);
    expect(tokens.filter((t) => t.kind === 'comment').length).toBeGreaterThanOrEqual(3);
  });
});
