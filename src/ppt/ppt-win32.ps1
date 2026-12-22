# Phần chỉ chạy được trên Windows: cửa sổ và chương trình PowerPoint/WPS. Test thay file này bằng bản giả.
Add-Type -Namespace PfcPpt -Name Win -MemberDefinition @'
[StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr context);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string title);
[DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
[DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int index);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
public delegate bool EnumProc(IntPtr h, IntPtr l);
[DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
public static IntPtr[] TopWindows() {
    var list = new System.Collections.Generic.List<IntPtr>();
    EnumWindows(delegate(IntPtr h, IntPtr l) { list.Add(h); return true; }, IntPtr.Zero);
    return list.ToArray();
}
'@
# Toạ độ main gửi sang là pixel thật: cần "per-monitor v2" (-4), nếu không laptop 150% + TV 100% sẽ đặt lệch cửa sổ.
$perMonitor = $false
try { $perMonitor = [PfcPpt.Win]::SetProcessDpiAwarenessContext([IntPtr](-4)) } catch { }   # Windows cũ không có hàm này
if (-not $perMonitor) { [void][PfcPpt.Win]::SetProcessDPIAware() }

$script:OfficeNames = 'POWERPNT', 'wpp', 'wps'

function Get-OfficeProcessNames { @(Get-Process -Name $script:OfficeNames -ErrorAction SilentlyContinue | ForEach-Object { $_.ProcessName } | Select-Object -Unique) }

function New-PptApplication { New-Object -ComObject PowerPoint.Application }

function Get-WindowRectangle($handle) {
    $r = New-Object 'PfcPpt.Win+RECT'
    if (-not [PfcPpt.Win]::GetWindowRect([IntPtr]$handle, [ref]$r)) { return $null }
    [pscustomobject]@{ X = $r.Left; Y = $r.Top; Width = $r.Right - $r.Left; Height = $r.Bottom - $r.Top }
}

# Cửa sổ đang hiện của PowerPoint/WPS. Chụp lại ngay TRƯỚC khi bấm trình chiếu để biết cửa sổ nào là mới.
function Get-OfficeWindowHandles {
    $ids = @{}
    foreach ($p in (Get-Process -Name $script:OfficeNames -ErrorAction SilentlyContinue)) { $ids[[int]$p.Id] = $true }
    foreach ($w in [PfcPpt.Win]::TopWindows()) {
        $owner = [uint32]0
        [void][PfcPpt.Win]::GetWindowThreadProcessId($w, [ref]$owner)
        if ($ids.ContainsKey([int]$owner) -and [PfcPpt.Win]::IsWindowVisible($w)) { [int64]$w }
    }
}

# Cửa sổ trình chiếu: PowerPoint cho HWND; không có thì tìm lớp 'screenClass'; WPS đặt lớp khác nên cuối cùng lấy
# cửa sổ LỚN NHẤT của PowerPoint/WPS vừa xuất hiện. Không bao giờ nhận cửa sổ đã có từ trước (cửa sổ soạn thảo).
function Find-ShowWindow($ssw, $before) {
    try { $h = $ssw.HWND; if ($h) { return [int64]$h } } catch { }
    $h = [int64][PfcPpt.Win]::FindWindow('screenClass', $null)
    if ($h -and $before -notcontains $h) { return $h }
    $best = [int64]0; $bestArea = 0
    foreach ($w in @(Get-OfficeWindowHandles)) {
        if ($before -contains $w) { continue }
        $r = Get-WindowRectangle $w
        if ($null -eq $r -or $r.Width -lt 600 -or $r.Height -lt 400) { continue }
        if (($r.Width * $r.Height) -gt $bestArea) { $best = $w; $bestArea = $r.Width * $r.Height }
    }
    return $best
}

function Test-ShowWindow($handle) { [PfcPpt.Win]::IsWindow([IntPtr]$handle) }

# Đặt cửa sổ trình chiếu phủ kín màn đích và nằm trên cùng, KHÔNG lấy bàn phím của app.
function Set-ShowWindowFront($handle, $rect) {
    [void][PfcPpt.Win]::ShowWindow([IntPtr]$handle, 4)   # SW_SHOWNOACTIVATE: cả khi đang bị thu nhỏ
    # HWND_TOPMOST (-1); SWP_NOACTIVATE | SWP_SHOWWINDOW
    [void][PfcPpt.Win]::SetWindowPos([IntPtr]$handle, [IntPtr](-1), $rect.X, $rect.Y, $rect.W, $rect.H, 0x0050)
}

# WPS tự thu nhỏ / giấu cửa sổ trình chiếu khi người điều khiển bấm sang app: kéo nó lại.
function Repair-ShowWindow($handle, $rect) {
    $h = [IntPtr]$handle
    $topmost = ([PfcPpt.Win]::GetWindowLong($h, -20) -band 0x8) -ne 0
    if ([PfcPpt.Win]::IsIconic($h) -or -not [PfcPpt.Win]::IsWindowVisible($h) -or -not $topmost) {
        Set-ShowWindowFront $handle $rect
        return $true
    }
    return $false
}
