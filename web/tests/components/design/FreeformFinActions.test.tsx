// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { FreeformFinActions } from '../../../src/components/design/FreeformFinActions';
import { renderWithProviders } from '../../testing/renderWithProviders';
import * as saveFile from '../../../src/services/files/saveFile';
import { useWorkspaceStore } from '../../../src/state/store';
import type { ComponentNode } from '../../../src/engine/types';

const fin = {
  type: 'freeformfinset',
  id: 'ff',
  name: 'Fin set',
  points: [
    [0, 0],
    [0.04, 0.03],
    [0.06, 0],
  ],
} as unknown as ComponentNode;

// jsdom decodes nothing, so the image is a stand-in that reports the size its header declares.
function declareImage(width: number, height: number) {
  vi.stubGlobal(
    'Image',
    class {
      onload: (() => void) | null = null;
      naturalWidth = 0;
      naturalHeight = 0;
      set src(_url: string) {
        this.naturalWidth = width;
        this.naturalHeight = height;
        queueMicrotask(() => this.onload?.());
      }
    },
  );
  URL.createObjectURL = vi.fn(() => 'blob:fin');
  URL.revokeObjectURL = vi.fn();
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('FreeformFinActions', () => {
  it('names the CSV after the rocket and the fin', () => {
    useWorkspaceStore.setState({ tree: { ...useWorkspaceStore.getState().tree, name: 'Bertha' } });
    const spy = vi.spyOn(saveFile, 'download').mockImplementation(() => {});
    renderWithProviders(<FreeformFinActions node={fin} />);
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }));
    expect(spy.mock.calls[0]![0]).toBe('Bertha-Fin_set-points.csv');
  });

  it('caps the scale factor at desktop SCALE_MAX', () => {
    const applyTreeAction = vi.fn();
    useWorkspaceStore.setState({ applyTreeAction });
    renderWithProviders(<FreeformFinActions node={fin} />);
    fireEvent.change(screen.getByLabelText('Scale factor'), { target: { value: '1e300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    const action = applyTreeAction.mock.calls[0]![0] as (t: unknown) => { components: ComponentNode[] };
    const scaled = action({ name: 'T', components: [fin] }).components[0]!;
    expect((scaled['points'] as number[][])[2]![0]).toBeCloseTo(6, 9);
  });

  it('floors the scale factor at desktop SCALE_MIN', () => {
    const applyTreeAction = vi.fn();
    useWorkspaceStore.setState({ applyTreeAction });
    renderWithProviders(<FreeformFinActions node={fin} />);
    fireEvent.change(screen.getByLabelText('Scale factor'), { target: { value: '0.0001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    const action = applyTreeAction.mock.calls[0]![0] as (t: unknown) => { components: ComponentNode[] };
    const scaled = action({ name: 'T', components: [fin] }).components[0]!;
    expect((scaled['points'] as number[][])[2]![0]).toBeCloseTo(0.0006, 9);
  });

  it('decodes a large photo straight to the tracing size, closes the bitmap, and keeps one pixel one millimeter', async () => {
    declareImage(6000, 3000);
    const closes: string[] = [];
    const createImageBitmap = vi.fn(async (_src: unknown, opts?: { resizeWidth: number; resizeHeight: number }) =>
      opts
        ? { width: opts.resizeWidth, height: opts.resizeHeight, close: () => closes.push('small') }
        : { width: 6000, height: 3000, close: () => closes.push('full') },
    );
    vi.stubGlobal('createImageBitmap', createImageBitmap);
    const canvasSizes: number[][] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      canvasSizes.push([this.width, this.height]);
      return {
        drawImage: () => {},
        getImageData: (_x: number, _y: number, w: number, h: number) => {
          const data = new Uint8ClampedArray(w * h * 4).fill(255);
          for (let y = h / 2; y < h; y++)
            for (let x = 0; x < w / 2; x++) data.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 3);
          return { width: w, height: h, data };
        },
      } as unknown as CanvasRenderingContext2D;
    } as unknown as HTMLCanvasElement['getContext']);
    const applyTreeAction = vi.fn();
    useWorkspaceStore.setState({ applyTreeAction });
    renderWithProviders(<FreeformFinActions node={fin} />);
    fireEvent.change(screen.getByLabelText('Import from image'), {
      target: { files: [new File(['x'], 'fin.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(applyTreeAction).toHaveBeenCalled());
    expect(createImageBitmap).toHaveBeenCalledTimes(1);
    expect(createImageBitmap.mock.calls[0]![1]).toMatchObject({ resizeWidth: 1200, resizeHeight: 600 });
    expect(canvasSizes).toEqual([[1200, 600]]);
    expect(closes).toEqual(['small']);
    const action = applyTreeAction.mock.calls[0]![0] as (t: unknown) => { components: ComponentNode[] };
    const pts = action({ name: 'T', components: [fin] }).components[0]!['points'] as number[][];
    expect(Math.max(...pts.map((p) => p[0]!))).toBeCloseTo(3, 1);
    vi.unstubAllGlobals();
  });

  it('refuses an image whose header declares more than 8192 x 8192 pixels before decoding it', async () => {
    declareImage(50_000, 50_000);
    const createImageBitmap = vi.fn();
    vi.stubGlobal('createImageBitmap', createImageBitmap);
    const applyTreeAction = vi.fn();
    useWorkspaceStore.setState({ applyTreeAction });
    renderWithProviders(<FreeformFinActions node={fin} />);
    fireEvent.change(screen.getByLabelText('Import from image'), {
      target: { files: [new File(['x'], 'bomb.png', { type: 'image/png' })] },
    });
    expect(await screen.findByText(/The image is too large to trace \(over 67 megapixels\)/)).toBeTruthy();
    expect(createImageBitmap).not.toHaveBeenCalled();
    expect(applyTreeAction).not.toHaveBeenCalled();
  });

  it('says an outline is too detailed, and leaves the fin alone, for a comb of one-pixel teeth', async () => {
    declareImage(1200, 1200);
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 1200, height: 1200, close: () => {} })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () =>
        ({
          drawImage: () => {},
          getImageData: (_x: number, _y: number, w: number, h: number) => {
            const data = new Uint8ClampedArray(w * h * 4).fill(255);
            for (let y = 0; y < h; y++)
              for (let x = 0; x < w; x++)
                if (x === 0 || y === h - 1 || y % 2 === 0) data.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 3);
            return { width: w, height: h, data };
          },
        }) as unknown as CanvasRenderingContext2D,
    );
    const applyTreeAction = vi.fn();
    useWorkspaceStore.setState({ applyTreeAction });
    renderWithProviders(<FreeformFinActions node={fin} />);
    fireEvent.change(screen.getByLabelText('Import from image'), {
      target: { files: [new File(['x'], 'comb.png', { type: 'image/png' })] },
    });
    expect(await screen.findByText(/The outline is too detailed to trace/)).toBeTruthy();
    expect(applyTreeAction).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
