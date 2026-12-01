(function (global) {
  function createEngine3D(canvas, reportScore, playSfx) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const cam = { x: 0, y: 0, z: -420, yaw: 0, pitch: 0, fov: 560 };
    const particles = [];

    function spawnBurst(x, y, z, color, count) {
      const n = count || 12;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.5 + Math.random() * 5.5;
        particles.push({
          x, y, z,
          vx: Math.cos(ang) * spd,
          vy: (Math.random() - 0.65) * spd * 1.4,
          vz: Math.sin(ang) * spd,
          life: 24 + Math.random() * 16,
          maxLife: 40,
          color
        });
      }
    }

    function project3D(wx, wy, wz) {
      const dx = wx - cam.x;
      const dy = wy - cam.y;
      const dz = wz - cam.z;
      const cosY = Math.cos(cam.yaw), sinY = Math.sin(cam.yaw);
      const x1 = dx * cosY - dz * sinY;
      const z1 = dx * sinY + dz * cosY;
      const cosP = Math.cos(cam.pitch), sinP = Math.sin(cam.pitch);
      const y2 = dy * cosP - z1 * sinP;
      const z2 = dy * sinP + z1 * cosP;
      if (z2 <= 18) return null;
      const scale = cam.fov / z2;
      return { sx: W / 2 + x1 * scale, sy: H / 2 + y2 * scale, scale, depth: z2 };
    }

    function drawPoly3D(pts3, fill, stroke, lineWidth) {
      const proj = [];
      for (let i = 0; i < pts3.length; i++) {
        const p = project3D(pts3[i][0], pts3[i][1], pts3[i][2]);
        if (!p) return;
        proj.push(p);
      }
      ctx.beginPath();
      ctx.moveTo(proj[0].sx, proj[0].sy);
      for (let i = 1; i < proj.length; i++) ctx.lineTo(proj[i].sx, proj[i].sy);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth || 1.2;
        ctx.stroke();
      }
    }

    function drawCuboid3D(cx, cy, cz, w, h, d, pal) {
      const hw = w / 2, hh = h / 2, hd = d / 2;
      const v = [
        [cx - hw, cy - hh, cz - hd], [cx + hw, cy - hh, cz - hd],
        [cx + hw, cy + hh, cz - hd], [cx - hw, cy + hh, cz - hd],
        [cx - hw, cy - hh, cz + hd], [cx + hw, cy - hh, cz + hd],
        [cx + hw, cy + hh, cz + hd], [cx - hw, cy + hh, cz + hd]
      ];
      const faces = [
        { pts: [v[4], v[5], v[6], v[7]], col: pal.back || pal.side, z: cz + hd },
        { pts: [v[0], v[4], v[7], v[3]], col: pal.left || pal.side, z: cz },
        { pts: [v[1], v[5], v[6], v[2]], col: pal.right || pal.side, z: cz },
        { pts: [v[0], v[1], v[5], v[4]], col: pal.top, z: cz },
        { pts: [v[3], v[2], v[6], v[7]], col: pal.bottom || pal.side, z: cz },
        { pts: [v[0], v[1], v[2], v[3]], col: pal.front, z: cz - hd }
      ];
      faces.sort((a, b) => b.z - a.z);
      for (let i = 0; i < faces.length; i++) {
        drawPoly3D(faces[i].pts, faces[i].col, pal.edge || "rgba(255,255,255,0.22)", 1);
      }
    }

    function drawSphere3D(wx, wy, wz, radius, hiCol, midCol, shCol, glowCol) {
      const p = project3D(wx, wy, wz);
      if (!p) return;
      const r = Math.max(2, radius * p.scale);
      ctx.save();
      if (glowCol) { ctx.shadowColor = glowCol; ctx.shadowBlur = Math.min(24, r * 0.9); }
      const g = ctx.createRadialGradient(p.sx - r * 0.34, p.sy - r * 0.34, r * 0.08, p.sx, p.sy, r);
      g.addColorStop(0, hiCol);
      g.addColorStop(0.55, midCol);
      g.addColorStop(1, shCol);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawWorldGrid3D(yPlane, zMin, zMax, xSpan, step, scrollZ, fillCol, lineCol) {
      drawPoly3D([
        [-xSpan, yPlane, zMin], [xSpan, yPlane, zMin],
        [xSpan, yPlane, zMax], [-xSpan, yPlane, zMax]
      ], fillCol || "rgba(15, 23, 42, 0.78)", null);

      ctx.strokeStyle = lineCol || "rgba(56, 189, 248, 0.22)";
      ctx.lineWidth = 1.2;
      for (let x = -xSpan; x <= xSpan; x += step) {
        const a = project3D(x, yPlane, zMin), b = project3D(x, yPlane, zMax);
        if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
      }
      const zOff = ((scrollZ % step) + step) % step;
      for (let z = zMin - zOff; z <= zMax; z += step) {
        const a = project3D(-xSpan, yPlane, z), b = project3D(xSpan, yPlane, z);
        if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
      }
    }

    function stepParticles3D() {
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx; pt.y += pt.vy; pt.z += pt.vz;
        pt.vy += 0.14; pt.life--;
        const p = project3D(pt.x, pt.y, pt.z);
        if (p) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, Math.max(2, 4.5 * p.scale), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        if (pt.life <= 0) particles.splice(i, 1);
      }
    }

    function drawOverlay(title, sub) {
      ctx.fillStyle = "rgba(3, 6, 14, 0.84)";
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 30px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(title, W / 2, H / 2 - 14);
      ctx.restore();
      ctx.font = "600 15px sans-serif";
      ctx.fillStyle = "#cbd5e1";
      ctx.textAlign = "center";
      ctx.fillText(sub || "Press R or Click Restart to play again", W / 2, H / 2 + 22);
    }

    return {
      canvas, ctx, W, H, cam, particles,
      spawnBurst, project3D, drawPoly3D, drawCuboid3D, drawSphere3D,
      drawWorldGrid3D, stepParticles3D, drawOverlay,
      reportScore, playSfx
    };
  }

  global.LoopGamesRegistry = global.LoopGamesRegistry || {};
  global.createEngine3D = createEngine3D;
})(window);
(function (global) {
  const Reg = global.LoopGamesRegistry = global.LoopGamesRegistry || {};

  function bindKeys(engine) {
    const keys = {};
    const downHandlers = [];
    const upHandlers = [];

    function onDown(e) {
      const k = e.key.toLowerCase();
      const wasDown = !!keys[k];
      keys[k] = true;
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) !== -1) {
        e.preventDefault();
      }
      for (let i = 0; i < downHandlers.length; i++) {
        downHandlers[i](k, wasDown, e);
      }
    }

    function onUp(e) {
      const k = e.key.toLowerCase();
      keys[k] = false;
      for (let i = 0; i < upHandlers.length; i++) {
        upHandlers[i](k, e);
      }
    }

    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);

    return {
      keys,
      onKeyDown(fn) { downHandlers.push(fn); },
      onKeyUp(fn) { upHandlers.push(fn); },
      cleanup() {
        window.removeEventListener("keydown", onDown);
        window.removeEventListener("keyup", onUp);
      }
    };
  }

  // ===========================================================================
  // 1. SLOPE BALL — Full 3D Downhill Track, Boost Pads, Ramps, Barriers,
  //    Camera Bank & Shake, Combo Multiplier & Out-of-Bounds Fall Physics
  // ===========================================================================
  Reg["slope-ball"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let bx = 0, vx = 0, by = 0, vy = 0;
    let speed = 13.5, worldZ = 0, frame = 0, dead = false;
    let score = 0, combo = 1, comboTimer = 0, shake = 0, ballRoll = 0;
    let segments = [], obstacles = [], ramps = [], boosts = [], gems = [];
    const HALF_TRACK = 190;

    function addScore(pts) {
      score += Math.round(pts * combo);
      reportScore(score);
    }

    function buildInitialCourse() {
      segments = [];
      obstacles = [];
      ramps = [];
      boosts = [];
      gems = [];
      for (let i = 0; i < 18; i++) {
        segments.push({
          z: i * 140,
          w: HALF_TRACK * 2,
          tilt: Math.sin(i * 0.45) * 4,
          theme: i % 2 === 0 ? "neonCyan" : "neonViolet"
        });
      }
      for (let z = 650; z < 2600; z += 260) {
        spawnWaveAt(z);
      }
    }

    function spawnWaveAt(zPos) {
      const lanes = [-115, 0, 115];
      const kindRoll = Math.random();
      if (kindRoll < 0.45) {
        const blocked = Math.floor(Math.random() * 3);
        obstacles.push({
          x: lanes[blocked],
          z: zPos,
          w: 76,
          h: 46,
          d: 68,
          moving: Math.random() < 0.3,
          phase: Math.random() * Math.PI * 2,
          amp: 34
        });
        const gemLane = (blocked + 1) % 3;
        gems.push({ x: lanes[gemLane], z: zPos + 45, y: -12, collected: false });
      } else if (kindRoll < 0.75) {
        const rLane = lanes[Math.floor(Math.random() * 3)];
        ramps.push({ x: rLane, z: zPos, w: 84, h: 18, d: 105, boostVy: -15.5 });
        gems.push({ x: rLane, z: zPos + 95, y: -58, collected: false });
        gems.push({ x: rLane, z: zPos + 155, y: -74, collected: false });
      } else {
        const bLane = lanes[Math.floor(Math.random() * 3)];
        boosts.push({ x: bLane, z: zPos, w: 72, h: 8, d: 110 });
        obstacles.push({
          x: lanes[(lanes.indexOf(bLane) + 1) % 3],
          z: zPos + 120,
          w: 74,
          h: 44,
          d: 64,
          moving: false,
          phase: 0,
          amp: 0
        });
      }
    }

    function reset() {
      bx = 0; vx = 0; by = 0; vy = 0;
      speed = 13.5; worldZ = 0; frame = 0; dead = false;
      score = 0; combo = 1; comboTimer = 0; shake = 0; ballRoll = 0;
      particles.length = 0;
      reportScore(0);
      buildInitialCourse();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#030712");
      sky.addColorStop(0.55, "#0b1936");
      sky.addColorStop(1, "#050811");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      if (shake > 0) shake *= 0.85;
      const sx = (Math.random() - 0.5) * shake;
      const sy = (Math.random() - 0.5) * shake;

      cam.x = bx * 0.72 + sx;
      cam.y = by - 96 + sy;
      cam.z = -245;
      cam.yaw = -bx * 0.0014;
      cam.pitch = 0.24;
      cam.fov = 585;

      if (!dead) {
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        if (left) vx -= 1.5;
        if (right) vx += 1.5;
        vx *= 0.86;
        bx += vx;

        if (by < 0 || vy < 0) {
          by += vy;
          vy += 0.78;
          if (by >= 0) {
            by = 0;
            vy = 0;
            shake = Math.max(shake, 5);
            spawnBurst(bx, 12, 40, "#4ade80", 10);
          }
        }

        worldZ += speed;
        ballRoll += speed * 0.05;
        speed = Math.min(25, speed + 0.0045);

        if (comboTimer > 0) {
          comboTimer--;
          if (comboTimer === 0) combo = 1;
        }

        if (frame % 7 === 0) addScore(1);

        const lastSeg = segments[segments.length - 1];
        if (lastSeg && lastSeg.z - worldZ < 1650) {
          const nextZ = lastSeg.z + 140;
          segments.push({
            z: nextZ,
            w: HALF_TRACK * 2,
            tilt: Math.sin(nextZ * 0.003) * 5,
            theme: Math.floor(nextZ / 140) % 2 === 0 ? "neonCyan" : "neonViolet"
          });
          if (segments.length > 22) segments.shift();
          if (Math.floor(nextZ) % 280 === 0) {
            spawnWaveAt(nextZ + 450);
          }
        }

        if (Math.abs(bx) > HALF_TRACK && by >= -5) {
          dead = true;
          shake = 14;
          playSfx("hit");
          spawnBurst(bx, by, 40, "#ef4444", 28);
        }
      }

      drawWorldGrid3D(20, -140, 1650, HALF_TRACK + 25, 65, worldZ, "rgba(12, 24, 48, 0.86)", "rgba(56, 189, 248, 0.25)");

      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const sz = seg.z - worldZ;
        if (sz < -220 || sz > 1700) continue;
        const isCyan = seg.theme === "neonCyan";
        drawCuboid3D(-HALF_TRACK - 9, 18, sz, 14, 20, 142, {
          top: isCyan ? "#a5f3fc" : "#e9d5ff",
          front: isCyan ? "#06b6d4" : "#a855f7",
          side: isCyan ? "#0e7490" : "#6b21a8"
        });
        drawCuboid3D(HALF_TRACK + 9, 18, sz, 14, 20, 142, {
          top: isCyan ? "#a5f3fc" : "#e9d5ff",
          front: isCyan ? "#06b6d4" : "#a855f7",
          side: isCyan ? "#0e7490" : "#6b21a8"
        });
      }

      const drawables = [];

      for (let i = boosts.length - 1; i >= 0; i--) {
        const bp = boosts[i];
        if (!dead) bp.z -= speed;
        const bz = bp.z - worldZ;
        drawables.push({
          z: bz,
          fn: () => drawCuboid3D(bp.x, 15, bz, bp.w, bp.h, bp.d, {
            top: "#fef08a",
            front: "#f59e0b",
            side: "#b45309"
          })
        });
        if (!dead && bz < 88 && bz > -15 && Math.abs(bx - bp.x) < 48 && by >= -6) {
          speed = Math.min(27, speed + 3.2);
          combo = Math.min(5, combo + 1);
          comboTimer = 180;
          addScore(15);
          playSfx("score");
          spawnBurst(bx, by, 40, "#facc15", 16);
          boosts.splice(i, 1);
        } else if (bz < -240) {
          boosts.splice(i, 1);
        }
      }

      for (let i = ramps.length - 1; i >= 0; i--) {
        const rp = ramps[i];
        if (!dead) rp.z -= speed;
        const rz = rp.z - worldZ;
        drawables.push({
          z: rz,
          fn: () => drawCuboid3D(rp.x, 10, rz, rp.w, rp.h, rp.d, {
            top: "#bae6fd",
            front: "#0284c7",
            side: "#0369a1"
          })
        });
        if (!dead && rz < 95 && rz > -20 && Math.abs(bx - rp.x) < 54 && by >= -6) {
          vy = rp.boostVy;
          by = -8;
          combo = Math.min(5, combo + 1);
          comboTimer = 180;
          addScore(12);
          playSfx("score");
          spawnBurst(bx, by, 40, "#38bdf8", 16);
          ramps.splice(i, 1);
        } else if (rz < -240) {
          ramps.splice(i, 1);
        }
      }

      for (let i = gems.length - 1; i >= 0; i--) {
        const gm = gems[i];
        if (!dead) gm.z -= speed;
        const gz = gm.z - worldZ;
        if (!gm.collected) {
          drawables.push({
            z: gz,
            fn: () => drawSphere3D(gm.x, gm.y + Math.sin(frame * 0.1 + i) * 5, gz, 12, "#fef9c3", "#facc15", "#ca8a04", "#facc15")
          });
        }
        if (!dead && !gm.collected && gz < 72 && gz > 12 && Math.abs(bx - gm.x) < 42 && Math.abs(by - gm.y) < 34) {
          gm.collected = true;
          combo = Math.min(5, combo + 1);
          comboTimer = 180;
          addScore(20);
          playSfx("score");
          spawnBurst(gm.x, gm.y, gz, "#facc15", 14);
        }
        if (gz < -240 || gm.collected) gems.splice(i, 1);
      }

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        if (!dead) {
          ob.z -= speed;
          if (ob.moving) {
            ob.x += Math.cos(frame * 0.045 + ob.phase) * 2.2;
          }
        }
        const oz = ob.z - worldZ;
        drawables.push({
          z: oz,
          fn: () => drawCuboid3D(ob.x, 18 - ob.h / 2, oz, ob.w, ob.h, ob.d, {
            top: "#fca5a5",
            front: "#dc2626",
            side: "#7f1d1d"
          })
        });
        if (!dead && oz < 76 && oz > 10 && Math.abs(bx - ob.x) < ob.w * 0.5 + 16 && by > -ob.h + 6) {
          dead = true;
          shake = 16;
          playSfx("hit");
          spawnBurst(bx, by, 40, "#fb7185", 28);
        }
        if (oz < -240) obstacles.splice(i, 1);
      }

      drawables.push({
        z: 40,
        fn: () => {
          drawSphere3D(bx, 17, 40, 22, "rgba(0,0,0,0.45)", "rgba(0,0,0,0.28)", "rgba(0,0,0,0.1)");
          drawSphere3D(bx, by - 4, 40, 22, "#dcfce7", "#22c55e", "#14532d", "#22c55e");
        }
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Speed: " + speed.toFixed(1) + "   Combo: x" + combo + (comboTimer > 0 ? " (" + Math.ceil(comboTimer / 60) + "s)" : ""), 18, 26);

      if (dead) drawOverlay("SLOPE WIPEOUT", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 2. TUBE RUSH — Full 3D Cylindrical Tunnel Orbit, Moving Ring Gates,
  //    Energy Cores, Shield Pickups & Angular Hit Detection
  // ===========================================================================
  Reg["tube-rush"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, project3D, drawPoly3D, drawSphere3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let angle = Math.PI * 0.5, aVel = 0, speed = 12.5, worldZ = 0, frame = 0, dead = false;
    let score = 0, shields = 1;
    let barriers = [], cores = [];
    const TUBE_R = 178, SEGS = 8;

    function normDiff(a, b) {
      return ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    }

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function reset() {
      angle = Math.PI * 0.5; aVel = 0; speed = 12.5; worldZ = 0; frame = 0; dead = false;
      score = 0; shields = 1; barriers = []; cores = [];
      particles.length = 0;
      reportScore(0);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createRadialGradient(W / 2, H / 2, 18, W / 2, H / 2, W * 0.68);
      bg.addColorStop(0, "#3b0764");
      bg.addColorStop(0.55, "#0d061c");
      bg.addColorStop(1, "#030207");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const px = Math.cos(angle) * (TUBE_R - 25);
      const py = Math.sin(angle) * (TUBE_R - 25);

      cam.x = px * 0.55;
      cam.y = py * 0.55;
      cam.z = -185;
      cam.yaw = -px * 0.0012;
      cam.pitch = -py * 0.0012;
      cam.fov = 525;

      if (!dead) {
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        if (left) aVel -= 0.017;
        if (right) aVel += 0.017;
        aVel *= 0.85;
        angle = (angle + aVel + Math.PI * 2) % (Math.PI * 2);

        worldZ += speed;
        speed = Math.min(23, speed + 0.0035);
        if (frame % 8 === 0) addScore(1);

        if (frame % 42 === 0) {
          const fac = Math.floor(Math.random() * SEGS);
          barriers.push({
            a: ((fac + 0.5) / SEGS) * Math.PI * 2,
            span: (Math.PI * 2 / SEGS) * 0.88,
            z: worldZ + 1480,
            oscillate: Math.random() < 0.25,
            dir: Math.random() < 0.5 ? 1 : -1,
            passed: false
          });
        }

        if (frame % 75 === 0) {
          const isShield = Math.random() < 0.22 && shields < 2;
          cores.push({
            a: ((Math.floor(Math.random() * SEGS) + 0.5) / SEGS) * Math.PI * 2,
            z: worldZ + 1480,
            kind: isShield ? "shield" : "orb"
          });
        }
      }

      const rings = 11, ringSpan = 1650, off = worldZ % (ringSpan / rings);
      for (let r = 0; r < rings; r++) {
        const z0 = -120 + r * (ringSpan / rings) - off;
        const z1 = z0 + (ringSpan / rings);
        for (let s = 0; s < SEGS; s++) {
          const a0 = (s / SEGS) * Math.PI * 2;
          const a1 = ((s + 1) / SEGS) * Math.PI * 2;
          drawPoly3D([
            [Math.cos(a0) * TUBE_R, Math.sin(a0) * TUBE_R, z0],
            [Math.cos(a1) * TUBE_R, Math.sin(a1) * TUBE_R, z0],
            [Math.cos(a1) * TUBE_R, Math.sin(a1) * TUBE_R, z1],
            [Math.cos(a0) * TUBE_R, Math.sin(a0) * TUBE_R, z1]
          ], (r + s) % 2 === 0 ? "rgba(56,189,248,0.08)" : "rgba(168,85,247,0.09)", "rgba(125,211,252,0.22)", 1);
        }
      }

      for (let i = cores.length - 1; i >= 0; i--) {
        const c = cores[i];
        if (!dead) c.z -= speed;
        const cz = c.z - worldZ;
        const cx = Math.cos(c.a) * (TUBE_R - 26);
        const cy = Math.sin(c.a) * (TUBE_R - 26);
        if (c.kind === "shield") {
          drawSphere3D(cx, cy, cz, 16, "#dcfce7", "#4ade80", "#15803d", "#4ade80");
        } else {
          drawSphere3D(cx, cy, cz, 14, "#ffffff", "#38bdf8", "#0369a1", "#38bdf8");
        }
        if (!dead && cz < 68 && cz > -20 && Math.abs(normDiff(angle, c.a)) < 0.36) {
          if (c.kind === "shield") {
            shields = Math.min(2, shields + 1);
            addScore(25);
            spawnBurst(cx, cy, cz, "#4ade80", 16);
          } else {
            addScore(12);
            spawnBurst(cx, cy, cz, "#38bdf8", 14);
          }
          playSfx("score");
          cores.splice(i, 1);
        } else if (cz < -190) {
          cores.splice(i, 1);
        }
      }

      for (let i = barriers.length - 1; i >= 0; i--) {
        const b = barriers[i];
        if (!dead) {
          b.z -= speed;
          if (b.oscillate) b.a = (b.a + b.dir * 0.008 + Math.PI * 2) % (Math.PI * 2);
        }
        const bz = b.z - worldZ;
        const aL = b.a - b.span / 2;
        const aR = b.a + b.span / 2;
        const rOut = TUBE_R, rIn = TUBE_R - 38, dLen = 62;

        drawPoly3D([
          [Math.cos(aL) * rOut, Math.sin(aL) * rOut, bz],
          [Math.cos(aR) * rOut, Math.sin(aR) * rOut, bz],
          [Math.cos(aR) * rIn, Math.sin(aR) * rIn, bz],
          [Math.cos(aL) * rIn, Math.sin(aL) * rIn, bz]
        ], "#fb7185", "#ffe4e6", 1.2);

        drawPoly3D([
          [Math.cos(aL) * rIn, Math.sin(aL) * rIn, bz],
          [Math.cos(aR) * rIn, Math.sin(aR) * rIn, bz],
          [Math.cos(aR) * rIn, Math.sin(aR) * rIn, bz + dLen],
          [Math.cos(aL) * rIn, Math.sin(aL) * rIn, bz + dLen]
        ], "#e11d48", "rgba(255,255,255,0.22)", 1);

        if (!dead && bz < 58 && bz > -10 && Math.abs(normDiff(angle, b.a)) < b.span * 0.43) {
          if (shields > 0) {
            shields--;
            playSfx("blip");
            spawnBurst(px, py, 20, "#4ade80", 20);
            barriers.splice(i, 1);
            continue;
          } else {
            dead = true;
            playSfx("hit");
            spawnBurst(px, py, 20, "#fb7185", 28);
          }
        }

        if (!b.passed && bz < -10) {
          b.passed = true;
          addScore(5);
        }
        if (bz < -190) barriers.splice(i, 1);
      }

      drawSphere3D(px, py, 20, 16, "#ffffff", shields > 0 ? "#4ade80" : "#38bdf8", "#0284c7", shields > 0 ? "#4ade80" : "#38bdf8");
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Shields: " + shields + "   Velocity: " + speed.toFixed(1), 18, 26);

      if (dead) drawOverlay("CLIPPED A 3D WALL", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 3. GEO DASH — Full 3D Cube Runner with Jump Buffering, Pattern Waves,
  //    3D Spikes & Pillars, Cube Rotation & Instant Restart
  // ===========================================================================
  Reg["geo-dash"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawPoly3D, drawCuboid3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let py = 0, vy = 0, buf = 0, obs = [], dead = false;
    let spd = 11.2, worldZ = 0, nextZ = 750, pIdx = 0, frame = 0, score = 0;

    const PATTERNS = [
      [[0, "spike", 34, 42]],
      [[0, "block", 48, 44]],
      [[0, "spike", 34, 42], [235, "spike", 34, 42]],
      [[0, "block", 48, 42], [185, "spike", 34, 42]],
      [[0, "spike", 34, 42], [190, "block", 48, 46], [375, "spike", 34, 42]],
      [[0, "block", 50, 38], [135, "block", 50, 68]]
    ];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function queuePattern(z) {
      const pat = PATTERNS[pIdx++ % PATTERNS.length];
      let maxZ = z;
      for (let i = 0; i < pat.length; i++) {
        const [dz, kind, w, h] = pat[i];
        obs.push({ kind, z: z + dz, w, h, passed: false });
        maxZ = Math.max(maxZ, z + dz + 40);
      }
      nextZ = maxZ + 350;
    }

    function triggerJump() {
      if (dead) { reset(); return; }
      buf = 7;
    }

    function reset() {
      py = 0; vy = 0; buf = 0; obs = []; dead = false;
      spd = 11.2; worldZ = 0; nextZ = 750; pIdx = 0; frame = 0; score = 0;
      particles.length = 0;
      reportScore(0);
      queuePattern(nextZ);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && (k === " " || k === "w" || k === "arrowup")) triggerJump();
      if (!wasDown && k === "r") reset();
    });

    const onPointerDown = (e) => { e.preventDefault(); triggerJump(); };
    eng.canvas.addEventListener("pointerdown", onPointerDown);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#070c1c");
      sky.addColorStop(0.5, "#17153b");
      sky.addColorStop(1, "#2e1065");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      cam.x = 25;
      cam.y = -68 + py * 0.35;
      cam.z = -245;
      cam.yaw = 0.04;
      cam.pitch = 0.14;
      cam.fov = 565;

      if (!dead) {
        if (buf > 0) buf--;
        vy += 0.92;
        py += vy;
        if (py >= 0) {
          py = 0;
          vy = 0;
          if (buf > 0) {
            vy = -15.6;
            buf = 0;
            playSfx("blip");
            spawnBurst(0, 0, 60, "#38bdf8", 10);
          }
        }
        worldZ += spd;
        spd = Math.min(18.5, spd + 0.0026);
        if (frame % 9 === 0) addScore(1);
        nextZ -= spd;
        if (nextZ <= worldZ + 1200) queuePattern(Math.max(worldZ + 700, nextZ));
      }

      drawWorldGrid3D(18, -120, 1450, 260, 65, worldZ, "rgba(23, 37, 84, 0.82)", "rgba(56, 189, 248, 0.25)");

      const drawList = [];
      for (let i = obs.length - 1; i >= 0; i--) {
        const o = obs[i];
        const oz = o.z - worldZ;
        drawList.push({
          z: oz,
          fn: () => {
            if (o.kind === "spike") {
              const hw = o.w / 2, hd = 20;
              drawPoly3D([[-hw, 18, oz - hd], [hw, 18, oz - hd], [0, 18 - o.h, oz]], "#fb7185", "#ffe4e6", 1.2);
              drawPoly3D([[hw, 18, oz - hd], [hw, 18, oz + hd], [0, 18 - o.h, oz]], "#be123c", "rgba(255,255,255,0.2)", 1);
            } else {
              drawCuboid3D(0, 18 - o.h / 2, oz, o.w, o.h, 42, { top: "#fde047", front: "#eab308", side: "#a16207" });
            }
          }
        });

        if (!dead && oz < 86 && oz > 34 && py + 36 > 18 - o.h + 8) {
          dead = true;
          playSfx("hit");
          spawnBurst(0, py, 60, "#fb7185", 26);
        }
        if (!o.passed && oz < 25) {
          o.passed = true;
          addScore(5);
          playSfx("score");
        }
        if (oz < -180) obs.splice(i, 1);
      }

      drawList.push({
        z: 60,
        fn: () => drawCuboid3D(0, py - 2, 60, 38, 38, 38, { top: "#e0f2fe", front: "#38bdf8", side: "#0284c7" })
      });

      drawList.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawList.length; i++) drawList[i].fn();

      stepParticles3D();
      if (dead) drawOverlay("3D CRASH", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onPointerDown);
    };
  };
    // ===========================================================================
  // 4. SUBWAY SPRINT — 3-Lane 3D Track Runner with Hop, Roll/Slide,
  //    Train Cars, Low Barricades, Coin Arcs & Speed Scaling
  // ===========================================================================
  Reg["subway-sprint"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const LANES = [-105, 0, 105];
    let lane = 1, px = 0, py = 0, vy = 0, slideTimer = 0, dead = false;
    let speed = 13.5, worldZ = 0, frame = 0, score = 0, coins = 0;
    let items = [];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnRow(zPos) {
      const r = Math.random();
      if (r < 0.42) {
        const l = Math.floor(Math.random() * 3);
        const tall = Math.random() < 0.65;
        items.push({
          kind: tall ? "train" : "barrier",
          lane: l,
          x: LANES[l],
          z: zPos,
          w: 76,
          h: tall ? 88 : 34,
          d: tall ? 210 : 32,
          passed: false
        });
        const coinLane = (l + 1 + Math.floor(Math.random() * 2)) % 3;
        for (let c = 0; c < 3; c++) {
          items.push({
            kind: "coin",
            lane: coinLane,
            x: LANES[coinLane],
            z: zPos - 45 + c * 48,
            y: -26,
            collected: false
          });
        }
      } else if (r < 0.72) {
        const l = Math.floor(Math.random() * 3);
        items.push({
          kind: "overhead",
          lane: l,
          x: LANES[l],
          z: zPos,
          w: 82,
          h: 36,
          yTop: -46,
          d: 36,
          passed: false
        });
        items.push({
          kind: "coin",
          lane: l,
          x: LANES[l],
          z: zPos + 55,
          y: -18,
          collected: false
        });
      } else {
        const l = Math.floor(Math.random() * 3);
        for (let c = 0; c < 4; c++) {
          items.push({
            kind: "coin",
            lane: l,
            x: LANES[l],
            z: zPos + c * 44,
            y: -24 - Math.sin((c / 3) * Math.PI) * 38,
            collected: false
          });
        }
      }
    }

    function reset() {
      lane = 1; px = LANES[lane]; py = 0; vy = 0; slideTimer = 0; dead = false;
      speed = 13.5; worldZ = 0; frame = 0; score = 0; coins = 0;
      items = [];
      particles.length = 0;
      reportScore(0);
      for (let z = 620; z < 2300; z += 310) spawnRow(z);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (dead) {
        if (!wasDown && (k === " " || k === "enter")) reset();
        return;
      }
      if (!wasDown && (k === "arrowleft" || k === "a")) {
        lane = Math.max(0, lane - 1);
        playSfx("blip");
      }
      if (!wasDown && (k === "arrowright" || k === "d")) {
        lane = Math.min(2, lane + 1);
        playSfx("blip");
      }
      if (!wasDown && (k === "arrowup" || k === "w" || k === " ")) {
        if (py >= -2) {
          vy = -15.2;
          slideTimer = 0;
          playSfx("blip");
          spawnBurst(px, 0, 50, "#38bdf8", 10);
        }
      }
      if (!wasDown && (k === "arrowdown" || k === "s")) {
        if (py < -2) {
          vy = Math.max(vy + 7, 9);
        } else {
          slideTimer = 26;
          playSfx("blip");
        }
      }
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#050b18");
      sky.addColorStop(0.55, "#0f172a");
      sky.addColorStop(1, "#1e293b");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      cam.x = px * 0.65;
      cam.y = -88 + py * 0.25;
      cam.z = -240;
      cam.yaw = -px * 0.0012;
      cam.pitch = 0.22;
      cam.fov = 560;

      if (!dead) {
        const targetX = LANES[lane];
        px += (targetX - px) * 0.28;
        vy += 0.86;
        py += vy;
        if (py >= 0) { py = 0; vy = 0; }
        if (slideTimer > 0) slideTimer--;

        worldZ += speed;
        speed = Math.min(24, speed + 0.004);
        if (frame % 7 === 0) addScore(1);

        let maxSpawnZ = 0;
        for (let i = 0; i < items.length; i++) {
          if (items[i].z > maxSpawnZ) maxSpawnZ = items[i].z;
        }
        if (maxSpawnZ - worldZ < 1500) {
          spawnRow(Math.max(worldZ + 900, maxSpawnZ + 320));
        }
      }

      drawWorldGrid3D(20, -140, 1550, 210, 70, worldZ, "rgba(15, 23, 42, 0.88)", "rgba(148, 163, 184, 0.22)");

      // Rails along each lane
      for (let l = 0; l < 3; l++) {
        const lx = LANES[l];
        drawCuboid3D(lx - 18, 18, 520, 6, 4, 1400, { top: "#cbd5e1", front: "#64748b", side: "#334155" });
        drawCuboid3D(lx + 18, 18, 520, 6, 4, 1400, { top: "#cbd5e1", front: "#64748b", side: "#334155" });
      }

      const drawables = [];
      const runnerH = slideTimer > 0 && py >= -2 ? 22 : 44;
      const runnerTop = py - runnerH;
      const runnerBot = py;

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if (!dead) it.z -= speed;
        const iz = it.z - worldZ;

        if (it.kind === "coin") {
          if (!it.collected) {
            drawables.push({
              z: iz,
              fn: () => drawSphere3D(it.x, it.y + Math.sin(frame * 0.12 + i) * 4, iz, 11, "#fef9c3", "#facc15", "#ca8a04", "#facc15")
            });
            if (!dead && iz < 82 && iz > 22 && Math.abs(px - it.x) < 38 && runnerTop < it.y + 12 && runnerBot > it.y - 12) {
              it.collected = true;
              coins++;
              addScore(10);
              playSfx("score");
              spawnBurst(it.x, it.y, iz, "#facc15", 12);
            }
          }
          if (iz < -200 || it.collected) items.splice(i, 1);
          continue;
        }

        if (it.kind === "overhead") {
          const boxCenterY = 20 + it.yTop - it.h / 2;
          drawables.push({
            z: iz,
            fn: () => {
              drawCuboid3D(it.x - 36, -12, iz, 8, 64, 12, { top: "#fed7aa", front: "#ea580c", side: "#9a3412" });
              drawCuboid3D(it.x + 36, -12, iz, 8, 64, 12, { top: "#fed7aa", front: "#ea580c", side: "#9a3412" });
              drawCuboid3D(it.x, boxCenterY, iz, it.w, it.h, it.d, { top: "#fde047", front: "#eab308", side: "#a16207" });
            }
          });
          const obsBot = 20 + it.yTop;
          if (!dead && iz < 76 && iz > 28 && Math.abs(px - it.x) < 34 && runnerTop < obsBot) {
            dead = true;
            playSfx("hit");
            spawnBurst(px, py - 20, 50, "#fb7185", 26);
          }
        } else {
          const isTrain = it.kind === "train";
          const centerY = 20 - it.h / 2;
          drawables.push({
            z: iz,
            fn: () => drawCuboid3D(it.x, centerY, iz, it.w, it.h, it.d, isTrain
              ? { top: "#bae6fd", front: "#2563eb", side: "#1e3a8a" }
              : { top: "#fecdd3", front: "#e11d48", side: "#881337" }
            )
          });
          const halfD = it.d / 2;
          if (!dead && iz - halfD < 74 && iz + halfD > 28 && Math.abs(px - it.x) < 34 && runnerBot > 20 - it.h + 4) {
            dead = true;
            playSfx("hit");
            spawnBurst(px, py - 20, 50, "#fb7185", 26);
          }
        }

        if (!it.passed && iz < 20) {
          it.passed = true;
          addScore(4);
        }
        if (iz < -280) items.splice(i, 1);
      }

      drawables.push({
        z: 50,
        fn: () => {
          drawCuboid3D(px, py - runnerH / 2, 50, 34, runnerH, 34, {
            top: "#dcfce7",
            front: slideTimer > 0 ? "#f59e0b" : "#10b981",
            side: "#047857"
          });
        }
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Coins: " + coins + "   Speed: " + speed.toFixed(1) + (slideTimer > 0 ? "   [SLIDING]" : ""), 18, 26);

      if (dead) drawOverlay("END OF THE LINE", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 5. FLAPPY WING — 3D Winged Orb Flight Through Moving Pillar Gates,
  //    Gravity/Lift Physics, Star Orbs & Ceiling/Floor Bounds
  // ===========================================================================
  Reg["flappy-wing"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let by = -20, vy = 0, pipes = [], dead = false, spd = 7.2, worldZ = 0, spawnTimer = 0, score = 0;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function flap() {
      if (dead) { reset(); return; }
      vy = -10.6;
      playSfx("blip");
      spawnBurst(0, by, 40, "#fde047", 8);
    }

    function reset() {
      by = -20; vy = 0; pipes = []; dead = false; spd = 7.2; worldZ = 0; spawnTimer = 25; score = 0;
      particles.length = 0;
      reportScore(0);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && (k === " " || k === "w" || k === "arrowup")) flap();
      if (!wasDown && k === "r") reset();
    });

    const onPointerDown = (e) => { e.preventDefault(); flap(); };
    eng.canvas.addEventListener("pointerdown", onPointerDown);

    reset();
    let raf = 0;

    function step() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#090d1e");
      bg.addColorStop(0.55, "#1e1b4b");
      bg.addColorStop(1, "#0f172a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 18;
      cam.y = -24 + by * 0.25;
      cam.z = -255;
      cam.yaw = 0.03;
      cam.pitch = 0.05;
      cam.fov = 560;

      if (!dead) {
        vy += 0.56;
        by += vy;
        worldZ += spd;
        spd = Math.min(12.2, spd + 0.0018);

        if (by > 132) {
          by = 132;
          dead = true;
          playSfx("hit");
          spawnBurst(0, by, 40, "#fb7185", 24);
        }
        if (by < -165) {
          by = -165;
          vy = 0;
        }

        spawnTimer--;
        if (spawnTimer <= 0) {
          const gapCenter = (Math.random() - 0.5) * 125;
          const gapHalf = Math.max(46, 62 - score * 0.25);
          pipes.push({
            z: worldZ + 1150,
            gapCenter,
            gapHalf,
            bobAmp: Math.random() < 0.35 ? 24 : 0,
            bobPhase: Math.random() * Math.PI * 2,
            passed: false,
            orbTaken: false
          });
          spawnTimer = 64;
        }
      }

      drawWorldGrid3D(142, -120, 1250, 180, 60, worldZ, "rgba(15, 23, 42, 0.85)", "rgba(56, 189, 248, 0.2)");

      const drawables = [];

      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        const pz = p.z - worldZ;
        const cy = p.gapCenter + (p.bobAmp ? Math.sin(worldZ * 0.012 + p.bobPhase) * p.bobAmp : 0);
        const topBot = cy - p.gapHalf;
        const botTop = cy + p.gapHalf;
        const ceilY = -190;
        const floorY = 142;

        drawables.push({
          z: pz,
          fn: () => {
            if (topBot > ceilY) {
              const hTop = topBot - ceilY;
              drawCuboid3D(0, ceilY + hTop / 2, pz, 56, hTop, 56, { top: "#bbf7d0", front: "#22c55e", side: "#15803d" });
            }
            if (floorY > botTop) {
              const hBot = floorY - botTop;
              drawCuboid3D(0, botTop + hBot / 2, pz, 56, hBot, 56, { top: "#bbf7d0", front: "#22c55e", side: "#15803d" });
            }
            if (!p.orbTaken) {
              drawSphere3D(0, cy, pz, 10, "#fef9c3", "#facc15", "#ca8a04", "#facc15");
            }
          }
        });

        if (!dead && !p.orbTaken && Math.abs(pz - 40) < 28 && Math.abs(by - cy) < 22) {
          p.orbTaken = true;
          addScore(3);
          playSfx("score");
          spawnBurst(0, cy, pz, "#facc15", 12);
        }

        if (!dead && pz < 68 && pz > 12) {
          if (by - 15 < topBot || by + 15 > botTop) {
            dead = true;
            playSfx("hit");
            spawnBurst(0, by, 40, "#fb7185", 26);
          }
        }

        if (!p.passed && pz < 10) {
          p.passed = true;
          addScore(1);
          playSfx("score");
        }
        if (pz < -180) pipes.splice(i, 1);
      }

      drawables.push({
        z: 40,
        fn: () => {
          drawSphere3D(0, by, 40, 16, "#fef9c3", "#f59e0b", "#b45309", "#f59e0b");
          const wingY = by - 4 + Math.sin(worldZ * 0.25) * 7;
          drawCuboid3D(-18, wingY, 40, 18, 7, 14, { top: "#ffffff", front: "#e2e8f0", side: "#94a3b8" });
        }
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();
      if (dead) drawOverlay("WING DOWN", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onPointerDown);
    };
  };
    // ===========================================================================
  // 6. CROSSY HOP — 3D Grid Hopping Across Highway Lanes & River Logs,
  //    Vehicle Traffic, Log Riding, Water Splash & Forward Progress Scoring
  // ===========================================================================
  Reg["crossy-hop"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const STEP = 58, COLS = 7;
    let gx = 0, gz = 0, px = 0, pz = 0, hopY = 0, hopVy = 0, ridingLog = null;
    let dead = false, maxRow = 0, score = 0, frame = 0;
    let rows = [];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function makeRow(rowIndex) {
      if (rowIndex <= 2) {
        return { idx: rowIndex, type: "grass", cars: [], logs: [], trees: rowIndex === 0 ? [-3, 3] : [] };
      }
      const r = Math.random();
      if (r < 0.25) {
        const trees = [];
        for (let c = -3; c <= 3; c++) {
          if (Math.random() < 0.22) trees.push(c);
        }
        return { idx: rowIndex, type: "grass", cars: [], logs: [], trees };
      }
      if (r < 0.65) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const spd = (2.2 + Math.random() * 2.8 + Math.min(3.5, rowIndex * 0.04)) * dir;
        const cars = [];
        const count = 2 + Math.floor(Math.random() * 2);
        const span = (COLS + 4) * STEP;
        for (let i = 0; i < count; i++) {
          cars.push({
            x: -span / 2 + (i / count) * span + Math.random() * 50,
            w: 52 + Math.floor(Math.random() * 28),
            h: 32,
            d: 36,
            spd,
            color: i % 2 === 0 ? { top: "#fecaca", front: "#ef4444", side: "#991b1b" } : { top: "#fed7aa", front: "#f97316", side: "#9a3412" }
          });
        }
        return { idx: rowIndex, type: "road", cars, logs: [], trees: [] };
      } else {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const spd = (1.6 + Math.random() * 2.1) * dir;
        const logs = [];
        const count = 2;
        const span = (COLS + 4) * STEP;
        for (let i = 0; i < count; i++) {
          logs.push({
            x: -span / 2 + (i / count) * span + Math.random() * 40,
            w: 118,
            h: 16,
            d: 44,
            spd
          });
        }
        return { idx: rowIndex, type: "river", cars: [], logs, trees: [] };
      }
    }

    function ensureRows() {
      const minNeeded = Math.max(-4, gz - 5);
      const maxNeeded = gz + 16;
      rows = rows.filter((r) => r.idx >= minNeeded && r.idx <= maxNeeded);
      const existing = {};
      for (let i = 0; i < rows.length; i++) existing[rows[i].idx] = true;
      for (let idx = minNeeded; idx <= maxNeeded; idx++) {
        if (!existing[idx]) rows.push(makeRow(idx));
      }
      rows.sort((a, b) => a.idx - b.idx);
    }

    function getRow(idx) {
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].idx === idx) return rows[i];
      }
      return null;
    }

    function tryHop(dx, dz) {
      if (dead) return;
      const ngz = gz + dz;
      if (ngz < maxRow - 5) return;
      const targetRow = getRow(ngz);
      if (targetRow && targetRow.type === "grass") {
        const approxCol = Math.round((px + dx * STEP) / STEP);
        if (targetRow.trees.indexOf(approxCol) !== -1) return;
      }
      gx += dx;
      gz = ngz;
      px = gx * STEP;
      pz = gz * STEP;
      hopVy = -8.5;
      ridingLog = null;
      playSfx("blip");
      if (gz > maxRow) {
        maxRow = gz;
        addScore(1);
        playSfx("score");
      }
      ensureRows();
    }

    function reset() {
      gx = 0; gz = 0; px = 0; pz = 0; hopY = 0; hopVy = 0; ridingLog = null;
      dead = false; maxRow = 0; score = 0; frame = 0; rows = [];
      particles.length = 0;
      reportScore(0);
      ensureRows();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (dead) {
        if (!wasDown && (k === " " || k === "enter")) reset();
        return;
      }
      if (!wasDown && (k === "arrowup" || k === "w")) tryHop(0, 1);
      if (!wasDown && (k === "arrowdown" || k === "s")) tryHop(0, -1);
      if (!wasDown && (k === "arrowleft" || k === "a")) tryHop(-1, 0);
      if (!wasDown && (k === "arrowright" || k === "d")) tryHop(1, 0);
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#071326");
      sky.addColorStop(0.6, "#0f294a");
      sky.addColorStop(1, "#091322");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      cam.x = px * 0.55;
      cam.y = -155;
      cam.z = pz - 265;
      cam.yaw = -px * 0.0008;
      cam.pitch = 0.42;
      cam.fov = 550;

      if (!dead) {
        if (hopY < 0 || hopVy < 0) {
          hopY += hopVy;
          hopVy += 0.85;
          if (hopY >= 0) { hopY = 0; hopVy = 0; }
        }
        if (gz < maxRow - 5) {
          dead = true;
          playSfx("hit");
        }
      }

      const drawables = [];
      const rowSpan = (COLS + 3) * STEP;

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const rz = (r.idx - gz) * STEP + 40;
        if (rz < -220 || rz > 960) continue;

        const pal = r.type === "grass"
          ? { top: "#4ade80", front: "#16a34a", side: "#14532d" }
          : (r.type === "road"
            ? { top: "#334155", front: "#1e293b", side: "#0f172a" }
            : { top: "#38bdf8", front: "#0284c7", side: "#0369a1" });

        drawables.push({
          z: rz,
          fn: () => drawCuboid3D(0, 22, rz, rowSpan, 12, STEP - 2, pal)
        });

        for (let t = 0; t < r.trees.length; t++) {
          const tx = r.trees[t] * STEP;
          drawables.push({
            z: rz,
            fn: () => drawCuboid3D(tx, 2, rz, 34, 34, 34, { top: "#86efac", front: "#15803d", side: "#14532d" })
          });
        }

        for (let c = 0; c < r.cars.length; c++) {
          const car = r.cars[c];
          if (!dead) {
            car.x += car.spd;
            const limit = rowSpan * 0.52;
            if (car.x > limit) car.x = -limit;
            if (car.x < -limit) car.x = limit;
          }
          drawables.push({
            z: rz,
            fn: () => drawCuboid3D(car.x, 16 - car.h / 2, rz, car.w, car.h, car.d, car.color)
          });

          if (!dead && r.idx === gz && hopY > -14 && Math.abs(px - car.x) < car.w * 0.5 + 14) {
            dead = true;
            playSfx("hit");
            spawnBurst(px, 6, 40, "#ef4444", 24);
          }
        }

        let onAnyLog = false;
        for (let l = 0; l < r.logs.length; l++) {
          const lg = r.logs[l];
          if (!dead) {
            lg.x += lg.spd;
            const limit = rowSpan * 0.52;
            if (lg.x > limit) lg.x = -limit;
            if (lg.x < -limit) lg.x = limit;
          }
          drawables.push({
            z: rz,
            fn: () => drawCuboid3D(lg.x, 20, rz, lg.w, lg.h, lg.d, { top: "#d97706", front: "#92400e", side: "#78350f" })
          });

          if (!dead && r.idx === gz && hopY >= -2 && Math.abs(px - lg.x) < lg.w * 0.5 + 8) {
            onAnyLog = true;
            px += lg.spd;
            gx = px / STEP;
          }
        }

        if (!dead && r.idx === gz && r.type === "river" && hopY >= -2 && !onAnyLog) {
          dead = true;
          playSfx("hit");
          spawnBurst(px, 16, 40, "#38bdf8", 22);
        }
      }

      if (Math.abs(px) > (COLS / 2 + 1) * STEP && !dead) {
        dead = true;
        playSfx("hit");
      }

      drawables.push({
        z: 40,
        fn: () => drawCuboid3D(px, 6 + hopY, 40, 28, 28, 28, { top: "#fef9c3", front: "#facc15", side: "#ca8a04" })
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();
      if (dead) drawOverlay("HOP ENDED", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 7. COLOR SWITCHER — 3D Rotating Color Gates, Color-Orb Swaps,
  //    Bounce Physics & Matching-Color Gate Pass Scoring
  // ===========================================================================
  Reg["color-switcher"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const PALETTES = [
      { top: "#fecdd3", front: "#f43f5e", side: "#9f1239", hex: "#f43f5e" },
      { top: "#bae6fd", front: "#0ea5e9", side: "#0369a1", hex: "#0ea5e9" },
      { top: "#fef08a", front: "#eab308", side: "#a16207", hex: "#eab308" },
      { top: "#bbf7d0", front: "#22c55e", side: "#15803d", hex: "#22c55e" }
    ];

    let by = 0, vy = 0, colorIdx = 0, speed = 8.4, worldZ = 0, dead = false, score = 0;
    let gates = [], switchers = [];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnSet(zPos) {
      const gateColor = Math.floor(Math.random() * PALETTES.length);
      gates.push({
        z: zPos,
        colorIdx: gateColor,
        armOffset: Math.sin(zPos * 0.01) * 55,
        armDir: Math.random() < 0.5 ? 1 : -1,
        passed: false
      });
      switchers.push({
        z: zPos + 210,
        taken: false
      });
    }

    function bounce() {
      if (dead) { reset(); return; }
      vy = -11.4;
      playSfx("blip");
      spawnBurst(0, by, 40, PALETTES[colorIdx].hex, 9);
    }

    function reset() {
      by = 0; vy = 0; colorIdx = Math.floor(Math.random() * PALETTES.length);
      speed = 8.4; worldZ = 0; dead = false; score = 0; gates = []; switchers = [];
      particles.length = 0;
      reportScore(0);
      for (let z = 620; z < 2100; z += 420) spawnSet(z);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && (k === " " || k === "w" || k === "arrowup")) bounce();
      if (!wasDown && k === "r") reset();
    });

    const onPointerDown = (e) => { e.preventDefault(); bounce(); };
    eng.canvas.addEventListener("pointerdown", onPointerDown);

    reset();
    let raf = 0;

    function step() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#050711");
      bg.addColorStop(0.55, "#111827");
      bg.addColorStop(1, "#030712");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = -58 + by * 0.25;
      cam.z = -245;
      cam.yaw = 0;
      cam.pitch = 0.14;
      cam.fov = 560;

      if (!dead) {
        vy += 0.58;
        by += vy;
        if (by > 115) { by = 115; vy = -11.2; }
        if (by < -145) { by = -145; vy = 2; }

        worldZ += speed;
        speed = Math.min(15.5, speed + 0.0022);

        let maxZ = 0;
        for (let i = 0; i < gates.length; i++) if (gates[i].z > maxZ) maxZ = gates[i].z;
        if (maxZ - worldZ < 1400) spawnSet(Math.max(worldZ + 900, maxZ + 420));
      }

      drawWorldGrid3D(125, -120, 1450, 220, 65, worldZ, "rgba(15, 23, 42, 0.85)", "rgba(148, 163, 184, 0.2)");

      const drawables = [];

      for (let i = switchers.length - 1; i >= 0; i--) {
        const sw = switchers[i];
        const sz = sw.z - worldZ;
        if (!sw.taken) {
          drawables.push({
            z: sz,
            fn: () => drawSphere3D(0, by * 0.4, sz, 15, "#ffffff", "#e2e8f0", "#64748b", "#ffffff")
          });
          if (!dead && Math.abs(sz - 40) < 34) {
            sw.taken = true;
            colorIdx = (colorIdx + 1 + Math.floor(Math.random() * (PALETTES.length - 1))) % PALETTES.length;
            addScore(3);
            playSfx("score");
            spawnBurst(0, by, 40, PALETTES[colorIdx].hex, 16);
          }
        }
        if (sz < -180 || sw.taken) switchers.splice(i, 1);
      }

      for (let i = gates.length - 1; i >= 0; i--) {
        const g = gates[i];
        const gz = g.z - worldZ;
        if (!dead) {
          g.armOffset += g.armDir * 1.4;
          if (Math.abs(g.armOffset) > 65) g.armDir *= -1;
        }
        const pal = PALETTES[g.colorIdx];
        const barY = g.armOffset;

        drawables.push({
          z: gz,
          fn: () => {
            drawCuboid3D(-85, barY, gz, 110, 24, 24, pal);
            drawCuboid3D(85, barY, gz, 110, 24, 24, pal);
          }
        });

        if (!dead && gz < 66 && gz > 14 && Math.abs(by - barY) < 28) {
          if (colorIdx !== g.colorIdx) {
            dead = true;
            playSfx("hit");
            spawnBurst(0, by, 40, pal.hex, 28);
          } else if (!g.passed) {
            g.passed = true;
            addScore(10);
            playSfx("score");
            spawnBurst(0, by, 40, pal.hex, 14);
          }
        }

        if (!g.passed && gz < 10) {
          g.passed = true;
          addScore(5);
        }
        if (gz < -180) gates.splice(i, 1);
      }

      const curPal = PALETTES[colorIdx];
      drawables.push({
        z: 40,
        fn: () => drawSphere3D(0, by, 40, 17, "#ffffff", curPal.hex, curPal.side, curPal.hex)
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();
      if (dead) drawOverlay("COLOR MISMATCH", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onPointerDown);
    };
  };

  // ===========================================================================
  // 8. MOTO STUNT X3M — 3D Motocross Stunt Track, Throttle & Air Pitch,
  //    Wave Ramps, Landing Angle Check & Backflip/Stunt Bonus Points
  // ===========================================================================
  Reg["moto-stunt-x3m"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let speed = 10.5, worldZ = 0, bikeY = 0, bikeVy = 0, pitchAngle = 0, airSpin = 0, grounded = true, dead = false, score = 0, frame = 0;
    let hills = [];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function terrainHeightAt(worldPos) {
      const h1 = Math.sin(worldPos * 0.0085) * 44;
      const h2 = Math.cos(worldPos * 0.021) * 18;
      return -(h1 + h2);
    }

    function reset() {
      speed = 10.5; worldZ = 0; bikeY = terrainHeightAt(40); bikeVy = 0;
      pitchAngle = 0; airSpin = 0; grounded = true; dead = false; score = 0; frame = 0;
      hills = [];
      particles.length = 0;
      reportScore(0);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#090d16");
      sky.addColorStop(0.55, "#1e1b4b");
      sky.addColorStop(1, "#311042");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      cam.x = 24;
      cam.y = -76 + bikeY * 0.35;
      cam.z = -240;
      cam.yaw = 0.04;
      cam.pitch = 0.14;
      cam.fov = 560;

      if (!dead) {
        const up = inp.keys["arrowup"] || inp.keys["w"];
        const down = inp.keys["arrowdown"] || inp.keys["s"];
        const tiltL = inp.keys["arrowleft"] || inp.keys["a"];
        const tiltR = inp.keys["arrowright"] || inp.keys["d"];

        if (up) speed = Math.min(20, speed + 0.22);
        else if (down) speed = Math.max(5.5, speed - 0.25);
        else speed += (10.5 - speed) * 0.03;

        const curGround = terrainHeightAt(worldZ + 40);
        const nextGround = terrainHeightAt(worldZ + 40 + speed * 2);
        const slopeDelta = nextGround - curGround;

        if (grounded) {
          bikeY = curGround;
          bikeVy = 0;
          pitchAngle = Math.atan2(slopeDelta, speed * 2);
          if (slopeDelta < -2.6 && speed > 9.5) {
            grounded = false;
            bikeVy = slopeDelta * 2.3 - 3.2;
            airSpin = 0;
            playSfx("blip");
          }
        } else {
          bikeVy += 0.62;
          bikeY += bikeVy;
          if (tiltL) { pitchAngle -= 0.065; airSpin -= 0.065; }
          if (tiltR) { pitchAngle += 0.065; airSpin += 0.065; }

          if (Math.abs(airSpin) >= Math.PI * 1.75) {
            airSpin = 0;
            addScore(25);
            playSfx("score");
            spawnBurst(0, bikeY, 40, "#facc15", 16);
          }

          if (bikeY >= curGround) {
            bikeY = curGround;
            bikeVy = 0;
            grounded = true;
            const normPitch = ((pitchAngle % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
            if (Math.abs(normPitch) > 1.15) {
              dead = true;
              playSfx("hit");
              spawnBurst(0, bikeY, 40, "#ef4444", 28);
            } else {
              pitchAngle = Math.atan2(slopeDelta, speed * 2);
              addScore(10);
              playSfx("score");
              spawnBurst(0, bikeY + 10, 40, "#38bdf8", 10);
            }
          }
        }

        worldZ += speed;
        if (frame % 8 === 0) addScore(1);
      }

      drawWorldGrid3D(68, -120, 1350, 190, 65, worldZ, "rgba(15, 23, 42, 0.72)", "rgba(251, 146, 60, 0.2)");

      const drawables = [];
      for (let z = 1200; z >= -80; z -= 65) {
        const ty = terrainHeightAt(worldZ + z);
        drawables.push({
          z,
          fn: () => drawCuboid3D(0, ty + 14, z, 150, 14, 66, { top: "#fdba74", front: "#ea580c", side: "#7c2d12" })
        });
      }

      drawables.push({
        z: 40,
        fn: () => {
          const noseLift = Math.sin(pitchAngle) * 18;
          drawCuboid3D(0, bikeY - 12 - noseLift * 0.4, 40, 22, 18, 44, { top: "#fde047", front: "#f97316", side: "#9a3412" });
          drawSphere3D(0, bikeY + 2 - noseLift, 60, 10, "#e2e8f0", "#475569", "#0f172a");
          drawSphere3D(0, bikeY + 2 + noseLift, 20, 10, "#e2e8f0", "#475569", "#0f172a");
        }
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Speed: " + speed.toFixed(1) + "   State: " + (grounded ? "GROUNDED" : "AIR STUNT"), 18, 26);

      if (dead) drawOverlay("BAD LANDING", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };
    // ===========================================================================
  // 9. DRIFT BOSS — 3D Elevated Zig-Zag Track, Hold-to-Drift Cornering,
  //    Boost Gems & Off-Track Drop Physics
  // ===========================================================================
  Reg["drift-boss"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let cx = 0, dir = 1, speed = 8.8, worldZ = 0, dead = false, fallY = 0, score = 0, frame = 0;
    let tiles = [], gems = [], pointerHold = false;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function ensureTrack() {
      if (tiles.length === 0) {
        for (let i = 0; i < 26; i++) {
          const z = i * 68;
          const x = i > 6 ? Math.sin(i * 0.55) * 95 : 0;
          tiles.push({ z, x, w: 124, d: 68 });
        }
      }
      while (tiles[tiles.length - 1].z - worldZ < 1550) {
        const prev = tiles[tiles.length - 1];
        const nextZ = prev.z + 68;
        const turnStep = (Math.random() < 0.35 ? (Math.random() < 0.5 ? -1 : 1) : 0) * 34;
        const nextX = Math.max(-155, Math.min(155, prev.x + turnStep));
        tiles.push({ z: nextZ, x: nextX, w: 124, d: 68 });
        if (Math.random() < 0.45) {
          gems.push({ x: nextX, y: -14, z: nextZ, taken: false });
        }
      }
      while (tiles.length > 0 && tiles[0].z - worldZ < -220) {
        tiles.shift();
      }
    }

    function reset() {
      cx = 0; dir = 1; speed = 8.8; worldZ = 0; dead = false; fallY = 0;
      score = 0; frame = 0; tiles = []; gems = []; pointerHold = false;
      particles.length = 0;
      reportScore(0);
      ensureTrack();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    const onDown = (e) => { e.preventDefault(); if (dead) reset(); else pointerHold = true; };
    const onUp = () => { pointerHold = false; };
    eng.canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#070b16");
      bg.addColorStop(0.6, "#111c33");
      bg.addColorStop(1, "#050811");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = cx * 0.65;
      cam.y = -112 + fallY * 0.4;
      cam.z = -245;
      cam.yaw = -cx * 0.0011;
      cam.pitch = 0.28;
      cam.fov = 560;

      if (!dead) {
        const driftingRight = inp.keys[" "] || pointerHold;
        dir = driftingRight ? 1 : -1;
        cx += dir * (speed * 0.58);
        worldZ += speed;
        speed = Math.min(16.5, speed + 0.0028);
        if (frame % 8 === 0) addScore(1);
        ensureTrack();

        let supported = false;
        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          const tz = t.z - worldZ;
          if (tz < 72 && tz > 6 && Math.abs(cx - t.x) <= t.w * 0.5 + 10) {
            supported = true;
            break;
          }
        }
        if (!supported && worldZ > 120) {
          dead = true;
          playSfx("hit");
          spawnBurst(cx, 0, 40, "#fb7185", 24);
        }
      } else {
        fallY += 7.5;
      }

      drawWorldGrid3D(72, -140, 1550, 240, 70, worldZ, "rgba(10, 16, 30, 0.55)", "rgba(56, 189, 248, 0.14)");

      const drawables = [];
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        const tz = t.z - worldZ;
        drawables.push({
          z: tz,
          fn: () => drawCuboid3D(t.x, 16, tz, t.w, 16, t.d - 3, {
            top: i % 2 === 0 ? "#cbd5e1" : "#94a3b8",
            front: "#475569",
            side: "#1e293b"
          })
        });
      }

      for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i];
        const gz = g.z - worldZ;
        if (!g.taken) {
          drawables.push({
            z: gz,
            fn: () => drawSphere3D(g.x, g.y + Math.sin(frame * 0.1 + i) * 4, gz, 11, "#fef9c3", "#facc15", "#ca8a04", "#facc15")
          });
          if (!dead && Math.abs(gz - 40) < 34 && Math.abs(cx - g.x) < 34) {
            g.taken = true;
            addScore(12);
            playSfx("score");
            spawnBurst(g.x, g.y, gz, "#facc15", 14);
          }
        }
        if (gz < -200 || g.taken) gems.splice(i, 1);
      }

      drawables.push({
        z: 40,
        fn: () => drawCuboid3D(cx, -2 + fallY, 40, 26, 16, 44, {
          top: "#fed7aa",
          front: dir > 0 ? "#ff6a1a" : "#38bdf8",
          side: "#7c2d12"
        })
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();
      if (dead) drawOverlay("DRIFTED OFF EDGE", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  };

  // ===========================================================================
  // 10. DEVIL LEVEL — 3D Tricky Platformer with Fake/Shifting Hazards,
  //     Spring Pads, Moving Blocks & Precision Jumps
  // ===========================================================================
  Reg["devil-level"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let px = -140, py = 0, vx = 0, vy = 0, onGround = false, dead = false, score = 0, level = 1, frame = 0;
    let platforms = [], spikes = [], goal = { x: 210, y: -60, z: 40 };

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function buildLevel(lvl) {
      px = -150; py = 0; vx = 0; vy = 0; onGround = false; dead = false;
      platforms = [
        { x: -130, y: 20, z: 40, w: 130, h: 20, d: 70, kind: "solid" },
        { x: 15, y: -5, z: 40, w: 95, h: 18, d: 70, kind: lvl % 2 === 0 ? "popSpike" : "solid", triggerX: -10, popped: false },
        { x: 120, y: -32, z: 40, w: 95, h: 18, d: 70, kind: "moving", baseX: 120, amp: 32, phase: lvl },
        { x: 225, y: -62, z: 40, w: 110, h: 20, d: 70, kind: "solid" }
      ];
      spikes = [
        { x: 55, y: -22, z: 40, w: 26, h: 22, d: 26, hidden: lvl % 2 === 0, popDist: 38 }
      ];
      goal = { x: 245, y: -92, z: 40 };
    }

    function reset() {
      level = 1; score = 0; frame = 0;
      particles.length = 0;
      reportScore(0);
      buildLevel(level);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
      if (!wasDown && !dead && (k === " " || k === "w" || k === "arrowup") && onGround) {
        vy = -12.2;
        onGround = false;
        playSfx("blip");
        spawnBurst(px, py, 40, "#38bdf8", 8);
      }
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#120614");
      bg.addColorStop(0.55, "#280a1c");
      bg.addColorStop(1, "#09040c");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = px * 0.45;
      cam.y = -55 + py * 0.25;
      cam.z = -275;
      cam.yaw = 0;
      cam.pitch = 0.14;
      cam.fov = 560;

      if (!dead) {
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        if (left) vx -= 0.9;
        if (right) vx += 0.9;
        vx *= 0.82;
        px += vx;

        vy += 0.65;
        py += vy;
        onGround = false;

        for (let i = 0; i < platforms.length; i++) {
          const p = platforms[i];
          if (p.kind === "moving") {
            p.x = p.baseX + Math.sin(frame * 0.04 + p.phase) * p.amp;
          }
          const topY = p.y - p.h / 2;
          if (vy >= 0 && Math.abs(px - p.x) < p.w * 0.5 + 12 && py + 14 >= topY && py + 14 <= topY + 22) {
            py = topY - 14;
            vy = 0;
            onGround = true;
          }
        }

        for (let i = 0; i < spikes.length; i++) {
          const sp = spikes[i];
          if (sp.hidden && Math.abs(px - sp.x) < sp.popDist) {
            sp.hidden = false;
            playSfx("blip");
          }
          if (!sp.hidden && Math.abs(px - sp.x) < 22 && Math.abs(py - sp.y) < 22) {
            dead = true;
            playSfx("hit");
            spawnBurst(px, py, 40, "#fb7185", 24);
          }
        }

        if (py > 140) {
          dead = true;
          playSfx("hit");
        }

        if (Math.hypot(px - goal.x, py - goal.y) < 34) {
          level++;
          addScore(50);
          playSfx("score");
          spawnBurst(goal.x, goal.y, 40, "#4ade80", 24);
          buildLevel(level);
        }
      }

      drawWorldGrid3D(95, -80, 220, 320, 60, 0, "rgba(24, 9, 28, 0.75)", "rgba(244, 63, 94, 0.18)");

      const drawables = [];
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        drawables.push({
          z: p.z,
          fn: () => drawCuboid3D(p.x, p.y, p.z, p.w, p.h, p.d, {
            top: "#e2e8f0",
            front: p.kind === "moving" ? "#a855f7" : "#475569",
            side: "#1e293b"
          })
        });
      }

      for (let i = 0; i < spikes.length; i++) {
        const sp = spikes[i];
        if (!sp.hidden) {
          drawables.push({
            z: sp.z,
            fn: () => drawCuboid3D(sp.x, sp.y, sp.z, sp.w, sp.h, sp.d, {
              top: "#fecdd3",
              front: "#e11d48",
              side: "#881337"
            })
          });
        }
      }

      drawables.push({
        z: goal.z,
        fn: () => drawSphere3D(goal.x, goal.y, goal.z, 15, "#dcfce7", "#22c55e", "#15803d", "#22c55e")
      });

      drawables.push({
        z: 40,
        fn: () => drawCuboid3D(px, py, 40, 26, 26, 26, {
          top: "#bae6fd",
          front: "#0ea5e9",
          side: "#0369a1"
        })
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Level: " + level + "   Reach the green orb", 18, 26);

      if (dead) drawOverlay("TROLLED BY LEVEL " + level, "Press Space / Enter / R to Retry");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };
    // ===========================================================================
  // 11. COUNT MASTERS — 3D Crowd Runner with Math Gates (+ / x / - / ÷),
  //     Formation Steering, Enemy Squad Battles & Boss Clash
  // ===========================================================================
  Reg["count-masters"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let crowd = 5, cx = 0, targetX = 0, speed = 11.0, worldZ = 0, frame = 0, dead = false, score = 0;
    let gates = [], enemies = [];
    const HALF_W = 165;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function applyGateOp(cur, op, val) {
      if (op === "+") return cur + val;
      if (op === "-") return Math.max(0, cur - val);
      if (op === "x") return cur * val;
      if (op === "/") return Math.max(1, Math.floor(cur / Math.max(1, val)));
      return cur;
    }

    function spawnWave(zPos) {
      const ops = ["+", "x", "-", "/"];
      const leftOp = ops[Math.floor(Math.random() * ops.length)];
      const rightOp = ops[Math.floor(Math.random() * ops.length)];
      const leftVal = leftOp === "x" || leftOp === "/" ? 2 : (3 + Math.floor(Math.random() * 8));
      const rightVal = rightOp === "x" || rightOp === "/" ? 2 : (3 + Math.floor(Math.random() * 8));

      gates.push({
        z: zPos,
        left: { x: -82, op: leftOp, val: leftVal, used: false },
        right: { x: 82, op: rightOp, val: rightVal, used: false }
      });

      if (Math.random() < 0.78) {
        const count = Math.max(3, Math.min(28, Math.round(crowd * (0.55 + Math.random() * 0.75))));
        enemies.push({
          x: (Math.random() - 0.5) * 180,
          z: zPos + 240,
          count,
          alive: true
        });
      }
    }

    function reset() {
      crowd = 5; cx = 0; targetX = 0; speed = 11.0; worldZ = 0; frame = 0; dead = false; score = 0;
      gates = []; enemies = [];
      particles.length = 0;
      reportScore(0);
      for (let z = 620; z < 2300; z += 440) spawnWave(z);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    const onPointerMove = (e) => {
      const rect = eng.canvas.getBoundingClientRect();
      const norm = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      targetX = norm * (HALF_W - 24);
    };
    const onPointerDown = (e) => {
      if (dead) { reset(); return; }
      onPointerMove(e);
    };
    eng.canvas.addEventListener("pointermove", onPointerMove);
    eng.canvas.addEventListener("pointerdown", onPointerDown);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#050b18");
      bg.addColorStop(0.55, "#0f172a");
      bg.addColorStop(1, "#020617");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = cx * 0.5;
      cam.y = -115;
      cam.z = -255;
      cam.yaw = -cx * 0.001;
      cam.pitch = 0.28;
      cam.fov = 560;

      if (!dead) {
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        if (left) targetX -= 6.5;
        if (right) targetX += 6.5;
        targetX = Math.max(-HALF_W + 24, Math.min(HALF_W - 24, targetX));
        cx += (targetX - cx) * 0.22;

        worldZ += speed;
        speed = Math.min(18, speed + 0.0028);
        if (frame % 10 === 0) addScore(1);

        let maxZ = 0;
        for (let i = 0; i < gates.length; i++) if (gates[i].z > maxZ) maxZ = gates[i].z;
        if (maxZ - worldZ < 1500) spawnWave(Math.max(worldZ + 900, maxZ + 440));
      }

      drawWorldGrid3D(20, -140, 1550, HALF_W, 55, worldZ, "rgba(15, 23, 42, 0.88)", "rgba(56, 189, 248, 0.22)");

      const drawables = [];

      for (let i = gates.length - 1; i >= 0; i--) {
        const g = gates[i];
        const gz = g.z - worldZ;
        const sides = [g.left, g.right];

        for (let s = 0; s < sides.length; s++) {
          const sd = sides[s];
          const isGood = sd.op === "+" || sd.op === "x";
          const pal = isGood
            ? { top: "#bae6fd", front: "#0284c7", side: "#0369a1" }
            : { top: "#fecdd3", front: "#e11d48", side: "#881337" };

          drawables.push({
            z: gz,
            fn: () => {
              drawCuboid3D(sd.x, -26, gz, 136, 86, 14, pal);
              const p = eng.project3D(sd.x, -30, gz - 8);
              if (p) {
                ctx.save();
                ctx.fillStyle = "#ffffff";
                ctx.font = "900 " + Math.max(12, Math.round(24 * p.scale)) + "px sans-serif";
                ctx.textAlign = "center";
                ctx.fillText(sd.op + sd.val, p.sx, p.sy);
                ctx.restore();
              }
            }
          });

          if (!dead && !sd.used && gz < 72 && gz > 14 && Math.abs(cx - sd.x) < 74) {
            sd.used = true;
            g.left.used = true;
            g.right.used = true;
            const prevCrowd = crowd;
            crowd = applyGateOp(crowd, sd.op, sd.val);
            addScore(Math.max(5, Math.abs(crowd - prevCrowd) * 4));
            playSfx(crowd >= prevCrowd ? "score" : "hit");
            spawnBurst(cx, 6, 40, isGood ? "#38bdf8" : "#fb7185", 16);
            if (crowd <= 0) {
              dead = true;
              playSfx("hit");
            }
          }
        }
        if (gz < -200) gates.splice(i, 1);
      }

      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        if (!dead) en.z -= speed * 0.22;
        const ez = en.z - worldZ;

        if (en.alive) {
          drawables.push({
            z: ez,
            fn: () => {
              const cols = Math.min(5, Math.max(2, Math.ceil(Math.sqrt(en.count))));
              const shown = Math.min(18, en.count);
              for (let k = 0; k < shown; k++) {
                const ox = ((k % cols) - (cols - 1) / 2) * 18;
                const oz = Math.floor(k / cols) * 16;
                drawCuboid3D(en.x + ox, 10, ez + oz, 13, 20, 13, {
                  top: "#fecaca",
                  front: "#ef4444",
                  side: "#991b1b"
                });
              }
              const p = eng.project3D(en.x, -22, ez);
              if (p) {
                ctx.fillStyle = "#fca5a5";
                ctx.font = "800 " + Math.max(11, Math.round(16 * p.scale)) + "px sans-serif";
                ctx.textAlign = "center";
                ctx.fillText(String(en.count), p.sx, p.sy);
              }
            }
          });

          if (!dead && ez < 76 && ez > 12 && Math.abs(cx - en.x) < 62) {
            en.alive = false;
            if (crowd > en.count) {
              const lost = en.count;
              crowd -= lost;
              addScore(lost * 8);
              playSfx("score");
              spawnBurst(en.x, 8, ez, "#38bdf8", 22);
            } else {
              crowd = 0;
              dead = true;
              playSfx("hit");
              spawnBurst(cx, 8, 40, "#ef4444", 30);
            }
          }
        }
        if (ez < -220 || !en.alive) enemies.splice(i, 1);
      }

      drawables.push({
        z: 40,
        fn: () => {
          const cols = Math.min(6, Math.max(2, Math.ceil(Math.sqrt(Math.max(1, crowd)))));
          const shown = Math.min(24, Math.max(1, crowd));
          for (let k = 0; k < shown; k++) {
            const ox = ((k % cols) - (cols - 1) / 2) * 16;
            const oz = Math.floor(k / cols) * 14;
            drawCuboid3D(cx + ox, 10, 40 + oz, 12, 20, 12, {
              top: "#bae6fd",
              front: "#2563eb",
              side: "#1e3a8a"
            });
          }
          const p = eng.project3D(cx, -24, 40);
          if (p) {
            ctx.fillStyle = "#93c5fd";
            ctx.font = "800 " + Math.max(12, Math.round(17 * p.scale)) + "px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("x" + crowd, p.sx, p.sy);
          }
        }
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Squad Size: " + crowd, 18, 26);

      if (dead) drawOverlay("SQUAD WIPED OUT", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointermove", onPointerMove);
      eng.canvas.removeEventListener("pointerdown", onPointerDown);
    };
  };

  // ===========================================================================
  // 12. HELIX DROP — 3D Rotating Spiral Tower, Slotted Platforms,
  //     Hazard Segments, Smash Drops & Floor-Clear Scoring
  // ===========================================================================
  Reg["helix-drop"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawPoly3D, drawCuboid3D, drawSphere3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let towerYaw = 0, ballY = -120, ballVy = 0, dead = false, score = 0, floorCleared = 0, frame = 0;
    let disks = [];
    const TOWER_R = 112, SEGS = 12;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function makeDisk(index) {
      const y = index * 92;
      const gapStart = Math.floor(Math.random() * SEGS);
      const gapLen = 2 + Math.floor(Math.random() * 2);
      const segs = [];
      for (let s = 0; s < SEGS; s++) {
        let inGap = false;
        for (let g = 0; g < gapLen; g++) {
          if ((gapStart + g) % SEGS === s) inGap = true;
        }
        if (!inGap) {
          segs.push({
            s,
            danger: index > 1 && Math.random() < 0.22
          });
        }
      }
      return { index, y, segs, passed: false };
    }

    function ensureDisks() {
      if (disks.length === 0) {
        for (let i = 0; i < 12; i++) disks.push(makeDisk(i));
      }
      const lowestBallIndex = Math.floor((ballY + 120) / 92);
      while (disks.length > 0 && disks[0].index < lowestBallIndex - 2) {
        disks.shift();
      }
      const maxIdx = disks[disks.length - 1].index;
      for (let i = maxIdx + 1; i <= lowestBallIndex + 10; i++) {
        disks.push(makeDisk(i));
      }
    }

    function reset() {
      towerYaw = 0; ballY = -120; ballVy = 0; dead = false; score = 0; floorCleared = 0; frame = 0;
      disks = [];
      particles.length = 0;
      reportScore(0);
      ensureDisks();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#090d1a");
      bg.addColorStop(0.6, "#171f38");
      bg.addColorStop(1, "#05070f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = ballY - 75;
      cam.z = -340;
      cam.yaw = 0;
      cam.pitch = 0.24;
      cam.fov = 560;

      if (!dead) {
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        if (left) towerYaw += 0.055;
        if (right) towerYaw -= 0.055;

        ballVy += 0.62;
        ballVy = Math.min(13.5, ballVy);
        ballY += ballVy;

        ensureDisks();

        const ballAngle = (((-towerYaw) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const ballSeg = Math.floor((ballAngle / (Math.PI * 2)) * SEGS) % SEGS;

        for (let i = 0; i < disks.length; i++) {
          const d = disks[i];
          if (ballVy > 0 && ballY + 12 >= d.y && ballY - ballVy + 12 <= d.y + 18) {
            let hasSeg = null;
            for (let k = 0; k < d.segs.length; k++) {
              if (d.segs[k].s === ballSeg) { hasSeg = d.segs[k]; break; }
            }
            if (hasSeg) {
              if (hasSeg.danger) {
                dead = true;
                playSfx("hit");
                spawnBurst(0, ballY, 0, "#fb7185", 26);
              } else {
                ballY = d.y - 12;
                ballVy = -9.6;
                playSfx("blip");
                spawnBurst(0, ballY + 10, 0, "#38bdf8", 7);
              }
            } else if (!d.passed) {
              d.passed = true;
              floorCleared++;
              addScore(10);
              playSfx("score");
            }
          }
        }
      }

      // Central 3D column
      drawCuboid3D(0, ballY + 40, 0, 26, 420, 26, { top: "#e2e8f0", front: "#64748b", side: "#334155" });

      for (let i = 0; i < disks.length; i++) {
        const d = disks[i];
        for (let k = 0; k < d.segs.length; k++) {
          const seg = d.segs[k];
          const a0 = (seg.s / SEGS) * Math.PI * 2 + towerYaw;
          const a1 = ((seg.s + 1) / SEGS) * Math.PI * 2 + towerYaw;
          const rIn = 18, rOut = TOWER_R;
          const fillCol = seg.danger ? "#f43f5e" : "#38bdf8";
          drawPoly3D([
            [Math.cos(a0) * rIn, d.y, Math.sin(a0) * rIn],
            [Math.cos(a1) * rIn, d.y, Math.sin(a1) * rIn],
            [Math.cos(a1) * rOut, d.y, Math.sin(a1) * rOut],
            [Math.cos(a0) * rOut, d.y, Math.sin(a0) * rOut]
          ], fillCol, "rgba(255,255,255,0.25)", 1);
        }
      }

      drawSphere3D(0, ballY, 0, 14, "#fef9c3", "#f59e0b", "#b45309", "#f59e0b");
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Floors Cleared: " + floorCleared, 18, 26);

      if (dead) drawOverlay("HIT DANGER ZONE", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 13. STACK BLOCKS — 3D Precision Block Tower Builder with Overhang Slicing,
  //     Perfect-Drop Streak Bonus & Falling Cut Pieces
  // ===========================================================================
  Reg["stack-blocks"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let stack = [], active = null, droppedPieces = [], axis = "x", dir = 1, speed = 3.2;
    let dead = false, score = 0, streak = 0, frame = 0;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnNextBlock() {
      const top = stack[stack.length - 1];
      axis = stack.length % 2 === 1 ? "x" : "z";
      dir = 1;
      speed = Math.min(7.5, 3.2 + stack.length * 0.07);
      const offset = 135;
      active = {
        x: axis === "x" ? top.x - offset : top.x,
        y: top.y - 18,
        z: axis === "z" ? top.z - offset : top.z,
        w: top.w,
        h: 18,
        d: top.d
      };
    }

    function placeBlock() {
      if (dead) { reset(); return; }
      if (!active) return;
      const top = stack[stack.length - 1];

      if (axis === "x") {
        const delta = active.x - top.x;
        const overlap = active.w - Math.abs(delta);
        if (overlap <= 4) {
          droppedPieces.push({ x: active.x, y: active.y, z: active.z, w: active.w, h: active.h, d: active.d, vy: 1 });
          active = null;
          dead = true;
          playSfx("hit");
          spawnBurst(top.x, top.y, top.z, "#fb7185", 24);
          return;
        }
        if (Math.abs(delta) < 5) {
          streak++;
          if (streak >= 5) {
            active.w = Math.min(150, active.w + 10);
          }
          active.x = top.x;
          addScore(streak >= 5 ? 4 : 2);
          playSfx("score");
          spawnBurst(active.x, active.y, active.z, "#4ade80", 12);
        } else {
          streak = 0;
          const cutW = Math.abs(delta);
          const sign = delta > 0 ? 1 : -1;
          const cutX = top.x + sign * (overlap / 2 + cutW / 2);
          droppedPieces.push({ x: cutX, y: active.y, z: active.z, w: cutW, h: active.h, d: active.d, vy: 1 });
          active.w = overlap;
          active.x = top.x + sign * (cutW / 2);
          addScore(1);
          playSfx("blip");
        }
      } else {
        const delta = active.z - top.z;
        const overlap = active.d - Math.abs(delta);
        if (overlap <= 4) {
          droppedPieces.push({ x: active.x, y: active.y, z: active.z, w: active.w, h: active.h, d: active.d, vy: 1 });
          active = null;
          dead = true;
          playSfx("hit");
          spawnBurst(top.x, top.y, top.z, "#fb7185", 24);
          return;
        }
        if (Math.abs(delta) < 5) {
          streak++;
          if (streak >= 5) {
            active.d = Math.min(150, active.d + 10);
          }
          active.z = top.z;
          addScore(streak >= 5 ? 4 : 2);
          playSfx("score");
          spawnBurst(active.x, active.y, active.z, "#4ade80", 12);
        } else {
          streak = 0;
          const cutD = Math.abs(delta);
          const sign = delta > 0 ? 1 : -1;
          const cutZ = top.z + sign * (overlap / 2 + cutD / 2);
          droppedPieces.push({ x: active.x, y: active.y, z: cutZ, w: active.w, h: active.h, d: cutD, vy: 1 });
          active.d = overlap;
          active.z = top.z + sign * (cutD / 2);
          addScore(1);
          playSfx("blip");
        }
      }

      stack.push({ x: active.x, y: active.y, z: active.z, w: active.w, h: active.h, d: active.d });
      spawnNextBlock();
    }

    function reset() {
      stack = [{ x: 0, y: 20, z: 0, w: 140, h: 24, d: 140 }];
      droppedPieces = [];
      dead = false; score = 0; streak = 0; frame = 0;
      particles.length = 0;
      reportScore(0);
      spawnNextBlock();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && (k === " " || k === "arrowdown" || k === "s")) placeBlock();
      if (!wasDown && k === "r") reset();
    });

    const onPointerDown = (e) => { e.preventDefault(); placeBlock(); };
    eng.canvas.addEventListener("pointerdown", onPointerDown);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0b1120");
      bg.addColorStop(0.55, "#1e1b4b");
      bg.addColorStop(1, "#090d16");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const top = stack[stack.length - 1];
      cam.x = 120;
      cam.y = top.y - 145;
      cam.z = -255;
      cam.yaw = -0.38;
      cam.pitch = 0.34;
      cam.fov = 560;

      if (!dead && active) {
        if (axis === "x") {
          active.x += dir * speed;
          if (Math.abs(active.x - top.x) > 135) dir *= -1;
        } else {
          active.z += dir * speed;
          if (Math.abs(active.z - top.z) > 135) dir *= -1;
        }
      }

      for (let i = droppedPieces.length - 1; i >= 0; i--) {
        const dp = droppedPieces[i];
        dp.y += dp.vy;
        dp.vy += 0.65;
        if (dp.y > top.y + 240) droppedPieces.splice(i, 1);
      }

      drawWorldGrid3D(36, -160, 160, 180, 45, 0, "rgba(15, 23, 42, 0.72)", "rgba(148, 163, 184, 0.16)");

      const drawables = [];
      const startIdx = Math.max(0, stack.length - 16);
      for (let i = startIdx; i < stack.length; i++) {
        const b = stack[i];
        const hue = (i * 18) % 360;
        drawables.push({
          z: b.z,
          fn: () => drawCuboid3D(b.x, b.y, b.z, b.w, b.h, b.d, {
            top: "hsl(" + hue + ", 85%, 78%)",
            front: "hsl(" + hue + ", 75%, 55%)",
            side: "hsl(" + hue + ", 70%, 35%)"
          })
        });
      }

      if (active && !dead) {
        drawables.push({
          z: active.z,
          fn: () => drawCuboid3D(active.x, active.y, active.z, active.w, active.h, active.d, {
            top: "#fef9c3",
            front: "#f59e0b",
            side: "#b45309"
          })
        });
      }

      for (let i = 0; i < droppedPieces.length; i++) {
        const dp = droppedPieces[i];
        drawables.push({
          z: dp.z,
          fn: () => drawCuboid3D(dp.x, dp.y, dp.z, dp.w, dp.h, dp.d, {
            top: "#fecdd3",
            front: "#e11d48",
            side: "#881337"
          })
        });
      }

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Tower Height: " + (stack.length - 1) + "   Perfect Streak: " + streak, 18, 26);

      if (dead) drawOverlay("STACK MISSED", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onPointerDown);
    };
  };
    // ===========================================================================
  // 14. AGAR BLOB.IO — 3D Arena Cell Absorption, Rival Cells, Radius Growth,
  //     Cursor/Key Steering & Hazard/Predator Collision
  // ===========================================================================
  Reg["agar-blob-io"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let px = 0, pz = 180, radius = 18, vx = 0, vz = 0;
    let pointerActive = false, aimX = W / 2, aimY = H / 2;
    let dead = false, score = 0, frame = 0;
    let orbs = [], rivals = [];
    const ARENA_R = 460;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnOrb() {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * (ARENA_R - 30);
      const colors = [
        ["#fef9c3", "#facc15", "#ca8a04", "#facc15"],
        ["#bae6fd", "#38bdf8", "#0284c7", "#38bdf8"],
        ["#bbf7d0", "#4ade80", "#16a34a", "#4ade80"],
        ["#fbcfe8", "#f472b6", "#be185d", "#f472b6"]
      ];
      const pal = colors[Math.floor(Math.random() * colors.length)];
      orbs.push({
        x: Math.cos(ang) * dist,
        z: Math.sin(ang) * dist,
        r: 7 + Math.random() * 4,
        pal
      });
    }

    function spawnRival() {
      const ang = Math.random() * Math.PI * 2;
      const dist = 160 + Math.random() * (ARENA_R - 200);
      const rVal = Math.max(11, Math.min(48, radius * (0.65 + Math.random() * 0.75)));
      const hostile = rVal > radius * 1.12;
      rivals.push({
        x: Math.cos(ang) * dist,
        z: Math.sin(ang) * dist,
        r: rVal,
        vx: (Math.random() - 0.5) * 2.2,
        vz: (Math.random() - 0.5) * 2.2,
        hostile,
        turnTimer: 30 + Math.floor(Math.random() * 40)
      });
    }

    function reset() {
      px = 0; pz = 180; radius = 18; vx = 0; vz = 0;
      pointerActive = false; dead = false; score = 0; frame = 0;
      orbs = []; rivals = [];
      particles.length = 0;
      reportScore(0);
      for (let i = 0; i < 42; i++) spawnOrb();
      for (let i = 0; i < 7; i++) spawnRival();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    const onMove = (e) => {
      const rect = eng.canvas.getBoundingClientRect();
      aimX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      aimY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      pointerActive = true;
    };
    const onDown = (e) => {
      if (dead) { reset(); return; }
      onMove(e);
    };
    eng.canvas.addEventListener("pointermove", onMove);
    eng.canvas.addEventListener("pointerdown", onDown);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W * 0.72);
      bg.addColorStop(0, "#0f172a");
      bg.addColorStop(0.65, "#070c18");
      bg.addColorStop(1, "#02050b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = px;
      cam.y = -255 - radius * 1.4;
      cam.z = pz - 285 - radius * 1.6;
      cam.yaw = 0;
      cam.pitch = 0.62;
      cam.fov = 560;

      if (!dead) {
        let dirX = 0, dirZ = 0;
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        const up = inp.keys["arrowup"] || inp.keys["w"];
        const down = inp.keys["arrowdown"] || inp.keys["s"];

        if (left || right || up || down) {
          if (left) dirX -= 1;
          if (right) dirX += 1;
          if (up) dirZ += 1;
          if (down) dirZ -= 1;
        } else if (pointerActive) {
          dirX = (aimX - W / 2) / (W * 0.35);
          dirZ = -(aimY - H / 2) / (H * 0.35);
        }

        const mag = Math.hypot(dirX, dirZ);
        if (mag > 0.08) {
          const nx = dirX / Math.max(1, mag);
          const nz = dirZ / Math.max(1, mag);
          const moveSpd = Math.max(2.6, 6.2 - radius * 0.055);
          vx += (nx * moveSpd - vx) * 0.16;
          vz += (nz * moveSpd - vz) * 0.16;
        } else {
          vx *= 0.88;
          vz *= 0.88;
        }

        px += vx;
        pz += vz;
        const fromCenter = Math.hypot(px, pz);
        if (fromCenter > ARENA_R - radius) {
          const scale = (ARENA_R - radius) / Math.max(1, fromCenter);
          px *= scale;
          pz *= scale;
        }

        while (orbs.length < 42) spawnOrb();
        while (rivals.length < 7) spawnRival();

        for (let i = orbs.length - 1; i >= 0; i--) {
          const o = orbs[i];
          if (Math.hypot(px - o.x, pz - o.z) < radius + o.r * 0.6) {
            radius = Math.min(64, radius + o.r * 0.14);
            addScore(5);
            playSfx("score");
            spawnBurst(o.x, 12 - o.r, o.z, o.pal[1], 8);
            orbs.splice(i, 1);
          }
        }

        for (let i = rivals.length - 1; i >= 0; i--) {
          const rv = rivals[i];
          rv.turnTimer--;
          if (rv.turnTimer <= 0) {
            rv.turnTimer = 28 + Math.floor(Math.random() * 45);
            const dx = px - rv.x, dz = pz - rv.z;
            const d = Math.hypot(dx, dz) || 1;
            const chaseOrFlee = rv.r > radius * 1.08 ? 1 : (rv.r < radius * 0.88 ? -1 : (Math.random() < 0.5 ? 1 : -1));
            const spd = Math.max(1.5, 3.6 - rv.r * 0.03);
            rv.vx = (dx / d) * spd * chaseOrFlee + (Math.random() - 0.5) * 1.1;
            rv.vz = (dz / d) * spd * chaseOrFlee + (Math.random() - 0.5) * 1.1;
          }
          rv.x += rv.vx;
          rv.z += rv.vz;
          const rDist = Math.hypot(rv.x, rv.z);
          if (rDist > ARENA_R - rv.r) {
            rv.vx *= -1;
            rv.vz *= -1;
            const sc = (ARENA_R - rv.r) / Math.max(1, rDist);
            rv.x *= sc;
            rv.z *= sc;
          }

          const hitDist = Math.hypot(px - rv.x, pz - rv.z);
          if (hitDist < Math.max(radius, rv.r) * 0.92) {
            if (radius > rv.r * 1.08) {
              radius = Math.min(68, radius + rv.r * 0.24);
              addScore(Math.round(rv.r * 2));
              playSfx("score");
              spawnBurst(rv.x, 12 - rv.r, rv.z, "#4ade80", 18);
              rivals.splice(i, 1);
            } else if (rv.r > radius * 1.08) {
              dead = true;
              playSfx("hit");
              spawnBurst(px, 12 - radius, pz, "#ef4444", 28);
            }
          }
        }
      }

      drawWorldGrid3D(24, -ARENA_R, ARENA_R, ARENA_R, 70, 0, "rgba(15, 23, 42, 0.86)", "rgba(56, 189, 248, 0.18)");

      const drawables = [];
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        drawables.push({
          z: o.z,
          fn: () => drawSphere3D(o.x, 24 - o.r, o.z, o.r, o.pal[0], o.pal[1], o.pal[2], o.pal[3])
        });
      }
      for (let i = 0; i < rivals.length; i++) {
        const rv = rivals[i];
        const isBigger = rv.r > radius * 1.08;
        drawables.push({
          z: rv.z,
          fn: () => drawSphere3D(
            rv.x, 24 - rv.r, rv.z, rv.r,
            isBigger ? "#fecaca" : "#e9d5ff",
            isBigger ? "#ef4444" : "#a855f7",
            isBigger ? "#7f1d1d" : "#581c87",
            isBigger ? "#ef4444" : "#a855f7"
          )
        });
      }
      drawables.push({
        z: pz,
        fn: () => drawSphere3D(px, 24 - radius, pz, radius, "#dcfce7", "#22c55e", "#14532d", "#22c55e")
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Mass Radius: " + radius.toFixed(1), 18, 26);

      if (dead) drawOverlay("ABSORBED BY RIVAL", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointermove", onMove);
      eng.canvas.removeEventListener("pointerdown", onDown);
    };
  };

  // ===========================================================================
  // 15. SLITHER WORM.IO — 3D Segmented Worm Steering, Boost Trail,
  //     Energy Pellets, Self/Boundary Collision & Length Scoring
  // ===========================================================================
  Reg["slither-worm-io"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let heading = 0, segments = [], pellets = [], targetLen = 14, boostCostTick = 0;
    let dead = false, score = 0, frame = 0, pointerActive = false, aimX = W / 2, aimY = H / 2;
    const ARENA_BOUND = 430;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnPellet() {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * (ARENA_BOUND - 40);
      pellets.push({
        x: Math.cos(ang) * rad,
        z: Math.sin(ang) * rad,
        val: Math.random() < 0.2 ? 3 : 1,
        hue: Math.floor(Math.random() * 360)
      });
    }

    function reset() {
      heading = 0; targetLen = 14; boostCostTick = 0;
      dead = false; score = 0; frame = 0; pointerActive = false;
      segments = [];
      for (let i = 0; i < targetLen; i++) {
        segments.push({ x: -i * 11, z: 0 });
      }
      pellets = [];
      particles.length = 0;
      reportScore(0);
      for (let i = 0; i < 46; i++) spawnPellet();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    const onMove = (e) => {
      const rect = eng.canvas.getBoundingClientRect();
      aimX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      aimY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      pointerActive = true;
    };
    const onDown = (e) => {
      if (dead) { reset(); return; }
      onMove(e);
    };
    eng.canvas.addEventListener("pointermove", onMove);
    eng.canvas.addEventListener("pointerdown", onDown);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
      bg.addColorStop(0, "#111827");
      bg.addColorStop(0.65, "#060a14");
      bg.addColorStop(1, "#020409");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const head = segments[0];
      cam.x = head.x;
      cam.y = -245;
      cam.z = head.z - 275;
      cam.yaw = 0;
      cam.pitch = 0.62;
      cam.fov = 560;

      if (!dead) {
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        if (left) heading -= 0.068;
        if (right) heading += 0.068;
        if (!left && !right && pointerActive) {
          const dx = aimX - W / 2;
          const dy = aimY - H / 2;
          if (Math.hypot(dx, dy) > 12) {
            const desired = Math.atan2(-dy, dx);
            let diff = desired - heading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            heading += Math.max(-0.075, Math.min(0.075, diff * 0.25));
          }
        }

        const boosting = !!(inp.keys[" "] || inp.keys["shift"]) && targetLen > 8;
        const stepSpd = boosting ? 7.8 : 4.6;
        if (boosting) {
          boostCostTick++;
          if (boostCostTick % 14 === 0) {
            targetLen = Math.max(8, targetLen - 1);
            spawnBurst(segments[segments.length - 1].x, 12, segments[segments.length - 1].z, "#f59e0b", 4);
          }
        }

        const nx = head.x + Math.cos(heading) * stepSpd;
        const nz = head.z + Math.sin(heading) * stepSpd;
        segments.unshift({ x: nx, z: nz });

        const spacing = 10.5;
        for (let i = 1; i < segments.length; i++) {
          const prev = segments[i - 1];
          const cur = segments[i];
          const dx = prev.x - cur.x;
          const dz = prev.z - cur.z;
          const dist = Math.hypot(dx, dz) || 1;
          if (dist > spacing) {
            cur.x = prev.x - (dx / dist) * spacing;
            cur.z = prev.z - (dz / dist) * spacing;
          }
        }

        while (segments.length > targetLen) {
          segments.pop();
        }

        if (Math.abs(nx) > ARENA_BOUND || Math.abs(nz) > ARENA_BOUND) {
          dead = true;
          playSfx("hit");
          spawnBurst(nx, 12, nz, "#fb7185", 26);
        }

        for (let i = 14; i < segments.length; i++) {
          if (Math.hypot(nx - segments[i].x, nz - segments[i].z) < 9.5) {
            dead = true;
            playSfx("hit");
            spawnBurst(nx, 12, nz, "#fb7185", 26);
            break;
          }
        }

        while (pellets.length < 46) spawnPellet();
        for (let i = pellets.length - 1; i >= 0; i--) {
          const pl = pellets[i];
          if (Math.hypot(nx - pl.x, nz - pl.z) < 19) {
            targetLen = Math.min(90, targetLen + pl.val);
            addScore(pl.val * 5);
            playSfx("score");
            spawnBurst(pl.x, 14, pl.z, "hsl(" + pl.hue + ", 90%, 60%)", 8);
            pellets.splice(i, 1);
          }
        }
      }

      drawWorldGrid3D(24, -ARENA_BOUND, ARENA_BOUND, ARENA_BOUND, 65, 0, "rgba(15, 23, 42, 0.86)", "rgba(168, 85, 247, 0.18)");

      const drawables = [];
      for (let i = 0; i < pellets.length; i++) {
        const pl = pellets[i];
        drawables.push({
          z: pl.z,
          fn: () => drawSphere3D(
            pl.x, 16, pl.z, pl.val > 1 ? 8 : 5.5,
            "#ffffff",
            "hsl(" + pl.hue + ", 88%, 62%)",
            "hsl(" + pl.hue + ", 80%, 32%)",
            "hsl(" + pl.hue + ", 88%, 62%)"
          )
        });
      }

      for (let i = segments.length - 1; i >= 0; i--) {
        const s = segments[i];
        const isHead = i === 0;
        const r = isHead ? 13 : Math.max(7, 11.5 - i * 0.05);
        const hue = (i * 12) % 360;
        drawables.push({
          z: s.z,
          fn: () => drawSphere3D(
            s.x, 24 - r, s.z, r,
            "#f0fdf4",
            isHead ? "#38bdf8" : "hsl(" + hue + ", 80%, 55%)",
            isHead ? "#0369a1" : "hsl(" + hue + ", 75%, 30%)",
            isHead ? "#38bdf8" : null
          )
        });
      }

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Segments: " + segments.length + "   Hold Space to Boost", 18, 26);

      if (dead) drawOverlay("WORM COLLISION", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointermove", onMove);
      eng.canvas.removeEventListener("pointerdown", onDown);
    };
  };

  // ===========================================================================
  // 16. DOODLE BOUNCE — 3D Vertical Platformer, Moving & Fragile Platforms,
  //     Spring Boosts, Horizontal Wrap & Altitude Scoring
  // ===========================================================================
  Reg["doodle-bounce"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let px = 0, py = 0, vx = 0, vy = -11.5, highestY = 0, dead = false, score = 0, frame = 0;
    let plats = [];
    const WRAP_X = 185;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function makePlat(yPos, forceSolid) {
      const r = Math.random();
      const kind = forceSolid ? "solid" : (r < 0.24 ? "moving" : (r < 0.38 ? "spring" : (r < 0.5 ? "fragile" : "solid")));
      return {
        x: (Math.random() - 0.5) * 290,
        y: yPos,
        z: 40,
        w: 68,
        h: 12,
        d: 36,
        kind,
        dir: Math.random() < 0.5 ? 1 : -1,
        broken: false
      };
    }

    function reset() {
      px = 0; py = 0; vx = 0; vy = -11.5; highestY = 0; dead = false; score = 0; frame = 0;
      plats = [{ x: 0, y: 24, z: 40, w: 95, h: 12, d: 36, kind: "solid", dir: 1, broken: false }];
      for (let i = 1; i <= 14; i++) {
        plats.push(makePlat(24 - i * 44, i < 3));
      }
      particles.length = 0;
      reportScore(0);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0c192e");
      bg.addColorStop(0.6, "#162d52");
      bg.addColorStop(1, "#081120");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = highestY - 52;
      cam.z = -285;
      cam.yaw = 0;
      cam.pitch = 0.08;
      cam.fov = 560;

      if (!dead) {
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        if (left) vx -= 0.95;
        if (right) vx += 0.95;
        vx *= 0.84;
        px += vx;
        if (px > WRAP_X) px = -WRAP_X;
        if (px < -WRAP_X) px = WRAP_X;

        vy += 0.44;
        py += vy;

        if (py < highestY) {
          const gained = Math.floor((highestY - py) * 0.25);
          if (gained > 0) addScore(gained);
          highestY = py;
        }

        for (let i = 0; i < plats.length; i++) {
          const p = plats[i];
          if (p.broken) continue;
          if (p.kind === "moving") {
            p.x += p.dir * 2.1;
            if (Math.abs(p.x) > 155) p.dir *= -1;
          }
          if (vy > 0 && Math.abs(px - p.x) < p.w * 0.5 + 12 && py + 14 >= p.y - 6 && py + 14 <= p.y + 12) {
            if (p.kind === "fragile") {
              p.broken = true;
              playSfx("hit");
              spawnBurst(p.x, p.y, 40, "#fb7185", 12);
            } else if (p.kind === "spring") {
              vy = -17.5;
              playSfx("score");
              spawnBurst(p.x, p.y - 6, 40, "#4ade80", 14);
            } else {
              vy = -11.6;
              playSfx("blip");
              spawnBurst(p.x, p.y, 40, "#bae6fd", 6);
            }
          }
        }

        let topPlatY = 99999;
        for (let i = plats.length - 1; i >= 0; i--) {
          if (plats[i].y < topPlatY) topPlatY = plats[i].y;
          if (plats[i].y > highestY + 230) plats.splice(i, 1);
        }
        while (topPlatY > highestY - 380) {
          topPlatY -= 44 + Math.floor(Math.random() * 14);
          plats.push(makePlat(topPlatY, false));
        }

        if (py > highestY + 215) {
          dead = true;
          playSfx("hit");
          spawnBurst(px, py, 40, "#fb7185", 24);
        }
      }

      drawWorldGrid3D(highestY + 195, -80, 180, 220, 60, -highestY, "rgba(12, 25, 46, 0.72)", "rgba(56, 189, 248, 0.16)");

      const drawables = [];
      for (let i = 0; i < plats.length; i++) {
        const p = plats[i];
        if (p.broken) continue;
        const pal = p.kind === "spring"
          ? { top: "#bbf7d0", front: "#22c55e", side: "#15803d" }
          : (p.kind === "moving"
            ? { top: "#bae6fd", front: "#0ea5e9", side: "#0369a1" }
            : (p.kind === "fragile"
              ? { top: "#fecdd3", front: "#f43f5e", side: "#9f1239" }
              : { top: "#fef08a", front: "#eab308", side: "#a16207" }));
        drawables.push({
          z: p.z,
          fn: () => drawCuboid3D(p.x, p.y, p.z, p.w, p.h, p.d, pal)
        });
      }

      drawables.push({
        z: 40,
        fn: () => drawCuboid3D(px, py, 40, 24, 24, 24, {
          top: "#fed7aa",
          front: "#ff6a1a",
          side: "#9a3412"
        })
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();
      if (dead) drawOverlay("FELL OUT OF BOUNDS", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };
    // ===========================================================================
  // 17. FRUIT SLASH — 3D Target Arcs, Bomb Hazards, Drag-Slice Detection,
  //     Combo Multipliers & 3-Strike Wave Progression
  // ===========================================================================
  Reg["fruit-slash"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let targets = [], trail = [], dragging = false, strikes = 0, combo = 0, comboTimer = 0;
    let spawnTimer = 20, score = 0, dead = false, frame = 0;

    const FRUITS = [
      { kind: "melon", r: 19, pts: 10, hi: "#dcfce7", mid: "#22c55e", sh: "#14532d", glow: "#22c55e" },
      { kind: "orange", r: 16, pts: 12, hi: "#ffedd5", mid: "#f97316", sh: "#9a3412", glow: "#f97316" },
      { kind: "berry", r: 14, pts: 15, hi: "#f3e8ff", mid: "#a855f7", sh: "#581c87", glow: "#a855f7" }
    ];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnWave() {
      const count = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const isBomb = Math.random() < 0.22;
        const spec = FRUITS[Math.floor(Math.random() * FRUITS.length)];
        const startX = (Math.random() - 0.5) * 240;
        targets.push({
          isBomb,
          x: startX,
          y: 125,
          z: 20 + Math.random() * 90,
          vx: -startX * 0.0055 + (Math.random() - 0.5) * 2.2,
          vy: -(11.5 + Math.random() * 3.8),
          r: isBomb ? 17 : spec.r,
          pts: isBomb ? 0 : spec.pts,
          pal: isBomb ? ["#fecdd3", "#ef4444", "#7f1d1d", "#ef4444"] : [spec.hi, spec.mid, spec.sh, spec.glow],
          sliced: false
        });
      }
    }

    function reset() {
      targets = []; trail = []; dragging = false; strikes = 0; combo = 0; comboTimer = 0;
      spawnTimer = 15; score = 0; dead = false; frame = 0;
      particles.length = 0;
      reportScore(0);
      spawnWave();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    function getCanvasPt(e) {
      const rect = eng.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * W,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * H
      };
    }

    function checkSliceAt(sx, sy) {
      if (dead) return;
      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        if (t.sliced) continue;
        const p = eng.project3D(t.x, t.y, t.z);
        if (!p) continue;
        const hitR = Math.max(22, t.r * p.scale * 1.25);
        if (Math.hypot(sx - p.sx, sy - p.sy) <= hitR) {
          t.sliced = true;
          if (t.isBomb) {
            dead = true;
            playSfx("hit");
            spawnBurst(t.x, t.y, t.z, "#ef4444", 32);
            return;
          }
          combo++;
          comboTimer = 42;
          const bonus = combo >= 3 ? combo * 5 : 0;
          addScore(t.pts + bonus);
          playSfx("score");
          spawnBurst(t.x, t.y, t.z, t.pal[1], 16);
        }
      }
    }

    const onDown = (e) => {
      e.preventDefault();
      if (dead) { reset(); return; }
      dragging = true;
      const pt = getCanvasPt(e);
      trail = [pt];
      checkSliceAt(pt.x, pt.y);
    };
    const onMove = (e) => {
      if (!dragging || dead) return;
      const pt = getCanvasPt(e);
      trail.push(pt);
      if (trail.length > 14) trail.shift();
      checkSliceAt(pt.x, pt.y);
    };
    const onUp = () => {
      dragging = false;
      trail = [];
    };

    eng.canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#12091d");
      bg.addColorStop(0.6, "#261138");
      bg.addColorStop(1, "#09040e");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = -25;
      cam.z = -310;
      cam.yaw = 0;
      cam.pitch = 0.06;
      cam.fov = 560;

      if (!dead) {
        if (comboTimer > 0) {
          comboTimer--;
          if (comboTimer === 0) combo = 0;
        }
        spawnTimer--;
        if (spawnTimer <= 0) {
          spawnWave();
          spawnTimer = Math.max(48, 86 - Math.floor(score * 0.05));
        }

        for (let i = targets.length - 1; i >= 0; i--) {
          const t = targets[i];
          t.x += t.vx;
          t.y += t.vy;
          t.vy += 0.34;
          if (t.y > 165 && t.vy > 0) {
            if (!t.isBomb && !t.sliced) {
              strikes++;
              playSfx("hit");
              if (strikes >= 3) {
                dead = true;
              }
            }
            targets.splice(i, 1);
          }
        }
      }

      drawWorldGrid3D(150, -60, 220, 260, 65, 0, "rgba(24, 10, 36, 0.7)", "rgba(244, 114, 182, 0.16)");

      const sorted = targets.slice().sort((a, b) => b.z - a.z);
      for (let i = 0; i < sorted.length; i++) {
        const t = sorted[i];
        if (!t.sliced) {
          drawSphere3D(t.x, t.y, t.z, t.r, t.pal[0], t.pal[1], t.pal[2], t.pal[3]);
        }
      }

      stepParticles3D();

      if (trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(trail[0].x, trail[0].y);
        for (let i = 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Missed: " + strikes + "/3   Combo: " + (combo > 1 ? "x" + combo : "—"), 18, 26);

      if (dead) drawOverlay("SLICE OVER", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  };

  // ===========================================================================
  // 18. VAMPIRE HORDE — 3D Arena Survivor, Auto-Aiming Bolts, Swarm Waves,
  //     XP Gems, Level-Up Power & Health Bar
  // ===========================================================================
  Reg["vampire-horde"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let px = 0, pz = 0, hp = 100, maxHp = 100, xp = 0, level = 1;
    let bolts = [], foes = [], gems = [], fireCooldown = 0, waveTimer = 0;
    let dead = false, score = 0, frame = 0;
    const ARENA_R = 420;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnFoe() {
      const ang = Math.random() * Math.PI * 2;
      const dist = 260 + Math.random() * 140;
      const tank = level >= 2 && Math.random() < 0.25;
      foes.push({
        x: Math.cos(ang) * dist,
        z: Math.sin(ang) * dist,
        hp: tank ? 36 + level * 8 : 16 + level * 4,
        spd: tank ? 1.55 : 2.35 + Math.min(1.4, level * 0.12),
        r: tank ? 18 : 13,
        tank
      });
    }

    function reset() {
      px = 0; pz = 0; hp = 100; maxHp = 100; xp = 0; level = 1;
      bolts = []; foes = []; gems = []; fireCooldown = 0; waveTimer = 0;
      dead = false; score = 0; frame = 0;
      particles.length = 0;
      reportScore(0);
      for (let i = 0; i < 6; i++) spawnFoe();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
      bg.addColorStop(0, "#1c0a18");
      bg.addColorStop(0.65, "#0d0611");
      bg.addColorStop(1, "#040206");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = px;
      cam.y = -245;
      cam.z = pz - 275;
      cam.yaw = 0;
      cam.pitch = 0.62;
      cam.fov = 560;

      if (!dead) {
        let mx = 0, mz = 0;
        if (inp.keys["arrowleft"] || inp.keys["a"]) mx -= 1;
        if (inp.keys["arrowright"] || inp.keys["d"]) mx += 1;
        if (inp.keys["arrowup"] || inp.keys["w"]) mz += 1;
        if (inp.keys["arrowdown"] || inp.keys["s"]) mz -= 1;
        const mag = Math.hypot(mx, mz);
        if (mag > 0) {
          const spd = 4.6;
          px = Math.max(-ARENA_R, Math.min(ARENA_R, px + (mx / mag) * spd));
          pz = Math.max(-ARENA_R, Math.min(ARENA_R, pz + (mz / mag) * spd));
        }

        waveTimer++;
        const spawnEvery = Math.max(18, 48 - level * 4);
        if (waveTimer % spawnEvery === 0 && foes.length < 28) {
          spawnFoe();
        }

        fireCooldown--;
        if (fireCooldown <= 0 && foes.length > 0) {
          let nearest = foes[0], bestD = Math.hypot(foes[0].x - px, foes[0].z - pz);
          for (let i = 1; i < foes.length; i++) {
            const d = Math.hypot(foes[i].x - px, foes[i].z - pz);
            if (d < bestD) { bestD = d; nearest = foes[i]; }
          }
          const ang = Math.atan2(nearest.z - pz, nearest.x - px);
          const count = Math.min(3, 1 + Math.floor((level - 1) / 2));
          for (let b = 0; b < count; b++) {
            const spread = (b - (count - 1) / 2) * 0.14;
            bolts.push({
              x: px,
              z: pz,
              vx: Math.cos(ang + spread) * 9.5,
              vz: Math.sin(ang + spread) * 9.5,
              dmg: 14 + level * 4,
              life: 65
            });
          }
          fireCooldown = Math.max(10, 24 - level * 2);
          playSfx("blip");
        }

        for (let i = bolts.length - 1; i >= 0; i--) {
          const bl = bolts[i];
          bl.x += bl.vx;
          bl.z += bl.vz;
          bl.life--;
          let hit = false;
          for (let j = foes.length - 1; j >= 0; j--) {
            const f = foes[j];
            if (Math.hypot(bl.x - f.x, bl.z - f.z) < f.r + 7) {
              f.hp -= bl.dmg;
              hit = true;
              spawnBurst(bl.x, 12, bl.z, "#fef08a", 6);
              if (f.hp <= 0) {
                addScore(f.tank ? 25 : 10);
                playSfx("score");
                spawnBurst(f.x, 12, f.z, "#fb7185", 16);
                gems.push({ x: f.x, z: f.z, val: f.tank ? 25 : 10 });
                foes.splice(j, 1);
              }
              break;
            }
          }
          if (hit || bl.life <= 0) bolts.splice(i, 1);
        }

        for (let i = foes.length - 1; i >= 0; i--) {
          const f = foes[i];
          const dx = px - f.x, dz = pz - f.z;
          const d = Math.hypot(dx, dz) || 1;
          f.x += (dx / d) * f.spd;
          f.z += (dz / d) * f.spd;
          if (d < f.r + 14) {
            hp -= f.tank ? 0.65 : 0.35;
            if (hp <= 0) {
              hp = 0;
              dead = true;
              playSfx("hit");
              spawnBurst(px, 12, pz, "#ef4444", 30);
            }
          }
        }

        for (let i = gems.length - 1; i >= 0; i--) {
          const g = gems[i];
          const dx = px - g.x, dz = pz - g.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 85) {
            g.x += (dx / d) * 6.5;
            g.z += (dz / d) * 6.5;
          }
          if (d < 22) {
            xp += g.val;
            playSfx("score");
            const need = level * 45;
            if (xp >= need) {
              xp -= need;
              level++;
              maxHp += 15;
              hp = Math.min(maxHp, hp + 35);
              addScore(50);
              spawnBurst(px, 14, pz, "#4ade80", 24);
            }
            gems.splice(i, 1);
          }
        }
      }

      drawWorldGrid3D(24, -ARENA_R, ARENA_R, ARENA_R, 65, 0, "rgba(24, 9, 28, 0.86)", "rgba(244, 63, 94, 0.16)");

      const drawables = [];
      for (let i = 0; i < gems.length; i++) {
        const g = gems[i];
        drawables.push({
          z: g.z,
          fn: () => drawSphere3D(g.x, 16, g.z, 7, "#dcfce7", "#4ade80", "#15803d", "#4ade80")
        });
      }
      for (let i = 0; i < bolts.length; i++) {
        const bl = bolts[i];
        drawables.push({
          z: bl.z,
          fn: () => drawSphere3D(bl.x, 12, bl.z, 6, "#fef9c3", "#facc15", "#ca8a04", "#facc15")
        });
      }
      for (let i = 0; i < foes.length; i++) {
        const f = foes[i];
        drawables.push({
          z: f.z,
          fn: () => drawCuboid3D(f.x, 24 - f.r, f.z, f.r * 1.8, f.r * 1.8, f.r * 1.8, f.tank
            ? { top: "#e9d5ff", front: "#9333ea", side: "#581c87" }
            : { top: "#fecaca", front: "#ef4444", side: "#991b1b" }
          )
        });
      }
      drawables.push({
        z: pz,
        fn: () => drawCuboid3D(px, 10, pz, 26, 28, 26, { top: "#bae6fd", front: "#0284c7", side: "#0369a1" })
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("HP: " + Math.ceil(hp) + "/" + maxHp + "   Lv." + level + "   XP: " + xp + "/" + (level * 45), 18, 26);

      if (dead) drawOverlay("OVERRUN BY THE HORDE", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 19. ANGRY SLINGSHOT — 3D Aim & Launch Trajectory, Destructible Target
  //     Blocks, Multi-Shot Waves & Knockdown Scoring
  // ===========================================================================
  Reg["angry-slingshot"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const ANCHOR = { x: -165, y: 12, z: 40 };
    let bird = { x: ANCHOR.x, y: ANCHOR.y, z: ANCHOR.z, vx: 0, vy: 0, active: false, r: 15 };
    let dragging = false, dragPt = null, shotsLeft = 5, targets = [], wave = 1, score = 0, dead = false, settleTimer = 0;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function buildWave(wNum) {
      bird = { x: ANCHOR.x, y: ANCHOR.y, z: ANCHOR.z, vx: 0, vy: 0, active: false, r: 15 };
      dragging = false;
      dragPt = null;
      shotsLeft = 5;
      settleTimer = 0;
      targets = [];
      const baseX = 115 + (wNum % 2) * 20;
      const rows = Math.min(4, 2 + Math.floor(wNum / 2));
      for (let r = 0; r < rows; r++) {
        targets.push({
          x: baseX + r * 36,
          y: 12 - r * 30,
          z: 40,
          w: 28,
          h: 28,
          d: 28,
          hp: 20,
          alive: true
        });
      }
    }

    function reset() {
      wave = 1; score = 0; dead = false;
      particles.length = 0;
      reportScore(0);
      buildWave(wave);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    function getCanvasPt(e) {
      const rect = eng.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * W,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * H
      };
    }

    const onDown = (e) => {
      e.preventDefault();
      if (dead) { reset(); return; }
      if (bird.active || shotsLeft <= 0) return;
      dragging = true;
      dragPt = getCanvasPt(e);
    };
    const onMove = (e) => {
      if (!dragging) return;
      dragPt = getCanvasPt(e);
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      const p = eng.project3D(ANCHOR.x, ANCHOR.y, ANCHOR.z);
      if (p && dragPt) {
        const pullX = Math.max(-95, Math.min(95, p.sx - dragPt.x));
        const pullY = Math.max(-95, Math.min(95, p.sy - dragPt.y));
        bird.vx = pullX * 0.21;
        bird.vy = pullY * 0.21 - 2.2;
        bird.active = true;
        shotsLeft--;
        settleTimer = 150;
        playSfx("blip");
        spawnBurst(bird.x, bird.y, bird.z, "#facc15", 10);
      }
      dragPt = null;
    };

    eng.canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    reset();
    let raf = 0;

    function step() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#09152b");
      bg.addColorStop(0.6, "#142c54");
      bg.addColorStop(1, "#071020");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = -45;
      cam.z = -310;
      cam.yaw = 0;
      cam.pitch = 0.1;
      cam.fov = 560;

      if (!dead) {
        if (dragging && dragPt) {
          const p = eng.project3D(ANCHOR.x, ANCHOR.y, ANCHOR.z);
          if (p) {
            const pullX = Math.max(-95, Math.min(95, p.sx - dragPt.x));
            const pullY = Math.max(-95, Math.min(95, p.sy - dragPt.y));
            bird.x = ANCHOR.x - pullX * 0.45;
            bird.y = ANCHOR.y - pullY * 0.45;
          }
        } else if (bird.active) {
          bird.x += bird.vx;
          bird.y += bird.vy;
          bird.vy += 0.45;
          settleTimer--;

          if (bird.y > 14) {
            bird.y = 14;
            bird.vy *= -0.42;
            bird.vx *= 0.72;
          }

          for (let i = 0; i < targets.length; i++) {
            const t = targets[i];
            if (!t.alive) continue;
            if (Math.abs(bird.x - t.x) < t.w * 0.5 + bird.r && Math.abs(bird.y - t.y) < t.h * 0.5 + bird.r) {
              t.alive = false;
              bird.vx *= 0.65;
              bird.vy = -5.5;
              addScore(25);
              playSfx("score");
              spawnBurst(t.x, t.y, t.z, "#4ade80", 18);
            }
          }

          let aliveCount = 0;
          for (let i = 0; i < targets.length; i++) if (targets[i].alive) aliveCount++;
          if (aliveCount === 0) {
            wave++;
            addScore(50);
            playSfx("score");
            buildWave(wave);
          } else if (settleTimer <= 0 || bird.x > 340 || bird.x < -340) {
            if (shotsLeft > 0) {
              bird = { x: ANCHOR.x, y: ANCHOR.y, z: ANCHOR.z, vx: 0, vy: 0, active: false, r: 15 };
            } else {
              dead = true;
              playSfx("hit");
            }
          }
        }
      }

      drawWorldGrid3D(29, -60, 200, 290, 60, 0, "rgba(12, 30, 58, 0.8)", "rgba(56, 189, 248, 0.2)");
      drawCuboid3D(ANCHOR.x, ANCHOR.y + 10, ANCHOR.z, 14, 24, 14, { top: "#fed7aa", front: "#b45309", side: "#78350f" });

      if (dragging && dragPt) {
        const p = eng.project3D(ANCHOR.x, ANCHOR.y, ANCHOR.z);
        if (p) {
          const pullX = Math.max(-95, Math.min(95, p.sx - dragPt.x));
          const pullY = Math.max(-95, Math.min(95, p.sy - dragPt.y));
          let simX = bird.x, simY = bird.y, simVx = pullX * 0.21, simVy = pullY * 0.21 - 2.2;
          ctx.fillStyle = "rgba(250, 204, 21, 0.75)";
          for (let stepIdx = 0; stepIdx < 14; stepIdx++) {
            simX += simVx;
            simY += simVy;
            simVy += 0.45;
            const dot = eng.project3D(simX, simY, ANCHOR.z);
            if (dot) {
              ctx.beginPath();
              ctx.arc(dot.sx, dot.sy, 3.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (!t.alive) continue;
        drawCuboid3D(t.x, t.y, t.z, t.w, t.h, t.d, { top: "#bbf7d0", front: "#22c55e", side: "#15803d" });
      }

      drawSphere3D(bird.x, bird.y, bird.z, bird.r, "#fecdd3", "#ef4444", "#991b1b", "#ef4444");
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Wave: " + wave + "   Shots Left: " + shotsLeft, 18, 26);

      if (dead) drawOverlay("OUT OF SHOTS", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  };

  // ===========================================================================
  // 20. BLOCK BLAST! — 3D 6x6 Cube Grid, Piece Tray Selection & Placement,
  //     Row/Column Line Clears & Combo Scoring
  // ===========================================================================
  Reg["block-blast"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const GRID = 6, CELL = 34;
    let board = [], tray = [], selectedIdx = 0, score = 0, dead = false, frame = 0;

    const SHAPES = [
      [[0, 0]],
      [[0, 0], [1, 0]],
      [[0, 0], [0, 1]],
      [[0, 0], [1, 0], [2, 0]],
      [[0, 0], [0, 1], [0, 2]],
      [[0, 0], [1, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [1, 1]]
    ];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function makeBoard() {
      const b = [];
      for (let r = 0; r < GRID; r++) {
        const row = [];
        for (let c = 0; c < GRID; c++) row.push(0);
        b.push(row);
      }
      return b;
    }

    function refillTray() {
      tray = [];
      for (let i = 0; i < 3; i++) {
        const sh = SHAPES[Math.floor(Math.random() * SHAPES.length)];
        tray.push({ cells: sh, colorHue: Math.floor(Math.random() * 360) });
      }
      selectedIdx = 0;
    }

    function canPlace(piece, br, bc) {
      if (!piece) return false;
      for (let i = 0; i < piece.cells.length; i++) {
        const r = br + piece.cells[i][1];
        const c = bc + piece.cells[i][0];
        if (r < 0 || r >= GRID || c < 0 || c >= GRID) return false;
        if (board[r][c] !== 0) return false;
      }
      return true;
    }

    function hasAnyValidMove() {
      for (let t = 0; t < tray.length; t++) {
        if (!tray[t]) continue;
        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) {
            if (canPlace(tray[t], r, c)) return true;
          }
        }
      }
      return false;
    }

    function clearFullLines() {
      const fullRows = [], fullCols = [];
      for (let r = 0; r < GRID; r++) {
        let ok = true;
        for (let c = 0; c < GRID; c++) if (!board[r][c]) { ok = false; break; }
        if (ok) fullRows.push(r);
      }
      for (let c = 0; c < GRID; c++) {
        let ok = true;
        for (let r = 0; r < GRID; r++) if (!board[r][c]) { ok = false; break; }
        if (ok) fullCols.push(c);
      }
      for (let i = 0; i < fullRows.length; i++) {
        const r = fullRows[i];
        for (let c = 0; c < GRID; c++) {
          board[r][c] = 0;
          spawnBurst((c - (GRID - 1) / 2) * CELL, 0, (r - (GRID - 1) / 2) * CELL, "#38bdf8", 5);
        }
      }
      for (let i = 0; i < fullCols.length; i++) {
        const c = fullCols[i];
        for (let r = 0; r < GRID; r++) {
          board[r][c] = 0;
          spawnBurst((c - (GRID - 1) / 2) * CELL, 0, (r - (GRID - 1) / 2) * CELL, "#facc15", 5);
        }
      }
      const cleared = fullRows.length + fullCols.length;
      if (cleared > 0) {
        addScore(cleared * 25 + (cleared > 1 ? cleared * 15 : 0));
        playSfx("score");
      }
    }

    function placeAt(br, bc) {
      if (dead) return;
      const piece = tray[selectedIdx];
      if (!canPlace(piece, br, bc)) {
        playSfx("hit");
        return;
      }
      for (let i = 0; i < piece.cells.length; i++) {
        const r = br + piece.cells[i][1];
        const c = bc + piece.cells[i][0];
        board[r][c] = piece.colorHue || 200;
      }
      addScore(piece.cells.length * 4);
      playSfx("blip");
      tray[selectedIdx] = null;
      clearFullLines();

      let remaining = 0;
      for (let i = 0; i < tray.length; i++) {
        if (tray[i]) { remaining++; if (!tray[selectedIdx]) selectedIdx = i; }
      }
      if (remaining === 0) refillTray();
      if (!hasAnyValidMove()) {
        dead = true;
        playSfx("hit");
      }
    }

    function reset() {
      board = makeBoard();
      score = 0; dead = false; frame = 0;
      particles.length = 0;
      reportScore(0);
      refillTray();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
      if (!wasDown && (k === "1" || k === "2" || k === "3")) {
        const idx = Number(k) - 1;
        if (tray[idx]) selectedIdx = idx;
      }
    });

    const onClick = (e) => {
      if (dead) { reset(); return; }
      const rect = eng.canvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;

      // Check tray clicks at bottom
      for (let t = 0; t < 3; t++) {
        const bx = W / 2 - 150 + t * 150;
        const by = H - 54;
        if (Math.abs(sx - bx) < 55 && Math.abs(sy - by) < 28 && tray[t]) {
          selectedIdx = t;
          playSfx("blip");
          return;
        }
      }

      // Project grid cells to screen to pick cell
      let best = null, bestDist = 36;
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const wx = (c - (GRID - 1) / 2) * CELL;
          const wz = (r - (GRID - 1) / 2) * CELL;
          const p = eng.project3D(wx, 0, wz);
          if (p) {
            const d = Math.hypot(sx - p.sx, sy - p.sy);
            if (d < bestDist) { bestDist = d; best = { r, c }; }
          }
        }
      }
      if (best) placeAt(best.r, best.c);
    };

    eng.canvas.addEventListener("click", onClick);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#090f1d");
      bg.addColorStop(1, "#04070e");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = -255;
      cam.z = -245;
      cam.yaw = 0;
      cam.pitch = 0.72;
      cam.fov = 560;

      const drawables = [];
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const wx = (c - (GRID - 1) / 2) * CELL;
          const wz = (r - (GRID - 1) / 2) * CELL;
          const val = board[r][c];
          if (val) {
            drawables.push({
              z: wz,
              fn: () => drawCuboid3D(wx, -8, wz, CELL - 5, 18, CELL - 5, {
                top: "hsl(" + val + ", 85%, 76%)",
                front: "hsl(" + val + ", 78%, 55%)",
                side: "hsl(" + val + ", 72%, 34%)"
              })
            });
          } else {
            drawables.push({
              z: wz,
              fn: () => drawCuboid3D(wx, 6, wz, CELL - 5, 4, CELL - 5, {
                top: "#1e293b",
                front: "#0f172a",
                side: "#090d16"
              })
            });
          }
        }
      }

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();

      stepParticles3D();

      // Draw tray indicator boxes
      for (let t = 0; t < 3; t++) {
        const bx = W / 2 - 150 + t * 150;
        const by = H - 54;
        ctx.fillStyle = selectedIdx === t ? "rgba(255, 106, 26, 0.25)" : "rgba(30, 41, 59, 0.75)";
        ctx.strokeStyle = selectedIdx === t ? "#ff6a1a" : "#475569";
        ctx.lineWidth = 1.5;
        ctx.fillRect(bx - 52, by - 24, 104, 48);
        ctx.strokeRect(bx - 52, by - 24, 104, 48);

        const piece = tray[t];
        if (piece) {
          ctx.fillStyle = "hsl(" + (piece.colorHue || 200) + ", 80%, 60%)";
          for (let k = 0; k < piece.cells.length; k++) {
            ctx.fillRect(bx - 12 + piece.cells[k][0] * 11, by - 10 + piece.cells[k][1] * 11, 9, 9);
          }
        }
      }

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Click a piece below or press 1-3, then click a grid cell", 18, 26);

      if (dead) drawOverlay("NO MOVES LEFT", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("click", onClick);
    };
  };
    // ===========================================================================
  // 21. TEN TEN — 3D 10x10 Cube Board, Tray Piece Placement,
  //     Row/Column Clears & High-Value Multi-Line Bonuses
  // ===========================================================================
  Reg["ten-ten"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const GRID = 10, CELL = 23;
    let board = [], tray = [], selectedIdx = 0, score = 0, dead = false, frame = 0;

    const PIECES = [
      [[0, 0]],
      [[0, 0], [1, 0]],
      [[0, 0], [0, 1]],
      [[0, 0], [1, 0], [2, 0]],
      [[0, 0], [0, 1], [0, 2]],
      [[0, 0], [1, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [3, 0]],
      [[0, 0], [0, 1], [0, 2], [0, 3]]
    ];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function makeBoard() {
      const b = [];
      for (let r = 0; r < GRID; r++) {
        const row = [];
        for (let c = 0; c < GRID; c++) row.push(0);
        b.push(row);
      }
      return b;
    }

    function refillTray() {
      tray = [];
      for (let i = 0; i < 3; i++) {
        tray.push({
          cells: PIECES[Math.floor(Math.random() * PIECES.length)],
          hue: Math.floor(Math.random() * 360)
        });
      }
      selectedIdx = 0;
    }

    function canPlace(piece, br, bc) {
      if (!piece) return false;
      for (let i = 0; i < piece.cells.length; i++) {
        const r = br + piece.cells[i][1];
        const c = bc + piece.cells[i][0];
        if (r < 0 || r >= GRID || c < 0 || c >= GRID || board[r][c] !== 0) return false;
      }
      return true;
    }

    function hasAnyMove() {
      for (let t = 0; t < tray.length; t++) {
        if (!tray[t]) continue;
        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) {
            if (canPlace(tray[t], r, c)) return true;
          }
        }
      }
      return false;
    }

    function clearLines() {
      const rows = [], cols = [];
      for (let r = 0; r < GRID; r++) {
        let full = true;
        for (let c = 0; c < GRID; c++) if (!board[r][c]) { full = false; break; }
        if (full) rows.push(r);
      }
      for (let c = 0; c < GRID; c++) {
        let full = true;
        for (let r = 0; r < GRID; r++) if (!board[r][c]) { full = false; break; }
        if (full) cols.push(c);
      }
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        for (let c = 0; c < GRID; c++) {
          board[r][c] = 0;
          spawnBurst((c - (GRID - 1) / 2) * CELL, 0, (r - (GRID - 1) / 2) * CELL, "#38bdf8", 4);
        }
      }
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        for (let r = 0; r < GRID; r++) {
          board[r][c] = 0;
          spawnBurst((c - (GRID - 1) / 2) * CELL, 0, (r - (GRID - 1) / 2) * CELL, "#4ade80", 4);
        }
      }
      const total = rows.length + cols.length;
      if (total > 0) {
        addScore(total * 30 + (total > 1 ? total * 20 : 0));
        playSfx("score");
      }
    }

    function placeAt(br, bc) {
      if (dead) return;
      const piece = tray[selectedIdx];
      if (!canPlace(piece, br, bc)) { playSfx("hit"); return; }
      for (let i = 0; i < piece.cells.length; i++) {
        const r = br + piece.cells[i][1];
        const c = bc + piece.cells[i][0];
        board[r][c] = piece.hue || 180;
      }
      addScore(piece.cells.length * 5);
      playSfx("blip");
      tray[selectedIdx] = null;
      clearLines();

      let left = 0;
      for (let i = 0; i < tray.length; i++) {
        if (tray[i]) { left++; if (!tray[selectedIdx]) selectedIdx = i; }
      }
      if (left === 0) refillTray();
      if (!hasAnyMove()) { dead = true; playSfx("hit"); }
    }

    function reset() {
      board = makeBoard();
      score = 0; dead = false; frame = 0;
      particles.length = 0;
      reportScore(0);
      refillTray();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
      if (!wasDown && (k === "1" || k === "2" || k === "3")) {
        const idx = Number(k) - 1;
        if (tray[idx]) selectedIdx = idx;
      }
    });

    const onClick = (e) => {
      if (dead) { reset(); return; }
      const rect = eng.canvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;

      for (let t = 0; t < 3; t++) {
        const bx = W / 2 - 150 + t * 150;
        const by = H - 52;
        if (Math.abs(sx - bx) < 55 && Math.abs(sy - by) < 26 && tray[t]) {
          selectedIdx = t;
          playSfx("blip");
          return;
        }
      }

      let best = null, bestD = 26;
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const wx = (c - (GRID - 1) / 2) * CELL;
          const wz = (r - (GRID - 1) / 2) * CELL;
          const p = eng.project3D(wx, 0, wz);
          if (p) {
            const d = Math.hypot(sx - p.sx, sy - p.sy);
            if (d < bestD) { bestD = d; best = { r, c }; }
          }
        }
      }
      if (best) placeAt(best.r, best.c);
    };

    eng.canvas.addEventListener("click", onClick);
    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#071021");
      bg.addColorStop(1, "#030711");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = -295;
      cam.z = -245;
      cam.yaw = 0;
      cam.pitch = 0.74;
      cam.fov = 560;

      const drawables = [];
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const wx = (c - (GRID - 1) / 2) * CELL;
          const wz = (r - (GRID - 1) / 2) * CELL;
          const val = board[r][c];
          if (val) {
            drawables.push({
              z: wz,
              fn: () => drawCuboid3D(wx, -6, wz, CELL - 3, 14, CELL - 3, {
                top: "hsl(" + val + ", 85%, 76%)",
                front: "hsl(" + val + ", 78%, 55%)",
                side: "hsl(" + val + ", 72%, 34%)"
              })
            });
          } else {
            drawables.push({
              z: wz,
              fn: () => drawCuboid3D(wx, 4, wz, CELL - 3, 3, CELL - 3, {
                top: "#1e293b",
                front: "#0f172a",
                side: "#090d16"
              })
            });
          }
        }
      }

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();
      stepParticles3D();

      for (let t = 0; t < 3; t++) {
        const bx = W / 2 - 150 + t * 150;
        const by = H - 52;
        ctx.fillStyle = selectedIdx === t ? "rgba(56, 189, 248, 0.25)" : "rgba(30, 41, 59, 0.75)";
        ctx.strokeStyle = selectedIdx === t ? "#38bdf8" : "#475569";
        ctx.lineWidth = 1.5;
        ctx.fillRect(bx - 52, by - 22, 104, 44);
        ctx.strokeRect(bx - 52, by - 22, 104, 44);

        const piece = tray[t];
        if (piece) {
          ctx.fillStyle = "hsl(" + (piece.hue || 180) + ", 80%, 60%)";
          for (let k = 0; k < piece.cells.length; k++) {
            ctx.fillRect(bx - 14 + piece.cells[k][0] * 9, by - 8 + piece.cells[k][1] * 9, 7, 7);
          }
        }
      }

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("10x10 Board — Select piece (1-3 or click) & click grid", 18, 26);

      if (dead) drawOverlay("BOARD FULL", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("click", onClick);
    };
  };

  // ===========================================================================
  // 22. TOWER STACKER — 3D Swinging Crane Block Drop, Alignment Precision,
  //     Swaying Pendulum & Tower Height Scoring
  // ===========================================================================
  Reg["tower-stacker"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let blocks = [], curBlock = null, swingPhase = 0, swingSpeed = 0.045, swingAmp = 135;
    let dead = false, score = 0, frame = 0;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnCraneBlock() {
      const top = blocks[blocks.length - 1];
      swingPhase = 0;
      swingSpeed = Math.min(0.11, 0.045 + blocks.length * 0.0022);
      curBlock = {
        x: 0,
        y: top.y - 22,
        z: 40,
        w: top.w,
        h: 20,
        d: 48
      };
    }

    function dropBlock() {
      if (dead) { reset(); return; }
      if (!curBlock) return;
      const top = blocks[blocks.length - 1];
      const delta = curBlock.x - top.x;
      const overlap = curBlock.w - Math.abs(delta);
      if (overlap <= 6) {
        dead = true;
        playSfx("hit");
        spawnBurst(curBlock.x, curBlock.y, 40, "#fb7185", 26);
        return;
      }
      const centerSnap = Math.abs(delta) < 6;
      const finalX = centerSnap ? top.x : top.x + delta * 0.5;
      const finalW = centerSnap ? curBlock.w : overlap;
      blocks.push({ x: finalX, y: curBlock.y, z: 40, w: finalW, h: 20, d: 48 });
      addScore(centerSnap ? 15 : 8);
      playSfx(centerSnap ? "score" : "blip");
      spawnBurst(finalX, curBlock.y, 40, centerSnap ? "#4ade80" : "#38bdf8", 10);
      spawnCraneBlock();
    }

    function reset() {
      blocks = [{ x: 0, y: 40, z: 40, w: 120, h: 24, d: 52 }];
      score = 0; dead = false; frame = 0;
      particles.length = 0;
      reportScore(0);
      spawnCraneBlock();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && (k === " " || k === "arrowdown" || k === "s")) dropBlock();
      if (!wasDown && k === "r") reset();
    });

    const onPointerDown = (e) => { e.preventDefault(); dropBlock(); };
    eng.canvas.addEventListener("pointerdown", onPointerDown);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#090f1d");
      bg.addColorStop(0.6, "#162038");
      bg.addColorStop(1, "#060a14");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const top = blocks[blocks.length - 1];
      cam.x = 0;
      cam.y = top.y - 125;
      cam.z = -295;
      cam.yaw = 0;
      cam.pitch = 0.22;
      cam.fov = 560;

      if (!dead && curBlock) {
        swingPhase += swingSpeed;
        curBlock.x = Math.sin(swingPhase) * swingAmp;
      }

      drawWorldGrid3D(54, -80, 180, 220, 60, 0, "rgba(15, 23, 42, 0.75)", "rgba(56, 189, 248, 0.16)");

      const startIdx = Math.max(0, blocks.length - 14);
      for (let i = startIdx; i < blocks.length; i++) {
        const b = blocks[i];
        const hue = (i * 22) % 360;
        drawCuboid3D(b.x, b.y, b.z, b.w, b.h, b.d, {
          top: "hsl(" + hue + ", 85%, 76%)",
          front: "hsl(" + hue + ", 75%, 54%)",
          side: "hsl(" + hue + ", 70%, 34%)"
        });
      }

      if (curBlock && !dead) {
        drawCuboid3D(curBlock.x, curBlock.y, curBlock.z, curBlock.w, curBlock.h, curBlock.d, {
          top: "#fef08a",
          front: "#eab308",
          side: "#a16207"
        });
      }

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Floors Stacked: " + (blocks.length - 1), 18, 26);

      if (dead) drawOverlay("TOWER TOPPLED", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onPointerDown);
    };
  };

  // ===========================================================================
  // 23. TUNNEL RUSH 3D — 3D Cylindrical/Octagonal Tunnel Runner,
  //     Radial Wall Obstacles, Rotation Steering & Speed Escalation
  // ===========================================================================
  Reg["tunnel-rush-3d"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawPoly3D, drawSphere3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const SIDES = 10, TUNNEL_R = 135;
    let rot = 0, speed = 11.5, worldZ = 0, dead = false, score = 0, frame = 0;
    let rings = [];

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnRing(zPos) {
      const blocked = [];
      const count = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        blocked.push(Math.floor(Math.random() * SIDES));
      }
      rings.push({ z: zPos, blocked, passed: false });
    }

    function reset() {
      rot = 0; speed = 11.5; worldZ = 0; dead = false; score = 0; frame = 0;
      rings = [];
      particles.length = 0;
      reportScore(0);
      for (let z = 620; z < 2300; z += 360) spawnRing(z);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      ctx.fillStyle = "#04070f";
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = 0;
      cam.z = -230;
      cam.yaw = 0;
      cam.pitch = 0;
      cam.fov = 560;

      if (!dead) {
        const left = inp.keys["arrowleft"] || inp.keys["a"];
        const right = inp.keys["arrowright"] || inp.keys["d"];
        if (left) rot -= 0.055;
        if (right) rot += 0.055;

        worldZ += speed;
        speed = Math.min(21, speed + 0.0032);
        if (frame % 7 === 0) addScore(1);

        let maxZ = 0;
        for (let i = 0; i < rings.length; i++) if (rings[i].z > maxZ) maxZ = rings[i].z;
        if (maxZ - worldZ < 1500) spawnRing(Math.max(worldZ + 900, maxZ + 360));
      }

      // Tunnel segments
      for (let stepZ = 1400; stepZ >= 40; stepZ -= 140) {
        for (let s = 0; s < SIDES; s++) {
          const a0 = (s / SIDES) * Math.PI * 2 + rot;
          const a1 = ((s + 1) / SIDES) * Math.PI * 2 + rot;
          const x0 = Math.cos(a0) * TUNNEL_R, y0 = Math.sin(a0) * TUNNEL_R;
          const x1 = Math.cos(a1) * TUNNEL_R, y1 = Math.sin(a1) * TUNNEL_R;
          const zNear = stepZ - 138, zFar = stepZ;
          const hue = ((s * 24 + Math.floor(worldZ * 0.05)) % 360);
          drawPoly3D(
            [[x0, y0, zNear], [x1, y1, zNear], [x1, y1, zFar], [x0, y0, zFar]],
            "rgba(15, 23, 42, 0.72)",
            "hsla(" + hue + ", 80%, 58%, 0.45)",
            1
          );
        }
      }

      // Obstacles
      const playerSector = Math.floor(((((Math.PI / 2 - rot) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * SIDES) % SIDES;

      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        const rz = rg.z - worldZ;

        for (let b = 0; b < rg.blocked.length; b++) {
          const s = rg.blocked[b];
          const a0 = (s / SIDES) * Math.PI * 2 + rot;
          const a1 = ((s + 1) / SIDES) * Math.PI * 2 + rot;
          const rIn = TUNNEL_R - 34, rOut = TUNNEL_R - 2;
          drawPoly3D(
            [
              [Math.cos(a0) * rOut, Math.sin(a0) * rOut, rz],
              [Math.cos(a1) * rOut, Math.sin(a1) * rOut, rz],
              [Math.cos(a1) * rIn, Math.sin(a1) * rIn, rz],
              [Math.cos(a0) * rIn, Math.sin(a0) * rIn, rz]
            ],
            "#ef4444",
            "#fecaca",
            1.5
          );
        }

        if (!dead && rz < 76 && rz > 22) {
          for (let b = 0; b < rg.blocked.length; b++) {
            if (rg.blocked[b] === playerSector) {
              dead = true;
              playSfx("hit");
              spawnBurst(0, TUNNEL_R - 22, 40, "#ef4444", 26);
              break;
            }
          }
        }

        if (!rg.passed && rz < 15) {
          rg.passed = true;
          addScore(6);
        }
        if (rz < -180) rings.splice(i, 1);
      }

      drawSphere3D(0, TUNNEL_R - 22, 40, 11, "#e0f2fe", "#38bdf8", "#0369a1", "#38bdf8");
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Tunnel Speed: " + speed.toFixed(1), 18, 26);

      if (dead) drawOverlay("WALL IMPACT", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 24. KNIFE HIT 3D — 3D Rotating Target Wheel, Knife Throw Arc,
  //     Embedded Blade Collision & Apple/Target Scoring
  // ===========================================================================
  Reg["knife-hit-3d"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const WHEEL_Y = -45, WHEEL_R = 68, KNIFE_Z = 40;
    let wheelAngle = 0, wheelSpeed = 0.032, stuckAngles = [], flyingKnife = null;
    let knivesLeft = 7, stage = 1, score = 0, dead = false, frame = 0;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function setupStage(sNum) {
      wheelAngle = 0;
      wheelSpeed = (0.028 + Math.min(0.035, sNum * 0.004)) * (sNum % 2 === 0 ? -1 : 1);
      knivesLeft = 6 + Math.min(4, sNum);
      flyingKnife = null;
      stuckAngles = [];
      const pre = Math.min(3, sNum);
      for (let i = 0; i < pre; i++) {
        stuckAngles.push((i / pre) * Math.PI * 2);
      }
    }

    function throwKnife() {
      if (dead) { reset(); return; }
      if (flyingKnife || knivesLeft <= 0) return;
      knivesLeft--;
      flyingKnife = { x: 0, y: 125, vy: -18.5 };
      playSfx("blip");
    }

    function reset() {
      stage = 1; score = 0; dead = false; frame = 0;
      particles.length = 0;
      reportScore(0);
      setupStage(stage);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && (k === " " || k === "w" || k === "arrowup")) throwKnife();
      if (!wasDown && k === "r") reset();
    });

    const onPointerDown = (e) => { e.preventDefault(); throwKnife(); };
    eng.canvas.addEventListener("pointerdown", onPointerDown);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#140b1c");
      bg.addColorStop(0.6, "#271436");
      bg.addColorStop(1, "#0b0610");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = -15;
      cam.z = -310;
      cam.yaw = 0;
      cam.pitch = 0.06;
      cam.fov = 560;

      if (!dead) {
        wheelAngle += wheelSpeed;
        if (flyingKnife) {
          flyingKnife.y += flyingKnife.vy;
          if (flyingKnife.y <= WHEEL_Y + WHEEL_R - 6) {
            const impactAngle = (((Math.PI / 2 - wheelAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            let hitExisting = false;
            for (let i = 0; i < stuckAngles.length; i++) {
              let diff = Math.abs(stuckAngles[i] - impactAngle);
              if (diff > Math.PI) diff = Math.PI * 2 - diff;
              if (diff < 0.24) { hitExisting = true; break; }
            }

            if (hitExisting) {
              dead = true;
              flyingKnife = null;
              playSfx("hit");
              spawnBurst(0, WHEEL_Y + WHEEL_R, KNIFE_Z, "#fb7185", 24);
            } else {
              stuckAngles.push(impactAngle);
              flyingKnife = null;
              addScore(10);
              playSfx("score");
              spawnBurst(0, WHEEL_Y + WHEEL_R, KNIFE_Z, "#facc15", 10);

              if (knivesLeft === 0) {
                stage++;
                addScore(35);
                setupStage(stage);
              }
            }
          }
        }
      }

      // Rotating target log
      drawSphere3D(0, WHEEL_Y, KNIFE_Z, WHEEL_R, "#fed7aa", "#d97706", "#78350f", "#f59e0b");

      // Embedded knives
      for (let i = 0; i < stuckAngles.length; i++) {
        const a = stuckAngles[i] + wheelAngle;
        const kx = Math.cos(a) * (WHEEL_R + 18);
        const ky = WHEEL_Y + Math.sin(a) * (WHEEL_R + 18);
        drawCuboid3D(kx, ky, KNIFE_Z, 8, 34, 8, { top: "#f8fafc", front: "#cbd5e1", side: "#475569" });
      }

      if (flyingKnife) {
        drawCuboid3D(flyingKnife.x, flyingKnife.y, KNIFE_Z, 8, 36, 8, { top: "#fef08a", front: "#e2e8f0", side: "#64748b" });
      } else if (!dead) {
        drawCuboid3D(0, 125, KNIFE_Z, 8, 36, 8, { top: "#fef08a", front: "#e2e8f0", side: "#64748b" });
      }

      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Stage: " + stage + "   Knives Left: " + knivesLeft, 18, 26);

      if (dead) drawOverlay("BLADE CLASH", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointerdown", onPointerDown);
    };
  };

  // ===========================================================================
  // 25. PAPER.IO 2 — 3D Territory Capture Arena, Trail Ribbon,
  //     Loop Closure Flood-Fill & Rival Trail Cutout
  // ===========================================================================
  Reg["paper-io-2"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const G = 17, CELL = 24;
    // 0 = neutral, 1 = player territory, 2 = player trail
    let grid = [], pr = 8, pc = 8, dirR = 0, dirC = 1, moveTimer = 0;
    let dead = false, score = 0, frame = 0;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function countTerritory() {
      let n = 0;
      for (let r = 0; r < G; r++) {
        for (let c = 0; c < G; c++) {
          if (grid[r][c] === 1) n++;
        }
      }
      return n;
    }

    function captureTrailLoop() {
      for (let r = 0; r < G; r++) {
        for (let c = 0; c < G; c++) {
          if (grid[r][c] === 2) grid[r][c] = 1;
        }
      }
      // Flood-fill outside from edges to find enclosed interior cells
      const outside = [];
      const q = [];
      for (let r = 0; r < G; r++) {
        outside.push(new Array(G).fill(false));
      }
      for (let i = 0; i < G; i++) {
        if (grid[0][i] !== 1) { outside[0][i] = true; q.push([0, i]); }
        if (grid[G - 1][i] !== 1) { outside[G - 1][i] = true; q.push([G - 1, i]); }
        if (grid[i][0] !== 1) { outside[i][0] = true; q.push([i, 0]); }
        if (grid[i][G - 1] !== 1) { outside[i][G - 1] = true; q.push([i, G - 1]); }
      }
      while (q.length > 0) {
        const cur = q.shift();
        const cr = cur[0], cc = cur[1];
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (let d = 0; d < 4; d++) {
          const nr = cr + dirs[d][0], nc = cc + dirs[d][1];
          if (nr >= 0 && nr < G && nc >= 0 && nc < G && !outside[nr][nc] && grid[nr][nc] !== 1) {
            outside[nr][nc] = true;
            q.push([nr, nc]);
          }
        }
      }
      let newlyCaptured = 0;
      for (let r = 0; r < G; r++) {
        for (let c = 0; c < G; c++) {
          if (!outside[r][c] && grid[r][c] === 0) {
            grid[r][c] = 1;
            newlyCaptured++;
          }
        }
      }
      if (newlyCaptured > 0) {
        addScore(newlyCaptured * 10);
        playSfx("score");
        spawnBurst((pc - (G - 1) / 2) * CELL, -8, (pr - (G - 1) / 2) * CELL, "#38bdf8", 16);
      }
    }

    function reset() {
      grid = [];
      for (let r = 0; r < G; r++) grid.push(new Array(G).fill(0));
      pr = 8; pc = 8; dirR = 0; dirC = 1; moveTimer = 0;
      for (let r = pr - 1; r <= pr + 1; r++) {
        for (let c = pc - 1; c <= pc + 1; c++) {
          grid[r][c] = 1;
        }
      }
      dead = false; score = 0; frame = 0;
      particles.length = 0;
      reportScore(0);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
      if (!wasDown && !dead) {
        if ((k === "arrowup" || k === "w") && dirR !== 1) { dirR = -1; dirC = 0; }
        if ((k === "arrowdown" || k === "s") && dirR !== -1) { dirR = 1; dirC = 0; }
        if ((k === "arrowleft" || k === "a") && dirC !== 1) { dirR = 0; dirC = -1; }
        if ((k === "arrowright" || k === "d") && dirC !== -1) { dirR = 0; dirC = 1; }
      }
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#090f1e");
      bg.addColorStop(1, "#040711");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const px = (pc - (G - 1) / 2) * CELL;
      const pz = (pr - (G - 1) / 2) * CELL;
      cam.x = px * 0.45;
      cam.y = -285;
      cam.z = pz * 0.45 - 230;
      cam.yaw = 0;
      cam.pitch = 0.72;
      cam.fov = 560;

      if (!dead) {
        moveTimer++;
        if (moveTimer >= 11) {
          moveTimer = 0;
          const nr = pr + dirR;
          const nc = pc + dirC;
          if (nr < 0 || nr >= G || nc < 0 || nc >= G) {
            dead = true;
            playSfx("hit");
            spawnBurst(px, -8, pz, "#fb7185", 24);
          } else if (grid[nr][nc] === 2) {
            dead = true;
            playSfx("hit");
            spawnBurst(px, -8, pz, "#fb7185", 24);
          } else {
            pr = nr;
            pc = nc;
            if (grid[pr][pc] === 0) {
              grid[pr][pc] = 2;
              playSfx("blip");
            } else if (grid[pr][pc] === 1) {
              captureTrailLoop();
            }
          }
        }
      }

      const drawables = [];
      for (let r = 0; r < G; r++) {
        for (let c = 0; c < G; c++) {
          const wx = (c - (G - 1) / 2) * CELL;
          const wz = (r - (G - 1) / 2) * CELL;
          const v = grid[r][c];
          if (v === 1) {
            drawables.push({
              z: wz,
              fn: () => drawCuboid3D(wx, -4, wz, CELL - 2, 10, CELL - 2, { top: "#7dd3fc", front: "#0284c7", side: "#0369a1" })
            });
          } else if (v === 2) {
            drawables.push({
              z: wz,
              fn: () => drawCuboid3D(wx, -3, wz, CELL - 3, 8, CELL - 3, { top: "#bae6fd", front: "#38bdf8", side: "#0284c7" })
            });
          } else {
            drawables.push({
              z: wz,
              fn: () => drawCuboid3D(wx, 4, wz, CELL - 2, 4, CELL - 2, { top: "#1e293b", front: "#0f172a", side: "#090d16" })
            });
          }
        }
      }

      drawables.push({
        z: pz,
        fn: () => drawCuboid3D(px, -14, pz, CELL - 1, 18, CELL - 1, { top: "#fef08a", front: "#f59e0b", side: "#b45309" })
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Territory: " + countTerritory() + "/" + (G * G) + " — Close trail loops back to base", 18, 26);

      if (dead) drawOverlay("TRAIL CUT / OUT OF BOUNDS", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };
    // ===========================================================================
  // 26. SNAKE 3D — 3D Grid Snake Steering, Apple Target Pickup,
  //     Body Tail Following & Wall/Self Collision
  // ===========================================================================
  Reg["snake-3d"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const STEP = 24, HALF_G = 8;
    let snake = [], dir = { x: 1, z: 0 }, nextDir = { x: 1, z: 0 };
    let apple = { x: 3 * STEP, z: 0 }, moveTimer = 0, dead = false, score = 0, frame = 0;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function placeApple() {
      for (let attempt = 0; attempt < 80; attempt++) {
        const ax = (Math.floor(Math.random() * (HALF_G * 2 + 1)) - HALF_G) * STEP;
        const az = (Math.floor(Math.random() * (HALF_G * 2 + 1)) - HALF_G) * STEP;
        let hit = false;
        for (let i = 0; i < snake.length; i++) {
          if (snake[i].x === ax && snake[i].z === az) { hit = true; break; }
        }
        if (!hit) { apple = { x: ax, z: az }; return; }
      }
      apple = { x: 0, z: 0 };
    }

    function reset() {
      snake = [
        { x: 0, z: 0 },
        { x: -STEP, z: 0 },
        { x: -STEP * 2, z: 0 }
      ];
      dir = { x: 1, z: 0 };
      nextDir = { x: 1, z: 0 };
      moveTimer = 0; dead = false; score = 0; frame = 0;
      particles.length = 0;
      reportScore(0);
      placeApple();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
      if (!wasDown && !dead) {
        if ((k === "arrowup" || k === "w") && dir.z !== 1) nextDir = { x: 0, z: -1 };
        if ((k === "arrowdown" || k === "s") && dir.z !== -1) nextDir = { x: 0, z: 1 };
        if ((k === "arrowleft" || k === "a") && dir.x !== 1) nextDir = { x: -1, z: 0 };
        if ((k === "arrowright" || k === "d") && dir.x !== -1) nextDir = { x: 1, z: 0 };
      }
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#07131d");
      bg.addColorStop(1, "#03090f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const head = snake[0];
      cam.x = head.x * 0.45;
      cam.y = -275;
      cam.z = head.z * 0.45 - 235;
      cam.yaw = 0;
      cam.pitch = 0.68;
      cam.fov = 560;

      if (!dead) {
        moveTimer++;
        if (moveTimer >= 10) {
          moveTimer = 0;
          dir = nextDir;
          const nx = head.x + dir.x * STEP;
          const nz = head.z + dir.z * STEP;
          const bound = HALF_G * STEP;

          if (Math.abs(nx) > bound || Math.abs(nz) > bound) {
            dead = true;
            playSfx("hit");
            spawnBurst(head.x, 8, head.z, "#fb7185", 24);
          } else {
            for (let i = 0; i < snake.length; i++) {
              if (snake[i].x === nx && snake[i].z === nz) {
                dead = true;
                playSfx("hit");
                spawnBurst(head.x, 8, head.z, "#fb7185", 24);
                break;
              }
            }
          }

          if (!dead) {
            const ate = (nx === apple.x && nz === apple.z);
            snake.unshift({ x: nx, z: nz });
            if (ate) {
              addScore(10);
              playSfx("score");
              spawnBurst(apple.x, 8, apple.z, "#ef4444", 16);
              placeApple();
            } else {
              snake.pop();
            }
          }
        }
      }

      drawWorldGrid3D(20, -(HALF_G + 1) * STEP, (HALF_G + 1) * STEP, (HALF_G + 1) * STEP, STEP, 0, "rgba(10, 25, 38, 0.88)", "rgba(52, 211, 153, 0.18)");

      const drawables = [];
      drawables.push({
        z: apple.z,
        fn: () => drawSphere3D(apple.x, 8, apple.z, 10, "#fecaca", "#ef4444", "#7f1d1d", "#ef4444")
      });

      for (let i = snake.length - 1; i >= 0; i--) {
        const seg = snake[i];
        const isHead = i === 0;
        drawables.push({
          z: seg.z,
          fn: () => drawCuboid3D(seg.x, 8, seg.z, STEP - 3, isHead ? 20 : 17, STEP - 3, isHead
            ? { top: "#bbf7d0", front: "#22c55e", side: "#15803d" }
            : { top: "#86efac", front: "#16a34a", side: "#14532d" }
          )
        });
      }

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Length: " + snake.length, 18, 26);

      if (dead) drawOverlay("SNAKE CRASHED", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 27. SPACE WAVES — 3D Starfighter Shooter, Enemy Squadron Waves,
  //     Laser Bolts, Shield/Hull Integrity & Wave Clear Bonuses
  // ===========================================================================
  Reg["space-waves"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let sx = 0, hp = 100, wave = 1, bolts = [], foes = [], fireTimer = 0;
    let dead = false, score = 0, frame = 0;
    const SHIP_BOUND = 175;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function spawnWave(wNum) {
      foes = [];
      const cols = Math.min(6, 3 + Math.floor(wNum / 2));
      const rows = Math.min(3, 1 + Math.floor((wNum + 1) / 3));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          foes.push({
            x: (c - (cols - 1) / 2) * 56,
            y: -45 - r * 36,
            z: 240 + r * 55,
            dir: wNum % 2 === 0 ? -1 : 1,
            spd: 1.4 + Math.min(2.6, wNum * 0.15),
            hp: 15 + wNum * 5,
            alive: true
          });
        }
      }
    }

    function reset() {
      sx = 0; hp = 100; wave = 1; bolts = []; foes = []; fireTimer = 0;
      dead = false; score = 0; frame = 0;
      particles.length = 0;
      reportScore(0);
      spawnWave(wave);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#030712");
      bg.addColorStop(0.55, "#0d172e");
      bg.addColorStop(1, "#050914");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = sx * 0.35;
      cam.y = -75;
      cam.z = -265;
      cam.yaw = -sx * 0.0007;
      cam.pitch = 0.16;
      cam.fov = 560;

      if (!dead) {
        if (inp.keys["arrowleft"] || inp.keys["a"]) sx = Math.max(-SHIP_BOUND, sx - 6.2);
        if (inp.keys["arrowright"] || inp.keys["d"]) sx = Math.min(SHIP_BOUND, sx + 6.2);

        fireTimer--;
        if ((inp.keys[" "] || inp.keys["arrowup"] || inp.keys["w"]) && fireTimer <= 0) {
          fireTimer = 9;
          bolts.push({ x: sx, y: -12, z: 65, vz: 15 });
          playSfx("blip");
        }

        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.z += b.vz;
          let hit = false;
          for (let j = 0; j < foes.length; j++) {
            const f = foes[j];
            if (!f.alive) continue;
            if (Math.abs(b.x - f.x) < 24 && Math.abs(b.z - f.z) < 24) {
              f.hp -= 15;
              hit = true;
              spawnBurst(b.x, f.y, f.z, "#38bdf8", 8);
              if (f.hp <= 0) {
                f.alive = false;
                addScore(20);
                playSfx("score");
                spawnBurst(f.x, f.y, f.z, "#fb7185", 18);
              }
              break;
            }
          }
          if (hit || b.z > 620) bolts.splice(i, 1);
        }

        let remaining = 0;
        for (let i = 0; i < foes.length; i++) {
          const f = foes[i];
          if (!f.alive) continue;
          remaining++;
          f.x += f.dir * f.spd;
          if (Math.abs(f.x) > 165) {
            f.dir *= -1;
            f.z -= 18;
          }
          if (f.z < 95) {
            f.alive = false;
            remaining--;
            hp -= 22;
            playSfx("hit");
            spawnBurst(f.x, f.y, f.z, "#ef4444", 18);
            if (hp <= 0) {
              hp = 0;
              dead = true;
            }
          }
        }

        if (remaining === 0 && !dead) {
          wave++;
          addScore(60);
          playSfx("score");
          spawnWave(wave);
        }
      }

      drawWorldGrid3D(45, -120, 650, 220, 65, frame * 4, "rgba(8, 15, 32, 0.75)", "rgba(56, 189, 248, 0.16)");

      const drawables = [];
      for (let i = 0; i < bolts.length; i++) {
        const b = bolts[i];
        drawables.push({
          z: b.z,
          fn: () => drawCuboid3D(b.x, b.y, b.z, 6, 6, 22, { top: "#e0f2fe", front: "#38bdf8", side: "#0284c7" })
        });
      }
      for (let i = 0; i < foes.length; i++) {
        const f = foes[i];
        if (!f.alive) continue;
        drawables.push({
          z: f.z,
          fn: () => drawCuboid3D(f.x, f.y, f.z, 34, 20, 30, { top: "#fecdd3", front: "#e11d48", side: "#881337" })
        });
      }
      drawables.push({
        z: 45,
        fn: () => drawCuboid3D(sx, -10, 45, 38, 16, 36, { top: "#fef08a", front: "#f97316", side: "#9a3412" })
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Wave: " + wave + "   Hull HP: " + Math.ceil(hp) + "%   Space = Fire", 18, 26);

      if (dead) drawOverlay("HULL BREACHED", "Press Space / Enter / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); inp.cleanup(); };
  };

  // ===========================================================================
  // 28. BRICK BREAKER 3D — 3D Paddle & Ball Ricochet, Multi-Row Brick Matrix,
  //     Power-Up Drops & Stage Clears
  // ===========================================================================
  Reg["brick-breaker-3d"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    let px = 0, ball = { x: 0, y: 12, z: 75, vx: 4.2, vz: 5.2, r: 9 };
    let bricks = [], stage = 1, score = 0, dead = false, frame = 0;
    const PADDLE_W = 86, PADDLE_Z = 105, WALL_X = 175, FRONT_Z = 135, BACK_Z = -135;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function buildBricks(st) {
      bricks = [];
      const cols = 7, rows = Math.min(5, 3 + Math.floor(st / 2));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          bricks.push({
            x: (c - (cols - 1) / 2) * 44,
            y: 12,
            z: BACK_Z + 28 + r * 30,
            w: 38,
            h: 16,
            d: 22,
            hp: r === 0 && st > 1 ? 2 : 1,
            hue: (r * 55 + c * 22) % 360,
            alive: true
          });
        }
      }
    }

    function resetBall() {
      const spd = 5.4 + Math.min(3.5, stage * 0.35);
      const ang = (Math.random() - 0.5) * 0.7 - Math.PI / 2;
      ball = {
        x: px,
        y: 12,
        z: PADDLE_Z - 22,
        vx: Math.cos(ang) * spd,
        vz: Math.sin(ang) * spd,
        r: 9
      };
    }

    function reset() {
      px = 0; stage = 1; score = 0; dead = false; frame = 0;
      particles.length = 0;
      reportScore(0);
      buildBricks(stage);
      resetBall();
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && dead && (k === " " || k === "enter")) reset();
    });

    const onPointerMove = (e) => {
      const rect = eng.canvas.getBoundingClientRect();
      const norm = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      px = Math.max(-WALL_X + PADDLE_W * 0.5, Math.min(WALL_X - PADDLE_W * 0.5, norm * WALL_X));
    };
    eng.canvas.addEventListener("pointermove", onPointerMove);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#081224");
      bg.addColorStop(1, "#040913");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = -255;
      cam.z = -175;
      cam.yaw = 0;
      cam.pitch = 0.76;
      cam.fov = 560;

      if (!dead) {
        if (inp.keys["arrowleft"] || inp.keys["a"]) px = Math.max(-WALL_X + PADDLE_W * 0.5, px - 6.8);
        if (inp.keys["arrowright"] || inp.keys["d"]) px = Math.min(WALL_X - PADDLE_W * 0.5, px + 6.8);

        ball.x += ball.vx;
        ball.z += ball.vz;

        if (ball.x - ball.r < -WALL_X) { ball.x = -WALL_X + ball.r; ball.vx = Math.abs(ball.vx); playSfx("blip"); }
        if (ball.x + ball.r > WALL_X) { ball.x = WALL_X - ball.r; ball.vx = -Math.abs(ball.vx); playSfx("blip"); }
        if (ball.z - ball.r < BACK_Z) { ball.z = BACK_Z + ball.r; ball.vz = Math.abs(ball.vz); playSfx("blip"); }

        if (ball.vz > 0 && Math.abs(ball.z - PADDLE_Z) < 12 && Math.abs(ball.x - px) < PADDLE_W * 0.5 + ball.r) {
          const rel = (ball.x - px) / (PADDLE_W * 0.5);
          const spd = Math.hypot(ball.vx, ball.vz);
          ball.vx = rel * spd * 0.82;
          ball.vz = -Math.sqrt(Math.max(4, spd * spd - ball.vx * ball.vx));
          ball.z = PADDLE_Z - 13;
          playSfx("blip");
          spawnBurst(ball.x, 12, ball.z, "#38bdf8", 6);
        }

        if (ball.z > FRONT_Z) {
          dead = true;
          playSfx("hit");
          spawnBurst(ball.x, 12, ball.z, "#fb7185", 24);
        }

        let aliveBricks = 0;
        for (let i = 0; i < bricks.length; i++) {
          const br = bricks[i];
          if (!br.alive) continue;
          aliveBricks++;
          if (Math.abs(ball.x - br.x) < br.w * 0.5 + ball.r && Math.abs(ball.z - br.z) < br.d * 0.5 + ball.r) {
            br.hp--;
            ball.vz *= -1;
            if (br.hp <= 0) {
              br.alive = false;
              aliveBricks--;
              addScore(15);
              playSfx("score");
              spawnBurst(br.x, 12, br.z, "hsl(" + br.hue + ", 85%, 60%)", 14);
            } else {
              addScore(5);
              playSfx("blip");
            }
            break;
          }
        }

        if (aliveBricks === 0 && !dead) {
          stage++;
          addScore(50);
          playSfx("score");
          buildBricks(stage);
          resetBall();
        }
      }

      drawWorldGrid3D(22, BACK_Z - 15, FRONT_Z + 15, WALL_X + 15, 45, 0, "rgba(10, 22, 42, 0.88)", "rgba(56, 189, 248, 0.16)");

      const drawables = [];
      for (let i = 0; i < bricks.length; i++) {
        const br = bricks[i];
        if (!br.alive) continue;
        drawables.push({
          z: br.z,
          fn: () => drawCuboid3D(br.x, br.y, br.z, br.w, br.h, br.d, {
            top: "hsl(" + br.hue + ", 88%, 76%)",
            front: "hsl(" + br.hue + ", 78%, 55%)",
            side: "hsl(" + br.hue + ", 72%, 34%)"
          })
        });
      }
      drawables.push({
        z: PADDLE_Z,
        fn: () => drawCuboid3D(px, 12, PADDLE_Z, PADDLE_W, 14, 16, { top: "#e0f2fe", front: "#0284c7", side: "#0369a1" })
      });
      drawables.push({
        z: ball.z,
        fn: () => drawSphere3D(ball.x, ball.y, ball.z, ball.r, "#fef9c3", "#facc15", "#ca8a04", "#facc15")
      });

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Stage: " + stage, 18, 26);

      if (dead) drawOverlay("BALL LOST", "Click or Press Space / R to Restart");
      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointermove", onPointerMove);
    };
  };

  // ===========================================================================
  // 29. NEON PONG 3D — 3D Cyber Air-Hockey/Pong Table, AI Opponent Rally,
  //     Angle Deflection & Point Rally Scoring
  // ===========================================================================
  Reg["neon-pong-3d"] = function (eng) {
    const { ctx, W, H, cam, particles, spawnBurst, drawCuboid3D, drawSphere3D, drawWorldGrid3D, stepParticles3D, drawOverlay, reportScore, playSfx } = eng;
    const inp = bindKeys(eng);

    const HALF_W = 165, TABLE_FRONT = 128, TABLE_BACK = -128, PAD_W = 72;
    let px = 0, aiX = 0, puck = { x: 0, y: 12, z: 0, vx: 3.6, vz: 5.4, r: 9 };
    let playerPts = 0, aiPts = 0, dead = false, won = false, score = 0, frame = 0;

    function addScore(pts) {
      score += pts;
      reportScore(score);
    }

    function servePuck(dirZ) {
      const spd = 5.6 + Math.min(3.5, (playerPts + aiPts) * 0.25);
      const ang = (Math.random() - 0.5) * 0.65;
      puck = {
        x: 0,
        y: 12,
        z: 0,
        vx: Math.sin(ang) * spd,
        vz: Math.cos(ang) * spd * dirZ,
        r: 9
      };
    }

    function reset() {
      px = 0; aiX = 0; playerPts = 0; aiPts = 0; dead = false; won = false; score = 0; frame = 0;
      particles.length = 0;
      reportScore(0);
      servePuck(1);
    }

    inp.onKeyDown((k, wasDown) => {
      if (!wasDown && k === "r") reset();
      if (!wasDown && (dead || won) && (k === " " || k === "enter")) reset();
    });

    const onPointerMove = (e) => {
      const rect = eng.canvas.getBoundingClientRect();
      const norm = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      px = Math.max(-HALF_W + PAD_W * 0.5, Math.min(HALF_W - PAD_W * 0.5, norm * HALF_W));
    };
    eng.canvas.addEventListener("pointermove", onPointerMove);

    reset();
    let raf = 0;

    function step() {
      frame++;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#090617");
      bg.addColorStop(1, "#04020b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      cam.x = 0;
      cam.y = -245;
      cam.z = -185;
      cam.yaw = 0;
      cam.pitch = 0.72;
      cam.fov = 560;

      if (!dead && !won) {
        if (inp.keys["arrowleft"] || inp.keys["a"]) px = Math.max(-HALF_W + PAD_W * 0.5, px - 6.8);
        if (inp.keys["arrowright"] || inp.keys["d"]) px = Math.min(HALF_W - PAD_W * 0.5, px + 6.8);

        // AI tracking
        const aiSpd = 3.8 + Math.min(2.2, playerPts * 0.25);
        if (puck.x > aiX + 8) aiX = Math.min(HALF_W - PAD_W * 0.5, aiX + aiSpd);
        else if (puck.x < aiX - 8) aiX = Math.max(-HALF_W + PAD_W * 0.5, aiX - aiSpd);

        puck.x += puck.vx;
        puck.z += puck.vz;

        if (puck.x - puck.r < -HALF_W) { puck.x = -HALF_W + puck.r; puck.vx = Math.abs(puck.vx); playSfx("blip"); }
        if (puck.x + puck.r > HALF_W) { puck.x = HALF_W - puck.r; puck.vx = -Math.abs(puck.vx); playSfx("blip"); }

        // Player paddle hit (near front)
        if (puck.vz > 0 && Math.abs(puck.z - (TABLE_FRONT - 14)) < 12 && Math.abs(puck.x - px) < PAD_W * 0.5 + puck.r) {
          const rel = (puck.x - px) / (PAD_W * 0.5);
          const spd = Math.min(10.5, Math.hypot(puck.vx, puck.vz) * 1.04);
          puck.vx = rel * spd * 0.78;
          puck.vz = -Math.sqrt(Math.max(4, spd * spd - puck.vx * puck.vx));
          puck.z = TABLE_FRONT - 27;
          addScore(5);
          playSfx("blip");
          spawnBurst(puck.x, 12, puck.z, "#38bdf8", 8);
        }

        // AI paddle hit (near back)
        if (puck.vz < 0 && Math.abs(puck.z - (TABLE_BACK + 14)) < 12 && Math.abs(puck.x - aiX) < PAD_W * 0.5 + puck.r) {
          const rel = (puck.x - aiX) / (PAD_W * 0.5);
          const spd = Math.hypot(puck.vx, puck.vz);
          puck.vx = rel * spd * 0.75;
          puck.vz = Math.sqrt(Math.max(4, spd * spd - puck.vx * puck.vx));
          puck.z = TABLE_BACK + 27;
          playSfx("blip");
        }

        if (puck.z > TABLE_FRONT + 8) {
          aiPts++;
          playSfx("hit");
          spawnBurst(puck.x, 12, TABLE_FRONT, "#fb7185", 18);
          if (aiPts >= 7) dead = true;
          else servePuck(-1);
        } else if (puck.z < TABLE_BACK - 8) {
          playerPts++;
          addScore(25);
          playSfx("score");
          spawnBurst(puck.x, 12, TABLE_BACK, "#4ade80", 18);
          if (playerPts >= 7) won = true;
          else servePuck(1);
        }
      }

      drawWorldGrid3D(22, TABLE_BACK - 10, TABLE_FRONT + 10, HALF_W + 10, 45, 0, "rgba(14, 10, 32, 0.88)", "rgba(217, 70, 239, 0.2)");

      const drawables = [
        {
          z: TABLE_BACK + 14,
          fn: () => drawCuboid3D(aiX, 12, TABLE_BACK + 14, PAD_W, 14, 14, { top: "#fbcfe8", front: "#ec4899", side: "#831843" })
        },
        {
          z: TABLE_FRONT - 14,
          fn: () => drawCuboid3D(px, 12, TABLE_FRONT - 14, PAD_W, 14, 14, { top: "#a5f3fc", front: "#06b6d4", side: "#164e63" })
        },
        {
          z: puck.z,
          fn: () => drawSphere3D(puck.x, puck.y, puck.z, puck.r, "#fef08a", "#facc15", "#a16207", "#facc15")
        }
      ];

      drawables.sort((a, b) => b.z - a.z);
      for (let i = 0; i < drawables.length; i++) drawables[i].fn();
      stepParticles3D();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("You: " + playerPts + "   AI: " + aiPts + "   (First to 7)", 18, 26);

      if (won) drawOverlay("MATCH WON", "Press Space / Enter / R to Play Again");
      else if (dead) drawOverlay("AI TOOK THE MATCH", "Press Space / Enter / R to Retry");

      raf = requestAnimationFrame(step);
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      inp.cleanup();
      eng.canvas.removeEventListener("pointermove", onPointerMove);
    };
  };
})();