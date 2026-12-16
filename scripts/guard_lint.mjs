#!/usr/bin/env node
/**
 * 守卫写法巡检（guard_lint）
 *
 * 为什么需要它：CISTrack 的冒烟断言里，"把上游当下的数据长相写成期望"这一类错误反复发生 ——
 *   2026-11-07 写死星名（更新链停摆 15 天）
 *   2026-11-20 写死"新 8 颗是空格分隔"（红 3 次）
 *   2026-11-22 写死"必须有 5 颗 OBJECT 形态"（红 9 次）
 *   2026-11-29 它爆了
 * 每次都是"人肉记得别这么写"，而人（和模型）会忘。这个脚本把那条规矩变成机器检查。
 *
 * 巡检三类写法（都是"上游正常演进时会自然变化"的东西）：
 *   R1 对**数据计数器**用绝对阈值：`nObj >= 5` / `sim.after.geo === 3` / `onLayer.length >= 200`
 *      —— 允许 0 / 1（那是"存在性检查"，不是快照）。
 *   R2 把**名字字面量**当期望：`shortName(x) === 'XGQ02A'` / `zhName(x) === '…27组A星'`
 *   R3 对**体积**用硬上限：`rawSrc.length < 800000`
 *
 * 确有必要时，在**同一行**末尾写 `// guard-ok: 理由` 予以豁免（理由会被一起打印，便于复审）。
 *   只认同行：换行重写表达式时豁免会自动失效，避免"上一行的豁免被继承下来"（实测会漏放回归）。
 *
 * 用法：
 *   node scripts/guard_lint.mjs            # 巡检默认文件集
 *   node scripts/guard_lint.mjs a.mjs b.mjs
 *   node scripts/guard_lint.mjs --selftest # 用历史事故样例自测（证明它真的抓得住）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

// 只查"断言文件"：应用代码里出现阈值是正常的（比如视图范围）。
const DEFAULT_FILES = ['smoke.mjs'].concat(
  fs.existsSync(path.join(ROOT, 'scripts'))
    ? fs.readdirSync(path.join(ROOT, 'scripts')).filter((f) => /^e2e_.*\.mjs$/.test(f)).map((f) => 'scripts/' + f)
    : [],
);

// 上游数据计数器（名字本身就在说"我在数上游的东西"）
// ★★ 2026-12-16（L1-14，外部调研 B7）：R1 判据**泛化**——不再依赖固定变量名清单。
//   B7 漏报例：`launched.n > 100` / `>= 38` / `.length >= 50`——变量名不在旧清单里，
//   于是"对上游计数用绝对阈值"的写法大面积漏报。新判据按**形态**判定：
//     R1a：旧清单变量（N≥2，语义明确的高危名，保留低阈值）；
//     R1b：**任意表达式**的 .length / .size / .n 与数字比较（N≥10——两位数以上几乎必是
//          "数据规模快照"；一位数多为结构检查，放过）。反向（数字在左）同样处理。
//   ⚠️ 排除 `=== 0` / `> 0`（空/非空检查不是快照）与 `!== 0`。
const COUNTER = /\b(nObj|nDigui|nBat|geo|nGeo|onLayer(?:\.length)?|histIds\.size|orbS\.length|raiS\.length|liveS\.length|labs\.length)\b\s*(>=|<=|===|==|!==|!=|>|<)\s*(\d+)/;
const SATS_LEN = /\.sats\.length\s*(>=|<=|===|==|!==|!=|>|<)\s*(\d+)/;
const LEN_GEN = /([\w.$]+(?:\.length|\.size|\.n))\b\s*(>=|>|===)\s*(\d{2,})\b/;
const LEN_GEN_LEFT = /(\d{2,})\b\s*(<=|<)\s*([\w.$]+(?:\.length|\.size|\.n))\b/;
// 同一件事写反方向：`5 <= nObj`。顺序不同而已，仍是"对上游数据用绝对阈值"。
const COUNTER_LEFT = /\b(\d+)\s*(>=|<=|===|==|!==|!=|>|<)\s*(nObj|nDigui|nBat|geo|nGeo|onLayer(?:\.length)?|histIds\.size|orbS\.length|raiS\.length|liveS\.length|labs\.length)\b/;
// === 0 / > 0 是"空/非空检查"，不是规模快照——泛化判据天然不抓（N≥10 且不含 ===0）。
const NAME_EQ = /\b(shortName|zhName|fullName|nameOf|fullNameOf)\s*\([^)]*\)\s*===\s*'/;
// `s.name === 'string'` 这种是**类型判断**，不是"拿名字当期望"，要排除
const RAWNAME_EQ = /\bs\.name\s*===\s*'(?!string'|number'|object'|boolean'|undefined'|function')/;
const SIZE_LIMIT = /\b(rawSrc|rawJson|src)\s*\.length\s*<\s*\d+/;

export function lintText(text, file = '(inline)') {
  const lines = text.split('\n');
  const out = [];
  const waived = [];
  lines.forEach((ln, i) => {
    const code = ln.replace(/\/\/.*$/, '');            // 去掉行尾注释再判，避免注释里写着"nObj >= 5"被误抓
    const prev = (lines[i - 1] || '').replace(/\/\/.*$/, '');
    // ⚠️ 只认**同一行**的 `// guard-ok`。曾经允许写上一行，结果实测：
    //   把整行表达式换成有问题的版本后，上一行的豁免还在 → 回归被静默放行（自测当场抓到）。
    //   同行豁免的好处是"改这一行就会连注释一起改掉"，不会隔代继承。
    const hasPragma = /guard-ok/.test(ln);
    let rule = null;
    let m = null;
    if ((m = COUNTER.exec(code)) || (m = SATS_LEN.exec(code))) {
      const n = Number(m[3] !== undefined ? m[3] : m[2]);
      if (n >= 2) rule = 'R1 数据计数器用绝对阈值';
    }
    if (!rule && (m = COUNTER_LEFT.exec(code))) {
      if (Number(m[1]) >= 2) rule = 'R1 数据计数器用绝对阈值';
    }
    // ★ L1-14：R1b 泛化——任意 .length/.size/.n 与两位数比较（含反向）。
    //   === 0 / > 0 的空检查不会命中（数字必须 ≥10）。
    if (!rule && ((m = LEN_GEN.exec(code)) || (m = LEN_GEN_LEFT.exec(code)))) {
      const n = Number(m[3] !== undefined ? m[3] : m[1]);
      if (n >= 10) rule = 'R1 数据计数器用绝对阈值（泛化）';
    }
    if (!rule && (NAME_EQ.test(code) || RAWNAME_EQ.test(code))) rule = 'R2 写死名字当期望';
    if (!rule && SIZE_LIMIT.test(code)) rule = 'R3 体积/长度硬上限';
    // ★ L1-14：R4 豁免**必须带理由**——裸 `guard-ok`（后面没有 `: 理由`）不再视为豁免，
    //   直接记违规。理由会被打印（汇总可见），复审有据。
    if (hasPragma && !/guard-ok:\s*\S/.test(ln)) {
      out.push({ file, line: i + 1, rule: 'R4 豁免未写理由（guard-ok: 后必须跟说明）',
        text: ln.trim().slice(0, 140) });
      return;
    }
    if (!rule) return;
    const rec = { file, line: i + 1, rule, text: ln.trim().slice(0, 140) };
    if (hasPragma) waived.push(rec); else out.push(rec);
  });
  return { findings: out, waived };
}

export function lintFiles(files = DEFAULT_FILES, root = ROOT) {
  const findings = [];
  const waived = [];
  let scanned = 0;
  for (const f of files) {
    const p = path.isAbsolute(f) ? f : path.join(root, f);
    if (!fs.existsSync(p)) continue;
    scanned++;
    const r = lintText(fs.readFileSync(p, 'utf8'), f);
    findings.push(...r.findings);
    waived.push(...r.waived);
  }
  return { findings, waived, scanned };
}

// ---------------------------------------------------------------- 自测
// 每条样例都是真实事故（或它的变体）。抓不住就等于没做。
const FIXTURES = [
  ['R1', "assert('x', bad.length === 0 && nObj >= 5, '');"],
  ['R1', "assert('x', sim.after.geo === 3 && sim.before.geo === 3, '');"],
  ['R1', "assert('x', onLayer.length >= 300, '');"],
  ['R1', "assert('x', RAW.gw.sats.length >= 186, '');"],
  ['R2', "assert('x', k3.shortName(58425, false) === 'XGQ02A', '');"],
  ['R2', "assert('x', k3.zhName(100973) === '互联网低轨27组A星', '');"],
  ['R3', "assert('x', rawSrc.length < 800000, '');"],
  [null, "assert('x', nObj >= 0 && labs.length > 1, '');"],                 // 存在性检查 → 放过
  [null, "assert('x', nBat >= Math.ceil((nDigui + nObj) * 0.5), '');"],     // 关系式 → 放过
  [null, "assert('x', Math.ceil((nDigui + nObj) * 0.5) <= nBat, '');"],     // 关系式**写反方向** → 仍放过
  ['R1', "assert('x', 5 <= nObj, '');"],                                    // 阈值写左边 → 必须报
  [null, "assert('x', a === b && a >= 1, '');"],                            // 不变量 → 放过
  [null, "assert('x', nObj >= 2, ''); // guard-ok: 下限地板"],              // 同行豁免 → 放过
  ['R1', "// guard-ok: 上一行的豁免不算数\nassert('x', nObj >= 2, '');"],   // 隔代豁免 → 必须报
];

function selftest() {
  let bad = 0;
  FIXTURES.forEach(([want, code], i) => {
    const { findings } = lintText(code);
    const got = findings.length ? findings[0].rule.slice(0, 2) : null;
    const ok = got === want;
    if (!ok) bad++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  #${i + 1} 期望=${want || '不报'} 实得=${got || '不报'}  ${code.slice(0, 60)}`);
  });
  console.log(`\n自测：${FIXTURES.length - bad}/${FIXTURES.length} 通过`);
  return bad === 0;
}

// ---------------------------------------------------------------- CLI
// ★ 2026-12-13：**只有被直接运行时才执行 CLI**（外部调研报告 B6）。
//   这个模块会被 `smoke.mjs` import（元守卫要用 lintFiles）—— 没有主入口判断的话，
//   导入阶段就会跑一遍巡检并在有违规时 `process.exit(1)`：元守卫永远没机会报告，
//   冒烟也会在没有汇总的情况下直接退出（假绿/无汇总，两头的坏处都占了）。
const isMain = process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
const argv = isMain ? process.argv.slice(2) : [];
if (argv.includes('--selftest')) {
  process.exit(selftest() ? 0 : 1);
}

const files = argv.filter((a) => !a.startsWith('--'));
const { findings, waived, scanned } = lintFiles(files.length ? files : DEFAULT_FILES);

for (const w of waived) {
  console.log(`  ↳ 豁免 ${w.file}:${w.line}（${w.rule}）${w.text}`);
}
for (const f of findings) {
  console.log(`✗ ${f.file}:${f.line}  ${f.rule}\n    ${f.text}`);
}
console.log(
  `\n守卫写法巡检：扫描 ${scanned} 个文件｜违规 ${findings.length} 处｜豁免 ${waived.length} 处`,
);
if (findings.length) {
  console.log('提示：涉及上游数据的断言请改成「出现即正确 / 从数据反推期望 / 不变量」，');
  console.log('      确有必要保留绝对阈值时，在**同一行**末尾写 `// guard-ok: 理由`。');
  process.exit(1);
}
