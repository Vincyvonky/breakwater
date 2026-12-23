// Duos: who is with whom, being knocked down, the second gauge that runs out, and being helped back up.
export const BLEED = [100, 60, 34, 20], HELP = 8, REACH = 2.0, COL = ['#f2df1c', '#f0862a'];
export class Teams {
  constructor(g) { this.g = g; this.L = []; }
  clear() { this.L = []; const P = this.g.player; if (P) P.team = null; }
  make(n) { const t = { n, m: [] }; this.L.push(t); return t; }
  join(t, u) { u.team = t; u.slot = t.m.length; t.m.push(u); }
  mine(u) { return !u.ghost; } // run on this computer, not somebody else's
  up(u) { return !!(u.team && u.team.m && u.team.m.some(m => m !== u && !m.dead && !m.down)); }
  mates(u) { return u.team && u.team.m ? u.team.m.filter(m => m !== u) : []; }
  left() { return this.L.filter(t => t.m.some(m => !m.dead)).length; }
  human(u) { return !!(u.team && u.team.m && u.team.m.some(m => m.isPlayer || m.human)); }
  // nobody left standing: those on the ground are out as well
  check(t) { if (!t || !t.m || t.m.some(m => !m.dead && !m.down)) return; for (const u of t.m) if (u.down && !u.dead && this.mine(u)) this.out(u); }
  out(u, wn) { const g = this.g, w = wn || u.downWn || ''; if (u.isPlayer) g.die(u.downBy, w, false, null); else u.kill(u.downBy, false, w, null, null); }
  help(r, u, on) { if (on) { if (u.rb === r) return true; if (u.rb || !u.down || u.dead) return false; u.rb = r; u.rt = 0; } else { if (u.rb !== r) return false; u.rb = null; u.rt = 0; } this.g.net.ev('help', { r: r.id, u: u.id, on: on ? 1 : 0 }); return true; }
  raise(u) { const g = this.g; u.down = false; u.rb = null; u.rt = 0; u.hp = 10; if (u.isPlayer) { g.input.s.prone = false; g.input.s.crouch = true; g.hud.msg('You are back up. Heal yourself', 3); g.audio.play('clasp', .6); } else if (u.risen) u.risen(); g.net.ev('up', { u: u.id }); this.told(u); }
  told(u) { const g = this.g; if (!u.isPlayer && u.team === g.player.team && g.player.team) g.hud.note(u.name + ' is back up'); }
  update(dt) {
    const g = this.g, z = g.br; for (const t of this.L) for (const u of t.m) {
      if (!u.down || u.dead) continue; const r = u.rb, off = r && !r.dead && !r.down && Math.hypot(r.p.x - u.p.x, r.p.z - u.p.z) > REACH + .6; u.offT = off ? (u.offT || 0) + dt : 0; if (r && (r.dead || r.down || u.offT > .7)) { if (this.mine(u) || this.mine(r)) this.help(r, u, false); } if (u.rb) u.rt = (u.rt || 0) + dt; if (!this.mine(u)) continue;
      if (u.rb) { if (u.rt >= HELP) this.raise(u); } else u.dn -= dt * 100 / BLEED[Math.min(BLEED.length - 1, (u.knocks || 1) - 1)]; if (g.mode === 'royale' && z.outside(u.p)) u.dn -= z.dps * dt * .7; if (u.dn <= 0 && u.down) this.out(u);
    }
  }
}
// Nothing connected: every call the game makes to the network does nothing.
export const OFF = { on: false, host: true, ev() { }, move() { }, item() { }, took() { }, shot() { }, step() { }, stop() { }, left() { }, settled() { }, runs() { return true; } };
