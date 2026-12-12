# McMaster 选课与毕业规划助手

[English](README.md)

供麦克马斯特大学学生在本机规划课程的浏览器扩展。先选进入专业的学年和专业，查看毕业要求，再按实际授课学期排课。正式毕业审核和选课在 Mosaic 办理。

## 打开规划器

在 Microsoft Edge 地址栏打开 `edge://extensions`，开启 **开发人员模式**，点 **加载解压缩的扩展**，选中含 `manifest.json` 的文件夹。使用源码时选 [extension](extension/) 文件夹，使用 ZIP 时先解压。点击工具栏的扩展图标打开。升级原有安装时，将文件更新到原目录，再点 **重新加载**。 [Edge 安装说明](https://learn.microsoft.com/zh-cn/microsoft-edge/extensions/getting-started/extension-sideloading)

首次打开会自动弹出使用指南，**默认英语**，不预选专业。指南和主界面都能切换 English、简体中文、Français，浏览器会记住上一次选择。勾选 **以后不再自动显示** 可关闭自动弹窗。点 **使用指南 / Guide** 可随时重开，取消勾选即可恢复自动弹出。

指南和主界面都有 **立即同步 / Sync now**。打开时自动查询注册处的学期日期，选定入系年份和专业后查对应校历。下次打开会再次核对上次的选择。正式专业名和学校条文保留原文。

[英文指南截图](guide-en.png) · [简体中文指南截图](guide-zh-CN.png) · [法语指南截图](guide-fr.png)

## 选择进入专业的学年

1. 填入正式进入该专业的学年**起始年份**。例如 2026 年秋季进入专业，选 **2026**，查询 **2026–2027 学年**校历。
2. 搜索专业名称，需要时加上分流、方向或学位名称。选中准确的条目，应用毕业要求，再核对页面显示的专业、适用学年、校方来源和备注。
3. 如果大一直接录入这个专业，就用入读该专业的年份。如果先读 Level I 大类，之后才进入有正式名称的 Level II 专业，就用进入后者的年份。例如 2025 年 9 月读大一大类、2026 年 9 月进入二年级专业，对应的专业毕业条件从 2026–2027 校历查起。

理学院说明，毕业要求一般按进入该专业时生效的校历，后续明确适用的修订也要考虑。不同学院、转学或转专业的具体处理，请用自己的 Mosaic 学位审核报告或学院决定核对。研究生还应查看研究生院和本专业的要求。 [理学院毕业规定](https://undergraduate.science.mcmaster.ca/graduation-information/) · [Level II 分流说明](https://registrar.mcmaster.ca/build-degree/level-ii/) · [本科校历](https://registrar.mcmaster.ca/undergraduate-calendar-overview/) · [研究生专业目录](https://gs.mcmaster.ca/programs/)

### 看懂要求与进度

逐项核对目标学分、已修课程和剩余选项。**One of** 指在给定的课程中选一项，**6 units from** 指从指定清单累计修满 6 个学分。可将计划中的预计进度与已取得的正式学分对照。打开课程的 **Credit options / 学分用途** 可查看要求组、替代方案和适用条件。

如果该学年的正式要求尚未发布，或规则需要人工判断，可用已核对的校历或学位审核报告录入并注明日期。按专业记录导师或学院批准、论文答辩、实习、考试、转学分等。带正式课号的事项和对应课程只计同一笔学分。零学分事项也可能是毕业的必要条件。

## 选择实际授课学期

进入专业的年份决定查询哪版毕业规则；授课学期决定查看哪期班次、名额和当期选课条件。例如 2027 年 7 月上课，可能属于 **Summer 2027**，也可能是一门横跨整个 **Spring/Summer 2027** 的课；如果你在 7 月安排同年 9 月开课的课表，应选 **Fall 2027**。学校分别公布授课日期和开放注册的时间。 [校历日期与选课时间](https://registrar.mcmaster.ca/dates-and-deadlines/) · [校方开课查询](https://registrar.mcmaster.ca/build-degree/class-search/)

1. 选择实际就读的学期，核对各班次的授课日期。在公开 **MyTimetable** 访客页选同一学期，生成课表后打开 **Course Legend**。
2. 从同一个标签页打开扩展，在课表导入区读取访客页当前显示的组合。核对绑定的 lecture、tutorial 和 lab 后保存。可切换到其他组合后再次读取，也可手动录入校方确认过的班次。学校更新课表后，应重新导入。
3. 依次查看必修、要求组内的限选及其他课程，并阅读每门课的资格说明。有些后续课程以先前计划的课程能顺利修完为条件。修改前一学期的选择后，再看后一学期的状态。正式名额、许可、保留名额和注册结果以 Mosaic 为准。

一个班次组合应包含全部教学活动。把讲课、辅导课、实验课的时间都录入才能检查重叠；标为 **TBA** 的时间仍待核对。A/B 跨学期课程要完成整个序列，才获得该课程的完整学分。 [MyTimetable 指南](https://registrar.mcmaster.ca/build-degree/mytimetable/) · [A/B 跨学期课程](https://registrar.mcmaster.ca/build-degree/multi-term/)

## 手动录入示例

以下仅是输入格式。请使用本人专业和该学期真实的课程清单、班次时间及学分数值。

| 字段 | 示例 |
| --- | --- |
| 毕业总学分审核 | `Degree total \| Required \| 120 \| ANY \| audit` |
| 限学科及年级的选修 | `Upper-level electives \| Elective \| 6 \| SUBJECTS:LINGUIST; LEVEL:4; EXCEPT: LINGUIST 4Y06` |
| 课程实际学分 | `SGS 101 \| 0` |
| 非课程毕业事项 | `Thesis defence \| thesis \| pending` |
| 没有课号的正式认定学分 | `Approved external credit \| transfer \| approved \| 3` |
| 班次组合 | `EXAMPLE 2A03 \| C01+T01 \| Mon 10:30-11:20; Fri 09:30-10:20 \| open` |

录入审核报告的**剩余要求**时填剩余学分。总量审核或上限则填完整目标或完整上限。研究生课、零学分课及其他例外以学校确认的实际学分录入。

## 自动查找的范围

0.6.0 版优先读取校方公开专业网页。网页返回空白或无法访问时，尝试改读同学年的本科校历 PDF，用 SHA-256 核对是否与已建立索引的版本相同。若文件有变动，会尝试重新提取并提示复核。断网时明确标出同年本地资料。尚无适用校历时，不会拿其他年份的要求代替。

展开 **需人工核对的条件** 和校方原文，对照提取结果。提示数量按类别汇总，具体例外可能更多。部分规则确认后才参与计算，**进度卡上方显示当前生效的学年**。刷新不会改写已保存的计划。研究生目录可提供具体学位的培养类型。无法核对适用校历的情况下，这些信息仅供参考，不会自动认定学分。

下表统计本地本科校历索引，包含分流、入门大类和辅修等条目。同一个专业会在不同学年重复出现。一项规则可能只是某个学分上限，有明确课号也可能还缺少整条分流的要求。详见[索引说明与重建步骤](tools/README.md)。

| 入系校历 | 目录条目 | 有至少一项草稿规则 | 有具体课程要求 |
| --- | ---: | ---: | ---: |
| [2024–25](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf) | 314 | 272 | 241 |
| [2025–26](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf) | 322 | 283 | 266 |
| [2026–27](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf) | 334 | 294 | 280 |

请对照原文检查选修、成绩、实习、例外及非课程事项。辅修总学分需要单独核对。学校 PDF 是供学业咨询使用的版本，最新修订见[注册处](https://registrar.mcmaster.ca/undergraduate-calendar-overview/)。

### 公开数据与访问范围

扩展访问 `registrar.mcmaster.ca`、`academiccalendars.romcmaster.ca` 和 `gs.mcmaster.ca` 的公开页面，不携带登录凭据。升级时 Edge 可能会要求确认这三个网站的访问权限。PDF 在本机处理，已内置 Mozilla 的 [PDF.js 5.6.205](https://github.com/mozilla/pdf.js)，遵循 [Apache 2.0 许可](extension/vendor/pdfjs/LICENSE)，无需另装阅读器。

在已授权的 MyTimetable 公开访客标签页打开扩展，进入 **课程与排课** 或在该页点 **立即同步**，会尝试预览当前可见的 Course Legend。核对后保存才能导入。已登录的私人课表不在读取范围内。查看本科课程的学分用途时，会尝试读取授课学年的先修、同修和学分冲突原文，供核对已录入的规则。名额和注册结果以 Mosaic 为准。

### 导入已修课

在 **编辑资料** 中导入不超过 1 MB 的 TXT 已修课号清单，或表头为 `Course,Units,Status` 的 CSV，例如 `EXAMPLE 1A03,3,Passed`。检查合并后的课号和学分再保存。不读取 PDF 成绩单。录入完整校历时勾选完整要求。录入审核报告的剩余要求时取消勾选，避免重复抵扣已修学分。

### 用两学期的例子测试

请用单独的测试档案。将下列虚构数据分别填入班次和选课条件栏，保存秋季后将课程加入计划，再录入冬季。

| 学期 | 班次 | 选课条件 |
| --- | --- | --- |
| Fall 2026 | `EXAMPLE 2X03 \| C01+T01 \| Mon 09:00-09:50; Fri 10:30-11:20 \| open` | `EXAMPLE 2X03 \|` |
| Winter 2027 | `EXAMPLE 2XX3 \| C01 \| Mon 10:00-10:50 \| open` | `EXAMPLE 2XX3 \| EXAMPLE 2X03` |

冬季的后续课以通过秋季课程为条件。取消秋季先修课，冬季计划会保留并提示失效，预计学分不再包含该课。重新加回先修课且其他条件都满足时，后续课程会恢复。秋季再录入周五 10:40 开始的实验课，就能测试与辅导课的冲突。可以组合筛选资格、要求类型和学科。未知条件仍需核实。学期菜单列出可规划的时间段，实际开放注册日期以学校公布为准。

## 数据和本地测试

专业档案和课表保存在当前设备的浏览器配置中。公开课表读取器导入你打开的课表组合。需要正式的个人学位审核报告时，可单独登录 Mosaic 查看。 [Mosaic 指南](https://registrar.mcmaster.ca/build-degree/mosaic/)

安装 Node.js 后，在项目文件夹运行 `node --test tests/*.test.cjs`。运行 `node tests/preview.cjs` 后打开 `http://127.0.0.1:41830` 可查看独立预览。读取访客课表组合时，需要加载浏览器扩展。

安装 Playwright 及 Edge 后，在 Windows 上用 `node tests/ui-smoke.cjs` 运行隔离的浏览器测试。测试模拟日历站点无法访问，核对首次指南、语言偏好、年份回退、导入、筛选和跨学期计划的失效与恢复，不需要学生账号。
