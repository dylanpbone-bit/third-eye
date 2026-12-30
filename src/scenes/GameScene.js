// The game: guide a spark of awareness around the field, gather light, avoid
// the veils, and open the third eye in three stages.
import { createBackdrop } from '../backdrop.js';
import { PALETTE, C } from '../palette.js';
import { IS_TOUCH } from '../platform.js';
import { createButton, textStyle, titleStyle } from '../ui.js';
import { haptic } from '../haptics.js';

const TOTAL_SPARKS = 18;
const SPARKS_PER_STAGE = 6;
const MAX_CLARITY = 3;
const PLAYER_SPEED = 355;
const EYE_THRESHOLDS = [0, 3, 6, 12, 18];

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init() {
    this.state = 'playing';
    this.clarity = MAX_CLARITY;
    this.collected = 0;
    this.stagesDone = 0;
    this.stage = 0;
    this.invulnUntil = 0;
    this.elapsed = 0;
    this.restarting = false;
    this.overlay = null;
    this.W = 0;
    this.H = 0;
    this.pulse = {
      phase: 'ready',
      elapsed: 0,
      chargeMs: 500,
      cooldownMs: 3000
    };
    this.joy = {
      active: false,
      pointerId: null,
      baseX: 0,
      baseY: 0,
      knobX: 0,
      knobY: 0,
      dx: 0,
      dy: 0
    };
  }

  create() {
    this.cameras.main.setBackgroundColor(PALETTE.bg);
    this.backdrop = createBackdrop(this);

    this.frameGfx = this.add.graphics().setDepth(5);
    this.hudGfx = this.add.graphics().setDepth(29);
    this.joyGfx = this.add.graphics().setDepth(45);

    // ---- HUD ------------------------------------------------------------
    this.clarityLabel = this.add
      .text(0, 0, 'CLARITY', textStyle(10, { color: PALETTE.muted, letterSpacing: 2 }))
      .setOrigin(0, 0.5)
      .setDepth(30);

    this.clarityIcons = [];
    for (let i = 0; i < MAX_CLARITY; i++) {
      this.clarityIcons.push(
        this.add.image(0, 0, 'clarity-full').setDepth(30)
      );
    }

    this.eyeIcon = this.add.image(0, 0, 'eye-0').setDepth(30);
    this.progressText = this.add
      .text(0, 0, `0 / ${TOTAL_SPARKS}`, textStyle(11, { fontStyle: '600', color: PALETTE.muted }))
      .setOrigin(0.5)
      .setDepth(30);

    this.pauseButton = this.add
      .image(0, 0, 'ui-round')
      .setDepth(31)
      .setInteractive({ useHandCursor: true });
    this.pauseIcon = this.add.image(0, 0, 'icon-pause').setDepth(32);
    this.pauseButton.on('pointerdown', (pointer, localX, localY, event) => {
      if (event && event.stopPropagation) event.stopPropagation();
      if (this.state === 'playing') this.pauseGame();
    });
    this.pauseButton.on('pointerover', () => this.pauseButton.setAlpha(0.9));
    this.pauseButton.on('pointerout', () => this.pauseButton.setAlpha(1));

    // Calming pulse control: an on-screen resonance button (click, tap, or
    // Space), with a ring that shows its charge and cooldown.
    this.pulseButtonGfx = this.add.graphics().setDepth(40);
    this.pulseButton = this.add
      .image(0, 0, 'ui-round')
      .setDepth(39)
      .setInteractive({ useHandCursor: true });
    this.pulseIcon = this.add.image(0, 0, 'icon-waves').setDepth(41);
    this.pulseButton.on('pointerdown', (pointer, localX, localY, event) => {
      if (event && event.stopPropagation) event.stopPropagation();
      this.tryStartPulse();
    });
    this.sparkPulseGfx = this.add.graphics().setDepth(21);

    // ---- physics groups -------------------------------------------------
    this.motes = this.physics.add.group({
      allowGravity: false,
      collideWorldBounds: true,
      bounceX: 1,
      bounceY: 1
    });
    this.veils = this.physics.add.group({
      allowGravity: false,
      collideWorldBounds: true,
      bounceX: 1,
      bounceY: 1
    });

    const burstConfig = (tint) => ({
      speed: { min: 70, max: 200 },
      lifespan: { min: 320, max: 680 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 1, end: 0 },
      rotate: { min: 0, max: 220 },
      tint,
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
      frequency: -1
    });
    this.bursts = {
      cyan: this.add.particles(0, 0, 'star4', burstConfig(C.cyan)).setDepth(24),
      gold: this.add.particles(0, 0, 'star4', burstConfig(C.goldLight)).setDepth(24),
      danger: this.add.particles(0, 0, 'star4', burstConfig(C.danger)).setDepth(24)
    };

    // ---- input ----------------------------------------------------------
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');
    this.keyP = this.input.keyboard.addKey('P');
    this.keyEsc = this.input.keyboard.addKey('ESC');
    this.keyR = this.input.keyboard.addKey('R');
    this.keyEnter = this.input.keyboard.addKey('ENTER');
    this.input.keyboard.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');

    // Lay out the HUD and the field before placing the player in it.
    this.layout(this.scale.gameSize);

    const R = this.playRect;
    this.player = this.physics.add
      .image(R.x + R.w / 2, R.y + R.h / 2, 'player')
      .setDepth(20)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.player.body.setAllowGravity(false);
    this.player.body.setCircle(11, 37, 37);
    this.player.setCollideWorldBounds(true);

    this.playerAura = this.add
      .image(this.player.x, this.player.y, 'ring-cyan')
      .setDepth(19)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.55)
      .setDisplaySize(58, 58);
    this.tweens.add({
      targets: this.playerAura,
      alpha: 0.26,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    this.trail = this.add
      .particles(0, 0, 'spark', {
        speed: { min: 4, max: 22 },
        lifespan: { min: 240, max: 480 },
        scale: { start: 0.34, end: 0 },
        alpha: { start: 0.8, end: 0 },
        tint: { start: C.cyanPale, end: C.violet },
        frequency: 26,
        quantity: 1,
        blendMode: Phaser.BlendModes.ADD
      })
      .setDepth(18);
    this.trail.startFollow(this.player);

    this.physics.add.overlap(this.player, this.motes, this.onCollectMote, null, this);
    this.physics.add.overlap(this.player, this.veils, this.onHitVeil, null, this);

    for (let i = 0; i < this.targetMotes(); i++) this.spawnMote(false);
    for (let i = 0; i < this.targetVeils(); i++) this.spawnVeil();

    this.moteTimer = this.time.addEvent({
      delay: 450,
      loop: true,
      callback: this.topUpMotes,
      callbackScope: this
    });

    this.drawHud();

    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerup', this.onPointerUp, this);
    this.input.on('pointerupoutside', this.onPointerUp, this);

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.layout, this);
      this.deactivateJoystick();
    });

    this.cameras.main.fadeIn(360, 5, 2, 15);
  }

  // ------------------------------------------------------------- layout

  layout(gameSize) {
    const W = gameSize.width;
    const H = gameSize.height;
    this.W = W;
    this.H = H;
    this.cameras.resize(W, H);

    this.hudH = Phaser.Math.Clamp(H * 0.14, 92, 124);
    this.bandH = IS_TOUCH ? Phaser.Math.Clamp(H * 0.2, 104, 156) : 0;
    this.bandTop = H - this.bandH;

    const side = Phaser.Math.Clamp(W * 0.035, 10, 22);
    const top = this.hudH + 2;
    const bottom = this.bandTop - 4;
    this.playRect = {
      x: side,
      y: top,
      w: Math.max(80, W - side * 2),
      h: Math.max(80, bottom - top)
    };
    const R = this.playRect;

    this.physics.world.setBounds(R.x, R.y, R.w, R.h);

    this.backdrop.layout(
      W,
      H,
      R.x + R.w / 2,
      R.y + R.h / 2,
      Math.max(R.w, R.h) * 1.16,
      0.27
    );

    // Field frame and the control band below it.
    const fg = this.frameGfx;
    fg.clear();
    fg.lineStyle(1.5, C.gold, 0.26);
    fg.strokeRoundedRect(R.x, R.y, R.w, R.h, 22);
    fg.lineStyle(1, C.violet, 0.24);
    fg.strokeRoundedRect(R.x + 6, R.y + 6, R.w - 12, R.h - 12, 17);
    if (this.bandH > 0) {
      fg.fillStyle(C.ink, 0.45);
      fg.fillRect(0, this.bandTop, W, this.bandH);
      fg.lineStyle(1.5, C.gold, 0.28);
      fg.lineBetween(18, this.bandTop, W - 18, this.bandTop);
      fg.fillStyle(C.gold, 0.55);
      fg.fillTriangle(W / 2, this.bandTop - 5, W / 2 + 5, this.bandTop, W / 2, this.bandTop + 5);
      fg.fillTriangle(W / 2, this.bandTop - 5, W / 2 - 5, this.bandTop, W / 2, this.bandTop + 5);
    }

    // HUD.
    const eyeH = Phaser.Math.Clamp(this.hudH * 0.42, 34, 52);
    this.eyeHudH = eyeH;
    this.eyeBaseScale = eyeH / 360;
    this.eyeIcon.setPosition(W / 2, 10 + eyeH / 2).setScale(this.eyeBaseScale);

    this.barW = Phaser.Math.Clamp(W * 0.38, 132, 244);
    this.barH = 7;
    this.barX = W / 2 - this.barW / 2;
    this.barY = 10 + eyeH + 11;
    this.progressText
      .setPosition(W / 2, this.barY + 15)
      .setFontSize(Math.round(Phaser.Math.Clamp(H * 0.015, 9, 12)));

    const left = R.x + 4;
    this.clarityLabel
      .setPosition(left + 2, 22)
      .setFontSize(Math.round(Phaser.Math.Clamp(W * 0.026, 9, 11)));
    const cSize = Phaser.Math.Clamp(eyeH * 0.52, 17, 23);
    for (let i = 0; i < this.clarityIcons.length; i++) {
      this.clarityIcons[i]
        .setPosition(left + cSize / 2 + i * (cSize + 4), 42 + cSize / 2)
        .setDisplaySize(cSize, cSize);
    }

    const pSize = Phaser.Math.Clamp(eyeH * 0.96, 38, 48);
    this.pauseButton
      .setPosition(W - R.x - pSize / 2 - 2, 14 + pSize / 2)
      .setDisplaySize(pSize, pSize);
    this.pauseIcon
      .setPosition(this.pauseButton.x, this.pauseButton.y)
      .setDisplaySize(pSize * 0.42, pSize * 0.42);

    // Resonance button: in the control band for touch, beside pause for mouse.
    let pulseSize;
    if (IS_TOUCH) {
      pulseSize = Math.min(
        Phaser.Math.Clamp(W * 0.19, 62, 78),
        this.bandH * 0.7
      );
      this.pulseButton.setPosition(
        W - R.x - pulseSize / 2 - 2,
        H - this.bandH / 2
      );
    } else {
      pulseSize = Math.min(56, Math.max(42, eyeH * 1.1));
      this.pulseButton.setPosition(
        this.pauseButton.x - pSize / 2 - 12 - pulseSize / 2,
        this.pauseButton.y
      );
    }
    this.pulseSize = pulseSize;
    this.pulseButton.setDisplaySize(pulseSize, pulseSize);
    this.pulseIcon
      .setPosition(this.pulseButton.x, this.pulseButton.y)
      .setDisplaySize(pulseSize * 0.44, pulseSize * 0.44);

    // Joystick geometry.
    this.joyRadius = Math.min(
      Phaser.Math.Clamp(W * 0.12, 44, 58),
      this.bandH > 0 ? this.bandH * 0.42 : 46
    );
    this.joyDock = {
      x: Phaser.Math.Clamp(W * 0.2, this.joyRadius + 18, W * 0.4),
      y: this.bandH > 0 ? H - this.bandH / 2 : H - 60
    };

    if (this.player && this.player.body) {
      const pad = 14;
      this.player.setPosition(
        Phaser.Math.Clamp(this.player.x, R.x + pad, R.x + R.w - pad),
        Phaser.Math.Clamp(this.player.y, R.y + pad, R.y + R.h - pad)
      );
    }

    this.drawHud();
    if (this.overlay) this.showOverlay(this.overlay.kind);
  }

  // ---------------------------------------------------------------- HUD

  eyeIndexFor(n) {
    if (n >= EYE_THRESHOLDS[4]) return 4;
    if (n >= EYE_THRESHOLDS[3]) return 3;
    if (n >= EYE_THRESHOLDS[2]) return 2;
    if (n >= EYE_THRESHOLDS[1]) return 1;
    return 0;
  }

  drawHud() {
    if (!this.hudGfx) return;
    const idx = this.eyeIndexFor(this.collected);
    this.eyeIcon.setTexture(`eye-${idx}`);

    for (let i = 0; i < this.clarityIcons.length; i++) {
      this.clarityIcons[i].setTexture(
        i < this.clarity ? 'clarity-full' : 'clarity-empty'
      );
    }

    const g = this.hudGfx;
    g.clear();
    const x = this.barX;
    const y = this.barY;
    const w = this.barW;
    const h = this.barH;
    const r = h / 2;

    g.fillStyle(C.ink, 0.72);
    g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 2);
    g.lineStyle(1, C.violet, 0.55);
    g.strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 2);

    const frac = Phaser.Math.Clamp(this.collected / TOTAL_SPARKS, 0, 1);
    if (frac > 0) {
      const fillW = Math.max(h, w * frac);
      g.fillStyle(C.cyan, 0.9);
      g.fillRoundedRect(x, y, fillW, h, r);
      g.fillStyle(C.goldLight, 0.78);
      g.fillRoundedRect(x, y, fillW, Math.max(2, h * 0.4), r);
    }

    for (let i = 1; i < 3; i++) {
      const mx = x + (w * i) / 3;
      const passed = this.collected >= i * SPARKS_PER_STAGE;
      g.fillStyle(C.ink, 0.92);
      g.fillCircle(mx, y + h / 2, 4);
      g.lineStyle(1.5, passed ? C.goldLight : C.gold, passed ? 1 : 0.6);
      g.strokeCircle(mx, y + h / 2, 4);
    }

    this.progressText.setText(`${this.collected} / ${TOTAL_SPARKS}`);
  }

  pulseEye() {
    if (!this.eyeIcon) return;
    this.tweens.killTweensOf(this.eyeIcon);
    this.eyeIcon.setScale(this.eyeBaseScale * 1.18);
    this.tweens.add({
      targets: this.eyeIcon,
      scaleX: this.eyeBaseScale,
      scaleY: this.eyeBaseScale,
      duration: 320,
      ease: 'Back.easeOut'
    });
  }

  pulseRing(x, y, key, startScale, endScale, duration, alpha = 0.85) {
    const ring = this.add
      .image(x, y, key)
      .setDepth(17)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(alpha)
      .setScale(startScale);
    this.tweens.add({
      targets: ring,
      scaleX: endScale,
      scaleY: endScale,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy()
    });
  }

  burst(x, y, kind, count) {
    const emitter = this.bursts[kind];
    if (emitter) emitter.explode(count, x, y);
  }

  // -------------------------------------------------------- calming pulse

  tryStartPulse() {
    if (this.state !== 'playing') return;
    if (this.pulse.phase !== 'ready') return;
    this.pulse.phase = 'charging';
    this.pulse.elapsed = 0;
    haptic('resonance');
  }

  updatePulse(dt) {
    const pulse = this.pulse;
    if (pulse.phase === 'charging') {
      pulse.elapsed += dt;
      if (pulse.elapsed >= pulse.chargeMs) this.firePulse();
    } else if (pulse.phase === 'cooldown') {
      pulse.elapsed += dt;
      if (pulse.elapsed >= pulse.cooldownMs) {
        pulse.phase = 'ready';
        pulse.elapsed = 0;
      }
    }
  }

  firePulse() {
    const pulse = this.pulse;
    pulse.phase = 'cooldown';
    pulse.elapsed = 0;

    const p = this.player;
    if (!p) return;

    this.pulseRing(p.x, p.y, 'ring-cyan', 0.35, 3.2, 520, 0.9);
    this.pulseRing(p.x, p.y, 'ring-gold', 0.25, 2.2, 420, 0.65);
    this.pushVeils(p.x, p.y, 380, this.time.now + 1500);
  }

  drawPulseButton(time) {
    const g = this.pulseButtonGfx;
    if (!g || !this.pulseButton) return;
    g.clear();

    const x = this.pulseButton.x;
    const y = this.pulseButton.y;
    const radius = this.pulseSize * 0.5 + 5;
    const pulse = this.pulse;

    g.lineStyle(3, C.violet, 0.28);
    g.strokeCircle(x, y, radius);

    let progress = 0;
    let color = C.goldLight;
    let alpha = 1;
    if (pulse.phase === 'ready') {
      progress = 1;
      color = C.cyanPale;
      alpha = 0.5 + 0.22 * Math.sin(time * 0.004);
    } else if (pulse.phase === 'charging') {
      progress = Phaser.Math.Clamp(pulse.elapsed / pulse.chargeMs, 0, 1);
      color = C.cyan;
      alpha = 1;
    } else {
      progress = 1 - Phaser.Math.Clamp(pulse.elapsed / pulse.cooldownMs, 0, 1);
      color = C.gold;
      alpha = 0.55;
    }

    if (progress > 0.001) {
      g.lineStyle(4, color, alpha);
      g.beginPath();
      g.arc(
        x,
        y,
        radius,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * progress,
        false,
        0
      );
      g.strokePath();
    }

    const dimmed = pulse.phase === 'cooldown';
    this.pulseButton.setAlpha(dimmed ? 0.74 : 1);
    this.pulseIcon.setAlpha(
      pulse.phase === 'charging'
        ? 0.6 + 0.4 * progress
        : dimmed
          ? 0.45
          : 0.95
    );
  }

  drawSparkPulse(time) {
    const g = this.sparkPulseGfx;
    if (!g) return;
    g.clear();
    if (this.state !== 'playing' || !this.player) return;

    const p = this.player;
    const pulse = this.pulse;
    const radius = 34;

    if (pulse.phase === 'ready') {
      g.lineStyle(1.5, C.cyan, 0.26 + 0.08 * Math.sin(time * 0.003));
      g.strokeCircle(p.x, p.y, radius);
    } else if (pulse.phase === 'charging') {
      const progress = Phaser.Math.Clamp(pulse.elapsed / pulse.chargeMs, 0, 1);
      g.lineStyle(1.2, C.violet, 0.25);
      g.strokeCircle(p.x, p.y, radius);
      g.lineStyle(3, C.cyan, 0.85);
      g.beginPath();
      g.arc(
        p.x,
        p.y,
        radius,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * progress,
        false,
        0
      );
      g.strokePath();
    } else {
      const remaining =
        1 - Phaser.Math.Clamp(pulse.elapsed / pulse.cooldownMs, 0, 1);
      g.lineStyle(1.2, C.violet, 0.18);
      g.strokeCircle(p.x, p.y, radius);
      if (remaining > 0.001) {
        g.lineStyle(2, C.gold, 0.32);
        g.beginPath();
        g.arc(
          p.x,
          p.y,
          radius,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * remaining,
          false,
          0
        );
        g.strokePath();
      }
    }
  }

  // ------------------------------------------------------------- spawning

  targetMotes() {
    return 4 + this.stage;
  }

  targetVeils() {
    return 1 + this.stage;
  }

  activeMotes() {
    let n = 0;
    for (const m of this.motes.getChildren()) {
      if (m.active && !m.getData('dying')) n++;
    }
    return n;
  }

  spawnMote(animate = true) {
    const R = this.playRect;
    const pad = 36;
    let x = R.x + R.w / 2;
    let y = R.y + R.h / 2;
    for (let tries = 0; tries < 8; tries++) {
      x = Phaser.Math.Between(Math.ceil(R.x + pad), Math.ceil(R.x + R.w - pad));
      y = Phaser.Math.Between(Math.ceil(R.y + pad), Math.ceil(R.y + R.h - pad));
      if (
        !this.player ||
        Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) > 96
      ) {
        break;
      }
    }

    const key = Math.random() < 0.28 ? 'mote-gold' : 'mote-cyan';
    const m = this.motes.create(x, y, key);
    m.setDepth(15).setBlendMode(Phaser.BlendModes.ADD);
    m.body.setAllowGravity(false);
    m.body.setCircle(14, 18, 18);
    m.setCollideWorldBounds(true);
    m.setBounce(1, 1);

    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const speed = 30 + this.stage * 9 + Phaser.Math.FloatBetween(0, 16);
    m.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);

    m.setData('expireAt', this.time.now + Phaser.Math.Between(10000, 14000));
    m.setData('dying', false);

    if (animate) {
      m.setScale(0.2).setAlpha(0);
      this.tweens.add({
        targets: m,
        scaleX: 1,
        scaleY: 1,
        alpha: 1,
        duration: 320,
        ease: 'Back.easeOut'
      });
    }
    this.tweens.add({
      targets: m,
      angle: m.angle + 360,
      duration: Phaser.Math.Between(7000, 12000),
      repeat: -1
    });
    return m;
  }

  topUpMotes() {
    if (this.state !== 'playing') return;
    if (this.activeMotes() < this.targetMotes()) this.spawnMote(true);
  }

  expireMotes(time) {
    for (const m of this.motes.getChildren()) {
      if (!m.active || m.getData('dying')) continue;
      if (time >= m.getData('expireAt')) {
        m.setData('dying', true);
        if (m.body) m.body.enable = false;
        this.tweens.killTweensOf(m);
        this.tweens.add({
          targets: m,
          alpha: 0,
          scaleX: 0.4,
          scaleY: 0.4,
          duration: 420,
          ease: 'Sine.easeIn',
          onComplete: () => m.destroy()
        });
      }
    }
  }

  spawnVeil() {
    const R = this.playRect;
    const pad = 30;
    let x = R.x + R.w / 2;
    let y = R.y + pad;
    for (let tries = 0; tries < 10; tries++) {
      const side = Phaser.Math.Between(0, 3);
      if (side === 0) {
        x = Phaser.Math.Between(Math.ceil(R.x + pad), Math.ceil(R.x + R.w - pad));
        y = R.y + pad;
      } else if (side === 1) {
        x = Phaser.Math.Between(Math.ceil(R.x + pad), Math.ceil(R.x + R.w - pad));
        y = R.y + R.h - pad;
      } else if (side === 2) {
        x = R.x + pad;
        y = Phaser.Math.Between(Math.ceil(R.y + pad), Math.ceil(R.y + R.h - pad));
      } else {
        x = R.x + R.w - pad;
        y = Phaser.Math.Between(Math.ceil(R.y + pad), Math.ceil(R.y + R.h - pad));
      }
      if (
        !this.player ||
        Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) > 150
      ) {
        break;
      }
    }

    const v = this.veils.create(x, y, 'veil');
    v.setDepth(16);
    v.body.setAllowGravity(false);
    v.body.setCircle(16, 24, 24);
    v.setCollideWorldBounds(true);
    v.setBounce(1, 1);
    v.setData('stunUntil', 0);
    v.setData('speed', 84 + this.stage * 24);

    if (this.player) {
      const angle = Math.atan2(this.player.y - y, this.player.x - x);
      v.setVelocity(Math.cos(angle) * 40, Math.sin(angle) * 40);
    }
    v.setAlpha(0);
    this.tweens.add({
      targets: v,
      alpha: 0.96,
      duration: 420,
      ease: 'Sine.easeOut'
    });
    return v;
  }

  pushVeils(x, y, speed, stunUntil) {
    for (const v of this.veils.getChildren()) {
      if (!v.active) continue;
      let ang = Math.atan2(v.y - y, v.x - x);
      if (!Number.isFinite(ang)) ang = 0;
      v.setVelocity(Math.cos(ang) * speed, Math.sin(ang) * speed);
      v.setData('stunUntil', stunUntil);
    }
  }

  // ----------------------------------------------------------- collisions

  onCollectMote(player, mote) {
    if (this.state !== 'playing' || !mote.active || mote.getData('dying')) return;
    mote.setData('dying', true);
    const mx = mote.x;
    const my = mote.y;
    const gold = mote.texture.key === 'mote-gold';
    if (mote.body) mote.body.enable = false;
    this.tweens.killTweensOf(mote);
    mote.destroy();

    this.pulseRing(mx, my, gold ? 'ring-gold' : 'ring-cyan', 0.3, 1.5, 300, 0.8);
    this.burst(mx, my, gold ? 'gold' : 'cyan', 8);

    this.collected = Math.min(TOTAL_SPARKS, this.collected + 1);
    haptic('collect');

    const stagesDone = Math.min(3, Math.floor(this.collected / SPARKS_PER_STAGE));
    this.drawHud();
    this.pulseEye();

    if (stagesDone > this.stagesDone) {
      this.stagesDone = stagesDone;
      this.stage = Math.min(2, stagesDone);
      this.onStageAdvance();
    }
  }

  onStageAdvance() {
    if (!this.player) return;
    const p = this.player;
    const now = this.time.now;

    this.pulseRing(p.x, p.y, 'ring-gold', 0.4, 3.4, 700, 0.9);
    this.pulseRing(p.x, p.y, 'ring-cyan', 0.3, 2.2, 520, 0.65);
    this.pushVeils(p.x, p.y, 320, now + 1100);
    for (const v of this.veils.getChildren()) {
      if (v.active) v.setData('speed', 84 + this.stage * 24);
    }
    this.invulnUntil = Math.max(this.invulnUntil, now + 800);
    this.cameras.main.flash(320, 255, 232, 156, false);
    this.cameras.main.shake(160, 0.004);

    if (this.stagesDone >= 3) {
      this.winGame();
      return;
    }

    haptic('awaken');
    const extra = this.targetVeils() - this.veils.getChildren().length;
    const toAdd = Math.max(1, extra);
    for (let i = 0; i < toAdd; i++) this.spawnVeil();
  }

  onHitVeil(player, veil) {
    if (this.state !== 'playing' || !veil.active) return;
    const now = this.time.now;
    if (now < this.invulnUntil) return;

    this.clarity = Math.max(0, this.clarity - 1);
    this.invulnUntil = now + 1600;

    const ang = Math.atan2(veil.y - player.y, veil.x - player.x);
    veil.setVelocity(Math.cos(ang) * 300, Math.sin(ang) * 300);
    veil.setData('stunUntil', now + 1000);

    this.pulseRing(player.x, player.y, 'ring-danger', 0.3, 1.9, 380, 0.9);
    this.burst(player.x, player.y, 'danger', 12);
    this.cameras.main.shake(260, 0.012);
    this.cameras.main.flash(190, 251, 77, 109, false);
    haptic('veilHit');

    this.drawHud();
    if (this.clarity <= 0) this.loseGame();
  }

  // -------------------------------------------------------- game states

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.physics.pause();
    if (this.trail && this.trail.pause) this.trail.pause();
    this.deactivateJoystick();
    haptic('tick');
    this.showOverlay('paused');
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.physics.resume();
    if (this.trail && this.trail.resume) this.trail.resume();
    this.hideOverlay();
    haptic('tick');
  }

  winGame() {
    if (this.state !== 'playing') return;
    this.state = 'won';
    this.physics.pause();
    if (this.trail) this.trail.stop();
    this.deactivateJoystick();
    this.collected = TOTAL_SPARKS;
    this.drawHud();
    this.cameras.main.flash(500, 255, 236, 170, false);
    haptic('awaken');
    this.showOverlay('won');
  }

  loseGame() {
    if (this.state !== 'playing') return;
    this.state = 'over';
    this.physics.pause();
    if (this.trail) this.trail.stop();
    this.deactivateJoystick();
    if (this.player) this.player.setAlpha(1);
    if (this.player) this.burst(this.player.x, this.player.y, 'danger', 18);
    this.cameras.main.shake(420, 0.016);
    haptic('lose');
    this.showOverlay('over');
  }

  restartGame() {
    if (this.restarting) return;
    this.restarting = true;
    haptic('tick');
    this.scene.restart();
  }

  // ----------------------------------------------------------- overlays

  showOverlay(kind) {
    this.hideOverlay();

    const W = this.W;
    const H = this.H;
    const objs = [];

    const dimColor = kind === 'over' ? 0x140414 : kind === 'won' ? 0x0b0624 : 0x05020f;
    const dimAlpha = kind === 'paused' ? 0.72 : 0.84;
    const bg = this.add
      .rectangle(0, 0, W, H, dimColor, dimAlpha)
      .setOrigin(0, 0)
      .setDepth(100)
      .setInteractive(
        new Phaser.Geom.Rectangle(0, 0, W, H),
        Phaser.Geom.Rectangle.Contains
      );
    objs.push(bg);
    if (kind === 'over' || kind === 'won') {
      bg.on('pointerdown', () => this.restartGame());
    }

    let titleText = '';
    let titleColor = PALETTE.cream;
    let subtitle = '';
    let buttonLabel = '';
    let buttonIcon = null;
    let eyeKey = null;
    let stats = '';

    if (kind === 'paused') {
      titleText = 'STILLNESS';
      subtitle = 'Breathe. Then return.';
      buttonLabel = 'Resume';
      buttonIcon = 'icon-play';
    } else if (kind === 'over') {
      titleText = 'THE VEIL CLOSES';
      titleColor = '#ffd9e2';
      subtitle = 'Your clarity has scattered.';
      buttonLabel = 'Try again';
      buttonIcon = 'icon-rotate-ccw';
      eyeKey = 'eye-1';
      stats = `${this.collected} of ${TOTAL_SPARKS} sparks gathered`;
    } else {
      titleText = 'THIRD EYE OPEN';
      titleColor = PALETTE.goldLight;
      subtitle = 'You have awakened what lies within.';
      buttonLabel = 'Play again';
      buttonIcon = 'icon-rotate-ccw';
      eyeKey = 'eye-4';
      const seconds = Math.floor(this.elapsed / 1000);
      stats = `${TOTAL_SPARKS} sparks · ${seconds}s`;
    }

    let haloImg = null;
    if (kind === 'won') {
      haloImg = this.add
        .image(0, 0, 'halo-gold')
        .setDepth(101)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.85);
      objs.push(haloImg);
      this.tweens.add({
        targets: haloImg,
        alpha: 0.55,
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    let eyeImg = null;
    if (eyeKey) {
      eyeImg = this.add
        .image(0, 0, eyeKey)
        .setDepth(102)
        .setAlpha(kind === 'over' ? 0.9 : 1);
      objs.push(eyeImg);
    }

    const title = this.add
      .text(0, 0, titleText, titleStyle(40, { color: titleColor }))
      .setOrigin(0.5)
      .setDepth(105);
    title.setLetterSpacing(kind === 'won' ? 4 : 3);

    const sub = this.add
      .text(0, 0, subtitle, textStyle(16, { align: 'center', color: PALETTE.lavender }))
      .setOrigin(0.5)
      .setDepth(105);

    const stat = this.add
      .text(0, 0, stats, textStyle(13, { align: 'center', color: PALETTE.muted }))
      .setOrigin(0.5)
      .setDepth(105);

    objs.push(title, sub, stat);

    const button = createButton(this, {
      label: buttonLabel,
      icon: buttonIcon,
      width: 244,
      height: 58,
      depth: 108,
      onClick: () => {
        if (kind === 'paused') this.resumeGame();
        else this.restartGame();
      }
    });

    this.overlay = {
      kind,
      objs,
      bg,
      title,
      sub,
      stat,
      button,
      eyeImg,
      haloImg
    };
    this.layoutOverlay();
  }

  layoutOverlay() {
    const o = this.overlay;
    if (!o) return;
    const W = this.W;
    const H = this.H;

    const compact = H < 560;
    const hasEye = !!o.eyeImg;
    const eyeW = hasEye
      ? Phaser.Math.Clamp(Math.min(W * 0.52, H * 0.34), 130, 280)
      : 0;
    const eyeH = eyeW * 0.75;
    const titleSize = Math.round(
      Phaser.Math.Clamp(Math.min(W * 0.085, H * 0.095), 28, 50)
    );
    const subSize = Math.round(
      Phaser.Math.Clamp(Math.min(W * 0.042, H * 0.05), 13, 18)
    );
    const statSize = Math.round(
      Phaser.Math.Clamp(Math.min(W * 0.035, H * 0.042), 11, 14)
    );

    const gap = compact ? 10 : 16;
    const eyeBlock = hasEye ? eyeH + (compact ? 8 : 14) : 0;
    const titleH = titleSize * 1.15;
    const subH = subSize * 1.5;
    const statH = o.stat.text ? statSize * 1.6 : 0;
    const btnH = compact ? 50 : 58;
    const btnW = Math.min(244, W - 56);
    const total =
      eyeBlock +
      titleH +
      gap * 0.5 +
      subH +
      (statH ? gap * 0.35 + statH : 0) +
      gap * 1.2 +
      btnH;

    let y = Math.max(12, (H - total) / 2);

    if (hasEye) {
      const ey = y + eyeH / 2;
      o.eyeImg.setDisplaySize(eyeW, eyeH).setPosition(W / 2, ey);
      if (o.haloImg) {
        const hs = Math.max(eyeW * 2, eyeH * 2.6);
        o.haloImg.setDisplaySize(hs, hs).setPosition(W / 2, ey);
      }
      y += eyeBlock;
    }

    o.title.setFontSize(titleSize).setPosition(W / 2, y + titleH / 2);
    y += titleH + gap * 0.5;

    o.sub.setFontSize(subSize).setPosition(W / 2, y + subH / 2);
    y += subH;

    if (o.stat.text) {
      y += gap * 0.35;
      o.stat.setFontSize(statSize).setPosition(W / 2, y + statH / 2);
      y += statH;
    }

    y += gap * 1.2;

    o.button.bg.setDisplaySize(btnW, btnH);
    o.button.baseScaleX = o.button.bg.scaleX;
    o.button.baseScaleY = o.button.bg.scaleY;
    o.button.text.setFontSize(Math.round(btnH * 0.31));
    if (o.button.icon) {
      o.button.icon.setDisplaySize(btnH * 0.36, btnH * 0.36);
    }
    o.button.setPosition(W / 2, y + btnH / 2);
  }

  hideOverlay() {
    if (!this.overlay) return;
    const o = this.overlay;
    if (o.button) o.button.destroy();
    if (o.haloImg) {
      this.tweens.killTweensOf(o.haloImg);
      if (o.haloImg.active) o.haloImg.destroy();
    }
    for (const obj of o.objs) {
      if (obj && obj.active) obj.destroy();
    }
    this.overlay = null;
  }

  // ------------------------------------------------------ touch joystick

  startJoystick(pointer) {
    const r = this.joyRadius;
    const minY = this.bandTop + r + 3;
    const maxY = this.H - r - 3;
    const baseX = Phaser.Math.Clamp(pointer.x, r + 14, this.W - r - 14);
    const baseY = Phaser.Math.Clamp(pointer.y, minY, Math.max(minY, maxY));
    this.joy.active = true;
    this.joy.pointerId = pointer.id;
    this.joy.baseX = baseX;
    this.joy.baseY = baseY;
    this.joy.knobX = baseX;
    this.joy.knobY = baseY;
    this.joy.dx = 0;
    this.joy.dy = 0;
  }

  updateJoystick(pointer) {
    const r = this.joyRadius;
    let dx = pointer.x - this.joy.baseX;
    let dy = pointer.y - this.joy.baseY;
    const dist = Math.hypot(dx, dy);
    if (dist > r) {
      dx = (dx / dist) * r;
      dy = (dy / dist) * r;
    }
    this.joy.knobX = this.joy.baseX + dx;
    this.joy.knobY = this.joy.baseY + dy;

    let nx = dx / r;
    let ny = dy / r;
    if (Math.hypot(nx, ny) < 0.12) {
      nx = 0;
      ny = 0;
    }
    this.joy.dx = nx;
    this.joy.dy = ny;
  }

  deactivateJoystick() {
    this.joy.active = false;
    this.joy.pointerId = null;
    this.joy.dx = 0;
    this.joy.dy = 0;
  }

  drawJoystick() {
    const g = this.joyGfx;
    if (!IS_TOUCH || !g) return;
    g.clear();
    if (this.bandH <= 0) return;

    const r = this.joyRadius;
    const active = this.joy.active;
    const bx = active ? this.joy.baseX : this.joyDock.x;
    const by = active ? this.joy.baseY : this.joyDock.y;
    const kx = active ? this.joy.knobX : bx;
    const ky = active ? this.joy.knobY : by;
    const a = active ? 0.95 : 0.62;

    g.fillStyle(C.indigo, 0.6);
    g.fillCircle(bx, by, r);
    g.lineStyle(2, C.gold, 0.6 * a);
    g.strokeCircle(bx, by, r);
    g.lineStyle(1.2, C.violet, 0.8 * a);
    g.strokeCircle(bx, by, r * 0.72);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 - Math.PI / 2;
      g.fillStyle(C.goldLight, 0.55 * a);
      g.fillCircle(bx + Math.cos(ang) * (r + 7), by + Math.sin(ang) * (r + 7), 2.2);
    }

    g.lineStyle(1, C.cyan, 0.32 * a);
    g.lineBetween(bx - r * 0.36, by, bx + r * 0.36, by);
    g.lineBetween(bx, by - r * 0.36, bx, by + r * 0.36);

    g.fillStyle(C.violet, 0.92);
    g.fillCircle(kx, ky, r * 0.4);
    g.lineStyle(2, C.goldLight, 0.95);
    g.strokeCircle(kx, ky, r * 0.4);
    g.fillStyle(C.cyanPale, 0.9);
    g.fillCircle(kx, ky, r * 0.14);
    g.fillStyle(C.goldLight, 0.8);
    g.fillCircle(kx, ky, r * 0.055);
  }

  onPointerDown(pointer, currentlyOver) {
    if (this.state !== 'playing') return;
    if (currentlyOver && currentlyOver.length > 0) return;
    if (IS_TOUCH && pointer.y >= this.bandTop) {
      this.startJoystick(pointer);
    }
  }

  onPointerMove(pointer) {
    if (!IS_TOUCH || !this.joy.active) return;
    if (pointer.id !== this.joy.pointerId) return;
    this.updateJoystick(pointer);
  }

  onPointerUp(pointer) {
    if (!IS_TOUCH || !this.joy.active) return;
    if (pointer.id === this.joy.pointerId) this.deactivateJoystick();
  }

  // --------------------------------------------------------------- frame

  updatePlayer(dt) {
    const p = this.player;
    if (!p || !p.body) return;

    let ix = 0;
    let iy = 0;
    if (this.cursors.left.isDown || this.wasd.A.isDown) ix -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) ix += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) iy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) iy += 1;

    if (IS_TOUCH) {
      if (this.joy.active) {
        ix += this.joy.dx;
        iy += this.joy.dy;
      }
    } else {
      const pointer = this.input.activePointer;
      if (
        pointer &&
        pointer.isDown &&
        pointer.y >= this.playRect.y &&
        pointer.y <= this.playRect.y + this.playRect.h
      ) {
        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 12) {
          const strength = Math.min(1, d / 70);
          ix += (dx / d) * strength;
          iy += (dy / d) * strength;
        }
      }
    }

    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    const targetVx = ix * PLAYER_SPEED;
    const targetVy = iy * PLAYER_SPEED;
    const k = 1 - Math.exp(-dt / 55);
    p.body.velocity.x += (targetVx - p.body.velocity.x) * k;
    p.body.velocity.y += (targetVy - p.body.velocity.y) * k;
  }

  updateVeils(dt, time) {
    const p = this.player;
    if (!p) return;
    const damp = Math.exp(-dt / 360);
    const steer = 1 - Math.exp(-dt * 0.0016);
    for (const v of this.veils.getChildren()) {
      if (!v.active || !v.body) continue;
      if (time < v.getData('stunUntil')) {
        v.body.velocity.x *= damp;
        v.body.velocity.y *= damp;
        continue;
      }
      const dx = p.x - v.x;
      const dy = p.y - v.y;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = v.getData('speed');
      const desiredX = (dx / dist) * spd;
      const desiredY = (dy / dist) * spd;
      v.body.velocity.x += (desiredX - v.body.velocity.x) * steer;
      v.body.velocity.y += (desiredY - v.body.velocity.y) * steer;
      v.rotation += dt * 0.0004;
    }
  }

  update(time, delta) {
    const dt = Math.min(delta, 50);
    if (this.backdrop) this.backdrop.update(dt, time);

    // If iOS took the finger away without a pointerup (a system gesture, say),
    // drop the stick rather than leaving the spark drifting.
    if (IS_TOUCH && this.joy.active) {
      const manager = this.input && this.input.manager;
      const stickPointer =
        manager && manager.pointers ? manager.pointers[this.joy.pointerId] : null;
      if (!stickPointer || !stickPointer.isDown) this.deactivateJoystick();
    }

    if (this.state === 'playing') {
      if (
        Phaser.Input.Keyboard.JustDown(this.keyP) ||
        Phaser.Input.Keyboard.JustDown(this.keyEsc)
      ) {
        this.pauseGame();
      } else {
        if (Phaser.Input.Keyboard.JustDown(this.cursors.space)) {
          this.tryStartPulse();
        }
        this.elapsed += dt;
        this.updatePlayer(dt);
        this.updateVeils(dt, time);
        this.expireMotes(time);
        this.updatePulse(dt);
        if (this.player) {
          const invulnerable = time < this.invulnUntil;
          this.player.setAlpha(
            invulnerable ? 0.45 + 0.55 * Math.abs(Math.sin(time * 0.018)) : 1
          );
        }
      }
    } else if (this.state === 'paused') {
      if (
        Phaser.Input.Keyboard.JustDown(this.keyP) ||
        Phaser.Input.Keyboard.JustDown(this.keyEsc) ||
        Phaser.Input.Keyboard.JustDown(this.cursors.space) ||
        Phaser.Input.Keyboard.JustDown(this.keyEnter)
      ) {
        this.resumeGame();
      }
    } else if (this.state === 'over' || this.state === 'won') {
      if (
        Phaser.Input.Keyboard.JustDown(this.cursors.space) ||
        Phaser.Input.Keyboard.JustDown(this.keyEnter) ||
        Phaser.Input.Keyboard.JustDown(this.keyR)
      ) {
        this.restartGame();
      }
    }

    if (this.playerAura && this.player) {
      this.playerAura.setPosition(this.player.x, this.player.y);
    }
    this.drawPulseButton(time);
    this.drawSparkPulse(time);
    if (IS_TOUCH) this.drawJoystick();
  }
}
