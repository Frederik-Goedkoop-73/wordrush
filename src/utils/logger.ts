/**
 * Structured logger with levels. Defaults: 'debug' in development, 'warn' in
 * production builds. Never call it per gesture frame; log on state changes.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

declare const __DEV__: boolean | undefined;
const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

let currentLevel: LogLevel = process.env.NODE_ENV === 'test' ? 'silent' : isDev ? 'debug' : 'warn';

export interface LogEntry {
  at: number;
  level: LogLevel;
  scope: string;
  message: string;
  data?: Record<string, unknown>;
}

/** Ring buffer of recent entries for the debug screen. */
const recent: LogEntry[] = [];
const RECENT_MAX = 200;

export function setLogLevel(level: LogLevel): void {
  currentLevel = level;
}
export function getLogLevel(): LogLevel {
  return currentLevel;
}
export function recentLogs(): readonly LogEntry[] {
  return recent;
}

export interface Logger {
  debug(message: string, data?: Record<string, unknown>): void;
  info(message: string, data?: Record<string, unknown>): void;
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
}

export function createLogger(scope: string): Logger {
  const emit = (level: Exclude<LogLevel, 'silent'>, message: string, data?: Record<string, unknown>) => {
    const entry: LogEntry = { at: Date.now(), level, scope, message, data };
    recent.push(entry);
    if (recent.length > RECENT_MAX) recent.shift();
    if (ORDER[level] < ORDER[currentLevel]) return;
    const line = `[${scope}] ${message}`;

    (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line, data ?? '');
  };
  return {
    debug: (m, d) => emit('debug', m, d),
    info: (m, d) => emit('info', m, d),
    warn: (m, d) => emit('warn', m, d),
    error: (m, d) => emit('error', m, d),
  };
}
