# Chuẩn Dữ Liệu

## Item cơ bản

Item được lưu trong library thường có dạng:

```json
{
  "id": 1234567890,
  "title": "Amazing Grace",
  "lyrics": "Line 1\nLine 2\n\nLine 3",
  "type": "song",
  "style": {
    "fontSize": "80px",
    "fontFamily": "CMG Sans",
    "color": "#ffffff",
    "textAlign": "center",
    "verticalAlign": "middle",
    "textBox": {
      "left": 48,
      "width": 864
    }
  },
  "background": null
}
```

## Quy ước migrate

- `fontColor` là field legacy, phải được chuyển sang `color`
- `fontSize` có thể từng là number hoặc chuỗi `pt`; dữ liệu mới nên là chuỗi `px`
- `migrateItem()` phải giữ tương thích ngược
- `validateItem()` phải chặn item thiếu `id`, `title`, `lyrics`

## Định dạng giàu cho bài hát (`rich`, tuỳ chọn)

- `lyrics` vẫn là chuỗi thuần và là nguồn chữ duy nhất cho mọi nơi khác (nhập/xuất, thay thế hàng loạt, đồng bộ lên điện thoại, `/setlist/`, tìm kiếm). Định dạng nằm ở trường tuỳ chọn `rich` trên bài hát; **Kinh Thánh không bao giờ có `rich`**.
- Dạng: `{ v: 1, slides: [ null | { h, marks[], bgs[], anims[] } ] }`. `slides[i]` ứng với slide thứ i của `splitSlides(lyrics)` (cùng cách tách và nhãn như `index.html`); `h` = mã băm FNV-1a của phần chữ slide đó (đã bỏ nhãn). Chữ đổi ở nơi khác → `h` lệch → chỉ slide đó mất định dạng.
- Vị trí `s`/`e` là chỉ số UTF-16 trong chữ slide (có cả `[hợp âm]`), nửa mở, được kéo về ranh giới ký tự (không cắt giữa chữ + dấu rời hay cặp surrogate).
- `marks`: `color` (`#rrggbb`), `bold`, `italic`, `underline`, `size` (8–500 px trong canvas 960×540), `font`, `shadow`, `stroke`; áp theo thứ tự mảng, cái sau đè cái trước. `bgs`: lớp nền `preset` ∈ `brush-a|brush-b|paper|pill|marker` + `color`, `opacity`, `radius`, `padding` (đệm theo CHIỀU CAO, mỗi phía, −40…80; âm = nền thấp hơn dòng chữ), `rotation`, `scale`, `dx`, `dy`, `z`, `thick` (độ dày dải marker 0.15–1), `shape` (biến thể hình 0–9; với brush: chọn lần lượt các hình mẫu) (độ mờ chỉ thuộc lớp nền). `anims`: `phase` (`in|emph|out`), `type`, `dur`, `delay`, `ease`, `dir`, `stagger`, `repeat` (-1 = vô hạn; CHỈ cho `phase: emph` — vào/ra luôn 1 lần, giá trị khác bị đưa về 1 khi đọc).
- **Không tin cậy**: `migrateItem` chạy `RichModel.sanitizeRich` (`src/editor/rich-model.js`), dựng object mới từ danh sách cho phép, kẹp miền giá trị, giới hạn số lượng (300 mark / 12 nền / 30 animation mỗi slide, 300 slide), bỏ khoá lạ. `save-song`, `importSongArray`, xuất bài và đọc thư viện đều đi qua `migrateItem`. Bài không có `rich` không bị thêm trường nào.
- **Soạn thảo** (`index.html`, hộp Edit Song): mỗi thẻ giữ `block._rich` + `block._txt`; khi chữ đổi `RichModel.remapParts` dời các dải theo phần khác nhau giữa chữ cũ và mới (gõ ngay trước đầu/sau cuối dải thì chữ mới KHÔNG thuộc dải). Tách thẻ (Enter đôi / dòng trống), nhân đôi, kéo đổi thứ tự, Undo/Redo đều mang theo định dạng. Lưu: `RichModel.composeSong` ghép từ các thẻ; nếu chữ ghép không trùng tuyệt đối với `lyrics` thì bỏ định dạng thay vì lưu sai. Mở lại: `decomposeSong`.
- **Hiển thị**: `src/editor/rich-render.js` là bộ render DUY NHẤT cho khung xem trước trong hộp soạn, hình thu nhỏ tab Slides, xem trước/màn giám sát của cửa sổ chính và `live.html` (nên Preview = Projector). Nền dựng bằng SVG phía sau chữ (brush/marker/giấy xé/dải bo), trong đó **brush dùng hình vệt sơn THẬT** từ `src/editor/brush-shapes.js` (5 vệt mềm cho `brush-a`, 4 vệt cọ khô cho `brush-b`; path chỉ M/L/Z, chuẩn hoá để hình chữ nhật lớn nhất đặt giữa trọng tâm thân vệt = [0,1000]², rồi kéo giãn không đều vào hộp chữ nên chữ luôn được che kín và nằm giữa vệt). Module được dựng lại bằng `scripts/brush-shapes/` (`extract.py` đọc toán tử vẽ của `.ai`/`.eps` Illustrator, `build_shapes.py` gom theo màu, bỏ chữ trắng/ô mẫu màu, làm phẳng Bezier, rút gọn RDP, chuẩn hoá); nguồn là bộ vector người dùng cung cấp — **phải xác nhận giấy phép trước khi phát hành**. vị trí đo bằng `Range.getClientRects`, vẽ lại sau mỗi lần chữ co/đổi cỡ. Tự co chữ dùng CHUNG `src/editor/text-fit.js` ở cả hai cửa sổ (tối đa 5 dòng hiển thị — 4 nếu khung đang hiện hợp âm và next verse bật; số dòng đếm từ hình học dòng; next verse bật thì đáy chữ ≤ y=488 của khung ảo, khung căn dưới đặt cách đáy 52px); khung chữ ở cửa sổ chính không có padding và thanh kéo nằm ngoài dòng chảy nên hình học giống hệt `#text-box` của live.html (test `preview-projector-layout.e2e.mjs`). Hoạt ảnh dùng Web Animations API; hoạt ảnh "ra" làm `live.html` chờ (tối đa 3 giây) trước khi đổi slide. Màn giám sát của cửa sổ chính hiển thị trạng thái cuối (không chạy hoạt ảnh).
- **Gửi sang Live**: payload `live-send-content` có thêm `rich` = `{marks,bgs,anims}` đã bỏ [hợp âm] có dời vị trí (`stripChordsMapped`); `live.html` vẫn lọc lại bằng `sanitizeParts`. Slide không có định dạng đi đường chữ thuần như trước. Với slide CÓ định dạng, xem trước/Live không hiện [hợp âm] (như màn chiếu); điện thoại và `/setlist/` luôn chỉ thấy chữ thuần.
- **Kinh Thánh** không có định dạng giàu: hộp soạn ẩn biểu tượng mắt/panel, nút Background Color và Reset formatting; `migrateItem` bỏ `rich` của mọi mục `type: 'bible'`.
- Lưu ý: khử trùng khi nhập (`songFingerprint`) chỉ so tên + lời, nên bài trùng chữ nhưng khác định dạng bị coi là trùng. Điện thoại và `/setlist/` chỉ thấy chữ thuần.

## Settings

Settings hiện lưu trong `settings.json`. Các field quan trọng gồm:

- `theme` (`light`/`dark`); chế độ sáng/tối của kiểu giao diện "Cổ điển" (các skin khác tự quyết định sáng/tối)
- `uiSkin` (`classic` | `mist` | `iris` | `honey` | `sage` | `midnight` | `candy` | `studio`); skin giao diện cửa sổ operator, mặc định `classic` = giao diện gốc. Giá trị lạ/thiếu → `classic` (làm sạch trong `mergeGlobalSettings`). Chỉ index.html dùng; live.html không đọc
- `uiHeader` (`a` | `b` | `c` | `d` | `e`); kiểu header cho nhóm skin tối giản (Mist/Iris/Honey/Sage/Midnight), mặc định `e`; Candy/Studio/Cổ điển bỏ qua. Giá trị lạ/thiếu → `e`
- `language` (`vi` | `en`); ngôn ngữ giao diện cửa sổ operator, mặc định `vi`. Giá trị lạ/thiếu → `vi` (làm sạch trong `mergeGlobalSettings`). `main.js` đọc để dịch menu hệ điều hành và dựng lại menu khi đổi (`save-settings`)
- `gpuAcceleration`
- `fontFamilySong`
- `fontFamilyBible`
- `fontSize`
- `color`
- `fontWeight`
- `textAlign`
- `verticalAlign`
- `textStrokeWidth`
- `textStrokeColor`
- `textMargin` (`top`, `right`, `bottom`, `left`)
- `textPadding` (`top`, `right`, `bottom`, `left`)
- `autoFitText` (`true`/`false`); tự động giảm cỡ chữ khi lyric/câu Kinh Thánh dài để không tràn khung chiếu
- `mediaPath`
- `allowSingleDisplayLiveWindow` (`true`/`false`); cho phép mở `Screen Live` khi không có màn hình phụ và hiển thị đè lên monitor trong app
- `liveDisplay` (`{ id, key }` hoặc `null` = tự động): màn hình chiếu người dùng chọn; `key` = `label|rộngxcao|internal` để nhận lại khi Windows đổi `id`
- `liveWindowUserBounds` (`x`, `y`, `width`, `height`) hoặc `null`; **do main quản lý** (renderer gửi lên bị bỏ qua), chỉ ghi khi người dùng tự kéo cửa sổ Live nhỏ. Khóa cũ `liveWindowBounds` bị xóa khi nạp
- `obsOutput` (`{ enabled, size: 8..250, bandOpacity: 0..100 }`; `size` là cỡ chữ trên khung 960×540 như Edit Song, `bandOpacity` là % độ đậm nền sau chữ, 0 = không nền; cài đặt cũ `size: 's'|'m'|'l'`, `band` được đọc thành 23/28/35 và 64/0); **do main quản lý**, đổi qua IPC `obs-set`

## Màn chiếu (Screen Live) và phụ đề dưới cho OBS

- Chọn màn (`src/live-display.js`): màn người dùng chọn → màn ngoài (TV/máy chiếu) → màn không chứa cửa sổ điều khiển. Nếu cửa sổ điều khiển đang nằm trên màn chiếu thì nó được dời sang màn còn lại. Không bao giờ toàn màn hình trên màn đang điều khiển.
- Một màn hình: cửa sổ nhỏ bằng khung Screen Monitor (`open-live-window` nhận khung đó theo tọa độ trong trang), không quá nửa vùng làm việc; có nút ✕ và phím Esc. Cắm TV vào thì tự chuyển sang toàn màn hình trên TV. Windows ở chế độ Duplicate chỉ báo một màn hình.
- Sau mỗi lần cắm/rút, main đồng bộ ngay, đồng bộ lại sau 2,5s và kiểm tra cửa sổ đã đúng màn (thử lại tối đa 2 lần).
- IPC: `list-displays` → `[{id,key,label,width,height,internal,primary,operator}]`.
- **Phụ đề dưới (OBS)** — `src/obs/`: máy chủ HTTP chỉ nghe `127.0.0.1`, cổng 17321 (bận thì 17322–17326), mặc định **tắt**. `GET /` trang phụ đề (thêm `?chroma=1` để nền xanh), `GET /events` (SSE `{text,fontFamily,band,size}`), `/fonts.css`, `/fonts/*`. Chỉ GET, kiểm `Host`, không CORS.
- Nội dung = đúng gói main chuyển cho Screen Live (`live-send-content`/`live-send-clear`), kể cả khi Screen Live đang tắt; chiếu video YouTube thì phụ đề bị xóa. Không mang nền, câu kế tiếp hay định dạng theo vùng chữ.
- IPC: `obs-get-status`, `obs-set {enabled?,band?,size?}` → `{enabled,band,size,running,url,clients,windowOpen,error}`, `obs-open-window`.
- `shortcuts`
- `defaultShortcutRows`:
  - mỗi row gồm `key1`, `key2`, `key3`, `action`
- `customShortcuts`:
  - danh sách động, mỗi row gồm `key1`, `key2`, `key3`, `action`

## Media

Media object thường có:

- `name`
- `path`
- `type` = `image` hoặc `video`

Media thật nằm trong `userData/media` hoặc folder được cấu hình bởi `mediaPath`.

## Bulk replace

- Công cụ tìm kiếm và thay thế hàng loạt trong Settings áp dụng trực tiếp lên `songs.json` và các file XML trong `app.getPath('userData')/bible-versions`
- Chế độ `Preview` chỉ đếm số match và số item/file bị ảnh hưởng, không ghi dữ liệu
- Khi áp dụng cho Bible XML, cache theo version phải bị xóa để app parse lại nội dung mới

## Bible cache

- File cache được tạo theo từng XML nguồn
- Không nên coi cache là nguồn dữ liệu duy nhất
- Khi XML đổi, cache phải được rebuild
- XML bundled mặc định nằm trong `data/` của app package
- XML do người dùng import được lưu trong `app.getPath('userData')/bible-versions`
- Metadata quản lý tên hiển thị và trạng thái ẩn của version được lưu trong `app.getPath('userData')/bible-versions.json`
- Khi load danh sách version, userData phải được ưu tiên hơn bundled defaults
- `displayName` của version có thể khác tên file XML; rename chỉ đổi metadata, không đổi file vật lý
- Xóa version `user` sẽ xóa file XML và cache liên quan; xóa version `bundled` sẽ được thực hiện bằng cách ẩn version đó khỏi UI qua metadata

## Schedule

- Schedule item có thể lưu `style` override riêng cho buổi trình chiếu mà không ghi đè style của item gốc trong library
- Khi người dùng áp `Style Template`, app có thể lưu thêm `sourceStyle`, `appliedTemplateId`, `appliedTemplateName` vào schedule item để quay lại `Style mặc định` nhanh và giữ được style đã chọn khi save/open `.bcsch`

- **Mục ảnh / video** (chiếu file, `src/schedule-media.js`): `{ type: 'image'|'video', files: [...], title, isMediaOnly: true, lyrics: '', background: null, id: null, scheduleId }`. `files` chỉ chứa **tên file trần** trong thư mục media (`image`: jpg/jpeg/png, tối đa 200, mỗi file một slide; `video`: mp4/mov/m4v/webm, đúng 1 file) — không lưu đường dẫn hay URL. Khi mở `.bcsch`, `sanitizeItem` bỏ tên có đường dẫn/sai loại và chỉ giữ các trường trên. Mở lịch trình trên máy khác cần chép file media cùng tên sang máy đó.
  - Ảnh/video **không đổi nền đang chiếu**. Gói `live-send-content` có `text` quyết định lớp ảnh: `media: {kind:'image', name, url}` khi slide ảnh đang chiếu và không Clear, ngược lại `media: null` (gỡ). OBS nhận chữ rỗng.
  - Video phát ở `#yt-layer` của `live.html` bằng `src/local-player.js`: `live-send-youtube {action:'load-media', name, start}` (main tự dựng đường dẫn trong thư mục media), `action:'hide'|'show'` cho Clear (ẩn + tạm dừng / phát tiếp). Tạm dừng và hết video giữ khung hình (không phủ rèm đen như YouTube).
  - Kéo file từ ngoài vào Schedule: preload `importDroppedMedia(files)` lấy đường dẫn bằng `webUtils.getPathForFile` (phải truyền **mảng** `File`), IPC `import-dropped-media` chỉ chép file media thường vào thư mục media hiện tại (không ghi đè file trùng tên).
  - Kéo media từ tab Media vào Schedule tạo mục ảnh/video. Mục "chỉ nền" kiểu cũ trong `.bcsch` vẫn mở và chiếu như trước.
- **Mục PowerPoint** (`src/ppt/`, chỉ Windows, cần Microsoft PowerPoint hoặc WPS Office): `{ type: 'pptx', files: ['bai.pptx'], title, isMediaOnly: true, lyrics: '', background: null, id: null, scheduleId, anim }`. Đúng 1 tên file trần (pptx/ppt/ppsx/pps; **không** nhận pptm) trong thư mục media. File được chép vào thư mục media khi thêm (nút **+PPT** ở tiêu đề khung Media, hoặc kéo thả vào Schedule), không hiện trong tab Media.
  - **Hai cách chiếu** (`anim`, ô "Giữ hiệu ứng" ở đầu khung Preview): mặc định `false` = mỗi slide là một hình chiếu trên Screen Live như mục ảnh (lớp `#media-layer`; không hiệu ứng, không chuyển cảnh, không video/âm thanh trong slide; chạy được với một màn hình; không cần cửa sổ PowerPoint/WPS lúc chiếu, chỉ cần lúc xuất hình). Hình chưa xuất xong thì màn chiếu giữ nền, có hình là tự hiện. `true` = PowerPoint/WPS tự trình chiếu (các dòng dưới về `ppt-open`, `ppt-command`, thứ tự cửa sổ, hai màn hình chỉ áp dụng cho cách này).
  - IPC: `ppt-import` (hộp thoại → `[{name,type:'pptx'}]`), `ppt-open {name, slide, hidden}` → `{ok}` | `{ok:false, error:'unsupported'|'missing-file'|'no-live'|'one-screen'|'open-failed'}`, `ppt-command {action:'next'|'prev'|'goto'|'hide'|'show'|'close', slide?}`, `ppt-edit(name)` (mở bằng chương trình mặc định), sự kiện `ppt-event`: `{ev:'opened', count, titles[], suite, window, macrosOff}` · `{ev:'pos', slide, click, clicks}` · `{ev:'closed', reason:'command'|'gone'}` · `{ev:'error', code, detail}`.
  - **Hình từng slide:** `ppt-thumbs(name)` → `{ok, pending, count, titles[], urls[]}`; khi đang làm, `ppt-event` phát thêm `{ev:'thumbs', name, count, titles}` · `{ev:'thumb', name, index, url}` · `{ev:'thumbs-done', name, ok, cancelled}`. PowerPoint/WPS xuất PNG rộng 1920px vào `userData/ppt-thumbs/<sha1(tên|cỡ|giờ sửa|w1920)>/` (`slide-N.png`, `meta.json`; giữ 20 bài). Lệnh host: `thumbs {id,path,dir}`, hoặc `open` kèm `thumbId/thumbDir` (xuất từ chính bài đang chiếu). Đang trình chiếu thì yêu cầu lấy hình bài khác xếp hàng tới khi đóng.
  - **Tiến trình nền** `src/ppt/ppt-host.ps1` (Windows PowerShell, nằm ngoài asar: `asarUnpack`), giao tiếp qua stdin/stdout mỗi dòng một JSON (`src/ppt/ppt-controller.js`). Điều khiển chương trình qua COM `PowerPoint.Application`; mở chỉ đọc, tắt macro nếu chương trình cho phép. Chiếu từ **bản sao tạm** ở `userData/ppt-show/` để không đụng file đang mở để sửa.
  - **Thứ tự cửa sổ:** trình chiếu đặt trên cùng ở màn của Screen Live, cửa sổ Live hạ xuống dưới. Clear hoặc chuyển sang mục khác → cửa sổ Live nổi lên lại. Host kiểm mỗi 0,4s: cửa sổ bị thu nhỏ/giấu (WPS) thì kéo lại, người dùng thoát trình chiếu thì báo `closed`.
  - Cần bật Screen Live và **hai màn hình** (chế độ Extend). Phím ↓/↑/Space/PageDown/PageUp và nút ◀ ▶ = một lần bấm trong PowerPoint (giữ hiệu ứng); bấm thẻ slide = nhảy slide. Phụ đề OBS không lấy chữ từ file PowerPoint. App thoát thì đóng trình chiếu; chỉ tắt PowerPoint/WPS nếu chính app mở.
- **Mục YouTube** (thử nghiệm): `{ type: 'youtube', ytId, title, isMediaOnly: true, lyrics: '', background: null, id: null, scheduleId }`. `ytId` là ID đúng 11 ký tự `[A-Za-z0-9_-]` — **không bao giờ lưu URL**. Khi mở `.bcsch`, `normalizeScheduleItem` bỏ mục có `ytId` sai và chỉ giữ đúng các trường trên (title cắt 200 ký tự). URL nhúng luôn do `src/youtube-util.js` / `live.html` dựng lại từ ID sạch (`https://www.youtube-nocookie.com/embed/<ID>`).
  - IPC: `youtube-resolve(link)` (main parse link bằng allowlist host + lấy tên qua oEmbed, lỗi mạng vẫn trả ID), `live-send-youtube({action,id?,sec?,vol?})` (allowlist `load|play|pause|stop|mute|unmute|seek|volume`, main kiểm ID/khoảng số rồi chuyển cho Live), `youtube-state` (Live → operator: chỉ số: `state` -2..5, `cur`, `dur`, `err`).
  - Iframe phát trên màn chiếu nằm trong `live.html`; `index.html` chỉ dựng iframe xem trước ở Screen Monitor (xem dưới). Cả hai CSP chỉ mở `frame-src https://www.youtube-nocookie.com`. Main gán `Referer: https://worship-official.link/` CHỈ cho yêu cầu tới `youtube-nocookie.com` (trang `file://` không có Referer → YouTube trả lỗi 153; đã kiểm chứng).
  - **Chế độ nhạc (`ytMode:'audio'`)**: Live không có iframe (main nhận `action:'stop'`), `index.html` gửi `live-send-content` với `text` = tên video, `background: null`; tiếng phát từ iframe xem trước ở Screen Monitor (không `mute`). Thanh Live điều khiển iframe đó trực tiếp (postMessage), không qua IPC. Chỉ `startYoutubeLive()` (nút GO LIVE ở Screen Monitor) chiếu YouTube.
  - `live-send-youtube` với `action:'load'` nhận thêm `start` (giây, 0..86400, main ép kiểu); `index.html` có CSP `frame-src https://www.youtube-nocookie.com` CHỈ để dựng iframe xem trước ở Screen Monitor (`sandbox="allow-scripts allow-same-origin allow-presentation"`, `controls=1&mute=1`); iframe chỉ được tạo khi người dùng bấm "Xem trước". Main gửi `live-frame-hint` (boolean) cho `live.html` để vẽ viền khi Live đè lên màn hình điều khiển.
  - **Video đã tải về** (`src/youtube-download.js`; ẩn trong bản Microsoft Store): lưu ở `<thư mục media>/youtube/<ytId>.mp4`, tên hiển thị ở `index.json` cạnh đó (nằm ngoài danh sách tab Media và không đồng bộ cloud). Công cụ ở `userData/tools` (yt-dlp, ffmpeg, ffprobe và Node.js riêng cho yt-dlp). IPC: `youtube-downloads` → `{supported, toolsReady, job, items:[{id,title,size,url}]}`; `youtube-download {id,title,installTools?}` hoặc `{updateTools:true}` → `{ok, error?, cancelled?}` (`tools-missing`, `busy`); `youtube-download-cancel`; `youtube-download-remove(id)`; sự kiện `youtube-download-progress` `{id,percent,stage}` hoặc `null`. Khi `action:'load'` mà ID đã tải, main tự thêm `file` (URL `file://`) vào gói gửi Live: `live.html` và khung xem trước phát bằng `src/local-player.js` (cùng lệnh/mã trạng thái như iframe). Renderer không gửi đường dẫn nào cho main.
  - Cần Internet và phải bật Screen Live. Chiếu bài hát khác / Clear / Stop / đóng Screen Live → tắt video.
- File schedule dùng đuôi `.bcsch`
- Nội dung là JSON
- Save/Open đi qua native dialog

## Style templates và custom fonts

- `Style Templates` được lưu trong `app.getPath('userData')/style-templates.json`
- Mỗi template lưu `id`, `name`, `scope`, và `style`
- `style.boxStyle` hỗ trợ box nền cho chữ với `enabled`, `backgroundColor`, `backgroundOpacity`, `borderColor`, `borderWidth`, `borderStyle`, `borderRadius`
- Font custom được lưu trong `app.getPath('userData')/custom-fonts/` và metadata nằm trong `app.getPath('userData')/custom-fonts.json`
- V1 chỉ hỗ trợ upload font `.ttf` và `.otf`

## Kênh Band

Mô tả theo code hiện tại (relay Cloudflare, sau GĐ2): `cloud/worker/src/worker.js`, `cloud/worker/src/room-relay.js`, `src/band-comm/relay-client.js`, `comm/mobile/app.js`. Bản LAN trước GĐ2 (server trong app, mDNS, Cloudflare Tunnel, SSE, `/api/*`) đã bị xóa khỏi code; lịch sử xem `band-comm-plan.md` và git history.

### Kết nối

- Máy operator và điện thoại đều là client nối ra `https://channel.worship-official.link`. Mỗi phòng là một Durable Object định danh bằng `room.code`; đường dẫn `/api/room/<CODE>/…`.
- UI operator: sidebar `#bandPanel` trong `index.html` (menu **Channel**, `Ctrl+Shift+B` → IPC `band-comm-toggle-panel`, hoặc tab mép trái). Khi đã đăng nhập operator, app tự khởi động relay client; kết quả đẩy về sidebar qua `band-comm-status-changed`.
- Trang điện thoại: `https://channel.worship-official.link/m/?room=<CODE>` (QR trong sidebar).

### `band-comm.json` (`userData`)

Không đi qua `src/schema.js`; `src/band-comm/store.js` tự bổ sung field thiếu khi load.

- `room`: `name`, `code` (6 ký tự từ `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, không phải bí mật), `password` (4–12 ký tự chữ+số, mặc định sinh 6 ký tự), `passwordSetAt`
- `relayAdminSecret` (32 byte hex): khóa của máy operator với relay. Trên đĩa lưu dạng mã hóa `relayAdminSecretEnc` (`safeStorage`) khi HĐH hỗ trợ; không bao giờ trả về renderer
- `cloudRoomId` (UUID): chỉ còn là giá trị dự phòng khi thiếu `room.code`; dữ liệu KV/R2 được khóa theo `room.code`
- `operatorReplies`: câu trả lời nhanh
- Field còn được chuẩn hóa nhưng relay không dùng (di sản LAN): `port`, `publicUrl`, `tunnelName`, `room.hostname`, `accountsEnabled`, `authMode`, `room.passwordRequiredWithAccounts`, `profiles`, `gallery`

### Vào phòng và token

- `POST /api/room/<CODE>/join` `{ name, code, password, profileId? }` → `{ token, clientId, room:{name}, since, profile, gallery, cloudRoomId, setlistEnabled: true }`. Sai mã trả `403 "Sai ID phòng"`, sai mật khẩu `403 "Sai mật khẩu phòng"`.
- Chống dò mật khẩu theo IP (`CF-Connecting-IP`, chỉ trong RAM của DO): 4 lần sai đầu không khóa, lần 5–9 khóa 30s, 10–19 khóa 5 phút, từ 20 khóa 30 phút (`429` + `Retry-After`).
- Token: `clientId.issued.<b64url(name)>.<b64url(profileId)>.<hmac>`, hạn 12 giờ. Đổi mật khẩu phòng → sinh secret mới, mọi token cũ hết hiệu lực.
- Operator chặn một thiết bị theo `profileId` (tự hết sau 3 ngày); token đã cấp bị từ chối ngay.
- **Tài khoản thành viên** (tạo trên portal; identity ghi KV `user:<username>`, PBKDF2 10.000 vòng): trang phone gọi `POST /api/room/<CODE>/login {code, username, password, roomPassword?}` → cùng kết quả như `/join`. Phòng của chính operator tạo tài khoản (`room:<CODE>.operatorEmail` = `user.createdBy`): không cần mật khẩu phòng. Phòng khác: `403 {needsRoomPassword:true}` cho tới khi gửi đúng `roomPassword` (ai cũng đăng ký operator được, nên tài khoản thành viên một mình không đủ). Thử sai bị giãn theo IP và theo tên đăng nhập; người bị chặn không vào lại được. Xoá tài khoản trên portal không thu hồi token đã cấp (tối đa 12 giờ; operator chặn được ngay). Các route tài khoản cũ kiểu LAN (`/join-room`, `/change-password`, `/admin/accounts/*`, IPC `band-accounts-*`) vẫn không được dùng.

### Cấu hình phòng và quyền operator

- `POST /api/room/<CODE>/admin/config` (header `X-Admin-Secret`) `{ name, code, password, cloudRoomId }`, gọi mỗi lần relay client khởi động.
- Chỉ được đặt/đặt lại `adminSecret` khi: đang giữ đúng secret, hoặc là **chủ phòng** (Cognito ID token có email trùng `operatorEmail` của phòng trong KV `GLOBAL_USERS`).
- `/admin/verify`, `/admin/gallery/*`, `/admin/backgrounds/*`, `/admin/songs/*`, `/admin/presence/*` (list, blocked, kick, block, unblock) đều yêu cầu `X-Admin-Secret`.
- `POST /admin/purge`: xóa toàn bộ dữ liệu phòng; nhận `X-Admin-Secret`, token chủ phòng, hoặc `X-Purge-Key` (secret `ADMIN_PURGE_KEY`). Xem `docs/runbooks/xoa-du-lieu-nguoi-dung.md`.

### WebSocket `/api/room/<CODE>/ws`

- Thành viên: `?token=…`; operator: header `X-Admin-Secret` (app mới dùng khi `/admin/config` trả `wsHeaderAuth: true`; `?adminSecret=…` chỉ còn cho app cũ) (danh tính cố định `clientId:'operator'`, `name:'Người chiếu máy'`).
- Client gửi: `{kind:'ping'}`; `{kind:'message', text, buttonId?}` (thành viên, ≤500 ký tự, bỏ bấm trùng trong 5 giây). Chỉ operator: `{kind:'text', text, to?}`, `{kind:'ack', clientIds, label}`, `{kind:'resolve', label, dedupKey}`.
- Relay gửi: `{kind:'envelope', envelope}`, `{kind:'hello', since, ts}` (thành viên), `{kind:'pong'}`.
- Envelope (cũng là IPC `band-comm-event`): `{ id, ts, type, from:{clientId,name}, to, refId, buttonId, dedupKey, text, meta }`. `type`: `alert` · `text` · `ack` · `resolve` · `presence` · `gallery` · `setlist` · `system`. `dedupKey` (chỉ `alert`) = chữ đã bỏ dấu, thường hóa, gộp khoảng trắng; sidebar gộp cảnh báo trùng theo khóa này. Không có mức độ ưu tiên, không có vai trò band/leader.
- **Bù tin khi kết nối lại**: `?since=<id tin cuối>` và/hoặc `&sinceTs=<ts>`. Relay giữ tối đa 120 tin (`ring`) và chỉ bù tin trong **90 giây** gần nhất (`REPLAY_MAX_AGE_MS`), nên người vào lại sau lâu không nhận tin cũ. `since` còn trong ring → các tin sau nó; không còn → chỉ tin `ts > sinceTs`; không có cả hai → không bù. Điện thoại chỉ giữ mốc trong bộ nhớ của phiên trang (không `localStorage`). Test: `test/band-replay.test.mjs`, `test/member-replay.e2e.mjs`.
- `GET /api/room/<CODE>/presence?token=` → `{clients:[{clientId,name}]}` (cần token phòng; không trả `profileId`). `GET /whoami?token=` kiểm token.

### Bộ nút cảnh báo

- Mỗi người tự tạo trên điện thoại (`localStorage`); relay giữ bản sao theo `profileId`: `GET|POST /profile?token=` `{ buttons:[{id,label,group}] }` (tối đa 60). Trang điện thoại có sẵn một bộ nút mặc định, xem mục "Nút cảnh báo mặc định" bên dưới.

### Ảnh hợp âm

- Manifest nằm trong Durable Object, bytes ở R2 `band-comm-gallery` khóa `<CODE>/<id>`; đọc ảnh qua `GET /gallery/image/<CODE>/<id>` (công khai theo id ngẫu nhiên). Bucket đặt lifecycle xóa sau 4 ngày (`expire-4d`, cấu hình trên bucket, không nằm trong repo); manifest không tự xóa theo.
- Thành viên: `GET /gallery?token=` (operator: header `X-Admin-Secret` thay token; thiếu cả hai → 401), `POST /gallery/add?token=` `{name,ext,dataB64}` (≤8MB, ≤20 lần/5 phút), `POST /gallery/remove?token=` (chỉ ảnh mình đăng), `POST /gallery/reorder?token=`.
- Manifest trả `{ images:[{id,name,mine}], updatedAt }`; `ownerId` không bao giờ được phát ra ngoài (nó là `profileId`, một bí mật của chủ).
- Operator (IPC `band-comm-gallery-list|add|remove|remove-many|clear|reorder`): thêm/xóa/sắp xếp mọi ảnh qua `/admin/gallery/*`.

### Gate đăng nhập operator (bắt buộc mọi bản cài)

- Operator đăng nhập Cognito qua Worker `band-identity` (`cloud/identity/`, `identity.worship-official.link`: `/request-access`, `/forgot-password` chỉ gửi mã 8 số (tối đa 3 lần/giờ mỗi email), `/reset-password {email,code,newPassword}` đổi mật khẩu (mã hết hạn sau 15 phút hoặc 5 lần sai; KV `pwreset:<email>` chỉ giữ hash), `/login`, `/refresh`) trước khi Kênh Band được khởi động (`main.js` kiểm `bandOperatorAuthStore.isLoggedIn()`).
- Phiên lưu ở `userData/band-comm-operator.json` (`src/band-comm/operator-auth.js`), chỉ có token, mã hóa bằng `safeStorage`.
- IPC: `band-operator-auth-status|login|new-password|logout`, `band-operator-request-access`, `band-operator-forgot-password`, `band-operator-reset-password`.
- UI: `#bandGateModal`; đăng xuất dừng relay client ngay.

### Setlist gửi từ điện thoại

- Đường chính (operator đang mở app): `POST /api/room/<CODE>/setlist?token=` `{ id?, name, items:[{type:'song', id, title?, webId?, bg?}], bg?, resendOf? }` (≤60 bài) → envelope `setlist` tới operator, trả `{ok, id, delivered}`. `main.js` phát IPC `band-comm-setlist`; sidebar hiện thẻ [Xem] / [Nạp vào Schedule]. **Nạp luôn thay thế** toàn bộ `schedule`.
- Dự phòng khi `delivered:false` (laptop tắt): hộp thư KV của Worker, TTL 7 ngày, tối đa 40 setlist/phòng.

| Endpoint | Xác thực | Ghi chú |
|---|---|---|
| `POST /setlist {roomId, setlist}` | không | rate-limit 30 lượt ghi/5 phút/phòng |
| `GET /setlist?roomId=` | `X-Admin-Secret` | marker `emp:<room>` tránh `list` KV khi hộp trống |
| `POST /setlist/ack {roomId,id}` | `X-Admin-Secret` | |
| `GET /setlist/ack?roomId=&ids=` | không | điện thoại hỏi bài nào đã nhận |
| `POST /library-sync {roomId, songs}` | `X-Admin-Secret` | desktop đẩy chỉ mục thư viện |
| `GET /library?roomId=` | `Authorization: Bearer <token phòng>` | chỉ người đã vào phòng bằng mật khẩu đọc được thư viện |
| `GET /health` | không | |

- `roomId` = `room.code`.
- `X-Admin-Secret` được kiểm theo `OPERATOR_AUTH_MODE` (`cloud/worker/wrangler.toml`): là `"enforce"` (thiếu hoặc sai header đều từ chối). Máy operator chạy app cũ hơn 3.1.10 sẽ không đồng bộ được.
- `relay-client.js` kéo hộp thư khi WebSocket mở/nối lại, thêm một vòng thưa (15 phút khi đang nối, 5 phút khi mất nối, cách nhau tối thiểu 2 phút); khử trùng theo `id` và ack từng bài.

### Trang `/setlist/` — soạn setlist, tạo bài mới, xem trước slide (sau v3.1.9)
- **Phục vụ**: `https://channel.worship-official.link/setlist/?room=<MÃ PHÒNG>` — mã nguồn `comm/setlist/` (`index.html`, `setlist.js`, `setlist.css`, `slides.js`, `fonts/CMGSans-Regular.ttf`), phục vụ qua binding `MOBILE_ASSETS` của Worker (thư mục assets là `comm/`; `/m/*` → `comm/mobile/*`, `/setlist/*` → `comm/setlist/*`). `GET /setlist` (không dấu `/`) vẫn là **API hộp thư KV** của desktop (`?roomId=`); không có `roomId` thì redirect sang trang. `/composer` cũ chỉ còn redirect 302 sang `/setlist/` (giữ `?room=`). CSP chặt, chỉ cùng origin.
- **Đăng nhập**: ID phòng + mật khẩu phòng → `POST /api/room/<CODE>/join` → token (12h), lưu `localStorage['setlist.v1']`. Mở bằng link có `?room=` thì **luôn bắt nhập mật khẩu** (giống phone `/m/`). Dùng chung `profileId` với phone nếu có. Mọi lần ghi vào thư viện máy chiếu đều qua **hộp chờ duyệt** của operator, không ghi trực tiếp.
- **Chỉ mục thư viện desktop → web** (`POST /library-sync`, KV `lib:<code>`): `songs:[{id, title, lyrics≤6000, style:{fontFamily,fontSize,color,textAlign,verticalAlign,textStrokeWidth,textStrokeColor}, bg}]` (`bg` = `mediaName` nền của bài, hoặc `null`). `style` được Worker whitelist từng trường. Desktop gọi `syncLibraryToCloud()` sau **mọi** thay đổi thư viện (save/delete/import/bulk-replace/reload-default-data) và lúc `start()`; hàm này **gom (debounce 3s)** nên import hàng loạt = 1 lượt đẩy, **thử lại lùi dần** (5s,15s,45s,2m,5m) khi 429/lỗi mạng, luôn gửi bản mới nhất đọc từ đĩa, ghi log khi lỗi (`getLibrarySyncStatus()`). Giới hạn Worker: 30 lượt ghi/5 phút/phòng (chung với setlist/ack), tối đa 3000 bài. Trang web tự tải lại thư viện mỗi 60s + nút "Làm mới".
- **Nền tuỳ chọn trong setlist**: `POST /api/room/<CODE>/setlist` (và `POST /setlist` hộp thư KV) nhận thêm `bg` (nền chung cả list) và `items[].bg` (nền riêng bài) — **tên file ảnh** trong thư viện media máy chiếu, tên khớp `GET /backgrounds` `items[].name`. Relay/Worker làm sạch bằng `cleanBgName` (bỏ ký tự điều khiển và `< > / \ : * ? " |`, ≤200); rỗng/không hợp lệ thì **không có** trường. Lịch sử `slHistory` lưu `bg` + `items[].bg`, `GET /setlists/history` trả lại. Envelope `setlist` mang `meta.bg` + `meta.items[].bg`; `relay-client.js` `ingestSetlist` giữ `bg`. Desktop `loadSetlistIntoSchedule`: bài lấy `items[].bg` rồi `bg` chung, khớp tên không phân biệt hoa thường trong `mediaLibrary` (chỉ ảnh) → gán `item.background`; không tìm thấy thì giữ nền mặc định. Test: `test/setlist-bg.test.mjs`.
- **Lịch sử setlist đã gửi (tab "Đã gửi")** — Durable Object, storage `slHistory` (chung cả phòng, tối đa 50 bản, dọn bản quá 90 ngày kể từ lần gửi cuối). `POST /api/room/<CODE>/setlist?token=` (đường gửi có token) **luôn ghi** 1 bản `{id,name,items,by,submitter,ts,lastSentAt,sendCount,lastBy}` (items đã lọc như setlist: không mang lời). Body nhận thêm `resendOf` = id lịch sử của setlist được gửi lại: id gửi đi vẫn là id MỚI (desktop khử trùng theo `id` nên gửi lại cùng id sẽ bị bỏ qua) nhưng relay cập nhật bản cũ (`sendCount++`, `lastSentAt`, `lastBy`) thay vì thêm bản sao; `resendOf` trỏ bản không tồn tại → lưu như bản mới. `GET /setlists/history?token=` → `{setlists:[…, mine]}` mới gửi nhất trước; `POST /setlists/history/delete?token=` `{id}` — chỉ người gửi (cùng `profileId`/`clientId`) xoá được (`403`/`404` khác). Chỉ đường có token được ghi lịch sử; lần gửi dự phòng qua hộp thư KV ẩn danh (`POST /setlist`) thì không (nhưng trang web gọi đường có token trước nên vẫn được lưu). Trang `/setlist/` có tab "Đã gửi" (giữa "Soạn setlist" và "Bài mới"): **Gửi lại** (xác nhận → id mới + `resendOf`), **Mở để sửa** (đưa vào tab Soạn setlist, hỏi nếu đang có nháp), **Xoá** (chỉ bản của mình). Test: `test/setlist-history.test.mjs`.
- **Bài hát mới (web → desktop)** — luồng: **tạo → lưu vào danh sách chung ngay → thêm vào setlist → operator duyệt LÚC NẠP setlist**. Không có bước duyệt riêng lẻ/thẻ thông báo riêng. Durable Object, storage `songInbox`:
  - `POST /api/room/<CODE>/song-submit?token=` `{ webId, title, lyrics }` → `{ok, duplicate, song:{webId,title,slides,status,reason,songId,ts}}`. Bài **lưu ngay** (`status:'pending'`). `webId` do web sinh (`/^[A-Za-z0-9_-]{8,64}$/`), **idempotent** (gửi lại = `duplicate:true`; người khác dùng `webId` → `409`). Chuẩn hoá lời: CRLF→LF, cắt khoảng trắng cuối dòng, **một hoặc nhiều dòng trống = 1 ngắt slide (`\n\n`)**, bỏ khối rỗng, bỏ ký tự điều khiển (web `comm/setlist/slides.js` và relay `normalizeSongLyrics` phải giống hệt — có test so khớp). Tiêu đề ≤200, lời ≤6000. Hạn mức: ≤10 bài/giờ/thành viên (theo `profileId`), ≤50 bài chờ/phòng (`429`). **Không** phát envelope/thẻ báo cho operator.
  - `GET /api/room/<CODE>/songs/web?token=` → danh sách **chung cho cả phòng**: bài `pending` + bài `approved` trong 10 phút gần nhất (cầu nối tới khi desktop đồng bộ), kèm `lyrics`, `by`, `mine`; bài bị từ chối không hiện. Trang `/setlist/` gộp với thư viện desktop (khử trùng theo `webId` — chỉ mục thư viện có trường `webId` cho bài đã duyệt) để ai cũng tìm, xem trước và thêm vào setlist được; nhãn "Mới · chờ duyệt".
  - `GET /api/room/<CODE>/songs/mine?token=` → chỉ bài của chính mình (không có `lyrics`), kèm `status/reason/songId`.
  - **Setlist mang `webId`**: item bài web là `{type:'song', id:'web:<webId>', title, webId}`. `webId` đi qua cả đường relay (`POST /setlist`) lẫn hộp thư KV (`/setlist`), được validate theo regex trên; **lời KHÔNG đi theo setlist** (chống tiêm lời tuỳ ý) — desktop lấy lời từ relay.
  - Operator (`X-Admin-Secret`): `GET /admin/songs/pending` → bài `pending` kèm `lyrics` + `from`; `POST /admin/songs/resolve` `{webId, action:'approve'|'reject', reason?, songId?}` (idempotent, đổi ý → `409`). Bài `pending` quá **30 ngày** (chưa ai đưa vào setlist) tự dọn; bản đã xử lý giữ 7 ngày.
  - **Desktop** (`index.html`): thẻ setlist ghi "🆕 N bài mới do thành viên tạo — sẽ hỏi duyệt khi bạn bấm Nạp". Bấm **Nạp** → xác nhận thay thế Schedule → với các item có `webId` chưa có trong thư viện (`origin.webId`), gọi IPC `band-song-pending` rồi mở **hộp "Duyệt N bài mới trước khi nạp setlist"**: mỗi bài mặc định **Duyệt** (Xem slide / Từ chối kèm lý do). **Xác nhận & nạp**: bài duyệt → IPC `save-song` với `origin:{webId, from}` (lưu thư viện + đồng bộ lên web + tự `resolve approve`), bài từ chối → IPC `band-song-reject` và **bị bỏ khỏi Schedule** (không có mục rỗng); **Hủy** → không nạp, bài vẫn chờ. Bài web đã duyệt từ trước thì nạp thẳng, không hỏi lại. `main.js` `save-song` chống trùng theo `origin.webId` (duyệt 2 lần vẫn 1 bài), gán `id = Date.now()` (số — web không đặt id vì `main.js` so sánh `===`) và `resolve approve` cả khi gặp bản trùng; `band-song-pending` tự chữa bài đã có trong thư viện mà relay chưa kịp ghi approved. Trường `origin` được lưu trong `songs.json`.
- **Ảnh nền cho preview (desktop → web, chỉ ảnh)**: bucket R2 **riêng** `band-comm-backgrounds` (binding `BGS`, KHÔNG hết hạn 4 ngày như bucket gallery; tạo 1 lần bằng `wrangler r2 bucket create band-comm-backgrounds`). Desktop (`main.js` `listBackgroundImagesForCloud`/`makeBackgroundThumbForCloud`, `relay-client.js` `syncBackgroundsToCloud`) quét thư mục media, lấy `.jpg/.jpeg/.png`, thu nhỏ ~960px JPEG ≤400KB bằng `nativeImage`, so với manifest (`key` = sha1(tên|size|mtime)) rồi chỉ tải ảnh thiếu/đổi và xoá ảnh đã bỏ. Chạy: sau khi kết nối (5s), sau `import-media`, mỗi 10 phút. DO: `GET /admin/backgrounds/list`, `POST /admin/backgrounds/put {name,key,dataB64}` (chỉ JPEG ≤400KB, ≤200 ảnh/phòng; id mới mỗi lần đổi ảnh), `POST /admin/backgrounds/remove {ids}`; thành viên: `GET /api/room/<CODE>/backgrounds?token=` → `{items:[{id,name}]}` (không lộ `key`); ảnh: `GET /backgrounds/image/<CODE>/<id>` (công khai theo id ngẫu nhiên, cache 1 ngày, giống gallery). Video bị bỏ qua.
- **Trang phone `/m/` ↔ `/setlist/`**: nút "📋 Setlist" của `/m/` chuyển sang trang `/setlist/` (không còn khối soạn setlist nhúng trong `/m/`). Link **không** kèm `?room=`: `/setlist/` tự nhận lại phiên đăng nhập của `/m/` (cùng origin, `localStorage['bandcomm.v1']`) và vẫn kiểm tra token bằng `/whoami` — hết hạn thì về màn đăng nhập. `comm/mobile/app.js` dùng `CLOUD_API_BASE = location.origin` (cùng Worker phục vụ trang), nên chạy được trên relay local.
- **Sắp xếp thứ tự ảnh hợp âm** (dùng chung cả phòng): `POST /api/room/<CODE>/gallery/reorder?token=` `{ids:[…]}` (thành viên, ≤500 id, ≤30 lần/5 phút/người) và `POST /admin/gallery/reorder` (operator). Id lạ/trùng bị bỏ qua, ảnh không có trong `ids` được giữ ở cuối (không bao giờ mất ảnh), rồi phát envelope `gallery`. Thành viên chỉ đổi được **thứ tự**, quyền xoá ảnh vẫn theo `ownerId`. UI: phone — nút "↕ Sắp xếp" mở bảng ▲▼ làm việc trên bản sao và gửi 1 lần khi bấm "Lưu thứ tự"; operator — ▲▼ + kéo-thả trong popup "Kết nối" (IPC `band-comm-gallery-reorder`, đã có sẵn nhưng trước đây chưa có UI).
- **Nút cảnh báo mặc định trên phone**: bộ mặc định (`DEFAULT_BUTTONS`) chỉ được nạp cho thiết bị hoàn toàn mới nên điện thoại đã có nút tự tạo không có chúng. Giờ mỗi thiết bị được **bổ sung 1 lần** (`state.defaultsMergedV1`) các nút mặc định còn thiếu mà không đụng nút tự tạo: bỏ qua nút trùng id hoặc trùng nhãn, tôn trọng nút mặc định người dùng đã xoá (`state.deletedDefaults`); nút "Nút mặc định" thêm lại tất cả khi cần. Bộ nút lưu lên server theo `profileId` như trước.
- **Gói nội dung sang cửa sổ Live** (`live-send-content`, dựng ở `prepareLivePayload` trong `index.html`): ngoài `text/style/background/nextVerse` còn có **`reserveNextVerse`** (boolean = cài đặt "next verse" đang bật). Slide cuối có `nextVerse` rỗng nên Live không thể suy ra "bật" từ nội dung. Khi `true` và khung chữ tự canh (`style.textBox.top == null`), `live.html` (và `fitTextToBox` của `index.html` cho xem trước/Preview/màn giám sát) chừa chỗ ở đáy: đáy khối chữ ≤ `NEXT_VERSE_SAFE_BOTTOM` (488 trong khung ảo 960×540; thanh next verse bắt đầu ~491). Tắt hoặc khung kéo tay: hành vi cũ. Gói chỉ mang cờ (không có chữ/kiểu) thì Live co lại chữ đang hiện.
- Gói có chữ còn mang **`paragraph`** (boolean, đặt ở `sendToLiveWindow`): `true` với slide Kinh Thánh → `TextFit` không giới hạn số dòng (chỉ co theo khung 454px); bài hát vẫn tối đa 5 dòng (hoặc bằng số dòng cứng). Xem trước/Screen Monitor/Edit đặt cùng quy tắc qua `data-paragraph`. Live đo lại khi font nạp xong (`document.fonts` `loadingdone`).
- **Preview slide** (web, `setlist.js`): bản sao hình học của `live.html` — canvas ảo 960×540 co theo `scale(w/960)`, hộp chữ `left:48 width:864 max-height:454`, `pre-wrap`, line-height 1.4, đậm, `-webkit-text-stroke` + `paint-order: stroke fill`, vòng giảm cỡ chữ 1px tới khi vừa; bỏ `[chord]` và nhãn đầu khối (quy tắc nhãn y hệt desktop `splitSlideLabel`: dòng đầu là nhãn khi CẢ DÒNG là nhãn — `Verse 1`, `Điệp khúc`, `Chorus x2`, `Kết` — hoặc `Nhãn: lời`; dòng lời bắt đầu bằng "Kết thúc…/Endless…" không phải nhãn). Dùng `style` + nền của bài nếu có. Chỉ để ước lượng bố cục.
