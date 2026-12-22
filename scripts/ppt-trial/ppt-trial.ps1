# Bản thử "Bước 2" của docs/plan-chieu-file.md: app có điều khiển được PowerPoint không?
#   1. Mở, next, previous, nhảy slide, đóng qua COM (lệnh nhận từng dòng qua bàn phím/stdin, app sẽ gửi y hệt).
#   2. Ép được cửa sổ trình chiếu sang đúng TV không?
#   3. Giữ được hiệu ứng theo từng lần bấm và phông chữ không?
# Không sửa file PowerPoint (mở chỉ đọc), tắt macro, không đụng các bài đang mở khác.
param([string]$Path, [int]$Monitor = 0)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
. (Join-Path $PSScriptRoot 'ppt-windows.ps1')

$report = [System.Collections.Generic.List[string]]::new()
$reportFile = Join-Path $PSScriptRoot 'ket-qua-thu-powerpoint.txt'
function Log([string]$text) { Write-Host $text; $report.Add($text) }
function Read-Line([string]$prompt) { Write-Host $prompt -NoNewline; $l = [Console]::In.ReadLine(); if ($null -eq $l) { return $null }; return $l.Trim() }

function Test-OnMonitor($handle, $mon) {
    $r = Get-TrialWindowRect $handle
    if ($null -eq $r) { return $false }
    # đúng màn hình = tâm cửa sổ nằm trong màn đó và phủ gần hết chiều ngang
    $cx = $r.X + $r.Width / 2; $cy = $r.Y + $r.Height / 2
    return ($cx -ge $mon.X -and $cx -lt ($mon.X + $mon.Width) -and $cy -ge $mon.Y -and $cy -lt ($mon.Y + $mon.Height) -and $r.Width -ge ($mon.Width * 0.9))
}

# Tay cầm (handle) của cửa sổ trình chiếu: hỏi PowerPoint trước, rồi tìm theo lớp cửa sổ, cuối cùng là cửa sổ
# phủ kín một màn hình (WPS đặt tên lớp khác). 0 = không thấy.
function Get-ShowHandle($ssw, $monitors) {
    $h = $null
    try { $h = $ssw.HWND } catch { }
    if (-not $h) { $f = Find-ShowWindowByClass; if ($f -and [int64]$f -ne 0) { $h = $f } }
    if ($h) { return [int64]$h }
    foreach ($w in @(Get-OfficeWindows)) {
        foreach ($m in $monitors) {
            if ([math]::Abs($w.X - $m.X) -le 8 -and [math]::Abs($w.Y - $m.Y) -le 8 -and $w.Width -ge ($m.Width - 16) -and $w.Height -ge ($m.Height - 16)) { return [int64]$w.Handle }
        }
    }
    return [int64]0
}

function Log-Windows([string]$when) {
    Log "Cửa sổ Office $when :"
    $list = @(Get-OfficeWindows)
    if (-not $list.Count) { Log '  (không có cửa sổ nào đang hiện)' }
    foreach ($w in $list) {
        Log ("  {0} lớp={1} {2}x{3} tại ({4},{5}){6}{7}{8}" -f $w.Process, $w.Class, $w.Width, $w.Height, $w.X, $w.Y,
            $(if ($w.Minimized) { ' THU NHỎ' } else { '' }), $(if ($w.Topmost) { ' trên-cùng' } else { '' }), $(if ($w.Front) { ' đang-được-chọn' } else { '' }))
    }
}

function Ask([string]$question) { $a = Read-Line "$question "; $report.Add("$question => $a"); return $a }

function Get-MonitorIndex($handle, $monitors) {
    if (-not $handle) { return 0 }
    foreach ($m in $monitors) { if (Test-OnMonitor $handle $m) { return $m.Index } }
    return 0
}

# Thử lần lượt 3 cách đưa cửa sổ trình chiếu sang màn đã chọn, ghi lại cách nào được.
function Move-Show($ssw, $mon, $monitors) {
    Log "Chuyển cửa sổ trình chiếu sang màn $($mon.Index):" 
    $handle = $null
    try { $handle = $ssw.HWND } catch { }
    if ($handle) {
        Move-TrialWindow $handle $mon; Start-Sleep -Milliseconds 500
        if (Test-OnMonitor $handle $mon) { Log "  Chuyển màn: ĐƯỢC (cách A: SlideShowWindow.HWND)"; return }
        Log "  Cách A (SlideShowWindow.HWND): không được"
    } else { Log "  Cách A: PowerPoint này không có SlideShowWindow.HWND" }

    $found = Find-ShowWindowByClass
    if (-not $found -or [int64]$found -eq 0) { if (-not $handle) { $found = Get-ShowHandle $ssw $monitors } }
    if ($found -and [int64]$found -ne 0) {
        $handle = [int64]$found
        Move-TrialWindow $handle $mon; Start-Sleep -Milliseconds 500
        if (Test-OnMonitor $handle $mon) { Log "  Chuyển màn: ĐƯỢC (cách B: tìm cửa sổ trình chiếu)"; return }
        Log "  Cách B (cửa sổ screenClass): không được"
    } else { Log "  Cách B: không tìm thấy cửa sổ screenClass" }

    try {
        # cách C dùng đơn vị point (1 point = 4/3 pixel ở 100%)
        $ssw.Left = $mon.X * 0.75; $ssw.Top = $mon.Y * 0.75; $ssw.Width = $mon.Width * 0.75; $ssw.Height = $mon.Height * 0.75
        Start-Sleep -Milliseconds 500
        if ($handle -and (Test-OnMonitor $handle $mon)) { Log "  Chuyển màn: ĐƯỢC (cách C: Left/Top của PowerPoint)"; return }
        Log "  Cách C (Left/Top): đã đặt, không tự kiểm được - hãy nhìn TV"
    } catch { Log "  Cách C (Left/Top): lỗi - $($_.Exception.Message)" }
}

function Show-Position($view) {
    try { Log ("  -> slide {0}, lần bấm hiệu ứng {1}/{2}" -f $view.CurrentShowPosition, $view.GetClickIndex(), $view.GetClickCount()) }
    catch { Log "  -> không đọc được vị trí (có thể đã hết bài: gõ số slide hoặc q)" }
}

$app = $null; $pres = $null; $view = $null; $wasRunning = $false
try {
    Log ("Thử điều khiển PowerPoint - " + (Get-Date -Format 'yyyy-MM-dd HH:mm'))
    if (-not $Path) { $Path = Select-TrialFile }
    if (-not $Path) { Log 'Chưa chọn file.'; return }
    $full = (Resolve-Path -LiteralPath $Path).Path
    if ([System.IO.Path]::GetExtension($full).ToLower() -notin '.pptx', '.ppt', '.ppsx', '.pps') { Log 'Chỉ nhận .pptx, .ppt, .ppsx, .pps.'; return }
    Log ("File: " + [System.IO.Path]::GetFileName($full))

    $monitors = @(Get-TrialMonitors)
    foreach ($m in $monitors) { Log ("Màn {0}: {1}x{2} tại ({3},{4}){5}" -f $m.Index, $m.Width, $m.Height, $m.X, $m.Y, $(if ($m.Primary) { ' - màn chính' } else { '' })) }
    if ($monitors.Count -lt 2) { Log 'CHỈ CÓ 1 MÀN HÌNH: câu hỏi về TV sẽ không kiểm được. Nối TV và chọn "Extend" rồi chạy lại.' }
    $second = $monitors | Where-Object { -not $_.Primary } | Select-Object -First 1
    $default = if ($second) { $second.Index } else { 1 }
    if ($Monitor -le 0) {
        $a = Read-Line "Trình chiếu ở màn số mấy? (Enter = $default) "
        $Monitor = if ($a -match '^\d+$') { [int]$a } else { $default }
    }
    $target = $monitors | Where-Object { $_.Index -eq $Monitor } | Select-Object -First 1
    if ($null -eq $target) { Log "Không có màn số $Monitor."; return }

    $wasRunning = [bool](Get-Process -Name POWERPNT, wpp, wps -ErrorAction SilentlyContinue)
    try { $app = New-Object -ComObject PowerPoint.Application }
    catch { Log "MÁY NÀY KHÔNG MỞ ĐƯỢC POWERPOINT: $($_.Exception.Message)"; return }
    Log ("PowerPoint phiên bản " + $app.Version + $(if ($wasRunning) { ' (đang mở sẵn)' } else { '' }))

    # WPS cũng nhận lệnh "PowerPoint.Application". Chỉ ghi loại, không ghi đường dẫn cài đặt.
    $suite = 'Microsoft PowerPoint'
    try { if ("$($app.Path) $($app.Name)" -match 'WPS|Kingsoft') { $suite = 'WPS Office' } } catch { }
    $procs = @(Get-Process -Name POWERPNT, wpp, wps -ErrorAction SilentlyContinue | ForEach-Object { $_.ProcessName } | Select-Object -Unique)
    if ($procs -notcontains 'POWERPNT' -and $procs.Count) { $suite = 'WPS Office' }
    Log ("Chương trình đang điều khiển: {0} (tiến trình: {1})" -f $suite, $(if ($procs.Count) { $procs -join ', ' } else { 'chưa thấy' }))

    $oldSecurity = $null
    try { $oldSecurity = $app.AutomationSecurity; $app.AutomationSecurity = 3 }   # tắt hết macro của file mở bằng lệnh
    catch { Log 'Cảnh báo: chương trình này không cho tắt macro bằng lệnh.' }
    try { $pres = $app.Presentations.Open($full, -1, 0, 0) }   # chỉ đọc, không mở cửa sổ soạn thảo
    finally { if ($null -ne $oldSecurity) { try { $app.AutomationSecurity = $oldSecurity } catch { } } }
    Log ("Mở được. Số slide: " + $pres.Slides.Count)

    $installed = @(Get-InstalledFonts)
    $missing = @()
    foreach ($f in $pres.Fonts) {
        if ($f.Name.StartsWith('+')) { continue }
        $has = $installed -contains $f.Name
        Log ("Phông: {0} - {1}{2}" -f $f.Name, $(if ($has) { 'có trên máy' } else { 'KHÔNG có trên máy' }), $(if ($f.Embedded) { ', có nhúng trong file' } else { '' }))
        if (-not $has -and -not $f.Embedded) { $missing += $f.Name }
    }
    if ($missing.Count) { Log ('Phông sẽ bị thay thế: ' + ($missing -join ', ')) }

    $show = $pres.SlideShowSettings
    $show.ShowType = 1                             # trình chiếu toàn màn hình
    try { $show.ShowPresenterView = 0 } catch { }  # không để Presenter View chiếm màn điều khiển
    try { $ssw = $show.Run() }
    catch {
        # một số bản PowerPoint đòi có cửa sổ soạn thảo mới chịu trình chiếu
        Log "  Không chạy được khi ẩn cửa sổ soạn thảo ($($_.Exception.Message)). Mở lại có cửa sổ."
        $pres.Saved = -1; $pres.Close()
        try { if ($null -ne $oldSecurity) { $app.AutomationSecurity = 3 } } catch { }
        try { $pres = $app.Presentations.Open($full, -1, 0, -1) }
        finally { if ($null -ne $oldSecurity) { try { $app.AutomationSecurity = $oldSecurity } catch { } } }
        $show = $pres.SlideShowSettings
        $show.ShowType = 1
        try { $show.ShowPresenterView = 0 } catch { }
        $ssw = $show.Run()
    }
    $view = $ssw.View
    Log 'Đã bắt đầu trình chiếu.'
    # Bước A: không dời, không đổi cửa sổ đang chọn. Chỉ nhìn xem slide có tự đứng yên trên TV không.
    Write-Host ''
    Write-Host '>>> ĐỪNG BẤM GÌ trong 6 giây, hãy nhìn TV <<<'
    Start-Sleep -Seconds 1; Log-Windows 'sau 1 giây'
    $handle = Get-ShowHandle $ssw $monitors   # lấy ngay khi slide còn hiện; lúc đã bị thu nhỏ thì khó tìm lại
    Start-Sleep -Seconds 5; Log-Windows 'sau 6 giây (chưa đụng gì)'
    # Bước B: chọn cửa sổ đen, giống lúc người điều khiển bấm vào app trên màn hình chính.
    try { Set-ConsoleFocus } catch { }
    Start-Sleep -Seconds 3; Log-Windows 'sau khi chọn cửa sổ đen'
    Write-Host ''
    $first = Ask 'A. Trong 6 giây đầu, slide có ĐỨNG YÊN trên TV không? (c/k)'
    $second = Ask 'B. Bây giờ cửa sổ đen đang được chọn, slide CÒN trên TV không? (c/k)'
    if (-not $handle) { $handle = Get-ShowHandle $ssw $monitors }
    if (-not $handle) { Log 'Không tìm được cửa sổ trình chiếu để thao tác.' }
    elseif ($second -ne 'c' -and @($monitors).Count -gt 1) {   # 1 màn: giữ trên cùng sẽ che cửa sổ đen
        Log 'Thử giữ cửa sổ trình chiếu ở trên cùng.'
        try { Set-TrialTopmost $handle } catch { Log "  LỖI: $($_.Exception.Message)" }
        Start-Sleep -Seconds 2; Log-Windows 'sau khi đặt trên cùng'
        [void](Ask 'C. Slide đã hiện lại trên TV chưa? (c/k)')
    }
    $start = Get-MonitorIndex $handle $monitors
    if ($start) { Log "Cửa sổ trình chiếu đang ở màn $start." } else { Log 'Không xác định được trình chiếu đang ở màn nào.' }
    if ($start -and $start -ne $target.Index) { Move-Show $ssw $target $monitors; try { Set-ConsoleFocus } catch { } }

    Write-Host ''
    Write-Host 'LỆNH (gõ rồi Enter):  n = tiếp   p = lùi   số = nhảy tới slide   q = đóng'
    Write-Host '                      f = kéo slide lên trên cùng   m 1 / m 2 = dời sang màn khác   i = ghi trạng thái cửa sổ'
    Write-Host '(Nếu gõ không thấy gì: bấm chuột vào cửa sổ đen này trước.)'
    while ($true) {
        $cmd = Read-Line 'Lệnh> '
        if ($null -eq $cmd -or $cmd -eq 'q') { break }
        if ($cmd -eq '') { continue }
        try {
            if ($cmd -eq 'n') { $view.Next(); Log 'Lệnh n' }
            elseif ($cmd -eq 'p') { $view.Previous(); Log 'Lệnh p' }
            elseif ($cmd -match '^\d+$') { $view.GotoSlide([int]$cmd); Log "Lệnh nhảy tới slide $cmd" }
            elseif ($cmd -match '^m\s*(\d+)$') {
                $mon = $monitors | Where-Object { $_.Index -eq [int]$Matches[1] } | Select-Object -First 1
                if ($mon) { Move-Show $ssw $mon $monitors; try { Set-ConsoleFocus } catch { }; Log-Windows "sau khi dời sang màn $($mon.Index)" } else { Write-Host 'Không có màn đó.' }
                continue
            }
            elseif ($cmd -eq 'f') { if (-not $handle) { $handle = Get-ShowHandle $ssw $monitors }; Set-TrialTopmost $handle; Log 'Lệnh f (đặt trên cùng)'; Start-Sleep -Seconds 1; Log-Windows 'sau lệnh f'; continue }
            elseif ($cmd -eq 'i') { Log-Windows 'lúc gõ i'; continue }
            else { Write-Host 'Không hiểu lệnh.'; continue }
            Start-Sleep -Milliseconds 300
            Show-Position $view
        } catch { Log "  LỖI: $($_.Exception.Message)" }
    }
}
catch { Log "LỖI: $($_.Exception.Message)" }
finally {
    if ($view) { try { $view.Exit() } catch { } }
    if ($pres) { try { $pres.Saved = -1; $pres.Close(); Log 'Đã đóng bài trình chiếu.' } catch { Log "LỖI khi đóng: $($_.Exception.Message)" } }
    # Chỉ tắt PowerPoint nếu chính script mở nó và không còn bài nào khác.
    if ($app -and -not $wasRunning) { try { if ($app.Presentations.Count -eq 0) { $app.Quit(); Log 'Đã tắt PowerPoint.' } } catch { } }

    if ($pres) {
        Write-Host ''
        Write-Host 'Trả lời giúp 3 câu (c = có, k = không, hoặc gõ ghi chú):'
        foreach ($q in '1. Lệnh n / p / số có điều khiển đúng trình chiếu không?',
                       '2. Trình chiếu có hiện đúng trên TV, không che màn điều khiển không?',
                       '3. Hiệu ứng theo từng lần bấm và phông chữ có giữ đúng không?') {
            $a = Read-Line "$q "
            $report.Add("$q => $a")
        }
    }
    [System.IO.File]::WriteAllLines($reportFile, $report, [System.Text.UTF8Encoding]::new($true))
    Write-Host ''
    Write-Host "Đã ghi kết quả vào: $reportFile"
}
