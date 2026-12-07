import { useCallback, useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { isEditableTarget } from './pointerOperations';
import type { V2Tool } from './V2CreationToolbar';
import type { AlignMode, DistributeAxis } from '../../domain/transforms/arrangement';

interface V2KeyboardOptions {
  readonly toolRef: RefObject<V2Tool>;
  readonly editingRef: RefObject<boolean>;
  readonly onToolChange: (tool: V2Tool) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onDelete: () => void;
  readonly onDuplicate: () => void;
  readonly onReorder: (direction: 'front' | 'back' | 'forward' | 'backward') => void;
  readonly onToggleLock: () => void;
  readonly onGroup: () => void;
  readonly onUngroup: () => void;
  readonly onWrapInSection: () => void;
  readonly onCut: () => void;
  readonly onCopy: () => void;
  /** ⌘V: never cancelled, so the native paste event still fires; the editor falls back when none does. */
  readonly onPasteKey: () => void;
  readonly onCopyStyle: () => void;
  readonly onPasteStyle: () => void;
  readonly onAlign: (mode: AlignMode) => void;
  readonly onDistribute: (axis: DistributeAxis) => void;
  readonly onFlip: (axis: 'horizontal' | 'vertical') => void;
  readonly onZoomToSelection: () => void;
  /** ⌘B / ⌘I / ⌘U on a selection (not while editing). */
  readonly onTextStyle: (toggle: 'bold' | 'italic' | 'underline') => void;
  readonly onEditPrimary: (source: 'enter' | 'f2') => void;
  readonly onNudge: (delta: { x: number; y: number }) => void;
  readonly onCancelGesture: () => boolean;
  /** Escape: close an open utility panel first; false falls through. */
  readonly onEscapePanel?: () => boolean;
  /** Enter: finish a click-by-click path; false falls through to label editing. */
  readonly onClearSelection: () => void;
  readonly onSelectAll: () => void;
  readonly onFitView: () => void;
  readonly onZoomStep: (factor: number) => void;
  readonly onResetZoom: () => void;
  readonly onToggleTree: () => void;
  readonly onToggleIcons: () => void;
  /** ⇧S: the D2 Objects flyout. */
  readonly onToggleMore: () => void;
  readonly onToggleCode: () => void;
  /** ⌘F: the find bar, in place of the browser's. */
  readonly onFind: () => void;
  readonly onSpacePan: (active: boolean) => void;
  /** Type-to-edit: return true when the key opened an editor, false to fall through to shortcuts. */
  readonly onTypeToEdit: (key: string) => boolean;
}

const ALT_ALIGN: Readonly<Record<string, AlignMode>> = {
  KeyA: 'left', KeyD: 'right', KeyW: 'top', KeyS: 'bottom', KeyH: 'center-x', KeyV: 'center-y',
};

const CONTROLS = 'button, a[href], [role="slider"], [role="menu"], [role="listbox"], [role="tree"]';
const CONTROL_KEYS = [' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];

export function composing(event: { readonly nativeEvent?: { readonly isComposing?: boolean }; readonly keyCode: number }): boolean {
  return Boolean(event.nativeEvent?.isComposing) || event.keyCode === 229;
}

export function keyOwnedByTarget(event: KeyboardEvent<HTMLElement>): boolean {
  return event.defaultPrevented || isEditableTarget(event.target)
    || (event.target instanceof HTMLElement && event.target.closest(CONTROLS) !== null && CONTROL_KEYS.includes(event.key));
}

export function useV2Keyboard(options: V2KeyboardOptions) {
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  return useCallback((event: KeyboardEvent<HTMLElement>) => {
    const opts = optionsRef.current;
    if (keyOwnedByTarget(event)) return;
    if (composing(event)) return;
    if (event.key === ' ' && !event.repeat) {
      if (!opts.editingRef.current) {
        opts.onSpacePan(true);
        event.preventDefault();
      }
      return;
    }
    if (opts.editingRef.current) return;
    const command = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    let handled = true;
    if (command && key === 'z') {
      if (event.shiftKey) opts.onRedo();
      else opts.onUndo();
    } else if (command && key === 'y') {
      opts.onRedo();
    } else if (command && key === 'a') {
      opts.onSelectAll();
    } else if (command && (event.key === '=' || event.key === '+')) {
      opts.onZoomStep(1.2);
    } else if (command && event.key === '-') {
      opts.onZoomStep(1 / 1.2);
    } else if (command && (key === '0' || key === '1')) {
      opts.onResetZoom();
    } else if (command && key === 'd') {
      opts.onDuplicate();
    } else if (command && key === 'f') {
      opts.onFind();
    } else if (command && key === 'l') {
      opts.onToggleLock();
    } else if (command && event.altKey && (key === 'c' || event.code === 'KeyC')) {
      opts.onCopyStyle();
    } else if (command && event.altKey && (key === 'v' || event.code === 'KeyV')) {
      opts.onPasteStyle();
    } else if (command && (key === 'g' || event.code === 'KeyG')) {
      if (event.shiftKey) opts.onUngroup(); else if (event.altKey) opts.onWrapInSection(); else opts.onGroup();
    } else if (command && key === 'x') {
      opts.onCut();
    } else if (command && key === 'c') {
      opts.onCopy();
    } else if (command && key === 'v') {
      opts.onPasteKey();
      handled = false;
    } else if (command && (key === 'b' || key === 'i' || key === 'u')) {
      opts.onTextStyle(key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline');
    } else if (command && (event.code === 'BracketRight' || event.code === 'BracketLeft')) {
      const front = event.code === 'BracketRight';
      opts.onReorder(event.altKey ? (front ? 'front' : 'back') : (front ? 'forward' : 'backward'));
    } else if (!command && (event.key === ']' || event.key === '[')) {
      opts.onReorder(event.key === ']' ? 'front' : 'back');
    } else if (!command && event.altKey && event.shiftKey && (event.code === 'KeyH' || event.code === 'KeyV')) {
      opts.onDistribute(event.code === 'KeyH' ? 'horizontal' : 'vertical');
    } else if (!command && event.altKey && !event.shiftKey && ALT_ALIGN[event.code]) {
      opts.onAlign(ALT_ALIGN[event.code]);
    } else if (!command && event.altKey && event.code === 'KeyC') {
      opts.onToggleCode();
    } else if (!command && (event.key === 'Delete' || event.key === 'Backspace')) {
      opts.onDelete();
    } else if (
      !command &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
    ) {
      const amount = event.shiftKey ? 10 : 1;
      const delta =
        event.key === 'ArrowLeft'
          ? { x: -amount, y: 0 }
          : event.key === 'ArrowRight'
            ? { x: amount, y: 0 }
            : event.key === 'ArrowUp'
              ? { x: 0, y: -amount }
              : { x: 0, y: amount };
      opts.onNudge(delta);
    } else if (!command && !event.altKey && event.shiftKey
      && (event.code === 'Digit0' || event.code === 'Digit1' || event.code === 'Digit2')) {
      if (event.code === 'Digit0') opts.onResetZoom();
      else if (event.code === 'Digit1') opts.onFitView(); else opts.onZoomToSelection();
    } else if (!command && !event.altKey && event.key.length === 1 && event.key !== ' '
      && opts.onTypeToEdit(event.key)) {
      handled = true;
    } else if (!command && !event.altKey && event.shiftKey && event.code === 'KeyS') {
      opts.onToggleMore();
    } else if (!command && !event.altKey && event.shiftKey && (event.code === 'KeyH' || event.code === 'KeyV')) {
      opts.onFlip(event.code === 'KeyH' ? 'horizontal' : 'vertical');
    } else if (!command && !event.shiftKey && !event.altKey && key === 'v') {
      opts.onToolChange('select');
    } else if (!command && !event.shiftKey && !event.altKey && key === 'h') {
      opts.onToolChange('hand');
    } else if (!command && !event.shiftKey && !event.altKey && key === 'r') {
      opts.onToolChange('rectangle');
    } else if (!command && !event.shiftKey && !event.altKey && key === 'o') {
      opts.onToolChange('ellipse');
    } else if (!command && !event.shiftKey && !event.altKey && key === 's') {
      opts.onToolChange('shape');
    } else if (!command && !event.shiftKey && !event.altKey && key === 'a') {
      opts.onToolChange('connector');
    } else if (!command && !event.shiftKey && !event.altKey && key === 't') {
      opts.onToolChange('text');
    } else if (!command && key === 'l') {
      opts.onToggleTree();
    } else if (!command && !event.shiftKey && !event.altKey && key === 'i') {
      opts.onToggleIcons();
    } else if (event.key === 'F2') {
      opts.onEditPrimary('f2');
    } else if (event.key === 'Enter') {
      opts.onEditPrimary(command || event.shiftKey ? 'f2' : 'enter');
    } else if (event.key === 'Escape') {
      if (opts.onCancelGesture()) {
        /* gesture dropped */
      } else if (opts.onEscapePanel?.()) {
        /* panel closed */
      } else if (opts.toolRef.current !== 'select') {
        opts.onToolChange('select');
      } else {
        opts.onClearSelection();
      }
    } else {
      handled = false;
    }
    if (handled) event.preventDefault();
  }, []);
}
