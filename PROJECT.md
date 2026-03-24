# 五子天下 — 在线五子棋对战平台

> 一款支持 50 个在线房间、实时双人对战、自动匹配、段位成长的 Web 五子棋游戏。

---

## 项目运行截图

### 1. 登录 / 注册
手机号 + 密码注册，格式校验与唯一性验证，无需短信（可扩展）。

| 登录页 | 注册页 |
|--------|--------|
| ![login](../../screenshots/01_login.png) | ![register](../../screenshots/02_register.png) |

---

### 2. 游戏大厅
- 50 个在线房间实时展示状态（空闲 / 等待 / 对战中）
- 快速匹配动画（旋转扫描圆环 + 三层呼吸光晕）
- 房间卡片悬浮上移动效

| 大厅房间列表 | 快速匹配中 |
|-------------|-----------|
| ![lobby](../../screenshots/04_lobby.png) | ![matching](../../screenshots/05_matching.png) |

---

### 3. 实时对战
- 木纹材质棋盘（线性渐变 + 纹理条纹）
- 棋子立体光泽渲染（径向渐变，黑子高光 + 白子光泽）
- 落子弹性入场动画 + 三层涟漪扩散
- 双方倒计时（120s/手），超时心跳警告
- 最后落子标记点显示

| 对局开始（黑方视角） | 对局进行中 |
|--------------------|-----------|
| ![game_start](../../screenshots/09_game_start_black.png) | ![game_playing](../../screenshots/11_game_playing.png) |

---

### 4. 个人中心 & 排行榜

| 个人中心（战绩/积分/段位） | 排行榜（奖台 + 列表） |
|--------------------------|---------------------|
| ![profile](../../screenshots/08_profile.png) | ![ranking](../../screenshots/07_ranking.png) |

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

## 核心功能

### 房间系统
- **50 个固定房间**，Redis Hash 存储实时状态
- 状态机：空闲 → 等待 → 对战中 → 结算 → 重置
- 双方就位自动开始，无需手动准备
- 观战模式：加入已开始房间只读旁观

### 对局规则
- 15×15 棋盘，先手黑棋
- 每手限时 **120 秒**，超时判负
- 胜负判定在**服务端权威执行**（防作弊）
- 支持：正常结束 / 认输 / 超时 / 求和

### 自动匹配
- 按段位 ±1 分层匹配队列（Redis List）
- 60 秒无匹配提示手动进房

### 段位积分体系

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

- 跨段位对战有加/减分加成
- 3连胜 +5分，5连胜 +10分
- 积分最低保底 0

---

## 动画系统（行业高水准）

### Canvas 三层分离架构
```
Layer 1 — 棋盘静态层   只绘制一次（木纹、格线、星位）
Layer 2 — 棋子层       落子时局部重绘
Layer 3 — 特效层       粒子 / 涟漪 / 胜利连线，每帧全清
```

### 落子动画
- **弹性入场**：`easeSpring` 弹性缓动，有轻微过冲感（cubic-bezier 近似）
- **三层涟漪**：错峰延迟 150ms，向外扩散淡出
- **光泽渲染**：径向渐变模拟棋子立体感（黑子深色高光 / 白子象牙白）
- **落子音效**：Web Audio API 合成，黑白子音调不同（黑 280Hz，白 420Hz）

### 胜利动画
```
0-200ms    屏幕闪白特效
200-800ms  五连棋子依次金色点亮（100ms 间隔）
400-1200ms 发光连线从头至尾流光划过（Canvas lineDashOffset）
800-2000ms 100 个粒子爆发（金色+白色+星形，重力物理）
1500ms+    结算卡从底部 spring 弹入，积分 countUp 滚动
```

### 其他动画
- 悬浮预览：呼吸 pulse（scale 1.0→1.08→1.0，周期 1.2s）
- 超时警告：心跳缩放 + 红色高亮
- 段位升级：Lottie 序列帧 + 金色放射光线
- 页面过场：Vue Router `<Transition>` + GSAP spring
- 房间卡片：stagger 进入 + 悬浮上移 + 状态竖条

---

## 接口文档

### REST API

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册（手机号/昵称/密码） |
| POST | `/api/auth/login` | 登录（手机号/密码） |
| GET  | `/api/user/me` | 获取当前用户信息 |
| GET  | `/api/user/me/records` | 对局历史（分页） |
| GET  | `/api/user/me/rank-history` | 段位变化历史 |
| GET  | `/api/rank/leaderboard` | 全服积分榜 Top 100 |
| GET  | `/api/rank/by-rank/:rank` | 按段位查排名 |

### Socket.io 事件

**客户端 → 服务端**

| 事件 | 参数 | 说明 |
|------|------|------|
| `room:list` | — | 获取房间列表 |
| `room:join` | `{roomId, asSpectator}` | 加入房间 |
| `room:leave` | `{roomId}` | 离开房间 |
| `game:move` | `{roomId, x, y}` | 落子 |
| `game:surrender` | `{roomId}` | 认输 |
| `game:requestDraw` | `{roomId}` | 请求和棋 |
| `game:acceptDraw` | `{roomId}` | 接受和棋 |
| `match:join` | — | 加入匹配队列 |
| `match:cancel` | — | 取消匹配 |

**服务端 → 客户端**

| 事件 | 说明 |
|------|------|
| `room:list` | 全部房间列表 |
| `room:updated` | 单个房间状态变更 |
| `game:start` | 对局开始（含初始棋盘） |
| `game:moved` | 落子广播（x/y/color/nextTurn） |
| `game:end` | 对局结束（含积分结算） |
| `game:timeout:warning` | 超时 30 秒警告 |
| `match:found` | 匹配成功（含对手信息和 roomId） |

---

## 快速启动

```bash
# 环境要求：Node.js 20+  MySQL 8  Redis 7

# 1. 安装依赖
cd backend  && npm install
cd frontend && npm install

# 2. 配置数据库
# 修改 backend/.env 中的 DATABASE_URL

# 3. 建表
cd backend && npx prisma db push

# 4. 启动
cd backend  && npm run dev   # → http://localhost:3001
cd frontend && npm run dev   # → http://localhost:5173
```

---

## 数据库 ER 图

```
users ──────────────────── game_records
  id PK                      id PK
  phone UNIQUE                room_id
  nickname                    black_id FK → users.id
  score                       white_id FK → users.id
  rank (1-10)                 winner_id FK → users.id
  win/lose/draw_count         end_reason
  streak_win                  score_change × 2
  created_at                  board_replay JSON
                              created_at

users ──── rank_history
             user_id FK
             from_rank
             to_rank
             score_at
             changed_at
```

---

*五子天下 v1.0 | 2026-03-24*
