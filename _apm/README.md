# 官网 APM

GitHub Pages 直接托管静态文件。更新监控逻辑、升级 SDK 或新增接入页面时，需要在此目录重新打包，站点日常发布无需安装 Node 依赖。构建需要能访问 `@xhs` 的 npm 源，浏览器测试使用已安装的 Google Chrome。

```sh
cd _apm
npm ci --ignore-scripts
npm run build
npm test
node ../tests/activate.cjs
```

首屏内容可能在异步 SDK 加载前就已经渲染，导致 `renderPerf.fmpTime` 为 0。构建时从同一版本的 SDK 提取观察脚本，内联到各页的 `/assets/apm.js` 标签前，避免为监控额外阻塞页面下载。新增页面时，在 `site-config.mjs` 登记路径和分区，保留异步 SDK 标签，再执行构建。请勿直接编辑生成的内联脚本。

验证无感首屏时间时查看 `renderPerf.fmpTime`。SDK 1.4.1 单独计算 `paintTiming.firstMeaningfulPaint`，该字段可能保持为 -1。

浏览器测试在本机拦截请求，用本地页面和脚本模拟正式域名，不向生产环境发送测试数据。上线后还需检查浏览器中 APM 请求的响应，并在平台核对数据是否入库。

SDK 升级时要复查静态页首访和异常请求。1.4.1 只监听后续路由与可见性变化，错误请求即使采样率为零也会另发请求和响应内容。页面 URL 在 SDK 内部也用于会话缓存，所以构建时仅给监控脚本提供去除查询参数与片段的地址，保留原网页的完整地址。

## 激活页点击

`/activate/` 的四个入口共用自定义点位 `tinytypeActivateClick`。平台审批生效后，按字符串字段 `measurement_data.button` 分组查看计数。该值只标识用户点击的入口，不能据此判断安装或唤起成功。Android 超时自动跳转应用商店不计为下载点击。

点击后页面可能立即离开，因此使用 SDK 的 `flush` 单条发送，跳转不等待上报结果。若异步 SDK 尚未加载，页面仍在时会尝试在 `load` 补报。若页面先关闭，事件可能丢失。
