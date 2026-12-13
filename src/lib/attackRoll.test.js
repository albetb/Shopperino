import { parseDamage, parseMultiplier, rollAttack } from './attackRoll';

/* A die that returns the given faces in order, whatever its size. */
const faces = (...values) => { let i = 0; return () => values[i++]; };

test('damage strings read into dice and bonus', () => {
  expect(parseDamage('1d8+3')).toEqual({ count: 1, sides: 8, bonus: 3 });
  expect(parseDamage('2d6-1')).toEqual({ count: 2, sides: 6, bonus: -1 });
  expect(parseDamage('1d3')).toEqual({ count: 1, sides: 3, bonus: 0 });
  expect(parseDamage('1d8/1d8')).toEqual({ count: 1, sides: 8, bonus: 0 });
  expect(parseMultiplier('x3')).toBe(3);
  expect(parseMultiplier('×4')).toBe(4);
});

test('a plain hit rolls damage and no confirmation', () => {
  const r = rollAttack({ bonus: 5, damage: '1d8+3', threatLow: 19, multiplier: 2 }, faces(12, 4));
  expect(r.total).toBe(17);
  expect(r.threat).toBe(false);
  expect(r.damage.total).toBe(7);
  expect(r.confirm).toBe(null);
  expect(r.critical).toBe(null);
});

test('a natural 1 misses and rolls no damage', () => {
  const r = rollAttack({ bonus: 30, damage: '1d8+3', threatLow: 19 }, faces(1));
  expect(r.natural1).toBe(true);
  expect(r.damage).toBe(null);
  expect(r.threat).toBe(false);
});

test('a roll in the threat range confirms and multiplies by rolling again', () => {
  /* 19 threatens a 19-20 weapon; confirmation 10; damage 5, then 2 more ×3 rolls. */
  const r = rollAttack({ bonus: 2, damage: '1d8+3', threatLow: 19, multiplier: 3 }, faces(19, 5, 10, 6, 1));
  expect(r.threat).toBe(true);
  expect(r.confirm).toEqual({ d20: 10, total: 12, auto: null });
  expect(r.damage.total).toBe(8);
  expect(r.critical.multiplier).toBe(3);
  expect(r.critical.total).toBe(8 + 9 + 4);
});

test('a 19 is no threat for a weapon that threatens on 20 alone', () => {
  const r = rollAttack({ bonus: 0, damage: '1d6', threatLow: 20 }, faces(19, 3));
  expect(r.threat).toBe(false);
});

test('a natural 20 always threatens, and a weapon that cannot crit never does', () => {
  expect(rollAttack({ bonus: 0, damage: '1d6', threatLow: 20 }, faces(20, 3, 20, 2)).confirm.auto).toBe('hit');
  const net = rollAttack({ bonus: 0, damage: '', threatLow: null }, faces(20, 1));
  expect(net.natural20).toBe(true);
  expect(net.threat).toBe(false);
});

test('damage is never below 1', () => {
  const r = rollAttack({ bonus: 0, damage: '1d4-3', threatLow: 20 }, faces(10, 1));
  expect(r.damage.total).toBe(1);
});

test('sneak attack dice ride on a hit and are never multiplied', () => {
  /* d20 19 (threat), damage 5, confirm 10, second crit roll 4, sneak 3 + 6. */
  const r = rollAttack({
    bonus: 2, damage: '1d8+3', threatLow: 19, multiplier: 2,
    extraDice: [{ key: 'sneak', count: 2, sides: 6 }],
  }, faces(19, 5, 10, 4, 3, 6));
  expect(r.extras).toEqual([{ key: 'sneak', when: 'conditional', count: 2, sides: 6, rolls: [3, 6], total: 9 }]);
  expect(r.critical.total).toBe(8 + 7);
});

test('a natural 1 rolls no sneak attack either', () => {
  const r = rollAttack({ bonus: 2, damage: '1d6', threatLow: 20, extraDice: [{ key: 'sneak', count: 3, sides: 6 }] }, faces(1));
  expect(r.extras).toEqual([]);
});

test('weapon energy dice add to the hit, a burst only to a critical', () => {
  /* Flaming burst at ×3: d20 20, damage 4, confirm 15, two more crit rolls
     (4, 4), then the 1d6 fire (2) and the 2d10 burst (5, 6). */
  const r = rollAttack({
    bonus: 0, damage: '1d8', threatLow: 20, multiplier: 3,
    extraDice: [
      { key: 'f', when: 'hit', count: 1, sides: 6 },
      { key: 'b', when: 'crit', perMultiplier: 1, sides: 10 },
    ],
  }, faces(20, 4, 15, 4, 4, 2, 5, 6));
  expect(r.extras.map((x) => [x.key, x.count, x.total])).toEqual([['f', 1, 2], ['b', 2, 11]]);
});

test('a burst rolls nothing without a threat, and a flat extra needs no die', () => {
  const r = rollAttack({
    bonus: 0, damage: '1d3', threatLow: 20,
    extraDice: [{ key: 'b', when: 'crit', perMultiplier: 1, sides: 10 }, { key: 't', when: 'hit', flat: 1 }],
  }, faces(10, 2));
  expect(r.extras.map((x) => [x.key, x.total])).toEqual([['t', 1]]);
});

test('a smite bonus joins the damage and is multiplied on a critical', () => {
  const r = rollAttack({ bonus: 0, damage: '1d8+2', damageBonus: 5, threatLow: 20, multiplier: 2 }, faces(20, 3, 12, 3));
  expect(r.damage.total).toBe(10);
  expect(r.critical.total).toBe(20);
});
