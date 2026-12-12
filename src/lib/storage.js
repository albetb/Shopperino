/**
 * Single-root, index-based persistence. All data under key "app".
 * No entity IDs; identity = array index.
 */
import Player from './player';
import { normalizeUnits } from './units';
import { normalizeLang } from './i18n';
import * as appState from './appState';
import { normalizeMultiplierMask, rollFromTuple } from './dice';
import { filtersFromTuple } from './monster/monsterFilters';
import { rosterFromTuples } from './monster/monsterRoster';

// Re-export appState so consumers can use db.loadApp, db.saveApp, etc.
export const loadApp = appState.loadApp;
export const readSavedApp = appState.readSavedApp;
export const saveApp = appState.saveApp;
export const onSaveResult = appState.onSaveResult;
export const getDefaultApp = appState.getDefaultApp;
export const getWorldByIndex = appState.getWorldByIndex;
export const getCityByIndex = appState.getCityByIndex;
export const getShopByIndex = appState.getShopByIndex;
export const getSpellbookByIndex = appState.getSpellbookByIndex;
export const getLootByIndex = appState.getLootByIndex;
export const getPlayerSheetCharacterAt = appState.getPlayerSheetCharacterAt;
export const worldToData = appState.worldToData;
export const worldFromData = appState.worldFromData;
export const cityToData = appState.cityToData;
export const cityFromData = appState.cityFromData;
export const shopToData = appState.shopToData;
export const shopFromData = appState.shopFromData;
export const spellbookToData = appState.spellbookToData;
export const spellbookFromData = appState.spellbookFromData;
export const lootToData = appState.lootToData;
export const lootFromData = appState.lootFromData;
export const updateWorldAt = appState.updateWorldAt;
export const updateShopAt = appState.updateShopAt;
export const updateSpellbookAt = appState.updateSpellbookAt;
export const updateLootAt = appState.updateLootAt;
export const updatePlayerAt = appState.updatePlayerAt;
export const getUIFlag = appState.getUIFlag;
export const UI_FLAG = appState.UI_FLAG;
export const stcBitmaskToArray = appState.stcBitmaskToArray;
export const stcArrayToBitmask = appState.stcArrayToBitmask;
export const setUIFlagValue = appState.setUIFlagValue;
export const setSTCBitValue = appState.setSTCBitValue;

export function validateDb() {
  const app = appState.loadApp();
  if (!app || (app.v | 0) < appState.getDefaultApp().v) {
    appState.saveApp(appState.getDefaultApp());
  }
}

// Convenience: get list entries for sidebars (no class instances)
export function getWorldsList(app) {
  if (!app || !Array.isArray(app.w)) return [];
  return app.w.map(d => ({ name: d?.Name ?? '', level: d?.Level ?? 1 }));
}

export function getSpellbooksList(app) {
  if (!app || !Array.isArray(app.sb)) return [];
  return app.sb.map(d => ({ name: d?.Name ?? '' }));
}

export function getPlayerSheetCharactersList(app) {
  if (!app || !Array.isArray(app.psc)) return [];
  return app.psc.map(c => ({ name: c?.name ?? '' }));
}

export function getPlayerByIndex(app, i) {
  const raw = appState.getPlayerSheetCharacterAt(app, i);
  if (!raw || typeof raw !== 'object') return null;
  const p = new Player();
  p.load(raw);
  return p;
}

export function getLootsList(app) {
  if (!app || !Array.isArray(app.l)) return [];
  return app.l.map(d => ({ timestamp: d?.Timestamp ?? 0 }));
}

// Prefs: read from app (uiFlags bitmask, stc bitmask)
export function getCurrentTab(app) { return app?.ct ?? 0; }
export function getMainColor(app) { return app?.mc ?? null; }
export function getTheme(app) { return app?.th === 'light' ? 'light' : 'dark'; }
export function getAccent(app) { return (typeof app?.ac === 'string' && app.ac) ? app.ac : 'crimson'; }
export function getUnits(app) { return normalizeUnits(app?.un); }
export function getLang(app) { return normalizeLang(app?.lg); }
export function getIsMasterMode(app) { return appState.getUIFlag(app, appState.UI_FLAG.mm); }
export function getIsShopSidebarCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.sbc); }
export function getIsInfoSidebarCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.ibc); }
export function getIsWorldCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.wc); }
export function getIsCityCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.cc); }
export function getIsShopCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.sc); }
export function getIsPlayerCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.pc); }
export function getIsSearchCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.src); }
export function getIsSpellTableCollapsed(app) { return appState.stcBitmaskToArray(app); }
export function getIsSpellbookSidebarCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.sbsbc); }
export function getSpellbookPage(app) { return app?.sp ?? 0; }
export function getIsClassDescriptionCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.cdc); }
export function getIsDomainDescriptionCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.ddc); }
export function getSearchSpellName(app) { return app?.ssn ?? ''; }
export function getSearchSpellSchool(app) { return app?.sss ?? ''; }
export function getShowShortDescriptions(app) { return appState.getUIFlag(app, appState.UI_FLAG.ssd); }
export function getIsLootSidebarCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.lsc); }
export function getIsLootCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.lc); }
export function getIsPlayerSheetSidebarCollapsed(app) { return appState.getUIFlag(app, appState.UI_FLAG.psbc); }
export function getPotionHealsByCharacterLevel(app) { return appState.getUIFlag(app, appState.UI_FLAG.phl); }
export function getPlayerSheetMainView(app) { return app?.psv === 'race' || app?.psv === 'class' || app?.psv === 'note' || app?.psv === 'combat' || app?.psv === 'playerSpells' || app?.psv === 'skills' || app?.psv === 'inventory' || app?.psv === 'feats' || app?.psv === 'features' ? app.psv : 'none'; }

const PLAYER_SHEET_CARD_KEYS = ['identity', 'abilityScores', 'Combat', 'Character', 'Notes'];
export function getPlayerSheetCardsCollapsed(app) {
  const raw = app?.pscards && typeof app.pscards === 'object' ? app.pscards : {};
  const out = {};
  PLAYER_SHEET_CARD_KEYS.forEach(k => { out[k] = !!raw[k]; });
  if (raw.Character === undefined && raw.Details !== undefined) out.Character = !!raw.Details;
  return out;
}

/* Must stay in sync with the list of the same name in
   store/slices/playerSheetSlice.js. */
const COMBAT_PAGE_CARD_KEYS = [
  'player', 'combat', 'items', 'potions', 'scrolls', 'carry', 'money',
  'animalCompanion', 'familiar', 'specialMount', 'wildShape', 'elementalWildShape',
  'rage', 'bardicMusic', 'turnUndead', 'domains', 'favoredEnemy', 'combatStyle',
  'smiteEvil', 'layOnHands', 'removeDisease',
  'monkBonusFeats', 'stunningFist', 'monkAbilities', 'rogueSpecialAbilities',
];
export function getCombatPageCardsCollapsed(app) {
  const raw = app?.pscombat && typeof app.pscombat === 'object' ? app.pscombat : {};
  const out = {};
  COMBAT_PAGE_CARD_KEYS.forEach(k => { out[k] = !!raw[k]; });
  return out;
}

/* Dice roller. Not tied to a character, so it lives on the root app object
   rather than on a player: the roller is reachable from every tab. */
export function getDiceMultiplierMask(app) {
  return normalizeMultiplierMask(app?.dcm);
}
export function getDiceLastRoll(app) {
  return rollFromTuple(app?.dlr);
}

/* Monster book. The filters and the roster are master-side tools with no
   character attached, so they live on the root app object too. */
export function getMonsterBookFilters(app) {
  return filtersFromTuple(app?.mbf);
}
export function getMonsterRoster(app) {
  return rosterFromTuples(app?.mbr);
}
/** Which roster entry has its sheet open, or null when the list is showing. */
export function getMonsterOpenIndex(app) {
  const index = Math.floor(Number(app?.mbo));
  return Number.isFinite(index) && index >= 0 ? index : null;
}

export function setAppUIFlag(app, bit, value) {
  const def = appState.getDefaultApp();
  const uiFlags = appState.setUIFlagValue(app?.uiFlags ?? def.uiFlags, bit, value);
  return { ...app, uiFlags };
}

export function setAppSTCBit(app, index, value) {
  const stc = appState.setSTCBitValue(app?.stc ?? 0, index, value);
  return { ...app, stc };
}

//#region save storage (download/upload still use single key)

export const downloadLocalStorage = () => {
  const app = appState.loadApp();
  const blob = new Blob([JSON.stringify(app, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ShopperinoStorageData.json';
  a.click();
  URL.revokeObjectURL(url);
};

export const handleFileUpload = (event) => {
  const input = event.target;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || typeof data !== 'object') return;
      appState.saveApp(data);
      input.value = '';
      window.location.reload();
    } catch {
      input.value = '';
    }
  };
  reader.readAsText(file);
};

//#endregion
