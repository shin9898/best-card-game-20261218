// Lanternfall: everything drawn on the table, painted with canvas paths only (no image files, no fonts loaded).
// The table is laid out on a fixed 1280 x 800 board that main.js scales to the window.
(function () {
  'use strict';
  const LF = (globalThis.LF = globalThis.LF || {});

  const W = 1280;
  const H = 800;
  const CARD_W = 112;
  const CARD_H = 160;
  const SERIF = 'Georgia, "Times New Roman", serif';
  const SANS = '"Trebuchet MS", "Segoe UI", Helvetica, Arial, sans-serif';

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /** The suit marks, each drawn around (0, 0) at a size of about s. */
  function glyph(ctx, suit, s, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (suit === 'sun') {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = s * 0.09;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const r0 = s * 0.4;
        const r1 = i % 2 ? s * 0.52 : s * 0.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
    } else if (suit === 'moon') {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.48, Math.PI * 0.32, Math.PI * 1.68, false);
      ctx.arc(s * 0.2, -s * 0.04, s * 0.38, Math.PI * 1.55, Math.PI * 0.45, true);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.34, -s * 0.34, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
    } else if (suit === 'thorn') {
      ctx.lineWidth = s * 0.1;
      ctx.beginPath();
      ctx.moveTo(-s * 0.05, s * 0.55);
      ctx.quadraticCurveTo(s * 0.12, 0, -s * 0.02, -s * 0.55);
      ctx.stroke();
      const spikes = [
        [-0.02, 0.28, -1],
        [0.06, 0.0, 1],
        [0.03, -0.3, -1],
      ];
      for (const [px, py, dir] of spikes) {
        ctx.beginPath();
        ctx.moveTo(px * s, (py - 0.08) * s);
        ctx.lineTo((px + dir * 0.34) * s, (py - 0.2) * s);
        ctx.lineTo(px * s, (py + 0.08) * s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(s * 0.16, -s * 0.5, s * 0.12, s * 0.07, -0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (suit === 'tide') {
      ctx.lineWidth = s * 0.1;
      for (let row = -1; row <= 1; row += 1) {
        const y = row * s * 0.3;
        ctx.beginPath();
        ctx.moveTo(-s * 0.5, y);
        ctx.bezierCurveTo(-s * 0.3, y - s * 0.2, -s * 0.1, y - s * 0.2, 0, y);
        ctx.bezierCurveTo(s * 0.1, y + s * 0.2, s * 0.3, y + s * 0.2, s * 0.5, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** A card face, its top-left corner at (0, 0). */
  function cardFace(ctx, card, opts) {
    const R = LF.rules;
    const info = R.SUIT_INFO[card.suit];
    const w = CARD_W;
    const h = CARD_H;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff8e8');
    g.addColorStop(1, '#efdcb8');
    roundRect(ctx, 0, 0, w, h, 10);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = info.color;
    ctx.stroke();
    roundRect(ctx, 7, 7, w - 14, h - 14, 6);
    ctx.lineWidth = 1;
    ctx.strokeStyle = info.deep + '66';
    ctx.stroke();

    // The suit's colour wash behind the big mark.
    const wash = ctx.createRadialGradient(w / 2, h / 2 - 6, 4, w / 2, h / 2 - 6, 46);
    wash.addColorStop(0, info.color + '66');
    wash.addColorStop(1, info.color + '00');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = info.deep;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px ' + SERIF;
    ctx.fillText(String(card.value), 22, 26);
    ctx.save();
    ctx.translate(22, 52);
    glyph(ctx, card.suit, 22, info.deep);
    ctx.restore();
    ctx.save();
    ctx.translate(w - 22, h - 26);
    ctx.rotate(Math.PI);
    ctx.fillText(String(card.value), 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(w / 2 + 8, h / 2 - 8);
    glyph(ctx, card.suit, 50, info.color);
    ctx.restore();

    ctx.fillStyle = info.deep;
    ctx.font = 'bold 13px ' + SANS;
    ctx.fillText(info.name.toUpperCase(), w / 2 + 6, h - 40);
    ctx.font = '11px ' + SANS;
    ctx.fillText(info.effect + ': ' + info.text, w / 2, h - 24);

    if (opts && opts.dim) {
      roundRect(ctx, 0, 0, w, h, 10);
      ctx.fillStyle = 'rgba(20, 16, 30, 0.45)';
      ctx.fill();
    }
  }

  /** The back of a card: a lantern on deep violet, the same for both decks but for the trim. */
  function cardBack(ctx, owner) {
    const w = CARD_W;
    const h = CARD_H;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, owner === 'foe' ? '#4a1f3c' : '#22305a');
    g.addColorStop(1, owner === 'foe' ? '#25101f' : '#121a33');
    roundRect(ctx, 0, 0, w, h, 10);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#d9a74a';
    ctx.stroke();
    roundRect(ctx, 9, 9, w - 18, h - 18, 6);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#d9a74a88';
    ctx.stroke();
    // Diamond lattice.
    ctx.save();
    roundRect(ctx, 9, 9, w - 18, h - 18, 6);
    ctx.clip();
    ctx.strokeStyle = '#ffffff14';
    for (let i = -h; i < w + h; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.moveTo(i, h);
      ctx.lineTo(i + h, 0);
      ctx.stroke();
    }
    ctx.restore();
    lantern(ctx, w / 2, h / 2, 0.9, 1);
  }

  /** A little lantern, the game's emblem, centred at (x, y). `glow` from 0 to 1 is how brightly it burns. */
  function lantern(ctx, x, y, scale, glow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (glow > 0) {
      const halo = ctx.createRadialGradient(0, 4, 2, 0, 4, 44);
      halo.addColorStop(0, 'rgba(255, 190, 90,' + 0.55 * glow + ')');
      halo.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 4, 44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#d9a74a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -28, 6, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#d9a74a';
    roundRect(ctx, -14, -24, 28, 6, 2);
    ctx.fill();
    roundRect(ctx, -14, 26, 28, 6, 2);
    ctx.fill();
    ctx.fillStyle = glow > 0 ? 'rgba(255, 214, 140, 0.9)' : 'rgba(90, 80, 70, 0.9)';
    roundRect(ctx, -11, -18, 22, 44, 8);
    ctx.fill();
    ctx.strokeStyle = '#8a5a14';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-4, 26);
    ctx.moveTo(4, -18);
    ctx.lineTo(4, 26);
    ctx.stroke();
    if (glow > 0) {
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(8, 8, 0, 14);
      ctx.quadraticCurveTo(-8, 8, 0, -6);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(4, 9, 0, 12);
      ctx.quadraticCurveTo(-4, 9, 0, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function background(ctx, t) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 820);
    g.addColorStop(0, '#1d3a3f');
    g.addColorStop(0.55, '#122427');
    g.addColorStop(1, '#070d10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // The felt oval of the table.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2 + 10, 560, 300, 0, 0, Math.PI * 2);
    const felt = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 560);
    felt.addColorStop(0, '#26574f');
    felt.addColorStop(1, '#173832');
    ctx.fillStyle = felt;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#3c2a17';
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#d9a74a55';
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2 + 10, 548, 288, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Drifting embers.
    for (let i = 0; i < 26; i += 1) {
      const x = (i * 197 + t * (8 + (i % 5) * 3)) % W;
      const y = H - ((i * 131 + t * (14 + (i % 7) * 4)) % (H + 40));
      const a = 0.12 + 0.12 * Math.sin(t * 2 + i);
      ctx.fillStyle = 'rgba(255, 170, 80,' + a + ')';
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** A Flame meter: a lantern, the number, and a bar of the Flame left. */
  function flameMeter(ctx, x, y, name, title, flame, max, flash, align) {
    const w = 300;
    ctx.save();
    roundRect(ctx, x, y, w, 76, 12);
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = flash > 0 ? 'rgba(255, 120, 80,' + (0.4 + flash * 0.6) + ')' : '#d9a74a66';
    ctx.stroke();
    lantern(ctx, x + 34, y + 38, 0.82, Math.max(0.15, flame / max));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f3e6c8';
    ctx.font = 'bold 18px ' + SERIF;
    ctx.fillText(name, x + 66, y + 25);
    ctx.font = '12px ' + SANS;
    ctx.fillStyle = '#b9ad94';
    ctx.fillText(title, x + 66, y + 41);
    ctx.textAlign = 'right';
    ctx.font = 'bold 30px ' + SERIF;
    ctx.fillStyle = flame <= 8 ? '#ff8a5c' : '#ffd27a';
    ctx.fillText(String(flame), x + w - 14, y + 36);
    ctx.font = '11px ' + SANS;
    ctx.fillStyle = '#b9ad94';
    ctx.fillText('FLAME', x + w - 14, y + 50);
    const bx = x + 66;
    const by = y + 54;
    const bw = w - 82 - 50;
    roundRect(ctx, bx, by, bw + 50, 10, 5);
    ctx.fillStyle = '#2a2a2a';
    ctx.fill();
    const frac = Math.max(0, Math.min(1, flame / max));
    if (frac > 0) {
      const bar = ctx.createLinearGradient(bx, 0, bx + bw + 50, 0);
      bar.addColorStop(0, '#ff5a1f');
      bar.addColorStop(1, '#ffd27a');
      roundRect(ctx, bx, by, (bw + 50) * frac, 10, 5);
      ctx.fillStyle = bar;
      ctx.fill();
    }
    ctx.restore();
    void align;
  }

  function button(ctx, b, hover) {
    ctx.save();
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    if (b.disabled) {
      g.addColorStop(0, '#3a3a3a');
      g.addColorStop(1, '#262626');
    } else {
      g.addColorStop(0, hover ? '#ffcf6a' : '#e8a93c');
      g.addColorStop(1, hover ? '#d8892a' : '#a8651c');
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = b.disabled ? '#555' : '#ffe2a0';
    ctx.stroke();
    ctx.fillStyle = b.disabled ? '#888' : '#2a1606';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 18px ' + SANS;
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 - (b.hint ? 6 : 0));
    if (b.hint) {
      ctx.font = '11px ' + SANS;
      ctx.fillText(b.hint, b.x + b.w / 2, b.y + b.h / 2 + 12);
    }
    ctx.restore();
  }

  function panel(ctx, x, y, w, h, title) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(8, 12, 16, 0.66)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#d9a74a44';
    ctx.stroke();
    if (title) {
      ctx.fillStyle = '#d9a74a';
      ctx.font = 'bold 12px ' + SANS;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(title.toUpperCase(), x + 14, y + 22);
    }
    ctx.restore();
  }

  /** Wraps text into lines no wider than maxWidth. */
  function wrap(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  /** The suit wheel: who has the Edge over whom, and what each suit does when it wins. */
  function wheel(ctx, x, y, w, h, highlight) {
    const R = LF.rules;
    panel(ctx, x, y, w, h, 'The Wheel of Lights');
    const cx = x + 78;
    const cy = y + 120;
    const rad = 52;
    const pos = {};
    R.SUITS.forEach((suit, i) => {
      // Sun top, then clockwise in the order of the Edge: Sun > Thorn > Tide > Moon.
      const order = ['sun', 'thorn', 'tide', 'moon'].indexOf(suit);
      const a = -Math.PI / 2 + (order * Math.PI) / 2;
      pos[suit] = [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
    });
    ctx.save();
    ctx.strokeStyle = '#d9a74a99';
    ctx.fillStyle = '#d9a74a99';
    ctx.lineWidth = 2;
    for (const suit of R.SUITS) {
      const [x0, y0] = pos[suit];
      const [x1, y1] = pos[R.BEATS[suit]];
      const a = Math.atan2(y1 - y0, x1 - x0);
      const sx = x0 + Math.cos(a) * 20;
      const sy = y0 + Math.sin(a) * 20;
      const ex = x1 - Math.cos(a) * 22;
      const ey = y1 - Math.sin(a) * 22;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(a - 0.5) * 9, ey - Math.sin(a - 0.5) * 9);
      ctx.lineTo(ex - Math.cos(a + 0.5) * 9, ey - Math.sin(a + 0.5) * 9);
      ctx.closePath();
      ctx.fill();
    }
    for (const suit of R.SUITS) {
      const [px, py] = pos[suit];
      const info = R.SUIT_INFO[suit];
      ctx.beginPath();
      ctx.arc(px, py, 18, 0, Math.PI * 2);
      ctx.fillStyle = highlight && highlight.indexOf(suit) !== -1 ? info.color : '#1b2226';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = info.color;
      ctx.stroke();
      ctx.save();
      ctx.translate(px, py);
      glyph(ctx, suit, 22, highlight && highlight.indexOf(suit) !== -1 ? '#1b2226' : info.color);
      ctx.restore();
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let ty = y + 58;
    for (const suit of R.SUITS) {
      const info = R.SUIT_INFO[suit];
      ctx.fillStyle = info.color;
      ctx.font = 'bold 13px ' + SANS;
      ctx.fillText(info.name + ' › ' + R.SUIT_INFO[R.BEATS[suit]].name, x + 158, ty);
      ctx.fillStyle = '#cfc4ad';
      ctx.font = '12px ' + SANS;
      ctx.fillText(info.effect + ': ' + info.text, x + 158, ty + 16);
      ty += 40;
    }
    ctx.fillStyle = '#9d927c';
    ctx.font = '11px ' + SANS;
    ctx.fillText('Edge: +' + R.EDGE_BONUS + ' power.  Twin: +' + R.TWIN_BONUS + ' power.', x + 14, y + h - 30);
    ctx.fillText('Winner deals the difference in power.', x + 14, y + h - 14);
    ctx.restore();
  }

  LF.render = { W, H, CARD_W, CARD_H, SERIF, SANS, roundRect, glyph, cardFace, cardBack, lantern, background, flameMeter, button, panel, wrap, wheel };
})();
