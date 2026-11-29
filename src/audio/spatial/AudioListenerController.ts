import { computeViewForward } from '../../anchors/AnchorInteractionSystem';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { AudioBackendContextLike } from '../AudioTypes';

/**
 * Synchronizes Web Audio AudioListener position and orientation cleanly with NK-07's
 * Three.js first-person camera transforms (matching +Y up, -Z forward).
 */
export class AudioListenerController {
  private lastPosition: Vec3Tuple = { x: 0, y: 0, z: 0 };
  private lastYaw = 0;
  private lastPitch = 0;

  public getLastPosition(): Vec3Tuple {
    return { ...this.lastPosition };
  }

  public getLastOrientation(): { yaw: number; pitch: number } {
    return { yaw: this.lastYaw, pitch: this.lastPitch };
  }

  public updateFromCamera(
    ctx: AudioBackendContextLike | null,
    position: Vec3Tuple,
    yaw: number,
    pitch: number,
  ): void {
    this.lastPosition = { ...position };
    this.lastYaw = yaw;
    this.lastPitch = pitch;

    if (!ctx?.listener) {
      return;
    }

    const listener = ctx.listener;
    const forward = computeViewForward(yaw, pitch);
    const now = ctx.currentTime;

    if (
      listener.positionX?.setValueAtTime &&
      listener.positionY?.setValueAtTime &&
      listener.positionZ?.setValueAtTime
    ) {
      listener.positionX.setValueAtTime(position.x, now);
      listener.positionY.setValueAtTime(position.y, now);
      listener.positionZ.setValueAtTime(position.z, now);
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(position.x, position.y, position.z);
    }

    if (
      listener.forwardX?.setValueAtTime &&
      listener.forwardY?.setValueAtTime &&
      listener.forwardZ?.setValueAtTime &&
      listener.upX?.setValueAtTime &&
      listener.upY?.setValueAtTime &&
      listener.upZ?.setValueAtTime
    ) {
      listener.forwardX.setValueAtTime(forward.x, now);
      listener.forwardY.setValueAtTime(forward.y, now);
      listener.forwardZ.setValueAtTime(forward.z, now);
      listener.upX.setValueAtTime(0, now);
      listener.upY.setValueAtTime(1, now);
      listener.upZ.setValueAtTime(0, now);
    } else if (typeof listener.setOrientation === 'function') {
      listener.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0);
    }
  }
}
