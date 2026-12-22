# openGym+ 安卓增强版

**1.4.7 · 构建 20072**　应用标识 `local.opengym.wellness`。可直接覆盖安装 20071，保留原有记录。

[GitHub 发行页](https://github.com/zolicat/openGym-Plus/releases/tag/v1.4.7-20072) 提供安卓安装包和对应源码。应用内源码入口仍指向上游。请从发行页下载增强版并核验签名，同一目录下可运行 `shasum -a 256 -c SHA256-Android.txt` 核对 GitHub 安装包。

## 20072 更新

首页点「形体训练」，或从「健康 → 形体」进入。依次练习工位坐姿、坐姿展胸、坐下与起身、扶椅浅蹲、靠墙推撑和扶椅提踵。每项有三步示意和两个自查问题，点选具体情况后可查看提示并回放。进度只统计本次练习。课程用于日常练习，不使用摄像头，也不做体态诊断。

## 20071 更新

### 本周观点

- 从首页「本周观点」或「健康 → 观点」进入。附 12 月 13 日和 20 日两期中文编辑精选，每期包含运动、饮食、健康三个方向。每篇可查看期刊、日期、研究类型、结果与局限、日常参考、原始题名和 DOI。
- 点「开启周日推送」并允许系统通知。按设备所在地时间周日 16:30 起准备，18:00 发布。当系统提供「准时提醒设置」时可授权。省电限制、停机、系统强行停止应用、未联网或后台受限可能导致延迟。通知权限关闭时仍可在应用内查看往期。可发送测试通知确认设置。
- 联网检索来自 [Europe PMC](https://europepmc.org/RestfulWebService) 的 MED 文献，先看当周，再从近八周内补充并标注近期回看。按期刊、主题、日期、研究设计和 DOI 筛选。优先检索 Nature、柳叶刀系列，并参考 BMJ、JAMA、NEJM 等。受文献收录延迟和筛选词限制，并非穷尽所有研究。无合适新论文的主题留空。
- 「AI 设置 → 配置百炼密钥」启用千问 Qwen Plus 中文解读，使用阿里云百炼北京地域 API Key，收费取决于服务商。静态内置精选不需要密钥。未配置或 AI 服务失败时，联网版保留论文索引与通用阅读提示，不会标记成 AI 解读。配置后点「更新本期」补充本期解读。AI 侧只收到公开论文编号、题名和摘要。引用信息直接来自数据库，模型无法改写 DOI。摘要信息有限，尤其要核对亚组结果、研究设计和真实人群，不能替代医疗建议。
- 周报和加密密钥存在本机，不进健康备份或账户同步。关闭订阅不会清空往期，清除应用数据或卸载则会丢失本机存档。只有本人开启订阅或手动更新时才发起周报联网请求。
- 修复备份损坏导致首页报错、单独写入饮食康复等记录未及时触发已开启的自动备份、同键异值恢复冲突未提示、健康数据授权过滤不完整、人体图选中部位后图层不一致等问题。保留 20070 的食物图鉴、指南、训练、计时和人体图。

## 20070 更新

- 打开「健康 → 饮食 → 食物图鉴」，用分类菜单或直接输入「坚果」「全谷物」「籽类」。共 461 种食物、21 个分类，沿用原食物编号、营养值、GI 资料和记餐数据格式。查看详情和取消不写入餐次。
- 「坚果」14 项，包含花生和坚果酱。「籽类」7 项，包括芝麻酱。两类详情默认每 100 克供比较，选择 10、15、20 或 30 克可按小份快速换算，实际食用量还可手填。
- 「全谷物」16 项，包括全麦、燕麦、糙米、藜麦、全粒玉米粉和热风爆米花等。按食物原始描述核对，精磨珍珠大麦、单独燕麦麸、甜玉米和配料不详的混合主食留在「其他谷薯」。不同做法和生熟重量分别记录。
- [中国营养学会膳食宝塔](https://dg.cnsoc.org/article/04/RMAbPdrjQ6CGWTwmo62hQg.html)给出一般成人参考量。花生和葵花子均计入坚果，平均每天约 10 克为合计量。全谷物与杂豆每天合计 50–150 克。混合酱料还要看实际配料占比。分类方便查找，不作过敏原识别或个人处方。
- 谷物分类另参考 [USDA 食品采购指南附录 E](https://foodbuyingguide.fns.usda.gov/Appendix/ResourceAppendixE)、[全谷物委员会定义](https://wholegrainscouncil.org/definition-of-a-whole-grain/)和[玉米分类](https://wholegrainscouncil.org/grain/corn/)。分组和优先级由应用整理。

## 20069 更新

- 打开「健康 → 饮食 → 食物图鉴」，可以按中文、英文、FDC 编号、19 个食物类别、日常选择建议和 GI 分档筛选。白肉含禽肉，鱼虾水产单列。查看后返回保留筛选，点「清空筛选」恢复全部。分餐记录、饮食指南的记餐入口也能查看食物特点。
- 461 种内置食物沿用原食品编号和生熟状态。每 100 克基础数据包括热量、蛋白质、碳水、脂肪，另接入 27 项成分字段，包括膳食纤维、总糖、钠、饱和脂肪、11 项维生素、6 种矿物质及水分、咖啡因等。点「维生素、矿物质与其他成分」展开。食物间可用字段有差异，空值不按零处理。查看不会自动记餐。
- 一般健康成人同类选择建议分为优先选、适量、少选、不建议。根据食物类别、加工和配料等编写提示，供比较同类食物。15 个「不建议」条目为酒类和含糖饮品，提示不建议日常饮用。自建食物只使用自己录入的数值。
- 60 种食物有同类 GI 数值，31 种只有分档。GI 以葡萄糖为 100，使用中国标准的边界。低 GI ≤55，中 GI 大于 55 且不超过 70，高 GI >70。肉蛋油等可利用碳水很少的食物可显示「不适用」，无可靠匹配的显示「暂无匹配数据」。分档筛选不将二者当成低 GI。
- 数据和界面均可离线使用。沿用已有每日目标、四套指南及健康数据结构。应用只在确认记入对应餐次后保存原有基础营养项。新增微量营养素供单份查阅，不做个人缺乏诊断。

### 数据与口径

- 食物成分来自 [USDA FoodData Central](https://fdc.nal.usda.gov/download-datasets/)，使用 [DavidArthur2 的 CC0 整理表](https://github.com/DavidArthur2/food-nutrition-dataset) 对应的同一份 foods.csv。Git 对象为 `53da612a4da20ee0b156f79d412e78fd4f648923`。数据含 SR Legacy、FNDDS 与 Foundation Foods。每个条目可用 FDC 编号核对。标签每日参考值取自 [美国 FDA](https://www.fda.gov/food/nutrition-facts-label/daily-value-nutrition-and-supplement-facts-labels)，只用于从有记录且单位一致的维生素中选择占比最高的两项，未宣称达到富含标准。
- GI 资料取自 [国际 GI 表 2008 表 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC2584181/#T1)、[悉尼大学 GI 数据库](https://glycemicindex.com/gi-search/)、[西瓜的 2021 年更新](https://glycemicindex.com/2021/11/watermelon/)、[WS/T 601—2018 附录 A](https://wsbz.nhc.gov.cn/wsbzw/upload/StandardLibrary/7a303bec36524ac683fc5876a2df02ed.pdf#page=7)和[国家卫健委食养指南 2023 表 1.1](https://www.nhc.gov.cn/sps/c100088/202301/f01895a06c5349ef999f25da833c166d/files/1732844468278_20318.pdf#page=15)。仅引用食物试验数据或同类分档，未套用特殊人群的饮食方案。分档参照 [WS/T 652—2019](https://www.nhc.gov.cn/fzs/c100048/201906/ae057c7a93744972bd7722077c91ca34/files/1733125684903_75354.pdf#page=7)。实际血糖反应受品种、加工、成熟度和进食量等影响。
- 日常优先级是应用参考[中国居民膳食指南](https://dg.cnsoc.org/article/04/x8zaxCk7QQ2wXw9UnNXJ_A.html)、[WHO 健康饮食](https://www.who.int/zh/news-room/fact-sheets/detail/healthy-diet)、[WHO 酒精资料](https://www.who.int/zh/news-room/fact-sheets/detail/alcohol)和 [WCRF 红肉与加工肉建议](https://www.wcrf.org/research-policy/evidence-for-our-recommendations/limit-red-processed-meat/)整理的编辑建议，未获得上述机构逐项认证。优先级不按 GI 或热量单独判定。

## 20068 更新

- 在「健康 → 饮食 → 营养摄入 → 饮食指南」切换中国、美国、欧盟或 WHO。首次使用默认中国。切换时保留当前栏目，方便比较。应用在设备本地保存上次选择，存储不可用时仍能切换。
- 四套指南均可离线查看。三餐搭配是应用提供的示例，点「记录」后选择实际吃过的食物和分量。浏览和切换不会更改营养、饮水目标或已有记录。
- 仅供一般健康成人参考。疾病、孕期、哺乳期和专业训练等情形需单独评估。

### 四套参考资料

- 中国以[中国居民平衡膳食宝塔（2022）](https://dg.cnsoc.org/article/04/RMAbPdrjQ6CGWTwmo62hQg.html)为基础。谷类按生重对照，喝水量按直接饮水计算。[饮水建议](https://wjw.hubei.gov.cn/bmdt/jkhb/spyy/202205/t20220520_4135831.shtml)适用于温和气候、低活动量条件。
- 美国采用[《美国膳食指南 2025–2030》](https://cdn.realfood.gov/DGA_508.pdf)，按[官方每日份量表](https://cdn.realfood.gov/Daily%20Serving%20Sizes.pdf#page=2)展示 2,000 千卡示例。添加糖按每餐列出，钠按每日列出。
- 欧盟采用[欧洲食品安全局 EFSA 的成人营养参考值](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)，并列出[钠](https://www.efsa.europa.eu/en/press/news/updating-drvs-job-done-after-10-years-and-34-nutrients)和[糖](https://www.efsa.europa.eu/en/news/added-and-free-sugars-should-be-low-possible)的不同口径。总水含食物和饮品。各国食物指南有差异，三餐仅以[爱尔兰卫生服务署 HSE](https://www2.hse.ie/living-well/healthy-eating/how-to-eat-well/)为例。
- 国际采用[世界卫生组织《健康饮食》（2026）](https://www.who.int/zh/news-room/fact-sheets/detail/healthy-diet)。蔬果合计，天然膳食纤维另列，游离糖包括果汁、蜂蜜中的糖。

## 20067 更新

- 健康 → 饮食 → 营养摄入 → 饮食指南。可查看三餐搭配、每日分量和油盐饮水。点某一餐的「记录」会打开选食物页面。示例不会直接保存，选择食物并确认份量后才会记入当前日期对应餐次。
- 面向一般健康成年人。食物分量是日均参考，适用于能量需要约 1,600–2,400 千卡的人群。直接饮水量的示例适用于气候温和、活动量较低的情况。运动出汗或高温时需按实际情况调整。
- 指南只供查阅，不自动设置个人目标，不按不完整记录打分。涉及疾病、特殊生理阶段或专业训练时，请使用相应的个体化方案。
- 依据中国营养学会《中国居民膳食指南（2022）》的[食物多样](https://dg.cnsoc.org/article/04/K7tlcs-UQh67DBC5XY1Jqw.html)、[平衡膳食宝塔](https://dg.cnsoc.org/article/04/RMAbPdrjQ6CGWTwmo62hQg.html)、[油盐糖](https://dg.cnsoc.org/article/04/ApX3_ozGTmSoqQaFFh5z_Q.html)和[饮水建议](https://dg.cnsoc.org/article/04/wDCyy7cWSJCN6pwKHOo5Dw.html)。三餐示例为应用内搭配示意。应用读取本地内容，使用指南无需联网。

## 20066 更新

- 首页 → 人体图 → 肌群 → 点前臂 → 查看动作。可从训练、拉伸或可编排的康复动作中选择。切到「身体部位」可单独选手、腕和肘。两侧同名肌群一起高亮。
- 修复旧版手臂外展导致的变宽，重建手、腕、肘和躯干外表面。保留暖骨白和深色两套主题，使用哑光材质。亮橙选区在手腕前停止。
- 沿用 Écorché 模型授权，依据原始结构拟合训练用表面，肌群标签用于检索动作。三维数据本地打包。选区边界经过简化，不能用于医学判断。
- 在 frontend 目录运行 `python3 scripts/build-anatomy.py /path/to/ecorche.glb` 可从指定版本的 GLB 重建模型。来源和许可见 public/anatomy/NOTICE.txt。打包随附本版投影标注点。

## 20065 更新

- 21 个肌群均有可编排动作。保留原库 76 项，新增 11 项，共 87 项。来源链接在「康复 → 动作库 → 动作说明」，主动点链接时才打开资料。训练与浏览无需联网。
- 首页 → 人体图 → 选肌群 → 查看动作 → 康复与拉伸 → 展开动作 → 安排此动作。按个人需要修改组数、次数、计时与休息。可保存为计划或仅练一次。从这里直接编排时，日期回到今天。
- 从康复库可以按肌群中文名搜索。计划动作与演示数量分开列出。演示来自原动作库，无须为观看演示先创建计划。
- 计时结束或暂停会先核对实际已过时间。修正热量读数、空白日期的恢复趋势及大资料包导出。优化训练动作索引和模型切换。保留浅色与深色主题。
- 动作资料用于检索与记录。出现疼痛请停止，受伤或术后请先让康复专业人员确认动作与强度。

## 使用说明

- 首页用本地时间和全天刻度显示训练安排。保留原来的训练计划和快捷入口。
- 首页 → 人体图，点击肌群或用下拉框选择。窄屏点「查看动作 ↓」，宽屏看右栏，切换「力量训练」和「康复与拉伸」。手机可点「返回模型 ↑」继续选肌群。左右拖动可旋转，点击 1× 放大至 1.8 倍，放大后可上下拖动。「身体部位」保留膝部、手腕等 15 个入口。
- 21 个肌群都有训练与康复、拉伸或活动度演示，全部 21 个都有可编排的康复库动作。人体图为动作筛选示意，请勿据此判断伤病。
- 饮食页改用热量、营养素和饮水标尺，按键一次记录 150、250 或 500 ml。康复计时提供组数、动作、阶段、秒数和暂停状态。
- 默认暖骨白与铁锈橙，保留明确选过的深色和跟随系统。保留旧版自选强调色。在首页右上角设置 → 外观与首页 → 主题，可以切换浅色和深色。

## 离线模型

- [Écorché](https://github.com/Charleeh/ecorche) 由 Charleeh 基于 BodyParts3D 和 Z-Anatomy 制作。模型、结构映射及派生资产遵循 CC BY-SA 4.0，详见 frontend/public/anatomy/NOTICE.txt 与 LICENSES。应用内「模型来源」可查署名。
- 为触控减面、分组、着色，调整手臂，简化头部轮廓，隐藏部分覆盖组织以显示腹部及腰背肌群。内置 atlas.bin，构建及使用不需要在线获取模型。只在重新生成模型时，从 NOTICE 指定版本取得 ecorche.glb，使用 numpy 2.4.6、scipy 1.18.1、fast-simplification 0.2.0，在 frontend 下运行 `python3 scripts/build-anatomy.py /path/to/ecorche.glb`。如改变模型轮廓，请同时核对 atlas-anchors.json 的引线位置和命中测试。

已安装 20062 至 20071 时，直接打开同名应用的新版 APK 覆盖安装即可。不要先卸载旧版。模拟器里的测试记录不包含在安装包中。

## 20062 更新

- 首页突出今日训练、四个健康入口和周历。单次训练使用内置运动主图，分开安排的多次训练仍可分别打开。
- 饮食页用热量环、三项营养进度与分餐明细展示当天记录，保留饮水快捷操作。
- 康复计时器显示环形进度，训练、休息和暂停状态分别显示。恢复日记按指标分组。
- 人体图增加定位网格，切换部位后优先列出相关动作。健康页面不显示会遮挡动作的节日动画。

已安装 20061 时，直接打开同名应用的新版 APK 覆盖安装即可。不要先卸载旧版。模拟器里的测试记录不包含在安装包中。

## 20061 更新

安卓系统返回键优先交给当前最上层的健康弹窗。康复训练中按返回会暂停并询问是否退出，再按一次返回可保留进度。饮食和恢复编辑时按返回会关闭当前弹窗并放弃未提交的输入。已有记录不会因此被改写。

## 安装与升级

1. 将 `openGym-Wellness-1.4.7-20072.apk` 复制到 Android 手机或平板。从系统文件管理器点开 APK。系统若要求授权，只为本次使用的文件管理器开启安装权限，装好后可关闭。
2. 桌面打开 **openGym+**，选「在此设备上使用」。使用首页「饮食」「康复」「恢复」「人体图」四个快捷键可记录饮食、饮水、康复计划、恢复日记，也能在人体图选部位查动作。动作演示已内置。可选的服务器同步和 AI 教练沿用原有设置流程。
3. 增强版与原版分开保存数据。若需迁移，请先从旧设备或旧版导出完整备份，在新应用「设置 → 数据与备份」中导入并核对。资料库的示例 JSON 只含示例资料。自建服务器配对前也建议先备份。
4. 后续用同一签名、更新构建号的增强版 APK 覆盖升级。安装冲突时先备份，避免卸载导致数据丢失。本版关闭原版 APK 更新器。签名私钥不在源码包中。

## 兼容性与核对

- APK 面向 ARM64 和 ARMv7，最低系统声明为 Android 7.0（API 24），目标 API 36。建议使用可更新系统 WebView 的设备。旧版 WebView 和部分设备的 3D 加速兼容性需要实机确认。
- Health Connect、相机扫码、通知、定位提醒等功能依赖设备支持与用户授权。未包含配套 Wear OS 安装包。原版手表端与独立签名版的配对不在本次交付范围。和原版同时安装时，系统打开共享链接可能让你选择应用。
- 在 Mac 上从安装包目录执行 `shasum -a 256 -c SHA256-Android.txt` 核对文件。完整改动、来源和素材许可见源码内的 `WELLNESS.md`、`LICENSE` 和 `catalogue/media/NOTICE.md`。手机截图使用虚构档案。
- 本次安卓改动包括 `frontend/android/app/build.gradle`、`res/values/strings.xml`、侧载版的清单和 `FlavorPlugins.java`、`frontend/capacitor.config.json`、`src/components/Animations.jsx`、`src/lib/{channel,activities,health-read}.js` 及对应测试、`frontend/scripts/verify-wellness-apk.py` 和本说明。

## 从源码构建

使用 Node.js 26、JDK 21、Python 3、Android SDK Platform 36 和 Build Tools 35.0.0。设置好 `ANDROID_HOME` 和 `JAVA_HOME`。从解压的源码根目录执行以下命令。

```sh
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/35.0.0:$PATH"
cd frontend
npm ci --no-audit --no-fund
node node_modules/vitest/vitest.mjs run --maxWorkers=4
npm run check:native-localizations
APP_BUILD=wellness.1 VITE_MOBILE=1 npx vite build
node scripts/check-season-clock.mjs dist
node ../scripts/catalogue/stage-media.mjs dist
npx cap sync android
node scripts/check-app-media.mjs dist android/app/src/main/assets/public
cd android
./gradlew :app:assembleSideloadRelease :app:testSideloadReleaseUnitTest --max-workers=6 --console=plain
```

以下示例在同一个终端继续，用自己的 Android 签名库生成独立 APK。请预先设置 `KEYSTORE` 和 `KEY_ALIAS`，通过签名工具交互输入口令。自行签名的版本无法覆盖另一签名的安装。

```sh
zipalign -P 16 4 app/build/outputs/apk/sideload/release/app-sideload-release-unsigned.apk aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --out openGym-Wellness.apk aligned.apk
python3 ../scripts/verify-wellness-apk.py openGym-Wellness.apk
```

核验脚本会对照当前工作区的 Android 资源，请在构建完成后、清理构建目录前运行。使用其他构建号或更新动作库时需要同步调整核验预期。
