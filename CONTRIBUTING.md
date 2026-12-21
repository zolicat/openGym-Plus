# 参与 openGym+

本仓库维护中文安卓增强版。原项目的贡献流程见 [上游指南](UPSTREAM-CONTRIBUTING.md)。这里的 PR 按本项目现有许可接收，无需向本分支签署上游 CLA。

## 提交前

- 在 [Issues](https://github.com/zolicat/openGym-Plus/issues) 确认是否已有相同问题。请提供构建号、安卓版本、可复现步骤和预期结果，使用测试档案，遮住医疗数据和账户信息。漏洞请走[安全报告渠道](SECURITY.md)。
- 每个 PR 解决一个问题，注明影响的平台和验证方法。改动记录、权限或备份时请覆盖旧数据、无权限和中途中断的情况。
- 修改食物、康复或周报内容时，请同时给出原始公开来源、授权和适用条件。保留缺失值，注明食物生熟状态和计量单位。请勿提交完整论文、未授权的动作演示或真实用户记录。

## 运行检查

从根目录进入前端，使用 Node.js 26。

```sh
cd frontend
npm ci --no-audit --no-fund
npm run typecheck
node node_modules/vitest/vitest.mjs run src/wellness --maxWorkers=4
```

发布前请按 [Android 构建说明](ANDROID-WELLNESS.md#从源码构建) 执行全量测试和 APK 校验。请自行准备签名，勿提交密钥、签名库或本地配置。上游 CI 定义保留用于对照和测试。本分支关闭了 GitHub Actions，启用前请先审查镜像、商店发布、CLA 和权限设置。
