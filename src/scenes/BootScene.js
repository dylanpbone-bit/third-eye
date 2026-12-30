// Boot: draw every texture the game needs, register the few UI icons, then
// open on the title screen.
import { buildTextures } from '../art.js';
import { registerIcons } from '../icons.js';
import { PALETTE } from '../palette.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    registerIcons(this, ['pause', 'play', 'rotate-ccw', 'waves'], 96, PALETTE.cream);
  }

  create() {
    buildTextures(this);
    this.scene.start('Menu');
  }
}
