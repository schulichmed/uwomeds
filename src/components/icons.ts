/**
 * Line icons for the redesign look. The drawings live in src/data/icon-paths.mjs, shared with
 * the MedFriend bar. Use with `icon(name)` inside an element that sets `color`.
 */
import { PATHS, iconSvg } from '../data/icon-paths.mjs';

export type IconName = keyof typeof PATHS;

export function icon(name: IconName, size = 24): string {
  return iconSvg(name, size);
}
