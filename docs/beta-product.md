# tiktalk Beta 的使用流程与验收

## 第一次打开

从[阿语入口](https://tiktalk.ac/?lang=ar&course=zh)或[阿语界面配英语字幕](https://tiktalk.ac/?lang=ar&course=zh&cc=en)进入。没有学习记录时，从“多少钱？”开始。点击声音按钮试听，进入短片后可以随时做情境练习。问围巾价格时选对中文说法，用户就完成了第一次练习。跳过设置也能走通这一段。

界面语言、所学科目、教学原声和辅助字幕是四个独立选择维度。教学原声由素材决定。分享链接的 `lang` 和 `cc` 只预览相应选项，学习者主动选择后才更新偏好。画面中原有的文字仍会保留。英语课提供例句译文，中文课的 135 段字幕则与视频时间轴对齐。

## 从 GitHub 的产品和技能中采用了什么

| 参考 | 产品决定 | 可复查的行为 |
| --- | --- | --- |
| [Uxcel 的引导技能](https://github.com/Uxcel-Lab/product-skills/blob/main/ux/flows/onboarding/SKILL.md) 与 [Lenny 的激活技能](https://github.com/RefoundAI/lenny-skills/blob/main/skills/user-onboarding-activation/SKILL.md) | 将首个可完成动作放在首页，兴趣和难度按需设置 | 首次试听无需登录或填表。正确作答后才记录进度 |
| [Impeccable](https://github.com/pbakaus/impeccable)、[品牌识别技能](https://github.com/ArnavPuri/designskills/blob/main/skills/brand-identity/SKILL.md)、[Vercel 界面规范](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md) | 保留红色笑脸与小写字标，统一手机图标、课程选择和反馈入口。用市集、咖啡店与上海问路三幅原创插画呈现对话场景 | 阿语切换为右向布局，拼音、数字和乐谱保持正确阅读顺序。键盘可跳过导航，手机可点按换课 |
| [asbplayer](https://github.com/asbplayer/asbplayer) 与 [Media Chrome](https://github.com/muxinc/media-chrome) | 字幕、逐句回听、倍速和练习放在同一播放器 | 切换辅助语言不用重开课程。视频失败仍可听原声片段、做题和切换 |
| [LibreLingo](https://github.com/kantord/LibreLingo/blob/main/docs/courses/challenge.md) 与 [LinguaCafe](https://github.com/simjanos-dev/LinguaCafe/blob/main/manual/Usage%20and%20features.md) | 听、拼句、换场景作答和复习分开。收藏时保留来源 | 英语远程视频尚在加载时，本地例句录音和游戏就可使用。复习时隐藏文字答案 |
| [Anki 的学习记录导入](https://github.com/ankitects/anki/blob/main/docs-site/manual/importing/packaged-decks.mdx) | 通过本地文件迁移学习进度，先预览再合并 | 导入两次不会重复加分。保留目标设备偏好，单项复习日程采用较新的记录。取消导入不写入数据 |

## 学习与推荐

[研究与实验依据](research-learning-design.md)包括 Duolingo 开源研究、arXiv 教育推荐研究与 SSRN 习惯养成实验。Beta 使用可解释的排序规则。权重尚未用真实客户的学习增益做校准。

- 先按学科选内容，再按练习目标、兴趣、难度、首答与个人反馈排序。同为美食兴趣，入门听力优先练“鱼”，日常交流优先练“早饭”。不会用英语教学视频补足中文队列。
- 首页优先给一道到期复习，再接续未完成的内容，随后展示新课。同学科内减少刚答对的内容、连续相同作者和相似主题。新练习、到期复习和已收藏项目各有入口。
- 当天每项首次过关得 10 XP。连续天数、每日目标和隔日独立答对分开。钢琴按两首曲子的实际小节和三种模式计算，共 36 项。经文聆听与祈求不计分。
- 进度保存在当前浏览器。更换设备时，在进度面板导出 JSON 文件，再在新设备预览并导入。没有自动云同步。英语原视频需要外部来源可用。

## Beta 评估口径

首次有效学习暂定为新浏览器第一次打开某课程后 24 小时内首次完成一道有效练习。分开记录首答正确与提示后完成。按入口、界面语言和课程分组，比较激活比例与从首次打开到首个正确回答的中位用时。观察隔日和第七日是否再次练习，以及到期后第一次无提示作答的正确率。每个观察窗只纳入已经经过完整窗口的样本。

以上是待验证的假设。当前版本没有上传跨用户行为数据。页面测试能证明流程可走通，无法给出真实客户的激活率、留存率或学习效果。

## 发版前检查

1. 运行 `node --test tests/*.test.cjs` 检查媒体、内容边界、推荐、复习、奖励和记录迁移。
2. 在测试目录执行 `npm ci --prefix .github/qa --ignore-scripts` 后运行 `NODE_PATH=.github/qa/node_modules node --test tests/*-flows.cjs`。这些测试模拟音视频和网络，使用真实页面脚本与三种语言。发布工作流把依赖装到 runner 的临时目录。
3. 在浏览器检查手机宽度的阿语英文字幕、切换课程、收藏、回答问题、同日重试与首页接续。单独检查公开地址的脚本版本、媒体分段读取和实际播放。
