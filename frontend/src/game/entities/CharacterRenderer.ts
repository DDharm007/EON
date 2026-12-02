import Phaser from 'phaser';
import { CHARACTER_DEFINITIONS } from '../../../../src/simulation/characters/CharacterDefinitions';
import { PROTO_DIGITS } from '../../../../src/simulation/communication/PrimalLanguage';
import { AgentState, CharacterDefinition } from '../../../../src/simulation/types';
import {
  CHAR_ANCHOR_Y,
  CHAR_FRAME_H,
  getAnimKey,
  getBodyTextureKey,
  getCarriedItemOffset,
  getFaceFrameIndexByKey,
  getFaceTextureKey,
  getGestureFrameIndex,
  getGestureTextureKey,
  getHeadAnchor,
} from '../art/CharacterSpriteGenerator';
import { PALETTE } from '../art/palette';

interface BondMote {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

export class CharacterRenderer {
  readonly agentId: string;
  readonly container: Phaser.GameObjects.Container;

  private scene: Phaser.Scene;
  private spriteKeyId: string;
  private def: CharacterDefinition;
  private shadow: Phaser.GameObjects.Ellipse;
  private bondRing: Phaser.GameObjects.Sprite;
  private selectionBox: Phaser.GameObjects.Graphics;
  private bodySprite: Phaser.GameObjects.Sprite;
  private faceSprite: Phaser.GameObjects.Sprite;
  private gestureSprite: Phaser.GameObjects.Sprite;
  private carriedSprite: Phaser.GameObjects.Image;
  private nameLabel: Phaser.GameObjects.Text;
  private speechLabel: Phaser.GameObjects.Text;
  private bondMotes: BondMote[] = [];
  private lastVisualTime = 0;
  private moteSpawnCooldown = 0;
  private currentAnimKey = '';
  private hovered = false;
  private lastBracketKey = '';

  constructor(
    scene: Phaser.Scene,
    agent: AgentState,
    onClick: (agentId: string, doubleClick: boolean) => void,
  ) {
    this.scene = scene;
    this.agentId = agent.id;
    this.spriteKeyId = agent.visualTemplateId || agent.id;
    this.def =
      CHARACTER_DEFINITIONS.find((d) => d.id === this.spriteKeyId) ?? CHARACTER_DEFINITIONS[0];

    this.container = scene.add.container(Math.round(agent.x), Math.round(agent.y));

    this.shadow = scene.add.ellipse(0, -1, 22, 8, 0x14100c, 0.54);

    // Warm nesting ring shown beneath the pair during reproduction / pair-bonding
    this.bondRing = scene.add.sprite(0, -1, 'fx_bond_ring', 0);
    this.bondRing.setOrigin(0.5, 0.5);
    this.bondRing.setVisible(false);

    this.selectionBox = scene.add.graphics();
    this.drawSelectionBrackets(false);

    this.bodySprite = scene.add.sprite(0, 0, getBodyTextureKey(this.spriteKeyId), 0);
    this.bodySprite.setOrigin(0.5, CHAR_ANCHOR_Y / CHAR_FRAME_H);

    this.faceSprite = scene.add.sprite(0, -42, getFaceTextureKey(this.spriteKeyId), 0);
    this.faceSprite.setOrigin(0.5, 0.5);

    this.gestureSprite = scene.add.sprite(0, 0, getGestureTextureKey(this.spriteKeyId), 0);
    this.gestureSprite.setOrigin(0.5, CHAR_ANCHOR_Y / CHAR_FRAME_H);
    this.gestureSprite.setVisible(false);

    this.carriedSprite = scene.add.image(0, -21, 'item_stone');
    this.carriedSprite.setVisible(false);

    this.nameLabel = scene.add.text(0, -61, agent.name.toUpperCase(), {
      fontFamily: '"Courier New", ui-monospace, monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: PALETTE.boneLight,
      backgroundColor: '#14100c',
      padding: { x: 3, y: 1 },
    });
    this.nameLabel.setOrigin(0.5, 1);
    this.nameLabel.setVisible(false);

    this.speechLabel = scene.add.text(0, -61, '', {
      fontFamily: '"Courier New", ui-monospace, monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: PALETTE.boneLight,
      stroke: PALETTE.ink,
      strokeThickness: 4,
    });
    this.speechLabel.setOrigin(0.5, 1);
    this.speechLabel.setVisible(false);

    this.container.add([
      this.bondRing,
      this.shadow,
      this.selectionBox,
      this.bodySprite,
      this.faceSprite,
      this.gestureSprite,
      this.carriedSprite,
      this.nameLabel,
      this.speechLabel,
    ]);

    this.container.setSize(32, 56);
    const hitArea = new Phaser.Geom.Rectangle(-16, -54, 32, 56);
    this.container.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains);

    let lastClickAt = 0;
    let pointerDownInside = false;
    this.container.on('pointerover', () => {
      this.hovered = true;
    });
    this.container.on('pointerout', () => {
      this.hovered = false;
      pointerDownInside = false;
    });
    this.container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.rightButtonDown()) return;
      pointerDownInside = true;
    });
    this.container.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!pointerDownInside || pointer.rightButtonReleased()) return;
      pointerDownInside = false;
      const now = performance.now();
      const isDouble = now - lastClickAt < 340;
      lastClickAt = now;
      onClick(this.agentId, isDouble);
    });

    this.sync(agent, false, 0);
  }

  private drawSelectionBrackets(selected: boolean): void {
    const bracketKey = `${selected ? 1 : 0}_${this.hovered ? 1 : 0}`;
    if (this.lastBracketKey === bracketKey) return;
    this.lastBracketKey = bracketKey;
    this.selectionBox.clear();
    if (!selected && !this.hovered) return;
    const color = selected ? 0xf2a235 : 0xc4b496;
    const alpha = selected ? 1 : 0.75;
    this.selectionBox.lineStyle(1, color, alpha);
    const l = -13;
    const r = 13;
    const t = -7;
    const b = 4;
    this.selectionBox.beginPath();
    this.selectionBox.moveTo(l, t + 4);
    this.selectionBox.lineTo(l, t);
    this.selectionBox.lineTo(l + 4, t);
    this.selectionBox.moveTo(r - 4, t);
    this.selectionBox.lineTo(r, t);
    this.selectionBox.lineTo(r, t + 4);
    this.selectionBox.moveTo(l, b - 4);
    this.selectionBox.lineTo(l, b);
    this.selectionBox.lineTo(l + 4, b);
    this.selectionBox.moveTo(r - 4, b);
    this.selectionBox.lineTo(r, b);
    this.selectionBox.lineTo(r, b - 4);
    this.selectionBox.strokePath();
  }

  sync(agent: AgentState, isSelected: boolean, elapsedTimeSec: number): void {
    const dt = Math.max(0, Math.min(0.2, elapsedTimeSec - this.lastVisualTime));
    this.lastVisualTime = elapsedTimeSec;

    const pxX = Math.round(agent.x);
    const pxY = Math.round(agent.y);
    this.container.setPosition(pxX, pxY);
    this.container.setScale(agent.ageScale);
    this.container.setDepth(pxY);

    const targetAnim = getAnimKey(this.spriteKeyId, agent.posture, agent.facing);
    if (this.currentAnimKey !== targetAnim) {
      this.currentAnimKey = targetAnim;
      this.bodySprite.play(targetAnim);
    }

    if (agent.posture === 'sleep') {
      this.shadow.setPosition(0, -4);
      this.shadow.setSize(30, 10);
    } else {
      this.shadow.setPosition(0, -1);
      this.shadow.setSize(22, 8);
    }

    // Dedicated reproduction / pair-bonding ring & floating pixel motes
    const isBonding = agent.posture === 'bond_embrace';
    if (isBonding) {
      if (!this.bondRing.visible) {
        this.bondRing.setVisible(true);
        this.bondRing.play('bond_ring_anim');
      }
      this.moteSpawnCooldown -= dt;
      if (this.moteSpawnCooldown <= 0 && this.bondMotes.length < 3) {
        this.moteSpawnCooldown = 0.55;
        const mote = this.scene.add.image(
          pxX + Math.round((Math.random() - 0.5) * 18),
          pxY - 46,
          'fx_bond_mote',
          Math.random() > 0.4 ? 0 : 1,
        );
        mote.setDepth(pxY + 8);
        this.bondMotes.push({
          sprite: mote,
          vx: (Math.random() - 0.5) * 8,
          vy: -15 - Math.random() * 6,
          age: 0,
          life: 1.35,
        });
      }
    } else if (this.bondRing.visible) {
      this.bondRing.setVisible(false);
      this.bondRing.anims.stop();
    }

    for (let i = this.bondMotes.length - 1; i >= 0; i--) {
      const m = this.bondMotes[i];
      m.age += dt;
      if (m.age >= m.life) {
        m.sprite.destroy();
        this.bondMotes.splice(i, 1);
      } else {
        m.sprite.x += m.vx * dt;
        m.sprite.y += m.vy * dt;
        m.sprite.setAlpha(1 - m.age / m.life);
      }
    }

    const animIdx = this.bodySprite.anims.currentFrame?.index ?? 1;
    const frameZeroBased = Math.max(0, animIdx - 1);
    const headAnchor = getHeadAnchor(this.def, agent.posture, agent.facing, frameZeroBased);

    if (headAnchor.visible && agent.posture !== 'sleep') {
      this.faceSprite.setVisible(true);
      this.faceSprite.setPosition(headAnchor.x - 24, headAnchor.y - CHAR_ANCHOR_Y);
      this.faceSprite.setFrame(getFaceFrameIndexByKey(agent.expressionKey, agent.facing));
    } else {
      this.faceSprite.setVisible(false);
    }

    if (agent.gesture !== 'none' && agent.posture !== 'sleep') {
      const phase: 0 | 1 = Math.floor(elapsedTimeSec * 3.5) % 2 === 0 ? 0 : 1;
      this.gestureSprite.setVisible(true);
      this.gestureSprite.setFrame(getGestureFrameIndex(agent.gesture, agent.facing, phase));
    } else {
      this.gestureSprite.setVisible(false);
    }

    if (agent.carrying && agent.posture !== 'sleep') {
      const itemMap: Record<string, string> = {
        stone: 'item_stone',
        flint: 'item_flint',
        stone_tool: 'item_tool',
        branch: 'item_branch',
        leaves: 'item_leaves',
        mud: 'item_mud',
        reeds: 'item_reeds',
        bone: 'item_bone',
        berry: 'item_berry',
        fruit: 'item_fruit',
        root: 'item_root',
        nut: 'item_nut',
        mushroom: 'item_mushroom',
        meat: 'item_meat',
        body: 'item_body',
      };
      const texKey = itemMap[agent.carrying] ?? 'item_stone';
      if (this.carriedSprite.texture.key !== texKey) {
        this.carriedSprite.setTexture(texKey);
      }
      const off = getCarriedItemOffset(agent.posture, agent.facing, agent.gesture);
      this.carriedSprite.setPosition(off.x, off.y);
      this.carriedSprite.setVisible(true);
    } else {
      this.carriedSprite.setVisible(false);
    }

    this.drawSelectionBrackets(isSelected);
    this.nameLabel.setVisible(isSelected || this.hovered);

    if (agent.speechText && agent.speechTimer > 0 && agent.posture !== 'sleep') {
      const tally =
        agent.speechQuantity && PROTO_DIGITS[agent.speechQuantity]
          ? ` ${PROTO_DIGITS[agent.speechQuantity].tally}`
          : '';
      const display = `${agent.speechText}${tally}`;
      if (this.speechLabel.text !== display) {
        this.speechLabel.setText(display);
      }
      this.speechLabel.setPosition(0, isSelected || this.hovered ? -73 : -61);
      this.speechLabel.setVisible(true);
    } else {
      this.speechLabel.setVisible(false);
    }
  }

  destroy(): void {
    for (const m of this.bondMotes) {
      m.sprite.destroy();
    }
    this.bondMotes = [];
    this.container.destroy();
  }
}
