# McMaster 选课与毕业规划助手

[English](README.md)

供麦克马斯特大学学生在本机规划课程的浏览器扩展。先选进入专业的学年和专业，查看毕业要求，再按实际授课学期排课。正式毕业审核和选课在 Mosaic 办理。

## 打开规划器

在 Microsoft Edge 地址栏打开 `edge://extensions`，开启 **开发人员模式**，点 **加载解压缩的扩展**，选中含 `manifest.json` 的文件夹。使用源码时选 [extension](extension/) 文件夹，使用 ZIP 时先解压。点击工具栏的扩展图标打开。升级原有安装时，将文件更新到原目录，再点 **重新加载**。 [Edge 安装说明](https://learn.microsoft.com/zh-cn/microsoft-edge/extensions/getting-started/extension-sideloading)

首次使用指南会说明各步操作。你可以勾选以后不再自动显示，同一浏览器配置会记住选择，需要时可手动重开。界面支持英语、简体中文和法语。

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

0.5.0 版首次打开时不预选专业。选择入系年份和专业后，点 **使用该学年的毕业要求** 可重新查询。已经人工核对的内置版本可直接显示。部分提取的规则须对照原文，确认后才用于进度计算。**进度卡上方显示的是实际生效的校历**。

扩展只向 `academiccalendars.romcmaster.ca` 请求公开校历，不带登录凭据。网页不可用时，按同一年份查找本科校历 PDF 索引。下表按学年分别统计，包含部分专业分流和不同学位。同一专业可能连续多年出现。有些草稿只识别了总学分或上限。

| 入系校历 | 目录条目 | 有至少一项草稿规则 | 有具体课程要求 |
| --- | ---: | ---: | ---: |
| [2024–25](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf) | 288 | 239 | 205 |
| [2025–26](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf) | 302 | 264 | 238 |
| [2026–27](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf) | 302 | 260 | 240 |

缺少当年资料时不会自动套用其他年份。荣誉数学与统计有三版另行核对的规则。其他专业的提取结果可能缺少分流条件、先修、审批和非课程事项。研究生及未收录专业可能需要手动录入。新版及修订请查[注册处](https://registrar.mcmaster.ca/undergraduate-calendar-overview/)。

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
