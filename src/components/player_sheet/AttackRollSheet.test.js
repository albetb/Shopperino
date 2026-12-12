import { render, screen, act } from '@testing-library/react';
import AttackRollSheet from './AttackRollSheet';
import { rollDie } from '../../lib/dice';

jest.mock('../../lib/dice', () => ({ rollDie: jest.fn() }));

const sword = { name: 'Longsword', bonus: 5, damage: '1d8+3', threatLow: 19, multiplier: 2 };

function rollWith(face) {
  jest.useFakeTimers();
  rollDie.mockImplementation((sides) => (sides === 20 ? face : 4));
  render(<AttackRollSheet attack={sword} onClose={() => {}} />);
  act(() => { jest.advanceTimersByTime(1000); });
}

afterEach(() => jest.useRealTimers());

test('a natural 1 is a red miss with no damage', () => {
  rollWith(1);
  expect(screen.getByText('Natural 1: the attack misses automatically.')).toBeInTheDocument();
  expect(document.querySelector('.attack-roll')).toHaveClass('is-natural1');
  expect(screen.queryByText(/^Damage/)).toBe(null);
});

test('a natural 20 glows, threatens and shows the critical damage', () => {
  rollWith(20);
  expect(document.querySelector('.attack-roll')).toHaveClass('is-natural20');
  expect(screen.getByText('Critical threat')).toBeInTheDocument();
  /* Damage 4 + 3 = 7 each roll; ×2 is two rolls. */
  expect(screen.getByText('Critical damage (×2)')).toBeInTheDocument();
  expect(screen.getByText('14')).toBeInTheDocument();
});

test('closing the sheet does not crash the page', () => {
  jest.useFakeTimers();
  rollDie.mockImplementation(() => 10);
  const { rerender } = render(<AttackRollSheet attack={sword} onClose={() => {}} />);
  act(() => { jest.advanceTimersByTime(1000); });
  expect(() => rerender(<AttackRollSheet attack={null} onClose={() => {}} />)).not.toThrow();
  expect(document.querySelector('.attack-roll')).toBe(null);
});
