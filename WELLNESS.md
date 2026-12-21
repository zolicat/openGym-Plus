# openGym+ 中文健康增强版

本文记录早期 iOS 构建。当前安卓发行版请看 [Android 使用与构建说明](ANDROID-WELLNESS.md)。

版本 1.4.7+wellness.1，iOS 构建号 8801，应用标识 `local.opengym.wellness`。这是基于 [openGym 1160bc00](https://github.com/DuarteSantos8/openGym/tree/1160bc003c7f568482331a089dcba18e6a472036) 制作的个人非商业分支。原版和增强版的数据目录独立。

## 在 iPad 上使用

1. 将 `openGym-Wellness-1.4.7-8801-unsigned.ipa` 保存到 iPad 的“文件”。
2. 如已配置 LiveContainer，在 LiveContainer 的 Apps 页面点加号，选择该 IPA。这里使用 LiveContainer 自己的应用列表。官方商店版本和已安装的其他应用无需卸载。
3. 第一次进入选“在此设备上使用”，不需要账号。若要与自建 openGym 服务器配对，可选“连接到我的服务器”。既有用户先导出完整备份，再在增强版的“设置 → 数据与备份”导入。
4. 应用需要 iOS 或 iPadOS 15.5 及以上。这个 IPA 没有签名，无法在未配置签名或容器的设备上直接安装。尚未验证实体设备及容器下的系统授权。若要使用 Apple 健康，请使用具备相应能力的签名和设备。没有权限也能手动记账、训练和记录恢复。

## 首页与日常使用

- **饮食**　点添加早餐、午餐、晚餐或加餐。可搜中文、英文或食品编号，选择生熟状态并输入实际克数。也能按包装的每 100 克千焦或千卡资料添加。昨天有同餐且当天该餐为空时，可点“沿用昨天”复制整餐。编辑新份量不影响昨天的记录。
- **目标与饮水**　“每日目标”可设热量、蛋白质、碳水、脂肪和饮水。留空取消对应目标。水量支持快捷增加与总量修正。周平均值仅计算有餐食的日期。截图使用虚构测试档案，示例数字不是饮食建议。估算会受份量、品牌和烹调方式影响。
- **人体图**　拖动旋转、点选身体部位或使用下拉菜单。模型用于按 15 个部位查找动作。康复动作有中文步骤，力量训练库有离线演示。下方的训练列表仅按肌群列出，不会判断该动作是否适合受伤部位。
- **康复**　选动作加入计划，自设组数、次数、秒数与组间休息。秒数为零时手动计次，计时中离开前台会暂停。保存后可查看完成组数与训练感受。受伤、术后或存在疼痛时，由医生或康复治疗师确认方案。
- **恢复**　按日手动记录疲劳、疼痛、活动角度、睡眠、静息心率和备注。七天图表区分零值和缺失值，疼痛和活动角度按所选部位比较。每个日期有一份日记，可在备注中记录侧别、动作方向。健康平台授权后，设备睡眠、步数和静息心率单独显示在本机。
- **资料库**　导入或导出离线 JSON，支持自定义食物、康复动作和计划。选择文件后先预览再确认，重复内容跳过，标识冲突会中止。随附的 `openGym-Wellness-example.json` 可用来熟悉操作。示例也在源码的 `frontend/src/wellness/example.json`。资料包上限 512 KiB、500 个条目，每份计划最多 40 步。仅处理声明式资料，不执行脚本。
- **可选 AI 教练**　到资料库的教练入口，启用教练模块，选择自备密钥及 OpenAI 兼容接口，在地址下方选“阿里云百炼 · 北京 · Qwen Plus”。输入自己的密钥，测试并选好模型后再启用。支持的模型和收费由服务商决定。可参考[阿里云百炼兼容接口文档](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope)。未使用真实密钥或消费额度做验收。

## 档案与隐私

手动记录和自定义资料随当前档案保存。配对自建服务器时会随档案同步，建议各设备使用同一增强版并在首次合并前备份。完整备份含个人数据，请妥善保管。导入旧备份缺少记录时请选合并，同一天同一条记录的冲突沿用修改时间机制。资料包导出只含自定义食物、动作和计划，请检查其中手写的文字再分享。

## 构建与复核

在 macOS 装有 Xcode、CocoaPods、Node.js 26 的环境中，从解压后的源码根目录执行下列命令。用系统的 `pod` 命令并确认可正常获取依赖。

```sh
cd frontend
npm ci --no-audit --no-fund
npm run typecheck
node node_modules/vitest/vitest.mjs run --maxWorkers=4
npm run check:native-localizations
APP_BUILD=wellness.1 npm run build:mobile
node scripts/check-app-media.mjs dist ios/App/App/public
xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' -derivedDataPath ./build-wellness CODE_SIGNING_ALLOWED=NO build
mkdir -p build-wellness/Payload
cp -R build-wellness/Build/Products/Release-iphoneos/App.app build-wellness/Payload/
(cd build-wellness && zip -qry -X openGym-Wellness-unsigned.ipa Payload)
```

本地界面测试在完成构建后运行。一个终端执行 `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`，再在第二个终端进入 frontend 目录运行以下命令。默认使用 macOS 版 Google Chrome，其他路径可指定 CHROME_PATH。

```sh
npm install --no-save --package-lock=false playwright-core@1.66.1
node scripts/wellness-check.mjs
node scripts/wellness-bench.mjs
```

浏览器测试在隔离档案中录入示例数据，阻止页面访问外部服务，覆盖重载、横竖屏、资料包和训练动画。基准脚本只测 3,650 条餐食数据未发生改动时的序列化与字节统计，不测磁盘、网络和整机响应。

## 来源与更改

- [openGym](https://github.com/DuarteSantos8/openGym) 版本 1.4.7。增强版新增健康界面和数据模型、资料包与测试，调整首页、首次语言选择、同步和恢复保护、教练地址及 iOS 标识。按随附 LICENSE 使用源码。标准清晰度运动素材由 Gym visual 授权，保留未修改的 180 像素版本，限非商业 openGym 分支，请遵守 NOTICE.md 和 catalogue/media/NOTICE.md 的独立许可。
- 康复资料来自 [Open Rehab Exercises](https://github.com/cutemo0953/open-rehab-exercises/tree/e6b73ace2d07836d1a3363f4630214fea64128f1)，© 2026 iRehab / Deno Orthopaedics，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。节选 76 项动作，繁体转简体，重新整理部位与分类，省略依赖具体术后阶段的进阶安排。
- 食物资料由 [USDA FoodData Central](https://fdc.nal.usda.gov/) 的 [CC0 整理集](https://github.com/DavidArthur2/food-nutrition-dataset) 转换，添加中文名称和索引。编号可供核对。没有逐项验证实验室数据。
- [Three.js](https://github.com/mrdoob/three.js) 按 MIT 许可使用，详见 THREE-LICENSE.txt。当前安卓人体模型改编自 Charleeh 的 Écorché，以 CC BY-SA 4.0 共享，详见[署名和修改说明](frontend/public/anatomy/NOTICE.txt)。
