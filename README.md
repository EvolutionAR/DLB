# 大绿本

Vue 3 + Vite 前端，Express + SQLite API。生产模式由 Express 同时提供 API 和 `dist` 静态资源。

## 本地开发

```bash
npm ci
npm run dev:all
```

前端默认运行在 `http://localhost:5188`，API 默认运行在 `http://localhost:4000`。

## 生产部署

要求 Node.js 20.19 及以上版本。原生 SQLite 依赖必须在目标 Node.js 版本和目标操作系统上执行 `npm ci`，不要复用其他环境生成的 `node_modules`。

```bash
npm ci
npm run build
NODE_ENV=production CORS_ORIGIN=https://your-domain.example npm start
```

Windows PowerShell：

```powershell
npm ci
npm run build
$env:NODE_ENV='production'
$env:CORS_ORIGIN='https://your-domain.example'
npm start
```

部署健康检查地址为 `/api/health`。生产环境应通过 HTTPS 反向代理访问，并持久化 `server/data` 目录。
