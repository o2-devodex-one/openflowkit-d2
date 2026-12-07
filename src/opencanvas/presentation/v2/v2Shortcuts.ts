export interface ShortcutRow {
  readonly label: string;
  readonly keys: string;
  readonly tokens: readonly string[];
}

export interface ShortcutGroup {
  readonly title: string;
  readonly rows: readonly ShortcutRow[];
}

export const isApplePlatform = (): boolean =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export const COMMAND = (): string => (isApplePlatform() ? '⌘' : 'Ctrl');

const MAC_ORDER = '⌃⌥⇧⌘';
const PC_NAMES: Readonly<Record<string, string>> = { '⌃': 'Ctrl', '⌘': 'Ctrl', '⌥': 'Alt', '⇧': 'Shift' };
const PC_ORDER = ['Ctrl', 'Alt', 'Shift'];
const PC_KEYS: Readonly<Record<string, string>> = { '⌫': 'Backspace', '↵': 'Enter' };

export function platformKeys(glyphs: string, apple = isApplePlatform()): string {
  return glyphs.split(' / ').map((chord) => {
    const [, modifiers = '', key = ''] = /^([⌃⌥⇧⌘]*)(.*)$/su.exec(chord) ?? [];
    if (apple) return [...modifiers].sort((a, b) => MAC_ORDER.indexOf(a) - MAC_ORDER.indexOf(b)).join('') + key;
    const names = [...new Set([...modifiers].map((glyph) => PC_NAMES[glyph]!))].sort((a, b) => PC_ORDER.indexOf(a) - PC_ORDER.indexOf(b));
    return [...names, ...(key ? [PC_KEYS[key] ?? key] : [])].join('+');
  }).join(' / ');
}

export const shortcutFor = (label: string): string | undefined =>
  shortcutGroups().flatMap((group) => group.rows).find((row) => row.label === label)?.keys;

type GlyphRow = readonly [label: string, glyphs: string, tokens: readonly string[]];

export function shortcutGroups(apple = isApplePlatform()): readonly ShortcutGroup[] {
  const meta = apple ? 'meta' : 'ctrl';
  const groups: readonly { title: string; rows: readonly GlyphRow[] }[] = [
    {
      title: 'Tools',
      rows: [
        ['Select', 'V', ['v']],
        ['Hand', 'H', ['h']],
        ['Rectangle', 'R', ['r']],
        ['Oval', 'O', ['o']],
        ['Shapes', 'S', ['s']],
        ['Connector', 'A', ['a']],
        ['Text & Code', 'T', ['t']],
        ['Icons', 'I', ['i']],
        ['D2 Objects', '⇧S', ['KeyS']],
        ['Place the armed shape at the centre', '↵', []],
        ['Connect two selected shapes', 'A', []],
      ],
    },
    {
      title: 'Canvas',
      rows: [
        ['Pan (hold, then drag)', 'Space', [' ']],
        ['Zoom to fit', '⇧1', ['Digit1']],
        ['Zoom to selection', '⇧2', ['Digit2']],
        ['Zoom to 100%', '⇧0 / ⌘0 / ⌘1', ['0', '1', 'Digit0', meta]],
        ['Zoom in / out', '⌘= / ⌘−', ['=', '+', '-']],
        ['Find on canvas', '⌘F', ['f', meta]],
        ['Layers', 'L / ⇧L', ['l']],
        ['Snap bypass (hold while dragging)', '⌘', []],
        ['Keep proportions, one axis, 45° lines, 15° turns (hold while dragging)', '⇧', []],
        ['From the centre (resize, draw); a copy (move) — hold while dragging', '⌥', []],
        ['Add to / remove from the selection', '⇧Click / ⌘Click', []],
        ['Select inside a group (Esc: back to the group)', 'Double-click', []],
        ['Cancel a drag or draw', 'Esc', []],
      ],
    },
    {
      title: 'Edit',
      rows: [
        ['Undo / redo', '⌘Z / ⇧⌘Z / ⌘Y', ['z', 'y']],
        ['Copy / cut / paste', '⌘C / ⌘X / ⌘V', ['c', 'x', 'KeyC']],
        ['Copy / paste style', '⌥⌘C / ⌥⌘V', []],
        ['Duplicate', '⌘D', ['d']],
        ['Delete', '⌫', ['Delete', 'Backspace']],
        ['Nudge (10 px with Shift)', 'Arrows', ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']],
        ['Edit label', '↵ / F2 / ⇧↵ / ⌘↵', ['Enter', 'F2']],
        ['Name a blank selected shape by typing', 'Any letter', []],
        ['Select all', '⌘A', []],
        ['Lock / unlock', '⌘L', []],
        ['Bold / italic / underline', '⌘B / ⌘I / ⌘U', ['b', 'i', 'u']],
        ['Bring forward / send backward', '⌘] / ⌘[', ['BracketRight', 'BracketLeft']],
        ['Bring to front / send to back', '] / [ / ⌥⌘] / ⌥⌘[', [']', '[']],
      ],
    },
    {
      title: 'Arrange',
      rows: [
        ['Group / ungroup', '⌘G / ⇧⌘G', ['g', 'KeyG']],
        ['Wrap in a container', '⌥⌘G', []],
        ['Align left/right/top/bottom', '⌥A / ⌥D / ⌥W / ⌥S', ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'alt']],
        ['Align centre', '⌥H / ⌥V', ['KeyH', 'KeyV']],
        ['Distribute', '⌥⇧H / ⌥⇧V', []],
        ['Flip horizontal / vertical', '⇧H / ⇧V', []],
      ],
    },
    {
      title: 'Panels',
      rows: [
        ['Diagram as code', '⌥C', ['KeyC']],
        ['This cheatsheet', '?', ['?']],
        ['Dismiss panel', 'Esc', ['Escape']],
        ['Leave the code editor (again: close it)', 'Esc', []],
      ],
    },
  ];
  return groups.map(({ title, rows }) => ({
    title,
    rows: rows.map(([label, glyphs, tokens]) => ({ label, keys: platformKeys(glyphs, apple), tokens })),
  }));
}
