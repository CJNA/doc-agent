export type LogContext = Record<string, unknown> & {
  err?: Error | unknown;
};

export interface Logger {
  info: (obj: LogContext, msg: string) => void;
  warn: (obj: LogContext, msg: string) => void;
  error: (obj: LogContext, msg: string) => void;
  debug: (obj: LogContext, msg: string) => void;
}

const serializeErrors = (obj: LogContext): LogContext => {
  if (obj instanceof Error) {
    return { err: { name: obj.name, message: obj.message, stack: obj.stack } };
  }
  const result = { ...obj };
  if (result.err instanceof Error) {
    result.err = { name: result.err.name, message: result.err.message, stack: result.err.stack };
  }
  return result;
};

export const consoleLogger: Logger = {
  info: (obj, msg) => console.log(msg, serializeErrors(obj)),
  warn: (obj, msg) => console.warn(msg, serializeErrors(obj)),
  error: (obj, msg) => console.error(msg, serializeErrors(obj)),
  debug: (obj, msg) => console.log(msg, serializeErrors(obj)),
};

export const createPrefixedLogger = (prefix: string, logger?: Logger): Logger => {
  const base = logger ?? consoleLogger;
  return {
    info: (obj, msg) => base.info(obj, `[${prefix}] ${msg}`),
    warn: (obj, msg) => base.warn(obj, `[${prefix}] ${msg}`),
    error: (obj, msg) => base.error(obj, `[${prefix}] ${msg}`),
    debug: (obj, msg) => base.debug(obj, `[${prefix}] ${msg}`),
  };
};
