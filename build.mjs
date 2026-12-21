import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));   // 脚本所在目录（发布包内任意位置可用）
const B = ROOT;
const R = B + '/data';

// ---- V1.9.1：satcat 缺失时**拒绝出产物** ----
// 为什么要把"警告"升级成"硬失败"：satcat.csv 缺失会让 已再入标记 / 台账已再入扣减 / 搜索补池
// 三处**静默退化成空**（构建依然成功、产物看起来正常），极易把残缺产物直接提交上去。
// 产物是要发布的，所以在这里拦。CI 每次先跑 refresh.mjs 拿 satcat，正常路径不受影响。
// 确实想在无 satcat 的情况下出产物（例如只想看样式）：设 CISTRACK_ALLOW_NO_SATCAT=1。
if (!fs.existsSync(`${R}/satcat.csv`) && !process.env.CISTRACK_ALLOW_NO_SATCAT) {
  console.error('!! data/satcat.csv 缺失：已再入标记 / 台账已再入扣减 / 搜索补池 会静默失效，拒绝出产物。');
  console.error('   先跑 `node refresh.mjs --force-cat` 重建，或设 CISTRACK_ALLOW_NO_SATCAT=1 明确接受降级。');
  process.exit(2);
}

// ---- V1.7.0 三轮：构建前自动清理「与现版本 / 留档版本都无关」的一次性产物 ----
// 只搬不删（进 junk/<时间戳>/，随时整包搬回），且**绝不阻断构建**。
// 想跳过这次清理：设环境变量 CISTRACK_NO_CLEAN=1。
if (!process.env.CISTRACK_NO_CLEAN && fs.existsSync(B + '/clean.mjs')) {
  try {
    // 注意：这里必须**模块内调用**而不是 execFileSync 派生子进程 ——
    // 在同一台机器上再 spawn 一个 node.exe 去读同一份文件，Windows 上会稳定报
    // EBUSY（文件被占用），而模块内 import 不会（clean.mjs 因此导出了 scan/applyMove）。
    const { scan, applyMove } = await import('./clean.mjs');
    const plan = scan(B, { deep: false, noProfiles: false });
    if (plan.move.length) {
      const r = applyMove(plan);
      console.log('清理：搬走 ' + r.okN + ' 项一次性产物（' + (r.mb / 1048576).toFixed(1) + ' MB）→ junk/（可整包搬回）'
        + (r.failN ? '；' + r.failN + ' 项搬不动（多半是浏览器用户数据目录被占用），已跳过' : ''));
    }
  } catch (e) {
    console.log('清理：跳过（' + (e && e.message || e) + '）');
  }
}

let html = fs.readFileSync(`${B}/template.html`, 'utf8');
const sgp4 = fs.readFileSync(`${R}/satellite.min.js`, 'utf8');
const coast = fs.readFileSync(`${R}/coast.js.txt`, 'utf8');
const data = fs.readFileSync(`${B}/build/satdata.json`, 'utf8');

// ★★ V1.9.9.630（2026-10-21 实测抓出）：**satdata 的"不倒退"守卫** —— 与下面
//   `history/`（R17）和 `wiki.json`（V1.4.0）那两道同类，但这一处此前**完全没有**。
//   事故实证：`data/satcat.csv` 停在 10-16（4.5 天）→ mkdata 的 launchCounts 少一批
//   （`26230` 低轨27组 9 颗）→ 跑 build 后产物里 `gw.launchCounts` 从 **41 批掉到 40 批**，
//   而 build 一声不吭（`build.mjs` 不跑 mkdata，只读 `build/satdata.json`；"只跑 build
//   不跑 mkdata"就会把**已发布的数据往回栽**）。
//   判据（与 history 同思路）：拿**已发布的 `CISTrack.html`** 里内嵌的 SATDATA 做对照，
//   比"批次数"和"卫星数"两个**单调量**——它们不会因合法的容量治理而变小。
//   ⚠️ 不能只看文件 mtime：mkdata 随时会重写 satdata，mtime 新不代表数据新。
const PUBLISHED = `${B}/CISTrack.html`;
function satCounts(src) {
  try {
    const m = /window\.SATDATA=(\{[\s\S]*?\});?<\/script>/.exec(src);
    if (!m) return null;
    const o = JSON.parse(m[1]);
    return {
      gwBatch: Object.keys(o.gw.launchCounts || {}).length,
      qfBatch: Object.keys(o.qf.launchCounts || {}).length,
      gwSat: (o.gw.sats || []).length,
      qfSat: (o.qf.sats || []).length,
      miss: (o.gw._countMissing || []).length + (o.qf._countMissing || []).length,
    };
  } catch (e) { return null; }
}
if (fs.existsSync(PUBLISHED) && !process.env.CISTRACK_ALLOW_SATDATA_REGRESS) {
  const prev = satCounts(fs.readFileSync(PUBLISHED, 'utf8'));
  const next = satCounts('window.SATDATA=' + data + ';</script>');
  if (prev && next) {
    const down = [];
    if (next.gwBatch < prev.gwBatch) down.push('gw 批次数 ' + prev.gwBatch + '→' + next.gwBatch);
    if (next.qfBatch < prev.qfBatch) down.push('qf 批次数 ' + prev.qfBatch + '→' + next.qfBatch);
    if (next.gwSat < prev.gwSat) down.push('gw 卫星数 ' + prev.gwSat + '→' + next.gwSat);
    if (next.qfSat < prev.qfSat) down.push('qf 卫星数 ' + prev.qfSat + '→' + next.qfSat);
    if (down.length) {
      console.error('!! satdata **拒绝写入产物**：数据比已发布的 CISTrack.html **更少** ——');
      down.forEach((d) => console.error('     · ' + d));
      console.error('   最常见原因：`data/satcat.csv` 过期（launchCounts 少批次），或"只跑 build 没跑 mkdata"。');
      console.error('   修法：`node refresh.mjs --force-cat` → `node mkdata.mjs` → 再跑 build。');
      console.error('   确实要下调数据（例如词条被更正）：设 CISTRACK_ALLOW_SATDATA_REGRESS=1。');
      process.exit(3);
    }
    if (next.miss > prev.miss) {
      console.log('⚠️ 产物含 ' + next.miss + ' 个「颗数缺失」批次（上次 ' + prev.miss + ' 个）——' +
        '真值未减少，但「发射卫星数」会偏少；跑 `refresh.mjs --force-cat` 修。');
    }
  }
}
const app = fs.readFileSync(`${B}/app.js`, 'utf8');

// ★ 2026-12-13：**代码/数据里含 `</script` 一律中止**（外部调研报告 B4/D1）。
//   旧写法只 console.error 不退出 → 产物内联数据被截断，页面静默坏掉。
//   分两类处理：
//     · data 是 JSON → 把 `<` 统一转成 `\u003c`（JSON/JS 字符串转义，语义完全等价，
//       永远不可能再出现字面 `</script`）；
//     · app / sgp4 / coast 是**代码** → 出现 `</script` 说明有人写了会截断脚本的字符串，
//       直接 exit 2 让人修（写转义反而会把 bug 藏进产物）。
for (const [name, code] of [['sgp4', sgp4], ['coast', coast], ['app', app]]) {
  if (code.includes('</script')) {
    console.error('!! ' + name + ' 含有 </script —— 会截断内联 <script>，构建中止');
    process.exit(2);
  }
}
if (data.includes('</script')) {
  console.error('  satdata 含字面 </script → 已转义为 \\u003c（语义不变）');
}
const dataSafe = data.replace(/</g, '\\u003c');

html = html
  // ★ 函数式替换：字符串替换的**替换值**里 `$&`、$1 等会被当模式展开 ——
  //   data/app 里只要出现字面 `$&` 就会产出意料之外的内容。函数式写法没有这个问题。
  .replace('<!--INJECT_SGP4-->', function () { return '<script>/* satellite-js v5.0.0 · MIT · https://github.com/shashwatak/satellite-js */\n' + sgp4 + '\n</script>'; })
  .replace('<!--INJECT_COAST-->', function () { return '<script>' + coast + '</script>'; })
  .replace('<!--INJECT_DATA-->', function () { return '<script>window.SATDATA=' + dataSafe + ';</script>'; })
  .replace('<!--INJECT_APP-->', function () { return '<script>\n' + app + '\n</script>'; });

// ★ V1.9.5（H46）：产物名统一为 `CISTrack.html`（不再产出中文名的那一份）。
//   原因：中文名 `星网与千帆在轨追踪.html` 与 `CISTrack.html` 一直是**内容完全相同**的两份
//   （哈希一致），仓库里等于白占 1.46 MB，而且让读者困惑"为什么有两个一样的文件"。
//   release.mjs 仍负责写 `CISTrack_v<版本>.html` 快照。
const out = `${B}/CISTrack.html`;
fs.writeFileSync(out, html, 'utf8');
console.log('written', out, fs.statSync(out).size, 'bytes');
console.log('placeholders left:', (html.match(/<!--INJECT/g) || []).length);

// ★ 819AF4（L2-19，2026-12-21）：wiki.json **单写者** —— build 不再回写仓库根。
//   仓库根 wiki.json（页面运行时 fetch './wiki.json' 的那一份，Pages 直接部署仓库根）
//   的**唯一写者 = 本地任务链**（fetch_wiki.mjs / fetch_wiki_cards.mjs，家庭网络出口）。
//   CI/本地构建只把词条统计打进产物内部（mkdata → satdata 内嵌兜底），根文件不碰。
//   为什么必须单写者：旧"回写 + 不倒退守卫"时代，守卫只能拦**倒退**，拦不住
//   "构建侧派生字段（cards 状态等）微变 → 提交 → **重置 CI wiki 看门狗的时钟**"——
//   看门狗要测的是"文章统计最后一次成功抓取"，被构建提交一冲语义就不纯了。
//   2026-10-10 / 10-17 两次"陈旧产物覆盖已发布数据"事故的回写路径也随之消失。
//   下面保留 wikiCounts/wikiAsOf/wikiFieldsOk 做**只读健全性校验**（警告不写文件）：
//   build/wiki.json 字段残缺或比根目录旧 → 只是构建侧快照过期，不影响根文件。
function wikiCounts(o) {
  try {
    return ['gw', 'qf'].reduce(function (a, k) {
      var c = o && o[k];
      if (!c) return a;
      return a + ((c.launched && c.launched.n) || 0) + ((c.inOrbit && c.inOrbit.n) || 0);
    }, 0);
  } catch (e) { return 0; }
}
// ★ V1.9.6：**asOf 也不许倒退**。原守卫只比"发射+在轨"计数，于是**计数相同、日期更旧**的
//   wiki.json 会被静默写回仓库根 —— 2026-10-17 实测踩到：CI 推了新统计（asOf 10-17），
//   本地 mkdata 却从一份 asOf 10-15 的输入重建，build 再把这份旧的拷回 wiki.json，
//   等于把 CI 的更新冲掉，而计数一样所以守卫完全不响。
//   口径：取 gw/qf 两者里较新的那个 asOf（ISO 日期串可直接按字典序比）；任一缺失/不可解析就不拦。
function wikiAsOf(o) {
  try {
    return ['gw', 'qf'].reduce(function (a, k) {
      var s = o && o[k] && o[k].asOf;
      return (typeof s === 'string' && s > a) ? s : a;
    }, '');
  } catch (e) { return ''; }
}
const wikiFieldsOk = o => {
  try {
    return ['gw', 'qf'].every(k => {
      const c = o && o[k];
      return !!c && typeof c.asOf === 'string' && !!c.asOf
        && c.launched && typeof c.launched.n === 'number' && isFinite(c.launched.n)
        && c.inOrbit && typeof c.inOrbit.n === 'number' && isFinite(c.inOrbit.n);
    });
  } catch (e) { return false; }
};
// —— 819AF4：只读健全性校验（**不再写任何文件**）——
//   build/wiki.json 仍是 mkdata 的输出快照（产物内嵌兜底 + cards 状态审计用），
//   但它与仓库根 wiki.json 的关系从"回写候选"降级为"对照参考"：
//   根文件由本地任务链独家写入，构建侧快照过期属正常（下一班 mkdata 会追上）。
const wj = `${B}/build/wiki.json`;
const tgt = `${B}/wiki.json`;
if (fs.existsSync(wj)) {
  let a = null, b2 = null;
  try { a = JSON.parse(fs.readFileSync(wj, 'utf8')); } catch (e) {}
  try { b2 = fs.existsSync(tgt) ? JSON.parse(fs.readFileSync(tgt, 'utf8')) : null; } catch (e) {}
  if (a && !wikiFieldsOk(a)) {
    console.log('⚠ build/wiki.json 的**必填字段不全**（gw/qf 的 asOf + launched.n + inOrbit.n）'
      + '—— 产物内嵌兜底快照不可靠；先跑 `node mkdata.mjs`。仓库根 wiki.json 不受影响（单写者：本地任务链）。');
  }
  if (a && b2) {
    const na = wikiCounts(a), nb = wikiCounts(b2);
    const sa = wikiAsOf(a), sb = wikiAsOf(b2);
    if (na < nb || (sa && sb && sa < sb)) {
      console.log('⚠ build/wiki.json（asOf ' + sa + '，计数 ' + na + '）比仓库根 wiki.json'
        + '（asOf ' + sb + '，计数 ' + nb + '）**旧** —— 产物内嵌兜底快照过期，属正常'
        + '（根文件已由本地任务更新，下一班 CI 的 mkdata 会追上）。');
    }
  }
}

// V1.9.0（R17）：历史轨道要素库**外挂 + 按批次分片** —— 与 wiki.json 同一套路，但是一个目录。
//   规模重估后（数万~数十万颗）单个大 JSON 会撞 GitHub 100MB 硬限；分片后每个文件几十 KB，
//   页面只取选中的那一批。以后更新历史只要替换 history/ 目录，不必重新构建 HTML。
{
  const src = `${B}/build/history`, dst = `${B}/history`;
  if (fs.existsSync(src)) {
    // ★ V1.9.1：**陈旧检测**（与下面 wiki.json 的"不倒退"守卫同一类问题）。
    //   `history/` 是**已发布**的产物，而 `build/history` 是 mkdata 的产物 —— 它可能比数据源旧：
    //   "只跑 build、没跑 mkdata"（或跨机器拉过数据后）时，复制会把已发布的 `history/` **倒退**。
    //   2026-10-10 实测：CI 刚发布 gw 8154 点，本地 build/history 只有 8124 点，复制后
    //   **倒退了 30 个点、并删掉了一个分片文件**（gw-24181.json）—— 而 build 全程没有任何提示。
    //   判据用**文件的最后修改时间**而不是点数：点数在容量治理（prune）后**合法地**会变小，
    //   拿它当判据会误报；而"数据源比打包产物还新"则明确意味着**该重新打包**。
    const newestSrc = (() => {
      let mx = 0;
      for (const f of fs.readdirSync(`${B}/data/history`)) {
        if (f.endsWith('.bak')) continue;
        try { const m = fs.statSync(`${B}/data/history/${f}`).mtimeMs; if (m > mx) mx = m; } catch (e) {}
      }
      return mx;
    })();
    const packTime = (() => {
      try { return fs.statSync(`${src}/index-gw.json`).mtimeMs; } catch (e) { return Infinity; }
    })();
    if (newestSrc > packTime && !process.env.CISTRACK_ALLOW_STALE_HISTORY) {
      console.log('!! history/ **拒绝覆盖**：数据源 data/history 比打包产物 build/history 还新' +
        '（差 ' + ((newestSrc - packTime) / 60000).toFixed(1) + ' 分钟）——');
      console.log('   先跑 `node mkdata.mjs` 重新打包再构建；否则会把**已发布的 history/ 倒退**。');
      console.log('   确实要强制覆盖：设 CISTRACK_ALLOW_STALE_HISTORY=1。');
    } else {
      // 清掉旧产物目录再复制。rmSync 在个别环境（安全删除钩子回收竞态）可能抛错，
      // 这里降级为「逐文件覆盖 + 兜底移走」，保证复制本身总能完成。
      try {
        fs.rmSync(dst, { recursive: true, force: true });
      } catch (e) {
        console.log('  rmSync 旧 history/ 失败，降级为逐文件覆盖（' + (e.message || '').slice(0, 60) + '）');
      }
      fs.mkdirSync(dst, { recursive: true });
      let n = 0, kb = 0;
      for (const f of fs.readdirSync(src)) {
        fs.copyFileSync(`${src}/${f}`, `${dst}/${f}`);
        n++; kb += fs.statSync(`${dst}/${f}`).size;
      }
      // 复制完成后，清掉「新分片里已不存在」的陈旧文件，避免历史文件越积越多
      const keep = new Set(fs.readdirSync(src));
      for (const f of fs.readdirSync(dst)) {
        if (!keep.has(f)) { try { fs.rmSync(`${dst}/${f}`, { force: true }); } catch (e) {} }
      }
      console.log(`copied history/ → ${n} files, ${(kb / 1024).toFixed(1)} KB`);
    }
  } else {
    console.log('history/ 未生成（跳过复制）');
  }
}
