import Player from './player/player';
import { meetsPrerequisites } from './featPrerequisites';
import { loadFile } from './loadFile';
import { setLanguage } from './i18n';

afterEach(() => setLanguage('en'));

function pc(cls, level) {
  const p = new Player();
  p.setRace('Human');
  p.setClass(cls);
  p.setLevel(level);
  return p;
}

/* The feats page hands the check the feats as loadFile returns them, which in
   Italian means an Italian prerequisite line. The rules must not care. */
const featIn = (lang, name) => {
  setLanguage(lang);
  return loadFile('feats').find((f) => f.Name === name);
};

test.each(['en', 'it'])('a base attack minimum holds in %s', (lang) => {
  const feat = featIn(lang, 'Improved critical');
  // The Italian case only proves something if the line really is Italian.
  expect(feat.Prerequisites).toMatch(lang === 'it' ? /attacco base/ : /base attack/);
  expect(meetsPrerequisites(feat, pc('Paladin', 1))).toBe(false);
  expect(meetsPrerequisites(feat, pc('Fighter', 8))).toBe(true);
});

test.each(['en', 'it'])('an ability minimum and a feat link hold in %s', (lang) => {
  const cleave = featIn(lang, 'Cleave');
  const p = pc('Fighter', 1);
  p.setAbilityBase('str', 13);
  expect(meetsPrerequisites(cleave, p)).toBe(false);
  p.feats = ['Power attack'];
  expect(meetsPrerequisites(cleave, p)).toBe(true);
  p.setAbilityBase('str', 12);
  expect(meetsPrerequisites(cleave, p)).toBe(false);
});

test('a paladin turns undead only from 4th level', () => {
  const feat = featIn('en', 'Improved turning');
  expect(meetsPrerequisites(feat, pc('Paladin', 1))).toBe(false);
  expect(meetsPrerequisites(feat, pc('Paladin', 4))).toBe(true);
  expect(meetsPrerequisites(feat, pc('Cleric', 1))).toBe(true);
});
