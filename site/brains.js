// Picking from these four questions writes the code for you. The code can then be changed to anything.
export const ASK = {
  aim: ['Go after', [['near', 'whoever is closest'], ['weak', 'the weakest one'], ['grudge', 'whoever hit me'], ['top', 'whoever has most kills'], ['easy', 'anyone I can hit']]],
  move: ['And then', [['chase', 'charge at them'], ['dance', 'circle around them'], ['snipe', 'keep my distance'], ['flee', 'run and shoot back'], ['still', 'stand my ground']]],
  hurt: ['When I am hurt', [['heart', 'find a heart'], ['run', 'run away'], ['mine', 'drop mines'], ['rage', 'fight harder']]],
  idle: ['When it is quiet', [['roam', 'wander about'], ['middle', 'hold the middle'], ['hide', 'hide by a wall'], ['heart', 'collect hearts']]],
};
const AIM = {
  near: 'seen.tanks[0]', weak: '[...seen.tanks].sort((a, b) => a.hp - b.hp)[0]', grudge: 'seen.tanks.find(t => t.name === me.hitBy) || seen.tanks[0]',
  top: '[...seen.tanks].sort((a, b) => b.kills - a.kills)[0]', easy: 'seen.tanks.find(t => t.clear) || seen.tanks[0]',
};
const IDLE = { roam: 'wander(); wander()', middle: 'driveTo(seen.middle); driveTo(seen.middle)', hide: 'hide(); hide()', heart: 'const heart = seen.hearts[0] || seen.middle\n    driveTo(heart); driveTo(heart)' };
const MOVE = { chase: 'driveTo(foe); driveTo(foe)', dance: 'driveRound(foe); driveRound(foe)', snipe: 'if (foe.distance < 6) driveFrom(foe)\n  else driveTo(foe)', flee: 'driveFrom(foe); driveFrom(foe)', still: 'wait()' };
export function write(b, line = '') {
  const hurt = { heart: '\n  if (hurt && seen.hearts[0]) {\n    driveTo(seen.hearts[0]); driveTo(seen.hearts[0])\n    return\n  }', run: '\n  if (hurt) {\n    driveFrom(foe); driveFrom(foe)\n    return\n  }', mine: '\n  if (hurt && me.mines) mine()', rage: "\n  if (hurt) {\n    glow('#ff2200')\n    driveTo(foe); driveTo(foe)\n    return\n  }" }[b.hurt];
  return `function turn(me, seen) {
  if (!seen.safe) { driveTo(seen.middle); driveTo(seen.middle) }

  const foe = ${AIM[b.aim]}
  if (!foe) {
    ${IDLE[b.idle]}
    return
  }
${line ? `  if (me.kills > kills) say('${line}')\n  kills = me.kills\n` : ''}
  const hurt = me.hp < me.max * 0.4
  if (foe.clear) fireAt(foe)${hurt}
  ${MOVE[b.move]}
}${line ? '\nlet kills = 0' : ''}`;
}
