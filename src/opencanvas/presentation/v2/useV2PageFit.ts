import { useEffect, useRef, type RefObject } from 'react';
import type { useDocumentSession } from '../../application/session/useDocumentSession';
import type { ScenePage } from '../../domain/document/types';
import type { PixiRendererStatus } from '../../infrastructure/pixi/PixiRendererHost';
import type { useV2Camera } from './useV2Camera';
import type { useV2Panels } from './useV2Panels';
import { landingDirectionOf } from './v2Landing';

interface PageFitInput {
  readonly camera: ReturnType<typeof useV2Camera>;
  readonly panels: ReturnType<typeof useV2Panels>;
  readonly session: ReturnType<typeof useDocumentSession>;
  readonly page: ScenePage | null;
  readonly pageRef: RefObject<ScenePage | null>;
  readonly fitKey: string | undefined;
  readonly rendererStatus: PixiRendererStatus;
}

/** Where the camera lands: the document on open, a page when it is switched to, or beside Animation panel. */
export function useV2PageFit({ camera, panels, session, page, pageRef, fitKey, rendererStatus }: PageFitInput): void {
  const rendererReady = rendererStatus === 'ready';
  useEffect(() => { if (panels.motionOpen) camera.landReadable(landingDirectionOf(pageRef.current)); }, [panels.motionOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    camera.fitOnOpen(rendererStatus, session.document, fitKey, session.revision, landingDirectionOf(pageRef.current), false);
  }, [rendererStatus, session.document, session.revision, fitKey, camera, pageRef]);
  const fittedPageRef = useRef<string | null>(null);
  useEffect(() => { fittedPageRef.current = null; }, [fitKey]);
  useEffect(() => {
    if (!page || !rendererReady) return;
    if (fittedPageRef.current === page.id) return;
    const first = fittedPageRef.current === null;
    fittedPageRef.current = page.id;
    if (!first) camera.landReadable(landingDirectionOf(pageRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id, rendererReady]);
}
