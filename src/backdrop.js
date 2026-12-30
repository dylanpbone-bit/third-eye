// The shared night sky: gradient, drifting stars, a slow mandala and rising
// motes. Menu and game both stand on it so the two screens feel like one place.
import { C } from './palette.js';

export function createBackdrop(scene) {
  const bg = scene.add
    .image(0, 0, 'bg-cosmic')
    .setOrigin(0.5)
    .setDepth(-100);

  const vignette = scene.add
    .image(0, 0, 'vignette')
    .setOrigin(0.5)
    .setDepth(-94)
    .setAlpha(0.88);

  const mandala = scene.add
    .image(0, 0, 'mandala')
    .setOrigin(0.5)
    .setDepth(-82)
    .setAlpha(0.28)
    .setBlendMode(Phaser.BlendModes.ADD);

  // Small local generator so the star layout is stable from run to run.
  let seed = 0x5eed1234;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stars = [];
  const tints = [C.cyan, C.violet, C.gold, C.white, C.lavender];
  for (let i = 0; i < 46; i++) {
    const star = scene.add
      .image(0, 0, 'spark')
      .setDepth(-90)
      .setBlendMode(Phaser.BlendModes.ADD);
    star.setData('nx', rnd());
    star.setData('ny', rnd());
    star.setData('size', 0.08 + rnd() * 0.16);
    star.setData('phase', rnd() * Math.PI * 2);
    star.setData('speed', 0.0008 + rnd() * 0.0014);
    star.setTint(tints[Math.floor(rnd() * tints.length)]);
    stars.push(star);
  }

  const zone = new Phaser.Geom.Rectangle(0, 0, 1, 1);
  const drifter = scene.add
    .particles(0, 0, 'spark', {
      emitZone: { type: 'random', source: zone },
      lifespan: { min: 4500, max: 8500 },
      speedY: { min: -24, max: -6 },
      speedX: { min: -8, max: 8 },
      scale: { start: 0.22, end: 0.03 },
      alpha: { start: 0.5, end: 0 },
      tint: { start: C.cyanPale, end: C.violet },
      frequency: 420,
      quantity: 1,
      blendMode: Phaser.BlendModes.ADD
    })
    .setDepth(-86);

  const api = {
    bg,
    vignette,
    mandala,
    stars,
    drifter,
    width: 1,
    height: 1,
    layout(width, height, centerX, centerY, diameter, mandalaAlpha = 0.28) {
      api.width = width;
      api.height = height;

      bg.setPosition(width / 2, height / 2);
      bg.setDisplaySize(width + 2, height + 2);

      vignette.setPosition(width / 2, height / 2);
      vignette.setDisplaySize(width, height);

      mandala.setPosition(centerX, centerY);
      mandala.setDisplaySize(diameter, diameter);
      mandala.setAlpha(mandalaAlpha);

      const starScale = Phaser.Math.Clamp(Math.min(width, height) / 520, 0.8, 1.6);
      for (const star of stars) {
        star.setPosition(star.getData('nx') * width, star.getData('ny') * height);
        star.setScale(star.getData('size') * starScale);
      }

      zone.setTo(0, 0, width, height);
    },
    update(delta, time) {
      mandala.rotation += delta * 0.000035;
      for (const star of stars) {
        const pulse = 0.5 + 0.5 * Math.sin(time * star.getData('speed') + star.getData('phase'));
        star.setAlpha(0.18 + 0.6 * pulse);
      }
    }
  };

  return api;
}
