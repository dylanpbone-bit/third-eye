// Small shared UI pieces: text styles and a pill button that works by tap,
// click and key (the scene handles the key).
import { PALETTE, FONT_UI, FONT_TITLE } from './palette.js';

export const textStyle = (size, overrides = {}) => ({
  fontFamily: FONT_UI,
  fontSize: `${size}px`,
  color: PALETTE.lavender,
  ...overrides
});

export const titleStyle = (size, overrides = {}) => ({
  fontFamily: FONT_TITLE,
  fontSize: `${size}px`,
  fontStyle: 'bold',
  color: PALETTE.cream,
  shadow: { offsetX: 0, offsetY: 0, color: PALETTE.gold, blur: 18, fill: true },
  ...overrides
});

/// A pill button: an image background (also the hit area) with an optional
/// icon and a centred label. Returns handles so a layout can move every part.
export function createButton(scene, { label, icon, width = 244, height = 58, depth = 110, onClick }) {
  const bg = scene.add
    .image(0, 0, 'ui-button')
    .setDepth(depth)
    .setDisplaySize(width, height)
    .setInteractive({ useHandCursor: true });

  const text = scene.add
    .text(0, 0, label, {
      fontFamily: FONT_UI,
      fontSize: `${Math.round(height * 0.31)}px`,
      fontStyle: '600',
      color: PALETTE.cream
    })
    .setOrigin(0.5)
    .setDepth(depth + 1);

  let iconImg = null;
  if (icon) {
    iconImg = scene.add
      .image(0, 0, icon)
      .setDepth(depth + 1)
      .setDisplaySize(height * 0.36, height * 0.36);
  }

  const button = {
    bg,
    text,
    icon: iconImg,
    baseScaleX: bg.scaleX,
    baseScaleY: bg.scaleY,
    setPosition(x, y) {
      bg.setPosition(x, y);
      const offset = iconImg ? 14 : 0;
      text.setPosition(x + offset, y);
      if (iconImg) {
        iconImg.setPosition(x + offset - text.width / 2 - 16, y);
      }
    },
    setVisible(visible) {
      bg.setVisible(visible);
      text.setVisible(visible);
      if (iconImg) iconImg.setVisible(visible);
    },
    destroy() {
      bg.destroy();
      text.destroy();
      if (iconImg) iconImg.destroy();
    }
  };

  bg.on('pointerover', () => bg.setAlpha(0.92));
  bg.on('pointerout', () => bg.setAlpha(1));
  bg.on('pointerdown', (pointer, localX, localY, event) => {
    if (event && event.stopPropagation) event.stopPropagation();
    scene.tweens.killTweensOf(bg);
    bg.setAlpha(1);
    scene.tweens.add({
      targets: bg,
      scaleX: button.baseScaleX * 0.95,
      scaleY: button.baseScaleY * 0.95,
      duration: 70,
      yoyo: true,
      ease: 'Sine.easeInOut'
    });
    onClick();
  });

  return button;
}
