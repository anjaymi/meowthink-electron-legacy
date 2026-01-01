/**
 * Extension Template - 扩展模板
 * 复制此文件夹作为新扩展的起点
 */

import { IExtensionContext, IExtensionAPI, IExtensionModule } from '../../../types/extension';

// ============================================================================
// 扩展状态
// ============================================================================

let api: IExtensionAPI | null = null;

// ============================================================================
// 扩展激活
// ============================================================================

export const activate: IExtensionModule['activate'] = (context, extensionApi) => {
  api = extensionApi;
  const locale = api.i18n.getLocale();
  const isZh = locale === 'zh';

  // 注册命令示例
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'helloWorld',
      title: { en: 'Hello World', zh: '你好世界' },
      handler: () => {
        if (!api) return;
        api.ui.showNotification(
          isZh ? '你好，这是一个示例扩展！' : 'Hello, this is a sample extension!',
          'info'
        );
      },
    })
  );

  // 注册工具栏按钮示例（可选）
  // context.subscriptions.push(
  //   api.ui.registerToolbarButton({
  //     id: 'toolbar-hello',
  //     title: { en: 'Hello', zh: '你好' },
  //     icon: 'puzzle',
  //     order: 200,
  //     command: 'your-name.extension-name.helloWorld',
  //   })
  // );

  // 注册右键菜单示例（可选）
  // context.subscriptions.push(
  //   api.ui.registerMenuItem({
  //     id: 'ctx-hello',
  //     title: { en: 'Say Hello', zh: '打招呼' },
  //     location: 'context.canvas',
  //     command: 'your-name.extension-name.helloWorld',
  //     order: 100,
  //   })
  // );

  console.log('[YourExtension] Extension activated');
};

// ============================================================================
// 扩展停用
// ============================================================================

export const deactivate: IExtensionModule['deactivate'] = () => {
  api = null;
  console.log('[YourExtension] Extension deactivated');
};

export default { activate, deactivate } as IExtensionModule;
