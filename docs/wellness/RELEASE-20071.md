# openGym+ 1.4.7 · 20071

首个公开的中文安卓增强版，基于 [openGym 1.4.7](https://github.com/DuarteSantos8/openGym/tree/1160bc003c7f568482331a089dcba18e6a472036)。感谢 Duarte Santos 和原项目贡献者。

**安装**　下载下方 `openGym-Wellness-1.4.7-20071.apk`。Android 7.0 及以上，支持 ARM64 和 ARMv7。安装后选「在此设备上使用」。可覆盖同签名 20070。若从原版迁移，请先导出完整备份并在新应用核对，保留原版直到迁移完成。

## 主要改动

- 离线人体图支持 21 个肌群、15 个身体部位。康复库有 87 项可编排动作，支持分组计时和恢复日记。
- 461 种常见食物、21 个分类、分餐记录和四套膳食参考。支持按份量换算、GI 参考及饮水记录。
- 「本周观点」提供运动、饮食和健康研究。周日 18:00 本地提醒需要手动开启。联网文献检索不需要 API Key。用自己的百炼密钥开启可选的千问解读可能计费。往期保存在本机，卸载或清除数据会删除。
- 改进健康数据权限控制、损坏记录处理、自动备份与恢复冲突提示。

**验证范围**　前端 12,075 项、Android 原生 161 项测试通过。Android 16 ARM64 模拟器验证了覆盖升级、训练记录、饮食、康复、人体图、联网检索、离线读回和通知。定时测试使用模拟器时钟。实际手机后台准点性和真实付费 AI 全流程尚未验证。健康和研究内容仅供参考。

## 校验与源码

- APK SHA-256　`7c1c84fa5e55ae589394a27b1f01572650651c4a1792dd9027f31933d04ebdf6`
- 签名证书 SHA-256　`9eebd8b188007e062db2bbc6d708ec4b087e603e91505230f2eeb81329a34d09`
- [本版源码 ZIP](https://github.com/zolicat/openGym-Plus/archive/refs/tags/v1.4.7-20071.zip) · [对应代码](https://github.com/zolicat/openGym-Plus/tree/v1.4.7-20071) · [构建与签名](https://github.com/zolicat/openGym-Plus/blob/v1.4.7-20071/ANDROID-WELLNESS.md#从源码构建)

应用内的源码入口仍指向原版。请用上方链接获取增强版对应源码。修改日期为 2026-12-21。应用代码适用 [AGPL-3.0-or-later](https://github.com/zolicat/openGym-Plus/blob/v1.4.7-20071/LICENSE)。这是非官方、非商业分支，Gym visual 动作素材、模型等另有[各自的使用条款](https://github.com/zolicat/openGym-Plus/blob/v1.4.7-20071/NOTICE.md)。
