param([string]$ProfileDir, [string]$Action = 'hide')
# 把使用指定 user-data-dir 的 Edge 顶层窗口隐藏 / 显示 / 统计可见数（Win32 ShowWindow）。
# 用途：cdp.mjs 启动 headed Edge 后移出屏幕 + 原生隐藏 → 屏幕上、任务栏都不出现；
#       cookie 失效需要用户点验证时再 'show' 出来。Action: hide | show | count
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class EdgeWinVis {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);

  // Only match the main browser window: class Chrome_WidgetWin_1 + non-empty title.
  // (Without this filter, IME / Mode Indicator / internal hidden widgets get ShowWindow'd too.)
  static bool IsMain(IntPtr h) {
    var cn = new System.Text.StringBuilder(128); GetClassName(h, cn, 128);
    if (cn.ToString() != "Chrome_WidgetWin_1") return false;
    var tt = new System.Text.StringBuilder(512); GetWindowText(h, tt, 512);
    return tt.Length > 0;
  }

  public static int Apply(int[] pids, int mode) {   // 0 hide / 1 show / 2 count visible
    int n = 0;
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      uint pid;
      GetWindowThreadProcessId(h, out pid);
      if (Array.IndexOf(pids, (int)pid) < 0) return true;
      if (!IsMain(h)) return true;
      if (mode == 2) { if (IsWindowVisible(h)) n++; return true; }
      if (mode == 1) {
        if (!IsWindowVisible(h)) { ShowWindow(h, 5); n++; }
        else { SetForegroundWindow(h); n++; }
      } else {
        if (IsWindowVisible(h)) { ShowWindow(h, 0); n++; }
      }
      return true;
    }, IntPtr.Zero);
    return n;
  }
}
"@
$pids = @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" |
  Where-Object { $_.CommandLine -and $_.CommandLine.Contains($ProfileDir) } |
  ForEach-Object { [int]$_.ProcessId })
if ($pids.Count -eq 0) { Write-Output 0; exit 0 }
$mode = 0
if ($Action -eq 'show') { $mode = 1 } elseif ($Action -eq 'count') { $mode = 2 }
Write-Output ([EdgeWinVis]::Apply($pids, $mode))
