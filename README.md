# 书剑江湖（zjmud）— FluffOS 移植、单机版与百科

《书剑江湖》（指间争锋）从 GBK / MudOS 时代的代码移植到当前的 [FluffOS](https://github.com/fluffos/fluffos) 驱动，源码统一转成 UTF-8，配好按钮式网页客户端，并附带一套从源码解析出来的百科。

- 入口：<https://szluyu99.github.io/zjmud/>
- 书剑江湖：<https://szluyu99.github.io/zjmud/zjmud/>
- 远征（实验覆盖层）：<https://szluyu99.github.io/zjmud/zjrogue/>
- 百科：<https://szluyu99.github.io/zjmud/wiki/?g=zjmud>

## 浏览器单机版（无需服务器）

FluffOS 官方的 WebAssembly 驱动可以把整个 MUD 跑在浏览器标签页里。构建脚本把 mudlib 打包成静态文件，用 GitHub Pages 发布。

- `games/zjrogue` 是覆盖层：构建时先拷一份 `games/zjmud`，再把 `games/zjrogue/{mudlib,www}` 里的文件按相同路径盖上去。这里只放「江湖远征」新增或改动的文件，书剑江湖原版的修复会自动带进来；改原版大文件时尽量只加挂钩点，新逻辑放新文件。页面在 `/zjmud/zjrogue/`，存档与书剑江湖分开。
- 存档保存在浏览器的 IndexedDB 里，刷新或关闭页面不会丢。换浏览器、清理网站数据会丢，所以页面右上角「存档」菜单里提供「导出存档 / 导入存档」，可以备份成 JSON 文件；「重置」清空当前游戏的存档。
- 「存档 → 巫师」可以把自己的角色设为巫师（写入 `adm/etc/wizlist`，随存档保存），刷新后生效。巫师命令整理在 [games/zjmud/WIZARD.md](games/zjmud/WIZARD.md)。
- 第一次打开要下载驱动（约 4 MB）和 mudlib（zjmud 2.9 MB，远征另算），启动需要 1–2 秒。
- 只有你一个玩家，聊天频道里没有别人；需要网络或 socket 的功能（ftpd、跨站频道等）不可用，启动日志里相关报错可以忽略。
- 地址后加 `?debug=1` 会把服务器输出打印到浏览器控制台，方便排查。

本地构建和预览：

```bash
gh release download v2026.1101.0 -R fluffos/fluffos -p '*wasm.zip'
unzip -j fluffos-*-wasm.zip '*fluffos.js' '*fluffos.wasm' -d web/driver
node web/build.mjs --driver web/driver --out site   # 需要 Node 18+
python3 -m http.server -d site 8000                 # 打开 http://localhost:8000/
```

推送到 `main` 后，`.github/workflows/pages.yml` 会自动构建、跑 smoke 并发布到 GitHub Pages。`web/` 下是单机版的代码：`pack.mjs` 把 mudlib 打成一个 gzip 包，`mudwasm.js` 负责加载驱动、解包到内存文件系统、同步 IndexedDB，并提供一个 WebSocket 形状的接口给原来的网页客户端，`build.mjs` 生成整个站点。

## 服务器部署

需要 Docker（带 compose 插件）。

```bash
git clone https://github.com/szluyu99/zjmud.git && cd zjmud

# 1. 构建 FluffOS 驱动镜像（只需一次，约 5–10 分钟）
docker build -t fluffos-mud -f docker/Dockerfile docker

# 2. 启动书剑江湖
UID=$(id -u) GID=$(id -g) docker compose up -d zjmud
```

容器以当前用户身份运行，玩家存档写入 `games/zjmud/mudlib/data/`，日志写入 `games/zjmud/mudlib/log/`。改了 LPC 代码后 `docker compose restart zjmud` 即可生效。

不用 compose 时：

```bash
docker run -d --name zjmud --restart unless-stopped --user $(id -u):$(id -g) \
  -p 8086:3000 -p 8085:8085 \
  -v $PWD/games/zjmud/mudlib:/mudlib -v $PWD/games/zjmud/www:/fluffos/www:ro \
  fluffos-mud /mudlib/config.zj
```

### 内网 / 代理环境

构建时要从 GitHub 下载 FluffOS 源码、从 Alpine 源装包。需要代理或镜像时：

```bash
docker build --network host -t fluffos-mud -f docker/Dockerfile \
  --build-arg BASE=<镜像仓库>/alpine:3.18 \
  --build-arg http_proxy=$http_proxy --build-arg https_proxy=$https_proxy \
  docker
```

- 基础镜像请用 Alpine 3.18。3.19 起部分静态库包名有变化，静态链接会失败。
- 驱动版本由 Dockerfile 里的 `FLUFFOS_REF` 固定（2026-11-13 的 master），可以按需修改。
- 拿不到仓库时可以下载 tar 包：`curl -L https://codeload.github.com/szluyu99/zjmud/tar.gz/refs/heads/main | tar xz`。

## 目录结构

```
docker/Dockerfile        FluffOS 驱动镜像（静态链接）
docker-compose.yml       书剑江湖的容器定义
games/zjmud/mudlib/      移植后的 mudlib，含 FluffOS 配置文件 config.zj
games/zjmud/www/         按钮式网页客户端（由 FluffOS 的 websocket http dir 提供）
games/zjmud/PORTING.md   移植改动和注意事项
games/zjmud/WIZARD.md    巫师命令整理
games/zjrogue/           江湖远征覆盖层（基于 zjmud）
scripts/                 移植用的转换脚本（已经跑过，仅供参考）
web/                     浏览器单机版（WASM）与百科的构建脚本和运行时
web/wiki/                百科数据管线与页面
tests/                   smoke 与百科专项测试
tools/                   百科实测工具
.github/workflows/       GitHub Pages 自动发布
```

## 移植时改了什么

通用修改：

1. 源码 GB18030 → UTF-8，CRLF → LF；`.o` 存档只转编码，保留其中的 `\r`。
2. FluffOS 已移除 `static` 关键字：函数改为 `protected`，变量改为 `nosave`。
3. 被驱动按字符串回调的 `private` 函数（`call_out`、`input_to`、`add_action`、`command_hook`、`net_dead` 等）去掉 `private`，否则命令无效或断线重连异常。
4. `is_chinese()` 改为按 Unicode CJK 码点判断；中文名长度检查从 GBK 字节数改为字符数。
5. master 的 `log_error` 不再把编译警告显示给玩家。
6. 补齐 `log/`、`data/` 下缺失的目录（缺目录会导致登录写日志失败）。
7. 删除上游仓库自带的真实玩家存档、留言板、帮派排行等运行数据，从空服开始。

书剑江湖的专项改动见 `games/zjmud/PORTING.md`，主要有：原版的 node socket.io 代理换成 `www/sockshim.js`，浏览器直接用 WebSocket 连 FluffOS；去掉了登录/注册时对外部账号接口 92mud.com 的调用；修正 `message()` 对空参数的处理。页面上的充值、主页按钮仍指向原站。

## 游戏提示

- 在网页上注册；角色出生在世外桃源，按提示选天性、选属性后到扬州。
- 仓库里没有配置巫师（管理员）账号。需要时自己注册角色后，在 `games/zjmud/mudlib/adm/etc/wizlist` 里加一行 `<id> (admin)`，然后重启游戏。
- 原仓库的 wizlist 里有上游作者的巫师 ID，在开放注册的服务器上谁先注册这些 ID 谁就是管理员，所以本仓库已清空。

## 百科

`web/wiki/` 在构建时用无头 FluffOS 导出游戏数据，再由 `gen.mjs` 加工成 `site/wiki/zjmud.*.json`；`wiki.js` 是一个纯静态的 hash 路由单页。百科只覆盖书剑江湖；远征是同一世界上的玩法，不再单独做百科（它的数据仍会生成一份给游戏小地图用）。改完百科后先本地构建，再跑 `WIKI_ONLY=1 node tests/smoke.mjs site zjmud`，绿了再推送。

## 来源与版权

游戏内容来自上游 [MudRen/zjmud](https://github.com/MudRen/zjmud)，版权归原作者所有。本仓库只做了驱动移植、编码转换、网页客户端和部署配置，供学习和怀旧使用，请勿用于商业运营。FluffOS 驱动按其自身许可证在构建时下载。
