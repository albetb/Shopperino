import resolveLabel from './resolveLabel';
import { setLanguage } from './index';

afterEach(() => setLanguage('en'));

/* A worn item or a potion labels its breakdown row with its own name, which
   lives in the names pack, spelled the way the effect table spells it. */
test('a worn item or potion row is named from the names pack', () => {
  setLanguage('it');
  expect(resolveLabel('Belt of giant Strength +4')).not.toBe('Belt of giant Strength +4');
  expect(resolveLabel('Cure light wounds')).toBe('Cura ferite leggere');
  expect(resolveLabel('Lesser restoration')).toBe('Ristorare inferiore');
  expect(resolveLabel('Ioun stone (orange)')).toBe('Pietra ioun, arancione');
});

test('English reads exactly as the model wrote it', () => {
  expect(resolveLabel('Cure light wounds')).toBe('Cure light wounds');
  expect(resolveLabel('Ioun stone (orange)')).toBe('Ioun stone (orange)');
});

test('a spell named in sentence case still finds its translation', () => {
  const { spellName } = require('./spellText');
  setLanguage('it');
  expect(spellName('Detect evil')).not.toBe('Detect evil');
  setLanguage('en');
  expect(spellName('Detect evil')).toBe('Detect evil');
});
