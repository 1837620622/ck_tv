# CKTV

<img src="public/logo.png" alt="CKTV" width="72">

影视聚合播放器。目录、搜索和直播解析走 Cloudflare Pages，正片分片由浏览器直接向片源 CDN 请求。普通片和直播分栏，片源来自第三方公开的苹果 CMS 接口。

[![Next.js](https://img.shields.io/badge/Next.js-14-111111)](https://nextjs.org/)
[![runtime](https://img.shields.io/badge/API-Edge-166534)](https://developers.cloudflare.com/pages/)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages-111111)](https://pages.cloudflare.com/)
[![playback](https://img.shields.io/badge/playback-HLS-166534)](https://github.com/video-dev/hls.js/)

在线：[tv.chuankangkk.top](https://tv.chuankangkk.top) · 预览：[ck-tv.pages.dev](https://ck-tv.pages.dev) · 仓库：[1837620622/ck_tv](https://github.com/1837620622/ck_tv)

> **使用前请先看**
>
> - 本项目只是一个播放器，**不制作、不存储、不上传任何影视资源**，内容来自第三方公开接口。
> - 问题请发 [Issue](https://github.com/1837620622/ck_tv/issues)，改进请提 [PR](https://github.com/1837620622/ck_tv/pulls)。作者不提供一对一咨询。
> - 版权方投诉请发邮件至 cknb6@foxmail.com，核实后会尽快处理。
> - 本项目随时可能停止维护或下架。

## 界面预览

线上站点 [tv.chuankangkk.top](https://tv.chuankangkk.top) 截图（桌面 1440×900 / 手机 390×844）。

<table>
  <tr>
    <td width="50%" align="center">
      <img src="public/screenshot1.webp" alt="首页" width="100%"><br>
      <sub>首页 · 热门榜单</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/screenshot2.webp" alt="搜索" width="100%"><br>
      <sub>搜索 · 聚合结果</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="public/screenshot3.webp" alt="播放器" width="100%"><br>
      <sub>播放 · 右侧画中画 / 网页全屏 / 真全屏</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/screenshot4.webp" alt="本地设置" width="100%"><br>
      <sub>本地设置</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="public/screenshot5.webp" alt="手机首页" width="70%"><br>
      <sub>手机首页</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/screenshot6.webp" alt="客户端下载" width="70%"><br>
      <sub>手机客户端下载</sub>
    </td>
  </tr>
</table>

## 技术栈

| 层       | 选择                                                                                                                         |
| -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 界面     | Next.js 14 App Router，React 18，Tailwind CSS                                                                                |
| 接口     | `src/app/api/*`，`export const runtime = 'edge'`                                                                             |
| 托管     | Cloudflare Pages，`@cloudflare/next-on-pages`                                                                                |
| 点播     | ArtPlayer，HLS 由 hls.js 或浏览器原生播放                                                                                    |
| 直播     | hls.js，固定清单优先，失败再向央视网页接口要新地址                                                                           |
| 片源     | `config.json` 里的 Apple CMS，`api.php/provide/vod`                                                                          |
| 个人数据 | 默认 `localStorage`：收藏、进度、跳过设置、代理开关。`NEXT_PUBLIC_STORAGE_TYPE` 设为 `d1`、`redis` 或 `upstash` 后存到服务端 |
| 包管理   | pnpm                                                                                                                         |

## 请求怎么走

```mermaid
flowchart LR
  viewer[浏览器]
  pages[Pages Function]
  cms[采集站]
  catalog[豆瓣 / 番组 / 哔哩]
  cdn[片源 CDN]
  viewer -->|搜索 详情 直播解析| pages
  pages -->|元数据和播放清单地址| cms
  pages -->|目录| catalog
  viewer -->|m3u8 和分片| cdn
```

Pages 只经手清单、海报和目录 JSON。`.ts` 分片不进本站，也不在边缘转发。

1. 首页目录来自豆瓣、番组计划或哔哩排行。哔哩排行返回 412 时，目录改用豆瓣条目。点开卡片后按片名到普通片源里检索，不使用哔哩播放地址。
2. 全站搜索只请求 `api_site`。每个源只取第一页，避免翻页把无关条目带进来。
3. 详情返回分集 m3u8。浏览器拉清单，再按清单向片源 CDN 要分片。Safari 可走原生 HLS，其他浏览器走 hls.js。
4. 起播挑线路分两步。先看集数：各采集站更新有先后，要看的那一集这条线路得有（例如一条到第 5 集、另一条已经到第 6 集，看第 6 集只在后者里挑）。再看快慢：在有这一集的线路里，从访客自己的浏览器同时去要前 4 条的这一集播放清单，谁先完整回来就用谁，最多等 2.5 秒，都没回来就按 `config.json` 的顺序。点了具体线路就用那一条。已经出画的线路不自动换掉。
5. 选集按所有线路里最新的一集显示。当前线路还没更新到的集，点了会换到有这一集的线路里最快的那条；连播到当前线路的最后一集也会这样往下接。搜索结果卡片的集数角标也按更新最快的线路算。
6. 换源面板里的测速只读播放清单：从 `RESOLUTION` 取清晰度，记录一次往返。失败就是失败，不编造速度。
7. 直播先播写死的 HTTPS 清单。这条失败，再请求 `/api/live?id=&fresh=1` 向央视网页接口要新地址。出画才算成功，只解析到清单不算。播放地址 `Cache-Control: no-store`。
8. CCTV-1、CCTV-13 使用实际为 720 的 `td` 媒体清单。主清单把 `pd` 标成 1080，分片实测是 360，所以不走那一档，也不按主清单的码率标签去锁最高档。

## 接入片源

片源写在 `config.json` 的 `api_site`，格式是苹果 CMS 的 `api.php/provide/vod`。也可以不改仓库，放在 `config.local.json`（已被 `.gitignore` 忽略）或 Cloudflare Pages 的环境变量 `CKTV_SOURCES` 里，构建时会合并进来：

```json
"xxzy": { "name": "某某资源", "api": "https://example.com/api.php/provide/vod" }
```

新源先加上 `"disabled": true`，搜索和详情都不会请求它。在能访问上游的机器上验证：

```bash
node scripts/test-apis.js --keyword=凡人
```

脚本用和搜索一样的请求方式，检查返回的条目里有没有 m3u8 播放地址，并抽一条清单确认是 `#EXTM3U`。通过的源会输出一段可以直接粘贴的配置，去掉 `disabled` 即可启用。

## 缓存

Pages Function 的响应默认是动态的，`Cache-Control` 不会自动进边缘。聚合 JSON 由代码写入 Cache API，并用 `cf.cacheTtl` 控制回源。

| 数据               | 处理                          |
| ------------------ | ----------------------------- |
| 有内容的目录、搜索 | 写入边缘缓存                  |
| 空列表             | `no-store`，不写入            |
| 直播解析           | `no-store`，`cf.cacheTtl = 0` |
| 视频分片           | 不缓存，不代理                |

不设置自定义 `cacheKey`。

搜索和详情的聚合结果在边缘保留一刻钟。写完大约十分钟后开始在后台回源，这一次点击直接返回已有列表，不再空等。某个源这次没答上，就保留它上一次的结果；答上来的源用新集数覆盖，不会因为总条数变少把更新丢掉。采集站自己的响应缓存短于这个新鲜期，后台刷新不会读到刚写过的旧 JSON。

`/api/upstream` 巡检 `config.json` 里的普通源。用的是各源现有的苹果 CMS 地址，只请求列表，不拉播放地址。打开首页或搜索会排一小批到后台，一刻钟内不重复探；巡检判定不通的源不占搜索的快速名额。配置了 `CRON_SECRET` 时，`/api/cron` 会把源再探一遍。首页「热门剧集」来自豆瓣榜，不是采集站的更新列表。

### 浏览器这一侧

- Service Worker 只用来让站点能「添加到主屏幕」。它不预缓存脚本和截图，也不拦截接口、页面、海报和视频请求，这些都直接走浏览器。以前每个新访客装 SW 时要在后台多下约 20 MB，每个视频分片也要过一遍 SW 再写进 Cache Storage；旧版本留下的这些缓存，新版本打开后会自动删掉。
- `_next/static` 下的脚本和样式有一年的 immutable 缓存，文件名带哈希，换版本不会读到旧的。
- `public` 里的图标、清单、Service Worker 由 Pages 直接按静态文件发，不经过函数（`pages:build` 最后一步 `scripts/pages-static.js` 改写 `_routes.json` 和 `_headers`）。
- 首页六行豆瓣榜单各自加载，哪一行先到先显示；每个接口最多等 15 秒，超时按失败处理。目录和榜单接口带 5 到 10 分钟浏览器缓存，回到首页不用重新等。
- 时区在中国大陆、港澳台的访客，豆瓣海报直接从豆瓣图床取（图床在国内）；直连失败再改走 `/api/image-proxy`。其他地区仍走代理，代理结果按节点缓存。
- 「继续观看」一部片子只显示一张卡：同一部在不同线路上看过的记录合在一起（片名去掉空格和标点后比较），显示最近看的那条，集数取各线路里最新的。在新线路上开始播放时，同一部在旧线路上的记录会删掉。
- 页面空闲时提前取回播放页和搜索页的代码，点开海报不用再等 300 多 KB 的播放器脚本下载。省流量模式和 2G 网络下不预取。
- 本集剩最后两分钟（或播到 85%）时，提前请求下一集的播放清单，连播和点下一集起播更快。
- 点进度条任何位置（包括圆点上）都直接跳到那里。
- 拖动进度时画面跟着预览：拖动时先暂停，画面跟着拖到的位置走，同一时间只有一次跳转在进行，上一帧出来后再跳下一次，最快每 0.2 秒一次；松手跳到准确位置，原来在播就接着播。预览期间不触发跳片头片尾、自动连播，也不记进度。拖动过程中进度条和时间提示跟着走。ArtPlayer 原来每移动一下就跳一次，一次拖动几十次跳转，hls.js 反复中断下载，拖完常卡住要再点一下播放；现在预览跳转有间隔、一次一个，不会堆起来。手机上点进度条直接跳到点的位置，沿进度条拖到哪跳到哪；在画面上横滑按比例前后调。按住方向键也是松开后跳一次。
- 进度条的可点区域比看到的粗：上下各多出一圈透明区域，点歪一点不会点到画面上变成暂停。
- 全屏 / 画中画：控制栏右侧用 ArtPlayer 自带「画中画」「全屏」「网页全屏」按钮，手机窗口模式也强制显示。「全屏」走系统全屏（`requestFullscreen`；iPhone 为 `video.webkitEnterFullscreen`）；「网页全屏」才是铺满页面。安卓客户端（1.2.7+，本版 1.2.8）全屏时同步 `CKTVNative` 横屏藏系统栏，画中画可走 Activity。电脑端双击画面 / 按 F 也是真全屏。进度条拖拽预览逻辑不变。
  全屏时可以拖动进度：手机在网页全屏里转了方向，播放器会重新判断要不要转正；触屏设备上进度条的点按范围放大到约 44 像素。横屏手机上播放器比较窄，音量、缓冲文字和「连播」开关会让位，保证全屏 / 画中画按钮留在可视区。
- 跳过片头每集最多自动跳一次；自己拖回片头重看时不会再被跳走。自己拖进片尾（看片尾彩蛋）时不会自动跳到下一集，播完照常连播。起播前就拖了进度的，以拖到的位置为准，不再跳回上次看到的地方。
- 播放器进度条上的白条是已经缓冲好的部分，按全部已缓冲区间画，拖动进度后也准；控制栏右侧显示「已缓冲 N 秒」（窄屏隐藏文字，只留白条）。
- 新版本上线后，还开着的旧页面如果因为旧脚本已经不存在而加载失败，会自动刷新一次（一分钟内最多一次）；其它页面错误显示「重试」和「刷新页面」，不再是白屏。

## 全球节点

Cloudflare 用 Anycast：同一个域名在全球几百个城市的节点上都有，访客的请求由运营商的路由送到「网络上最近」的那个节点，不一定是地理上最近的。本站没有、也不需要按地区手工分配节点。

- 页面和接口（Pages Functions）就在访客连到的节点上运行。接口要回源时，从这个节点去请求采集站、豆瓣等上游。
- 边缘缓存（Cache API）只在单个节点内有效，节点之间不共享。同一份目录或搜索结果，每个节点第一次被请求时都要回源，之后同一节点的访客才快。
- 视频分片不经过 Cloudflare，浏览器直接从片源 CDN 下载。播放卡不卡，主要看片源 CDN 到访客的线路，和 Cloudflare 节点无关。
- 免费版、Pro、Business 都没有中国大陆节点。大陆节点要企业版加中国网络服务，并且网站有 ICP 备案。所以大陆访客会被分到境外节点：常见是香港、新加坡、东京，或者美国西部的洛杉矶、圣何塞，具体取决于运营商和当时的路由。分到美国时，页面和接口会明显慢一些，这在代码里改不了。
- 看自己连的是哪个节点：打开右上角菜单，版本号上面一行是「当前节点」；也可以直接访问 `/cdn-cgi/trace`，看 `colo=` 那一行（三个字母的机场代码，例如 `HKG` 是香港，`LAX` 是洛杉矶）。访客反馈加载慢时，请对方报这一行和所在地区，就能区分是线路问题还是片源问题。
- Pages 设置里有 Smart Placement（智能放置，测试版），会把函数挪到离上游近的地方运行。本站的页面渲染和接口在同一个函数里，打开后连 HTML 都可能在离访客很远的地方生成，所以默认不开。要试的话，先在预览部署上对比首页和搜索的耗时。

## 加速是怎么来的

- 同一节点的访客共享边缘缓存：一个人打开过的目录、榜单、搜索结果和海报代理，同一节点的其他人再打开就直接从缓存拿，不再回源。这部分是自动的，访客越多越快。
- 页面脚本、样式、图标都由 Cloudflare 节点直接发，带长期缓存；只有接口才启动函数。
- 「优选 IP」：给国内访客换一个更快的 Cloudflare 入口 IP。原生客户端（1.2.6+）会在测速 / 拉取更新清单时，对 `tv.chuankangkk.top` 与 `ck-tv.pages.dev` 用内置 + 远程列表（`/cf-prefer-ips.json`）竞速，并用 `reqwest` 的 resolve 把 TLS SNI 仍绑在原域名上；测通后记住 `last_good_cf_ip`。浏览器里打开网页仍走系统 DNS（免费版 Pages 没有大陆节点，这一点改不了）。若要在 DNS 层给网页访客也分流，需要域名放在支持分线路解析的 DNS（如 DNSPod），再用 Cloudflare for SaaS / 自定义主机名把国内线路指到实测更快的入口；那需要额外域名和凭证，且优选 IP 会漂移，要定期复测。
- 免费就能开、对全球访客最有用的 Cloudflare 设置（都在域名的控制台里点开即可，不用改代码）：
  - **Caching → Tiered Cache → Smart Tiered Caching**：边缘节点之间多一层上级缓存。接口回源采集站、豆瓣都走带 `cf.cacheTtl` 的请求，开了以后一个节点取过的结果，其它节点先问上级节点，不用每个城市都回源一次，冷门地区的首次打开明显变快。
  - **Speed → Optimization**：打开 HTTP/3（QUIC）、0-RTT、Early Hints，弱网和跨洋线路握手更快。
  - **Network**：确认 IPv6 兼容、WebSockets 开着（默认开）。
- 国内访客：免费版没有大陆节点，网页只能靠上面的设置和就近的香港 / 新加坡 / 东京节点；客户端额外有优选 IP，比网页更稳。

## 自动部署

Pages 项目连着这个仓库的 `main` 分支。推送到 `main` 后 Cloudflare 自动执行构建命令；构建完成前，线上继续用旧版本，构建失败也不影响线上。新版本上线后，之前打开的页面会在下次加载新内容时自动换到新版本（见上面「浏览器这一侧」）。

## 栏目隔离

| 栏目               | 路径                  | 数据                                                                                        |
| ------------------ | --------------------- | ------------------------------------------------------------------------------------------- |
| 首页 / 搜索 / 点播 | `/` `/search` `/play` | 只使用 `api_site`                                                                           |
| 豆瓣 / 番组 / 哔哩 | `/douban`             | 目录在上游，播放仍回普通片源                                                                |
| 直播               | `/live`               | 公开 HTTPS 清单，或现取的央视地址。抖音、快手、哔哩直播、斗鱼、虎牙、央视频、闲鱼只打开官网 |

## 目录

```text
src/app            页面和 Edge 接口
src/components     界面
src/lib            片源、搜索、缓存、直播
config.json        普通源和成人源
scripts            生成 runtime、manifest、版本号
public             图标、赞赏码、cf-prefer-ips.json（客户端优选 IP 列表）
```

`pnpm gen:runtime` 把 `config.json` 写成 `src/lib/runtime.ts`。这个文件不提交。提交前的钩子会重写版本号，不要手改 `src/lib/version.ts` 和 `VERSION.txt`。

## 本地

```bash
pnpm install
pnpm dev
```

开发地址是 `http://127.0.0.1:3000`。`pnpm dev` 会先生成 runtime 和 manifest，再启动 Next.js。

```bash
pnpm lint:strict
pnpm typecheck
pnpm test
```

本地环境变量写在 `.env.local`，这个文件已经被 `.gitignore` 忽略。

## 部署

没有管理后台，配置靠环境变量、`config.json` 和 `src/lib/gate-config.ts`。

### Cloudflare Pages

项目名 `ck-tv`，生产域名 `tv.chuankangkk.top`，同时保留 `ck-tv.pages.dev`。

| 项目         | 设置                                                                    |
| ------------ | ----------------------------------------------------------------------- |
| 构建命令     | `pnpm install --frozen-lockfile && pnpm run pages:build`                |
| 构建输出目录 | `.vercel/output/static`                                                 |
| 构建变量     | `NODE_VERSION` = `20`，和仓库里的 `.nvmrc` 一致                         |
| 兼容性标志   | 生产和预览都开启 `nodejs_compat`，必需                                  |
| D1 绑定      | 用 D1 存数据时添加，变量名 `DB`。建表语句见 [D1 初始化.md](D1初始化.md) |

`pages:build` 依次执行 `gen:runtime`、`gen:manifest`、`next build` 和 `@cloudflare/next-on-pages`。输出目录名里的 `vercel` 是 next-on-pages 的中间格式。`vercel` 包只在本地构建时被调用，用来生成这个目录，部署不经过 Vercel。

改了 `NEXT_PUBLIC_` 开头的变量，或者改了 Pages 环境变量，都要重新部署才生效。`NEXT_PUBLIC_` 的值在构建时写进前端代码。

### 环境变量

| 变量                           | 作用                                                    | 什么时候配                     |
| ------------------------------ | ------------------------------------------------------- | ------------------------------ |
| `GATE_TRUST_COUNTRY_HEADER`    | 设为 `true` 后读取 `CF-IPCountry`                       | 只限前面挂着 Cloudflare 的部署 |
| `CRON_SECRET`                  | `/api/cron` 的 Bearer 口令，没配时该接口一律 401        | 要定时刷新播放记录和收藏时     |
| `NEXT_PUBLIC_STORAGE_TYPE`     | `localstorage`（默认）、`d1`、`redis`、`upstash`        | 要把收藏和播放记录存到服务端时 |
| `REDIS_URL`                    | Redis 连接地址                                          | `redis` 模式                   |
| `UPSTASH_URL`、`UPSTASH_TOKEN` | Upstash 的 REST 地址和令牌                              | `upstash` 模式                 |
| `SITE_NAME`                    | 站点名称，默认 `CKTV-传康播放器`                        | 想改名字时                     |
| `ANNOUNCEMENT`                 | 公告文字                                                | 想发公告时                     |
| `NEXT_PUBLIC_IMAGE_PROXY`      | 图片代理地址。豆瓣图片不配也会走本站 `/api/image-proxy` | 可选                           |
| `NEXT_PUBLIC_DOUBAN_PROXY`     | 豆瓣数据请求的代理地址                                  | 可选                           |

`d1` 模式需要 D1 绑定 `DB`，`redis` 和 `upstash` 模式需要对应的地址和令牌。

### 定时刷新

Pages 没有内置定时任务。用外部定时器（cron-job.org、GitHub Actions 等）每天请求一次：

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://tv.chuankangkk.top/api/cron
```

接口会回源重新取详情，集数变了就更新播放记录和收藏。`NEXT_PUBLIC_STORAGE_TYPE` 是 `localstorage` 时直接跳过。

Docker 部署由 `start.js` 自动调用，不需要外部定时器。

### Docker

```bash
docker build -t cktv .
docker run -d -p 3000:3000 cktv
```

镜像用 Node 20 运行。`PORT` 默认 3000，`HOSTNAME` 默认 `0.0.0.0`。`CRON_SECRET` 没设时，`start.js` 生成一个只在本进程里有效的值，每小时调用一次 `/api/cron`，不用配。

Docker 默认是 `localstorage`。`NEXT_PUBLIC_` 开头的变量在 `docker build` 时就写进前端了，`docker run -e` 改不了它们。要换存储类型，得先在 Dockerfile 的构建阶段加上对应的 `ENV`，再重新构建。`d1` 只在 Cloudflare 上可用。

## 边界

- 不代理 HLS 分片，不在服务端预下载正片来测速。
- 不缓存空列表和直播播放地址。
- 线路只在起播和换集时按快慢挑；换源面板里的列表仍按 `config.json` 的顺序排，不按测速毫秒打乱。
- 直播不写入会过期的签名地址，也不接入需要逆向客户端的房间流。
- 去广告只处理清单里标出来的插播（CUE 标记，或不连续标记框住的 15 秒内短段）。画面里直接压着的广告、没有任何标记的插播，清单层看不到，过滤不了。
- 直播健康检查在部署环境里跑，结果只决定排序和变暗，不隐藏频道。

## 更新说明（app-v1.3.1）

- **片源**：普通源由 38 个增至 50 个，启用 30 个。新增 12 个：红牛新域名、爱丹、魔都2、极影2、最大资源、YY、U酷（启用），牛牛、天空、茅台2、丫丫、索尼2（保留但停用）；电影天堂、最大资源由 http 改为 https；停用 5 个禁搜索源：闪电、索尼、天涯、快车（返回“暂不支持搜索”）、茅台（code 1002 禁关键词搜索）。
- **客户端**：版本号升至 1.3.1，安装包随本版重新构建发布。

## 更新说明（app-v1.3.0）

- 片源除了 `config.json`，也可以写在 `config.local.json` 或环境变量 `CKTV_SOURCES` 里。
- 删除 18+ 和 AI 黄果栏目、栏目口令和门控接口（`/api/gate`）及相关代码。
- 去掉赞助和个人联系方式，补充免责声明和版权投诉邮箱。

## 更新说明（app-v1.2.9）

- **片源**：巡检 38 个采集站，停用已失效的旺旺短剧（域名已跳转到天涯，和现有源重复）、卧龙资源（接口返回 405）、百度资源（被 Cloudflare 人机验证拦截）。
- **下载卡片**：`/api/latest` 在 GitHub API 限流时改读 Release 跳转兜底，修复首页一直拿不到最新版本、接口返回 502 的问题。
- **README**：写清楚问题请走 Issue / PR；补充自部署后「只有 CMS 能用」的原因和修复办法；说明项目可能下架。
- **客户端**：Windows、安卓、iOS、macOS、Linux 安装包随本版重新构建发布。

## 更新说明（app-v1.2.8）

- **Web 播放器**：控制栏右侧恢复并强制显示「画中画 / 网页全屏 / 真全屏」；「全屏」走系统全屏（`requestFullscreen`，iPhone 为 `webkitEnterFullscreen`），不再默认网页内全屏。
- **缓存**：Cloudflare 区域 Browser Cache TTL 改为遵循源站，`sw.js` 恢复 `no-cache`；发版后建议硬刷新一次。
- **安卓客户端**：沿用 1.2.7 的原生画中画（`CKTVNative` / Activity）；本版同步版本号与商店截图。

## 原生客户端

`client/` 是 CKTV 的原生客户端，基于 Tauri 2，支持 macOS、Windows、Linux、Android 和 iOS。启动后自动测速选出最快的线路，带自动检查更新，还可以把视频下载到本机离线播放。最新版本和安装包在 [Release 页面](https://github.com/1837620622/ck_tv/releases/latest)；下载方式（包括 iPhone）、发布流程和验证状态见 [client/README.md](client/README.md)。

## 常见问题

### 自己部署后只有 CMS 片源能看，网页其他功能用不了

这个项目的接口（搜索、详情、目录、直播解析、下载卡片）全部是服务端代码，必须跑在能执行 Next.js 接口的环境里。只把前端丢到静态托管上（GitHub Pages、对象存储、普通虚拟主机、宝塔静态站），页面能打开，但 `/api/*` 全部 404，表现就是「只剩采集站能用、其它都坏」。

按下面任选一种部署就行：

1. **Cloudflare Pages（推荐）**：按「部署 → Cloudflare Pages」配置，构建命令和输出目录照抄，**兼容性标志 `nodejs_compat` 必须在生产和预览都打开**，漏了它接口会直接 500。
2. **Docker / 自己的服务器**：`docker build` 后 `docker run`，或者 `pnpm install && pnpm build && node start.js`。这是普通 Node 服务，接口都能用。
3. **不要用** 纯静态导出（`next export`）或只上传 `out/`、`.next/static` 目录的方式。

部署完用这两个地址自查，返回 JSON 就说明接口正常：

```bash
curl https://你的域名/api/search?q=凡人
curl https://你的域名/api/latest
```

如果 `/api/search` 有结果但某些源一直为空，多半是那个采集站本身挂了或换了域名，用 `node scripts/test-apis.js --keyword=凡人` 测一遍，失效的源在 `config.json` 里加 `"disabled": true` 即可。

### 首页下载卡片显示不出最新版本

`/api/latest` 先查 GitHub API，被限流时自动改读 Release 页面的跳转拿版本号，不再返回 502。仍然不显示时硬刷新一次页面。

### 遇到问题找谁

发 [Issue](https://github.com/1837620622/ck_tv/issues)，写清楚部署方式、出错的地址和浏览器控制台报错。

## 免责声明

1. 本项目是开源的视频播放器，仅供学习和技术研究，**不制作、不存储、不上传任何影视内容**，片源均为第三方公开接口，本项目不对其内容做任何筛选或背书。
2. 内容的合法性由接口提供方负责，自行部署的，由部署者负责。部署和使用前，请确认你所在地区的法律允许，并且你有权访问相应内容。
3. 作者不运营任何收费服务，不通过本项目获取收益。任何人利用本项目从事侵权或违法活动，与作者无关，后果自负。
4. 如果本项目或线上演示站涉及你的合法权益，请发邮件至 cknb6@foxmail.com，附上权属证明和具体链接，核实后会尽快删除或下线。
5. 使用本项目即表示你已阅读并同意以上条款。作者保留随时修改条款、停止维护或下架项目的权利。
