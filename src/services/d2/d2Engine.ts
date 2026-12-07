import type { D2, Diagram, RenderOptions, ValidationDiagnostic } from '@d2lang/d2';
import type { DslDiagnostic } from '../../dsl/ast';

export interface D2ShapeLayout {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly type: string;
}

export interface D2CompiledLayout {
  readonly shapes: Readonly<Record<string, D2ShapeLayout>>;
}

export interface D2CompileOutcome {
  readonly ok: boolean;
  readonly diagram?: Diagram;
  readonly renderOptions?: RenderOptions;
  readonly layout?: D2CompiledLayout;
  readonly diagnostics: readonly DslDiagnostic[];
  readonly fallback?: boolean;
}

let instancePromise: Promise<D2 | null> | null = null;
let instanceRef: D2 | null = null;

async function getD2Instance(): Promise<D2 | null> {
  if (instanceRef) return instanceRef;
  if (!instancePromise) {
    instancePromise = (async () => {
      try {
        const mod = await import('@d2lang/d2');
        const d2 = new mod.D2();
        // Probe readiness so worker/WASM init errors fall back cleanly in restricted jsdom envs.
        await d2.version();
        instanceRef = d2;
        return d2;
      } catch {
        return null;
      }
    })();
  }
  const instance = await instancePromise;
  if (!instance) instancePromise = null;
  return instance;
}

export async function disposeD2Engine(): Promise<void> {
  const current = instanceRef;
  instanceRef = null;
  instancePromise = null;
  if (current) await current.dispose().catch(() => undefined);
}

/** Parse D2 compile error strings (JSON array of `{ range, errmsg }` or plain `index:line:col: msg`). */
export function parseD2ErrorMessage(raw: string): DslDiagnostic[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.map((entry) => {
        const item = entry as { range?: string; errmsg?: string };
        const msg = typeof item.errmsg === 'string' ? item.errmsg : trimmed;
        const rangeMatch = typeof item.range === 'string'
          ? /,(\d+):(\d+):\d+-(\d+):(\d+):/.exec(item.range)
          : null;
        if (rangeMatch) {
          const line = Number(rangeMatch[1]) + 1;
          const col = Number(rangeMatch[2]) + 1;
          const endLine = Number(rangeMatch[3]) + 1;
          const endCol = line === endLine ? Math.max(col + 1, Number(rangeMatch[4]) + 1) : col + 1;
          return {
            code: 'E200' as const,
            severity: 'error' as const,
            line,
            col,
            endCol,
            message: msg.replace(/^[^:\s]+:\d+:\d+:\s*/, ''),
            source: 'parse' as const,
          };
        }
        return lineMessageDiagnostic(msg);
      });
    }
  } catch {
    // Plain error message below.
  }
  return trimmed.split('\n').filter(Boolean).map(lineMessageDiagnostic);
}

function lineMessageDiagnostic(message: string): DslDiagnostic {
  const match = /(?:^|[^:\s]+:)(\d+):(\d+):\s*(.+)$/.exec(message);
  if (match) {
    const line = Math.max(1, Number(match[1]));
    const col = Math.max(1, Number(match[2]));
    return {
      code: 'E200',
      severity: 'error',
      line,
      col,
      endCol: col + 1,
      message: match[3] ?? message,
      source: 'parse',
    };
  }
  return { code: 'E200', severity: 'error', line: 1, col: 1, endCol: 2, message, source: 'parse' };
}

function fromValidationDiagnostic(diag: ValidationDiagnostic): DslDiagnostic {
  const line = Math.max(1, diag.line ?? 1);
  const col = Math.max(1, diag.column ?? 1);
  const endCol = diag.end_line === undefined || diag.end_line === line
    ? Math.max(col + 1, diag.end_column ?? col + 1)
    : col + 1;
  const fallbackCode: DslDiagnostic['code'] = diag.severity === 'warning' ? 'W200' : 'E200';
  const code: DslDiagnostic['code'] = diag.code && /^[IWE]\d+$/.test(diag.code)
    ? (diag.code as DslDiagnostic['code'])
    : fallbackCode;
  return {
    code,
    severity: diag.severity === 'warning' ? 'warning' : 'error',
    line,
    col,
    endCol,
    message: diag.message,
    source: 'parse',
  };
}

function extractCompiledLayout(diagram: Diagram): D2CompiledLayout {
  const shapes: Record<string, D2ShapeLayout> = {};
  for (const shape of diagram.shapes ?? []) {
    if (!shape?.id) continue;
    shapes[shape.id] = {
      id: shape.id,
      x: shape.pos?.x ?? 0,
      y: shape.pos?.y ?? 0,
      width: shape.width ?? 160,
      height: shape.height ?? 72,
      type: shape.type ?? 'rectangle',
    };
  }
  return { shapes };
}

/** Validate D2 source without layout. */
export async function validateD2(source: string): Promise<{ readonly valid: boolean; readonly diagnostics: readonly DslDiagnostic[] }> {
  if (!source.trim()) return { valid: true, diagnostics: [] };
  const d2 = await getD2Instance();
  if (!d2) return { valid: true, diagnostics: [] };
  try {
    const report = await d2.validate(source);
    return {
      valid: report.valid,
      diagnostics: report.diagnostics.map(fromValidationDiagnostic),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { valid: false, diagnostics: parseD2ErrorMessage(message) };
  }
}

/** Compile D2 source with the official @d2lang/d2 WASM engine and return layout + diagnostics. */
export async function compileD2(
  source: string,
  options: { readonly layout?: 'dagre' | 'elk' } = {}
): Promise<D2CompileOutcome> {
  if (!source.trim()) {
    return { ok: true, layout: { shapes: {} }, diagnostics: [] };
  }
  const d2 = await getD2Instance();
  if (!d2) {
    return { ok: true, layout: { shapes: {} }, diagnostics: [], fallback: true };
  }
  try {
    const result = await d2.compile(source, options.layout ? { layout: options.layout } : undefined);
    return {
      ok: true,
      diagram: result.diagram,
      renderOptions: result.renderOptions,
      layout: extractCompiledLayout(result.diagram),
      diagnostics: [],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const diagnostics = parseD2ErrorMessage(message);
    return {
      ok: false,
      diagnostics: diagnostics.length
        ? diagnostics
        : [{ code: 'E200', severity: 'error', line: 1, col: 1, endCol: 2, message, source: 'parse' }],
    };
  }
}

/** Compile and render D2 source to SVG via @d2lang/d2. */
export async function renderD2Svg(
  source: string,
  options: { readonly themeID?: number; readonly sketch?: boolean; readonly layout?: 'dagre' | 'elk' } = {}
): Promise<string> {
  const d2 = await getD2Instance();
  if (!d2) throw new Error('D2 WebAssembly engine is unavailable in this environment.');
  return d2.renderSVG(source, options);
}
