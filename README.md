# 五子天下 — 在线五子棋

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
