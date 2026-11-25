import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { WorldBridge, WorldScene } from './scenes/WorldScene';

export function createEonGame(parent: HTMLElement, bridge: WorldBridge): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: parent.clientWidth || window.innerWidth,
    height: parent.clientHeight || window.innerHeight,
    backgroundColor: '#161310',
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: '100%',
      height: '100%',
    },
    scene: [BootScene, WorldScene],
  });

  game.registry.set('worldBridge', bridge);
  return game;
}
