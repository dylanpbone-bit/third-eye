// The title screen: a radiant open eye over the night sky, one way in.
import { createBackdrop } from '../backdrop.js';
import { PALETTE } from '../palette.js';
import { IS_TOUCH } from '../platform.js';
import { titleStyle, textStyle } from '../ui.js';
import { haptic } from '../haptics.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    this.starting = false;
    this.cameras.main.setBackgroundColor(PALETTE.bg);

    this.backdrop = createBackdrop(this);

    this.halo = this.add
      .image(0, 0, 'halo-gold')
      .setDepth(4)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.9);
    this.eyeGlow = this.add
      .image(0, 0, 'ring-gold')
      .setDepth(5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.32);
    this.eye = this.add.image(0, 0, 'eye-4').setDepth(6);

    this.title = this.add
      .text(0, 0, 'THIRD EYE', titleStyle(48))
      .setOrigin(0.5)
      .setDepth(10);
    this.title.setLetterSpacing(5);

    this.tagline = this.add
      .text(
        0,
        0,
        'Open what lies within.',
        textStyle(18, {
          fontFamily: 'Palatino, "Palatino Linotype", Georgia, serif',
          fontStyle: 'italic',
          color: PALETTE.goldLight
        })
      )
      .setOrigin(0.5)
      .setDepth(10);

    const firstLine = IS_TOUCH
      ? 'Guide your spark with the move pad below.'
      : 'Move with WASD, arrows, or hold the mouse.';
    const pulseLine = IS_TOUCH
      ? 'Tap the ripple button to calm veils.'
      : 'Space or the ripple button calms veils.';
    this.hint = this.add
      .text(
        0,
        0,
        `${firstLine}\nGather light and avoid the veils.\n${pulseLine}`,
        textStyle(14, { align: 'center', color: PALETTE.muted, lineSpacing: 6 })
      )
      .setOrigin(0.5)
      .setDepth(10);

    this.prompt = this.add
      .text(
        0,
        0,
        IS_TOUCH ? 'Tap to awaken' : 'Press Space to awaken',
        textStyle(16, { fontStyle: '600', color: PALETTE.goldLight })
      )
      .setOrigin(0.5)
      .setDepth(10);

    this.tweens.add({
      targets: this.prompt,
      alpha: 0.35,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this.tweens.add({
      targets: this.eyeGlow,
      alpha: 0.58,
      duration: 1900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this.tweens.add({
      targets: this.halo,
      alpha: 0.58,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    this.input.on('pointerdown', () => this.begin());
    this.input.keyboard.on('keydown-SPACE', (event) => {
      if (event && event.preventDefault) event.preventDefault();
      this.begin();
    });
    this.input.keyboard.on('keydown-ENTER', () => this.begin());

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.layout, this);
    });

    this.layout(this.scale.gameSize);
    this.scheduleBlink();
  }

  scheduleBlink() {
    this.time.delayedCall(Phaser.Math.Between(2400, 4200), () => {
      if (this.starting) return;
      this.eye.setTexture('eye-0');
      this.time.delayedCall(110, () => {
        if (this.starting) return;
        this.eye.setTexture('eye-4');
        this.scheduleBlink();
      });
    });
  }

  begin() {
    if (this.starting) return;
    this.starting = true;
    haptic('start');
    this.prompt.setText('Awakening...');
    this.cameras.main.flash(220, 253, 230, 138, false);
    this.time.delayedCall(180, () => this.scene.start('Game'));
  }

  layout(gameSize) {
    const W = gameSize.width;
    const H = gameSize.height;
    this.cameras.resize(W, H);

    const compact = H < 520;
    const eyeW = Phaser.Math.Clamp(
      Math.min(W * 0.7, H * (compact ? 0.46 : 0.5)),
      150,
      420
    );
    const eyeH = eyeW * 0.75;
    const titleSize = Math.round(
      Phaser.Math.Clamp(Math.min(W * 0.115, H * 0.12), 30, 64)
    );
    const tagSize = Math.round(
      Phaser.Math.Clamp(Math.min(W * 0.048, H * 0.058), 15, 22)
    );
    const hintSize = Math.round(
      Phaser.Math.Clamp(Math.min(W * 0.038, H * 0.046), 12, 16)
    );
    const promptSize = Math.round(
      Phaser.Math.Clamp(Math.min(W * 0.042, H * 0.05), 14, 19)
    );

    let y = Math.max(12, H * (compact ? 0.045 : 0.055));
    const eyeY = y + eyeH / 2;
    y += eyeH + (compact ? 12 : 30);
    const titleY = y + titleSize * 0.5;
    y += titleSize * 1.05;
    const tagY = y + tagSize * 0.6;
    y += tagSize * 1.3 + (compact ? 8 : 20);

    this.hint.setFontSize(hintSize).setLineSpacing(compact ? 3 : 6);
    const hintHeight = this.hint.height;
    const hintY = y + hintHeight / 2;
    y += hintHeight + (compact ? 4 : 8);
    const promptY = Math.max(
      y + promptSize,
      H - Math.max(compact ? 28 : 54, H * 0.075)
    );

    this.backdrop.layout(
      W,
      H,
      W / 2,
      H * 0.45,
      Math.max(W, H) * 0.95,
      0.26
    );

    this.eye.setDisplaySize(eyeW, eyeH).setPosition(W / 2, eyeY);
    this.halo.setDisplaySize(eyeW * 1.9, eyeW * 1.9).setPosition(W / 2, eyeY);
    this.eyeGlow
      .setDisplaySize(eyeW * 1.05, eyeW * 1.05)
      .setPosition(W / 2, eyeY);

    this.title.setFontSize(titleSize).setPosition(W / 2, titleY);
    this.tagline.setFontSize(tagSize).setPosition(W / 2, tagY);
    this.hint.setPosition(W / 2, hintY);
    this.prompt.setFontSize(promptSize).setPosition(W / 2, promptY);
  }

  update(time, delta) {
    this.backdrop.update(delta, time);
  }
}
