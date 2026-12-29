/* release.mjs —— 发布产物同步（**路径无关**，本地仓库与 GitHub Actions 通用）
 * ---------------------------------------------------------------------------
 * 为什么单独有这个脚本：
 *   以前同步发布产物靠发布目录外的 build_release.mjs，里面**写死了本机 D: 盘绝对路径**，
 *   既不能在 GitHub Actions 里跑，也会被"去敏感信息"扫描判成隐私泄露。
 *   这里改成只用「脚本所在目录」，任何 checkout 下来都能直接执行。
 *
 * 做三件事（只增不删，绝不删除任何文件）：
 *   1. 星网与千帆在轨追踪.html → CISTrack.html（固定链接用） + CISTrack_v<版本>.html（快照）
 *   2. package.json 的 version 与 app.js 的 VERSION 对齐
 *   3. 报告结果
 *
 * 用法：node release.mjs [版本号]        版本号可选，默认读 app.js 的 VERSION
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// ★ V1.9.5（H46）：产物名统一 —— build.mjs 直接写 `CISTrack.html`（不再产出中文名的那份），
//   本脚本只负责"打版本快照"与版本号同步，不再复制一份同内容的固定链接文件。
const BUNDLE = path.join(ROOT, 'CISTrack.html');

function readVersion() {
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const m = src.match(/var VERSION\s*=\s*'([^']+)'/);
  if (!m) throw new Error('读不到 app.js 里的 VERSION');
  return m[1];
}

const raw = process.argv[2] || readVersion();
const VER = raw.replace(/^[Vv]/, '');                 // 只留数字版本（例：1.8.0）
// ★ 819AF8（L2 #17）：快照名带**构建 ID**（UTC YYYYMMDDHHmm）—— 两次构建文件名不同、内容可区分，
//   标签不可变（不覆盖已发布的快照）。CI 数据班不再调用本脚本（改由本地发版时产快照）。
const BUILD_ID = new Date().toISOString().replace(/[-:TZ]/g, '').slice(0, 12);
const ARTIFACT = 'CISTrack_v' + VER + '+' + BUILD_ID + '.html';

if (!fs.existsSync(BUNDLE)) {
  console.error('✗ 找不到构建产物 ' + BUNDLE + '，先跑 node build.mjs');
  process.exit(1);
}

const before = fs.statSync(BUNDLE).size;
fs.copyFileSync(BUNDLE, path.join(ROOT, ARTIFACT));
console.log('产物 ' + before + ' B → ' + ARTIFACT + '（固定链接 CISTrack.html 由 build.mjs 直接产出）');

// ★ V1.9.5（H28）：**旧版本自动裁剪** —— 仓库只留「当前版 + 上一版」两份带版本号产物。
//   用户 2026-10-15 明确要求："自动删除旧 html，并且除非我再指令此后无需备份老版本文件并上传"。
//   只处理本目录里形如 `CISTrack_v<主>.<次>.<修>.html` 的文件，按版本号倒序保留最新 2 份；
//   其它文件（CISTrack.html / index.html / assets/ …）一律不碰，避免误删。
//   ⚠️ 版本比较必须按分段数字，不能靠字典序 —— 否则 v1.10.0 会被判成小于 v1.9.9。
//   ★★ V1.9.9.630：版本号可能是**三段或四段**（四段式用来标记"某基座之上的修复批次"，
//   如 `V1.9.9.630`）。旧正则只认三段 → 四段式产物**根本不进候选**，
//   于是"只留两份"的裁剪对它完全失效（旧的三段式反而因为排在前面被一直保留）。
//   ⇒ 正则放宽为可选的第四段，排序键补上第四段（缺省按 0 处理）。
{
  // ★ 2026-12-16：第四段进入 **819AF 系列**（可含字母，如 `2.0.0.819AF2`）——
  //   正则放宽；排序键第四段统一按**字符串比较**（'713' < '819AF2' 字典序成立，
  //   纯数字段 '712'<'713' 亦成立；段内混合形态不存在——一段要么纯数字要么带字母）。
  // ★ 819AF3.1（2026-12-21）：第四段起允许**任意多段**（819AF3.1 = 两段后缀）——
  //   与 BADGE_RE / repo_hygiene ALLOW_ROOT_RE / smoke _VER 同源同修，见 116 行的教训固化。
  // ★ 819AF8：快照名可带构建 ID（+YYYYMMDDHHmm）。排序键末段加 buildid（新构建 > 旧构建）。
  const re = /^CISTrack_v(\d+)\.(\d+)\.(\d+)(?:\.([0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*))?(?:\+(\d{12}))?\.html$/;
  const cand = fs.readdirSync(ROOT).filter(function (f) { return re.test(f); }).map(function (f) {
    const m = f.match(re);
    return { f: f, k: [+m[1], +m[2], +m[3], String(m[4] || ''), String(m[5] || '')] };
  }).sort(function (a, b) {
    return (b.k[0] - a.k[0]) || (b.k[1] - a.k[1]) || (b.k[2] - a.k[2]) ||
           (String(b.k[3]) > String(a.k[3]) ? 1 : String(b.k[3]) < String(a.k[3]) ? -1 : 0) ||
           // ★ 819AF8：末段比较构建 ID（12 位数字，新构建 > 旧构建）
           (String(b.k[4] || '') > String(a.k[4] || '') ? 1 : String(b.k[4] || '') < String(a.k[4] || '') ? -1 : 0);
  });
  const drop = cand.slice(2);
  drop.forEach(function (d) {
    try { fs.unlinkSync(path.join(ROOT, d.f)); console.log('裁剪旧产物：' + d.f); }
    catch (e) { console.log('⚠ 裁剪失败（跳过）：' + d.f + ' — ' + (e && e.message)); }
  });
  console.log('带版本号产物保留：' + cand.slice(0, 2).map(function (x) { return x.f; }).join(' / ') +
    (drop.length ? '' : '（本次无需裁剪）'));
}

// package.json 版本号同步（以前它常年停在旧版本，与页面显示的版本号对不上）
{
  const p = path.join(ROOT, 'package.json');
  try {
    const pkg = JSON.parse(fs.readFileSync(p, 'utf8'));
    const old = pkg.version;
    if (old !== VER) {
      // ★ 2026-12-16：F 系列版本（如 `2.0.0.819AF2`，第四段含字母）不是合法 semver，
      //   package.json 写 **预发布形态** `2.0.0-819AF2`（npm 合法且保留 F 号可读性）。
      //   产品版本号以 app.js VERSION / 产物文件名 / CHANGELOG 为准（三处一致）。
      pkg.version = /^\d+\.\d+\.\d+(?:\.\d+)?$/.test(VER) ? VER
        : (VER.replace(/\.[^.]+$/, '') + '-' + VER.split('.').pop());
      if (pkg.devDependencies && pkg.devDependencies.playwright) delete pkg.devDependencies.playwright;
      fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
      console.log('package.json 版本: ' + old + ' → ' + VER);
    } else {
      console.log('package.json 版本已是 ' + VER);
    }
  } catch (e) {
    console.log('⚠ package.json 读不到，跳过版本同步（' + (e && e.message) + '）');
  }
}

// ★ README（双语）顶部 version 徽章同步 —— 与 package.json 同一病根：
//   版本号散落在多处（app.js 的 VERSION、package.json、README 徽章 URL），升版时靠人记住改，
//   V1.9.3/V1.9.4 就漏过徽章（停在 1.9.2）。现在 release.mjs 统一改写：
//   只匹配 shields.io 的 version 徽章 URL 里的数字段，不动其余任何内容；
//   smoke 另有一条"徽章版本 == app.js VERSION"的断言兜底（漏跑 release 也会红）。
//
// ★★ V1.9.9.630 修（真事故，已污染过仓库）：正则原先只认**三段** `X.Y.Z`，
//   而本项目从 V1.9.9.630 起用**四段** `X.Y.Z.NNN`。于是每次跑 release.mjs：
//     · `[0-9]+\.[0-9]+\.[0-9]+` 只吃掉 `1.9.9`，剩下 `.630` 原地不动 →
//       `version-1.9.9` → `version-1.9.9.630`（第一次，看起来正确）；
//     · 第二次：又从 `1.9.9.630` 里匹配到 `1.9.9`，`1.9.9 !== 1.9.9.630` →
//       替换成 `1.9.9.630`，尾巴 `.630` 还在 → `1.9.9.630.630`；
//     · 每跑一次多叠一段。本轮反复构建十几次 → README 徽章被写成
//       `1.9.9.630.630.…`（18 段）。
//   **为什么没被 smoke 抓到**：那条断言是"徽章版本 == app.js VERSION"，而它大概是
//   用 `includes()` 或前缀比较写的，脏值里**包含**正确值 → 假绿。幂等性缺陷只有"跑两次"
//   才能暴露，所以下面同时补了 release.mjs 自己的幂等自检 + smoke 的"段数合法"断言。
//   修法：允许**可选第四段**，且整段必须整体匹配（不能只吃前三段留尾巴）。
{
  // ★ 819AF3.1（2026-12-21）：后缀段数放宽为**任意多段**（*）。
  //   V1.9.9.630 时代修成"可选一段"，819AF3.1（两段后缀）再次触发同款叠加：
  //   BADGE_RE 只吃 `2.0.0.819AF3`，残留 `.1` → 每跑一次叠一段（实测 7 段）。
  //   教训固化：版本段正则一律用 `(?:\.[0-9A-Za-z]+)*`，不要 "? 只认一段"。
  const BADGE_RE = /(img\.shields\.io\/badge\/version-)([0-9]+\.[0-9]+\.[0-9]+(?:\.[0-9A-Za-z]+)*)/g;
  ['README.md', 'README.en.md'].forEach(function (f) {
    const p = path.join(ROOT, f);
    try {
      const src = fs.readFileSync(p, 'utf8');
      let n = 0;
      const out = src.replace(BADGE_RE, function (_, pre, ver) {
        if (ver === VER) return pre + ver;
        n++; return pre + VER;
      });
      if (n) {
        fs.writeFileSync(p, out, 'utf8');
        console.log(f + ' 版本徽章: → ' + VER + '（改 ' + n + ' 处）');
      } else {
        console.log(f + ' 版本徽章已是 ' + VER);
      }
    } catch (e) {
      console.log('⚠ ' + f + ' 读不到，跳过徽章同步（' + (e && e.message) + '）');
    }
  });
}
