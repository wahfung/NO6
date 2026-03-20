# 此地无银三百两 (Stick Survivor)

这是一个基于 HTML5 Canvas 和原生 JavaScript 开发的 Rogue-like 火柴人生存游戏。

## 游戏核心机制
- **火柴人主角**：玩家控制火柴人，在无限的地图上移动。
- **自动战斗**：武器自动攻击附近的敌人。
- **敌人生成**：敌人像潮水般不断涌来，随着时间推移变得更强。
- **升级系统**：通过收集经验胶囊升级，在三种随机能力中选择一种。
- **Boss战**：随着时间推移，会出现强大的 Boss。

## 技术架构
- **ECS (Lite)**：使用简化的实体-组件-系统架构。
  - `Game.js`：核心循环。
  - `Entities`：Player, Enemy, Projectile (数据+基础逻辑)。
  - `Systems`：SpawnerSystem, CombatSystem (业务逻辑)。
- **数据驱动**：所有的平衡性参数（敌人属性、武器数据、升级选项）都存储在 `data/game_config.json` 中，方便调整。
- **模块化联动**：武器系统支持 "Linkage" 设计，可以动态修改武器属性。

## 运行方式 (Vite)
1. 确保安装了 Node.js。
2. 在 `1226` 目录下运行 `npm install` 安装依赖。
3. 运行 `npm run dev` 启动本地开发服务器。
4. 按住 `Ctrl` (Windows) 或 `Cmd` (Mac) 点击终端显示的链接（如 `http://localhost:5173`）打开游戏。

## 开发日志
- 完成了核心引擎搭建。
- 实现了玩家移动、敌人AI、战斗系统。
- 实现了升级UI和 Roguelike 三选一机制。
- 实现了模块化武器系统（投射物 + 环绕物）。
