import Phaser from 'phaser';
import { CAVE_CENTER_PX, WORLD_HEIGHT_PX, WORLD_WIDTH_PX } from '../../../../src/simulation/world/WorldMap';

const ZOOM_LEVELS = [1.0, 1.35, 1.75, 2.25, 3.0, 4.0] as const;

export class CameraController {
  private readonly scene: Phaser.Scene;
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private zoomIndex = 2; // Starts at 2.0x crisp zoom
  private followAgentId: string | null = null;

  private isDragging = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private camStartX = 0;
  private camStartY = 0;

  private keys!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    UP: Phaser.Input.Keyboard.Key;
    DOWN: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
  };

  private onFollowChange?: (agentId: string | null) => void;

  constructor(scene: Phaser.Scene, onFollowChange?: (agentId: string | null) => void) {
    this.scene = scene;
    this.camera = scene.cameras.main;
    this.onFollowChange = onFollowChange;

    this.camera.setBounds(0, 0, WORLD_WIDTH_PX, WORLD_HEIGHT_PX);
    this.camera.setRoundPixels(true);
    this.resetCamera();

    if (scene.input.keyboard) {
      this.keys = {
        W: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
        A: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
        S: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
        D: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D, false),
        UP: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP, false),
        DOWN: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN, false),
        LEFT: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT, false),
        RIGHT: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT, false),
      };
    }

    this.bindPointerControls();
  }

  private bindPointerControls(): void {
    this.scene.input.on('wheel', (
      _pointer: Phaser.Input.Pointer,
      _gameObjects: unknown[],
      _dx: number,
      dy: number,
    ) => {
      if (dy < 0 && this.zoomIndex < ZOOM_LEVELS.length - 1) {
        this.zoomIndex++;
      } else if (dy > 0 && this.zoomIndex > 0) {
        this.zoomIndex--;
      }
      this.camera.setZoom(ZOOM_LEVELS[this.zoomIndex]);
    });

    this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.leftButtonDown() || pointer.middleButtonDown()) {
        this.isDragging = true;
        this.dragMoved = false;
        this.dragStartX = pointer.x;
        this.dragStartY = pointer.y;
        this.camStartX = this.camera.scrollX;
        this.camStartY = this.camera.scrollY;
      }
    });

    this.scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDragging || !pointer.isDown) return;
      const dx = pointer.x - this.dragStartX;
      const dy = pointer.y - this.dragStartY;
      if (!this.dragMoved && Math.hypot(dx, dy) > 5) {
        this.dragMoved = true;
        if (this.followAgentId !== null) {
          this.setFollowAgent(null);
        }
      }
      if (this.dragMoved) {
        this.camera.scrollX = this.camStartX - dx / this.camera.zoom;
        this.camera.scrollY = this.camStartY - dy / this.camera.zoom;
      }
    });

    this.scene.input.on('pointerup', () => {
      this.isDragging = false;
    });
  }

  wasDragGesture(): boolean {
    return this.dragMoved;
  }

  setFollowAgent(agentId: string | null): void {
    this.followAgentId = agentId;
    this.onFollowChange?.(agentId);
  }

  getFollowAgentId(): string | null {
    return this.followAgentId;
  }

  focusCave(): void {
    this.setFollowAgent(null);
    this.camera.pan(CAVE_CENTER_PX.x + 80, CAVE_CENTER_PX.y, 320, 'Sine.easeOut', true);
  }

  panToWorld(wx: number, wy: number): void {
    this.setFollowAgent(null);
    this.camera.centerOn(
      Math.max(0, Math.min(WORLD_WIDTH_PX, wx)),
      Math.max(0, Math.min(WORLD_HEIGHT_PX, wy)),
    );
  }

  getViewportRect(): { x: number; y: number; width: number; height: number } {
    const wv = this.camera.worldView;
    return {
      x: wv.x,
      y: wv.y,
      width: wv.width,
      height: wv.height,
    };
  }

  resetCamera(): void {
    this.setFollowAgent(null);
    this.zoomIndex = 2; // 1.75x showcases the sculpted 48x64 humans, fruit grove, river, banyan, & cave campfire
    this.camera.setZoom(ZOOM_LEVELS[this.zoomIndex]);
    this.camera.centerOn(420, 340);
  }

  getZoom(): number {
    return ZOOM_LEVELS[this.zoomIndex];
  }

  update(dtSeconds: number, getAgentPos: (id: string) => { x: number; y: number } | null): void {
    const activeEl = document.activeElement;
    const typingInInput =
      activeEl &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        (activeEl as HTMLElement).isContentEditable);

    if (!typingInInput && this.keys) {
      let mx = 0;
      let my = 0;
      if (this.keys.A.isDown || this.keys.LEFT.isDown) mx -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) mx += 1;
      if (this.keys.W.isDown || this.keys.UP.isDown) my -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) my += 1;

      if (mx !== 0 || my !== 0) {
        if (this.followAgentId !== null) {
          this.setFollowAgent(null);
        }
        const mag = Math.hypot(mx, my);
        const panSpeed = 240 / this.camera.zoom;
        this.camera.scrollX += (mx / mag) * panSpeed * dtSeconds;
        this.camera.scrollY += (my / mag) * panSpeed * dtSeconds;
      }
    }

    if (this.followAgentId) {
      const target = getAgentPos(this.followAgentId);
      if (target) {
        const desiredScrollX = target.x - this.camera.width / 2;
        const desiredScrollY = target.y - this.camera.height / 2;
        const lerp = 1 - Math.exp(-8 * dtSeconds);
        this.camera.scrollX += (desiredScrollX - this.camera.scrollX) * lerp;
        this.camera.scrollY += (desiredScrollY - this.camera.scrollY) * lerp;
      }
    }
  }
}
