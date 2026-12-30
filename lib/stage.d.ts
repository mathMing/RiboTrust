import type { Chain, Residue } from "./structures";
import type { Vector3, Quaternion } from "three";
export type Mode = "ribbon" | "stick" | "space";
export type CameraState = {
  rotation: Quaternion;
  x: number;
  y: number;
  zoom: number;
};
export type Hit = { r: Residue; ch: Chain; v: Vector3 };
export type Frame = {
  width: number;
  height: number;
  zoom: number;
  project: (v: Vector3) => { x: number; y: number; z: number };
  orientation: Quaternion;
  list: Hit[];
  scale: number;
};
export type Stage = {
  set(chains: Chain[], id: string): void;
  viewEuler(x: number, y: number, z: number, scale?: number): void;
  cameraState(): CameraState;
  syncCamera(state: CameraState): void;
  redraw(): void;
  choose(rs: Residue[]): void;
  reset(now?: boolean): void;
  magnify(factor: number): void;
  paint(): void;
  resize(): void;
  mode(mode: Mode): void;
  spin(value: boolean): void;
  panTool(value: boolean): void;
  dispose(): void;
};
export function createStage(
  canvas: HTMLCanvasElement,
  ui: {
    draw(frame: Frame): void;
    cameraChanged?(state: CameraState): void;
    pick?(hit: Hit | null): void;
    hover?(hit: Hit | null, x?: number, y?: number): void;
  },
): Stage;
