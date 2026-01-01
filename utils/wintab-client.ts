/**
 * Wintab 客户端 - 从 Tauri 后端获取原始压感数据
 * 仅在 Windows 上可用
 */

export interface PressureEvent {
  /** 压力值 0-8192 */
  pressure: u16;
  /** X 坐标 */
  x: i32;
  /** Y 坐标 */
  y: i32;
  /** 倾斜 X (-90 到 90) */
  tilt_x: i16;
  /** 倾斜 Y (-90 到 90) */
  tilt_y: i16;
  /** 旋转 (0 到 359) */
  rotation: u16;
  /** 时间戳 (毫秒) */
  timestamp: u64;
}

class WintabClient {
  private isAvailable = false;
  private isInitialized = false;

  async init(): Promise<boolean> {
    // 检查是否在 Tauri 环境中
    if (typeof window === 'undefined' || !('__TAURI__' in window)) {
      console.log('[Wintab] Not in Tauri environment');
      return false;
    }

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      
      // 尝试初始化 Wintab
      const result = await invoke<string>('init_wintab');
      console.log('[Wintab]', result);
      
      this.isAvailable = true;
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.log('[Wintab] Not available:', error);
      this.isAvailable = false;
      return false;
    }
  }

  async getPressureEvents(): Promise<PressureEvent[]> {
    if (!this.isAvailable || !this.isInitialized) {
      return [];
    }

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const events = await invoke<PressureEvent[]>('get_pressure_events');
      return events || [];
    } catch (error) {
      console.error('[Wintab] Error getting pressure events:', error);
      return [];
    }
  }

  isWintabAvailable(): boolean {
    return this.isAvailable;
  }
}

export const wintabClient = new WintabClient();
