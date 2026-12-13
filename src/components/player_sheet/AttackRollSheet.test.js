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
  expect(document.querySelector('.attack-roll-block')).toHaveClass('is-natural1');
  expect(screen.queryByText(/^Damage/)).toBe(null);
});

test('a natural 20 glows, threatens and shows the critical damage', () => {
  rollWith(20);
  expect(document.querySelector('.attack-roll-block')).toHaveClass('is-natural20');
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

test('a two-weapon round rolls every attack, and sneak attack once at the bottom', () => {
  jest.useFakeTimers();
  rollDie.mockImplementation((sides) => (sides === 20 ? 10 : 2));
  render(<AttackRollSheet
    attack={{ name: 'Two-weapon attack',
      roundExtra: [{ key: 'sneak', count: 1, sides: 6 }],
      sequence: [
        { label: 'Short sword', bonus: 3, damage: '1d6+2', threatLow: 19, multiplier: 2 },
        { label: 'Dagger (off hand)', bonus: 1, damage: '1d4+1', threatLow: 19, multiplier: 2 },
      ] }}
    onClose={() => {}}
  />);
  act(() => { jest.advanceTimersByTime(1000); });
  expect(document.querySelectorAll('.attack-roll-block:not(.attack-roll-round)')).toHaveLength(2);
  expect(screen.getByText('Dagger (off hand)')).toBeInTheDocument();
  expect(screen.getAllByText('Sneak attack')).toHaveLength(1);
});

test('a smite says what it carried', () => {
  jest.useFakeTimers();
  rollDie.mockImplementation(() => 10);
  render(<AttackRollSheet
    attack={{ ...sword, bonus: 8, damageBonus: 4, smite: { attack: 3, damage: 4 } }}
    onClose={() => {}}
  />);
  act(() => { jest.advanceTimersByTime(1000); });
  expect(screen.getByText(/Smite evil: \+3 to hit and \+4 damage/)).toBeInTheDocument();
});
