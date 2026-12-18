// Lanternfall: the rules of the duel and the opponent's mind, with no drawing in them.
// Two lantern-keepers each hold a deck of 32 cards: four suits (Sun, Moon, Thorn, Tide) valued 1 to 8.
// Each turn the leader lays a volley face up (one card, a Chord of two cards of one suit, or a Twin of two
// cards of one value) and the other answers with a volley of their own. The stronger volley wins the clash,
// deals the difference as damage to the loser's Flame, and fires the effect of every suit in it.
// Loaded as a classic script; it only adds globalThis.LF.rules, so it also runs under Node for tests.
(function () {
  'use strict';
  const LF = (globalThis.LF = globalThis.LF || {});

  const SUITS = ['sun', 'moon', 'thorn', 'tide'];
  const SUIT_INFO = {
    sun: { name: 'Sun', effect: 'Flare', text: '+2 damage', color: '#f2a93b', deep: '#8a4b06' },
    moon: { name: 'Moon', effect: 'Wax', text: 'heal 2', color: '#9b8cf0', deep: '#3d2f8f' },
    thorn: { name: 'Thorn', effect: 'Snare', text: 'foe discards 1', color: '#5fbf6a', deep: '#1f5a2a' },
    tide: { name: 'Tide', effect: 'Swell', text: 'draw 1', color: '#3fb6d9', deep: '#0d4f6b' },
  };
  /** Each suit has the Edge over the next: Sun scorches Thorn, Thorn snags Tide, Tide drowns Moon, Moon eclipses Sun. */
  const BEATS = { sun: 'thorn', thorn: 'tide', tide: 'moon', moon: 'sun' };

  const START_FLAME = 30;
  const START_HAND = 6;
  const HAND_MAX = 8;
  const MAX_VALUE = 8;
  const MAX_TURNS = 40;
  const TWIN_BONUS = 2;
  const EDGE_BONUS = 3;
  const FLARE = 2;
  const WAX = 2;
  const REFILL = 3;

  /** A small seeded generator (mulberry32), so a seed always replays the same duel. */
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, rng) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const swap = list[i];
      list[i] = list[j];
      list[j] = swap;
    }
    return list;
  }

  function makeDeck(owner) {
    const cards = [];
    for (const suit of SUITS) {
      for (let value = 1; value <= MAX_VALUE; value += 1) cards.push({ id: owner + '-' + suit + '-' + value, owner, suit, value });
    }
    return cards;
  }

  function other(who) {
    return who === 'player' ? 'foe' : 'player';
  }

  function newGame(seed) {
    const rng = makeRng(seed);
    const state = {
      seed,
      rng,
      turn: 1,
      leader: 'player',
      winner: null,
      log: [],
      players: {
        player: { flame: START_FLAME, deck: shuffle(makeDeck('player'), rng), hand: [], discard: [] },
        foe: { flame: START_FLAME, deck: shuffle(makeDeck('foe'), rng), hand: [], discard: [] },
      },
      stats: { dealt: 0, taken: 0, best: 0, bestName: '', wins: 0, turns: 0 },
    };
    draw(state, 'player', START_HAND);
    draw(state, 'foe', START_HAND);
    state.log.push('The lanterns are lit. You lead first.');
    return state;
  }

  /** Draws up to n cards into who's hand, shuffling the discard back in when the deck runs dry. Returns the cards drawn. */
  function draw(state, who, n) {
    const side = state.players[who];
    const drawn = [];
    for (let i = 0; i < n && side.hand.length < HAND_MAX; i += 1) {
      if (side.deck.length === 0) {
        if (side.discard.length === 0) break;
        side.deck = shuffle(side.discard.splice(0), state.rng);
      }
      const card = side.deck.pop();
      side.hand.push(card);
      drawn.push(card);
    }
    sortHand(side.hand);
    return drawn;
  }

  function sortHand(hand) {
    hand.sort((a, b) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || a.value - b.value);
  }

  /** 'single', 'chord' (two of one suit), 'twin' (two of one value), or null when the cards are no volley. */
  function volleyKind(cards) {
    if (cards.length === 1) return 'single';
    if (cards.length !== 2) return null;
    if (cards[0].suit === cards[1].suit) return 'chord';
    if (cards[0].value === cards[1].value) return 'twin';
    return null;
  }

  function volleyName(cards) {
    const kind = volleyKind(cards);
    if (kind === 'single') return SUIT_INFO[cards[0].suit].name + ' ' + cards[0].value;
    if (kind === 'chord') return SUIT_INFO[cards[0].suit].name + ' Chord ' + cards[0].value + '+' + cards[1].value;
    if (kind === 'twin') return 'Twin ' + cards[0].value + 's (' + SUIT_INFO[cards[0].suit].name + ' & ' + SUIT_INFO[cards[1].suit].name + ')';
    return 'nothing';
  }

  function suitsOf(cards) {
    const seen = [];
    for (const card of cards) if (seen.indexOf(card.suit) === -1) seen.push(card.suit);
    return seen;
  }

  /** True when any suit in `mine` has the Edge over any suit in `theirs`. */
  function hasEdge(mine, theirs) {
    const a = suitsOf(mine);
    const b = suitsOf(theirs);
    return a.some((suit) => b.indexOf(BEATS[suit]) !== -1);
  }

  /** A volley's power against the other volley, with the parts that make it up. */
  function power(mine, theirs) {
    let total = 0;
    for (const card of mine) total += card.value;
    const twin = volleyKind(mine) === 'twin' ? TWIN_BONUS : 0;
    const edge = mine.length > 0 && theirs.length > 0 && hasEdge(mine, theirs) ? EDGE_BONUS : 0;
    return { base: total, twin, edge, total: total + twin + edge };
  }

  /**
   * The clash of a lead and an answer, without touching any state: the powers, who wins, the damage the winner
   * deals (the margin, plus Flare when the winner holds a Sun) and the suits whose effects fire.
   */
  function clash(lead, answer) {
    const lp = power(lead, answer);
    const ap = power(answer, lead);
    const result = { lead: lp, answer: ap, winner: 'tie', margin: 0, damage: 0, effects: [] };
    if (lp.total === ap.total) return result;
    result.winner = lp.total > ap.total ? 'lead' : 'answer';
    result.margin = Math.abs(lp.total - ap.total);
    result.effects = suitsOf(result.winner === 'lead' ? lead : answer);
    result.damage = result.margin + (result.effects.indexOf('sun') !== -1 ? FLARE : 0);
    return result;
  }

  /** Every legal volley in a hand: each card alone, each Chord and each Twin. An empty hand can only pass. */
  function enumerateVolleys(hand) {
    if (hand.length === 0) return [[]];
    const out = hand.map((card) => [card]);
    for (let i = 0; i < hand.length; i += 1) {
      for (let j = i + 1; j < hand.length; j += 1) {
        if (volleyKind([hand[i], hand[j]])) out.push([hand[i], hand[j]]);
      }
    }
    return out;
  }

  function isLegal(hand, cards) {
    if (cards.length === 0) return hand.length === 0;
    if (!volleyKind(cards)) return false;
    return cards.every((card) => hand.indexOf(card) !== -1);
  }

  /**
   * Plays one turn: the leader's `lead` against the other side's `answer`. Moves the cards to the discards, deals
   * damage, fires the winner's suit effects, draws, passes the lead and checks for the end. Returns what happened,
   * for the table to animate.
   */
  function resolveTurn(state, lead, answer) {
    const leaderWho = state.leader;
    const answerWho = other(leaderWho);
    const L = state.players[leaderWho];
    const A = state.players[answerWho];
    if (!isLegal(L.hand, lead)) throw new Error('illegal lead');
    if (!isLegal(A.hand, answer)) throw new Error('illegal answer');
    for (const card of lead) L.hand.splice(L.hand.indexOf(card), 1);
    for (const card of answer) A.hand.splice(A.hand.indexOf(card), 1);
    L.discard.push(...lead);
    A.discard.push(...answer);

    const c = clash(lead, answer);
    const event = { turn: state.turn, leaderWho, answerWho, lead, answer, clash: c, winnerWho: null, loserWho: null, effects: [], drawn: { player: [], foe: [] }, snared: null };
    const lines = [];
    // "You lead" but "Mirelle leads": a subject and its verb, for the log.
    const says = (w, verb) => (w === 'player' ? 'you ' + verb : 'Mirelle ' + verb + 's');
    const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
    lines.push(cap(says(leaderWho, 'lead')) + ' ' + volleyName(lead) + '; ' + says(answerWho, 'answer') + ' ' + (answer.length ? volleyName(answer) : 'with nothing') + '.');

    if (c.winner === 'tie') {
      // A tie scorches both lanterns a little, never to nothing.
      for (const w of ['player', 'foe']) state.players[w].flame = Math.max(1, state.players[w].flame - 1);
      lines.push('Sparks fly: a tie. Both lose 1 Flame.');
      event.effects.push({ type: 'spark' });
    } else {
      const winnerWho = c.winner === 'lead' ? leaderWho : answerWho;
      const loserWho = other(winnerWho);
      const W = state.players[winnerWho];
      const Lo = state.players[loserWho];
      event.winnerWho = winnerWho;
      event.loserWho = loserWho;
      Lo.flame = Math.max(0, Lo.flame - c.damage);
      lines.push(cap(says(winnerWho, 'win')) + ' by ' + c.margin + ' and ' + (winnerWho === 'player' ? 'deal ' : 'deals ') + c.damage + '.');
      if (winnerWho === 'player') {
        state.stats.dealt += c.damage;
        state.stats.wins += 1;
        if (c.damage > state.stats.best) {
          state.stats.best = c.damage;
          state.stats.bestName = volleyName(c.winner === 'lead' ? lead : answer);
        }
      } else state.stats.taken += c.damage;
      for (const suit of c.effects) {
        if (suit === 'sun') event.effects.push({ type: 'flare', who: winnerWho, amount: FLARE });
        if (suit === 'moon') {
          const before = W.flame;
          W.flame = Math.min(START_FLAME, W.flame + WAX);
          event.effects.push({ type: 'wax', who: winnerWho, amount: W.flame - before });
          if (Lo.flame > 0 && W.flame > before) lines.push('Wax: ' + says(winnerWho, 'heal') + ' ' + (W.flame - before) + '.');
        }
        if (suit === 'thorn' && Lo.hand.length > 0) {
          const lost = Lo.hand.splice(Math.floor(state.rng() * Lo.hand.length), 1)[0];
          Lo.discard.push(lost);
          event.snared = lost;
          event.effects.push({ type: 'snare', who: loserWho, card: lost });
          lines.push('Snare: ' + (loserWho === 'player' ? 'you lose' : 'Mirelle loses') + ' ' + SUIT_INFO[lost.suit].name + ' ' + lost.value + '.');
        }
        if (suit === 'tide') {
          const got = draw(state, winnerWho, 1);
          event.drawn[winnerWho].push(...got);
          event.effects.push({ type: 'swell', who: winnerWho, amount: got.length });
        }
      }
    }

    if (state.players.player.flame <= 0) state.winner = 'foe';
    else if (state.players.foe.flame <= 0) state.winner = 'player';

    if (!state.winner) {
      for (const w of [leaderWho, answerWho]) {
        const side = state.players[w];
        event.drawn[w].push(...draw(state, w, side.hand.length === 0 ? REFILL : 1));
      }
      state.turn += 1;
      state.leader = answerWho;
      if (state.turn > MAX_TURNS) {
        // The night ends: the brighter lantern wins, and Mirelle keeps a dead heat.
        state.winner = state.players.player.flame > state.players.foe.flame ? 'player' : 'foe';
        lines.push('Dawn breaks after ' + MAX_TURNS + ' turns: the brighter lantern wins.');
      }
    }
    if (state.winner) lines.push(state.winner === 'player' ? "Mirelle's lantern gutters out. You win!" : 'Your lantern goes dark. Mirelle wins.');
    state.stats.turns = event.turn;
    for (const line of lines) state.log.push(line);
    if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
    return event;
  }

  // ---- the opponent's mind ----

  function cardCost(card) {
    return 0.9 + card.value * 0.22;
  }

  /**
   * How good a clash is for `me`, from the cards spent, the Flame that moves and the effects that fire. Lethal
   * blows outweigh everything.
   */
  function scoreClash(myFlame, theirFlame, mine, theirs, iLead) {
    const c = iLead ? clash(mine, theirs) : clash(theirs, mine);
    const iWon = (c.winner === 'lead') === iLead && c.winner !== 'tie';
    const theyWon = c.winner !== 'tie' && !iWon;
    let score = 0;
    for (const card of mine) score -= cardCost(card);
    if (iWon) {
      if (c.damage >= theirFlame) return 1000 - mine.length;
      score += c.damage * 1.15;
      for (const suit of c.effects) {
        if (suit === 'moon') score += Math.min(WAX, START_FLAME - myFlame) * 0.9;
        if (suit === 'thorn') score += 1.9;
        if (suit === 'tide') score += 1.7;
      }
    } else if (theyWon) {
      if (c.damage >= myFlame) return -1000;
      // Damage hurts more the lower the lantern burns.
      score -= c.damage * (myFlame <= 8 ? 1.6 : 1.1);
      for (const suit of c.effects) {
        if (suit === 'moon') score -= 1.2;
        if (suit === 'thorn') score -= 1.9;
        if (suit === 'tide') score -= 1.5;
      }
    } else score -= 0.4;
    return score;
  }

  /** The answer `who` would give to `lead`, the best by scoreClash; `noise` (0 to 1) sometimes takes a lesser one. */
  function chooseAnswer(state, who, lead, noise, rng) {
    const me = state.players[who];
    const them = state.players[other(who)];
    const options = enumerateVolleys(me.hand).map((v) => ({ v, s: scoreClash(me.flame, them.flame, v, lead, false) }));
    return pick(options, noise, rng || state.rng);
  }

  /**
   * The lead `who` would make. It cannot see the other hand, so it deals out guesses from the cards it has not seen
   * (their deck and hand together) and plays each lead against the best answer to each guess.
   */
  function chooseLead(state, who, noise, rng) {
    const r = rng || state.rng;
    const me = state.players[who];
    const themWho = other(who);
    const them = state.players[themWho];
    const unseen = them.deck.concat(them.hand);
    const samples = [];
    for (let s = 0; s < 10; s += 1) samples.push(shuffle(unseen.slice(), r).slice(0, them.hand.length));
    const options = enumerateVolleys(me.hand).map((v) => {
      let total = 0;
      for (const guess of samples) {
        let best = -Infinity;
        let reply = [];
        for (const a of enumerateVolleys(guess)) {
          const s = scoreClash(them.flame, me.flame, a, v, false);
          if (s > best) {
            best = s;
            reply = a;
          }
        }
        total += scoreClash(me.flame, them.flame, v, reply, true);
      }
      return { v, s: total / samples.length };
    });
    return pick(options, noise, r);
  }

  function pick(options, noise, rng) {
    options.sort((a, b) => b.s - a.s);
    if (noise > 0 && options.length > 1 && rng() < noise) {
      return options[Math.min(options.length - 1, 1 + Math.floor(rng() * Math.min(3, options.length - 1)))].v;
    }
    return options[0].v;
  }

  LF.rules = {
    SUITS,
    SUIT_INFO,
    BEATS,
    START_FLAME,
    HAND_MAX,
    MAX_TURNS,
    TWIN_BONUS,
    EDGE_BONUS,
    FLARE,
    WAX,
    makeRng,
    newGame,
    draw,
    volleyKind,
    volleyName,
    power,
    clash,
    enumerateVolleys,
    isLegal,
    resolveTurn,
    chooseAnswer,
    chooseLead,
    other,
  };
})();
