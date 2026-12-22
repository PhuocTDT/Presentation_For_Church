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

function Set-ConsoleFocus { [void][PptTrial.Win]::SetForegroundWindow([PptTrial.Win]::GetConsoleWindow()) }
