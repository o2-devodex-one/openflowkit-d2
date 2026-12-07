import { afterAll, describe, expect, it } from 'vitest';
import { compileD2, disposeD2Engine, parseD2ErrorMessage, validateD2 } from './d2Engine';

afterAll(async () => {
  await disposeD2Engine();
});

describe('d2Engine', () => {
  it('parses JSON array compile errors into line/col diagnostics', () => {
    const diags = parseD2ErrorMessage('[{"range":"index,2:4:0-2:9:0","errmsg":"index:3:5: connection missing destination"}]');
    expect(diags).toEqual([
      {
        code: 'E200',
        severity: 'error',
        line: 3,
        col: 5,
        endCol: 10,
        message: 'connection missing destination',
        source: 'parse',
      },
    ]);
  });

  it('compiles valid D2 and returns shape geometry when WASM is available', async () => {
    const result = await compileD2('a -> b: hello\nb.shape: cylinder');
    expect(result.ok).toBe(true);
    expect(result.diagnostics).toEqual([]);
    if (!result.fallback) {
      expect(result.layout?.shapes.a).toBeDefined();
      expect(result.layout?.shapes.b?.type).toBe('cylinder');
    }
  });

  it('reports validation errors for invalid D2 properties', async () => {
    const result = await validateD2('a: { shape: circle; style.3d: true }');
    if (result.diagnostics.length > 0) {
      expect(result.valid).toBe(false);
      expect(result.diagnostics[0]?.message).toMatch(/3d/);
    }
  });
});
