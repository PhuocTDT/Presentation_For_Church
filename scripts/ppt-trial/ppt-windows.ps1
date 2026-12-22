# Phần chỉ chạy được trên Windows: cửa sổ, màn hình, phông chữ, hộp chọn file.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace PptTrial -Name Win -MemberDefinition @'
[StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string title);
[DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
[DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
[DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int index);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int max);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
public delegate bool EnumProc(IntPtr h, IntPtr l);
[DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
public static IntPtr[] TopWindows() {
    var list = new System.Collections.Generic.List<IntPtr>();
    EnumWindows(delegate(IntPtr h, IntPtr l) { list.Add(h); return true; }, IntPtr.Zero);
    return list.ToArray();
}
'@
[void][PptTrial.Win]::SetProcessDPIAware()   # toạ độ màn hình là pixel thật, không bị Windows co giãn

function Get-TrialMonitors {
    $i = 0
    foreach ($s in [System.Windows.Forms.Screen]::AllScreens) {
        $i++
        [pscustomobject]@{ Index = $i; Primary = $s.Primary; X = $s.Bounds.X; Y = $s.Bounds.Y; Width = $s.Bounds.Width; Height = $s.Bounds.Height }
    }
}

function Select-TrialFile {
    $dlg = New-Object System.Windows.Forms.OpenFileDialog
    $dlg.Title = 'Chọn file PowerPoint để thử'
    $dlg.Filter = 'PowerPoint (*.pptx;*.ppt;*.ppsx;*.pps)|*.pptx;*.ppt;*.ppsx;*.pps'
    if ($dlg.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { return $null }
    return $dlg.FileName
}

function Get-InstalledFonts { (New-Object System.Drawing.Text.InstalledFontCollection).Families | ForEach-Object { $_.Name } }

function Find-ShowWindowByClass { [PptTrial.Win]::FindWindow('screenClass', $null) }

function Move-TrialWindow($handle, $mon) {
    # 0x0040 = SWP_SHOWWINDOW, hwndInsertAfter 0 = HWND_TOP
    [void][PptTrial.Win]::SetWindowPos([IntPtr]$handle, [IntPtr]::Zero, $mon.X, $mon.Y, $mon.Width, $mon.Height, 0x0040)
}

function Get-TrialWindowRect($handle) {
    $r = New-Object 'PptTrial.Win+RECT'
    if (-not [PptTrial.Win]::GetWindowRect([IntPtr]$handle, [ref]$r)) { return $null }
    [pscustomobject]@{ X = $r.Left; Y = $r.Top; Width = $r.Right - $r.Left; Height = $r.Bottom - $r.Top }
}

# Mọi cửa sổ đang hiện (kể cả thu nhỏ) của PowerPoint / WPS. Không lấy tiêu đề cửa sổ.
function Get-OfficeWindows {
    $ids = @{}
    foreach ($proc in (Get-Process -Name POWERPNT, wpp, wps -ErrorAction SilentlyContinue)) { $ids[[int]$proc.Id] = $proc.ProcessName }
    $front = [PptTrial.Win]::GetForegroundWindow()
    foreach ($h in [PptTrial.Win]::TopWindows()) {
        $owner = [uint32]0
        [void][PptTrial.Win]::GetWindowThreadProcessId($h, [ref]$owner)
        if (-not $ids.ContainsKey([int]$owner) -or -not [PptTrial.Win]::IsWindowVisible($h)) { continue }
        $name = New-Object System.Text.StringBuilder 256
        [void][PptTrial.Win]::GetClassName($h, $name, 256)
        $r = Get-TrialWindowRect ([int64]$h)
        $min = [PptTrial.Win]::IsIconic($h)
        # bỏ cửa sổ phụ bé xíu; cửa sổ bị THU NHỎ cũng bé nhưng phải giữ lại để thấy
        if ($null -eq $r -or (-not $min -and ($r.Width -lt 100 -or $r.Height -lt 100))) { continue }
        [pscustomobject]@{ Handle = [int64]$h; Process = $ids[[int]$owner]; Class = $name.ToString()
            X = $r.X; Y = $r.Y; Width = $r.Width; Height = $r.Height
            Minimized = $min; Topmost = (([PptTrial.Win]::GetWindowLong($h, -20) -band 0x8) -ne 0); Front = ($h -eq $front) }
    }
}

# Kéo cửa sổ lên trên cùng và giữ ở đó mà không lấy bàn phím của cửa sổ đang dùng.
function Set-TrialTopmost($handle) {
    [void][PptTrial.Win]::ShowWindow([IntPtr]$handle, 4)   # SW_SHOWNOACTIVATE: cả khi đang bị thu nhỏ
    # HWND_TOPMOST (-1); SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_SHOWWINDOW
    [void][PptTrial.Win]::SetWindowPos([IntPtr]$handle, [IntPtr](-1), 0, 0, 0, 0, 0x0053)
}

function Set-ConsoleFocus { [void][PptTrial.Win]::SetForegroundWindow([PptTrial.Win]::GetConsoleWindow()) }
