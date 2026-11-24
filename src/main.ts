import { Application } from 'pixi.js';

/**
 * 装配入口：目前只验证 Pixi 能启动。
 * 后续在这里创建 core 状态、挂上 render / ui / platform 三层，并驱动主循环。
 * 注意：游戏规则不要写进这个文件。
 */
async function bootstrap(): Promise<void> {
  const host = document.getElementById('app');
  if (!host) throw new Error('#app container not found');

  const app = new Application();
  await app.init({
    background: 0x000000,
    antialias: false, // 像素美术先保持硬边，增强交给后处理链
    resizeTo: host,
  });
  host.appendChild(app.canvas);
}

void bootstrap();
