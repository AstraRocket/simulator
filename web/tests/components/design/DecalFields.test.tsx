// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { DecalImage } from '../../../src/services/storage/decalStore';

const getDecalImage = vi.hoisted(() => vi.fn<(hash: string) => Promise<DecalImage | null>>());
const putDecalImage = vi.hoisted(() =>
  vi.fn<(bytes: Uint8Array, mime: string) => { hash: string; saved: Promise<boolean> }>(),
);
vi.mock('../../../src/services/storage/decalStore', async (orig) => ({
  ...(await orig<typeof import('../../../src/services/storage/decalStore')>()),
  getDecalImage,
  putDecalImage,
}));

import { DecalFields } from '../../../src/components/design/DecalFields';
import { AppearanceSection } from '../../../src/components/design/AppearanceSection';
import { findNode } from '../../../src/tree/findParts';
import type { ComponentNode } from '../../../src/engine/types';
import { renderWithProviders } from '../../testing/renderWithProviders';
import { useWorkspaceStore } from '../../../src/state/store';
import type { PartAppearance } from '../../../src/services/design/appearance';
import type { PartDecal } from '../../../src/services/design/decal';
import { MAX_DECAL_BYTES } from '../../../src/services/storage/decalStore';

const PAINT = { paint: '#102030', alpha: 255, shine: 0.4 };
const LOGO: PartDecal = {
  name: 'decals/logo.png',
  hash: 'h-logo',
  offset: [0.2, 0.3],
  center: [0, 0],
  scale: [2, 4],
  rotation: 0,
  edgeMode: 'REPEAT',
};
const LOGO_NAME = { name: LOGO.name, hash: LOGO.hash };
const LEGACY = { name: 'decals/legacy.png', offset: [0, 0], center: [0, 0], scale: [1, 1], rotation: 0 };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

beforeEach(() => {
  getDecalImage.mockReset().mockResolvedValue({ bytes: PNG, mime: 'image/png' });
  putDecalImage.mockReset().mockReturnValue({ hash: 'h-new', saved: Promise.resolve(true) });
  useWorkspaceStore.setState((s) => ({
    tree: {
      ...s.tree,
      components: [
        {
          type: 'stage',
          id: 'stage',
          children: [
            { type: 'nosecone', id: 'nose', appearance: { ...PAINT, decal: LOGO } },
            {
              type: 'bodytube',
              id: 'body',
              appearance: { ...PAINT, decal: LOGO },
              insideAppearance: { ...PAINT, decal: LEGACY },
            },
          ],
        },
      ],
    },
  }));
});

const render = (shown: PartAppearance, disabled = false) => {
  const onCommit = vi.fn<(patch: Partial<PartAppearance>) => void>();
  renderWithProviders(<DecalFields type="bodytube" shown={shown} disabled={disabled} onCommit={onCommit} />);
  return onCommit;
};

const picker = () => screen.getByLabelText('Decal') as HTMLSelectElement;
const fileInput = () => screen.getByLabelText('Choose image…') as HTMLInputElement;

const typeInto = (label: string, value: string) => {
  const el = screen.getByLabelText(label);
  fireEvent.focus(el);
  fireEvent.change(el, { target: { value } });
  fireEvent.blur(el);
};

const pickFile = (bytes: Uint8Array, name: string, size?: number) => {
  const file = new File([bytes as BlobPart], name);
  Object.defineProperty(file, 'arrayBuffer', { value: async () => bytes.buffer });
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  fireEvent.change(fileInput(), { target: { files: [file] } });
};

describe('choosing a decal', () => {
  it("offers each image the design's parts wear once, inside appearances included", () => {
    render(PAINT);
    expect(picker().value).toBe('');
    expect([...picker().options].map((o) => o.textContent)).toEqual(['None', 'logo.png', 'legacy.png']);
    expect(screen.queryByLabelText('Scale x')).toBeNull();
  });

  it('wears a picked image at the default placement on a bare part', () => {
    const commit = render(PAINT);
    fireEvent.change(picker(), { target: { value: 'h-logo' } });
    expect(commit).toHaveBeenCalledWith({
      decal: { offset: [0, 0], center: [0, 0], scale: [1, 1], rotation: 0, edgeMode: 'REPEAT', ...LOGO_NAME },
    });
  });

  it('keeps the placement when another image replaces the one worn', () => {
    const commit = render({ ...PAINT, decal: LOGO });
    fireEvent.change(picker(), { target: { value: 'name:decals/legacy.png' } });
    expect(commit).toHaveBeenCalledWith({ decal: { ...LOGO, name: 'decals/legacy.png', hash: undefined } });
  });

  it('takes the decal off on None', () => {
    const commit = render({ ...PAINT, decal: LOGO });
    expect(picker().value).toBe('h-logo');
    fireEvent.change(picker(), { target: { value: '' } });
    expect(commit).toHaveBeenCalledWith({ decal: undefined });
  });

  it('disables every field while the part shows a default', () => {
    render({ ...PAINT, decal: LOGO }, true);
    expect(picker().disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Choose image…' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('Scale x') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('Edges') as HTMLSelectElement).disabled).toBe(true);
  });
});

describe('an image the browser no longer holds', () => {
  it('is said to be missing once the store finds no image', async () => {
    getDecalImage.mockResolvedValue(null);
    render({ ...PAINT, decal: LOGO });
    await screen.findByText(/This browser no longer holds decals\/logo\.png/);
    expect(getDecalImage).toHaveBeenCalledWith('h-logo');
  });

  it('is not flagged while the store holds it', async () => {
    render({ ...PAINT, decal: LOGO });
    await waitFor(() => expect(getDecalImage).toHaveBeenCalled());
    expect(screen.queryByText(/no longer holds/)).toBeNull();
  });

  it('is missing at once when the file named it without its bytes', () => {
    render({ ...PAINT, decal: { ...LOGO, hash: undefined } });
    expect(screen.getByText(/no longer holds decals\/logo\.png/)).toBeTruthy();
    expect(getDecalImage).not.toHaveBeenCalled();
  });
});

describe('the placement fields', () => {
  it('shows the scale as the inverse of what is stored, and stores the inverse of an edit', () => {
    const commit = render({ ...PAINT, decal: LOGO });
    expect((screen.getByLabelText('Scale x') as HTMLInputElement).value).toBe('0.5');
    expect((screen.getByLabelText('Scale y') as HTMLInputElement).value).toBe('0.25');
    typeInto('Scale x', '0.25');
    expect(commit).toHaveBeenCalledWith({ decal: { ...LOGO, scale: [4, 4] } });
  });

  it('refuses a zero scale and ignores a box left as it was', () => {
    const commit = render({ ...PAINT, decal: LOGO });
    typeInto('Scale y', '0');
    typeInto('Scale x', '0.5');
    expect(commit).not.toHaveBeenCalled();
  });

  it('writes the offset on either axis', () => {
    const commit = render({ ...PAINT, decal: LOGO });
    typeInto('Offset y', '-0.1');
    expect(commit).toHaveBeenCalledWith({ decal: { ...LOGO, offset: [0.2, -0.1] } });
  });

  it('takes the rotation in degrees and stores radians', () => {
    const commit = render({ ...PAINT, decal: LOGO });
    typeInto('Rotation', '90');
    const patch = commit.mock.calls[0]![0];
    expect(patch.decal?.rotation).toBeCloseTo(Math.PI / 2);
    commit.mockClear();
    typeInto('Rotation', '0');
    expect(commit).not.toHaveBeenCalled();
  });

  it('commits the edge mode', () => {
    const commit = render({ ...PAINT, decal: LOGO });
    fireEvent.change(screen.getByLabelText('Edges'), { target: { value: 'STICKER' } });
    expect(commit).toHaveBeenCalledWith({ decal: { ...LOGO, edgeMode: 'STICKER' } });
  });

  it('turns on the opacity fading the decal', () => {
    const commit = render({ ...PAINT, decal: LOGO });
    expect((screen.getByLabelText('Opacity affects decal') as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByLabelText('Opacity affects decal'));
    expect(commit).toHaveBeenCalledWith({ opacityAffectsTexture: true });
  });

  it('shows the fade box ticked when on, and leaves it unset when turned off', () => {
    const commit = render({ ...PAINT, opacityAffectsTexture: true, decal: LOGO });
    expect((screen.getByLabelText('Opacity affects decal') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByLabelText('Opacity affects decal'));
    expect(commit).toHaveBeenCalledWith({ opacityAffectsTexture: undefined });
  });
});

describe('uploading an image', () => {
  it('stores the image and wears it under its file name', async () => {
    const commit = render(PAINT);
    pickFile(PNG, 'C:\\pics\\rocket.png');
    await waitFor(() =>
      expect(commit).toHaveBeenCalledWith({
        decal: expect.objectContaining({ name: 'decals/rocket.png', hash: 'h-new', scale: [1, 1] }),
      }),
    );
    expect(putDecalImage.mock.calls[0]![1]).toBe('image/png');
  });

  it("wears an image the design already has under the design's name", async () => {
    putDecalImage.mockReturnValue({ hash: 'h-logo', saved: Promise.resolve(true) });
    const commit = render(PAINT);
    pickFile(PNG, 'copy.png');
    await waitFor(() => expect(commit).toHaveBeenCalledWith({ decal: expect.objectContaining(LOGO_NAME) }));
  });

  it('refuses an image over the size limit before reading it', async () => {
    const commit = render(PAINT);
    pickFile(PNG, 'huge.png', MAX_DECAL_BYTES + 1);
    await screen.findByText('That image is over 32 MB.');
    expect(putDecalImage).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
  });

  it('refuses a file that is not an image', async () => {
    const commit = render(PAINT);
    pickFile(new Uint8Array([1, 2, 3, 4]), 'notes.txt');
    await screen.findByText(/not a PNG, JPEG, GIF, BMP or WebP image/);
    expect(commit).not.toHaveBeenCalled();
  });

  it('wears the image but warns when the browser will not keep it', async () => {
    putDecalImage.mockReturnValue({ hash: 'h-new', saved: Promise.resolve(false) });
    const commit = render(PAINT);
    pickFile(PNG, 'rocket.png');
    await screen.findByText(/refused to store the image/);
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('wears the image on the part it was chosen for, when another is selected during the read', async () => {
    const s = () => useWorkspaceStore.getState();
    s().setSelectedId('body');
    const body = findNode(s().tree, 'body')!;
    renderWithProviders(
      <AppearanceSection
        node={body}
        partId="body"
        onCommitChange={(patch: Partial<ComponentNode>) => {
          s().patchSelected(patch);
          s().commitEdit();
        }}
      />,
    );
    let release!: (b: ArrayBuffer) => void;
    const file = new File([PNG as BlobPart], 'rocket.png');
    Object.defineProperty(file, 'arrayBuffer', { value: () => new Promise<ArrayBuffer>((r) => (release = r)) });
    fireEvent.change(fileInput(), { target: { files: [file] } });
    s().setSelectedId('nose');
    release(PNG.buffer);
    const decalOf = (id: string) => (findNode(s().tree, id)?.appearance as PartAppearance | undefined)?.decal;
    await waitFor(() => expect(decalOf('body')?.hash).toBe('h-new'));
    expect(decalOf('nose')).toEqual(LOGO);
  });

  it('opens the file picker from its button', () => {
    render(PAINT);
    const click = vi.spyOn(fileInput(), 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Choose image…' }));
    expect(click).toHaveBeenCalledTimes(1);
  });
});
