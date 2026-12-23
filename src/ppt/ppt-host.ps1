# Tiến trình nền điều khiển PowerPoint / WPS cho mục Schedule "pptx". App (main.js) gửi mỗi lệnh một dòng JSON
# qua stdin và nhận mỗi sự kiện một dòng JSON ở stdout. Không in chữ có dấu ra stdout (app dịch từ mã lỗi).
# Lệnh: open {path,x,y,w,h,slide,hidden[,thumbId,thumbDir]} · next · prev · goto {slide} · hide · show · close
#       thumbs {id,path,dir}: xuất mỗi slide thành dir\slide-N.png (hình cho Preview/Live của app)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ppt-win32.ps1')

$utf8 = New-Object System.Text.UTF8Encoding($false)
$stdin = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), $utf8)
$stdout = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), $utf8)
$stdout.AutoFlush = $true
function Send($obj) { $stdout.WriteLine((ConvertTo-Json -InputObject $obj -Compress -Depth 4)) }
function Fail([string]$code, $err) { Send @{ ev = 'error'; code = $code; detail = "$($err.Exception.Message)" } }

$app = $null; $startedByUs = $false; $suite = ''
$pres = $null; $ssw = $null; $view = $null; $handle = [int64]0
$rect = $null; $hidden = $false; $lastPos = ''
$before = @(); $countsShows = $false
$job = $null; $queue = New-Object System.Collections.ArrayList   # việc xuất hình slide đang làm / đang chờ

function Close-Show {
    if ($script:job -and -not $script:job.Owns) { Stop-ThumbJob $false $true }   # đang xuất hình từ chính bài này
    if ($script:view) { try { $script:view.Exit() } catch { } }
    if ($script:pres) { try { $script:pres.Saved = -1; $script:pres.Close() } catch { } }
    $script:view = $null; $script:ssw = $null; $script:pres = $null; $script:handle = [int64]0; $script:lastPos = ''
}

function Get-Titles($pres) {
    $titles = @()
    $n = [math]::Min($pres.Slides.Count, 300)
    for ($i = 1; $i -le $n; $i++) {
        $text = ''
        try {
            foreach ($shape in $pres.Slides.Item($i).Shapes) {
                if ($shape.HasTextFrame -and $shape.TextFrame.HasText) {
                    $text = ("$($shape.TextFrame.TextRange.Text)" -replace '[\x00-\x20]+', ' ').Trim()
                    if ($text -and $text -notmatch '^\d{1,3}$') { break }
                }
            }
        } catch { }
        if ($text.Length -gt 120) { $text = $text.Substring(0, 120) }
        $titles += $text
    }
    , $titles
}

# Vị trí hiện tại; phát sự kiện khi đổi (kể cả khi người dùng bấm bút trình chiếu / bàn phím ngay trên cửa sổ chiếu).
function Send-Position {
    if (-not $script:view) { return }
    $slide = 0; $click = 0; $clicks = 0
    try { $slide = [int]$script:view.CurrentShowPosition } catch { return }
    try { $click = [int]$script:view.GetClickIndex(); $clicks = [int]$script:view.GetClickCount() } catch { }
    $key = "$slide/$click/$clicks"
    if ($key -eq $script:lastPos) { return }
    $script:lastPos = $key
    Send @{ ev = 'pos'; slide = $slide; click = $click; clicks = $clicks }
}

function Start-Show($cmd) {
    if ($script:job) {
        # cùng bài: bỏ việc đang làm dở (sẽ làm lại từ bài đang chiếu), không báo gì
        if ([string]$script:job.Cmd.id -eq [string]$cmd.thumbId) { Close-ThumbDocument; $script:job = $null }
        # bài KHÁC đang mở chỉ để lấy hình: để lại làm sau khi đóng trình chiếu (không mở hai bài cùng lúc)
        elseif ($script:job.Owns) { Close-ThumbDocument; [void]$script:queue.Insert(0, $script:job.Cmd); $script:job = $null }
    }
    Close-Show
    $script:rect = [pscustomobject]@{ X = [int]$cmd.x; Y = [int]$cmd.y; W = [int]$cmd.w; H = [int]$cmd.h }
    $script:hidden = [bool]$cmd.hidden
    try { $app = Get-PptApplication } catch { Fail 'no-powerpoint' $_; return }
    $script:suite = 'Microsoft PowerPoint'
    try { if ("$($app.Path) $($app.Name)" -match 'WPS|Kingsoft') { $script:suite = 'WPS Office' } } catch { }
    $procs = Get-OfficeProcessNames
    if ($procs.Count -and $procs -notcontains 'POWERPNT') { $script:suite = 'WPS Office' }

    $old = $null; $macrosOff = $false
    try { $old = $app.AutomationSecurity; $app.AutomationSecurity = 3; $macrosOff = $true } catch { }   # tắt macro
    try {
        $window = 0
        try { $script:pres = $app.Presentations.Open([string]$cmd.path, -1, 0, $window) }   # chỉ đọc, không cửa sổ soạn
        catch { Fail 'open-failed' $_; return }
        $show = $script:pres.SlideShowSettings
        $show.ShowType = 1
        try { $show.ShowPresenterView = 0 } catch { }
        try { $script:before = @(Get-OfficeWindowHandles); $script:ssw = $show.Run() }
        catch {
            # một số bản đòi có cửa sổ soạn thảo mới chịu trình chiếu
            try {
                $script:pres.Saved = -1; $script:pres.Close(); $script:pres = $null
                if ($macrosOff) { $app.AutomationSecurity = 3 }
                $script:pres = $app.Presentations.Open([string]$cmd.path, -1, 0, -1)
                $show = $script:pres.SlideShowSettings
                $show.ShowType = 1
                try { $show.ShowPresenterView = 0 } catch { }
                $script:before = @(Get-OfficeWindowHandles)   # gồm cả cửa sổ soạn thảo vừa mở
                $script:ssw = $show.Run()
            } catch { Fail 'show-failed' $_; Close-Show; return }
        }
    }
    finally { if ($macrosOff) { try { $app.AutomationSecurity = $old } catch { } } }
    $script:view = $script:ssw.View

    for ($i = 0; $i -lt 20 -and -not $script:handle; $i++) {
        Start-Sleep -Milliseconds 150
        $script:handle = [int64](Find-ShowWindow $script:ssw $script:before)
    }
    if (-not $script:handle) {
        # đặt vị trí qua chính chương trình (đơn vị point = 3/4 pixel ở 100%) rồi tìm lại
        try { $script:ssw.Left = $script:rect.X * 0.75; $script:ssw.Top = $script:rect.Y * 0.75
              $script:ssw.Width = $script:rect.W * 0.75; $script:ssw.Height = $script:rect.H * 0.75 } catch { }
        Start-Sleep -Milliseconds 300
        $script:handle = [int64](Find-ShowWindow $script:ssw $script:before)
    }
    if ($script:handle -and -not $script:hidden) { Set-ShowWindowFront $script:handle $script:rect }
    # Chỉ tin danh sách trình chiếu của chương trình nếu lúc này nó đếm được (một số bản không hỗ trợ)
    $script:countsShows = $false
    try { $script:countsShows = [int]$app.SlideShowWindows.Count -gt 0 } catch { }
    if ([int]$cmd.slide -gt 1) { try { $script:view.GotoSlide([int]$cmd.slide) } catch { } }
    Send @{ ev = 'opened'; count = [int]$script:pres.Slides.Count; suite = $script:suite; titles = (Get-Titles $script:pres)
            window = [bool]$script:handle; macrosOff = $macrosOff }
    Send-Position
    # chưa có hình slide cho bài này: xuất dần từ chính bài đang chiếu, mỗi vòng một slide
    if ($cmd.thumbDir) {
        for ($i = $script:queue.Count - 1; $i -ge 0; $i--) { if ([string]$script:queue[$i].id -eq [string]$cmd.thumbId) { $script:queue.RemoveAt($i) } }
        Start-ThumbExport $script:pres ([pscustomobject]@{ id = $cmd.thumbId; dir = $cmd.thumbDir }) $false
    }
}

function Get-PptApplication {
    if ($script:app) { try { $null = $script:app.Presentations.Count } catch { $script:app = $null } }   # người dùng đã tắt WPS/PowerPoint
    if (-not $script:app) {
        $wasRunning = (Get-OfficeProcessNames).Count -gt 0
        $script:app = New-PptApplication
        $script:startedByUs = -not $wasRunning
    }
    $script:app
}

# ---- Hình từng slide ----
function Close-ThumbDocument {
    if ($script:job -and $script:job.Owns) { try { $script:job.Pres.Saved = -1; $script:job.Pres.Close() } catch { } }
}
function Stop-ThumbJob([bool]$ok, [bool]$cancelled) {
    if (-not $script:job) { return }
    Close-ThumbDocument
    $id = [string]$script:job.Cmd.id
    $script:job = $null
    Send @{ ev = 'thumbs-done'; id = $id; ok = $ok; cancelled = $cancelled }
}
function Start-ThumbExport($pres, $cmd, [bool]$owns) {
    try {
        $count = [math]::Min([int]$pres.Slides.Count, 300)
        $w = 1920; $h = 1080
        try { $h = [int][math]::Round($w * $pres.PageSetup.SlideHeight / $pres.PageSetup.SlideWidth) } catch { }
        $script:job = @{ Cmd = $cmd; Pres = $pres; Owns = $owns; Next = 1; Count = $count; W = $w; H = $h }
        Send @{ ev = 'thumbs'; id = [string]$cmd.id; count = [int]$pres.Slides.Count; titles = (Get-Titles $pres) }
    } catch {
        if ($owns) { try { $pres.Close() } catch { } }
        $script:job = $null
        Send @{ ev = 'thumbs-done'; id = [string]$cmd.id; ok = $false; cancelled = $false }
    }
}
function Start-ThumbJob($cmd) {
    $old = $null; $macrosOff = $false; $doc = $null
    try { $app = Get-PptApplication }
    catch { Send @{ ev = 'thumbs-done'; id = [string]$cmd.id; ok = $false; cancelled = $false; code = 'no-powerpoint' }; return }
    try {
        try { $old = $app.AutomationSecurity; $app.AutomationSecurity = 3; $macrosOff = $true } catch { }
        try { $doc = $app.Presentations.Open([string]$cmd.path, -1, 0, 0) }        # chỉ đọc, không cửa sổ
        catch { $doc = $app.Presentations.Open([string]$cmd.path, -1, 0, -1) }    # một số bản đòi cửa sổ
    } catch { Send @{ ev = 'thumbs-done'; id = [string]$cmd.id; ok = $false; cancelled = $false }; return }
    finally { if ($macrosOff) { try { $app.AutomationSecurity = $old } catch { } } }
    Start-ThumbExport $doc $cmd $true
}
function Step-ThumbJob {
    $j = $script:job
    if ($j.Next -gt $j.Count) { Stop-ThumbJob $true $false; return }
    try { $j.Pres.Slides.Item($j.Next).Export((Join-Path ([string]$j.Cmd.dir) "slide-$($j.Next).png"), 'PNG', $j.W, $j.H) }
    catch { Stop-ThumbJob $false $false; return }
    Send @{ ev = 'thumb'; id = [string]$j.Cmd.id; index = [int]$j.Next }
    $j.Next++
}

function Invoke-PptCommand($cmd) {
    switch ([string]$cmd.cmd) {
        'open' {
            Start-Show $cmd
            if (-not $script:view -and $cmd.thumbId) {   # mở không được thì không còn ai làm hình: báo để app khỏi chờ mãi
                for ($i = $script:queue.Count - 1; $i -ge 0; $i--) { if ([string]$script:queue[$i].id -eq [string]$cmd.thumbId) { $script:queue.RemoveAt($i) } }
                Send @{ ev = 'thumbs-done'; id = [string]$cmd.thumbId; ok = $false; cancelled = $true }
            }
            return
        }
        'thumbs' { [void]$script:queue.Add($cmd); return }
        'close' { Close-Show; Send @{ ev = 'closed'; reason = 'command' }; return }
        'hide' { $script:hidden = $true; return }
        'show' { $script:hidden = $false; if ($script:handle) { Set-ShowWindowFront $script:handle $script:rect }; return }
    }
    if (-not $script:view) { return }
    switch ([string]$cmd.cmd) {
        'next' {
            # ở bước cuối của slide cuối thì đứng yên: bấm thêm sẽ ra màn đen "hết bài" rồi thoát trình chiếu
            $atEnd = $false
            try { $atEnd = ([int]$script:view.CurrentShowPosition -ge [int]$script:pres.Slides.Count) -and ([int]$script:view.GetClickIndex() -ge [int]$script:view.GetClickCount()) } catch { }
            if (-not $atEnd) { $script:view.Next() }
        }
        'prev' { $script:view.Previous() }
        'goto' { $n = [int]$cmd.slide; if ($n -ge 1 -and $n -le [int]$script:pres.Slides.Count) { $script:view.GotoSlide($n) } }
        default { return }
    }
    Send-Position
}

# Trình chiếu bị đóng từ ngoài (Esc, bấm hết bài, tắt WPS)?
function Test-ShowAlive {
    if ($script:handle -and -not (Test-ShowWindow $script:handle)) { return $false }
    try { $null = $script:view.State; $null = $script:view.CurrentShowPosition } catch { return $false }
    # có bản chỉ GIẤU cửa sổ khi thoát: không kiểm chỗ này thì sẽ kéo một trình chiếu đã đóng lên lại
    if ($script:countsShows) { try { if ([int]$script:app.SlideShowWindows.Count -eq 0) { return $false } } catch { return $false } }
    return $true
}

Send @{ ev = 'ready' }
$read = $stdin.ReadLineAsync()
try {
    while ($true) {
        $busy = $script:job -or ($script:queue.Count -and -not $script:view)
        if ($read.Wait($(if ($busy) { 0 } else { 400 }))) {
            $line = $read.Result
            if ($null -eq $line) { break }   # app đóng stdin
            if ($line.Trim()) {
                try { Invoke-PptCommand (ConvertFrom-Json -InputObject $line) }
                catch { Fail 'command-failed' $_ }
            }
            $read = $stdin.ReadLineAsync()
            continue
        }
        # đang trình chiếu thì không mở thêm bài nào chỉ để lấy hình: việc đang chờ làm sau khi đóng
        if (-not $script:job -and $script:queue.Count -and -not $script:view) {
            $next = $script:queue[0]; $script:queue.RemoveAt(0)
            try { Start-ThumbJob $next } catch { Fail 'command-failed' $_ }
        }
        if ($script:job) { try { Step-ThumbJob } catch { Stop-ThumbJob $false $false } }
        if (-not $script:view) { continue }
        try {
            if (-not (Test-ShowAlive)) { Close-Show; Send @{ ev = 'closed'; reason = 'gone' }; continue }
            if (-not $script:hidden) {
                if (-not $script:handle) {
                    $script:handle = [int64](Find-ShowWindow $script:ssw $script:before)
                    if ($script:handle) { Set-ShowWindowFront $script:handle $script:rect }
                } else { [void](Repair-ShowWindow $script:handle $script:rect) }
            }
            Send-Position
        } catch { }
    }
}
finally {
    Close-ThumbDocument; $script:job = $null
    Close-Show
    # Chỉ tắt PowerPoint/WPS nếu chính app mở nó và người dùng không mở thêm bài nào.
    if ($script:app -and $script:startedByUs) { try { if ($script:app.Presentations.Count -eq 0) { $script:app.Quit() } } catch { } }
}
