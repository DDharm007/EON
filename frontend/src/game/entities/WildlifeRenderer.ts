import Phaser from 'phaser';
import { WildlifeKind, WildlifeState } from '../../../../src/simulation/types';

const KIND_TO_TEX: Record<WildlifeKind, string> = {
  prey_boar: 'wild_boar',
  prey_deer: 'wild_deer',
  prey_rabbit: 'wild_rabbit',
  prey_tapir: 'wild_tapir',
  predator_cat: 'wild_cat',
  predator_hyena: 'wild_hyena',
  predator_wolf: 'wild_wolf',
};

export class WildlifeRenderer {
  readonly wildlifeId: string;
  private sprite: Phaser.GameObjects.Sprite;
  private alertIcon: Phaser.GameObjects.Text;
  private currentAnim = '';

  constructor(scene: Phaser.Scene, animal: WildlifeState) {
    this.wildlifeId = animal.id;
    const tex = KIND_TO_TEX[animal.kind];
    this.sprite = scene.add.sprite(Math.round(animal.x), Math.round(animal.y), tex, 0);
    this.sprite.setOrigin(0.5, 23 / 28);

    this.alertIcon = scene.add.text(Math.round(animal.x), Math.round(animal.y) - 24, '!', {
      fontFamily: '"Courier New", monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#e87f46',
      stroke: '#14100c',
      strokeThickness: 3,
    });
    this.alertIcon.setOrigin(0.5, 1);
    this.alertIcon.setVisible(false);

    this.sync(animal);
  }

  sync(animal: WildlifeState): void {
    if (!animal.alive) {
      this.sprite.setVisible(false);
      this.alertIcon.setVisible(false);
      return;
    }

    this.sprite.setVisible(true);
    const px = Math.round(animal.x);
    const py = Math.round(animal.y);
    this.sprite.setPosition(px, py);
    this.sprite.setDepth(py);

    const tex = KIND_TO_TEX[animal.kind];
    const animKey = `${tex}_${animal.facing}`;
    const moving = Math.hypot(animal.vx, animal.vy) > 2;
    if (moving) {
      if (this.currentAnim !== animKey) {
        this.currentAnim = animKey;
        this.sprite.play(animKey);
      }
    } else if (this.sprite.anims.isPlaying) {
      this.sprite.anims.stop();
      this.currentAnim = '';
    }

    const showDanger =
      animal.role === 'predator' && (animal.state === 'stalking' || animal.state === 'chasing');
    this.alertIcon.setVisible(showDanger);
    if (showDanger) {
      this.alertIcon.setPosition(px, py - 24);
      this.alertIcon.setDepth(py + 1);
    }
  }

  destroy(): void {
    this.sprite.destroy();
    this.alertIcon.destroy();
  }
}
