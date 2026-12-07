import { useEffect, useState } from 'react';
import type { ScenePage } from '../../domain/document/types';
import type { PixiRendererStatus } from '../../infrastructure/pixi/PixiRendererHost';
import type { useV2DocumentLoad } from './useV2DocumentLoad';
import type { V2StartIntent } from './v2Document';

const REVEAL_LIMIT_MS = 4000;
const COVER_FADE_MS = 200;

interface RevealCoverInput {
  readonly load: ReturnType<typeof useV2DocumentLoad>;
  readonly page: ScenePage | null;
  readonly rendererStatus: PixiRendererStatus;
  readonly startIntent: V2StartIntent | null;
  readonly generating: boolean;
}

/** The one-reveal gate: 'on' (loader covers) -> 'leaving' (fading) -> 'gone'. */
export function useV2RevealCover({ load, page, rendererStatus, startIntent, generating }: RevealCoverInput): 'on' | 'leaving' | 'gone' {
  const [fontsReady, setFontsReady] = useState(() => typeof document === 'undefined' || !document.fonts);
  useEffect(() => {
    let live = true;
    void document.fonts?.load('500 14px Inter').catch(() => undefined).then(() => { if (live) setFontsReady(true); });
    return () => { live = false; };
  }, []);
  const [opensDrawn] = useState(() => !!startIntent && ('template' in startIntent || 'source' in startIntent));
  const whole = load.phase === 'ready' && page !== null && rendererStatus !== 'initializing' && fontsReady
    && !startIntent && !generating && !(opensDrawn && page.nodes.length === 0);
  const [cover, setCover] = useState<'on' | 'leaving' | 'gone'>('on');
  if (cover === 'on' && whole) setCover('leaving');
  useEffect(() => {
    if (cover === 'gone' || load.phase !== 'ready') return;
    const timer = setTimeout(() => setCover(cover === 'on' ? 'leaving' : 'gone'), cover === 'on' ? REVEAL_LIMIT_MS : COVER_FADE_MS);
    return () => clearTimeout(timer);
  }, [cover, load.phase]);
  return cover;
}
