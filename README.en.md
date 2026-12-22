# openGym+ for Android

[简体中文](README.md) · [Signed APK](https://github.com/zolicat/openGym-Plus/releases/download/v1.4.7-20072/openGym-Wellness-1.4.7-20072.apk) · [Release notes](https://github.com/zolicat/openGym-Plus/releases/tag/v1.4.7-20072) · [Build instructions](ANDROID-WELLNESS.md#从源码构建)

An unofficial, non-commercial fork of [openGym 1.4.7](https://github.com/DuarteSantos8/openGym/tree/1160bc003c7f568482331a089dcba18e6a472036). The additions are primarily in Simplified Chinese. Training logs, food lookup, timers and the anatomy viewer work offline without an account.

| Anatomy | Nutrition | Rehab timer | Weekly research |
| --- | --- | --- | --- |
| <img src="docs/wellness/screenshots/body-front-knee.png" width="200" alt="Knee selection"> | <img src="docs/wellness/screenshots/food-day.png" width="200" alt="Daily food and water intake"> | <img src="docs/wellness/screenshots/rehab-clock.png" width="200" alt="Paused exercise timer"> | <img src="docs/wellness/screenshots/weekly.png" width="200" alt="Research digest"> |

The screenshots use simulated records. [Anatomical model credits](frontend/public/anatomy/NOTICE.txt)

Choose from 21 muscle groups or 15 body regions to find movements. Build a timed routine from 87 rehabilitation exercises and track your recovery. The food catalogue covers 461 foods in 21 groups. The viewer and research digests are educational tools. Consult a qualified professional about injuries and treatment.

**Posture practice** includes six offline lessons, each with a three-step demonstration and two self-check prompts. Select what you notice to see a suggested adjustment. No camera access or automatic assessment is involved.

**Weekly research** searches Europe PMC for exercise, nutrition and health papers. Opt in to receive a local reminder on Sundays at 18:00. Device power settings can delay delivery. Without an API key, live updates show references and reading tips. Optional Chinese analysis uses Qwen Plus with your own Alibaba Cloud Model Studio key for Beijing and may incur fees. The digest sends only public article IDs, titles and abstracts to the model. Check the original paper before acting on a summary. Saved issues are device-local and are lost on uninstall.

**Installation** requires Android 7 or newer on ARM64 or ARMv7. The app ID is `local.opengym.wellness`. Export a backup before switching from upstream. Build 20071 with the same signature can be updated in place. Updates are published here on GitHub.

**Licensing** follows [AGPL-3.0-or-later](LICENSE) for the application code. The [third-party notices](NOTICE.md) cover the separate rights in exercise media, anatomy and rehabilitation materials. Gym visual exercise media may remain unmodified in a non-commercial fork of openGym with the original notices. Separate reuse or commercial distribution requires independent permission. The upstream app store exception does not extend to this fork.
