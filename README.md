# 映刻图库

## 项目介绍

映刻图库是一个云上的画廊，用户可以上传自己的图片供其他用户浏览以及下载，也可以创建私人空间存储自己上传的图片，并可以对图片进行管理。

## 技术栈

- 前端:Vue3 + Vite + Ant Design Vue + TypeScript + Pinia + Axios + Vue Router
- 后端:NestJS + Prisma + Redis + OSS + MySQL
- 架构: monorepo

## 项目结构

- apps: 前端项目
    - web: web端
    - mp: 小程序端
- server: 后端项目
    - src
        - core: 核心模块
            - prisma: 数据库连接
            - redis: redis连接
            - response: 通用响应对象
            - config: 通用配置
        - infrastructure: 基础服务
            - email
            - ai
            - oss
            - sse
        - modules: 业务模块
        - shared: 共享模块
    - config.yaml: 阿里云OSS配置
    - prisma: 数据库配置
- package.json: 项目依赖
- .gitignore: 忽略文件
- .prettierrc: 代码格式化配置
- .eslintrc.cjs: 代码规范配置
- .commitlint.config.cjs: 提交规范配置
- .editorconfig: 编辑器配置
- .husky: 提交规范配置
- .stylelintrc.json: 样式规范配置

## 项目启动

- 安装依赖

```bash
pnpm in
```

- 启动前后端

```bash
pnpm dev
```

- 启动前端

```bash
pnpm dev:client
```

- 启动后端

```bash
pnpm dev:server
```

## 桌面端

Electron 客户端复用线上 Web 站点的登录与图库功能，并提供本地批量导入和原生图片保存。首次发布仅支持 Windows x64，运行时需要网络连接和线上 Web 服务。

```bash
pnpm dev:desktop
pnpm package:desktop:win
```

## Docker 部署（域名与 HTTPS）

这套 Compose 配置部署 Web 图库、NestJS API、MySQL 和 Redis。Nginx 对外开放 80 和 443 端口，HTTP 请求会跳转到同一域名的 HTTPS 地址。`/api/` 与前端共用域名，支持上传和 SSE 消息推送。

1. 将图库域名和 API 域名都解析到服务器，放通 TCP 80 和 443。例如网页入口为 `https://gallery.example.com`，小程序等客户端可通过 `https://api.example.com/api/v1/` 访问接口。网页继续使用同域的 `/api/`。
2. 准备两个域名的 PEM 格式完整证书链和对应私钥。两个域名可以共用一个目录，并分别指定文件名。默认文件名为 `fullchain.pem` 和 `privkey.pem`。如果证书工具生成的是指向挂载目录以外的软链接，请将实际文件复制到挂载目录，并限制私钥的读取权限。
3. 在项目根目录复制 `.env.docker.example` 为 `.env`。按下例填写域名和宿主机证书目录，再填写模板中的 MySQL 和 Redis 密码、微信小程序凭据及阿里云验证码参数。MySQL 应用密码会写入连接 URL，可用 `openssl rand -hex 32` 生成。

   ```dotenv
   GALLERY_DOMAIN=gallery.example.com
   API_DOMAIN=api.example.com
   TLS_CERT_DIR=/etc/gallery/tls
   API_TLS_CERT_DIR=/etc/gallery/tls
   TLS_CERT_FILE=gallery_bundle.crt
   TLS_KEY_FILE=gallery.key
   API_TLS_CERT_FILE=api_bundle.crt
   API_TLS_KEY_FILE=api.key
   ```

4. 准备 `server/config.yaml`。已有配置可以直接使用，首次部署可复制 `server/config.example.yaml` 后填写 OSS、百炼、SMTP 和验证码凭据。验证码场景 ID 应与前端一致。确保容器中的 node 用户（UID 1000）可读取该文件。
5. 在项目根目录启动服务。

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

访问 `https://你的图库域名`。API 会在 MySQL 和 Redis 就绪后执行 Prisma 迁移，再开始监听。MySQL 和 Redis 的数据保存在命名卷中，上传图片保存在配置的 OSS 存储桶。启动异常时可运行 `docker compose logs --tail=100 api web` 查看日志。

证书由宿主机签发和续期。续期后更新专用目录中的两个 PEM 文件，再执行以下命令使新证书生效。自动续期时可在续期成功钩子中执行相同步骤。

```bash
docker compose exec -T web nginx -t && docker compose exec -T web nginx -s reload
```

## 自动部署

Git 本地没有 `post-push` 钩子，因此仓库内提供的是一个“推送成功后继续构建并上传”的包装命令。

当前部署脚本已经支持前端和后端同时打包、同时上传。

- 复制 `.env.deploy.example` 为 `.env.deploy.local`
- 填写服务器地址、账号以及前后端各自的远程目录
- 执行部署命令

```bash
pnpm push:deploy -- origin main
```

如果代码已经推送完成，只想重新构建并上传，可以执行：

```bash
pnpm deploy:upload
```

支持的关键配置项：

- `DEPLOY_HOST`: 服务器地址，必填
- `DEPLOY_USERNAME`: 登录账号，必填
- `DEPLOY_PASSWORD`: 密码登录时填写
- `DEPLOY_PRIVATE_KEY_PATH`: 私钥登录时填写
- `DEPLOY_TARGETS`: 部署目标，默认可填 `client,server`
- `DEPLOY_CLIENT_BUILD_COMMAND`: 前端构建命令，默认 `pnpm -C client build`
- `DEPLOY_CLIENT_LOCAL_DIR`: 前端待上传目录，默认 `client/dist`
- `DEPLOY_CLIENT_REMOTE_DIR`: 前端远程目录，必填
- `DEPLOY_SERVER_BUILD_COMMAND`: 后端构建命令，默认 `pnpm -C server build`
- `DEPLOY_SERVER_LOCAL_DIR`: 后端待上传目录，默认 `server/dist`
- `DEPLOY_SERVER_REMOTE_DIR`: 后端远程目录，必填
- `DEPLOY_CLIENT_CLEAN_REMOTE` / `DEPLOY_SERVER_CLEAN_REMOTE`: 是否先清空对应远程目录，默认 `false`

如果你只想保留旧的单目录部署方式，脚本仍兼容：继续使用 `DEPLOY_BUILD_COMMAND`、`DEPLOY_LOCAL_DIR`、`DEPLOY_REMOTE_DIR` 即可。
