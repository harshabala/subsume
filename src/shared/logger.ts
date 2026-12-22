/// <reference types="vite/client" />
import { logDiagnostic, redactSecrets } from './diagnosticLog';

const DEBUG = import.meta.env.DEV;
const MAX_PERSISTED_DETAIL_LENGTH = 200;

function truncateForStorage(value: string): string {
  if (value.length <= MAX_PERSISTED_DETAIL_LENGTH) return value;
  return `${value.slice(0, MAX_PERSISTED_DETAIL_LENGTH)}…`;
}

function sanitizeForStorage(value: unknown): unknown {
  if (typeof value === 'string') {
    return truncateForStorage(redactSecrets(value));
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: truncateForStorage(redactSecrets(value.message)),
    };
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeForStorage);
  }
  if (value && typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (/(?:api[_-]?key|secret|token|password|email)/i.test(key)) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = sanitizeForStorage(entry);
      }
    }
    return sanitized;
  }
  return value;
}

function record(level: 'info' | 'warn' | 'error', [first, ...rest]: unknown[]) {
  const message = redactSecrets(typeof first === 'string' ? first : JSON.stringify(first) ?? '');
  const details = rest.length > 0 ? JSON.stringify(sanitizeForStorage(rest)) : undefined;
  logDiagnostic(level, 'logger', message, details);
}

export const logger = {
  log: (...args: unknown[]) => {
    if (DEBUG) {
      console.log(...args);
    }
  },
  info: (...args: unknown[]) => {
    if (DEBUG) {
      console.info(...args);
    }
    record('info', args);
  },
  warn: (...args: unknown[]) => {
    if (DEBUG) {
      console.warn(...args);
    }
    record('warn', args);
  },
  error: (...args: unknown[]) => {
    if (DEBUG) {
      console.error(...args);
    }
    record('error', args);
  },
};
