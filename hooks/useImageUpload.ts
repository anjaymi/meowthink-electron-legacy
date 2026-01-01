/**
 * 图片上传处理 Hook
 * 实现图片选择、预览和压缩功能
 * 
 * Requirements: 5.4
 */

import { useState, useCallback, useRef, type RefObject } from 'react';
import {
  IMAGE_MAX_SIZE_BYTES,
  IMAGE_COMPRESSION_QUALITY,
  IMAGE_MAX_WIDTH,
  IMAGE_MAX_HEIGHT,
} from '../constants/aiConfig';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 图片上传状态
 */
export interface IImageUploadState {
  /** 图片 Base64 数据 (包含 data:image/... 前缀) */
  imageData: string | null;
  /** 原始文件名 */
  fileName: string | null;
  /** 原始文件大小 (字节) */
  originalSize: number;
  /** 压缩后大小 (字节) */
  compressedSize: number;
  /** 是否正在处理 */
  isProcessing: boolean;
  /** 错误信息 */
  error: string | null;
}

/**
 * useImageUpload Hook 返回值接口
 */
export interface IUseImageUploadReturn {
  /** 当前图片状态 */
  state: IImageUploadState;
  /** 选择图片 (触发文件选择对话框) */
  selectImage: () => void;
  /** 处理文件 (直接传入 File 对象) */
  processFile: (file: File) => Promise<void>;
  /** 清除图片 */
  clearImage: () => void;
  /** 文件输入 ref */
  fileInputRef: RefObject<HTMLInputElement>;
}

// ============================================================================
// 图片压缩工具函数
// ============================================================================

/**
 * 计算 Base64 字符串的实际字节大小
 * @param base64 Base64 字符串
 * @returns 字节大小
 */
export const getBase64Size = (base64: string): number => {
  // 移除 data:image/xxx;base64, 前缀
  const base64Data = base64.split(',')[1] || base64;
  // Base64 编码后大小约为原始大小的 4/3
  // 每 4 个 Base64 字符表示 3 个字节
  const padding = (base64Data.match(/=/g) || []).length;
  return Math.floor((base64Data.length * 3) / 4) - padding;
};

/**
 * 压缩图片到指定大小
 * 使用 Canvas 进行压缩，支持调整尺寸和质量
 * 
 * @param file 原始图片文件
 * @param maxSizeBytes 最大字节数
 * @param maxWidth 最大宽度
 * @param maxHeight 最大高度
 * @param quality 初始压缩质量 (0-1)
 * @returns 压缩后的 Base64 字符串
 */
export const compressImage = async (
  file: File,
  maxSizeBytes: number = IMAGE_MAX_SIZE_BYTES,
  maxWidth: number = IMAGE_MAX_WIDTH,
  maxHeight: number = IMAGE_MAX_HEIGHT,
  quality: number = IMAGE_COMPRESSION_QUALITY
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const img = new Image();
      
      img.onload = () => {
        // 计算缩放后的尺寸，保持宽高比
        let { width, height } = img;
        
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }

        // 创建 Canvas 进行压缩
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }

        // 绘制图片
        ctx.drawImage(img, 0, 0, width, height);

        // 尝试不同质量级别直到满足大小要求
        let currentQuality = quality;
        let result = canvas.toDataURL('image/jpeg', currentQuality);
        let attempts = 0;
        const maxAttempts = 10;

        // 迭代降低质量直到满足大小要求
        while (getBase64Size(result) > maxSizeBytes && attempts < maxAttempts) {
          currentQuality *= 0.8; // 每次降低 20%
          if (currentQuality < 0.1) currentQuality = 0.1;
          result = canvas.toDataURL('image/jpeg', currentQuality);
          attempts++;
        }

        // 如果仍然超过大小，进一步缩小尺寸
        if (getBase64Size(result) > maxSizeBytes) {
          const scale = Math.sqrt(maxSizeBytes / getBase64Size(result));
          canvas.width = Math.round(width * scale);
          canvas.height = Math.round(height * scale);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          result = canvas.toDataURL('image/jpeg', 0.7);
        }

        resolve(result);
      };

      img.onerror = () => {
        reject(new Error('Failed to load image'));
      };

      img.src = e.target?.result as string;
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    reader.readAsDataURL(file);
  });
};

/**
 * 读取文件为 Base64 (不压缩)
 * @param file 文件对象
 * @returns Base64 字符串
 */
export const readFileAsBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
};

// ============================================================================
// Hook 实现
// ============================================================================

/**
 * 初始状态
 */
const initialState: IImageUploadState = {
  imageData: null,
  fileName: null,
  originalSize: 0,
  compressedSize: 0,
  isProcessing: false,
  error: null,
};

/**
 * 图片上传处理 Hook
 * 
 * 功能:
 * - 图片选择和预览 (Requirements 5.4)
 * - 超过 1MB 自动压缩 (Requirements 5.4)
 * 
 * @returns 图片上传状态和操作方法
 */
export const useImageUpload = (): IUseImageUploadReturn => {
  const [state, setState] = useState<IImageUploadState>(initialState);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * 处理文件
   * 如果文件超过 1MB，自动压缩
   */
  const processFile = useCallback(async (file: File): Promise<void> => {
    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      setState(prev => ({
        ...prev,
        error: '请选择图片文件',
      }));
      return;
    }

    setState(prev => ({
      ...prev,
      isProcessing: true,
      error: null,
    }));

    try {
      const originalSize = file.size;
      let imageData: string;
      let compressedSize: number;

      // 如果超过最大大小，进行压缩
      if (originalSize > IMAGE_MAX_SIZE_BYTES) {
        imageData = await compressImage(file);
        compressedSize = getBase64Size(imageData);
      } else {
        // 不需要压缩，直接读取
        imageData = await readFileAsBase64(file);
        compressedSize = originalSize;
      }

      setState({
        imageData,
        fileName: file.name,
        originalSize,
        compressedSize,
        isProcessing: false,
        error: null,
      });
    } catch (e) {
      setState(prev => ({
        ...prev,
        isProcessing: false,
        error: e instanceof Error ? e.message : '图片处理失败',
      }));
    }
  }, []);

  /**
   * 触发文件选择对话框
   */
  const selectImage = useCallback((): void => {
    fileInputRef.current?.click();
  }, []);

  /**
   * 清除图片
   */
  const clearImage = useCallback((): void => {
    setState(initialState);
    // 重置文件输入
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  return {
    state,
    selectImage,
    processFile,
    clearImage,
    fileInputRef,
  };
};

export default useImageUpload;
