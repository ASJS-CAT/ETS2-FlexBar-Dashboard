简体中文 | [English](README.md)

# ETS2 FlexBar Dashboard

把 **FlexBar 变成《欧洲卡车模拟 2》的仪表盘和触摸控制面板**。车速、档位、路线和车辆状态集中显示，灯光、巡航等常用功能也能直接在 Bar 上操作。

货运时查看货物、挂车和交付信息；客运时增加多站点线路、乘客满意度，以及分开的前后、左右 G 力读数。

![FlexBar 客运线路与满意度显示](docs/assets/passenger-dashboard.png)

[下载](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/releases/latest) · [安装指南](docs/QUICKSTART.zh-CN.md) · [按键绑定](docs/CONTROLS.zh-CN.md) · [反馈问题](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/issues)

## 可以显示什么

- **驾驶读数：** 车速、档位、转速条、限速、巡航设定速度、油门和制动指示。
- **燃油信息：** 柴油与尿素的百分比和升数、行程平均油耗、预计续航。余量较低时由白色变为黄色，低于设置阈值时变为红色。
- **导航信息：** 目的地、剩余距离、剩余行驶时间和预计到达时间。
- **货运信息：** 任务详情、发货与收货公司、货物质量、挂车状态和损耗。
- **客运信息：** 线路站点、导航剩余距离、线路总里程、满意度和分方向 G 力。
- **车辆系统：** 油压、油温、水温、电瓶电压、气压和制动温度。
- **状态提醒：** 超速及车辆警告，制动、加注和扣费时的临时信息页。

支持英文和简体中文，提供 RALLY、MINT、AMBER 三种主题，操作方式和信息布局一致。

## 客运任务

接到客运任务后，默认信息轮询会加入**站点页**。所有站名在同一块宽栏内连续滚动，旁边显示当前导航剩余距离和整条线路的计划里程。目的地栏显示当前客运行程段的站名。

右侧按钮区会切换为四栏客运信息：

| 栏目 | 内容 |
| --- | --- |
| 满意度 | 当前乘客平均满意度，以百分比显示 |
| 趋势 | 满意度上升时，三个绿色箭头依次向上点亮；下降时，红色箭头依次向下点亮 |
| 前后 G | 前后方向的加速度；向前为正，向后为负 |
| 左右 G | 侧向加速度；向右为正，向左为负 |

**轻点客运信息区，即可恢复右侧按钮。** 停止操作一个轮询周期后，自动回到客运信息。货运任务保持原有的按钮和轮询内容。

趋势表示平均满意度近期的变化。G 力栏显示加速度读数，游戏内圆形舒适度指示器采用另一套刻度。距离跟随当前导航目标，暂不逐站显示各段道路里程。

## 安装与升级

需要 Windows 10/11 x64、FlexBar 和 Windows 版 ETS2，**推荐使用 FlexDesigner 2.2.5**。客运功能使用 **ETS2 1.62** 提供的遥测数据。

1. 从[同一个 Release](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/releases/latest) 下载 `.flexplugin` 和 `ets2-flexbar.dll`。
2. 在 FlexDesigner 中导入 `.flexplugin`，将 Dashboard 项放到 FlexBar 页面并设为整条宽度，然后应用页面。
3. 完全退出 ETS2。在 Steam 中选择 **ETS2 → 管理 → 浏览本地文件**，将 `ets2-flexbar.dll` 放入 `bin/win_x64/plugins/`；已有同名桥接 DLL 时替换它。
4. 启动 ETS2，出现 SDK 插件提示时允许加载，然后进入驾驶存档。
5. 轻点 FlexBar 上的 ETS2 入口，打开仪表盘。

**升级到客运版时，插件和 DLL 都要更新。** 旧版桥接 DLL 不会发送新增的客运字段。已有设置和游戏内按键绑定可以保留。

安装发布版不需要 Node.js 或编译器。仪表数据和按钮操作通过本机 UDP 端口 `29762`、`29763` 传输。

首次安装可参照[图文安装指南](docs/QUICKSTART.zh-CN.md)，继续完成游戏内按键绑定。

## 触摸操作

| 操作 | 效果 |
| --- | --- |
| 轻点最左侧主题／页码 | 依次切换自动、控制、信息和运动页面 |
| 长按左侧约 900 ms | 重置本次里程与 G 力峰值 |
| 轻点中间信息区 | 切换当前轮询的下一组数据 |
| 长按任务或挂车信息区 | 返回默认车辆信息轮询 |
| 轻点右侧客运信息区 | 临时恢复快捷按钮 |

快捷按钮有三种布局：**固定模式**保留常用排列，**动态模式**随驾驶场景调整，**混合模式**固定部分按钮、其余按场景补充。可在设置里调整优先顺序和隐藏的按钮。

绑定游戏操作时，先在插件设置中开启**绑定模式**，在 ETS2 控制选项中选择 **Flexbar Rally** 设备，再选中游戏功能并轻点对应的 FlexBar 按钮。**NEXT SET** 可切换输入组，全部绑定后关闭绑定模式。完整操作见[按键绑定表](docs/CONTROLS.zh-CN.md)。

## 点阵 LED

![点阵 LED 仪表盘](docs/assets/airport-led-flexbar.png)

可选的**点阵 LED** 使用统一的 5×7 字形。亮点组成文字，暗点保留底板轮廓，边缘清晰、不加光晕；三种主题均可使用。

在插件设置中选择应用范围：

1. **仅速度和档位**
2. **速度档位＋中间数字／文本信息区**
3. **速度档位＋信息区＋按钮区**

过长的名称和读数从右向左滚动，可选连续循环或滚完复位，速度在 **50%～200%** 之间调整。客运站点列表使用连续循环。

燃油页提供**双行大字、单行全显、单行大字滚动**三种布局。车速保留三位暗点阵、不补前导零；档位保留两位字格。中文和特别小的标签沿用普通字体。切换到其他字体时，恢复对应字体的位置和字号。

## 设置

在 FlexDesigner 的插件设置中调整语言、主题、字体、单位、刷新率、轮询时间和快捷按钮。设置界面与盘面可分别选择语言，还可调整警告阈值、转速刻度、燃油布局和临时信息的显示时长。

![FlexBar 实机显示](docs/assets/hardware-demo.png)

## 常见问题

| 情况 | 检查方法 |
| --- | --- |
| 停留在入口封面 | 轻点一次，进入仪表盘 |
| 显示等待 ETS2 | 检查 DLL 路径、游戏 SDK 提示和 `game.log.txt` |
| 没有客运数据 | 同时更新插件和桥接 DLL，重启游戏并加载客运任务 |
| 有数据但按钮无反应 | 检查游戏里的 Flexbar Rally 绑定，完成后关闭绑定模式 |
| 连接反复切换或设置没更新 | 关闭重复运行的插件，再重新进入仪表盘 |
| 平均油耗一直显示计算中 | 行驶至少 0.3 km 后才会开始显示本次平均值 |

插件日志位于 `%APPDATA%/FlexDesigner/data/plugins/com.local.ets2rally/logs/`。[反馈问题](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/issues)时，请附上游戏、插件、FlexDesigner 版本，以及预期效果和 Bar 上的实际显示。

## 开发

仪表通过 Canvas 和 FlexDesigner DirectDraw 绘制，游戏桥接使用 SCS Telemetry 与 Input SDK。

构建需要 Node.js ≥22.20、Windows x64，以及包含“使用 C++ 的桌面开发”组件的 Visual Studio Build Tools。

```powershell
npm ci
npm run build
npm run native:test
npm test
npm run docs
npm run audit:release
npm run plugin:validate
npm run plugin:pack
```

生成的安装包为 `com.local.ets2rally.flexplugin`。构建时保留 `com.local.ets2rally.plugin` 目录名，发布标签与 manifest 版本号一致。

[贡献指南](CONTRIBUTING.md) · [发布检查清单](RELEASE_CHECKLIST.md)

## 许可与鸣谢

个人及非商业用途免费，使用与分发遵循 [PolyForm Noncommercial License 1.0.0](LICENSE)。第三方组件许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

由 **ASJS-CAT** 制作，**OpenAI Codex** 协助开发、调试、测试和文档整理。感谢 SCS Software 提供 Telemetry/Input SDK，ENIAC 提供 FlexDesigner SDK 与 FlexCLI，以及 Canvas 和其他依赖项目的作者。
