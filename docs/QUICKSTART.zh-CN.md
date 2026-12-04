简体中文 | [English](QUICKSTART.md)

# 安装与首次设置

本指南依次安装 FlexDesigner 插件、ETS2 游戏桥接，并完成按键绑定。开始前请连接 FlexBar，推荐使用 FlexDesigner 2.2.5；客运功能需要 ETS2 1.62 的客运遥测数据。

## 1. 下载两个文件

打开[最新 Release](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/releases/latest)，下载：

- `com.local.ets2rally.flexplugin`：FlexBar 仪表盘插件。
- `ets2-flexbar.dll`：向仪表提供数据、接收按钮操作的游戏桥接。

两个文件应来自同一个版本。**升级到客运版时，这两个文件都要替换。** 旧版桥接无法发送新增客运字段，已有插件设置和游戏内按键绑定可以保留。

## 2. 在 FlexDesigner 中安装仪表盘

通过 FlexDesigner 的插件安装入口导入 `.flexplugin`。在插件库找到 **ETS2 FlexBar Dashboard**，将其中的 Dashboard 项拖到页面上，设为整条宽度，再将页面应用到 FlexBar。

此时 Bar 上会出现 ETS2 入口，完成设置后轻点它即可进入仪表盘。

## 3. 安装游戏桥接

完全退出 ETS2。在 Steam 中右键游戏，选择**管理 → 浏览本地文件**。在打开的游戏目录下创建 `bin/win_x64/plugins`（如不存在），将 `ets2-flexbar.dll` 放进去。升级时先备份，再替换同名文件。

最终路径应为：

```text
<ETS2 安装目录>/bin/win_x64/plugins/ets2-flexbar.dll
```

DLL 放在游戏安装目录中，不是“文档”里的 mod 文件夹，也不是 FlexDesigner 插件目录。

启动 ETS2，出现 SDK 插件提示时允许加载。进入驾驶存档后，轻点 FlexBar 上的 ETS2 入口；游戏连接后，等待画面会变为实时仪表。

## 4. 选择显示风格

在 FlexDesigner 中打开插件设置，选择界面语言、仪表盘语言，以及 RALLY、MINT 或 AMBER 主题，然后保存。

使用**点阵 LED** 时，可选择仅速度／档位、速度／档位加信息区，或再包含按钮文字的三个应用范围。滚动速度和燃油页布局也在同一设置页中调整。

## 5. 绑定游戏按钮

1. 在插件设置中打开**绑定模式**并保存。
2. 进入 **ETS2 → 选项 → 控制**，选择或添加 **Flexbar Rally** 输入设备。
3. 打开游戏按键绑定界面，选中要绑定的功能，再轻点 FlexBar 上的对应按钮。
4. 用 Bar 上的 **NEXT SET** 切换其他输入组。
5. 完成后关闭绑定模式并保存。

保持车辆静止，先试一下灯光或双闪，确认游戏有响应。各按钮及长按操作见[完整绑定表](CONTROLS.zh-CN.md)。

## 6. 使用轮询与客运信息

轻点最左侧主题／页码切换页面，轻点中间信息区切换当前轮询。长按任务或挂车信息区，可回到默认车辆信息轮询。

客运任务期间，默认轮询会加入站点列表、导航剩余距离和线路总里程。右侧显示满意度、升降趋势、前后 G 和左右 G。轻点这块区域恢复按钮，停止操作一个轮询周期后自动回到客运显示。货运任务保持普通视图。

## 遇到问题时

- **一直等待 ETS2：** 检查桥接路径和 SDK 加载提示。游戏启动日志位于“文档”下的 `Euro Truck Simulator 2/game.log.txt`。
- **没有客运字段：** 确认插件和 DLL 都已更新，再重启 ETS2 并加载客运任务。
- **有读数但按钮无反应：** 检查 ETS2 的 Flexbar Rally 设备与绑定，完成后关闭绑定模式。
- **连接状态反复切换：** 关闭重复运行的插件。仪表使用本机 UDP 端口 `29762`、`29763`。

插件日志位于 `%APPDATA%/FlexDesigner/data/plugins/com.local.ets2rally/logs/`。[反馈问题](https://github.com/ASJS-CAT/ETS2-FlexBar-Dashboard/issues)时，请附上游戏、插件和 FlexDesigner 版本。

[返回项目介绍](../README.zh-CN.md)
