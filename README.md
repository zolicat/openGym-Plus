# openGym+ · 中文安卓增强版

**从一块肌肉找到动作，从一顿饭看懂一天的摄入。** openGym+ 把训练、饮食、康复计时和恢复日记放在同一份本地档案里。第一次打开就能开始记录，无需注册或部署服务器。

[**下载 Android APK**](https://github.com/zolicat/openGym-Plus/releases/download/v1.4.7-20072/openGym-Wellness-1.4.7-20072.apk)  ·  [版本与校验](https://github.com/zolicat/openGym-Plus/releases/tag/v1.4.7-20072)  ·  [使用与构建](ANDROID-WELLNESS.md)  ·  [English](README.en.md)

| 3D 人体图 | 饮食记录 | 康复计时 | 本周观点 |
| :--: | :--: | :--: | :--: |
| <img src="docs/wellness/screenshots/body-front-knee.png" width="208" alt="从人体图选中膝部"> | <img src="docs/wellness/screenshots/food-day.png" width="208" alt="当天营养摄入和饮水量标尺"> | <img src="docs/wellness/screenshots/rehab-clock.png" width="208" alt="股四头肌收缩的分组倒计时"> | <img src="docs/wellness/screenshots/weekly.png" width="208" alt="运动研究的中文摘要和解读"> |

截图来自 Android 模拟器，记录为测试数据。[人体模型署名与改动](frontend/public/anatomy/NOTICE.txt)

## 试试这五件事

- **练一次稳稳起身。** 首页进入「形体训练」，选择「坐下与起身」，按准备、动作、收尾三步观察。试做时如果发现自己需要猛冲，点选对应情况，查看调整提示后回看分解。六项练习均可离线使用，无需摄像头。

- **查一个动作。** 旋转人体图，点选前臂、背阔肌等 21 个肌群，或切换到膝、腕等 15 个部位。按部位筛选力量训练、康复和拉伸动作。动作演示与模型均可离线使用。
- **记一顿饭。** 在 21 类、461 种食物中查找食材，区分生重和熟重，输入实际克数。可对照纤维、维生素、矿物质与有资料的 GI 参考值。另有中国、美国、欧洲和世界卫生组织的膳食参考。
- **跟着自己的计划练。** 从 87 个可编排动作中选择，设定组数、次数、计时与休息。结束后记录疲劳、疼痛或活动度，查看一周变化。人体图用来检索动作，受伤或术后的方案请交由专业人员评估。
- **读懂一篇研究。** 打开「本周观点」，从运动、饮食、健康三个方向读研究，查看局限和日常参考，再用 DOI 或 PubMed 核对原文。

## 安装与迁移

本仓库维护基于 [openGym 1.4.7](https://github.com/DuarteSantos8/openGym/tree/1160bc003c7f568482331a089dcba18e6a472036) 的非官方、非商业分支。当前发布 **Android 1.4.7（20072）**。最低 Android 7.0，支持 ARM64 和 ARMv7，建议保持系统 WebView 最新。

1. 在 [Releases](https://github.com/zolicat/openGym-Plus/releases/latest) 下载以 `.apk` 结尾的文件，安装后选「在此设备上使用」。
2. 已装同签名增强版 20071 的设备可以直接覆盖升级。原版和增强版的应用标识不同，迁移请先导出完整备份，在「设置 → 数据与备份」中导入并核对。
3. 本版关闭了上游 APK 更新器。更新请回到本仓库。自行签名的包无法覆盖这里的签名版。

## 周日的研究简报

「本周观点」内置两期中文精选。点「更新本期」可立即检索，也可以点「开启周日推送」并允许通知。手机按当地时间周日 16:30 起尝试准备，18:00 提醒。系统省电限制可能延迟通知。无网络时可读已保存的往期。

- **选文**　从 [Europe PMC](https://europepmc.org/RestfulWebService) 检索有摘要的论文，优先当周和 Nature、The Lancet 系列，兼顾 BMJ、JAMA、NEJM 等。较早的文献标注「近期回看」。关键词检索可能遗漏研究。
- **可选 AI**　未配置时，联网结果包含文献索引和阅读提示。「AI 设置」可在设备上配置阿里云百炼北京地域密钥，使用 Qwen Plus 解读公开摘要，可能按量收费。AI 有可能误读摘要，重要决定请核对原文。
- **隐私**　周报解读只提交公开论文编号、题名和摘要。周报密钥由 Android Keystore 保护。往期保存在本机，不随健康备份迁移，清除数据或卸载会删除。自建服务器同步和 AI 教练各有独立设置。[安全与反馈](SECURITY.md)

## 开发和许可

从 [Android 构建说明](ANDROID-WELLNESS.md#从源码构建) 开始。改动集中于 [健康界面](frontend/src/wellness) 和 [Android 侧载模块](frontend/android/app/src/sideload)。欢迎提交[问题](https://github.com/zolicat/openGym-Plus/issues)和[改进](CONTRIBUTING.md)。上游部署及其他平台资料见 [openGym 原版说明](UPSTREAM-README.md)。

感谢 Duarte Santos 和 openGym 社区。源代码沿用 [GNU AGPL v3 或更高版本](LICENSE)。模型、康复资料和运动演示分别适用[第三方条款](NOTICE.md)。Gym visual 运动演示仅按上游允许的方式随非商业 openGym 分支原样保留，禁止单独提取或拿来训练 AI，商业使用须另行取得授权。
