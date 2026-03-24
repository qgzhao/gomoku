# 五子天下 — 在线五子棋对战平台

> 一款支持 50 个在线房间、实时双人对战、自动匹配、段位成长的 Web 五子棋游戏。

---

## 项目截图

### 登录 / 注册

手机号 + 密码注册，格式校验与唯一性验证，无需短信验证码。

| 登录页 | 注册页 | 填写注册 |
|--------|--------|----------|
| ![登录](screenshots/01_login.png) | ![注册](screenshots/02_register.png) | ![填写注册](screenshots/03_register_filled.png) |

---

### 游戏大厅

50 个在线房间实时展示状态（空闲 / 等待 / 对战中），支持快速匹配和手动进房。

| 大厅首页 | 房间列表 | 快速匹配中 |
|---------|---------|-----------|
| ![大厅](screenshots/04_lobby.png) | ![房间列表](screenshots/05_lobby_rooms.png) | ![匹配中](screenshots/05_matching.png) |

---

### 实时对战

| 等待对手 | 对局开始（黑方视角） | 对局开始（白方视角） |
|---------|----------------|----------------|
| ![等待对手](screenshots/06_room.png) | ![黑方开始](screenshots/09_game_start_black.png) | ![白方开始](screenshots/10_game_start_white.png) |

| 对局进行中（黑方） | 对局进行中（白方） |
|-----------------|-----------------|
| ![对局黑方](screenshots/11_game_playing.png) | ![对局白方](screenshots/12_game_playing_white.png) |

---

### 个人中心 & 排行榜

| 个人中心（战绩 / 积分 / 段位） | 排行榜（奖台 + 列表） |
|--------------------------|---------------------|
| ![个人中心](screenshots/08_profile.png) | ![排行榜](screenshots/07_ranking.png) |

---

## 技术架构

```
前端                              后端
────────────────────────          ────────────────────────────────
Vue 3 + TypeScript                Node.js 20 + Fastify 4
Pinia（状态管理）                  Socket.io 4（WebSocket 实时通信）
Vue Router 4                      Prisma ORM v5 → MySQL 8
Canvas API（棋盘渲染）             ioredis → Redis 7
GSAP / Lottie（UI 动效）          JWT 认证（30 天有效期）
Howler.js（音效）                 bcryptjs（密码哈希）
Vite 5（构建工具）                Zod（接口参数校验）
Vant 4（移动端 UI 组件）
```

---

## 核心功能

### 房间系统

- **50 个固定房间**，Redis Hash 存储实时状态，全量广播给所有在线客户端
- 房间状态机：`空闲 → 等待 → 对战中 → 结算 → 重置`
- 双方就位自动开始，无需手动准备
- **观战模式**：加入已开始的房间自动切换为只读旁观
- 断线重连：30 秒内重连自动归位，超时判负

### 对局规则

- 15×15 棋盘，先手黑棋
- 每手限时 **120 秒**，超时判负，30 秒时推送警告
- 胜负判定在**服务端权威执行**，客户端无法作弊
- 支持：正常胜负 / 认输 / 超时 / 求和（双方同意）

### 自动匹配

- 按段位 ±1 档分层匹配队列（Redis List 实现）
- 60 秒无匹配自动提示手动进房

### 段位积分体系

| 段位 | 名称 | 积分区间 |
|------|------|---------|
| 1 段 | 棋童 | 0 – 199 |
| 2 段 | 学徒 | 200 – 499 |
| 3 段 | 入门 | 500 – 899 |
| 4 段 | 进阶 | 900 – 1,399 |
| 5 段 | 精英 | 1,400 – 1,999 |
| 6 段 | 高手 | 2,000 – 2,699 |
| 7 段 | 大师 | 2,700 – 3,499 |
| 8 段 | 宗师 | 3,500 – 4,399 |
| 9 段 | 棋圣 | 4,400 – 5,499 |
| 10 段 | 棋王 | 5,500+ |

- 跨段位对战有加/减分加成（高打低奖励少，低打高奖励多）
- 3 连胜 +5 分，5 连胜 +10 分
- 积分最低保底 0，不会为负

---

## 动画系统

### Canvas 三层分离架构

```
Layer 1 — 棋盘静态层   启动时绘制一次（木纹渐变、格线、星位点）
Layer 2 — 棋子层       每次落子局部重绘，避免全量刷新
Layer 3 — 特效层       粒子 / 涟漪 / 胜利连线，requestAnimationFrame 每帧全清
```

### 落子动画

- **弹性入场**：`easeSpring` 自定义缓动函数，有轻微过冲回弹感
- **三层涟漪**：错峰延迟 150ms 依次扩散，透明度渐出
- **立体光泽**：径向渐变模拟棋子材质（黑子：深灰 + 偏移高光；白子：象牙白 + 镜面反光）
- **落子音效**：Web Audio API 实时合成，黑子 280Hz / 白子 420Hz，音调不同

### 胜利动画时序

```
0 – 200ms     屏幕闪白特效
200 – 800ms   五连棋子依次金色点亮（每子间隔 100ms）
400 – 1200ms  发光连线从头至尾流光划过（lineDashOffset 动画）
800 – 2000ms  100 个粒子爆发（金色 + 白色 + 星形，重力物理模拟）
1500ms+       结算卡从底部 spring 弹入，积分 countUp 数字滚动
```

### 其他动画

- **悬浮落子预览**：呼吸 pulse（scale 1.0 → 1.08 → 1.0，周期 1.2s）
- **超时警告**：心跳缩放 + 倒计时红色高亮
- **段位升级**：Lottie 序列帧 + 金色放射光线
- **页面过场**：Vue Router `<Transition>` + GSAP spring 弹性切换
- **房间卡片**：stagger 错位进入 + 悬浮上移 + 状态色竖条

---

## 接口文档

### REST API

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册（手机号 / 昵称 / 密码） |
| POST | `/api/auth/login` | 登录（手机号 / 密码） |
| GET  | `/api/user/me` | 获取当前用户信息 |
| GET  | `/api/user/me/records` | 对局历史（分页） |
| GET  | `/api/user/me/rank-history` | 段位变化历史 |
| GET  | `/api/rank/leaderboard` | 全服积分榜 Top 100 |
| GET  | `/api/rank/by-rank/:rank` | 按段位查排名 |

### Socket.io 事件

**客户端 → 服务端**

| 事件 | 参数 | 说明 |
|------|------|------|
| `room:list` | — | 获取全部房间列表 |
| `room:join` | `{ roomId, asSpectator }` | 加入房间（玩家或观战） |
| `room:leave` | `{ roomId }` | 离开房间 |
| `game:move` | `{ roomId, x, y }` | 落子 |
| `game:surrender` | `{ roomId }` | 认输 |
| `game:requestDraw` | `{ roomId }` | 请求和棋 |
| `game:acceptDraw` | `{ roomId }` | 接受和棋 |
| `match:join` | — | 加入自动匹配队列 |
| `match:cancel` | — | 取消匹配 |

**服务端 → 客户端**

| 事件 | 说明 |
|------|------|
| `room:list` | 全部房间列表（初始快照） |
| `room:updated` | 单个房间状态变更推送 |
| `game:start` | 对局开始（含双方信息、先手颜色） |
| `game:moved` | 落子广播（x / y / color / nextTurn） |
| `game:end` | 对局结束（含胜负原因、积分变化） |
| `game:timeout:warning` | 超时 30 秒警告 |
| `match:found` | 匹配成功（含对手信息和 roomId） |

---

## 数据库设计

```
users ──────────────────────── game_records
  id          PK                 id            PK
  phone       UNIQUE             room_id
  nickname                       black_id      FK → users.id
  password_hash                  white_id      FK → users.id
  score                          winner_id     FK → users.id
  rank        (1–10)             end_reason    (normal/surrender/timeout/draw)
  win_count                      black_score_change
  lose_count                     white_score_change
  draw_count                     board_replay  JSON
  streak_win                     created_at
  created_at

users ──── rank_history
             id          PK
             user_id     FK → users.id
             from_rank
             to_rank
             score_at
             changed_at
```

---

## 项目结构

```
gomoku/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma         # 数据库模型定义
│   └── src/
│       ├── index.ts              # 服务入口（Fastify + Socket.io）
│       ├── middleware/
│       │   └── auth.ts           # JWT 鉴权中间件
│       ├── routes/
│       │   ├── auth.ts           # 注册 / 登录
│       │   ├── user.ts           # 用户信息 / 战绩
│       │   └── rank.ts           # 排行榜
│       ├── socket/
│       │   └── index.ts          # Socket.io 全部事件处理
│       ├── services/
│       │   ├── roomService.ts    # 房间 CRUD + 状态机
│       │   ├── matchService.ts   # 自动匹配队列
│       │   └── gameService.ts    # 落子校验 + 结算
│       ├── utils/
│       │   ├── gomoku.ts         # 五子棋核心算法（胜负判定）
│       │   └── rank.ts           # 积分段位计算
│       └── models/
│           ├── prisma.ts         # Prisma Client 单例
│           └── redis.ts          # ioredis 单例
│
├── frontend/
│   └── src/
│       ├── views/
│       │   ├── LoginView.vue     # 登录 / 注册
│       │   ├── LobbyView.vue     # 大厅（房间列表 + 匹配）
│       │   ├── RoomView.vue      # 对战室
│       │   ├── ProfileView.vue   # 个人中心
│       │   └── RankingView.vue   # 排行榜
│       ├── components/
│       │   ├── GomokuBoard.vue   # Canvas 棋盘（三层渲染 + 完整动画）
│       │   ├── GameEndModal.vue  # 结算弹窗
│       │   ├── PlayerInfo.vue    # 玩家信息 + 倒计时
│       │   ├── RoomCard.vue      # 房间卡片
│       │   ├── PlayerSlot.vue    # 玩家位
│       │   └── AvatarCard.vue    # 头像 + 段位标识
│       ├── stores/
│       │   ├── user.ts           # 用户状态（Pinia）
│       │   └── game.ts           # 对局状态（Pinia）
│       ├── socket/
│       │   └── index.ts          # Socket.io 客户端封装
│       └── styles/
│           └── global.css        # 全局样式
│
└── screenshots/                  # 项目运行截图
```

---

## 快速启动

### 环境要求

- Node.js 20+
- MySQL 8.0
- Redis 7

### 安装与启动

```bash
# 1. 安装依赖
cd backend  && npm install
cd frontend && npm install

# 2. 配置环境变量
# 编辑 backend/.env，修改数据库连接信息：
# DATABASE_URL="mysql://root:password@localhost:3306/gomoku"
# REDIS_URL="redis://localhost:6379"
# JWT_SECRET="your-secret-key"

# 3. 初始化数据库
cd backend
npx prisma db push        # 建表
npx prisma generate       # 生成 Prisma Client

# 4. 启动服务
cd backend  && npm run dev    # 后端 → http://localhost:3001
cd frontend && npm run dev    # 前端 → http://localhost:5173
```

浏览器访问 **http://localhost:5173** 即可开始游戏。

---

*五子天下 v1.0 | 2026-03-24*
