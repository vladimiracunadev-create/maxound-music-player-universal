export const platform=globalThis.Capacitor?.getPlatform?.()||'web';
export const native=globalThis.Capacitor?.Plugins?.MaxoundNative||null;
export const canScan=platform==='android'&&Boolean(native);
