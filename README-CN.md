# StudyOS 2.0 · 试卷复盘

在线体验与源码 https://studyos-ml465.sorryios-1683.chatgpt.site

公开页面是浏览器本地体验版。数据按浏览器保存，清理网站数据会丢失。请勿在公共设备录入真实个人资料。源码包还包含完整 Dashboard、账户、PostgreSQL 同步和可选 AI 后端。源码包基于 mingchenliu465-oss/Study-Tracker-Dashboard 的 4692279，排除了无关截图和开发环境元数据。

## 快速运行
解压后进入项目根目录。需要 Node.js 24、pnpm 11、PostgreSQL。以下为 Bash 示例，在同一个终端执行。先复制 .env.example 到 .env 并填写数据库连接、PORT、随机 SESSION_SECRET 和首次部署的 INITIAL_OWNER_PASSWORD，妥善保管，不上传 .env。若未配置首个管理员密码会随机生成且不输出，可注册普通账户使用。旧部署请另行更换过去使用过的默认密码。

    pnpm install --frozen-lockfile
    set -a
    source .env
    set +a
    export BASE_PATH=/
    pnpm --filter @workspace/db run push
    pnpm run build
    pnpm --filter @workspace/api-server run start

仅新建空数据库使用上述 push。默认打开 http://localhost:3000 ，注册后进入首页的试卷复盘。前端由 Express 同源托管。

已有旧版库先停止写入，使用 pg_dump -Fc 备份并在临时库演练。用 psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f lib/db/upgrade.sql 替代 push。迁移为 grade_scores 增加可空 max_score 和 review 列，按原六科规则回填已知满分。未知科目请手动核对。回滚时保留新列并切回旧服务，旧版编辑可能重建成绩行，回滚期间禁写。需要完全恢复时把备份用 pg_restore 恢复到新空库并核对行数，再切回连接，保留当前库以便找回增量。

## 使用
1. 进入试卷复盘，导入模板 CSV 或 XLSX 第一张表，日期使用 YYYY-MM-DD。可以新增科目和不同满分的考试。原六科快速录入仍保留，自定义科目和逐题数据请在复盘页维护。
2. 试卷库中选择查看 / 修改，补录每题。整卷总分须与逐题相符。只录错题时选“部分 / 仅错题”。统一主知识点名称，同义词可手动改成相同标签。确认前核对批改痕迹、题号和分数。
3. 概览按最近三个有题目的考试汇总。展开知识点查看证据。部分录入只计失分次数与分值，不能用来计算整卷得分率。先看重复失分，再看分值。难度不同的试卷请谨慎比较。
4. 添加复习任务，在错题本中记录独立答对、提示后答对或仍有错误。不会更改历史得分。

## 可选 AI
在服务端设置 AI_API_KEY、AI_URL（完整 Chat Completions URL）、AI_MODEL。需要兼容多图片输入和 JSON 模式。重启后可使用识别和 AI 提示。每次最多四页共 8 MB。图片不会写入项目数据库，但会传给配置的服务商，应先脱敏并取得必要授权。默认不配置密钥，不自动计费。AI 输出仅供核对。正式运营前请配置访问限制、模型额度、监控与隐私合规。

## 验证与源码
- node tests/review.mjs 运行统计单测。另在隔离的临时数据库上启动应用，执行 TEST_PORT=3000 node tests/review.mjs 验证账号、复测及任务。后者会新建测试账号，请勿对生产库运行。
- 复盘前端及共享统计函数在 artifacts/study-planner/public/review，后端在 artifacts/api-server/src/routes/review.ts。review JSONB 随单科成绩关联，使用版本号避免旧数据覆盖新数据。
- io.mjs 为本地打包的 read-excel-file 5.8.8 和 papaparse 5.5.3，第三方许可见 ThirdParty.txt。可在临时目录安装这两个版本，用 esbuild --bundle --format=esm --minify 编译入口 export {default as read} from 'read-excel-file'; export {default as csv} from 'papaparse'。
- 生成本地体验版可复制 public/review 目录并在 index.html 的 body 上添加 data-local 属性，使用 HTTP 静态服务器访问。下载链接需另行放置对应文件。

