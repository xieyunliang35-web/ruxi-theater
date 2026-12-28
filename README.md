# 入戏 · Ruxi Theater

> 纸质手账风私人 AI 角色扮演剧场 & 双人互动游戏盒  
> Paper-Texture Interactive AI Roleplay Theater & Couples Gamebox

零门槛、纯前端、自带 **BYOK（自带 API Key）** 引擎：**下载后直接双击 `index.html` 即可在浏览器开玩**，也支持一键托管到 GitHub Pages / Cloudflare Pages / Vercel 或部署到自己的服务器。API 配置、存档与自定义装帧方案默认保存在当前浏览器的本地存储中；调用模型时，API Key 只会发送给你选择的 API 服务商，或经你自己启动的 `server.js` 代理转发。本项目不设集中式账号或数据后台。

> **非商业使用限定**：本项目源码可公开查看，也允许在 PolyForm Noncommercial 1.0.0 条款下为个人学习、研究、测试、私人娱乐和其他非商业目的使用、修改与分享。未经版权所有者另行书面许可，不得用于收费服务、商业产品、商业推广或其他商业用途。本项目属于 source-available（源码可见），不是 OSI 定义下的开源软件。

公开版本只包含通用示例剧本、通用角色名和中性互动词库。所有可进入成人模式的角色与参与者均须明确为成年人；成人模式默认关闭，由使用者自行配置与开启。

---

## 核心特性

- **实体书与草木纸纹美学**：内置多套水彩纸纹与暗夜纸底、硫酸手撕纸气泡、自由取色器、五板块独立字体/字号/字色调节、可视化字体预览格、支持导入本地中英文字体、100% 全屏沉浸预览与装帧方案 JSON 存档。
- **全功能沉浸剧场**：
  - 自定义角色卡 / 世界书关键词触发 / 玩家马甲（不预设玩家性格）
  - 实时状态面板（克制值、悸动/敏感数值、双人 Buff 标签、现场环境互动）
  - 可调节复字数档位、剧情/升温模式开关、三分支不同走向选项、角色未说出口的心事私语、幕后小隔间、贴合世界观的突发盲盒与随身物品翻看
  - 双模式语音条（支持自定义 OpenAI 兼容 TTS 或浏览器自带朗读兜底）
- **双人互动游戏盒（`gamebox.html`）**：
  - 惩罚大转盘（多盘面 + 自定义新增）、24 格双人飞行棋（甜蜜/进阶两版）、互动双骰（自定义部位/动作）、6 张翻牌赌约与盖章销账本
  - 支持顶栏一键修改双方昵称，全局文案自动同步
- **通用蓝牙玩具暗屉（可选）**：
  - 预留通用蓝牙玩具接入面板，支持 **Buttplug / Intiface Central WebSocket**、自定义协议槽、Web Bluetooth 与本地蓝牙中继，自带三通道滑块、四花样与红色一键急停归零。

---

## 快速开始（任选一种）

### 方式一：最省事，本地双击直接玩（零环境）

1. 下载本仓库 ZIP 并解压（或 `git clone`）。
2. 直接双击打开 `index.html`（推荐 Chrome / Edge / Safari）。
3. 点击顶部 **「AI 接口」**，选一个预设（DeepSeek / OpenAI / OpenRouter / 硅基流动 / 本地 Ollama）或填入你自己的 OpenAI 兼容接口地址、API Key 和模型名。
4. 点「测试连通」→「保存配置」，选择或新建剧本即可开演。

### 方式二：免费部署到静态托管（手机随时打开）

把本仓库直接推到你的 GitHub，然后任选以下一种免费静态托管：
- **GitHub Pages**：仓库 Settings → Pages → Source 选 `main` 分支根目录，1 分钟生成专属网址。
- **Cloudflare Pages / Vercel**：导入仓库，Build Command 留空，输出目录填 `.`，一键发布。

### 方式三：部署到自己的服务器 / 本地防跨域代理

如果你使用的中转站不支持浏览器直接跨域请求（CORS），可用自带的零依赖 Node.js 脚本启动（需 Node 18+）：

```bash
node server.js
# 默认仅监听 http://127.0.0.1:3729
# 如需自定义端口：PORT=8080 node server.js
```

打开网页后在「AI 接口」弹窗里勾选 **「走本地 server.js 代理」** 即可彻底避开 CORS 跨域限制。

如果确实需要让同一局域网内的其他设备访问，可显式设置监听地址，并为代理目标配置精确的主机白名单：

```bash
HOST=0.0.0.0 \
RUXI_PROXY_ALLOWED_HOSTS=api.openai.com,api.deepseek.com,openrouter.ai \
node server.js
```

当 `HOST` 不是本机回环地址时，未列入 `RUXI_PROXY_ALLOWED_HOSTS` 的代理请求会被拒绝；白名单为空则代理功能关闭。不要把 `server.js` 直接暴露到公网。

## BYOK 与本地数据安全

- API Key、存档、角色卡和装帧配置会保存在当前浏览器的本地存储中。请勿在网吧、公共电脑或多人共用的浏览器配置中保存真实 Key。
- 直连模式会把 Key 发送给你选择的 API 服务商；代理模式会先把 Key 交给你自己运行的 `server.js`，再由它转发给该服务商。
- 项目源码不内置任何真实 API Key，也不会把浏览器中的本地存档提交到本仓库。
- 静态托管只需提交源码。版本 ZIP 建议作为 GitHub Release 附件发布，不必重复提交进源码仓库。

---

## 蓝牙玩具接入说明（可选）

- 电脑端推荐安装开源的 **Intiface Central**（支持绝大多数主流蓝牙设备），开启本地 WebSocket 服务（默认 `ws://127.0.0.1:12345`），在剧场或游戏盒的「蓝牙玩具」抽屉里一键连接即可。
- iOS Safari 系统限制不支持原生 Web Bluetooth，可通过同一局域网电脑运行 Intiface / 本地蓝牙中继连接。

---

## 目录结构

```text
ruxi-theater/
├── index.html        # 《入戏》主剧场（纯前端单页）
├── gamebox.html      # 双人互动游戏盒（转盘/飞行棋/双骰/翻牌/蓝牙）
├── byok-engine.js    # BYOK AI 接口配置与 7 端点直连/代理引擎
├── server.js         # 可选零依赖静态托管 + CORS 代理服务器
├── assets/           # 通用纸纹、版画与默认水墨 SVG 徽章头像
├── package.json
├── .gitignore
├── LICENSE           # PolyForm Noncommercial 1.0.0
└── README.md
```

---

## License

本项目采用 **PolyForm Noncommercial License 1.0.0**：

- 允许非商业目的的使用、修改与分享；
- 禁止未经书面许可的商业使用；
- 完整法律条款见仓库根目录 `LICENSE`；
- SPDX 标识：`PolyForm-Noncommercial-1.0.0`。

商业授权需另行取得版权所有者的书面许可。
