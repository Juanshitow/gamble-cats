/**
 * Comportamiento de botón (GDD §9.3): al pasar el mouse sube 1 px, al apretar baja y hace "click".
 * Sirve para cualquier objeto con posición (texto, sprite, contenedor).
 */
import { sfx } from '../audio';

type Pressable = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform & {
    setInteractive(config?: Phaser.Types.Input.InputConfiguration): unknown;
  };

export function makeButton(obj: Pressable, onPress: () => void): void {
  const restY = obj.y;
  obj.setInteractive({ useHandCursor: true });
  obj.on('pointerover', () => obj.setY(restY - 1));
  obj.on('pointerout', () => obj.setY(restY));
  obj.on('pointerdown', () => {
    obj.setY(restY + 1);
    sfx().play('click_pop', { pitch: 1.6, volume: 0.5, vary: false });
    onPress();
  });
  obj.on('pointerup', () => obj.setY(restY - 1));
}
