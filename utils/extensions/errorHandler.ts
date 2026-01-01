/**
 * Extension Error Handler - 扩展错误处理系统
 * 捕获扩展错误，自动禁用问题扩展，记录错误日志
 */

import {
  ExtensionErrorCode,
  IExtensionError,
  Disposable,
} from '../../types/extension';

// ============================================================================
// 错误日志类型
// ============================================================================

export interface IErrorLogEntry {
  id: string;
  timestamp: number;
  error: IExtensionError;
  stack?: string;
}

// ============================================================================
// 错误处理器接口
// ============================================================================

export interface IExtensionErrorHandler {
  /** 处理错误 */
  handleError(error: IExtensionError, stack?: string): void;
  
  /** 创建错误 */
  createError(
    code: ExtensionErrorCode,
    message: string,
    extensionId?: string,
    details?: unknown
  ): IExtensionError;
  
  /** 获取扩展的错误日志 */
  getErrorLog(extensionId: string): IErrorLogEntry[];
  
  /** 获取所有错误日志 */
  getAllErrorLogs(): IErrorLogEntry[];
  
  /** 清除扩展的错误日志 */
  clearErrorLog(extensionId: string): void;
  
  /** 清除所有错误日志 */
  clearAllErrorLogs(): void;
  
  /** 监听错误 */
  onError(handler: (entry: IErrorLogEntry) => void): Disposable;
  
  /** 获取扩展错误计数 */
  getErrorCount(extensionId: string): number;
  
  /** 检查扩展是否应该被禁用 */
  shouldDisable(extensionId: string): boolean;
}

// ============================================================================
// 配置
// ============================================================================

const ERROR_LOG_MAX_SIZE = 100;  // 每个扩展最多保留的错误日志数
const ERROR_THRESHOLD = 3;       // 错误阈值，超过则建议禁用

// ============================================================================
// 错误处理器实现
// ============================================================================

class ExtensionErrorHandler implements IExtensionErrorHandler {
  private errorLogs: Map<string, IErrorLogEntry[]> = new Map();
  private errorHandlers: Set<(entry: IErrorLogEntry) => void> = new Set();
  private errorCounter = 0;

  handleError(error: IExtensionError, stack?: string): void {
    const extensionId = error.extensionId || 'unknown';
    const entry: IErrorLogEntry = {
      id: `error_${++this.errorCounter}_${Date.now()}`,
      timestamp: Date.now(),
      error,
      stack,
    };

    // 添加到日志
    if (!this.errorLogs.has(extensionId)) {
      this.errorLogs.set(extensionId, []);
    }
    const logs = this.errorLogs.get(extensionId)!;
    logs.push(entry);

    // 限制日志大小
    if (logs.length > ERROR_LOG_MAX_SIZE) {
      logs.shift();
    }

    // 控制台输出
    console.error(
      `[ExtensionError] ${error.code} in ${extensionId}: ${error.message}`,
      error.details
    );
    if (stack) {
      console.error(stack);
    }

    // 通知监听器
    this.errorHandlers.forEach(handler => {
      try {
        handler(entry);
      } catch (e) {
        console.error('[ErrorHandler] Handler error:', e);
      }
    });
  }

  createError(
    code: ExtensionErrorCode,
    message: string,
    extensionId?: string,
    details?: unknown
  ): IExtensionError {
    return {
      code,
      message,
      extensionId,
      details,
    };
  }

  getErrorLog(extensionId: string): IErrorLogEntry[] {
    return [...(this.errorLogs.get(extensionId) || [])];
  }

  getAllErrorLogs(): IErrorLogEntry[] {
    const allLogs: IErrorLogEntry[] = [];
    for (const logs of this.errorLogs.values()) {
      allLogs.push(...logs);
    }
    return allLogs.sort((a, b) => b.timestamp - a.timestamp);
  }

  clearErrorLog(extensionId: string): void {
    this.errorLogs.delete(extensionId);
  }

  clearAllErrorLogs(): void {
    this.errorLogs.clear();
  }

  onError(handler: (entry: IErrorLogEntry) => void): Disposable {
    this.errorHandlers.add(handler);
    return {
      dispose: () => this.errorHandlers.delete(handler),
    };
  }

  getErrorCount(extensionId: string): number {
    return this.errorLogs.get(extensionId)?.length || 0;
  }

  shouldDisable(extensionId: string): boolean {
    const logs = this.errorLogs.get(extensionId) || [];
    // 检查最近 1 分钟内的错误数
    const recentTime = Date.now() - 60000;
    const recentErrors = logs.filter(e => e.timestamp > recentTime);
    return recentErrors.length >= ERROR_THRESHOLD;
  }
}

// ============================================================================
// 安全执行包装器
// ============================================================================

/**
 * 安全执行扩展代码
 * 捕获错误并记录，不会抛出异常
 */
export function safeExecute<T>(
  extensionId: string,
  fn: () => T,
  errorHandler: IExtensionErrorHandler,
  fallback?: T
): T | undefined {
  try {
    return fn();
  } catch (e) {
    const error = errorHandler.createError(
      ExtensionErrorCode.API_ERROR,
      e instanceof Error ? e.message : String(e),
      extensionId,
      e
    );
    errorHandler.handleError(error, e instanceof Error ? e.stack : undefined);
    return fallback;
  }
}

/**
 * 安全执行异步扩展代码
 */
export async function safeExecuteAsync<T>(
  extensionId: string,
  fn: () => Promise<T>,
  errorHandler: IExtensionErrorHandler,
  fallback?: T
): Promise<T | undefined> {
  try {
    return await fn();
  } catch (e) {
    const error = errorHandler.createError(
      ExtensionErrorCode.API_ERROR,
      e instanceof Error ? e.message : String(e),
      extensionId,
      e
    );
    errorHandler.handleError(error, e instanceof Error ? e.stack : undefined);
    return fallback;
  }
}

// ============================================================================
// 单例管理
// ============================================================================

let errorHandlerInstance: IExtensionErrorHandler | null = null;

/**
 * 获取错误处理器单例
 */
export function getExtensionErrorHandler(): IExtensionErrorHandler {
  if (!errorHandlerInstance) {
    errorHandlerInstance = new ExtensionErrorHandler();
  }
  return errorHandlerInstance;
}

/**
 * 重置错误处理器（用于测试）
 */
export function resetExtensionErrorHandler(): void {
  if (errorHandlerInstance) {
    errorHandlerInstance.clearAllErrorLogs();
  }
  errorHandlerInstance = null;
}
