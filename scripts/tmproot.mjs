/* tmproot.mjs —— 统一的「临时根目录」解析（V1.9.1 / 1.4-C 新增）
 * ---------------------------------------------------------------------------
 * 为什么必须收口成一处：
 *   临时目录原本由 6 个脚本各自解析（视觉回归脚本、mkmanufacturers、fetch_wiki、
 *   fetch_launch_results、两个离线 e2e）；其中两个 e2e 直接用
 *   `os.tmpdir()`，**完全无视 CISTRACK_TMP**，于是永远落在系统盘。
 *   ★ V1.9.5（H38）：**视觉回归脚本已移出仓库**（开发工具留本地），但它仍然 import 本模块
 *     —— 这是本模块**必须留在仓库里**的原因之一（另外五个调用方都在仓库内）。
 *   后果（实测）：本机 `TEMP` 指向系统盘，而系统盘长期吃紧；每次跑视觉回归会生成
 *   一整套 Edge profile（成千上万个小文件）。脚本收尾会清理临时目录，但**本机的安全删除
 *   守卫会把"删除"改成"移入回收站"** —— 文件还在、空间不释放，日积月累会把系统盘回收站
 *   堆到上万文件。所以正解不是"删得更狠"，而是**固定路径、跨次复用、不产生要删的东西**。
 *
 * 解析顺序（越靠前越优先）：
 *   ① `CISTRACK_TMP` —— 显式指定。CI 里设为 `runner.temp`，必须最优先，否则 CI 行为会变。
 *   ② **非系统盘**（D/E/F/G 上第一个可写目录）—— 本机默认走这档。
 *      不写死盘符：先用工作区同级的一个临时根（用户自己的目录树，必然可写），
 *      再退到该盘根目录下的临时根（根目录可能因权限不可建）。
 *      ★ 为什么"非系统盘优先"而不是直接跟随 TEMP：临时目录一旦落在系统盘，
 *        在没有回收站清理习惯的机器上就是**单向堆积**（删不掉、又不断新增）。
 *   ③ `TEMP` / `TMP` / `os.tmpdir()` —— 最后的兜底。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let cached = null;

/**
 * 清掉临时根里**过期的** cistrack-* 残留目录（V2.0.0.710 补）。
 * 为什么需要：`cdp.mjs` 每次启动浏览器都 mkdtemp 一份 profile（约 24MB），只有正常走完
 * cleanup 才会删；被 Ctrl-C / 崩溃 / 超时打断就留一份。实测 2026-12-04：本机攒了 **87 个 / 2.0GB**。
 * 取舍：不改成"固定复用一个 profile"（并发/锁风险更大），改为**启动时清扫 3 天前的残留** ——
 *   正常完成的目录本来就会被 cleanup 删掉，留下的都是"没人再用"的，删掉是安全的。
 * @param {string[]} prefixes 目录名前缀（如 ['cistrack-cdp-']）
 * @param {number}   days     只删早于这么多天的（默认 3，避免误删正在跑的兄弟进程）
 * @returns {number} 删除的目录数
 */
export function sweepStale(prefixes, days = 3) {
  const root = tmpRoot();
  const cutoff = Date.now() - days * 86400000;
  let n = 0;
  try {
    for (const f of fs.readdirSync(root)) {
      if (!prefixes.some((x) => f.startsWith(x))) continue;
      const p = path.join(root, f);
      try {
        if (fs.statSync(p).mtimeMs < cutoff) { fs.rmSync(p, { recursive: true, force: true }); n++; }
      } catch (e) { /* 被占用就跳过，下次再说 */ }
    }
  } catch (e) { /* 根目录读不了也不致命 */ }
  return n;
}

/** 返回一个**确认可写**的临时根目录（已创建）。结果会缓存，重复调用零开销。 */
export function tmpRoot() {
  if (cached) return cached;
  const cands = [];
  if (process.env.CISTRACK_TMP) cands.push(process.env.CISTRACK_TMP);
  const sys = String(process.env.SystemDrive || 'C:').toUpperCase();
  // ★ V1.9.8（去敏感）：这里原来写死了开发机的目录名（`<盘>:\\<某项目根>\\_tmp`），
  //   发布包里会暴露出本机的目录结构。改成**中性名字**：优先环境变量，其次各盘根下的
  //   `cistrack_tmp`，最后退回系统临时目录 —— 行为等价，但不带任何本机痕迹。
  for (const d of ['D', 'E', 'F', 'G']) {
    if ((d + ':').toUpperCase() === sys) continue;
    cands.push(d + ':\\cistrack_tmp', d + ':\\_tmp');
  }
  cands.push(process.env.TEMP, process.env.TMP, os.tmpdir());
  for (const c of cands) {
    if (!c) continue;
    try {
      fs.mkdirSync(c, { recursive: true });
      fs.accessSync(c, fs.constants.W_OK);
      cached = c;
      return c;
    } catch (e) { /* 换下一个候选 */ }
  }
  cached = os.tmpdir();
  return cached;
}

/** 在临时根下建一个带前缀的唯一目录（等价于 mkdtempSync(tmpRoot()/prefix)） */
export function mkTmpDir(prefix) {
  return fs.mkdtempSync(path.join(tmpRoot(), prefix));
}

/** 删除临时目录；删不掉也不抛（Windows 上刚退出的浏览器偶尔还占着句柄）
 *  ⚠️ 本机的删除**一律被系统送进回收站**（实测：Node 的 fs.rmSync、PowerShell 的 Remove-Item、
 *     .NET 的 [System.IO.Directory]::Delete **三者行为完全一致**，都进回收站；
 *     Add-Type / P/Invoke 与 COM 被安全策略禁用，所以拿不到"真删"的 API）。
 *     → 结论：**在这台机器上，脚本无法彻底删除任何东西；唯一能真正释放空间的是
 *       Windows 原生的 `Clear-RecycleBin -DriveLetter X`，而它是**整盘粒度**的
 *       （会连带清掉用户自己的回收站内容，所以绝不能自动调用）。
 *     → 因此这里的策略不是"删得干净"，而是**尽量少产生需要删的东西**：
 *       大体积的复用型目录（浏览器 profile）改为**固定路径、不删除**，见 visual.mjs。
 */
export function rmTmpDir(p) {
  if (!p) return false;
  try { fs.rmSync(p, { recursive: true, force: true }); return true; } catch (e) { return false; }
}

/** 临时根巡检：把"残留在临时根下、上次没能清掉"的目录报出来（返回它们的名字）。
 *  为什么需要：本机删除都进回收站，所以**正常情况下临时根应该是空的**；
 *  如果这里还有东西，说明上次收尾失败（多半是浏览器进程还占着句柄），
 *  这类残留会随时间累积，必须在日志里显式提示而不是静默留下。 */
export function tmpResidue() {
  const root = tmpRoot();
  try {
    return fs.readdirSync(root).filter(n => n.startsWith('cistrack-'));
  } catch (e) { return []; }
}
