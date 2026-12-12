import Player from './player';

function make(race, cls, level = 1) {
  const p = new Player();
  p.setRace(race);
  p.setClass(cls);
  p.setLevel(level);
  return p;
}

const wearing = (p, slug) => { p.equipItem('armor', { link: `items/Armor/${slug}` }); return p; };

describe('armor speed reduction', () => {
  test('a 30 ft character is slowed to 20 by medium or heavy armor', () => {
    ['hide', 'scale-mail', 'chainmail', 'breastplate'].forEach((slug) => {
      const info = wearing(make('Human', 'Fighter'), slug).getArmorSpeedInfo();
      expect(info.hasReduction).toBe(true);
      expect(info.originalSpeed).toBe(30);
      expect(info.reducedSpeed).toBe(20);
    });

    ['splint-mail', 'banded-mail', 'half-plate', 'full-plate'].forEach((slug) => {
      expect(wearing(make('Human', 'Fighter'), slug).getArmorSpeedInfo().reducedSpeed).toBe(20);
    });
  });

  test('light armor never slows anyone down', () => {
    ['padded', 'leather', 'studded-leather', 'chain-shirt'].forEach((slug) => {
      const info = wearing(make('Human', 'Fighter'), slug).getArmorSpeedInfo();
      expect(info.hasReduction).toBe(false);
      expect(info.reducedSpeed).toBe(info.originalSpeed);
      expect(info.reducedSpeed).toBe(30);
    });
  });

  test('wearing no armor at all leaves the speed untouched', () => {
    const info = make('Human', 'Fighter').getArmorSpeedInfo();
    expect(info.hasReduction).toBe(false);
    expect(info.originalSpeed).toBe(30);
    expect(info.reducedSpeed).toBe(30);
  });

  test('a 20 ft race is slowed to 15, reading its own column', () => {
    // Gnomes and halflings move 20 ft, so heavy armor takes them to 15 —
    // not to the 20 a medium race would drop to.
    const info = wearing(make('Gnome', 'Fighter'), 'full-plate').getArmorSpeedInfo();
    expect(info.hasReduction).toBe(true);
    expect(info.originalSpeed).toBe(20);
    expect(info.reducedSpeed).toBe(15);
  });

  test('dwarves ignore armor speed reduction entirely', () => {
    const info = wearing(make('Dwarf', 'Fighter'), 'full-plate').getArmorSpeedInfo();
    expect(info.hasReduction).toBe(false);
    expect(info.reducedSpeed).toBe(20);
  });

  test('a class whose speed bonus the armor disqualifies keeps no remainder', () => {
    // getArmorSpeedInfo derives the class bonus by subtracting the race speed
    // from the base speed. Barbarian fast movement is already gated off by
    // medium armor, so that subtraction must yield nothing left to add back.
    const barbarian = wearing(make('Human', 'Barbarian', 6), 'breastplate');
    expect(barbarian.getBaseSpeed()).toBe(30);
    const info = barbarian.getArmorSpeedInfo();
    expect(info.originalSpeed).toBe(30);
    expect(info.reducedSpeed).toBe(20);

    // Unarmored the same barbarian is faster and takes no reduction at all.
    const free = make('Human', 'Barbarian', 6);
    expect(free.getBaseSpeed()).toBe(40);
    expect(free.getArmorSpeedInfo().hasReduction).toBe(false);
  });

  test('a manual speed bonus survives the reduction', () => {
    const p = wearing(make('Human', 'Fighter'), 'full-plate');
    p.speedBonus = 10;
    const info = p.getArmorSpeedInfo();
    expect(info.originalSpeed).toBe(40);
    expect(info.reducedSpeed).toBe(30);
  });
});

describe('load speed reduction', () => {
  /* A Str 10 character carries up to 16.5 kg light, 33 medium, 50 heavy. */
  const carrying = (p, kg) => {
    p.setAbilityBase('str', 10);
    p.addInventoryItem('Sack', 'Good', 1, '', { overrides: { Weight: String(kg) } });
    return p;
  };

  test('a medium load slows a 30 ft character to 20, and dropping it restores 30', () => {
    const p = carrying(make('Human', 'Fighter'), 25);
    expect(p.getLoadStatus()).toBe('medium');
    expect(p.getArmorSpeedInfo().reducedSpeed).toBe(20);
    p.removeInventoryItem('Sack', 'Good', 1, { overrides: { Weight: '25' } });
    expect(p.getLoadStatus()).toBe('none');
    const info = p.getArmorSpeedInfo();
    expect(info.hasReduction).toBe(false);
    expect(info.reducedSpeed).toBe(30);
  });

  test('a heavy load slows a 20 ft race to 15', () => {
    const p = carrying(make('Gnome', 'Fighter'), 30);
    expect(['medium', 'heavy']).toContain(p.getLoadStatus());
    expect(p.getArmorSpeedInfo().reducedSpeed).toBe(15);
  });

  test('a dwarf is not slowed by a heavy load', () => {
    const p = carrying(make('Dwarf', 'Fighter'), 45);
    expect(p.getArmorSpeedInfo().hasReduction).toBe(false);
  });

  test('armor and load do not stack', () => {
    const p = wearing(carrying(make('Human', 'Fighter'), 25), 'chainmail');
    expect(p.getArmorSpeedInfo().reducedSpeed).toBe(20);
  });

  test('past the heavy load the character only staggers 5 ft', () => {
    const p = carrying(make('Human', 'Fighter'), 500);
    expect(p.getLoadStatus()).toBe('over');
    expect(p.getArmorSpeedInfo().reducedSpeed).toBe(5);
  });
});

describe('gear sized for a Small character', () => {
  test('weapons and armor weigh half, other goods do not change', () => {
    const medium = make('Human', 'Fighter');
    const small = make('Halfling', 'Fighter');
    [medium, small].forEach((p) => {
      p.addInventoryItem('Longsword', 'Weapon', 1, 'items/Weapon/longsword');
      p.addInventoryItem('Chainmail', 'Armor', 1, 'items/Armor/chainmail');
    });
    expect(medium.getInventoryWeight()).toBeGreaterThan(0);
    expect(small.getInventoryWeight()).toBeCloseTo(medium.getInventoryWeight() / 2);
  });
});

describe('load caps Dexterity and penalises checks', () => {
  const carrying = (p, kg) => {
    p.setAbilityBase('str', 10);
    p.addInventoryItem('Sack', 'Good', 1, '', { overrides: { Weight: String(kg) } });
    return p;
  };

  test('a medium load caps Dex at +3 and gives -3 on checks', () => {
    const p = carrying(make('Human', 'Fighter'), 25);
    expect(p.getMaxDexBonus()).toBe(3);
    expect(p.getSkillCheckPenalty()).toBe(3);
    /* Not an armor penalty: nothing to do with armor proficiency. */
    expect(p.getArmorCheckPenalty()).toBe(0);
  });

  test('a heavy load caps Dex at +1 and gives -6', () => {
    const p = carrying(make('Human', 'Fighter'), 45);
    expect(p.getMaxDexBonus()).toBe(1);
    expect(p.getSkillCheckPenalty()).toBe(6);
  });

  test('armor and load: the worse of each, never the sum', () => {
    /* Chainmail: max Dex +2, check penalty -5. A medium load: +3 and -3. */
    const p = wearing(carrying(make('Human', 'Fighter'), 25), 'chainmail');
    expect(p.getMaxDexBonus()).toBe(2);
    expect(p.getSkillCheckPenalty()).toBe(5);
  });

  test('a light load changes nothing', () => {
    const p = carrying(make('Human', 'Fighter'), 5);
    expect(p.getMaxDexBonus()).toBe(Infinity);
    expect(p.getSkillCheckPenalty()).toBe(0);
  });
});

describe('armor check penalty', () => {
  const chainmail = (opts = {}) => {
    const p = make('Human', 'Fighter');
    p.equipItem('armor', { name: 'Chainmail', link: 'items/Armor/chainmail', ...opts });
    return p;
  };

  test('chainmail is -5, masterwork -4, and +1 chainmail -4 too', () => {
    expect(chainmail().getSkillCheckPenalty()).toBe(5);
    expect(chainmail({ masterwork: true }).getSkillCheckPenalty()).toBe(4);
    expect(chainmail({ bonus: 1 }).getSkillCheckPenalty()).toBe(4);
  });

  test('a shield adds its own penalty to the armor', () => {
    const p = chainmail();
    p.equipItem('lh1', { name: 'Shield, heavy steel', link: 'items/Shield/shield-heavy-steel' });
    expect(p.getShieldCheckPenalty()).toBeGreaterThan(0);
    expect(p.getSkillCheckPenalty()).toBe(5 + p.getShieldCheckPenalty());
  });

  test('an edit on the item card wins over the data', () => {
    const p = chainmail({ overrides: { 'Armor Check Penalty': '-2', 'Maximum Dex Bonus': '+4' } });
    expect(p.getSkillCheckPenalty()).toBe(2);
    expect(p.getMaxDexBonus()).toBe(4);
  });
});
