export function startDesktopEngine(): {
  engine: Record<string, (...args: unknown[]) => unknown>;
  close: () => Promise<number>;
};
