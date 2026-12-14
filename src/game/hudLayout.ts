import type { HudLayoutConfig, TouchButtonId } from './types';

const STORAGE_KEY = 'strike_ops_hud_layout_v4';

export function createDefaultHudLayout(): HudLayoutConfig {
  return {
    sensitivity: 1.0,
    leftHanded: false,
    buttons: {
      fire: { id: 'fire', rightPct: 5, bottomPct: 18, sizePx: 70, opacity: 0.9 },
      jump: { id: 'jump', rightPct: 5, bottomPct: 39, sizePx: 46, opacity: 0.82 },
      switchWeapon: { id: 'switchWeapon', rightPct: 5, bottomPct: 54, sizePx: 44, opacity: 0.82 },
      crouch: { id: 'crouch', rightPct: 15, bottomPct: 18, sizePx: 46, opacity: 0.82 },
      reload: { id: 'reload', rightPct: 15, bottomPct: 35, sizePx: 46, opacity: 0.82 },
      scope: { id: 'scope', rightPct: 15, bottomPct: 51, sizePx: 44, opacity: 0.82 },
      buy: { id: 'buy', rightPct: 24, bottomPct: 20, sizePx: 46, opacity: 0.88 },
      useBomb: { id: 'useBomb', rightPct: 24, bottomPct: 37, sizePx: 50, opacity: 0.92 },
    },
  };
}

export function loadHudLayout(): HudLayoutConfig {
  const defaults = createDefaultHudLayout();
  if (typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<HudLayoutConfig>;
    const mergedButtons = { ...defaults.buttons };
    if (parsed.buttons) {
      for (const key of Object.keys(defaults.buttons) as TouchButtonId[]) {
        const b = parsed.buttons[key];
        if (b && typeof b.rightPct === 'number' && typeof b.bottomPct === 'number') {
          mergedButtons[key] = {
            ...defaults.buttons[key],
            rightPct: Math.max(1, Math.min(88, b.rightPct)),
            bottomPct: Math.max(2, Math.min(84, b.bottomPct)),
            sizePx: typeof b.sizePx === 'number' ? Math.max(40, Math.min(112, b.sizePx)) : defaults.buttons[key].sizePx,
            opacity: typeof b.opacity === 'number' ? Math.max(0.35, Math.min(1, b.opacity)) : defaults.buttons[key].opacity,
          };
        }
      }
    }
    return {
      sensitivity: typeof parsed.sensitivity === 'number' ? Math.max(0.3, Math.min(2.5, parsed.sensitivity)) : 1.0,
      leftHanded: Boolean(parsed.leftHanded),
      buttons: mergedButtons,
    };
  } catch {
    return defaults;
  }
}

export function saveHudLayout(config: HudLayoutConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}
