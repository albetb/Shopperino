import { render, screen, act } from '@testing-library/react';
import SaveFailedBanner from './SaveFailedBanner';
import { saveApp } from '../../lib/storage';

test('a failed save shows the warning, and the next good one hides it', () => {
  render(<SaveFailedBanner />);
  expect(screen.queryByRole('alert')).toBe(null);

  const spy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  let ok;
  act(() => { ok = saveApp({}); });
  expect(ok).toBe(false);
  expect(screen.getByRole('alert')).toHaveTextContent('Could not save.');

  spy.mockRestore();
  act(() => { saveApp({}); });
  expect(screen.queryByRole('alert')).toBe(null);
});
