/**
 * Hook System - 扩展钩子系统
 * 允许扩展在特定时机执行代码，支持优先级排序和取消操作
 */

import {
  HookName,
  HookHandler,
  HookResult,
  HookContext,
  IHookRegistration,
  Disposable,
} from '../../types/extension';

// ============================================================================
// 钩子系统接口
// ============================================================================

export interface IHookSystem {
  /** 注册钩子处理函数 */
  register(hook: HookName, handler: HookHandler, priority?: number): Disposable;
  
  /** 注册钩子（带扩展 ID） */
  registerWithExtension(
    extensionId: string,
    hook: HookName,
    handler: HookHandler,
    priority?: number
  ): Disposable;
  
  /** 异步触发钩子 */
  trigger(hook: HookName, context: HookContext): Promise<HookResult>;
  
  /** 同步触发钩子 */
  triggerSync(hook: HookName, context: HookContext): HookResult;
  
  /** 获取钩子的所有注册 */
  getRegistrations(hook: HookName): IHookRegistration[];
  
  /** 清除扩展的所有钩子 */
  clearExtension(extensionId: string): void;
  
  /** 清除所有钩子 */
  clearAll(): void;
}

// ============================================================================
// 钩子注册内部类型
// ============================================================================

interface InternalHookRegistration extends IHookRegistration {
  id: string;
}

// ============================================================================
// 钩子系统实现
// ============================================================================

class HookSystem implements IHookSystem {
  private registrations: Map<HookName, InternalHookRegistration[]> = new Map();
  private registrationCounter = 0;

  /**
   * 注册钩子处理函数
   * @param hook 钩子名称
   * @param handler 处理函数
   * @param priority 优先级（数字越小优先级越高，默认 100）
   */
  register(hook: HookName, handler: HookHandler, priority = 100): Disposable {
    return this.registerWithExtension('anonymous', hook, handler, priority);
  }

  /**
   * 注册钩子（带扩展 ID）
   */
  registerWithExtension(
    extensionId: string,
    hook: HookName,
    handler: HookHandler,
    priority = 100
  ): Disposable {
    const id = `hook_${++this.registrationCounter}`;
    const registration: InternalHookRegistration = {
      id,
      extensionId,
      hook,
      handler,
      priority,
    };

    if (!this.registrations.has(hook)) {
      this.registrations.set(hook, []);
    }

    const hookRegistrations = this.registrations.get(hook)!;
    hookRegistrations.push(registration);
    
    // 按优先级排序（数字越小优先级越高）
    hookRegistrations.sort((a, b) => a.priority - b.priority);

    return {
      dispose: () => {
        const regs = this.registrations.get(hook);
        if (regs) {
          const index = regs.findIndex(r => r.id === id);
          if (index !== -1) {
            regs.splice(index, 1);
          }
        }
      },
    };
  }

  /**
   * 异步触发钩子
   * 按优先级顺序执行所有处理函数
   */
  async trigger(hook: HookName, context: HookContext): Promise<HookResult> {
    const registrations = this.registrations.get(hook) || [];
    let result: HookResult = {};
    let currentContext = { ...context };

    for (const registration of registrations) {
      try {
        const handlerResult = await registration.handler(currentContext);
        
        // 合并结果
        if (handlerResult) {
          // 如果取消，立即返回
          if (handlerResult.cancel) {
            return { cancel: true, modified: currentContext };
          }
          
          // 如果有修改，更新上下文
          if (handlerResult.modified !== undefined) {
            currentContext = {
              ...currentContext,
              data: handlerResult.modified,
            };
            result.modified = handlerResult.modified;
          }
        }
      } catch (error) {
        console.error(
          `[HookSystem] Error in hook ${hook} from extension ${registration.extensionId}:`,
          error
        );
        // 继续执行其他处理函数
      }
    }

    return result;
  }

  /**
   * 同步触发钩子
   * 注意：如果处理函数返回 Promise，将被忽略
   */
  triggerSync(hook: HookName, context: HookContext): HookResult {
    const registrations = this.registrations.get(hook) || [];
    let result: HookResult = {};
    let currentContext = { ...context };

    for (const registration of registrations) {
      try {
        const handlerResult = registration.handler(currentContext);
        
        // 忽略 Promise 返回值
        if (handlerResult instanceof Promise) {
          console.warn(
            `[HookSystem] Async handler in sync trigger for hook ${hook}, result ignored`
          );
          continue;
        }

        // 合并结果
        if (handlerResult) {
          if (handlerResult.cancel) {
            return { cancel: true, modified: currentContext };
          }
          
          if (handlerResult.modified !== undefined) {
            currentContext = {
              ...currentContext,
              data: handlerResult.modified,
            };
            result.modified = handlerResult.modified;
          }
        }
      } catch (error) {
        console.error(
          `[HookSystem] Error in hook ${hook} from extension ${registration.extensionId}:`,
          error
        );
      }
    }

    return result;
  }

  /**
   * 获取钩子的所有注册
   */
  getRegistrations(hook: HookName): IHookRegistration[] {
    return (this.registrations.get(hook) || []).map(r => ({
      extensionId: r.extensionId,
      hook: r.hook,
      handler: r.handler,
      priority: r.priority,
    }));
  }

  /**
   * 清除扩展的所有钩子
   */
  clearExtension(extensionId: string): void {
    for (const [hook, registrations] of this.registrations) {
      const filtered = registrations.filter(r => r.extensionId !== extensionId);
      this.registrations.set(hook, filtered);
    }
  }

  /**
   * 清除所有钩子
   */
  clearAll(): void {
    this.registrations.clear();
  }
}

// ============================================================================
// 单例管理
// ============================================================================

let hookSystemInstance: IHookSystem | null = null;

/**
 * 获取钩子系统单例
 */
export function getHookSystem(): IHookSystem {
  if (!hookSystemInstance) {
    hookSystemInstance = new HookSystem();
  }
  return hookSystemInstance;
}

/**
 * 重置钩子系统（用于测试）
 */
export function resetHookSystem(): void {
  if (hookSystemInstance) {
    hookSystemInstance.clearAll();
  }
  hookSystemInstance = null;
}
