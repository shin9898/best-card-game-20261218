// Lanternfall: the table itself. Screens (title, duel, end), the flow of a turn, mouse and keyboard, the card
// animations and effects. The rules live in rules.js, the painting in render.js and the sounds in audio.js.
//
// ?shot=title|play|win|loss&seed=N opens a screen straight away for the screenshots: it plays real duels with the
// game's own rules and opponent from that seed until it reaches the asked-for moment, then shows it with no animation
// in flight. Normal play reaches every one of those screens too.
(function () {
  'use strict';
  const LF = globalThis.LF;
  const R = LF.rules;
  const D = LF.render;
  const A = LF.audio;
  const { W, H, CARD_W, CARD_H, SERIF, SANS } = D;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusLine = document.getElementById('status');
  const params = new URLSearchParams(location.search);
  const SHOT = params.get('shot');
  const SHOT_SEED = Number(params.get('seed')) || 1;

  const FOE_NAME = 'Mirelle';
  const FOE_TITLE = 'Warden of the Ash Lantern';
  const FOE_NOISE = 0.12;
  const SMALL = 0.62;
  const POS = {
    playerDeck: { x: 64, y: 638 },
    playerDiscard: { x: 150, y: 638 },
    foeDeck: { x: 1216, y: 66 },
    foeDiscard: { x: 1130, y: 66 },
    foeVolley: { x: 500, y: 300 },
    playerVolley: { x: 780, y: 300 },
  };
  const BUTTONS = {
    play: { x: 1040, y: 640, w: 220, h: 62, label: 'Play volley', hint: 'Enter' },
    clear: { x: 1040, y: 712, w: 220, h: 42, label: 'Clear', hint: '' },
    again: { x: 470, y: 560, w: 160, h: 54, label: 'Duel again', hint: 'Enter' },
    title: { x: 650, y: 560, w: 160, h: 54, label: 'Title', hint: 'T' },
    start: { x: 540, y: 690, w: 200, h: 60, label: 'Light the lantern', hint: 'Enter or click' },
  };

  const app = {
    screen: 'title',
    game: null,
    aiRng: Math.random,
    phase: 'idle',
    selected: [],
    focus: 0,
    pending: null,
    table: [],
    sprites: new Map(),
    floaters: [],
    particles: [],
    shake: 0,
    flash: { player: 0, foe: 0 },
    timers: [],
    time: 0,
    nextDealAt: 0,
    mouse: { x: -1, y: -1 },
    banner: null,
    thought: '',
    instant: false,
    seed: 1,
  };

  // ---- timing ----

  function later(seconds, fn) {
    if (app.instant) fn();
    else app.timers.push({ at: app.time + seconds, fn });
  }

  function say(text) {
    if (statusLine) statusLine.textContent = text;
  }

  // ---- the flow of a duel ----

  function startGame(seed) {
    app.seed = seed;
    app.game = R.newGame(seed);
    app.aiRng = R.makeRng(seed * 7919 + 13);
    app.selected = [];
    app.pending = null;
    app.table = [];
    app.sprites.clear();
    app.floaters = [];
    app.particles = [];
    app.timers = [];
    app.banner = null;
    app.thought = FOE_NAME + ' watches you over her lantern.';
    app.screen = 'play';
    app.nextDealAt = app.time + 0.2;
    if (!app.instant) A.play('start');
    beginTurn();
  }

  function beginTurn() {
    const g = app.game;
    app.selected = [];
    app.focus = 0;
    if (g.leader === 'foe') {
      app.phase = 'foeLeading';
      app.thought = FOE_NAME + ' weighs her hand…';
      say('Turn ' + g.turn + ': ' + FOE_NAME + ' is choosing her lead.');
      later(1.0, foeLead);
    } else {
      app.phase = 'playerLead';
      say('Turn ' + g.turn + ': your lead. Choose one card, or two that share a suit or a value.');
    }
  }

  function foeLead() {
    const g = app.game;
    const lead = R.chooseLead(g, 'foe', FOE_NOISE, app.aiRng);
    app.pending = { leaderWho: 'foe', lead, answer: null };
    for (const card of lead) app.table.push({ card, who: 'foe', faceUp: true });
    app.phase = 'playerAnswer';
    app.thought = readFoe(lead, true);
    if (!app.instant) A.play('play');
    say(FOE_NAME + ' leads ' + R.volleyName(lead) + '. Choose your answer.');
  }

  function foeAnswer() {
    const g = app.game;
    const answer = R.chooseAnswer(g, 'foe', app.pending.lead, FOE_NOISE, app.aiRng);
    app.pending.answer = answer;
    const shown = answer.map((card) => ({ card, who: 'foe', faceUp: false }));
    app.table.push(...shown);
    if (!app.instant) A.play('play');
    later(0.45, () => {
      for (const t of shown) t.faceUp = true;
      if (!app.instant) A.play('flip');
      app.thought = readFoe(answer, false);
    });
    later(1.15, resolve);
  }

  /** What the table can read in Mirelle's play: the suits she chose and what they threaten. */
  function readFoe(cards, leading) {
    if (cards.length === 0) return FOE_NAME + ' has nothing to answer with.';
    const kind = R.volleyKind(cards);
    const suits = cards.map((c) => R.SUIT_INFO[c.suit]);
    const threat = suits.map((s) => s.effect).filter((v, i, a) => a.indexOf(v) === i).join(' and ');
    const beatenBy = cards.map((c) => R.SUITS.find((s) => R.BEATS[s] === c.suit)).map((s) => R.SUIT_INFO[s].name);
    if (leading) {
      return FOE_NAME + ' leads a ' + (kind === 'single' ? 'lone ' + suits[0].name : kind === 'chord' ? suits[0].name + ' Chord' : 'Twin') + ', threatening ' + threat + '. ' + beatenBy.filter((v, i, a) => a.indexOf(v) === i).join(' or ') + ' would have the Edge.';
    }
    return FOE_NAME + ' answers with ' + R.volleyName(cards) + '.';
  }

  function commit() {
    if (app.screen !== 'play') return;
    const g = app.game;
    const hand = g.players.player.hand;
    const sel = app.selected.slice();
    if (app.phase === 'playerLead') {
      if (!R.isLegal(hand, sel) || sel.length === 0) return;
      app.pending = { leaderWho: 'player', lead: sel, answer: null };
      for (const card of sel) app.table.push({ card, who: 'player', faceUp: true });
      app.selected = [];
      app.phase = 'foeAnswering';
      app.thought = FOE_NAME + ' studies your ' + R.volleyName(sel) + '…';
      if (!app.instant) A.play('play');
      later(0.85, foeAnswer);
    } else if (app.phase === 'playerAnswer') {
      if (!R.isLegal(hand, sel)) return;
      app.pending.answer = sel;
      for (const card of sel) app.table.push({ card, who: 'player', faceUp: true });
      app.selected = [];
      app.phase = 'reveal';
      if (!app.instant) A.play('play');
      later(0.7, resolve);
    }
  }

  function resolve() {
    const g = app.game;
    const p = app.pending;
    const event = R.resolveTurn(g, p.lead, p.answer);
    app.phase = 'resolved';
    app.lastEvent = event;
    const c = event.clash;
    const leadPower = c.lead.total;
    const answerPower = c.answer.total;
    if (c.winner === 'tie') {
      app.banner = { text: 'Sparks — a tie', sub: 'Both lanterns lose 1 Flame', color: '#ffe29a', t: 0 };
      if (!app.instant) A.play('spark');
      float('-1', meterPos('player'), '#ffb38a');
      float('-1', meterPos('foe'), '#ffb38a');
      burst(W / 2, 312, '#ffe29a', 30);
    } else {
      const youWon = event.winnerWho === 'player';
      const winPower = c.winner === 'lead' ? leadPower : answerPower;
      const losePower = c.winner === 'lead' ? answerPower : leadPower;
      const flare = c.effects.indexOf('sun') !== -1 ? ' + Flare ' + R.FLARE : '';
      app.banner = {
        text: youWon ? 'You win the clash' : FOE_NAME + ' wins the clash',
        sub: winPower + ' against ' + losePower + ': ' + c.margin + flare + ' = ' + c.damage + ' damage',
        color: youWon ? '#ffd27a' : '#ff9a7a',
        t: 0,
      };
      float('-' + c.damage, meterPos(event.loserWho), '#ff6a4a', 40);
      app.flash[event.loserWho] = 1;
      app.shake = Math.min(14, 4 + c.damage);
      const zone = event.winnerWho === 'player' ? POS.playerVolley : POS.foeVolley;
      for (const suit of c.effects) burst(zone.x, zone.y, R.SUIT_INFO[suit].color, 26);
      if (!app.instant) A.play('hit');
      for (const e of event.effects) {
        if (e.type === 'wax' && e.amount > 0) {
          float('+' + e.amount, meterPos(e.who, 46), '#9df0a8');
          if (!app.instant) later(0.25, () => A.play('heal'));
        }
        if (e.type === 'snare') float('Snared: ' + R.SUIT_INFO[e.card.suit].name + ' ' + e.card.value, e.who === 'player' ? { x: W / 2, y: 560 } : { x: W / 2, y: 150 }, '#8fe39a');
        if (e.type === 'swell' && e.amount > 0) float('Swell: +1 card', e.who === 'player' ? { x: W / 2, y: 585 } : { x: W / 2, y: 175 }, '#8fdcf0');
      }
    }
    say(g.log.slice(-3).join(' '));
    later(1.9, cleanup);
  }

  function cleanup() {
    app.table = [];
    app.pending = null;
    app.banner = null;
    if (app.game.winner) {
      app.phase = 'over';
      later(0.7, endGame);
    } else beginTurn();
  }

  function endGame() {
    app.screen = 'end';
    app.endT = 0;
    const won = app.game.winner === 'player';
    if (!app.instant) A.play(won ? 'win' : 'lose');
    if (won) for (let i = 0; i < 4; i += 1) burst(W / 2 + (i - 1.5) * 180, 250, ['#f2a93b', '#9b8cf0', '#5fbf6a', '#3fb6d9'][i], 40);
    say(won ? 'Victory! ' + FOE_NAME + "'s lantern is out. Press Enter to duel again." : 'Defeat. Your lantern is out. Press Enter to duel again.');
  }

  // ---- selection ----

  function toggle(card) {
    if (app.phase !== 'playerLead' && app.phase !== 'playerAnswer') return;
    const i = app.selected.indexOf(card);
    if (i !== -1) {
      app.selected.splice(i, 1);
      A.play('deselect');
      return;
    }
    if (app.selected.length >= 2) app.selected.shift();
    app.selected.push(card);
    A.play('select');
  }

  function canPartner(card) {
    if (app.selected.length !== 1 || app.selected[0] === card) return false;
    return R.volleyKind([app.selected[0], card]) !== null;
  }

  function playable() {
    if (!app.game) return false;
    const hand = app.game.players.player.hand;
    if (app.phase === 'playerLead') return app.selected.length > 0 && R.isLegal(hand, app.selected);
    if (app.phase === 'playerAnswer') return R.isLegal(hand, app.selected);
    return false;
  }

  // ---- effects ----

  function meterPos(who, dy) {
    return who === 'player' ? { x: 280, y: 708 + (dy || 0) } : { x: 280, y: 24 + (dy || 0) };
  }

  function float(text, at, color, size) {
    app.floaters.push({ text, x: at.x, y: at.y, color, size: size || 22, life: 1.6 });
  }

  function burst(x, y, color, n) {
    const rng = app.instant ? R.makeRng(Math.floor(x * 31 + y * 17 + n)) : Math.random;
    for (let i = 0; i < n; i += 1) {
      const a = rng() * Math.PI * 2;
      const v = 60 + rng() * 260;
      app.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.9 + rng() * 0.8, color, r: 2 + rng() * 3 });
    }
  }

  // ---- where every card sits ----

  function hashRot(id) {
    let h = 0;
    for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) | 0;
    return ((h % 100) / 100) * 0.18;
  }

  function layout() {
    const items = [];
    const g = app.game;
    if (!g) return items;
    const onTable = new Set(app.table.map((t) => t.card));
    for (const who of ['player', 'foe']) {
      const pile = g.players[who].discard;
      const at = who === 'player' ? POS.playerDiscard : POS.foeDiscard;
      pile.slice(-3).forEach((card, i) => {
        if (onTable.has(card)) return;
        items.push({ card, x: at.x, y: at.y, rot: hashRot(card.id), scale: SMALL, face: 1, z: 1 + i });
      });
    }
    const foeHand = g.players.foe.hand.filter((c) => !onTable.has(c));
    const fn = foeHand.length;
    foeHand.forEach((card, i) => {
      const off = i - (fn - 1) / 2;
      items.push({ card, x: W / 2 + off * 58, y: 74 + Math.abs(off) * 3, rot: off * 0.05, scale: SMALL, face: 0, z: 10 + i });
    });
    const byWho = { player: [], foe: [] };
    for (const t of app.table) byWho[t.who].push(t);
    for (const who of ['player', 'foe']) {
      const list = byWho[who];
      const at = who === 'player' ? POS.playerVolley : POS.foeVolley;
      list.forEach((t, i) => {
        const off = i - (list.length - 1) / 2;
        items.push({ card: t.card, x: at.x + off * (CARD_W + 10), y: at.y, rot: 0, scale: 1, face: t.faceUp ? 1 : 0, z: 50 + i, table: true });
      });
    }
    const hand = g.players.player.hand.filter((c) => !onTable.has(c));
    const n = hand.length;
    const spacing = Math.min(CARD_W + 12, 640 / Math.max(1, n - 1));
    const canAct = app.phase === 'playerLead' || app.phase === 'playerAnswer';
    hand.forEach((card, i) => {
      const off = i - (n - 1) / 2;
      const sel = app.selected.indexOf(card) !== -1;
      const hover = canAct && hitCard(card, true);
      const focus = canAct && app.focus === i && app.keyboard;
      const lift = sel ? 30 : hover || focus ? 12 : 0;
      items.push({ card, x: W / 2 + off * spacing, y: 690 + off * off * 2.2 - lift, rot: off * 0.035, scale: 1, face: 1, z: 100 + i, hand: true, index: i, sel, partner: canAct && canPartner(card), focus });
    });
    return items;
  }

  function deckPos(owner) {
    return owner === 'player' ? POS.playerDeck : POS.foeDeck;
  }

  function sync(items, dt) {
    const seen = new Set();
    for (const it of items) {
      seen.add(it.card.id);
      let s = app.sprites.get(it.card.id);
      if (!s) {
        const from = deckPos(it.card.owner);
        if (app.instant) s = { x: it.x, y: it.y, rot: it.rot, scale: it.scale, face: it.face, wait: 0 };
        else {
          s = { x: from.x, y: from.y, rot: 0, scale: SMALL, face: 0, wait: Math.max(0, app.nextDealAt - app.time) };
          app.nextDealAt = Math.max(app.nextDealAt, app.time) + 0.08;
        }
        app.sprites.set(it.card.id, s);
      }
      if (s.wait > 0) {
        s.wait -= dt;
        if (s.wait <= 0 && !app.instant) A.play('deal');
        continue;
      }
      const k = app.instant ? 1 : 1 - Math.pow(0.0006, dt);
      s.x += (it.x - s.x) * k;
      s.y += (it.y - s.y) * k;
      s.rot += (it.rot - s.rot) * k;
      s.scale += (it.scale - s.scale) * k;
      const fstep = app.instant ? 1 : dt * 3.2;
      if (s.face < it.face) s.face = Math.min(it.face, s.face + fstep);
      else if (s.face > it.face) s.face = Math.max(it.face, s.face - fstep);
    }
    for (const id of [...app.sprites.keys()]) if (!seen.has(id)) app.sprites.delete(id);
  }

  function hitCard(card, fromLayout) {
    const s = app.sprites.get(card.id);
    if (!s) return false;
    const m = app.mouse;
    const inside = Math.abs(m.x - s.x) < (CARD_W * s.scale) / 2 && m.y > s.y - (CARD_H * s.scale) / 2 - (fromLayout ? 12 : 0) && m.y < s.y + (CARD_H * s.scale) / 2;
    if (!inside) return false;
    // Only the topmost card under the pointer counts: the next card in the hand overlaps this one's right edge.
    const hand = app.game.players.player.hand;
    const i = hand.indexOf(card);
    const next = hand[i + 1];
    if (next) {
      const ns = app.sprites.get(next.id);
      if (ns && Math.abs(m.x - ns.x) < (CARD_W * ns.scale) / 2 && m.y > ns.y - (CARD_H * ns.scale) / 2 - (fromLayout ? 12 : 0)) return false;
    }
    return true;
  }

  // ---- drawing ----

  function drawCard(it, s) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    const flip = Math.cos(s.face * Math.PI);
    ctx.scale(s.scale * Math.max(0.02, Math.abs(flip)), s.scale);
    ctx.translate(-CARD_W / 2, -CARD_H / 2);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = it.sel ? 22 : 10;
    ctx.shadowOffsetY = it.sel ? 10 : 4;
    D.roundRect(ctx, 0, 0, CARD_W, CARD_H, 10);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    if (flip < 0) D.cardFace(ctx, it.card);
    else D.cardBack(ctx, it.card.owner);
    if (it.sel || it.partner || it.focus) {
      D.roundRect(ctx, -3, -3, CARD_W + 6, CARD_H + 6, 12);
      ctx.lineWidth = it.sel ? 4 : 2.5;
      ctx.strokeStyle = it.sel ? '#ffe066' : it.partner ? 'rgba(255, 224, 102, 0.55)' : 'rgba(255, 255, 255, 0.6)';
      ctx.stroke();
    }
    ctx.restore();
    if (it.hand) {
      ctx.save();
      ctx.fillStyle = it.sel ? '#ffe066' : '#cbbf9f';
      ctx.font = 'bold 13px ' + SANS;
      ctx.textAlign = 'center';
      ctx.fillText(String(it.index + 1), s.x, s.y - CARD_H / 2 - 8);
      ctx.restore();
    }
  }

  function drawPile(who) {
    const g = app.game;
    const side = g.players[who];
    const at = deckPos(who);
    const count = side.deck.length;
    ctx.save();
    for (let i = Math.min(4, Math.ceil(count / 6)) - 1; i >= 0; i -= 1) {
      ctx.save();
      ctx.translate(at.x - i * 1.5, at.y - i * 1.5);
      ctx.scale(SMALL, SMALL);
      ctx.translate(-CARD_W / 2, -CARD_H / 2);
      D.cardBack(ctx, who);
      ctx.restore();
    }
    if (count === 0) {
      D.roundRect(ctx, at.x - (CARD_W * SMALL) / 2, at.y - (CARD_H * SMALL) / 2, CARD_W * SMALL, CARD_H * SMALL, 8);
      ctx.strokeStyle = '#d9a74a55';
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#e8dcc0';
    ctx.font = '12px ' + SANS;
    ctx.textAlign = 'center';
    const below = who === 'player' ? at.y - 58 : at.y + 62;
    ctx.fillText('Deck ' + count, at.x, below);
    const dp = who === 'player' ? POS.playerDiscard : POS.foeDiscard;
    if (side.discard.length === 0) {
      D.roundRect(ctx, dp.x - (CARD_W * SMALL) / 2, dp.y - (CARD_H * SMALL) / 2, CARD_W * SMALL, CARD_H * SMALL, 8);
      ctx.strokeStyle = '#d9a74a40';
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillText('Ash ' + side.discard.length, dp.x, below);
    ctx.restore();
  }

  function drawLog() {
    const g = app.game;
    D.panel(ctx, 20, 116, 300, 446, 'Chronicle  ·  turn ' + Math.min(g.turn, R.MAX_TURNS));
    ctx.save();
    ctx.font = '13px ' + SANS;
    ctx.textAlign = 'left';
    const lines = [];
    for (const entry of g.log.slice(-12)) for (const l of D.wrap(ctx, entry, 270)) lines.push({ l, entry });
    const shown = lines.slice(-22);
    let y = 150;
    shown.forEach((row, i) => {
      const fresh = i >= shown.length - 4;
      ctx.fillStyle = /^You|you win|You win/.test(row.entry) ? (fresh ? '#ffe2a0' : '#bfb08a') : fresh ? '#f2d0c4' : '#a99a90';
      ctx.fillText(row.l, 34, y);
      y += 18;
    });
    ctx.restore();
  }

  function drawPowers() {
    const p = app.pending;
    if (!p) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px ' + SANS;
    ctx.fillStyle = '#d9a74a';
    ctx.fillText(FOE_NAME.toUpperCase() + (p.leaderWho === 'foe' ? ' LEADS' : ' ANSWERS'), POS.foeVolley.x, POS.foeVolley.y - CARD_H / 2 - 14);
    ctx.fillText(p.leaderWho === 'player' ? 'YOU LEAD' : 'YOUR ANSWER', POS.playerVolley.x, POS.playerVolley.y - CARD_H / 2 - 14);
    ctx.font = 'bold 40px ' + SERIF;
    ctx.fillStyle = '#ffe2a0';
    ctx.fillText('vs', W / 2, POS.foeVolley.y + 12);
    const foeCards = p.leaderWho === 'foe' ? p.lead : p.answer;
    const playerCards = p.leaderWho === 'player' ? p.lead : p.answer;
    const revealed = app.table.every((t) => t.faceUp);
    const show = (cards, againstCards, at) => {
      if (!cards || cards.length === 0 || !revealed) return;
      const pw = R.power(cards, againstCards || []);
      ctx.font = 'bold 26px ' + SERIF;
      ctx.fillStyle = '#fff3d6';
      ctx.fillText('Power ' + pw.total, at.x, at.y + CARD_H / 2 + 32);
      const parts = [String(pw.base)];
      if (pw.twin) parts.push('Twin ' + pw.twin);
      if (pw.edge) parts.push('Edge ' + pw.edge);
      ctx.font = '12px ' + SANS;
      ctx.fillStyle = '#cfc4ad';
      ctx.fillText(parts.join(' + '), at.x, at.y + CARD_H / 2 + 50);
    };
    show(foeCards, playerCards, POS.foeVolley);
    show(playerCards, foeCards, POS.playerVolley);
    ctx.restore();
  }

  function drawPrompt() {
    const g = app.game;
    const hand = g.players.player.hand;
    let title = '';
    let detail = '';
    let color = '#ffe2a0';
    if (app.phase === 'playerLead') {
      title = 'Your lead';
      detail = 'Pick 1 card, or 2 sharing a suit (Chord) or a value (Twin).';
      if (app.selected.length === 2 && !R.volleyKind(app.selected)) {
        detail = 'Those two share neither a suit nor a value.';
        color = '#ff9a7a';
      } else if (app.selected.length > 0) {
        const pw = R.power(app.selected, []);
        detail = R.volleyName(app.selected) + ': power ' + pw.total + ' before Edge. ' + FOE_NAME + ' answers next.';
      }
    } else if (app.phase === 'playerAnswer') {
      title = 'Answer ' + FOE_NAME;
      detail = 'Beat her power, or spend little and take the hit.';
      if (app.selected.length === 2 && !R.volleyKind(app.selected)) {
        detail = 'Those two share neither a suit nor a value.';
        color = '#ff9a7a';
      } else if (app.selected.length > 0 || hand.length === 0) {
        const c = R.clash(app.pending.lead, app.selected);
        const effects = c.effects.map((s) => R.SUIT_INFO[s].effect).join(', ');
        if (c.winner === 'answer') detail = 'You win by ' + c.margin + ' → deal ' + c.damage + (effects ? ' · ' + effects : '');
        else if (c.winner === 'lead') {
          detail = 'You lose by ' + c.margin + ' → take ' + c.damage + (effects ? ' · her ' + effects : '');
          color = '#ff9a7a';
        } else detail = 'A tie → both lose 1 Flame';
      }
    } else if (app.phase === 'foeLeading' || app.phase === 'foeAnswering' || app.phase === 'reveal') {
      title = FOE_NAME + "'s move";
      detail = '';
    }
    if (!title && !app.banner) return;
    ctx.save();
    ctx.textAlign = 'center';
    if (app.banner) {
      const b = app.banner;
      const a = Math.min(1, b.t * 4);
      ctx.globalAlpha = a;
      D.roundRect(ctx, W / 2 - 290, 452, 580, 74, 14);
      ctx.fillStyle = 'rgba(8, 10, 14, 0.82)';
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.font = 'bold 28px ' + SERIF;
      ctx.fillText(b.text, W / 2, 484);
      ctx.fillStyle = '#e8dcc0';
      ctx.font = '15px ' + SANS;
      ctx.fillText(b.sub, W / 2, 508);
    } else {
      ctx.fillStyle = '#ffe2a0';
      ctx.font = 'bold 22px ' + SERIF;
      ctx.fillText(title, W / 2, 478);
      ctx.fillStyle = color;
      ctx.font = '15px ' + SANS;
      ctx.fillText(detail, W / 2, 502);
    }
    ctx.restore();
  }

  function drawSidebar() {
    D.wheel(ctx, 960, 116, 300, 290, app.pending ? app.table.filter((t) => t.faceUp).map((t) => t.card.suit) : null);
    D.panel(ctx, 960, 418, 300, 144, FOE_NAME + "'s tell");
    ctx.save();
    ctx.font = '13px ' + SANS;
    ctx.fillStyle = '#e8d2c8';
    ctx.textAlign = 'left';
    let y = 448;
    for (const l of D.wrap(ctx, app.thought, 270).slice(0, 4)) {
      ctx.fillText(l, 974, y);
      y += 18;
    }
    ctx.fillStyle = '#8f8572';
    ctx.font = '11px ' + SANS;
    ctx.fillText('1–8 pick · ←→↑ pick · Enter play · Esc clear · M ' + (A.isMuted() ? 'unmute' : 'mute'), 974, 550);
    ctx.restore();
  }

  function drawTable(dt) {
    const g = app.game;
    ctx.save();
    if (app.shake > 0) ctx.translate((Math.random() - 0.5) * app.shake, (Math.random() - 0.5) * app.shake);
    D.background(ctx, app.time);
    D.flameMeter(ctx, 20, 20, FOE_NAME, FOE_TITLE + ' · ' + g.players.foe.hand.length + ' cards', g.players.foe.flame, R.START_FLAME, app.flash.foe);
    D.flameMeter(ctx, 20, 704, 'You', 'Keeper of the Blue Lantern · ' + g.players.player.hand.length + ' cards', g.players.player.flame, R.START_FLAME, app.flash.player);
    drawLog();
    drawSidebar();
    drawPile('player');
    drawPile('foe');
    if (app.pending) {
      // The clash zone's two wells.
      for (const at of [POS.foeVolley, POS.playerVolley]) {
        D.roundRect(ctx, at.x - 124, at.y - CARD_H / 2 - 8, 248, CARD_H + 16, 14);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.fill();
      }
    } else {
      ctx.save();
      ctx.globalAlpha = 0.5;
      D.lantern(ctx, W / 2, 300, 1.6, 0.6 + 0.2 * Math.sin(app.time * 3));
      ctx.restore();
    }
    const items = layout();
    sync(items, dt);
    items.sort((a, b) => a.z - b.z);
    for (const it of items) drawCard(it, app.sprites.get(it.card.id));
    // Cards still waiting on the deck to be dealt are drawn by the deck pile itself.
    drawPowers();
    drawPrompt();
    BUTTONS.play.disabled = !playable();
    BUTTONS.play.label = app.phase === 'playerAnswer' && app.selected.length === 0 && g.players.player.hand.length === 0 ? 'Pass' : app.phase === 'playerAnswer' ? 'Answer' : 'Play volley';
    BUTTONS.clear.disabled = app.selected.length === 0;
    D.button(ctx, BUTTONS.play, inButton(BUTTONS.play));
    D.button(ctx, BUTTONS.clear, inButton(BUTTONS.clear));
    ctx.restore();
  }

  function drawFx(dt) {
    ctx.save();
    for (const p of app.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    app.particles = app.particles.filter((p) => p.life > 0);
    ctx.textAlign = 'center';
    for (const f of app.floaters) {
      f.life -= dt;
      f.y -= 26 * dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.font = 'bold ' + f.size + 'px ' + SERIF;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    app.floaters = app.floaters.filter((f) => f.life > 0);
    ctx.restore();
  }

  function drawTitle() {
    D.background(ctx, app.time);
    ctx.save();
    const glow = ctx.createRadialGradient(W / 2, 170, 10, W / 2, 170, 300);
    glow.addColorStop(0, 'rgba(255, 180, 80, 0.35)');
    glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 480);
    D.lantern(ctx, W / 2, 96, 1.5, 0.9 + 0.1 * Math.sin(app.time * 4));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd98a';
    ctx.shadowColor = 'rgba(255, 150, 40, 0.8)';
    ctx.shadowBlur = 24;
    ctx.font = 'bold 92px ' + SERIF;
    ctx.fillText('LANTERNFALL', W / 2, 232);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8dcc0';
    ctx.font = 'italic 24px ' + SERIF;
    ctx.fillText('a duel of four lights', W / 2, 270);
    ctx.restore();

    // A fan of the four suits.
    const sample = [
      { id: 't-sun', owner: 'player', suit: 'sun', value: 8 },
      { id: 't-moon', owner: 'player', suit: 'moon', value: 5 },
      { id: 't-thorn', owner: 'player', suit: 'thorn', value: 3 },
      { id: 't-tide', owner: 'player', suit: 'tide', value: 6 },
    ];
    sample.forEach((card, i) => {
      const off = i - 1.5;
      ctx.save();
      ctx.translate(W / 2 + off * 104, 420 + Math.abs(off) * 10 + Math.sin(app.time * 1.6 + i) * 4);
      ctx.rotate(off * 0.12);
      ctx.translate(-CARD_W / 2, -CARD_H / 2);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 8;
      D.roundRect(ctx, 0, 0, CARD_W, CARD_H, 10);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      D.cardFace(ctx, card);
      ctx.restore();
    });

    D.panel(ctx, 40, 306, 330, 230, 'How to duel');
    D.panel(ctx, 910, 306, 330, 230, 'Your rival');
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = '13px ' + SANS;
    ctx.fillStyle = '#e8dcc0';
    const rules = [
      'Each turn the leader lays a volley face up: one card, a Chord (2 of a suit) or a Twin (2 of a value, +2).',
      'The other keeper answers. Higher power wins and burns the difference off the loser’s Flame.',
      'Suits on the wheel give +3 Edge. Winning fires your suits: Sun +2 dmg, Moon heal, Thorn snare, Tide draw.',
      'Draw 1 a turn. Put out a 30-Flame lantern to win.',
    ];
    let y = 340;
    for (const r of rules) {
      for (const l of D.wrap(ctx, r, 300)) {
        ctx.fillText(l, 56, y);
        y += 17;
      }
      y += 6;
    }
    y = 340;
    const rival = [
      FOE_NAME + ', ' + FOE_TITLE + '.',
      'She reads the cards you have not played yet and answers to win cheaply. When she leads, her suits tell you what she fears.',
      'Spend big to stop a lethal blow, or spend a single low card and save your Chords for later.',
    ];
    for (const r of rival) {
      for (const l of D.wrap(ctx, r, 300)) {
        ctx.fillText(l, 926, y);
        y += 17;
      }
      y += 6;
    }
    ctx.restore();
    D.button(ctx, BUTTONS.start, inButton(BUTTONS.start));
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8f8572';
    ctx.font = '12px ' + SANS;
    ctx.fillText('Mouse: click cards, then Play.  Keyboard: 1–8 or arrows to pick, Enter to play, Esc to clear, M to mute.', W / 2, 776);
    ctx.restore();
  }

  function drawEnd(dt) {
    app.endT = (app.endT || 0) + dt;
    const won = app.game.winner === 'player';
    ctx.save();
    ctx.fillStyle = won ? 'rgba(20, 12, 4, 0.62)' : 'rgba(4, 6, 10, 0.72)';
    ctx.fillRect(0, 0, W, H);
    if (won) {
      // Turning rays of light behind the panel.
      ctx.save();
      ctx.translate(W / 2, 330);
      ctx.rotate(app.time * 0.15);
      for (let i = 0; i < 16; i += 1) {
        ctx.rotate((Math.PI * 2) / 16);
        ctx.fillStyle = 'rgba(255, 200, 100, 0.08)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-60, -700);
        ctx.lineTo(60, -700);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      if (!app.instant && Math.random() < dt * 6) burst(200 + Math.random() * 880, 120 + Math.random() * 200, ['#f2a93b', '#9b8cf0', '#5fbf6a', '#3fb6d9'][Math.floor(Math.random() * 4)], 18);
    } else {
      for (let i = 0; i < 40; i += 1) {
        const x = (i * 211) % W;
        const y = (i * 97 + app.time * (20 + (i % 5) * 6)) % H;
        ctx.fillStyle = 'rgba(160, 160, 170, 0.25)';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    D.roundRect(ctx, W / 2 - 330, 140, 660, 500, 20);
    ctx.fillStyle = won ? 'rgba(40, 26, 10, 0.94)' : 'rgba(18, 20, 26, 0.94)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = won ? '#ffd27a' : '#6b7180';
    ctx.stroke();
    D.lantern(ctx, W / 2, 214, 1.3, won ? 1 : 0);
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px ' + SERIF;
    ctx.fillStyle = won ? '#ffd98a' : '#c3c8d4';
    if (won) {
      ctx.shadowColor = 'rgba(255, 160, 40, 0.9)';
      ctx.shadowBlur = 26;
    }
    ctx.fillText(won ? 'VICTORY' : 'DEFEAT', W / 2, 330);
    ctx.shadowBlur = 0;
    ctx.font = 'italic 22px ' + SERIF;
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(won ? FOE_NAME + '’s lantern gutters out. Yours still burns.' : 'Your lantern goes dark. ' + FOE_NAME + ' keeps the night.', W / 2, 368);
    const g = app.game;
    const st = g.stats;
    const rows = [
      ['Your Flame', String(g.players.player.flame) + ' / ' + R.START_FLAME],
      [FOE_NAME + '’s Flame', String(g.players.foe.flame) + ' / ' + R.START_FLAME],
      ['Turns', String(st.turns)],
      ['Clashes won', String(st.wins)],
      ['Damage dealt / taken', st.dealt + ' / ' + st.taken],
      ['Best blow', st.best ? st.best + '  (' + st.bestName + ')' : '—'],
    ];
    ctx.font = '16px ' + SANS;
    rows.forEach((row, i) => {
      const y = 408 + i * 24;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#b9ad94';
      ctx.fillText(row[0], W / 2 - 14, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff3d6';
      ctx.fillText(row[1], W / 2 + 14, y);
    });
    ctx.restore();
    D.button(ctx, BUTTONS.again, inButton(BUTTONS.again));
    D.button(ctx, BUTTONS.title, inButton(BUTTONS.title));
  }

  // ---- the loop ----

  let scale = 1;
  let ox = 0;
  let oy = 0;
  let last = 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    scale = Math.min(cw / W, ch / H);
    ox = (cw - W * scale) / 2;
    oy = (ch - H * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  }

  function frame(now) {
    const dt = app.instant ? 0 : Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    if (!app.instant) app.time += dt;
    const due = app.timers.filter((t) => t.at <= app.time);
    app.timers = app.timers.filter((t) => t.at > app.time);
    for (const t of due) t.fn();
    app.shake = Math.max(0, app.shake - dt * 30);
    app.flash.player = Math.max(0, app.flash.player - dt * 1.5);
    app.flash.foe = Math.max(0, app.flash.foe - dt * 1.5);
    if (app.banner) app.banner.t += dt;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05080a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    if (app.screen === 'title') drawTitle();
    else {
      drawTable(dt);
      if (app.screen === 'end') drawEnd(dt);
    }
    drawFx(dt);
    if (!app.instant) requestAnimationFrame(frame);
  }

  // ---- input ----

  function toBoard(e) {
    return { x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale };
  }

  function inButton(b) {
    const m = app.mouse;
    return !b.disabled && m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  }

  canvas.addEventListener('mousemove', (e) => {
    app.mouse = toBoard(e);
    app.keyboard = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    A.unlock();
    app.mouse = toBoard(e);
    if (app.screen === 'title') {
      startGame(Date.now() % 100000);
      return;
    }
    if (app.screen === 'end') {
      if (inButton(BUTTONS.again)) startGame(Date.now() % 100000);
      else if (inButton(BUTTONS.title)) app.screen = 'title';
      return;
    }
    if (inButton(BUTTONS.play)) return commit();
    if (inButton(BUTTONS.clear)) {
      app.selected = [];
      return;
    }
    const hand = app.game.players.player.hand;
    for (let i = hand.length - 1; i >= 0; i -= 1) {
      if (hitCard(hand[i], false)) {
        toggle(hand[i]);
        app.focus = i;
        return;
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    A.unlock();
    const key = e.key;
    if (key === 'm' || key === 'M') {
      A.toggleMute();
      return;
    }
    if (app.screen === 'title') {
      if (key === 'Enter' || key === ' ') {
        e.preventDefault();
        startGame(Date.now() % 100000);
      }
      return;
    }
    if (app.screen === 'end') {
      if (key === 'Enter' || key === ' ') {
        e.preventDefault();
        startGame(Date.now() % 100000);
      } else if (key === 't' || key === 'T' || key === 'Escape') app.screen = 'title';
      return;
    }
    const hand = app.game.players.player.hand.filter((c) => !app.table.some((t) => t.card === c));
    if (/^[1-8]$/.test(key)) {
      const card = hand[Number(key) - 1];
      if (card) {
        toggle(card);
        app.focus = Number(key) - 1;
      }
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      e.preventDefault();
      app.keyboard = true;
      app.focus = Math.max(0, Math.min(hand.length - 1, app.focus + (key === 'ArrowLeft' ? -1 : 1)));
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      e.preventDefault();
      app.keyboard = true;
      if (hand[app.focus]) toggle(hand[app.focus]);
    } else if (key === 'Enter' || key === ' ') {
      e.preventDefault();
      commit();
    } else if (key === 'Escape' || key === 'Backspace') {
      app.selected = [];
    }
  });

  window.addEventListener('resize', resize);

  // ---- screenshot scenes ----

  /** Plays a whole duel with the game's own opponent on both sides; `playerNoise` makes the player's side careless. */
  function simulate(seed, playerNoise) {
    const g = R.newGame(seed);
    const rng = R.makeRng(seed * 7919 + 13);
    const moves = [];
    while (!g.winner) {
      const lw = g.leader;
      const aw = R.other(lw);
      const noise = (w) => (w === 'player' ? playerNoise : FOE_NOISE);
      const lead = R.chooseLead(g, lw, noise(lw), rng);
      const answer = R.chooseAnswer(g, aw, lead, noise(aw), rng);
      moves.push({ leader: lw, lead: lead.map((c) => c.id), answer: answer.map((c) => c.id) });
      R.resolveTurn(g, lead, answer);
    }
    return { winner: g.winner, moves };
  }

  /** Replays the first `upto` moves of a simulated duel on the live table, with no animation. */
  function replay(seed, moves, upto) {
    startGame(seed);
    const g = app.game;
    const find = (who, ids) => ids.map((id) => g.players[who].hand.find((c) => c.id === id));
    for (let i = 0; i < upto; i += 1) {
      const m = moves[i];
      const answerWho = R.other(m.leader);
      R.resolveTurn(g, find(m.leader, m.lead), find(answerWho, m.answer));
    }
    return find;
  }

  function shotScene(kind) {
    app.instant = true;
    app.time = 3.2;
    if (kind === 'title') {
      app.screen = 'title';
      return;
    }
    if (kind === 'play') {
      // A turn in the middle of a duel where Mirelle leads and you are choosing a Chord or Twin to answer with.
      for (let seed = SHOT_SEED; seed < SHOT_SEED + 400; seed += 1) {
        const sim = simulate(seed, 0);
        for (let t = 3; t < sim.moves.length - 1; t += 1) {
          if (sim.moves[t].leader !== 'foe' || sim.moves[t].answer.length !== 2) continue;
          replay(seed, sim.moves, t);
          const g = app.game;
          if (g.leader !== 'foe') continue;
          app.timers = [];
          foeLead();
          const lead = app.pending.lead;
          const answer = R.chooseAnswer(g, 'player', lead, 0, R.makeRng(1));
          if (answer.length !== 2) continue;
          app.selected = answer;
          app.focus = g.players.player.hand.indexOf(answer[0]);
          app.thought = readFoe(lead, true);
          return;
        }
      }
      return;
    }
    // win or loss: the last clash of a duel that ends the asked-for way, then the end screen over it.
    const want = kind === 'win' ? 'player' : 'foe';
    for (let seed = SHOT_SEED; seed < SHOT_SEED + 400; seed += 1) {
      const sim = simulate(seed, want === 'player' ? 0 : 0.85);
      if (sim.winner !== want || sim.moves.length < 6) continue;
      const lastMove = sim.moves[sim.moves.length - 1];
      const find = replay(seed, sim.moves, sim.moves.length - 1);
      const lead = find(lastMove.leader, lastMove.lead);
      const answer = find(R.other(lastMove.leader), lastMove.answer);
      app.timers = [];
      app.pending = { leaderWho: lastMove.leader, lead, answer };
      for (const card of lead) app.table.push({ card, who: lastMove.leader, faceUp: true });
      for (const card of answer) app.table.push({ card, who: R.other(lastMove.leader), faceUp: true });
      // Resolve, but keep the final clash on the table under the end screen.
      const keep = app.table.slice();
      const keepPending = app.pending;
      app.instant = false;
      resolve();
      app.timers = [];
      app.table = keep;
      app.pending = keepPending;
      app.instant = true;
      app.banner = null;
      app.floaters = [];
      endGame();
      app.particles = [];
      if (want === 'player') for (let i = 0; i < 4; i += 1) burst(W / 2 + (i - 1.5) * 200, 190, ['#f2a93b', '#9b8cf0', '#5fbf6a', '#3fb6d9'][i], 30);
      for (const p of app.particles) {
        p.x += p.vx * 0.35;
        p.y += p.vy * 0.35;
      }
      return;
    }
  }

  resize();
  if (SHOT) {
    shotScene(SHOT);
    // Two passes: the first lays every card in place, the second paints them settled.
    frame(0);
    frame(0);
  } else requestAnimationFrame(frame);
})();
