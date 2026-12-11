#!/usr/bin/env node
/**
 * 数据新鲜度闸门（V2.0.0.710 补，2026-12-11）
 *
 * 为什么需要它：`refresh.mjs` 在"上游整条不可达"时会以 exit 8 主动失败 —— 那条守卫是**对的**
 * （不允许"零数据但任务成功"）。但它的代价是：上游抖一下，凌晨就发一封红邮件，而这类故障
 * **我们改代码也修不了**（12-11 实测：CelesTrak 从 GitHub 运行器完全连不上）。
 *
 * 所以改成两层：
 *   ① 刷新阶段遇到 exit 8 → 本轮跳过（warning），不判红；
 *   ② 由本脚本兜底：**TLE 历元超过 N 小时没更新**才判红 —— 那才是"真的停更了，必须有人管"。
 *
 * 判据说明：取两个星座各自 TLE 文件里**最新的历元**（TLE 第 2 行第 19–32 列 `YYDDD.DDDDDD`），
 * 因为只要上游在更新，最新一颗的历元就会跟着走；全部停滞才是停更。
 *
 * 用法：node scripts/check_freshness.mjs [--max-hours 48]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const hi = argv.indexOf('--max-hours');
const MAX_H = hi >= 0 ? Number(argv[hi + 1]) : 48;

/** TLE 历元 `YYDDD.DDDDDD` → 毫秒（UTC）。两位年份按 57 分界（SGP4 惯例）。 */
function epochMs(yy, doy) {
  const year = yy < 57 ? 2000 + yy : 1900 + yy;
  const jan1 = Date.UTC(year, 0, 1);
  return jan1 + (doy - 1) * 86400000;
}

function newestEpoch(file) {
  const txt = fs.readFileSync(file, 'utf8');
  let best = 0, bestRaw = '';
  for (const line of txt.split('\n')) {
    // ⚠️ 历元在**第 1 行**（`1 NNNNNU YYNNNA YYDDD.DDDDDDDD …`）第 19–32 列，不是第 2 行。
    if (!line.startsWith('1 ')) continue;
    const raw = line.slice(18, 32).trim();
    const m = /^(\d{2})(\d{3}\.\d+)$/.exec(raw);
    if (!m) continue;
    const ms = epochMs(Number(m[1]), Number(m[2]));
    if (ms > best) { best = ms; bestRaw = raw; }
  }
  return { ms: best, raw: bestRaw };
}

const now = Date.now();
const rows = [];
let bad = 0;
for (const [key, file] of [['星网', 'data/ct_hulianwang.tle'], ['千帆', 'data/ct_qianfan.tle']]) {
  const p = path.join(ROOT, file);
  if (!fs.existsSync(p)) { console.error(`✗ 缺文件 ${file}`); bad++; continue; }
  const { ms, raw } = newestEpoch(p);
  if (!ms) { console.error(`✗ ${key}：解析不到 TLE 历元（${file}）`); bad++; continue; }
  const ageH = (now - ms) / 3600000;
  rows.push({ key, file, raw, iso: new Date(ms).toISOString().replace('T', ' ').slice(0, 16), ageH });
  if (ageH > MAX_H) bad++;
}

for (const r of rows) {
  console.log(`${r.key}：最新历元 ${r.raw}（${r.iso}Z）｜滞后 ${r.ageH.toFixed(1)} h`);
}
if (bad) {
  console.error(`\n✗ 数据已停更：有 ${bad} 项超过 ${MAX_H} 小时没有新历元。`);
  console.error('  这不再是"上游抖一下"：请检查 CelesTrak 可达性 / refresh.mjs 的抓取分支 / 备源是否也挂了。');
  process.exit(1);
}
console.log(`\nOK：两份 TLE 的最新历元都在 ${MAX_H} 小时以内。`);
