// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { PhotoFields } from '../../../src/components/tools/PhotoFields';
import { PHOTO_DEFAULTS, type PhotoSettings } from '../../../src/services/design/photoSettings';
import { renderWithProviders } from '../../testing/renderWithProviders';
import i18n from '../../../src/i18n';

describe('PhotoFields', () => {
  it('commits a typed sky opacity past the slider no higher than the slider max', () => {
    const edit = vi.fn<(patch: Partial<PhotoSettings>, final?: boolean) => void>();
    const s: PhotoSettings = { ...PHOTO_DEFAULTS, backgroundType: 'SOLID_COLOR', skyColor: [10, 20, 30, 128] };
    renderWithProviders(
      <PhotoFields tab="environment" s={s} edit={edit} hasMotors span={1} backgrounds={['SOLID_COLOR']} skies={[]} />,
    );
    const box = screen.getByRole('spinbutton', { name: i18n.t('photo.skyOpacity') });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: '150' } });
    fireEvent.blur(box);
    expect(edit).toHaveBeenCalledTimes(1);
    expect(edit.mock.calls[0]![0].skyColor).toEqual([10, 20, 30, 255]);
  });
});
