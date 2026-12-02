import Phaser from 'phaser';
import { generateAllCharacterTextures } from '../art/CharacterSpriteGenerator';
import { generateEnvironmentTextures } from '../art/EnvironmentArtGenerator';
import { WorldBridge } from './WorldScene';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  create(): void {
    const bridge = this.registry.get('worldBridge') as WorldBridge;
    generateEnvironmentTextures(this, bridge.engine.map);
    generateAllCharacterTextures(this);

    if (!this.anims.exists('campfire_burn')) {
      this.anims.create({
        key: 'campfire_burn',
        frames: [
          { key: 'obj_campfire', frame: 0 },
          { key: 'obj_campfire', frame: 1 },
          { key: 'obj_campfire', frame: 2 },
          { key: 'obj_campfire', frame: 3 },
        ],
        frameRate: 7,
        repeat: -1,
      });
    }

    if (!this.anims.exists('river_ripple_anim')) {
      this.anims.create({
        key: 'river_ripple_anim',
        frames: [
          { key: 'fx_river_ripple', frame: 0 },
          { key: 'fx_river_ripple', frame: 1 },
          { key: 'fx_river_ripple', frame: 2 },
        ],
        frameRate: 3.5,
        repeat: -1,
      });
    }

    if (!this.anims.exists('bond_ring_anim')) {
      this.anims.create({
        key: 'bond_ring_anim',
        frames: [
          { key: 'fx_bond_ring', frame: 0 },
          { key: 'fx_bond_ring', frame: 1 },
        ],
        frameRate: 3,
        repeat: -1,
      });
    }

    if (!this.anims.exists('bird_fly')) {
      this.anims.create({
        key: 'bird_fly',
        frames: [
          { key: 'fx_bird', frame: 0 },
          { key: 'fx_bird', frame: 1 },
        ],
        frameRate: 5,
        repeat: -1,
      });
    }

    if (!this.anims.exists('insect_flutter')) {
      this.anims.create({
        key: 'insect_flutter',
        frames: [
          { key: 'fx_insect', frame: 0 },
          { key: 'fx_insect', frame: 1 },
        ],
        frameRate: 9,
        repeat: -1,
      });
    }

    this.scene.start('WorldScene');
  }
}
