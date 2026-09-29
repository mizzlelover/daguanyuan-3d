import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 打包成单个 HTML（脚本、样式、贴图全部内联），可直接双击打开
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { assetsInlineLimit: 100000000, chunkSizeWarningLimit: 5000, target: 'es2020' },
  server: { host: '127.0.0.1' },
});
