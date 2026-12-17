# dsh-jlceda-mcp

一个面向 **DeepSeek Harness (DSH)** 的非官方社区插件：把本机 **嘉立创EDA 专业版桌面编辑器** 内置的 MCP 服务接入 DSH，让智能体能够调用编辑器的工程、原理图、PCB 与制造文件导出命令。

> 本项目不是嘉立创/立创EDA 官方项目，不包含编辑器，也不修改编辑器安装文件。它是一个独立维护的 DSH 配置型 bundle，实际 MCP 能力由你安装的嘉立创EDA 专业版提供。

## 它能做什么

- 按需启动 `lceda-pro.exe --mcp stdio`，并以 MCP 服务器名 `jlceda` 注册到 DSH。
- 暴露编辑器版本实际提供的 MCP 工具（帮助、发现和调用 API；DSH 工具名可能带规范化后缀）。
- 在授权的前提下读取/操作当前已打开的工程，例如查询库与器件、编辑原理图或 PCB、检查 DRC、导出 Gerber/BOM/CPL 等。具体能力取决于编辑器版本与当前打开的文档。
- 自动定位桌面编辑器的安装位置；也支持用环境变量显式指定。

## 环境要求

| 项目 | 要求 |
| --- | --- |
| 操作系统 | Windows 桌面版（`win32`）；不支持在线版编辑器或非 Windows 平台 |
| DSH | `^0.3.0-rc.3`；开发与验证运行时为 `0.3.0-rc.3` |
| Node.js | `>=22.14.0`（DSH 自带受支持的运行时；源码测试使用系统 Node.js） |
| 嘉立创EDA | 已安装 **专业版桌面客户端**；在 `V4.1.128` 上已验证，其他版本请以编辑器内置 MCP 工具的实际输出为准 |
| 网络/账号 | 按编辑器自身要求启动、登录并打开目标工程；本插件不收集或保存你的编辑器账号 |

## 安装与启用

1. 安装并启动嘉立创EDA 专业版，登录后打开要操作的工程。
2. 在编辑器中开启开关 **“嘉立创EDA 专业版 MCP 连接”**。
3. 在 DSH 的插件管理中安装 `dsh-jlceda-mcp`（发布到 npm / DSH 社区目录后可按包名安装）。从源码或本地压缩包安装时，可先执行 `npm pack`，再把生成的 `.tgz` 交给 DSH 插件管理安装。
4. 确认插件已启用，然后新开一个 DSH 会话或等待插件热加载。可以直接对智能体说：“用嘉立创EDA 查一下当前工程，并先读取帮助/API 文档再操作。”

如果编辑器没有打开，或内置 MCP 开关没有开启，工具即使出现也无法操作编辑器。遇到启动失败时先检查编辑器是否运行、开关是否开启，再运行下方的诊断命令。

## 可执行文件定位

bundle 不包含任何写死的个人安装路径。加载时按以下顺序查找 `lceda-pro.exe`：

1. 环境变量 `JLCEDA_PRO_PATH`（显式指定；如果已设置但指向不存在的文件，会直接报错而不会悄悄回退）；
2. Windows 卸载注册表中嘉立创EDA 安装项的 `InstallLocation` / `Inno Setup: App Path`；
3. 标准安装目录（`Program Files`、`Program Files (x86)`、`LocalAppData\Programs` 下的 `嘉立创\lceda-pro`）；
4. `PATH` 中的目录或直接指向 `lceda-pro.exe` 的条目。

手动指定示例（PowerShell，只影响当前会话；设置后重启 DSH）：

```powershell
$env:JLCEDA_PRO_PATH = 'D:\Apps\lceda-pro\lceda-pro.exe'
```

检查定位结果：

```powershell
# 在仓库/包目录内，仅检查可执行文件是否找得到，不启动编辑器或 MCP
node scripts/doctor.mjs
```

npm 全局安装后也可使用包提供的命令 `jlceda-mcp-doctor`。

## 配置摘要

- bundle 入口：`cordis.patch.yml` 中 `id: mcp-jlceda`，使用 DSH 内建的 `@deepseek-ai/dsh-mcp-client`。
- `serverName: jlceda`，传输方式 `stdio`，参数 `--mcp stdio`。
- 单次工具调用超时：`120000` ms；启动失败（`failOnStartupError: true`）会直接显现，便于诊断。
- 本插件自身没有 npm 运行时依赖，不监听端口，不包含遥测；只调用编辑器自带 CLI/MCP。
- 通过 `./discover` 导出 `resolveLcedaExecutable()`，`cordis.patch.yml` 的 `!!js` 表达式与诊断脚本共用同一模块。加载器在 DSH 进程内同步定位该包：优先读取 `DSH_PROFILE_DIR`，并兼容桌面运行时未注入该变量时的活动 profile 目录（`process.cwd()` 或命令行中的 profile 路径）。

## 安全、隐私与使用边界

- **AI 可以修改真实设计。** 调用编辑器 API 可能移动器件、改连线、删对象、自动布线或覆盖导出文件；先在版本控制或备份工程中操作，并复核网表、DRC、Gerbers、BOM、贴装坐标与极性问题。
- 本插件不替你自动备份、不替你保存/关闭编辑器，也不保证 AI 生成的硬件设计正确、可制造或适合你的负载。
- MCP 在本地通过 stdio 与编辑器通信；但工具返回的工程/原理图/PCB 信息和你的指令可能作为上下文发送给你配置的模型服务商。不要处理你不被允许上传的机密设计。
- 本插件不要求你把密码、令牌或 cookie 发给插件作者。登录由编辑器和 DSH 各自完成。
- 内置 MCP 的可用命令会随编辑器升级变化；遇到新版本行为不同，请以其 `help`/`discover` 和官方文档为准，不要绕过编辑器自身的权限、许可或联网限制。
- 请只使用有合法授权的器件库、软件与设计文件；编辑器、嘉立创EDA 名称与商标归其权利人所有。

## 开发与测试

```powershell
npm test                 # node:test：可执行文件发现逻辑与包清单
node scripts/doctor.mjs  # 在本机检查发现逻辑
npm pack --dry-run       # 发布前核对实际打包文件
```

源码结构：

- `cordis.patch.yml`：声明式 bundle，插入 MCP 客户端行并动态解析命令路径。
- `lib/discover.cjs`：纯 Node 内置模块实现的安装探测；不执行网络请求或任意 shell 字符串，注册表只通过 `reg.exe query` 读取卸载信息。
- `scripts/doctor.mjs`：只读诊断脚本。
- `locale/{zh,en}.json` 与 `icon.svg`：DSH 插件管理展示资源；图标为本项目原创矢量图，按 MIT 许可提供。README 同时作为插件详情回退文档。
- `test/`：不随 npm 包发布的自动化测试。

## 许可证

MIT，见 [LICENSE](LICENSE)。

## 反馈与贡献

问题、兼容性报告与改进建议请使用 [GitHub Issues](https://github.com/Mando-Grogu/dsh-jlceda-mcp/issues)。报告问题时请附上编辑器版本、DSH 版本和诊断输出；请先移除其中的个人信息及工程机密。

---

**English summary:** An unofficial community DeepSeek Harness bundle for the Windows JLCEDA Pro desktop editor. It discovers a local `lceda-pro.exe`, launches its built-in `--mcp stdio` server as `jlceda`, and exposes the editor's MCP tools to the agent. It ships no editor, has no runtime dependencies, and performs no network or telemetry of its own. Enable the editor's MCP switch and sign in first. AI-driven edits are powerful: keep backups and verify every schematic, PCB, and manufacturing output.
