import { describe, expect, it } from 'vitest';
import { createPixiSpikePage } from './spikeFixture';
import { classEntityNodeColors, projectClassEntityNodeVisual } from './classEntityNodeVisual';

describe('Pixi class and entity visual adapter', () => {
  it('projects both structured data families through shared container colors', () => {
    const visuals = createPixiSpikePage(18).nodes.slice(16, 18).map(projectClassEntityNodeVisual);
    expect(visuals.map((visual) => visual?.presentation.kind)).toEqual(['class', 'er_entity']);
    expect(visuals.every((visual) => typeof visual?.stroke === 'number')).toBe(true);
  });

  it('applies Fill, Outline, CornerRadius, Dash, and Opacity appearance overrides to SQL Table and UML Class', () => {
    const [classNode, erNode] = createPixiSpikePage(18).nodes.slice(16, 18);
    const styledClass = {
      ...classNode!,
      appearance: {
        fill: '#1e3a8a',
        stroke: '#f97316',
        strokeWidth: 4,
        strokeStyle: 'dashed',
        cornerRadius: 6,
        opacity: 0.8,
      },
    };
    const styledEr = {
      ...erNode!,
      appearance: {
        fill: 'transparent',
        stroke: '#16a34a',
        strokeWidth: 3,
      },
    };

    const classVisual = projectClassEntityNodeVisual(styledClass)!;
    expect(classVisual.fill).toBe(0x1e3a8a);
    expect(classVisual.stroke).toBe(0xf97316);
    expect(classVisual.strokeWidth).toBe(4);
    expect(classVisual.dash).toEqual([16, 12]);
    expect(classVisual.cornerRadius).toBe(6);
    expect(classVisual.opacity).toBe(0.8);
    expect(classVisual.text).toBe(0xffffff);

    const erColors = classEntityNodeColors(styledEr)!;
    expect(erColors.fillAlpha).toBe(0);
    expect(erColors.stroke).toBe('#16a34a');
    expect(erColors.strokeWidth).toBe(3);
  });
});
