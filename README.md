# 蓉城家账

一个适合手机使用的家庭日常支出账本：成员共享一份私密家庭账本，可手动记录、在设备本地识别购物小票、按月管理预算，并查看带来源日期的成都生活价格参考。

## 本地运行

需要 Node.js 24 和 npm。第一次安装依赖并生成生产构建：

```sh
npm install
npm run build
NODE_ENV=production PORT=5173 npm start
```

打开 `http://localhost:5173`。开发模式可用 `npm run dev`（Vite 前端 `5173`，API `5174`）。

可用 `DATA_DIR=/path/to/private/data` 指定 SQLite 数据目录；默认存放在项目根目录的 `data/`，该目录已加入 `.gitignore`。服务器启动时限制新文件的默认权限。备份时请在停止服务器后复制整个数据目录（包括 SQLite 数据库文件）。

## 账本与访问控制

- 新建家庭时生成 192 位随机访问码；服务端只存访问码的 SHA-256 哈希。访问码由创建者设备保存在本地浏览器存储中。
- 访问码是家庭账本的完整读写权限，不是独立成员账号。持码者能查看、新增、编辑、删除和导出本家庭记录。只通过“家庭设置”明确操作后才会显示已保存的码；仅与可信任的家人分享。
- 所有账本、家庭设置、预算和导出查询都按已认证家庭隔离。每个请求只提交本次要改的记录，不会用客户端整份账本覆盖服务器状态。
- 访问码创建和错误验证有进程内限流；服务重启后限流计数会重置。默认 JSON 请求上限为 32 KB；票据图片不会进入 API。
- “从此设备退出”仅移除此浏览器中的访问码，不会删除服务器数据。家庭账本 CSV 导出会防范以公式开头的单元格。
- 默认示例月预算为 ¥5,000，创建时可编辑；它不是用户真实预算。每月预算分别保存，切换月份不会覆盖历史预算。

这是单机/可信内网预览应用，不带 TLS、账号找回、访问码轮换或单成员授权。不要将明文 HTTP 服务直接暴露到公共互联网；使用可信网络和受保护的数据目录，并自行备份数据库。共享访问码一旦泄露，应由可信服务器管理员保护或删除数据库后另建家庭；当前版本没有访问码重置/撤销流程。

## 小票识别

识别使用本地打包的 Tesseract.js、简体中文与英文语言数据。运行 `npm run build` 会将 worker、WebAssembly 核心和语言文件复制到 `dist/client/ocr/`，运行时不依赖第三方 CDN 或云 OCR。照片仅在浏览器中处理，大小上限 10 MB；服务端只接收用户确认后的支出字段和 SHA-256 图片指纹，不保存图片。用户必须检查候选金额并明确确认，模糊或缺失金额不会被猜测。相同家庭的小票指纹只允许记账一次；删除关联支出后可重新登记。

OCR 在低性能设备上的耗时和识别率会变化；语言数据首次加载会占用浏览器内存。超时、浏览器不支持或识别失败时可手动录入。识别数据随应用构建打包，不会作为动态更新的在线数据。

## 成都参考与限制

“预算参考”页列出来源、发布日期/观察期、地域和单位，并允许家庭编辑类别分配、单位价格和用量假设。省级零售监测是四川全省的历史代理值，不代表成都市当天价格；本地豌豆尖观察仅用于季节性提示。公交和地铁价格也是注明日期的政策参考。页面没有实时价格源，不声称预算一定充足。菜篮子仅估算米、菜、猪肉、鸡蛋和菜籽油，不含水果、乳制品、调味品等；数量是假设示例，不是营养建议或完整食品预算。

## 购物攒钱计划

输入商品到手价、月到手收入和日常开销，可按需要加入已攒金额、每月应急预留和目标期限。月开销可用上月家庭账本作为起点；收入、计划和表单内容都在当前页面计算，不写入账本。商品搜索链接会打开淘宝，用商品名称查询，由用户填写所选规格的预计实付价。

站内获取商品与预估价格可使用淘宝联盟[物料搜索升级版](https://developer.alibaba.com/docs/api.htm?apiId=64759)。根据[官方申请指南](https://developer.alibaba.com/docs/doc.htm?articleId=118971&docType=1)，需入驻淘宝联盟、申请接口权限并通过审核。调用需应用 AppKey、服务端签名所用的 AppSecret 和推广位 ID；结果来自联盟商品，具体价格以结算页为准。当前只提供淘宝搜索跳转，没有调用该 API。

## 开发与检查

```sh
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

测试覆盖金额/日期/分类分配/菜篮子纯计算、收据金额解析、家庭授权隔离、CRUD、SQLite 重启持久化、重复票据和 CSV 公式防护。

本地中文 OCR shell smoke 需先在虚拟环境中安装测试用 Python 依赖：`python3 -m venv "$HOME/.cache/chengdu-family-budget-ocr/venv"`、`"$HOME/.cache/chengdu-family-budget-ocr/venv/bin/python" -m pip install -r scripts/requirements-ocr-smoke.txt`，然后用 `PYTHON="$HOME/.cache/chengdu-family-budget-ocr/venv/bin/python" npm run ocr:smoke` 运行。脚本会将 Noto CJK 字体和生成的小票保存在同一缓存目录，不会加入仓库；可用 `PYTHON` 指定安装了 Pillow 的解释器。

## 公开部署（Fly.io）

仓库包含 `Dockerfile`、`fly.toml` 和生产环境安全配置。容器默认 `REQUIRE_HTTPS=true`（HTTP 重定向到 HTTPS 并发送 HSTS；`/api/health` 健康检查不重定向）、`TRUST_PROXY=true`（信任代理头的客户端 IP，用于限流）并监听 `0.0.0.0:8080`。SQLite 数据放在 `/data`，必须挂载持久卷，否则数据会在重启后丢失。

安全要点：

- 只通过 HTTPS 访问；不要绕过 TLS 直接暴露 HTTP。
- 家庭设置中新增“重置访问码”：一旦怀疑泄露，立即重置，旧码即刻失效，所有设备需用新码重新加入。
- API 有全局限流（每 IP 1000 次/15 分钟）和验证失败限流；安全响应头含 CSP、frame-ancestors、Permissions-Policy 等。CSP 禁止外部脚本与对象，OCR 资源全部同源。
- 单实例架构：SQLite 不支持多实例并发写入，replicas 保持 1。访问码存于浏览器 localStorage，XSS 会泄露它——CSP 已收紧，但仍请只在可信设备使用。
- 备份：停机后复制卷中的 SQLite 文件，或使用 fly volume snapshots。

环境变量：`HOST`（默认 127.0.0.1）、`PORT`、`DATA_DIR`、`TRUST_PROXY`、`REQUIRE_HTTPS`。本地预览不需要这些变量。
