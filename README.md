# 五子天下 — 在线五子棋对战平台

> 支持 50 个在线房间、实时双人对战、自动匹配、段位成长的 Web 五子棋游戏

---

## 项目截图

### 登录 / 注册

| 登录页 | 注册页 | 填写注册 |
|--------|--------|----------|
| ![登录](screenshots/01_login.png) | ![注册](screenshots/02_register.png) | ![填写注册](screenshots/03_register_filled.png) |

---

### 游戏大厅

| 大厅房间列表 | 快速匹配中 |
|-------------|-----------|
| ![大厅](screenshots/04_lobby.png) | ![匹配中](screenshots/05_matching.png) |

---

### 对战房间

| 等待对手 | 对局开始（黑方） | 对局开始（白方） |
|---------|----------------|----------------|
| ![等待](screenshots/06_room_waiting.png) | ![黑方开始](screenshots/09_game_start_black.png) | ![白方开始](screenshots/10_game_start_white.png) |

| 对局进行中（黑方视角） | 对局进行中（白方视角） |
|----------------------|----------------------|
| ![对局黑方](screenshots/11_game_playing.png) | ![对局白方](screenshots/12_game_playing_white.png) |

---

### 个人中心 & 排行榜

| 个人中心（战绩/积分/段位） | 排行榜（奖台 + 列表） |
|--------------------------|---------------------|
| ![个人中心](screenshots/08_profile.png) | ![排行榜](screenshots/07_ranking.png) |

---

## 快速启动

### 1. 环境依赖
- Node.js 20+
- MySQL 8.0
- Redis 7

### 2. 安装依赖
```bash
cd backend  && npm install
cd frontend && npm install
```

### 3. 配置环境变量
```bash
cp backend/.env.example backend/.env
# 修改 .env 中的 DATABASE_URL 和 REDIS_URL
```

### 4. 初始化数据库
```bash
cd backend
npm run db:push       # 建表
npm run db:generate   # 生成 Prisma Client
```

### 5. 启动服务
```bash
# 终端1：后端
cd backend && npm run dev

# 终端2：前端
cd frontend && npm run dev
```

浏览器访问 http://localhost:5173

---

## 技术架构

```
前端                          后端
────────────────────          ────────────────────────────────
Vue 3 + TypeScript            Node.js 20 + Fastify 4
Pinia (状态管理)               Socket.io 4 (WebSocket)
Vue Router 4                  Prisma ORM → MySQL 8
Canvas API (棋盘渲染)          ioredis → Redis 7
GSAP / Lottie (UI动效)        JWT 认证 (30天有效期)
Howler.js (音效)              bcryptjs (密码哈希)
Vite 5 (构建工具)             Zod (接口校验)
```

---

## 项目结构

```
gomoku/
├── backend/
│   ├── src/
│   │   ├── index.ts              # 服务入口
│   │   ├── routes/               # REST API
│   │   │   ├── auth.ts           # 注册/登录
│   │   │   ├── user.ts           # 用户信息/战绩
│   │   │   └── rank.ts           # 排行榜
│   │   ├── socket/
│   │   │   └── index.ts          # Socket.io 事件处理
│   │   ├── services/
│   │   │   ├── roomService.ts    # 房间管理
│   │   │   ├── matchService.ts   # 自动匹配
│   │   │   └── gameService.ts    # 对局结算
│   │   ├── utils/
│   │   │   ├── gomoku.ts         # 五子棋核心算法
│   │   │   └── rank.ts           # 积分段位计算
│   │   └── models/
│   │       ├── prisma.ts         # DB 客户端
│   │       └── redis.ts          # Redis 客户端
│   └── prisma/schema.prisma
│
└── frontend/
    └── src/
        ├── views/
        │   ├── LoginView.vue     # 登录/注册
        │   ├── LobbyView.vue     # 大厅
        │   ├── RoomView.vue      # 对战室
        │   ├── ProfileView.vue   # 个人中心
        │   └── RankingView.vue   # 排行榜
        ├── components/
        │   ├── GomokuBoard.vue   # Canvas 棋盘（核心，含完整动画）
        │   ├── GameEndModal.vue  # 结算弹窗
        │   ├── PlayerInfo.vue    # 玩家信息栏
        │   ├── RoomCard.vue      # 房间卡片
        │   ├── PlayerSlot.vue    # 玩家位
        │   └── AvatarCard.vue    # 头像组件
        ├── stores/
        │   ├── user.ts           # 用户状态 (Pinia)
        │   └── game.ts           # 游戏状态 (Pinia)
        └── socket/index.ts       # Socket.io 封装
```

---

## 段位体系

| 段位 | 名称 | 积分区间 |
|------|------|---------|
| 1 段 | 棋童 | 0 – 199 |
| 2 段 | 学徒 | 200 – 499 |
| 3 段 | 入门 | 500 – 899 |
| 4 段 | 进阶 | 900 – 1399 |
| 5 段 | 精英 | 1400 – 1999 |
| 6 段 | 高手 | 2000 – 2699 |
| 7 段 | 大师 | 2700 – 3499 |
| 8 段 | 宗师 | 3500 – 4399 |
| 9 段 | 棋圣 | 4400 – 5499 |
| 10 段 | 棋王 | 5500+ |

---

*五子天下 v1.0 | 2026-03-24*
