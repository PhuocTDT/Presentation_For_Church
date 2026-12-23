/* Tách từ index.html (CSP không cho script viết thẳng trong trang). */
// --- Configuration & Global State ---

// Shared line-height for every text render (editor / preview / screen monitor /
// real Screen Live window). Keep in sync with live.html's .lyrics-text line-height
// so all screens stay identical in format.
const LIVE_LINE_HEIGHT = '1.4';

let songLibrary = [];
let bibleVersions = [];
let bibleVersionManagerList = [];
let styleTemplates = [];
let customFonts = [];
let bibleLibrary = [];    // Current active Bible version chapters
let savedBibleList = [];  // Dynamic Bible edits from bible.json
let schedule = [];
let mediaLibrary = [];
let currentLibraryTab = 'songs';
let systemFonts = [];

let currentEditingSong = null;
let songEditorLastSavedFingerprint = null;
let currentScheduleIndex = -1;
let currentSlides = [];
let currentPreviewIndex = -1;
let liveTextCleared = false;   // nút Clear đang bật: Live chỉ còn nền, kể cả khi đổi slide/bài/câu
let currentLiveScheduleIndex = -1;
let currentLiveSlideIndex = -1;
let isLiveWindowOpen = false;
let selectedTemplateId = 'default';
let pendingPreviewTemplateStyle = null;
let pendingPreviewTemplateId = 'default';
let currentPreviewBaseStyle = null;
let currentStyleTemplateEditingId = null;
let styleEditorDirty = false; // true khi user đã sửa form Style nhưng chưa Apply/Save

// State cho các màn hình khác nhau
let currentPreviewStyle = null; // Style của bài hiện đang ở preview
let currentLiveStyle = null;    // Style của bài hiện đang ở live
let editorStyle = null;
let currentPreviewBackground = null; // Background đang hiển thị ở preview
let currentLiveBackground = null; // Background đang phát ở live/screen live
let shortcutActionMap = {};
let monitorVisibility = { preview: true, live: true, media: true };

function isMacPlatform() {
    const platform = (navigator.platform || navigator.userAgent || '').toLowerCase();
    return platform.includes('mac');
}

const PRIMARY_SHORTCUT_KEY = isMacPlatform() ? 'Cmd' : 'Ctrl';

const SHORTCUT_ACTIONS = [
    { id: 'open-settings', label: 'Mở Cài đặt (Settings)' },
    { id: 'import-file', label: 'Nhập file (Import)' },
    { id: 'save-schedule', label: 'Lưu Schedule' },
    { id: 'open-schedule', label: 'Mở Schedule' },
    { id: 'toggle-live-window', label: 'Trình chiếu Live (Bật/Tắt)' },
    { id: 'clear-live', label: 'Xóa màn hình Live' },
    { id: 'add-selected-to-schedule', label: 'Thêm vào Schedule' },
    { id: 'remove-selected-from-schedule', label: 'Xóa khỏi Schedule' },
    { id: 'focus-search', label: 'Tìm kiếm' },
    { id: 'go-preview', label: 'Xem trước (Preview)' },
    { id: 'go-live', label: 'Trình chiếu (Live)' },
    { id: 'live-current', label: 'Live hiện tại' },
    { id: 'background-1', label: 'Hình nền 1' },
    { id: 'background-2', label: 'Hình nền 2' },
    { id: 'tab-bible', label: 'Tab Kinh Thánh' },
    { id: 'tab-song', label: 'Tab Bài hát' },
    { id: 'new-schedule', label: 'Tạo Schedule mới' },
    { id: 'new-song', label: 'Tạo Bài hát mới' },
    { id: 'import-media', label: 'Nhập Media' },
    { id: 'quit-app', label: 'Thoát ứng dụng' },
    { id: 'close-live-window', label: 'Tắt màn hình Live' },
    { id: 'next-slide', label: 'Slide tiếp theo' },
    { id: 'prev-slide', label: 'Slide trước đó' }
];

const DEFAULT_SHORTCUT_ROWS = [
    { key1: PRIMARY_SHORTCUT_KEY, key2: '', key3: 'O', action: 'import-file' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: '', key3: 'S', action: 'save-schedule' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: '', key3: 'L', action: 'toggle-live-window' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: 'Shift', key3: 'L', action: 'close-live-window' },   // không dùng Ctrl+Esc: Windows giữ cho menu Start
    { key1: PRIMARY_SHORTCUT_KEY, key2: '', key3: 'H', action: 'clear-live' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: 'Shift', key3: 'A', action: 'add-selected-to-schedule' },
    { key1: '', key2: '', key3: 'Delete', action: 'remove-selected-from-schedule' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: '', key3: 'F', action: 'focus-search' },
    { key1: '', key2: '', key3: 'ArrowRight', action: 'next-slide' },
    { key1: '', key2: '', key3: 'ArrowLeft', action: 'prev-slide' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: '', key3: 'Enter', action: 'go-preview' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: 'Shift', key3: 'Enter', action: 'go-live' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: '', key3: '1', action: 'tab-bible' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: '', key3: '2', action: 'tab-song' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: 'Alt', key3: '1', action: 'background-1' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: 'Alt', key3: '2', action: 'background-2' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: 'Shift', key3: 'Q', action: 'quit-app' },
    { key1: PRIMARY_SHORTCUT_KEY, key2: 'Shift', key3: 'P', action: 'open-settings' }
];

const bibleBookMap = {
    "Genesis": "Sáng Thế Ký", "Exodus": "Xuất Ê-díp-tô Ký", "Leviticus": "Lê-vi Ký", "Numbers": "Dân Số Ký", "Deuteronomy": "Phục Truyền Luật Lệ Ký",
    "Joshua": "Giô-suê", "Judges": "Các Quan Xét", "Ruth": "Ru-tơ", "1 Samuel": "1 Sa-mu-ên", "2 Samuel": "2 Sa-mu-ên",
    "1 Kings": "1 Các Vua", "2 Kings": "2 Các Vua", "1 Chronicles": "1 Sử Ký", "2 Chronicles": "2 Sử Ký", "Ezra": "Ê-xơ-ra",
    "Nehemiah": "Nê-hê-mi", "Esther": "Ê-xơ-tê", "Job": "Gióp", "Psalm": "Thi Thiên", "Psalms": "Thi Thiên", "Proverbs": "Châm Ngôn",
    "Ecclesiastes": "Truyền Đạo", "Song of Solomon": "Nhã Ca", "Isaiah": "Ê-sai", "Jeremiah": "Giê-rê-mi", "Lamentations": "Ca Thương",
    "Ezekiel": "Ê-xê-chi-ên", "Daniel": "Đa-ni-ên", "Hosea": "Ô-sê", "Joel": "Giô-ên", "Amos": "A-mốt",
    "Obadiah": "Áp-đia", "Jonah": "Giô-na", "Micah": "Mi-chê", "Nahum": "Na-hum", "Habakkuk": "Ha-ba-cúc",
    "Zephaniah": "Sô-phô-ni", "Haggai": "A-ghê", "Zechariah": "Xa-cha-ri", "Malachi": "Ma-la-chi", "Matthew": "Ma-thi-ơ",
    "Mark": "Mác", "Luke": "Lu-ca", "John": "Giăng", "Acts": "Công Vụ Các Sứ Đồ", "Romans": "Rô-ma",
    "1 Corinthians": "1 Cô-rinh-tô", "2 Corinthians": "2 Cô-rinh-tô", "Galatians": "Ga-la-ti", "Ephesians": "Ê-phê-sô", "Philippians": "Phi-líp",
    "Colossians": "Cô-lô-se", "1 Thessalonians": "1 Tê-sa-lô-ni-ca", "2 Thessalonians": "2 Tê-sa-lô-ni-ca", "1 Timothy": "1 Ti-mô-thê", "2 Timothy": "2 Ti-mô-thê",
    "Titus": "Tít", "Philemon": "Phi-lê-môn", "Hebrews": "Hê-bơ-rơ", "James": "Gia-cơ", "1 Peter": "1 Phi-e-rơ",
    "2 Peter": "2 Phi-e-rơ", "1 John": "1 Giăng", "2 John": "2 Giăng", "3 John": "3 Giăng", "Jude": "Giu-đe",
    "Revelation": "Khải Huyền"
};
function createDefaultGlobalSettings() {
    return {
        theme: 'light',
        uiSkin: 'classic',   // skin giao diện operator (src/css/ui-themes.css); 'classic' = giao diện hiện tại
        uiHeader: 'e',       // kiểu header a|b|c|d|e (chỉ nhóm tối giản)
        language: 'vi',      // ngôn ngữ giao diện: 'vi' (gốc) | 'en' (src/i18n)
        gpuAcceleration: true,
        fontFamilySong: 'CMG Sans',
        fontFamilyBible: 'Times New Roman',
        fontSize: '80px',
        color: '#ffffff',
        fontWeight: 'bold',
        textAlign: 'center',
        verticalAlign: 'middle',
        textStrokeWidth: 5,
        textStrokeColor: '#000000',
        textMargin: { top: 0, right: 0, bottom: 0, left: 0 },
        textPadding: { top: 0, right: 0, bottom: 0, left: 0 },
        mediaPath: '',
        allowSingleDisplayLiveWindow: true,
        showNextVerse: true,
        autoFitText: true,
        liveDisplay: null,
        shortcuts: {
            nextSlide: 'ArrowRight',
            prevSlide: 'ArrowLeft',
            clearScreen: 'Escape'
        },
        defaultShortcutRows: DEFAULT_SHORTCUT_ROWS.map(row => ({ ...row })),
        customShortcuts: [
            { key1: '', key2: '', key3: '', action: '' },
            { key1: '', key2: '', key3: '', action: '' },
            { key1: '', key2: '', key3: '', action: '' }
        ]
    };
}

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function ensureSelectHasOption(select, value) {
    if (!select || !value) return;
    const exists = Array.from(select.options).some(o => o.value === value);
    if (!exists) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        select.appendChild(option);
    }
}

function populateFontSelectors(fonts = []) {
    const fallbackFonts = ['Arial', 'Tahoma', 'Times New Roman', 'Verdana', 'Calibri', 'Georgia', 'CMG Sans'];
    const customFontNames = (customFonts || []).map(font => font.displayName).filter(Boolean);
    const merged = [...new Set([...(fonts || []), ...customFontNames, ...fallbackFonts])].sort((a, b) => a.localeCompare(b));
    systemFonts = merged;

    const selectors = [
        document.getElementById('font-family'),
        document.getElementById('settings-font-family-song'),
        document.getElementById('settings-font-family-bible'),
        document.getElementById('style-template-font-family')
    ].filter(Boolean);

    const optionsHtml = merged
        .map(font => `<option value="${escapeHtml(font)}">${escapeHtml(font)}</option>`)
        .join('');

    selectors.forEach(select => {
        const currentValue = select.value;
        select.innerHTML = optionsHtml;
        ensureSelectHasOption(select, currentValue);
        if (currentValue) select.value = currentValue;
        applySelectedFontToControl(select);
        if (select.id === 'style-template-font-family') {
            renderTemplateFontPicker();
        }
    });
}

function applySelectedFontToControl(select) {
    if (!select) return;
    const selectedFont = select.value || 'Arial';
    select.style.fontFamily = `'${selectedFont}', sans-serif`;
}

function syncTemplateFontPickerLabel() {
    const select = document.getElementById('style-template-font-family');
    const label = document.getElementById('style-template-font-trigger-label');
    if (!select || !label) return;
    const selectedFont = select.value || 'Arial';
    label.textContent = selectedFont;
    label.style.fontFamily = `'${selectedFont}', sans-serif`;
}

function renderTemplateFontPicker() {
    const select = document.getElementById('style-template-font-family');
    const dropdown = document.getElementById('style-template-font-dropdown');
    if (!select || !dropdown) return;
    dropdown.innerHTML = '';
    Array.from(select.options).forEach(option => {
        const font = option.value;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `font-picker-option${select.value === font ? ' active' : ''}`;
        button.textContent = font;
        button.style.fontFamily = `'${font}', sans-serif`;
        button.addEventListener('click', () => selectTemplateFont(font));
        dropdown.appendChild(button);
    });
    syncTemplateFontPickerLabel();
}

function toggleTemplateFontPicker(forceOpen = null) {
    const dropdown = document.getElementById('style-template-font-dropdown');
    if (!dropdown) return;
    const shouldOpen = forceOpen == null ? dropdown.classList.contains('hidden') : !!forceOpen;
    dropdown.classList.toggle('hidden', !shouldOpen);
}

function selectTemplateFont(fontValue) {
    const select = document.getElementById('style-template-font-family');
    if (!select) return;
    ensureSelectHasOption(select, fontValue);
    select.value = fontValue;
    applySelectedFontToControl(select);
    renderTemplateFontPicker();
    toggleTemplateFontPicker(false);
    updateStyleTemplatePreview();
}

function injectCustomFonts(fonts = []) {
    const styleId = 'custom-font-face-style';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
    }
    const escapeCssString = (value = '') => String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    styleEl.textContent = (fonts || []).map(font => {
        const family = escapeCssString(font.displayName || '');
        const url = font.url || '';
        const format = font.format || 'truetype';
        if (!family || !url) return '';
        return `@font-face { font-family: '${family}'; src: url('${url}') format('${format}'); font-display: swap; }`;
    }).join('\n');
}

async function loadCustomFonts() {
    try {
        const fonts = await window.electronAPI.loadCustomFonts();
        customFonts = Array.isArray(fonts) ? fonts : [];
        injectCustomFonts(customFonts);
        populateFontSelectors(systemFonts);
    } catch (e) {
        console.error('Failed to load custom fonts:', e);
    }
}

async function loadSystemFonts() {
    try {
        const fonts = await window.electronAPI.loadSystemFonts();
        populateFontSelectors(Array.isArray(fonts) ? fonts : []);
    } catch (e) {
        console.error('Failed to load system fonts:', e);
        populateFontSelectors([]);
    }
}

const DEFAULT_STYLE_TEMPLATE_ID = 'default';

function getDefaultStyleTemplate() {
    return {
        id: DEFAULT_STYLE_TEMPLATE_ID,
        name: 'Mặc định',
        scope: 'both',
        style: normalizeSlideStyle(createDefaultSlideStyle('song'))
    };
}

function renderStyleTemplateManagerRow(template, isDefaultRow = false) {
    const isActive = currentStyleTemplateEditingId === template.id;
    const scopeLabel = isDefaultRow ? 'BASE' : (template.scope || 'both');
    return `
        <button type="button" class="w-full text-left border rounded-md px-2 py-2 transition-colors ${isActive ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-slate-300'}" ${isDefaultRow ? 'data-default-row' : `data-template-id="${escapeHtml(template.id)}"`}>
            <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-semibold text-slate-900 truncate">${escapeHtml(template.name)}</span>
                <span class="text-[9px] uppercase text-slate-400 shrink-0">${escapeHtml(scopeLabel)}</span>
            </div>
            <div class="mt-1 flex items-center gap-2 text-[9px] text-slate-500">
                <span class="template-swatch" style="background:${escapeHtml((template.style && template.style.color) || '#ffffff')}"></span>
                <span>${escapeHtml((template.style && template.style.fontFamily) || 'CMG Sans')}</span>
            </div>
        </button>`;
}

function renderStyleTemplateManagerList() {
    const wrap = document.getElementById('style-template-manager-list');
    if (!wrap) return;
    const filter = document.getElementById('style-template-scope-filter')?.value || 'all';
    const visibleTemplates = (styleTemplates || []).filter(template => filter === 'all' || template.scope === filter);
    // "Mặc định" luôn đứng đầu danh sách, không phụ thuộc filter
    const defaultRow = renderStyleTemplateManagerRow(getDefaultStyleTemplate(), true);
    const templateRows = visibleTemplates.length
        ? visibleTemplates.map(template => renderStyleTemplateManagerRow(template)).join('')
        : '<div class="text-[11px] text-slate-400 italic px-1">Chưa có template tùy chỉnh nào.</div>';
    wrap.innerHTML = defaultRow + templateRows;
    wrap.querySelectorAll('[data-default-row]').forEach((b) => b.addEventListener('click', () => selectDefaultStyleForEdit()));
    wrap.querySelectorAll('[data-template-id]').forEach((b) => b.addEventListener('click', () => selectStyleTemplateForEdit(b.dataset.templateId)));
}

function selectStyleTemplateForEdit(templateId) {
    const template = getStyleTemplateById(templateId);
    if (!template) return;
    currentStyleTemplateEditingId = template.id;
    renderStyleTemplateManagerList();
    loadStyleTemplateIntoForm(template);
}

function selectDefaultStyleForEdit() {
    loadStyleTemplateIntoForm(getDefaultStyleTemplate());
    currentStyleTemplateEditingId = DEFAULT_STYLE_TEMPLATE_ID;
    styleEditorDirty = false;
    renderStyleTemplateManagerList();
}

function createNewStyleTemplate() {
    currentStyleTemplateEditingId = null;
    renderStyleTemplateManagerList();
    loadStyleTemplateIntoForm(null);
}

function openStyleTemplateManager() {
    if (!currentStyleTemplateEditingId) {
        const first = styleTemplates[0] || null;
        if (first) { currentStyleTemplateEditingId = first.id; loadStyleTemplateIntoForm(first); }
        else { currentStyleTemplateEditingId = DEFAULT_STYLE_TEMPLATE_ID; loadStyleTemplateIntoForm(getDefaultStyleTemplate()); }
    }
    renderStyleTemplateManagerList();
    styleEditorDirty = false;
    updateStyleEditorApplyButtons();
    document.getElementById('style-template-manager-modal').style.display = 'flex';
    requestAnimationFrame(() => scaleVirtualCanvas('style-template-preview-canvas', 'style-template-preview-box'));
    setTimeout(() => scaleVirtualCanvas('style-template-preview-canvas', 'style-template-preview-box'), 50);
}

function closeStyleTemplateManager(force = false) {
    const item = schedule[currentScheduleIndex];
    const hasPreviewItem = !!(item && !item.isMediaOnly);
    const finishClose = () => {
        styleEditorDirty = false;
        document.getElementById('style-template-manager-modal').style.display = 'none';
    };
    if (!force && styleEditorDirty && hasPreviewItem) {
        askConfirm(
            `Bạn đã chỉnh Style nhưng chưa áp dụng.\n\n` +
            `Áp dụng cho bài đang xem ở Preview ("${item.title || 'bài này'}")?`,
            { title: 'Áp dụng Style?', okText: 'Áp dụng', cancelText: 'Thoát, không áp dụng' }
        ).then((applyIt) => {
            if (applyIt) applyStyleEditorToCurrentPreviewItem();
            finishClose();
        });
        return;
    }
    finishClose();
}

// Bật/tắt nút "Apply this item" theo việc có bài trong Preview hay không
function updateStyleEditorApplyButtons() {
    const item = schedule[currentScheduleIndex];
    const hasPreviewItem = !!(item && !item.isMediaOnly);
    const applyItemBtn = document.getElementById('style-editor-apply-item-btn');
    const applyAllBtn = document.getElementById('style-editor-apply-all-btn');
    if (applyItemBtn) {
        applyItemBtn.disabled = !hasPreviewItem;
        applyItemBtn.title = hasPreviewItem
            ? `Áp dụng style hiện tại cho "${item.title || 'bài đang xem'}"`
            : 'Chưa có bài nào trong Schedule đang ở Preview';
    }
    if (applyAllBtn) {
        const count = (schedule || []).filter(it => it && !it.isMediaOnly).length;
        applyAllBtn.disabled = count === 0;
        applyAllBtn.title = `Áp dụng style hiện tại cho ${count} item trong Schedule`;
    }
}

// Ghi style form hiện tại (không cần lưu template) lên 1 schedule item
function applyStyleFormToScheduleItem(item, style) {
    if (!item || item.isMediaOnly) return false;
    const contentType = item.type === 'bible' ? 'bible' : 'song';
    if (!item.sourceStyle) item.sourceStyle = getDefaultStyleForItem(item);
    item.style = cloneStyle(style, contentType);
    item.appliedTemplateId = null;
    const isDefault = currentStyleTemplateEditingId === DEFAULT_STYLE_TEMPLATE_ID;
    const name = document.getElementById('style-template-name').value.trim();
    item.appliedTemplateName = isDefault
        ? null
        : (name ? `${name} (tùy chỉnh)` : 'Style tùy chỉnh');
    return true;
}

function applyStyleEditorToCurrentPreviewItem() {
    const item = schedule[currentScheduleIndex];
    if (!item || item.isMediaOnly) {
        alert('Chưa có bài nào trong Schedule đang ở Preview để áp dụng.');
        return;
    }
    const style = collectStyleTemplateForm().style;
    applyStyleFormToScheduleItem(item, style);
    styleEditorDirty = false;
    refreshPreviewAfterScheduleTemplateApply();
    const status = document.getElementById('preview-style-template-status');
    if (status) status.textContent = `Đã áp Style tùy chỉnh cho: ${item.title || 'bài đang xem'}`;
}

function applyStyleEditorToWholeSchedule() {
    const style = collectStyleTemplateForm().style;
    let count = 0;
    (schedule || []).forEach(item => {
        if (applyStyleFormToScheduleItem(item, style)) count++;
    });
    if (count === 0) {
        alert('Schedule chưa có bài nào để áp dụng.');
        return;
    }
    styleEditorDirty = false;
    refreshPreviewAfterScheduleTemplateApply();
    const status = document.getElementById('preview-style-template-status');
    if (status) status.textContent = `Đã áp Style tùy chỉnh cho toàn bộ Schedule (${count} bài)`;
    alert(`Đã áp dụng Style cho ${count} item trong Schedule.`);
}

async function saveCurrentStyleTemplate() {
    try {
        if (currentStyleTemplateEditingId === DEFAULT_STYLE_TEMPLATE_ID) {
            alert('Không thể ghi đè "Mặc định". Bấm "Duplicate" để tạo một template mới từ giá trị hiện tại.');
            return;
        }
        const payload = collectStyleTemplateForm();
        console.log('Saving style template payload:', payload);
        const result = await window.electronAPI.saveStyleTemplate(payload);
        if (!result || result.success === false) {
            alert(result?.error || 'Không thể lưu template.');
            return;
        }
        styleTemplates = result.templates || [];
        currentStyleTemplateEditingId = result.template.id;
        renderStyleTemplateManagerList();
        renderStyleTemplateQuickOptions();
        loadStyleTemplateIntoForm(result.template);
        styleEditorDirty = false;
    } catch (error) {
        console.error('Save template failed:', error);
        alert(error?.message || 'Không thể lưu template.');
    }
}

async function duplicateCurrentStyleTemplate() {
    if (!currentStyleTemplateEditingId) return;
    let result;
    if (currentStyleTemplateEditingId === DEFAULT_STYLE_TEMPLATE_ID) {
        // "Mặc định" không nằm trong store → tạo template mới từ giá trị form hiện tại
        const payload = collectStyleTemplateForm();
        payload.id = undefined;
        payload.name = (payload.name && payload.name !== 'Mặc định') ? payload.name : 'Mặc định (bản sao)';
        result = await window.electronAPI.saveStyleTemplate(payload);
    } else {
        result = await window.electronAPI.duplicateStyleTemplate(currentStyleTemplateEditingId);
    }
    if (!result || result.success === false) {
        alert(result?.error || 'Không thể duplicate template.');
        return;
    }
    styleTemplates = result.templates || [];
    currentStyleTemplateEditingId = result.template.id;
    renderStyleTemplateManagerList();
    renderStyleTemplateQuickOptions();
    loadStyleTemplateIntoForm(result.template);
}

async function deleteCurrentStyleTemplate() {
    if (!currentStyleTemplateEditingId) return;
    if (currentStyleTemplateEditingId === DEFAULT_STYLE_TEMPLATE_ID) {
        alert('Không thể xóa "Mặc định".');
        return;
    }
    const template = getStyleTemplateById(currentStyleTemplateEditingId);
    if (!template) return;
    if (!(await askConfirm(`Xóa template "${template.name}"?`, { danger: true, okText: 'Xóa' }))) return;
    const result = await window.electronAPI.deleteStyleTemplate(currentStyleTemplateEditingId);
    if (!result || result.success === false) {
        alert(result?.error || 'Không thể xóa template.');
        return;
    }
    styleTemplates = result.templates || [];
    renderStyleTemplateQuickOptions();
    if (styleTemplates[0]) {
        selectStyleTemplateForEdit(styleTemplates[0].id);
    } else {
        selectDefaultStyleForEdit();
    }
}

async function importCustomFontFromTemplateManager() {
    const result = await window.electronAPI.importCustomFont();
    if (!result) return;
    if (result.success === false) {
        alert(result.error || 'Không thể import font.');
        return;
    }
    await loadCustomFonts();
    const importedFont = result.font;
    if (importedFont && importedFont.displayName) {
        ensureSelectHasOption(document.getElementById('style-template-font-family'), importedFont.displayName);
        document.getElementById('style-template-font-family').value = importedFont.displayName;
        updateStyleTemplatePreview();
    }
}

function normalizeShortcutCombo(input = '') {
    const raw = String(input || '').trim();
    if (!raw) return '';
    const parts = raw.split('+').map(p => p.trim()).filter(Boolean);
    const mods = [];
    let key = '';
    parts.forEach(part => {
        const p = part.toLowerCase();
        if (p === 'cmdorctrl' || p === 'ctrl' || p === 'control' || p === 'cmd' || p === 'meta') mods.push('cmdorctrl');
        else if (p === 'shift') mods.push('shift');
        else if (p === 'alt' || p === 'option') mods.push('alt');
        else key = part;
    });
    const orderedMods = ['cmdorctrl', 'shift', 'alt'].filter(m => mods.includes(m));
    return [...orderedMods, key.toLowerCase()].filter(Boolean).join('+');
}

function normalizeShortcutKey(input = '') {
    const raw = String(input || '').trim();
    if (!raw) return '';
    const lower = raw.toLowerCase();
    if (lower === 'cmdorctrl') return isMacPlatform() ? 'cmd' : 'ctrl';
    if (lower === 'control') return 'ctrl';
    if (lower === 'cmd' || lower === 'command' || lower === 'meta') return 'cmd';
    if (lower === 'option') return 'alt';
    if (lower === ' ') return 'space';
    return lower;
}

function formatShortcutKey(input = '') {
    const k = normalizeShortcutKey(input);
    if (!k) return '';
    if (k === 'ctrl') return 'Ctrl';
    if (k === 'cmd') return 'Cmd';
    if (k === 'shift') return 'Shift';
    if (k === 'alt') return 'Alt';
    if (k === 'space') return 'Space';
    if (k === 'arrowright') return 'ArrowRight';
    if (k === 'arrowleft') return 'ArrowLeft';
    if (k === 'arrowup') return 'ArrowUp';
    if (k === 'arrowdown') return 'ArrowDown';
    if (k === 'escape') return 'Esc';
    if (k === 'enter') return 'Enter';
    if (k === 'tab') return 'Tab';
    return k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1);
}

function comboFromCustomRow(row = {}) {
    const keys = [row.key1, row.key2, row.key3].map(normalizeShortcutKey).filter(Boolean);
    return keys.join('+');
}

function normalizeShortcutRow(row = {}) {
    return {
        key1: formatShortcutKey(row.key1 || ''),
        key2: formatShortcutKey(row.key2 || ''),
        key3: formatShortcutKey(row.key3 || ''),
        action: row.action || ''
    };
}

function eventToCombo(event) {
    const tokens = [];
    if (event.ctrlKey) tokens.push('ctrl');
    if (event.metaKey) tokens.push('cmd');
    if (event.shiftKey) tokens.push('shift');
    if (event.altKey) tokens.push('alt');
    const key = normalizeShortcutKey(event.key || '');
    if (!['ctrl', 'cmd', 'shift', 'alt'].includes(key)) tokens.push(key);
    return tokens.join('+');
}

function rebuildShortcutActionMap() {
    const map = {};
    const rows = [
        ...(globalSettings.defaultShortcutRows || []),
        ...(globalSettings.customShortcuts || [])
    ];
    rows.forEach(row => {
        const normalized = comboFromCustomRow(row);
        if (normalized && row.action) {
            map[normalized] = row.action;
        }
    });
    shortcutActionMap = map;
}

function mergeGlobalSettings(saved = {}) {
    const defaults = createDefaultGlobalSettings();
    const merged = { ...defaults, ...(saved || {}) };
    if (saved && saved.fontFamily && !saved.fontFamilySong) {
        merged.fontFamilySong = saved.fontFamily;
    }
    if (saved && saved.fontFamily && !saved.fontFamilyBible) {
        merged.fontFamilyBible = saved.fontFamily;
    }
    merged.shortcuts = { ...defaults.shortcuts, ...((saved && saved.shortcuts) || {}) };
    merged.uiSkin = UI_SKINS.some(k => k.id === (saved && saved.uiSkin)) ? saved.uiSkin : defaults.uiSkin;
    merged.uiHeader = UI_HEADERS.some(k => k.id === (saved && saved.uiHeader)) ? saved.uiHeader : defaults.uiHeader;
    merged.language = saved && saved.language === 'en' ? 'en' : 'vi';
    merged.textMargin = { ...defaults.textMargin, ...((saved && saved.textMargin) || {}) };
    merged.textPadding = { ...defaults.textPadding, ...((saved && saved.textPadding) || {}) };
    merged.allowSingleDisplayLiveWindow = saved && typeof saved.allowSingleDisplayLiveWindow === 'boolean'
        ? saved.allowSingleDisplayLiveWindow
        : defaults.allowSingleDisplayLiveWindow;
    merged.autoFitText = saved && typeof saved.autoFitText === 'boolean'
        ? saved.autoFitText
        : defaults.autoFitText;
    const defaultRows = Array.isArray(saved && saved.defaultShortcutRows) ? saved.defaultShortcutRows : [];
    merged.defaultShortcutRows = DEFAULT_SHORTCUT_ROWS.map((row, index) => {
        const savedRow = defaultRows[index] || {};
        const legacyCombo = saved && saved.shortcutBindings ? Object.entries(saved.shortcutBindings).find(([action]) => action === row.action)?.[1] : '';
        let hasSaved = !!(savedRow.key1 || savedRow.key2 || savedRow.key3);
        // Mặc định cũ Ctrl+Esc không bao giờ tới được app trên Windows → đổi sang mặc định mới.
        if (hasSaved && (savedRow.action || row.action) === 'close-live-window' && !savedRow.key2 && /^esc(ape)?$/i.test(savedRow.key3 || '')) hasSaved = false;
        // Dòng đã lưu dùng NGUYÊN như đã lưu (bù phím mặc định vào ô trống sẽ làm sống lại phím người dùng đã xoá).
        if (hasSaved) return { key1: savedRow.key1 || '', key2: savedRow.key2 || '', key3: savedRow.key3 || '', action: savedRow.action || row.action };
        const comboSource = legacyCombo ? { combo: legacyCombo } : {};
        return {
            key1: comboSource.key1 || ((comboSource.combo && String(comboSource.combo).split('+')[0]) || row.key1 || ''),
            key2: comboSource.key2 || ((comboSource.combo && String(comboSource.combo).split('+')[1]) || row.key2 || ''),
            key3: comboSource.key3 || ((comboSource.combo && String(comboSource.combo).split('+')[2]) || row.key3 || ''),
            action: savedRow.action || row.action
        };
    });
    const custom = Array.isArray(saved && saved.customShortcuts) ? saved.customShortcuts : [];
    const normalizedCustom = custom.map(item => ({
        key1: item.key1 || ((item.combo && String(item.combo).split('+')[0]) || ''),
        key2: item.key2 || ((item.combo && String(item.combo).split('+')[1]) || ''),
        key3: item.key3 || ((item.combo && String(item.combo).split('+')[2]) || ''),
        action: item.action || ''
    }));
    merged.customShortcuts = normalizedCustom.length > 0
        ? normalizedCustom
        : defaults.customShortcuts.map(row => ({ ...row }));
    if (!merged.mediaPath) merged.mediaPath = '';
    return merged;
}

function createDefaultSlideStyle(contentType = 'song') {
    const defaultFontFamily = contentType === 'bible'
        ? (globalSettings.fontFamilyBible || globalSettings.fontFamilySong || 'Times New Roman')
        : (globalSettings.fontFamilySong || globalSettings.fontFamilyBible || 'CMG Sans');
    return {
        fontFamily: defaultFontFamily,
        fontSize: globalSettings.fontSize || '80px',
        color: globalSettings.color || '#ffffff',
        fontWeight: globalSettings.fontWeight || 'bold',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: globalSettings.textAlign || 'center',
        verticalAlign: globalSettings.verticalAlign || 'middle',
        textStrokeWidth: Number.isFinite(Number(globalSettings.textStrokeWidth)) ? Number(globalSettings.textStrokeWidth) : 5,
        textStrokeColor: globalSettings.textStrokeColor || '#000000',
        textMargin: { ...(globalSettings.textMargin || { top: 0, right: 0, bottom: 0, left: 0 }) },
        textPadding: { ...(globalSettings.textPadding || { top: 0, right: 0, bottom: 0, left: 0 }) },
        boxStyle: {
            enabled: false,
            backgroundColor: '#000000',
            backgroundOpacity: 0.35,
            borderColor: '#ffffff',
            borderWidth: 0,
            borderStyle: 'solid',
            borderRadius: 0
        },
        autoFitText: globalSettings.autoFitText !== false,
        textBox: { left: 48, width: 864, top: null }
    };
}

function normalizeSpacingBox(source, fallback) {
    const input = source && typeof source === 'object' ? source : {};
    return {
        top: Number.isFinite(Number(input.top)) ? Number(input.top) : fallback.top,
        right: Number.isFinite(Number(input.right)) ? Number(input.right) : fallback.right,
        bottom: Number.isFinite(Number(input.bottom)) ? Number(input.bottom) : fallback.bottom,
        left: Number.isFinite(Number(input.left)) ? Number(input.left) : fallback.left
    };
}

function normalizeSlideStyle(style = {}, overrides = {}, contentType = 'song') {
    const defaults = createDefaultSlideStyle(contentType);
    const source = style && typeof style === 'object' ? style : {};
    const extra = overrides && typeof overrides === 'object' ? overrides : {};
    const normalized = { ...defaults, ...source, ...extra };

    if (normalized.fontColor && !normalized.color) {
        normalized.color = normalized.fontColor;
    }
    delete normalized.fontColor;

    normalized.textBox = {
        ...defaults.textBox,
        ...((source && source.textBox) || {}),
        ...((extra && extra.textBox) || {})
    };
    normalized.textMargin = normalizeSpacingBox(
        { ...((source && source.textMargin) || {}), ...((extra && extra.textMargin) || {}) },
        defaults.textMargin
    );
    normalized.textPadding = normalizeSpacingBox(
        { ...((source && source.textPadding) || {}), ...((extra && extra.textPadding) || {}) },
        defaults.textPadding
    );
    normalized.boxStyle = {
        ...defaults.boxStyle,
        ...((source && source.boxStyle) || {}),
        ...((extra && extra.boxStyle) || {})
    };

    if (!normalized.fontFamily) normalized.fontFamily = defaults.fontFamily;
    if (!normalized.fontSize) normalized.fontSize = defaults.fontSize;
    if (!normalized.color) normalized.color = defaults.color;
    if (!normalized.fontWeight) normalized.fontWeight = defaults.fontWeight;
    if (!normalized.fontStyle) normalized.fontStyle = defaults.fontStyle;
    if (!normalized.textDecoration) normalized.textDecoration = defaults.textDecoration;
    if (!normalized.textAlign) normalized.textAlign = defaults.textAlign;
    if (!normalized.verticalAlign) normalized.verticalAlign = defaults.verticalAlign;
    if (!Number.isFinite(Number(normalized.textStrokeWidth))) normalized.textStrokeWidth = defaults.textStrokeWidth;
    if (!normalized.textStrokeColor) normalized.textStrokeColor = defaults.textStrokeColor;
    normalized.boxStyle.enabled = normalized.boxStyle.enabled === true;
    normalized.boxStyle.backgroundOpacity = Number.isFinite(Number(normalized.boxStyle.backgroundOpacity))
        ? Math.max(0, Math.min(1, Number(normalized.boxStyle.backgroundOpacity)))
        : defaults.boxStyle.backgroundOpacity;
    normalized.boxStyle.borderWidth = Number.isFinite(Number(normalized.boxStyle.borderWidth))
        ? Math.max(0, Number(normalized.boxStyle.borderWidth))
        : defaults.boxStyle.borderWidth;
    normalized.boxStyle.borderRadius = Number.isFinite(Number(normalized.boxStyle.borderRadius))
        ? Math.max(0, Number(normalized.boxStyle.borderRadius))
        : defaults.boxStyle.borderRadius;
    if (!['solid', 'dashed', 'dotted'].includes(normalized.boxStyle.borderStyle)) {
        normalized.boxStyle.borderStyle = defaults.boxStyle.borderStyle;
    }
    normalized.autoFitText = normalized.autoFitText !== false;

    return normalized;
}

function normalizeSlideBackground(background) {
    if (!background) return null;
    const inferMediaType = (value) => {
        const source = (value || '').toString().toLowerCase().split(/[?#]/)[0];
        return /\.(mp4|mov|m4v|webm|wmv)$/.test(source) ? 'video' : 'image';
    };

    if (!background.mediaName) {
        const name = background.name || background.fileName;
        if (!name) return null;
        const mediaType = background.mediaType === 'video' || background.type === 'video'
            ? 'video'
            : background.mediaType === 'image' || background.type === 'image'
                ? 'image'
                : inferMediaType(background.url || name);
        return {
            mediaName: name,
            mediaType: mediaType,
            url: background.url || `app-media://${encodeURIComponent(name)}`
        };
    }

    const mediaType = background.mediaType === 'video' || background.type === 'video'
        ? 'video'
        : background.mediaType === 'image' || background.type === 'image'
            ? 'image'
            : inferMediaType(background.url || background.mediaName);

    return {
        mediaName: background.mediaName,
        mediaType: mediaType,
        url: background.url || `app-media://${encodeURIComponent(background.mediaName)}`
    };
}

function normalizeScheduleItem(item) {
    if (!item || typeof item !== 'object') return null;
    const normalized = { ...item };
    if (!normalized.scheduleId) {
        normalized.scheduleId = Date.now() + Math.random();
    }
    if (normalized.type === 'youtube') {   // từ file .bcsch (không tin cậy): chỉ giữ nếu ID đúng 11 ký tự, bỏ mọi trường khác lạ
        if (!window.YouTubeUtil || !YouTubeUtil.isValidId(normalized.ytId)) return null;
        return {
            id: null, scheduleId: normalized.scheduleId, type: 'youtube', ytId: normalized.ytId, isMediaOnly: true,
            ytMode: normalized.ytMode === 'audio' ? 'audio' : 'video',
            title: String(normalized.title || '').slice(0, 200) || ('YouTube ' + normalized.ytId), lyrics: '', background: null
        };
    }
    if (normalized.type === 'image' || normalized.type === 'video' || normalized.type === 'pptx') {   // chiếu file: chỉ giữ tên file hợp lệ
        return ScheduleMedia.sanitizeItem(normalized);
    }
    normalized.background = normalizeSlideBackground(normalized.background);
    if (normalized.lastBackground) {
        normalized.lastBackground = normalizeSlideBackground(normalized.lastBackground);
    }
    if (normalized.style) {
        normalized.style = normalizeSlideStyle(normalized.style);
    }
    if (normalized.sourceStyle) {
        normalized.sourceStyle = normalizeSlideStyle(normalized.sourceStyle);
    }
    if (normalized.rich) {   // dữ liệu từ file .bcsch không tin cậy: chỉ giữ phần còn khớp lời, đã làm sạch
        const cleanRich = normalized.type === 'bible' ? null : RichModel.sanitizeRich(normalized.rich, normalized.lyrics || '');
        if (cleanRich) normalized.rich = cleanRich; else delete normalized.rich;
    }
    if (normalized.type !== 'song' && normalized.type !== 'bible' && !normalized.isMediaOnly) {
        normalized.type = normalized.background ? 'song' : (normalized.type || 'song');
    }
    return normalized;
}

function normalizeScheduleList(items) {
    if (!Array.isArray(items)) return [];
    return items.map(normalizeScheduleItem).filter(Boolean);
}

// --- Chord Processing ---
function stripChords(text) {
    if (!text) return '';
    return text.replace(/\[.*?\]/g, '');
}

function renderChordsHTML(text) {
    if (!text) return '';

    return text.split('\n').map(line => {
        if (!line.trim()) return '<div class="chord-line">&nbsp;</div>';

        // Escape TOÀN BỘ dòng trước, rồi mới bọc [Chord] — trước đây
        // .replace() chỉ escape phần khớp regex, phần lyric còn lại
        // của dòng lọt thẳng vào innerHTML chưa escape (XSS qua nội
        // dung import từ file bài hát/Bible XML). [ ] không nằm
        // trong tập ký tự escapeHtml() đổi nên regex vẫn khớp đúng
        // trên chuỗi đã escape.
        const escapedLine = escapeHtml(line);
        const html = escapedLine.replace(/\[(.*?)\]([^\s\[]*)/g, (match, chord, wordPart) => {
            return `<span class="chord-unit"><span class="chord-anchor"><span class="chord-mark">${chord}</span></span>${wordPart}</span>`;
        });

        return `<div class="chord-line">${html}</div>`;
    }).join('');
}

function prepareLivePayload(data = {}) {
    const payload = { ...data };

    // Strip chords for the live window output (Projector). Có định dạng giàu thì bỏ hợp âm KÈM dời vị trí các dải.
    if (payload.text) {
        if (payload.rich) {
            const m = RichModel.stripChordsMapped(payload.text, payload.rich);
            payload.text = m.text;
            payload.rich = RichModel.partsEmpty(m.parts) ? null : m.parts;
        } else {
            payload.text = stripChords(payload.text);
        }
    }
    if (typeof payload.text !== 'string') delete payload.rich;   // gói chỉ đổi kiểu/nền: Live giữ định dạng hiện có

    payload.style = normalizeSlideStyle(payload.style || currentLiveStyle || {});
    if (data.hasOwnProperty('background')) {
        payload.background = normalizeSlideBackground(payload.background);
    }

    // Live cần biết next verse đang BẬT để chừa chỗ ở đáy — kể cả slide cuối (nextVerse rỗng)
    payload.reserveNextVerse = !!globalSettings.showNextVerse;

    // Attach next verse if enabled (also stripped)
    if (globalSettings.showNextVerse) {
        payload.nextVerse = stripChords(getNextVerseContent());
    } else {
        payload.nextVerse = '';
    }

    return payload;
}

function getStyleTemplateById(templateId) {
    return (styleTemplates || []).find(template => template.id === templateId) || null;
}

function styleTemplateAppliesToItem(template, item) {
    if (!template || !item) return false;
    if (template.scope === 'both') return true;
    return template.scope === (item.type === 'bible' ? 'bible' : 'song');
}

function cloneStyle(style, contentType = 'song') {
    return normalizeSlideStyle(JSON.parse(JSON.stringify(style || {})), {}, contentType);
}

function getCurrentPreviewContentType() {
    const scheduleItem = schedule[currentScheduleIndex];
    if (scheduleItem && scheduleItem.type === 'bible') return 'bible';
    if (currentEditingSong && currentEditingSong.type === 'bible') return 'bible';
    return 'song';
}

function getDefaultStyleForItem(item) {
    const contentType = item && item.type === 'bible' ? 'bible' : 'song';
    if (item && item.sourceStyle) return cloneStyle(item.sourceStyle, contentType);
    if (item && item.id != null) {
        const sourceList = item.type === 'bible' ? savedBibleList : songLibrary;
        const sourceItem = (sourceList || []).find(entry => entry.id === item.id);
        if (sourceItem && sourceItem.style) return cloneStyle(sourceItem.style, contentType);
    }
    if (item && item.style && !item.appliedTemplateId) return cloneStyle(item.style, contentType);
    return normalizeSlideStyle({}, {}, contentType);
}

function updateStyleTemplateQuickControls() {
    const select = document.getElementById('preview-style-template-select');
    const applyBtn = document.getElementById('preview-style-apply-btn');
    const applyAllBtn = document.getElementById('preview-style-apply-all-btn');
    const status = document.getElementById('preview-style-template-status');
    if (!select || !applyBtn || !applyAllBtn || !status) return;

    const scheduleItem = schedule[currentScheduleIndex];
    const hasScheduleItem = !!(scheduleItem && !scheduleItem.isMediaOnly);
    applyBtn.disabled = !hasScheduleItem;
    applyAllBtn.disabled = !hasScheduleItem;

    if (!hasScheduleItem) {
        status.textContent = 'Template xem trước, chưa có item schedule để lưu.';
        return;
    }

    if (pendingPreviewTemplateId && pendingPreviewTemplateId !== 'default') {
        const template = getStyleTemplateById(pendingPreviewTemplateId);
        status.textContent = template
            ? `Đang xem thử: ${template.name}`
            : 'Đang xem thử style template.';
        return;
    }

    if (scheduleItem.appliedTemplateName) {
        status.textContent = `Schedule đang dùng: ${scheduleItem.appliedTemplateName}`;
    } else {
        status.textContent = 'Đang dùng Style mặc định của item.';
    }
}

function renderStyleTemplateQuickOptions() {
    const select = document.getElementById('preview-style-template-select');
    if (!select) return;
    const currentItem = schedule[currentScheduleIndex] || currentEditingSong || null;
    const contentType = currentItem && currentItem.type === 'bible' ? 'bible' : 'song';
    const options = [
        '<option value="default">Style mặc định</option>',
        ...(styleTemplates || [])
            .filter(template => !currentItem || template.scope === 'both' || template.scope === contentType)
            .map(template => `<option value="${escapeHtml(template.id)}">${escapeHtml(template.name)}</option>`)
    ];
    select.innerHTML = options.join('');
    select.value = selectedTemplateId || 'default';
    updateStyleTemplateQuickControls();
}

function loadStyleTemplateIntoForm(template = null) {
    const contentType = template && template.scope === 'bible' ? 'bible' : 'song';
    const style = normalizeSlideStyle(template && template.style ? template.style : {}, {}, contentType);
    const boxStyle = style.boxStyle || {};
    document.getElementById('style-template-name').value = template ? template.name : '';
    document.getElementById('style-template-scope').value = template ? (template.scope || 'both') : 'both';
    ensureSelectHasOption(document.getElementById('style-template-font-family'), style.fontFamily);
    document.getElementById('style-template-font-family').value = style.fontFamily;
    renderTemplateFontPicker();
    document.getElementById('style-template-font-size').value = parseInt(style.fontSize, 10) || 80;
    document.getElementById('style-template-font-color').value = style.color || '#ffffff';
    document.getElementById('style-template-stroke-color').value = style.textStrokeColor || '#000000';
    document.getElementById('style-template-stroke-width').value = Number(style.textStrokeWidth || 0);
    document.getElementById('style-template-text-align').value = style.textAlign || 'center';
    document.getElementById('style-template-vertical-align').value = style.verticalAlign || 'middle';
    document.getElementById('style-template-margin-top').value = Number(style.textMargin?.top || 0);
    document.getElementById('style-template-margin-right').value = Number(style.textMargin?.right || 0);
    document.getElementById('style-template-margin-bottom').value = Number(style.textMargin?.bottom || 0);
    document.getElementById('style-template-margin-left').value = Number(style.textMargin?.left || 0);
    document.getElementById('style-template-padding-top').value = Number(style.textPadding?.top || 0);
    document.getElementById('style-template-padding-right').value = Number(style.textPadding?.right || 0);
    document.getElementById('style-template-padding-bottom').value = Number(style.textPadding?.bottom || 0);
    document.getElementById('style-template-padding-left').value = Number(style.textPadding?.left || 0);
    document.getElementById('style-template-box-enabled').value = boxStyle.enabled ? 'on' : 'off';
    document.getElementById('style-template-box-bg-color').value = boxStyle.backgroundColor || '#000000';
    document.getElementById('style-template-box-bg-opacity').value = Number(boxStyle.backgroundOpacity ?? 0.35);
    document.getElementById('style-template-box-border-color').value = boxStyle.borderColor || '#ffffff';
    document.getElementById('style-template-box-border-width').value = Number(boxStyle.borderWidth || 0);
    document.getElementById('style-template-box-border-style').value = boxStyle.borderStyle || 'solid';
    document.getElementById('style-template-box-radius').value = Number(boxStyle.borderRadius || 0);
    currentStyleTemplateEditingId = template ? template.id : null;
    styleEditorDirty = false;
    updateStyleTemplatePreview();
}

function collectStyleTemplateForm() {
    const toNumber = (id, fallback = 0) => {
        const value = Number(document.getElementById(id).value);
        return Number.isFinite(value) ? value : fallback;
    };
    return {
        id: currentStyleTemplateEditingId || undefined,
        name: document.getElementById('style-template-name').value.trim(),
        scope: document.getElementById('style-template-scope').value,
        style: normalizeSlideStyle({
            fontFamily: document.getElementById('style-template-font-family').value,
            fontSize: `${toNumber('style-template-font-size', 80)}px`,
            color: document.getElementById('style-template-font-color').value,
            textStrokeColor: document.getElementById('style-template-stroke-color').value,
            textStrokeWidth: toNumber('style-template-stroke-width', 5),
            textAlign: document.getElementById('style-template-text-align').value,
            verticalAlign: document.getElementById('style-template-vertical-align').value,
            textMargin: {
                top: toNumber('style-template-margin-top'),
                right: toNumber('style-template-margin-right'),
                bottom: toNumber('style-template-margin-bottom'),
                left: toNumber('style-template-margin-left')
            },
            textPadding: {
                top: toNumber('style-template-padding-top'),
                right: toNumber('style-template-padding-right'),
                bottom: toNumber('style-template-padding-bottom'),
                left: toNumber('style-template-padding-left')
            },
            boxStyle: {
                enabled: document.getElementById('style-template-box-enabled').value === 'on',
                backgroundColor: document.getElementById('style-template-box-bg-color').value,
                backgroundOpacity: Math.max(0, Math.min(1, Number(document.getElementById('style-template-box-bg-opacity').value) || 0)),
                borderColor: document.getElementById('style-template-box-border-color').value,
                borderWidth: toNumber('style-template-box-border-width'),
                borderStyle: document.getElementById('style-template-box-border-style').value,
                borderRadius: toNumber('style-template-box-radius')
            }
        }, {}, document.getElementById('style-template-scope').value === 'bible' ? 'bible' : 'song')
    };
}

function updateStyleTemplatePreview() {
    const previewEl = document.getElementById('style-template-preview-text');
    if (!previewEl) return;
    applySelectedFontToControl(document.getElementById('style-template-font-family'));
    applyStyleToElement(previewEl, collectStyleTemplateForm().style);
    scaleVirtualCanvas('style-template-preview-canvas', 'style-template-preview-box');
}

async function loadStyleTemplates() {
    try {
        const templates = await window.electronAPI.loadStyleTemplates();
        styleTemplates = Array.isArray(templates) ? templates : [];
        renderStyleTemplateQuickOptions();
        renderStyleTemplateManagerList();
    } catch (e) {
        console.error('Failed to load style templates:', e);
    }
}

let globalSettings = createDefaultGlobalSettings();
let currentBibleVersionFileName = null;

function updateBibleVersionStatus() {
    const status = document.getElementById('bible-version-status');
    if (!status) return;
    const activeVersion = bibleVersions.find(v => v.fileName === currentBibleVersionFileName);
    if (!activeVersion) {
        status.textContent = 'Chưa chọn bản dịch';
        return;
    }
    status.textContent = activeVersion.displayName || activeVersion.name || activeVersion.fileName;
}

async function loadBibleVersions() {
    try {
        bibleVersions = await window.electronAPI.loadBibleVersions();
        console.log(`Loaded ${bibleVersions.length} bible versions`);
        const defaultVer = bibleVersions.find(v => v.isDefault);
        const hasCurrent = currentBibleVersionFileName && bibleVersions.some(v => v.fileName === currentBibleVersionFileName);
        const preferredVersion = hasCurrent
            ? currentBibleVersionFileName
            : (defaultVer ? defaultVer.fileName : (bibleVersions[0] && bibleVersions[0].fileName) || null);
        currentBibleVersionFileName = preferredVersion || null;

        const select = document.getElementById('bible-version-select');
        if (select) {
            select.innerHTML = '';
            bibleVersions.forEach(v => {
                const opt = document.createElement('option');
                opt.value = v.fileName;
                opt.textContent = v.displayName || v.name || v.fileName;
                select.appendChild(opt);
            });

            if (preferredVersion) {
                const hasPreferred = bibleVersions.some(v => v.fileName === preferredVersion);
                if (hasPreferred) {
                    select.value = preferredVersion;
                }
            }
        }

        updateBibleVersionStatus();

        if (bibleVersions.length > 0 && preferredVersion) {
            if (bibleLibrary.length === 0 || !hasCurrent) {
                await changeBibleVersion(preferredVersion);
            }
        } else {
            bibleLibrary = [];
            renderLibrary();
        }

        renderLibrary();
    } catch (e) { console.error(e); }
}

async function changeBibleVersion(fileName) {
    if (!fileName) return;
    console.log('Changing Bible version to:', fileName);
    currentBibleVersionFileName = fileName;
    try {
        const data = await window.electronAPI.loadBibleParsed(fileName);
        if (data && data.length > 0) {
            bibleLibrary = data;
            renderLibrary();
        }
        if (!data || data.length === 0) {
            bibleLibrary = [];
            renderLibrary();
        }
        const select = document.getElementById('bible-version-select');
        if (select && select.value !== fileName) {
            select.value = fileName;
        }
        updateBibleVersionStatus();
    } catch (e) { console.error(e); }
}

async function importBibleVersion() {
    console.log('importBibleVersion triggered');
    const result = await window.electronAPI.importBibleVersion();
    if (result && result.success) {
        currentBibleVersionFileName = result.fileName || currentBibleVersionFileName;
        alert(`Đã import thành công bản dịch: ${result.displayName || result.name}`);
        await loadBibleVersions();
        await loadBibleVersionManagerList();
    } else if (result && result.error) {
        alert(`Không thể import bản Kinh Thánh: ${result.error}`);
    }
}

async function loadBibleVersionManagerList() {
    try {
        bibleVersionManagerList = await window.electronAPI.loadBibleVersionManagerList();
        renderBibleVersionManagerList();
    } catch (error) {
        console.error('Failed to load bible version manager list:', error);
    }
}

let editingBibleVersionFileName = null;

function renderBibleVersionManagerList() {
    const container = document.getElementById('bible-version-manager-list');
    if (!container) return;

    if (!bibleVersionManagerList.length) {
        container.innerHTML = '<div class="text-[11px] text-slate-500 dark:text-slate-400">Chưa có bản dịch nào trong kho dữ liệu.</div>';
        return;
    }

    container.innerHTML = bibleVersionManagerList.map((version, index) => {
        const isEditing = editingBibleVersionFileName === version.fileName;
        const currentName = version.displayName || version.name || version.fileName;

        return `
        <div class="border border-slate-200 dark:border-slate-700 rounded-md px-3 py-2 bg-white dark:bg-slate-800 bible-version-item"
            draggable="${!isEditing}" 
            data-index="${index}"
            data-filename="${escapeHtml(version.fileName)}"
            >
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-2 min-w-0 flex-1">
                    ${!isEditing ? `
                        <div class="mt-0.5 cursor-grab active:cursor-grabbing text-slate-400">
                            <span class="material-symbols-outlined text-[16px]">drag_indicator</span>
                        </div>
                    ` : ''}
                    <div class="min-w-0 flex-1">
                        ${isEditing ? `
                            <div class="flex items-center gap-2">
                                <input type="text" id="edit-bible-name-input" 
                                    class="flex-1 px-2 py-1 text-[11px] border border-primary rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none"
                                    value="${escapeHtml(currentName)}"
                                    data-act="name-input">
                                <button class="px-2 h-6 rounded bg-primary text-white text-[10px] font-bold hover:bg-primary-hover transition-colors"
                                    data-act="save-name">SAVE</button>
                                <button class="px-2 h-6 rounded border border-slate-200 dark:border-slate-600 text-[10px] font-bold text-slate-500 hover:bg-slate-50 transition-colors"
                                    data-act="cancel-name">HỦY</button>
                            </div>
                        ` : `
                            <div class="flex items-center gap-1.5 truncate cursor-pointer group" data-act="edit-name">
                                <span class="text-[11px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-primary transition-colors">${escapeHtml(currentName)}</span>
                                <span class="material-symbols-outlined text-[12px] text-slate-300 opacity-0 group-hover:opacity-100 transition-all">edit</span>
                                ${version.isDefault ? '<span class="text-[8px] bg-primary/10 text-primary border border-primary/20 px-1 rounded font-bold">DEFAULT</span>' : ''}
                            </div>
                        `}
                        <div class="text-[10px] text-slate-500 dark:text-slate-400 truncate">${escapeHtml(version.fileName)}</div>
                        <div class="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">${version.source === 'user' ? 'Người dùng' : 'Bundled'} • ${escapeHtml(version.language || 'unknown')}</div>
                    </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button class="px-2 h-7 rounded border ${version.isDefault ? 'bg-primary border-primary text-white' : 'border-slate-200 dark:border-slate-600 text-slate-400 hover:bg-slate-50 hover:text-slate-600'} text-[9px] font-bold transition-all flex items-center gap-1"
                        data-act="set-default">
                        <span class="material-symbols-outlined text-[14px]">${version.isDefault ? 'check_circle' : 'radio_button_unchecked'}</span>
                        ${version.isDefault ? 'MẶC ĐỊNH' : 'LÀM MẶC ĐỊNH'}
                    </button>
                    <button class="px-2 h-7 rounded border border-red-200 dark:border-red-700 text-[10px] font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                        data-act="delete" data-name="${escapeHtml(currentName)}">XOÁ</button>
                </div>
            </div>
        </div>
    `;
    }).join('');
    bindBibleVersionRows(container);
}

function bindBibleVersionRows(container) {
    const actions = {
        'save-name': (file) => saveEditedBibleVersionName(file),
        'cancel-name': () => cancelEditingBibleVersion(),
        'edit-name': (file) => startEditingBibleVersion(file),
        'set-default': (file) => setDefaultBibleVersion(file),
        'delete': (file, el) => deleteBibleVersion(file, el.dataset.name),
        'name-input': () => {}
    };
    container.querySelectorAll('.bible-version-item').forEach((row) => {
        const file = row.dataset.filename;
        if (row.getAttribute('draggable') === 'true') {
            row.addEventListener('dragstart', handleBibleVersionDragStart);
            row.addEventListener('dragover', handleBibleVersionDragOver);
            row.addEventListener('drop', handleBibleVersionDrop);
        }
        row.querySelectorAll('[data-act]').forEach((el) => {
            el.addEventListener('click', (event) => { if (el.dataset.act !== 'edit-name') event.stopPropagation(); actions[el.dataset.act](file, el); });
            if (el.tagName === 'BUTTON') el.addEventListener('mousedown', (event) => event.stopPropagation());
            if (el.dataset.act === 'name-input') el.addEventListener('keydown', (event) => { if (event.key === 'Enter') saveEditedBibleVersionName(file); });
        });
    });
}

function startEditingBibleVersion(fileName) {
    editingBibleVersionFileName = fileName;
    renderBibleVersionManagerList();
    setTimeout(() => {
        const input = document.getElementById('edit-bible-name-input');
        if (input) {
            input.focus();
            input.select();
        }
    }, 50);
}

function cancelEditingBibleVersion() {
    editingBibleVersionFileName = null;
    renderBibleVersionManagerList();
}

async function saveEditedBibleVersionName(fileName) {
    const input = document.getElementById('edit-bible-name-input');
    if (!input) return;
    const newName = input.value.trim();
    if (!newName) {
        alert('Tên bản dịch không được để trống.');
        return;
    }

    console.log('Saving edited Bible version name:', { fileName, displayName: newName });
    try {
        const result = await window.electronAPI.renameBibleVersion({ fileName, displayName: newName });
        if (result && result.success) {
            editingBibleVersionFileName = null;
            await loadBibleVersions();
            await loadBibleVersionManagerList();
        } else {
            alert('Không thể đổi tên: ' + (result?.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Failed to rename bible version:', error);
        alert('Đã xảy ra lỗi khi đổi tên bản dịch.');
    }
}

async function openBibleVersionManager() {
    const modal = document.getElementById('bible-version-manager-modal');
    if (!modal) return;
    await loadBibleVersionManagerList();
    modal.style.display = 'flex';
}

function closeBibleVersionManager() {
    const modal = document.getElementById('bible-version-manager-modal');
    if (modal) modal.style.display = 'none';
}

async function importBibleVersionFromManager() {
    await importBibleVersion();
}


async function renameBibleVersion(fileName, currentDisplayName) {
    const nextDisplayName = await askPrompt('Nhập tên phiên bản hiển thị trong danh sách:', currentDisplayName || '');
    if (nextDisplayName === null) return;
    const trimmed = String(nextDisplayName || '').trim();
    if (!trimmed) {
        alert('Tên phiên bản không được để trống.');
        return;
    }

    console.log('Renaming Bible version:', { fileName, displayName: trimmed });
    try {
        const result = await window.electronAPI.renameBibleVersion({ fileName, displayName: trimmed });
        console.log('Rename result:', result);
        if (!result || !result.success) {
            alert(`Không thể sửa tên bản dịch: ${(result && result.error) || 'Unknown error'}`);
            return;
        }

        await loadBibleVersions();
        await loadBibleVersionManagerList();
    } catch (error) {
        console.error('Failed to rename bible version:', error);
        alert('Đã xảy ra lỗi khi đổi tên bản dịch.');
    }
}

async function deleteBibleVersion(fileName, displayName) {
    const confirmed = await askConfirm(`Bạn có chắc chắn muốn xoá bản dịch "${displayName}" khỏi ứng dụng?`, { danger: true, okText: 'Xoá' });
    if (!confirmed) return;

    const result = await window.electronAPI.deleteBibleVersion({ fileName });
    if (!result || !result.success) {
        alert(`Không thể xoá bản dịch: ${(result && result.error) || 'Unknown error'}`);
        return;
    }

    if (currentBibleVersionFileName === fileName) {
        currentBibleVersionFileName = result.fallbackFileName || null;
        bibleLibrary = [];
    }

    await loadBibleVersions();
    await loadBibleVersionManagerList();
}


async function setDefaultBibleVersion(fileName) {
    console.log('Setting default Bible version:', fileName);
    try {
        if (!window.electronAPI.setDefaultBibleVersion) {
            console.error('window.electronAPI.setDefaultBibleVersion is not defined!');
            alert('Lỗi hệ thống: Tính năng này chưa được đăng ký. Vui lòng khởi động lại ứng dụng.');
            return;
        }
        const result = await window.electronAPI.setDefaultBibleVersion({ fileName });
        console.log('Set default result:', result);
        if (result && result.success) {
            await loadBibleVersions();
            await loadBibleVersionManagerList();
        } else {
            alert('Không thể thiết lập bản dịch mặc định: ' + (result?.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Failed to set default bible version:', error);
        alert('Đã xảy ra lỗi khi thiết lập bản dịch mặc định.');
    }
}

let bibleVersionDraggedIndex = null;
function handleBibleVersionDragStart(e) {
    bibleVersionDraggedIndex = parseInt(e.currentTarget.getAttribute('data-index'));
    e.dataTransfer.effectAllowed = 'move';
}
function handleBibleVersionDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}
async function handleBibleVersionDrop(e) {
    e.preventDefault();
    const targetIndex = parseInt(e.currentTarget.getAttribute('data-index'));
    if (bibleVersionDraggedIndex === null || bibleVersionDraggedIndex === targetIndex) return;

    const list = [...bibleVersionManagerList];
    const movedItem = list.splice(bibleVersionDraggedIndex, 1)[0];
    list.splice(targetIndex, 0, movedItem);

    bibleVersionManagerList = list;
    renderBibleVersionManagerList();

    const order = list.map(v => v.fileName);
    const result = await window.electronAPI.saveBibleVersionOrder({ order });
    if (result && result.success) {
        await loadBibleVersions();
    }
}

function getBulkReplacePayload(mode = 'preview') {
    return {
        mode,
        findText: document.getElementById('bulk-replace-find').value,
        replaceText: document.getElementById('bulk-replace-replace').value,
        target: document.getElementById('bulk-replace-target').value,
        field: document.getElementById('bulk-replace-field').value,
        caseSensitive: document.getElementById('bulk-replace-case-sensitive').value === 'on'
    };
}

function syncBulkReplaceFieldOptions() {
    const target = document.getElementById('bulk-replace-target').value;
    const fieldSelect = document.getElementById('bulk-replace-field');
    if (!fieldSelect) return;

    if (target === 'bible') {
        fieldSelect.innerHTML = `
            <option value="lyrics">Chỉ lời / nội dung</option>
        `;
    } else if (target === 'all') {
        fieldSelect.innerHTML = `
            <option value="all">Tiêu đề + Lời (Songs) / nội dung (Bible)</option>
            <option value="lyrics">Chỉ lời / nội dung</option>
        `;
    } else {
        fieldSelect.innerHTML = `
            <option value="all">Tiêu đề + Lời</option>
            <option value="title">Chỉ tiêu đề</option>
            <option value="lyrics">Chỉ lời / nội dung</option>
        `;
    }
}

function renderBulkReplaceSummary(result, applied = false) {
    const summary = document.getElementById('bulk-replace-summary');
    if (!summary) return;
    if (!result || result.success === false) {
        summary.textContent = result && result.error ? result.error : 'Không thể phân tích dữ liệu.';
        return;
    }

    const verb = applied ? 'Đã thay' : 'Sẽ thay';
    const parts = [];
    if (result.songs && result.songs.changedItems > 0) {
        parts.push(`${verb} trong ${result.songs.changedItems} bài hát (${result.songs.totalMatches} lần match)`);
    }
    if (result.bible && result.bible.changedFiles > 0) {
        parts.push(`${verb} trong ${result.bible.changedFiles} file Bible XML (${result.bible.totalMatches} lần match)`);
    }

    summary.textContent = parts.length ? parts.join(' • ') : 'Không tìm thấy nội dung phù hợp.';
}

async function previewBulkReplace() {
    const result = await window.electronAPI.bulkReplaceLibraryText(getBulkReplacePayload('preview'));
    renderBulkReplaceSummary(result, false);
}

async function applyBulkReplace() {
    const payload = getBulkReplacePayload('apply');
    if (!String(payload.findText || '').trim()) {
        renderBulkReplaceSummary({ success: false, error: 'Vui lòng nhập nội dung cần tìm.' });
        return;
    }

    const preview = await window.electronAPI.bulkReplaceLibraryText({ ...payload, mode: 'preview' });
    renderBulkReplaceSummary(preview, false);
    if (!preview || preview.success === false) return;
    if ((preview.songs?.changedItems || 0) === 0 && (preview.bible?.changedFiles || 0) === 0) return;

    const confirmed = await askConfirm('Áp dụng thay thế hàng loạt cho dữ liệu hiện có? Hành động này sẽ ghi đè dữ liệu nguồn và tạo backup cho Songs.', { okText: 'Áp dụng' });
    if (!confirmed) return;

    const result = await window.electronAPI.bulkReplaceLibraryText(payload);
    renderBulkReplaceSummary(result, true);
    if (!result || result.success === false) return;

    if (payload.target === 'songs' || payload.target === 'all') {
        await loadLibrary();
    }
    if (payload.target === 'bible' || payload.target === 'all') {
        await loadBibleVersions();
        if (currentBibleVersionFileName) {
            await changeBibleVersion(currentBibleVersionFileName);
        }
    }
}

async function reloadSongsList() {
    try {
        songLibrary = await window.electronAPI.loadSongs();
        renderLibrary();
    } catch (e) {
        console.error('Failed to reload songs:', e);
    }
}

async function handleScanAndSyncPreviousLibrary() {
    const statusMsg = document.getElementById('library-sync-status-msg');
    if (statusMsg) {
        statusMsg.style.display = 'block';
        statusMsg.style.color = '#38bdf8';
        statusMsg.textContent = 'Đang quét toàn bộ máy tính để tìm thư viện bài hát từ các phiên bản cũ...';
    }
    try {
        const res = await window.electronAPI.syncPreviousLibrary();
        if (res && res.success) {
            const added = res.addedCount || 0;
            const updated = res.updatedCount || 0;
            const total = res.totalSongs || 0;
            let msg = '';
            if (added > 0 || updated > 0) {
                msg = `✓ Đã đồng bộ thành công: thêm ${added} bài hát mới, cập nhật ${updated} bài từ phiên bản cũ. Tổng số bài: ${total}.`;
                await reloadSongsList();
            } else {
                msg = `✓ Thư viện đã đầy đủ và mới nhất (${total} bài). Không có bài hát nào bị thiếu từ các phiên bản cũ.`;
            }
            if (statusMsg) {
                statusMsg.style.color = '#10b981';
                statusMsg.textContent = msg;
            }
            alert(msg);
        } else {
            const err = (res && res.error) || 'Không thể quét thư viện bài hát cũ.';
            if (statusMsg) {
                statusMsg.style.color = '#f43f5e';
                statusMsg.textContent = err;
            }
            alert(err);
        }
    } catch (e) {
        console.error('handleScanAndSyncPreviousLibrary error:', e);
        if (statusMsg) {
            statusMsg.style.color = '#f43f5e';
            statusMsg.textContent = 'Lỗi: ' + (e.message || e);
        }
        alert('Lỗi: ' + (e.message || e));
    }
}

async function handleImportLibraryFolder() {
    try {
        const res = await window.electronAPI.importLibraryFolder();
        if (!res || res.canceled) return;
        if (res.success) {
            const msg = `✓ Đã nhập thành công ${res.addedCount} bài mới, cập nhật ${res.updatedCount} bài! Tổng thư viện: ${res.totalSongs} bài.`;
            await reloadSongsList();
            alert(msg);
        } else {
            alert('Lỗi: ' + (res.error || 'Không thể nhập thư mục đã chọn.'));
        }
    } catch (e) {
        alert('Lỗi khi nhập thư mục: ' + (e.message || e));
    }
}

async function handleExportLibraryBackup() {
    try {
        const res = await window.electronAPI.exportSongsToFile();
        if (res && res.filePath) {
            alert(`✓ Đã sao lưu thành công ${res.count} bài hát ra file:\n${res.filePath}`);
        }
    } catch (e) {
        alert('Lỗi khi sao lưu: ' + (e.message || e));
    }
}

async function refreshDataPathInfoUI() {
    try {
        if (!window.electronAPI || !window.electronAPI.getDataPathInfo) return;
        const info = await window.electronAPI.getDataPathInfo();
        if (info) {
            const pathEl = document.getElementById('stg-user-data-path');
            if (pathEl) pathEl.value = info.userDataPath || '';
            const badgeEl = document.getElementById('stg-data-stats-badge');
            if (badgeEl) {
                badgeEl.textContent = `🎵 ${info.songsCount || 0} bài hát | 📖 ${info.bibleCount || 0} bản dịch`;
            }
            const storeNoteEl = document.getElementById('stg-store-data-note');
            if (storeNoteEl) storeNoteEl.style.display = info.isStoreBuild ? 'block' : 'none';
            const reloadBlockEl = document.getElementById('stg-reload-default-block');
            if (reloadBlockEl) reloadBlockEl.style.display = info.hasBundledData === false ? 'none' : 'flex';
        }
    } catch (e) {
        console.error('Failed to load data path info:', e);
    }
}

async function handleOpenDataFolder() {
    try {
        if (window.electronAPI && window.electronAPI.openDataFolder) {
            const res = await window.electronAPI.openDataFolder();
            if (res && !res.success) {
                alert('Không thể mở thư mục: ' + (res.error || 'Lỗi không xác định'));
            }
        }
    } catch (e) {
        alert('Lỗi: ' + (e.message || e));
    }
}

async function handleChangeDataFolder() {
    try {
        if (!window.electronAPI || !window.electronAPI.changeDataFolder) return;
        const res = await window.electronAPI.changeDataFolder();
        if (!res || res.canceled) return;
        if (res.success) {
            alert(`✓ Đã đổi thư mục dữ liệu thành công sang:\n${res.newPath}\nToàn bộ dữ liệu hiện tại đã được sao chép sang vị trí mới.`);
            await refreshDataPathInfoUI();
            await reloadSongsList();
            if (typeof loadBibleVersions === 'function') await loadBibleVersions();
        } else {
            alert('Lỗi khi đổi thư mục: ' + (res.error || 'Không rõ nguyên nhân'));
        }
    } catch (e) {
        alert('Lỗi: ' + (e.message || e));
    }
}

async function handleReloadDefaultData() {
    const statusEl = document.getElementById('stg-data-reload-status');
    if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.style.color = '#38bdf8';
        statusEl.style.background = 'rgba(56, 189, 248, 0.1)';
        statusEl.textContent = 'Đang nạp lại dữ liệu gốc (bài hát và các bản dịch Kinh Thánh)...';
    }
    try {
        if (!window.electronAPI || !window.electronAPI.reloadDefaultData) {
            throw new Error('API không khả dụng');
        }
        const res = await window.electronAPI.reloadDefaultData();
        if (res && res.success) {
            const msg = `✓ Đã nạp lại dữ liệu gốc thành công: ${res.songsCount} bài hát, ${res.totalBibles} bản dịch Kinh Thánh sẵn sàng!`;
            if (statusEl) {
                statusEl.style.color = '#10b981';
                statusEl.style.background = 'rgba(16, 185, 129, 0.1)';
                statusEl.textContent = msg;
            }
            await reloadSongsList();
            if (typeof loadBibleVersions === 'function') await loadBibleVersions();
            if (typeof loadBibleVersionManagerList === 'function') await loadBibleVersionManagerList();
            await refreshDataPathInfoUI();
            alert(msg);
        } else {
            const err = (res && res.error) || 'Không thể nạp dữ liệu gốc.';
            if (statusEl) {
                statusEl.style.color = '#f43f5e';
                statusEl.style.background = 'rgba(244, 63, 94, 0.1)';
                statusEl.textContent = err;
            }
            alert('Lỗi: ' + err);
        }
    } catch (e) {
        console.error('handleReloadDefaultData error:', e);
        if (statusEl) {
            statusEl.style.color = '#f43f5e';
            statusEl.style.background = 'rgba(244, 63, 94, 0.1)';
            statusEl.textContent = 'Lỗi: ' + (e.message || e);
        }
        alert('Lỗi: ' + (e.message || e));
    }
}

// --- Initialization ---
window.addEventListener('DOMContentLoaded', async () => {
    await loadSettings();
    syncBulkReplaceFieldOptions();
    await loadCustomFonts();
    await loadStyleTemplates();
    loadLibrary();
    loadBibleVersions();
    refreshDataPathInfoUI();
    loadMedia();
    setTimeout(loadSystemFonts, 0);
    setTimeout(syncMonitorVisibility, 0);
    if (window.electronAPI && typeof window.electronAPI.getAppVersion === 'function') {
        window.electronAPI.getAppVersion().then(ver => {
            const el = document.getElementById('stg-sidebar-app-version');
            if (el && ver) el.textContent = `Presentation For Church v${ver}`;
            const foot = document.getElementById('app-version-footer');
            if (foot && ver) foot.textContent = `v${ver}`;
        }).catch(() => {});
    }
    document.querySelectorAll('#style-template-manager-modal input, #style-template-manager-modal select').forEach(el => {
        const markDirtyAndPreview = () => { styleEditorDirty = true; updateStyleTemplatePreview(); };
        el.addEventListener('input', markDirtyAndPreview);
        el.addEventListener('change', markDirtyAndPreview);
    });
    window.electronAPI.onLiveRefreshCustomFonts(async () => {
        await loadCustomFonts();
    });

    if (window.electronAPI && window.electronAPI.onLibrarySyncNotification) {
        window.electronAPI.onLibrarySyncNotification((event, syncData) => {
            if (syncData && (syncData.addedCount > 0 || syncData.updatedCount > 0)) {
                reloadSongsList();
                const banner = document.createElement('div');
                banner.style.cssText = 'position:fixed;bottom:24px;left:24px;background:#0f172a;color:#38bdf8;padding:12px 20px;border-radius:10px;border:1px solid rgba(56,189,248,0.4);box-shadow:0 8px 30px rgba(0,0,0,0.5);z-index:99999;font-size:13px;font-weight:600;display:flex;align-items:center;gap:10px;animation:fadeIn 0.3s ease;';
                banner.innerHTML = `<span>🔄</span><span>✓ Đã tự động đồng bộ ${syncData.addedCount} bài hát từ phiên bản cũ trên máy của bạn!</span><button style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:16px;margin-left:8px;">✕</button>`;
                banner.querySelector('button').addEventListener('click', () => banner.remove());
                document.body.appendChild(banner);
                setTimeout(() => { if (banner.parentElement) banner.remove(); }, 7000);
            }
        });
    }

    // Schedule container: drop media to add as standalone item
    const scheduleContainer = document.getElementById('schedule-container');
    scheduleContainer.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
    });
    scheduleContainer.addEventListener('drop', (e) => {
        if (e.target.closest('[data-schedule-item]')) return;
        e.preventDefault();
        if (e.dataTransfer.files && e.dataTransfer.files.length) { addDroppedFiles(e.dataTransfer.files, schedule.length); return; }
        try {
            const mediaItem = JSON.parse(e.dataTransfer.getData('application/json'));
            addMediaToSchedule(mediaItem);
        } catch (err) { console.error('Schedule drop error:', err); }
    });

    // Tự động bôi đen toàn bộ chữ trong thanh tìm kiếm Library (Songs/Bible) khi click chuột lại
    const libSearchEl = document.getElementById('library-search');
    if (libSearchEl) {
        let shouldSelectAll = false;
        libSearchEl.addEventListener('mousedown', () => {
            if (document.activeElement !== libSearchEl) {
                shouldSelectAll = true;
            }
        });
        libSearchEl.addEventListener('focus', () => {
            setTimeout(() => {
                if (document.activeElement === libSearchEl && libSearchEl.value) {
                    libSearchEl.select();
                }
            }, 0);
        });
        libSearchEl.addEventListener('mouseup', () => {
            if (shouldSelectAll) {
                shouldSelectAll = false;
                if (libSearchEl.value) libSearchEl.select();
            }
        });
        libSearchEl.addEventListener('blur', () => {
            shouldSelectAll = false;
        });
    }
});

// resize handler moved and debounced below

async function loadSettings() {
    const saved = await window.electronAPI.loadSettings();
    if (saved) {
        globalSettings = mergeGlobalSettings(saved);
    }
    rebuildShortcutActionMap();
    applySettings();
}

// ===== Skin giao diện cửa sổ operator (src/css/ui-themes.css) =====
// dark: skin tối → ép class `dark` của Tailwind để các màu chữ gốc đọc được; hdr: có cho chọn kiểu header không.
const UI_SKINS = [
    { id: 'classic',  name: 'Cổ điển',  tag: 'GỐC', desc: 'Giao diện hiện tại của ứng dụng', dark: false, hdr: false, sw: ['#1e293b', '#ffffff', '#4f46e5'] },
    { id: 'mist',     name: 'Mist',     tag: 'SÁNG',     desc: 'Xám-xanh dịu, nhấn xanh ngọc',      dark: false, hdr: true,  sw: ['#e4ebee', '#ffffff', '#0d9488'] },
    { id: 'iris',     name: 'Iris',     tag: 'SÁNG',     desc: 'Viền mảnh, nhấn chàm',              dark: false, hdr: true,  sw: ['#eceef5', '#ffffff', '#5048e5'] },
    { id: 'honey',    name: 'Honey',    tag: 'SÁNG',     desc: 'Trắng ngà ấm, nhấn hổ phách',       dark: false, hdr: true,  sw: ['#ebe9e5', '#fffffd', '#e08a00'] },
    { id: 'sage',     name: 'Sage',     tag: 'SÁNG',     desc: 'Xám lá, nhấn xanh lá đậm',          dark: false, hdr: true,  sw: ['#e4e8df', '#fbfcfa', '#3a7653'] },
    { id: 'midnight', name: 'Midnight', tag: 'TỐI',      desc: 'Xanh đêm, nhấn hổ phách',           dark: true,  hdr: true,  sw: ['#0a0f1b', '#121929', '#f5a524'] },
    { id: 'candy',    name: 'Candy',    tag: 'NHIỀU MÀU', desc: 'Mỗi khu vực một màu, thân thiện',  dark: false, hdr: false, sw: ['#6d5dfc', '#ff4d6d', '#10b981', '#f59e0b'] },
    { id: 'studio',   name: 'Studio',   tag: 'TỐI · MÀU', desc: 'Kiểu phòng điều khiển, dày đặc',   dark: true,  hdr: false, sw: ['#0e1527', '#22d3ee', '#ff3158'] }
];
const UI_HEADERS = [
    { id: 'a', name: 'Đậm',  tip: 'Bản đậm của màu nhấn, chữ trắng' },
    { id: 'b', name: 'Than', tip: 'Xám than pha màu theme, dịu hơn đen thuần' },
    { id: 'c', name: 'Đặc',  tip: 'Đúng màu nhấn của theme' },
    { id: 'd', name: 'Sáng', tip: 'Nền nhạt pha màu nhấn, có vạch màu dưới header' },
    { id: 'e', name: 'Vạch', tip: 'Header không tô màu, chỉ có vạch màu mảnh trên đầu thẻ' }
];
let uiPick = { skin: 'classic', hdr: 'e' };   // lựa chọn đang xem trong Cài đặt (chưa lưu)
let uiPickInit = false;                      // chỉ ghi uiPick vào cài đặt khi hộp Cài đặt đã khởi tạo nó

// Áp skin lên <html>. Dùng cho (1) skin đã lưu (applyUiSkin) và (2) ĐỔI THỬ tạm thời khi đang chọn trong Cài đặt
// (applyUiSkinFor với lựa chọn chưa lưu) — chỉ đổi thuộc tính/class trên <html>, KHÔNG ghi vào globalSettings.
// Thanh menu tùy biến: bật khi dùng skin, tắt (và trả lại thanh gốc của HĐH) khi về Cổ điển.
let customMenubarOn = null;   // null = chưa từng đặt (Cổ điển lúc khởi động: không đụng thanh gốc)
function setAppMenubar(on) {
    const bar = document.getElementById('appMenubar');
    if (!bar) return;
    bar.hidden = !on;
    if (customMenubarOn === null && !on) { customMenubarOn = false; return; }
    if (customMenubarOn !== on) {
        customMenubarOn = on;
        if (window.electronAPI && electronAPI.setCustomMenubar) electronAPI.setCustomMenubar(on).catch(() => {});
    }
    if (on) refreshAppMenubar();
}
async function refreshAppMenubar() {
    const bar = document.getElementById('appMenubar');
    if (!bar || bar.hidden || !window.electronAPI || !electronAPI.appMenuLabels) return;
    try {
        const labels = await electronAPI.appMenuLabels();
        document.getElementById('ambMenus').innerHTML = labels.map((l, i) => `<button type="button" data-i="${i}" aria-haspopup="menu">${escapeHtml(l)}</button>`).join('');
        const ver = await electronAPI.getAppVersion();
        document.getElementById('ambVer').textContent = ver ? 'v' + ver : '';
    } catch (e) { /* menu chưa sẵn sàng */ }
}

function applyUiSkinFor(skinId, hdrId) {
    const skin = UI_SKINS.find(k => k.id === skinId) || UI_SKINS[0];
    const hdr = UI_HEADERS.some(k => k.id === hdrId) ? hdrId : 'e';
    const root = document.documentElement;
    if (skin.id === 'classic') {                // Cổ điển: bỏ thuộc tính, class dark theo Dark Mode cũ (globalSettings.theme)
        root.removeAttribute('data-ui-skin');
        root.removeAttribute('data-ui-hdr');
        root.classList.toggle('dark', globalSettings.theme === 'dark');
        setAppMenubar(false);
        if (window.__bandRefreshTitle) __bandRefreshTitle();
        return;
    }
    root.setAttribute('data-ui-skin', skin.id);
    root.setAttribute('data-ui-hdr', hdr);
    root.classList.toggle('dark', !!skin.dark);
    setAppMenubar(true);
    if (window.__bandRefreshTitle) __bandRefreshTitle();
}
// Đang mở tab Giao diện (uiPickInit) → giữ lựa chọn đang thử; ngược lại dùng skin đã lưu.
function applyUiSkin() {
    if (uiPickInit) applyUiSkinFor(uiPick.skin, uiPick.hdr);
    else applyUiSkinFor(globalSettings.uiSkin, globalSettings.uiHeader);
}

function uiPreviewHtml() {
    const song = (t, sel) => `<div class="uip-song${sel ? ' sel' : ''}">${t}</div>`;
    const card = (l, t, sel) => `<div class="uip-card${sel ? ' sel' : ''}"><div class="l">${l}</div><div class="t">${t}</div></div>`;
    const tiles = ['#9fd0e8', '#9db0ee', '#b39df0', '#d6a0ee', '#ee9fe3'].map(c => `<i style="background:${c}"></i>`).join('');
    return `<div class="uip-grid">
        <div class="uip-p"><div class="uip-h"><b>Schedule</b></div><div class="uip-b">
            <div class="uip-row"><i></i>Bình An Vua!…<span class="tg">LIVE</span></div>
            <div class="uip-row sel"><i></i>Cháy lên vì gió,<span class="tg">ON</span></div></div></div>
        <div class="uip-p"><div class="uip-h"><b>Preview</b><span class="uip-btn">ON</span><span class="uip-btn pri">Go Live</span></div><div class="uip-b">
            ${card('Slide 1', 'Cháy lên vì gió,<br>Thổi đến nơi đây', true)}${card('Slide 2', 'Cháy theo luồng gió,<br>Biến đổi người tôi', false)}</div></div>
        <div class="uip-p"><div class="uip-h"><b>Live</b><span class="uip-btn">Clear</span><span class="uip-btn live">Live</span></div><div class="uip-b">
            ${card('Slide 1', 'Bình An Vua! Thần Khôn Ngoan!', true)}${card('Slide 2', 'Vua các chúa! Thần Oai Nghiêm!', false)}</div></div>
        <div class="uip-p"><div class="uip-h"><span class="tab on">Songs</span><span class="tab">Bible</span></div><div class="uip-b">
            ${song('020 Chào mừng', false)}${song('021 Cháy lên vì gió,', true)}${song('022 Chẳng ai ngoài Giê-xu', false)}
            <span class="uip-btn pri" style="height:18px;justify-content:center">ADD TO SCHEDULE</span></div></div>
        <div class="uip-p"><div class="uip-h"><b>Media</b></div><div class="uip-b"><div class="uip-tiles">${tiles}${tiles}</div></div></div>
        <div class="uip-p"><div class="uip-h"><b>Screen Monitor</b><span class="uip-btn">ON</span></div><div class="uip-b"><div class="uip-mon">Bình An Vua!</div></div></div>
    </div><span class="uip-band">Chat</span>`;
}

function renderUiSkinPane() {
    const grid = document.getElementById('uiSkinGrid');
    const hdrRow = document.getElementById('uiHdrRow');
    const prev = document.getElementById('uiPreview');
    if (!grid || !hdrRow || !prev) return;
    const skin = UI_SKINS.find(k => k.id === uiPick.skin) || UI_SKINS[0];
    grid.innerHTML = UI_SKINS.map(k => `<button type="button" class="uis-card" data-skin="${k.id}" title="${k.desc}" aria-pressed="${k.id === skin.id}">
        <span class="uis-sw">${k.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span>
        <span class="uis-top"><span class="uis-name">${k.name}</span><span class="uis-tag">${k.tag}</span></span></button>`).join('');
    hdrRow.innerHTML = UI_HEADERS.map(h => `<button type="button" class="uis-chip" data-hdr="${h.id}" title="${h.tip}" aria-pressed="${h.id === uiPick.hdr}" ${skin.hdr ? '' : 'disabled'}>${h.id.toUpperCase()} · ${I18N.t(h.name)}</button>`).join('');
    const help = document.getElementById('uiHdrHelp');
    if (help) help.textContent = skin.hdr
        ? 'Màu của thanh tiêu đề trên mỗi khu vực (áp dụng cho nhóm Mist, Iris, Honey, Sage, Midnight).'
        : (skin.id === 'classic' ? 'Kiểu "Cổ điển" giữ header như hiện tại.' : 'Phong cách này có header riêng (không chọn kiểu).');
    prev.setAttribute('data-ui-skin', skin.id);
    prev.setAttribute('data-ui-hdr', uiPick.hdr);
    prev.innerHTML = uiPreviewHtml();
    applyUiSkinFor(uiPick.skin, uiPick.hdr);   // đổi thử tạm thời trên cửa sổ chính; Huỷ/đóng sẽ khôi phục, Lưu mới giữ
}

function initUiSkinPane() {
    uiPick = {
        skin: UI_SKINS.some(k => k.id === globalSettings.uiSkin) ? globalSettings.uiSkin : 'classic',
        hdr: UI_HEADERS.some(k => k.id === globalSettings.uiHeader) ? globalSettings.uiHeader : 'e'
    };
    uiPickInit = true;
    renderUiSkinPane();
}

(function bindUiSkinPane() {
    // chọn ngôn ngữ trong Cài đặt: đổi thử ngay (Lưu mới giữ, Huỷ quay lại); dựng lại phần chữ do JS tự ghép khi đổi ngôn ngữ
    document.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'settings-language') I18N.set(e.target.value === 'en' ? 'en' : 'vi');
    });
    window.addEventListener('i18n-change', function () { if (uiPickInit) renderUiSkinPane(); refreshAppMenubar(); });
    // bấm nút trên thanh menu tùy biến → mở submenu thật ngay dưới nút
    document.addEventListener('click', async function (e) {
        const b = e.target.closest && e.target.closest('#ambMenus [data-i]');
        if (!b) return;
        const r = b.getBoundingClientRect();
        b.setAttribute('aria-expanded', 'true');
        try { await electronAPI.appMenuPopup(Number(b.dataset.i), r.left, r.bottom); } catch (err) { /* bỏ qua */ }
        b.removeAttribute('aria-expanded');
    });
    document.addEventListener('click', function (e) {
        const card = e.target.closest && e.target.closest('#uiSkinGrid [data-skin]');
        if (card) { uiPick.skin = card.dataset.skin; uiPickInit = true; renderUiSkinPane(); return; }
        const chip = e.target.closest && e.target.closest('#uiHdrRow [data-hdr]');
        if (chip && !chip.disabled) { uiPick.hdr = chip.dataset.hdr; uiPickInit = true; renderUiSkinPane(); }
    });
})();

function applySettings() {
    // Apply Theme
    if (globalSettings.theme === 'dark') {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }

    // Ngôn ngữ giao diện (vi | en)
    if (window.I18N) I18N.set(globalSettings.language);

    // Skin giao diện (có thể ép/bỏ class dark theo skin)
    applyUiSkin();

    // Apply Next Verse toggle
    updateNextVerseVisibility();

    // Refresh Preview
    if (currentSlides && currentPreviewIndex >= 0) {
        updatePreviewOutput(currentSlides[currentPreviewIndex].content);
    }
    // Refresh Live & Monitor
    if (liveSlides.length > 0 && currentLiveIndex >= 0) {
        const liveContent = liveSlides[currentLiveIndex].content;
        const nextVerse = getNextVerseContent();
        updateLiveOutput(liveContent);
        updateMediaMonitorOutput(liveContent, nextVerse);
    }


    if (currentScheduleIndex >= 0 && schedule[currentScheduleIndex]) {
        loadToPreview(schedule[currentScheduleIndex]);
    } else {
        const previewText = document.getElementById('preview-lyrics-text');
        if (previewText && currentPreviewStyle) {
            currentPreviewStyle = normalizeSlideStyle(currentPreviewStyle);
            applyStyleToElement(previewText, currentPreviewStyle);
        }
    }

    if (currentLiveStyle) {
        currentLiveStyle = normalizeSlideStyle(currentLiveStyle);
    }

    const mediaText = document.getElementById('media-monitor-lyrics-text');
    if (mediaText && currentLiveStyle) {
        applyStyleToElement(mediaText, currentLiveStyle);
    }

    const editorPreviewText = document.getElementById('editor-preview-text');
    if (editorPreviewText && editorStyle) {
        editorStyle = normalizeSlideStyle(editorStyle);
        applyStyleToElement(editorPreviewText, editorStyle);
    }

    if (liveSlides.length > 0 && currentLiveIndex >= 0 && currentLiveIndex < liveSlides.length) {
        sendToLiveWindow({
            text: liveSlides[currentLiveIndex].content,
            background: currentLiveBackground || null
        });
    } else if (currentLiveStyle) {
        sendToLiveWindow({ text: null, style: currentLiveStyle, background: currentLiveBackground || null });
    }

    updateNextVerseVisibility();
}

function updateNextVerseVisibility() {
    const containers = [
        document.getElementById('preview-next-verse-box'),
        document.getElementById('media-next-verse-box')
    ];
    const btn = document.getElementById('btn-toggle-next-verse');
    const isVisible = !!globalSettings.showNextVerse;

    containers.forEach(c => {
        if (c) c.style.display = isVisible ? 'block' : 'none';
    });

    if (btn) {
        if (isVisible) {
            btn.classList.add('bg-indigo-600');
            btn.classList.remove('bg-white/10');
        } else {
            btn.classList.remove('bg-indigo-600');
            btn.classList.add('bg-white/10');
        }
    }
}

function toggleNextVerseSetting() {
    globalSettings.showNextVerse = !globalSettings.showNextVerse;

    // Synchronize with the Settings Modal select box to prevent 'saveSettings' from reverting it
    const settingsSelect = document.getElementById('settings-show-next-verse');
    if (settingsSelect) {
        settingsSelect.value = globalSettings.showNextVerse ? 'on' : 'off';
    }

    updateNextVerseVisibility();
    saveSettings();


    // Refresh Preview
    if (currentSlides && currentPreviewIndex >= 0) {
        updatePreviewOutput(currentSlides[currentPreviewIndex].content);
    }

    // Refresh Live & Monitor
    if (liveSlides.length > 0 && currentLiveIndex >= 0) {
        const liveContent = liveSlides[currentLiveIndex].content;
        const nextVerse = getNextVerseContent();
        updateLiveOutput(liveContent);
        updateMediaMonitorOutput(liveContent, nextVerse);

        // Re-broadcast live output to update the next verse in Live window
        sendToLiveWindow({
            text: liveContent,
            background: currentLiveBackground || null
        });
    }
}

function onPreviewTemplateChange(templateId) {
    selectedTemplateId = templateId || 'default';
    pendingPreviewTemplateId = selectedTemplateId;

    const scheduleItem = schedule[currentScheduleIndex] || currentEditingSong || null;
    const contentType = getCurrentPreviewContentType();
    const defaultStyle = scheduleItem ? getDefaultStyleForItem(scheduleItem) : normalizeSlideStyle({}, {}, contentType);
    currentPreviewBaseStyle = cloneStyle(defaultStyle, contentType);

    if (selectedTemplateId === 'default') {
        pendingPreviewTemplateStyle = null;
        currentPreviewStyle = cloneStyle(currentPreviewBaseStyle, contentType);
    } else {
        const template = getStyleTemplateById(selectedTemplateId);
        if (!template || (scheduleItem && !styleTemplateAppliesToItem(template, scheduleItem))) {
            pendingPreviewTemplateStyle = null;
            currentPreviewStyle = cloneStyle(currentPreviewBaseStyle, contentType);
            selectedTemplateId = 'default';
            pendingPreviewTemplateId = 'default';
        } else {
            pendingPreviewTemplateStyle = normalizeSlideStyle(template.style || {}, {}, contentType);
            currentPreviewStyle = cloneStyle(pendingPreviewTemplateStyle, contentType);
        }
    }

    if (currentSlides.length > 0 && currentPreviewIndex >= 0 && currentPreviewIndex < currentSlides.length) {
        updatePreviewOutput(currentSlides[currentPreviewIndex].content);
    } else {
        const previewText = document.getElementById('preview-lyrics-text');
        if (previewText) applyStyleToElement(previewText, currentPreviewStyle);
    }
    updateStyleTemplateQuickControls();
}

function syncPreviewTemplateSelectionFromItem(item = null) {
    const scheduleItem = item && item.scheduleId ? item : null;
    const contentType = item && item.type === 'bible' ? 'bible' : 'song';
    currentPreviewBaseStyle = scheduleItem ? getDefaultStyleForItem(scheduleItem) : normalizeSlideStyle(item && item.style ? item.style : {}, {}, contentType);
    pendingPreviewTemplateStyle = null;
    selectedTemplateId = scheduleItem && scheduleItem.appliedTemplateId ? scheduleItem.appliedTemplateId : 'default';
    pendingPreviewTemplateId = selectedTemplateId;
    if (selectedTemplateId !== 'default' && !getStyleTemplateById(selectedTemplateId)) {
        selectedTemplateId = 'default';
        pendingPreviewTemplateId = 'default';
    }
    renderStyleTemplateQuickOptions();
}

function buildAppliedScheduleTemplateStyle(templateId, item) {
    const contentType = item && item.type === 'bible' ? 'bible' : 'song';
    if (!templateId || templateId === 'default') {
        return {
            style: cloneStyle(getDefaultStyleForItem(item), contentType),
            appliedTemplateId: null,
            appliedTemplateName: null
        };
    }
    const template = getStyleTemplateById(templateId);
    if (!template) {
        return {
            style: cloneStyle(getDefaultStyleForItem(item), contentType),
            appliedTemplateId: null,
            appliedTemplateName: null
        };
    }
    return {
        style: normalizeSlideStyle(template.style || {}, {}, contentType),
        appliedTemplateId: template.id,
        appliedTemplateName: template.name
    };
}

function refreshPreviewAfterScheduleTemplateApply() {
    renderSchedule();
    if (currentScheduleIndex >= 0 && schedule[currentScheduleIndex]) {
        loadToPreview(schedule[currentScheduleIndex]);
    }
    if (currentLiveScheduleIndex >= 0 && schedule[currentLiveScheduleIndex] && currentLiveIndex >= 0 && liveSlides[currentLiveIndex]) {
        currentLiveStyle = normalizeSlideStyle(schedule[currentLiveScheduleIndex].style || currentLiveStyle || {});
        updateLiveOutput(liveSlides[currentLiveIndex].content);
        sendToLiveWindow({
            text: liveSlides[currentLiveIndex].content,
            background: currentLiveBackground || schedule[currentLiveScheduleIndex].background || null
        });
    }
}

function applyPreviewTemplateToCurrentSchedule() {
    const item = schedule[currentScheduleIndex];
    if (!item || item.isMediaOnly) return;
    const applied = buildAppliedScheduleTemplateStyle(selectedTemplateId, item);
    item.style = applied.style;
    item.appliedTemplateId = applied.appliedTemplateId;
    item.appliedTemplateName = applied.appliedTemplateName;
    if (!item.sourceStyle) {
        item.sourceStyle = getDefaultStyleForItem(item);
    }
    refreshPreviewAfterScheduleTemplateApply();
}

function applyPreviewTemplateToScheduleType() {
    const currentItem = schedule[currentScheduleIndex];
    if (!currentItem || currentItem.isMediaOnly) return;
    const targetType = currentItem.type;
    schedule = schedule.map(item => {
        if (!item || item.isMediaOnly || item.type !== targetType) return item;
        const applied = buildAppliedScheduleTemplateStyle(selectedTemplateId, item);
        return {
            ...item,
            sourceStyle: item.sourceStyle || getDefaultStyleForItem(item),
            style: applied.style,
            appliedTemplateId: applied.appliedTemplateId,
            appliedTemplateName: applied.appliedTemplateName
        };
    });
    refreshPreviewAfterScheduleTemplateApply();
}

// Đồng bộ theme modal Settings với globalSettings.theme (dùng chung
// công tắc theme của app — KHÔNG theo prefers-color-scheme hệ điều
// hành, vì app đã có setting riêng, đổi ở đây phải áp dụng cho cả app).
function applyStgTheme() {
    const modal = document.getElementById('settings-modal');
    const isLight = globalSettings.theme === 'light';
    modal.setAttribute('data-theme', isLight ? 'light' : 'dark');
    const toggle = document.getElementById('stgThemeToggle');
    if (toggle) toggle.checked = !isLight;
}

let settingsOpenTheme = null;

function copyBandSettingLink(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input || !input.value) return;
    const finish = () => {
        const oldText = btn.textContent;
        btn.textContent = 'Đã chép!';
        setTimeout(() => { btn.textContent = oldText; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(input.value).then(finish).catch(() => {
            input.select();
            document.execCommand('copy');
            finish();
        });
    } else {
        input.select();
        document.execCommand('copy');
        finish();
    }
}

function showBandQrModal(inputId, title) {
    const input = document.getElementById(inputId);
    if (!input || !input.value) return;
    const url = input.value;
    const modal = document.getElementById('stg-qr-modal');
    const titleEl = document.getElementById('stgQrModalTitle');
    const imgEl = document.getElementById('stgQrModalImg');
    const copyBtn = document.getElementById('stgQrModalCopyBtn');
    if (!modal || !imgEl) return;

    const stgModal = document.getElementById('settings-modal');
    const curTheme = (stgModal && stgModal.getAttribute('data-theme')) || (typeof globalSettings !== 'undefined' && globalSettings.theme) || 'dark';
    modal.setAttribute('data-theme', curTheme);

    if (titleEl) titleEl.textContent = title || 'Mã QR';

    try {
        if (typeof qrcode === 'function') {
            const qr = qrcode(0, 'M');
            qr.addData(url);
            qr.make();
            imgEl.src = qr.createDataURL(5, 10);
        } else {
            // Không gọi dịch vụ QR bên ngoài: URL có Room Code là bí mật vào phòng.
            imgEl.removeAttribute('src');
            if (titleEl) titleEl.textContent = 'Không tạo được mã QR (thiếu thư viện QR cục bộ)';
        }
    } catch (e) {
        imgEl.removeAttribute('src');
        if (titleEl) titleEl.textContent = 'Không tạo được mã QR';
    }

    if (copyBtn) {
        copyBtn.onclick = function() {
            copyBandSettingLink(inputId, copyBtn);
        };
    }

    modal.style.display = 'flex';
}

function closeBandQrModal() {
    const modal = document.getElementById('stg-qr-modal');
    if (modal) modal.style.display = 'none';
}

function openSettings() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;
    
    // Hiện modal ngay lập tức để người dùng thấy giao diện phản hồi
    modal.style.display = 'flex';

    try {
        settingsOpenTheme = globalSettings.theme;
        ensureSelectHasOption(document.getElementById('settings-font-family-song'), globalSettings.fontFamilySong);
        ensureSelectHasOption(document.getElementById('settings-font-family-bible'), globalSettings.fontFamilyBible);
        applyStgTheme();
        initUiSkinPane();
        const langEl = document.getElementById('settings-language');
        if (langEl) langEl.value = globalSettings.language === 'en' ? 'en' : 'vi';

        const gpuEl = document.getElementById('settings-gpu-acceleration');
        if (gpuEl) gpuEl.checked = globalSettings.gpuAcceleration !== false;

        const singleDispEl = document.getElementById('settings-allow-single-display-live');
        if (singleDispEl) singleDispEl.value = globalSettings.allowSingleDisplayLiveWindow === false ? 'off' : 'on';
        fillLiveDisplayOptions().catch(() => {});

        const nextVerseEl = document.getElementById('settings-show-next-verse');
        if (nextVerseEl) nextVerseEl.value = globalSettings.showNextVerse === false ? 'off' : 'on';

        const autoFitEl = document.getElementById('settings-auto-fit-text');
        if (autoFitEl) autoFitEl.checked = globalSettings.autoFitText !== false;

        const mediaPathEl = document.getElementById('settings-media-path');
        if (mediaPathEl) mediaPathEl.value = globalSettings.mediaPath || '';

        // Kênh Band & Setlist: hiển thị Room ID và các link kết nối Cloud Relay
        if (window.electronAPI && window.electronAPI.bandComm) {
            window.electronAPI.bandComm.getConfig().then(function (cfg) {
                var roomCode = (cfg && cfg.room && cfg.room.code) || '';
                var elCode = document.getElementById('stgBandRoomCode');
                if (elCode) elCode.value = roomCode || '—';
                var elMobile = document.getElementById('stgBandMobileLink');
                if (elMobile) elMobile.value = roomCode ? ('https://channel.worship-official.link/m/?room=' + encodeURIComponent(roomCode)) : 'https://channel.worship-official.link/m/';
                var elComposer = document.getElementById('stgBandComposerLink');
                if (elComposer) elComposer.value = roomCode ? ('https://channel.worship-official.link/setlist/?room=' + encodeURIComponent(roomCode)) : '';

            }).catch(function () {});
        }

        const fontSongEl = document.getElementById('settings-font-family-song');
        if (fontSongEl && globalSettings.fontFamilySong) fontSongEl.value = globalSettings.fontFamilySong;

        const fontBibleEl = document.getElementById('settings-font-family-bible');
        if (fontBibleEl && globalSettings.fontFamilyBible) fontBibleEl.value = globalSettings.fontFamilyBible;

        const fontSizeEl = document.getElementById('settings-font-size');
        if (fontSizeEl) fontSizeEl.value = parseInt(globalSettings.fontSize) || 80;

        const fontColorEl = document.getElementById('settings-font-color');
        if (fontColorEl) fontColorEl.value = globalSettings.color || '#ffffff';

        const textAlignEl = document.getElementById('settings-text-align');
        if (textAlignEl) textAlignEl.value = globalSettings.textAlign || 'center';

        const vertAlignEl = document.getElementById('settings-vertical-align');
        if (vertAlignEl) vertAlignEl.value = globalSettings.verticalAlign || 'middle';

        const strokeWidthEl = document.getElementById('settings-text-stroke-width');
        if (strokeWidthEl) strokeWidthEl.value = Number(globalSettings.textStrokeWidth ?? 5);

        const strokeColorEl = document.getElementById('settings-text-stroke-color');
        if (strokeColorEl) strokeColorEl.value = globalSettings.textStrokeColor || '#000000';

        const mTop = document.getElementById('settings-margin-top');
        if (mTop) mTop.value = Number(globalSettings.textMargin?.top || 0);
        const mRight = document.getElementById('settings-margin-right');
        if (mRight) mRight.value = Number(globalSettings.textMargin?.right || 0);
        const mBottom = document.getElementById('settings-margin-bottom');
        if (mBottom) mBottom.value = Number(globalSettings.textMargin?.bottom || 0);
        const mLeft = document.getElementById('settings-margin-left');
        if (mLeft) mLeft.value = Number(globalSettings.textMargin?.left || 0);

        const pTop = document.getElementById('settings-padding-top');
        if (pTop) pTop.value = Number(globalSettings.textPadding?.top || 0);
        const pRight = document.getElementById('settings-padding-right');
        if (pRight) pRight.value = Number(globalSettings.textPadding?.right || 0);
        const pBottom = document.getElementById('settings-padding-bottom');
        if (pBottom) pBottom.value = Number(globalSettings.textPadding?.bottom || 0);
        const pLeft = document.getElementById('settings-padding-left');
        if (pLeft) pLeft.value = Number(globalSettings.textPadding?.left || 0);

        refreshDataPathInfoUI();
    } catch (err) {
        console.error('[Settings] Lỗi khi điền thông tin cài đặt:', err);
    }
}

async function selectMediaFolder() {
    const path = await window.electronAPI.selectFolder();
    if (path) {
        document.getElementById('settings-media-path').value = path;
    }
}

function closeSettings(canceled = true) {
    uiPickInit = false;
    applyUiSkin();   // bỏ phần đổi thử chưa lưu (Huỷ/X); sau Lưu thì globalSettings đã mang lựa chọn mới
    if (window.I18N) I18N.set(globalSettings.language);   // ngôn ngữ cũng chỉ đổi thử → quay về ngôn ngữ đã lưu
    const langBack = document.getElementById('settings-language');
    if (langBack) langBack.value = globalSettings.language === 'en' ? 'en' : 'vi';
    if (canceled && settingsOpenTheme && globalSettings.theme !== settingsOpenTheme) {
        globalSettings.theme = settingsOpenTheme;
        applyStgTheme();
        applySettings();
    }
    document.getElementById('settings-modal').style.display = 'none';
}

// Settings v2: sidebar chuyển tab, tìm kiếm lọc dòng, toggle theme áp
// dụng ngay cho cả app (không chờ bấm Lưu).
(function initSettingsV2() {
    var navItems = document.querySelectorAll('#settings-modal .stg-nav-item');
    var panes = document.querySelectorAll('#settings-modal .stg-pane');
    navItems.forEach(function (item) {
        item.addEventListener('click', function () {
            navItems.forEach(function (n) { n.classList.remove('active'); });
            panes.forEach(function (p) { p.classList.remove('active'); });
            item.classList.add('active');
            document.getElementById('stg-pane-' + item.dataset.tab).classList.add('active');
        });
    });

    var searchInput = document.getElementById('stgSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function () {
            var q = searchInput.value.trim().toLowerCase();
            var rows = document.querySelectorAll('#settings-modal [data-search]');
            var firstMatchPane = null;
            rows.forEach(function (row) {
                var hay = row.dataset.search.toLowerCase();
                var match = q === '' || hay.indexOf(q) >= 0;
                row.style.opacity = match ? '1' : '.28';
                if (match && q !== '' && !firstMatchPane) {
                    firstMatchPane = row.closest('.stg-pane').id.replace('stg-pane-', '');
                }
            });
            if (firstMatchPane) {
                navItems.forEach(function (n) { n.classList.toggle('active', n.dataset.tab === firstMatchPane); });
                panes.forEach(function (p) { p.classList.toggle('active', p.id === 'stg-pane-' + firstMatchPane); });
            }
        });
    }

    var themeToggle = document.getElementById('stgThemeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('change', function () {
            globalSettings.theme = themeToggle.checked ? 'dark' : 'light';
            applyStgTheme();
            applySettings();
        });
    }
})();

async function saveSettings() {
    const oldMediaPath = globalSettings.mediaPath;
    const toNumber = (id) => {
        const value = Number(document.getElementById(id).value);
        return Number.isFinite(value) ? value : 0;
    };
    
    globalSettings.gpuAcceleration = document.getElementById('settings-gpu-acceleration').checked;
    globalSettings.allowSingleDisplayLiveWindow = document.getElementById('settings-allow-single-display-live').value === 'on';
    const liveDispEl = document.getElementById('settings-live-display');
    if (liveDispEl && liveDispEl.options.length) {
        const picked = liveDispEl.selectedOptions[0];
        globalSettings.liveDisplay = picked && picked.value ? { id: Number(picked.value), key: picked.dataset.key || '' } : null;
    }
    globalSettings.showNextVerse = document.getElementById('settings-show-next-verse').value === 'on';
    globalSettings.autoFitText = document.getElementById('settings-auto-fit-text').checked;
    globalSettings.mediaPath = document.getElementById('settings-media-path').value;
    globalSettings.fontFamilySong = document.getElementById('settings-font-family-song').value;
    globalSettings.fontFamilyBible = document.getElementById('settings-font-family-bible').value;
    globalSettings.fontSize = document.getElementById('settings-font-size').value + 'px';
    globalSettings.color = document.getElementById('settings-font-color').value;
    globalSettings.textAlign = document.getElementById('settings-text-align').value;
    const vertAlignEl = document.getElementById('settings-vertical-align');
    if (vertAlignEl) {
        globalSettings.verticalAlign = vertAlignEl.value || 'middle';
    }
    globalSettings.textStrokeWidth = toNumber('settings-text-stroke-width');
    globalSettings.textStrokeColor = document.getElementById('settings-text-stroke-color').value;
    globalSettings.textMargin = {
        top: toNumber('settings-margin-top'),
        right: toNumber('settings-margin-right'),
        bottom: toNumber('settings-margin-bottom'),
        left: toNumber('settings-margin-left')
    };
    globalSettings.textPadding = {
        top: toNumber('settings-padding-top'),
        right: toNumber('settings-padding-right'),
        bottom: toNumber('settings-padding-bottom'),
        left: toNumber('settings-padding-left')
    };

    const langSel = document.getElementById('settings-language');
    if (langSel) globalSettings.language = langSel.value === 'en' ? 'en' : 'vi';
    if (uiPickInit) { globalSettings.uiSkin = uiPick.skin; globalSettings.uiHeader = uiPick.hdr; }
    await window.electronAPI.saveSettings(globalSettings);
    refreshAppMenubar();   // main vừa dựng lại menu nếu đổi ngôn ngữ
    settingsOpenTheme = globalSettings.theme;
    rebuildShortcutActionMap();

    if (oldMediaPath !== globalSettings.mediaPath) {
        loadMedia();
    }

    applySettings();
    closeSettings(false);
}

async function openBibleSelector(fileName = null) {
    const modal = document.getElementById('bible-selector-modal');
    const bookSelect = document.getElementById('bible-book-select');
    const chapterSelect = document.getElementById('bible-chapter-select');

    if (!modal) {
        console.error('Bible selector modal not found in DOM!');
        return;
    }

    // Feedback: Show that we are loading
    const importBtn = document.getElementById('import-btn-main');
    const originalText = importBtn ? importBtn.innerHTML : '';
    if (importBtn && fileName) {
        importBtn.innerHTML = `LOADING...`;
        importBtn.disabled = true;
    }

    // Clear current library to ensure fresh load
    bibleLibrary = [];
    if (fileName) currentBibleVersionFileName = fileName;

    // If a fileName is provided, load that version
    try {
        const targetFileName = fileName || currentBibleVersionFileName || (bibleVersions[0] && bibleVersions[0].fileName) || null;
        if (!targetFileName) {
            alert('Chưa có bản dịch Kinh Thánh nào. Hãy thêm file XML trước.');
            return;
        }
        currentBibleVersionFileName = targetFileName;
        const data = await window.electronAPI.loadBibleParsed(targetFileName);
        if (data && data.length > 0) {
            bibleLibrary = data;
        }
    } catch (e) {
        console.error('Error loading bible:', e);
    }

    if (importBtn) {
        importBtn.innerHTML = originalText;
        importBtn.disabled = false;
    }

    if (!bibleLibrary || bibleLibrary.length === 0) {
        alert('Không thể tải nội dung Kinh Thánh. Có thể file XML bị lỗi hoặc đang được xử lý.');
        return;
    }

    // Populate book dropdown
    const books = [];
    const seen = new Set();
    bibleLibrary.forEach(item => {
        const bookName = item.title.replace(/\s+\d+$/, '').trim();
        if (bookName && !seen.has(bookName)) {
            seen.add(bookName);
            books.push(bookName);
        }
    });

    bookSelect.innerHTML = '<option value="">-- Chọn sách --</option>';
    books.forEach(book => {
        const opt = document.createElement('option');
        opt.value = book;
        opt.textContent = book;
        bookSelect.appendChild(opt);
    });

    chapterSelect.innerHTML = '<option value="">--</option>';

    // Explicitly show modal
    modal.style.display = 'flex';
    console.log('Bible selector modal should be visible now.');
}

function closeBibleSelector() {
    document.getElementById('bible-selector-modal').style.display = 'none';
}

function onBibleBookSelect() {
    const bookSelect = document.getElementById('bible-book-select');
    const chapterSelect = document.getElementById('bible-chapter-select');
    const selectedBook = bookSelect.value;

    chapterSelect.innerHTML = '<option value="">--</option>';
    if (!selectedBook) return;

    const chapters = bibleLibrary.filter(item => item.title.replace(/\s+\d+$/, '') === selectedBook);
    chapters.forEach(item => {
        const chapterNum = item.title.match(/\d+$/)?.[0] || '';
        const opt = document.createElement('option');
        opt.value = item.title;
        opt.textContent = chapterNum;
        chapterSelect.appendChild(opt);
    });

    // Auto-select first chapter
    if (chapters.length > 0) {
        chapterSelect.value = chapters[0].title;
    }
}

function onBibleOK() {
    const chapterSelect = document.getElementById('bible-chapter-select');
    const selectedTitle = chapterSelect.value;
    if (!selectedTitle) return;

    const bibleItem = bibleLibrary.find(item => item.title === selectedTitle);
    if (!bibleItem) return;

    // Add to schedule
    addToSchedule({ ...bibleItem, id: Date.now() });

    // Select the newly added item and load to preview
    const newIndex = schedule.length - 1;
    selectScheduleItem(newIndex);

    closeBibleSelector();
}

function switchLibraryTab(tab) {
    currentLibraryTab = tab;
    currentEditingSong = null; // Clear selection when switching tabs
    const songsBtn = document.getElementById('tab-songs');
    const bibleBtn = document.getElementById('tab-bible');
    const versionSelector = document.getElementById('bible-version-selector-container');

    if (tab === 'songs') {
        songsBtn.classList.add('text-white', 'border-b-2', 'border-primary');
        songsBtn.classList.remove('text-white/40');
        bibleBtn.classList.add('text-white/40');
        bibleBtn.classList.remove('text-white', 'border-b-2', 'border-primary');
        if (versionSelector) versionSelector.classList.add('hidden');
    } else {
        bibleBtn.classList.add('text-white', 'border-b-2', 'border-primary');
        bibleBtn.classList.remove('text-white/40');
        songsBtn.classList.add('text-white/40');
        songsBtn.classList.remove('text-white', 'border-b-2', 'border-primary');
        if (versionSelector) versionSelector.classList.remove('hidden');
        loadBibleVersions(); // Refresh versions
    }
    filterLibrary();
    const searchInput = document.getElementById('library-search');
    if (searchInput && searchInput.value) searchInput.select();
}

// --- Resizer Logic ---
function setupResizer(resizerId, panelBefore, panelAfter, isVertical = false) {
    const resizer = document.getElementById(resizerId);
    if (!resizer) return;
    let startX, startY, startWidth, startHeight, startAfterWidth, startBeforeGrow, startAfterGrow;

    resizer.addEventListener('mousedown', (e) => {
        startX = e.clientX;
        startY = e.clientY;
        startWidth = panelBefore.offsetWidth;
        startHeight = panelBefore.offsetHeight;
        startAfterWidth = panelAfter ? panelAfter.offsetWidth : 0;
        startBeforeGrow = parseFloat(getComputedStyle(panelBefore).flexGrow) || 1;
        startAfterGrow = panelAfter ? (parseFloat(getComputedStyle(panelAfter).flexGrow) || 1) : 1;
        resizer.classList.add('dragging');
        document.body.style.cursor = isVertical ? 'row-resize' : 'col-resize';
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    });

    function onMouseMove(e) {
        if (isVertical) {
            const dy = e.clientY - startY;
            panelBefore.style.height = `${startHeight + dy}px`;
            panelBefore.style.flex = 'none';
        } else {
            // Adjust the two panels' flex-grow (keep the sum) instead of a
            // fixed px width, so every panel in the row still shrinks by the
            // same proportion when the sidebar docks / the window resizes.
            const dx = e.clientX - startX;
            const beforeW = startWidth + dx;
            const afterW = startAfterWidth - dx;
            if (beforeW < 140 || afterW < 140) return;
            const totalGrow = startBeforeGrow + startAfterGrow;
            const totalW = startWidth + startAfterWidth || 1;
            panelBefore.style.flex = `${(totalGrow * beforeW / totalW).toFixed(4)} 1 0`;
            if (panelAfter) panelAfter.style.flex = `${(totalGrow * afterW / totalW).toFixed(4)} 1 0`;
        }
    }

    function onMouseUp() {
        resizer.classList.remove('dragging');
        document.body.style.cursor = 'default';
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        scaleAllCanvases();
    }
}

// Initialize resizers (wrapped in setTimeout to ensure elements are ready if needed)
setTimeout(() => {
    const topRow = document.getElementById('top-row');
    const bottomRow = document.getElementById('bottom-row');
    const panelsTop = topRow.querySelectorAll('.panel');
    const panelsBottom = bottomRow.querySelectorAll('.panel');
    setupResizer('resizer-1', panelsTop[0], panelsTop[1]);
    setupResizer('resizer-2', panelsTop[1], panelsTop[2]);
    setupResizer('resizer-v-1', topRow, bottomRow, true);
    setupResizer('resizer-3', panelsBottom[0], panelsBottom[1]);
    setupResizer('resizer-4', panelsBottom[1], panelsBottom[2]);
}, 100);

// --- Song Library & Editor ---
const SEARCH_ALIAS_GROUPS = [
    {
        canonical: 'giexu',
        aliases: [
            'jesus', 'jesu', 'je sus', 'gie xu', 'gie-su', 'gie su',
            'gi e xu', 'gi e su', 'giesu', 'giexu', 'giêsu',
            'giê su', 'giê xu', 'giê-su', 'giê-xu', 'ji su'
        ]
    },
    {
        canonical: 'giang',
        aliases: ['john', 'gioan', 'giang', 'giăng']
    },
    {
        canonical: 'phiero',
        aliases: ['peter', 'phi e ro', 'phi-e-ro', 'phi ero', 'phiero']
    },
    {
        canonical: 'phaolo',
        aliases: ['paul', 'phao lo', 'phao-lo', 'phaolo']
    },
    {
        canonical: 'giacobe',
        aliases: ['james', 'jacob', 'gia co be', 'gia-co-be', 'giacobe']
    }
];

function normalizeSearchBase(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function replaceWordBoundaries(source, find, replacement) {
    if (!find) return source;
    const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return source.replace(new RegExp(`\\b${escaped}\\b`, 'g'), replacement);
}

function applySearchAliases(normalized) {
    let value = normalized;
    SEARCH_ALIAS_GROUPS.forEach(group => {
        group.aliases.forEach(alias => {
            value = replaceWordBoundaries(value, normalizeSearchBase(alias), group.canonical);
        });
    });

    value = replaceWordBoundaries(value, 'jesus', 'giexu');
    return value;
}

function applySearchPronunciationVariants(normalized) {
    return normalized
        .replace(/\bjesus\b/g, 'giexu')
        .replace(/\bj/g, 'gi')
        .replace(/\bs/g, 'x');
}

function getSearchVariants(str) {
    const base = normalizeSearchBase(str);
    if (!base) return [];

    const aliasValue = applySearchAliases(base);
    const pronunciationValue = applySearchPronunciationVariants(aliasValue);
    const variants = [
        aliasValue,
        aliasValue.replace(/\s+/g, ''),
        pronunciationValue,
        pronunciationValue.replace(/\s+/g, '')
    ];

    return [...new Set(variants.filter(Boolean))];
}

function normalizeForSearch(str) {
    return getSearchVariants(str)[0] || '';
}

function normalizeSearchToken(token) {
    const base = normalizeSearchBase(token);
    if (!base) return { base: '', alias: '', pronunciation: '' };
    const alias = applySearchAliases(base);
    return {
        base,
        alias,
        pronunciation: applySearchPronunciationVariants(alias)
    };
}

function tokenizeSearchVariants(query) {
    const base = normalizeSearchBase(query);
    if (!base) return [];

    const tokens = base.split(' ').filter(Boolean).map(token => normalizeSearchToken(token));
    const phraseAlias = tokens.map(token => token.alias).join(' ').trim();
    const phrasePronunciation = tokens.map(token => token.pronunciation).join(' ').trim();
    const candidates = [
        { value: phraseAlias, compact: false },
        { value: phraseAlias.replace(/\s+/g, ''), compact: true },
        { value: phrasePronunciation, compact: false },
        { value: phrasePronunciation.replace(/\s+/g, ''), compact: true }
    ];

    const uniqueTokens = [...new Set(tokens
        .flatMap(token => [token.alias, token.pronunciation, token.alias.replace(/\s+/g, ''), token.pronunciation.replace(/\s+/g, '')])
        .filter(Boolean))]
        .sort((a, b) => b.length - a.length);

    uniqueTokens.forEach(token => {
        candidates.push({ value: token, compact: !token.includes(' ') });
    });

    return candidates.filter((candidate, index, list) => {
        if (!candidate.value) return false;
        return list.findIndex(other => other.value === candidate.value && other.compact === candidate.compact) === index;
    });
}

function buildNormalizedIndexMap(text) {
    const source = String(text || '');
    const tokens = [];
    const tokenPattern = /[A-Za-z0-9À-ỹĐđ]+/g;
    let match;
    while ((match = tokenPattern.exec(source)) !== null) {
        tokens.push({
            raw: match[0],
            start: match.index,
            end: match.index + match[0].length
        });
    }

    function composeVariant(selector, compact = false) {
        const chars = [];
        const indices = [];

        tokens.forEach((token, tokenIndex) => {
            const variant = selector(token, tokenIndex);
            if (!variant) return;
            const tokenChars = [...variant];
            tokenChars.forEach((char, charIndex) => {
                chars.push(char);
                indices.push(Math.min(token.start + charIndex, token.end - 1));
            });

            if (!compact && tokenIndex < tokens.length - 1) {
                chars.push(' ');
                indices.push(token.end - 1);
            }
        });

        return { text: chars.join(''), indices };
    }

    const normalizedTokens = tokens.map(token => normalizeSearchToken(token.raw));
    return {
        alias: composeVariant((token, index) => normalizedTokens[index].alias, false),
        aliasCompact: composeVariant((token, index) => normalizedTokens[index].alias, true),
        pronunciation: composeVariant((token, index) => normalizedTokens[index].pronunciation, false),
        pronunciationCompact: composeVariant((token, index) => normalizedTokens[index].pronunciation, true)
    };
}

function getSnippetWindow(text, start, end, maxLength = 80) {
    if (text.length <= maxLength) {
        return { snippetText: text, startOffset: 0, endOffset: text.length, prefix: '', suffix: '' };
    }

    const matchCenter = Math.floor((start + end) / 2);
    let windowStart = Math.max(0, matchCenter - Math.floor(maxLength / 2));
    let windowEnd = Math.min(text.length, windowStart + maxLength);
    windowStart = Math.max(0, windowEnd - maxLength);

    const snippetText = text.slice(windowStart, windowEnd).trim();
    const trimmedOffset = text.slice(windowStart, windowEnd).indexOf(snippetText);
    const adjustedStart = windowStart + Math.max(trimmedOffset, 0);
    const adjustedEnd = adjustedStart + snippetText.length;

    return {
        snippetText,
        startOffset: adjustedStart,
        endOffset: adjustedEnd,
        prefix: adjustedStart > 0 ? '…' : '',
        suffix: adjustedEnd < text.length ? '…' : ''
    };
}

function findHighlightRange(originalText, query) {
    if (!originalText || !query) return null;

    const candidates = tokenizeSearchVariants(query);
    if (candidates.length === 0) return null;

    const maps = buildNormalizedIndexMap(originalText);
    const mapOrder = ['alias', 'aliasCompact', 'pronunciation', 'pronunciationCompact'];

    for (const candidate of candidates) {
        const keys = candidate.compact
            ? ['aliasCompact', 'pronunciationCompact']
            : ['alias', 'pronunciation'];

        for (const key of [...keys, ...mapOrder.filter(name => !keys.includes(name))]) {
            const currentMap = maps[key];
            if (!currentMap || !currentMap.text) continue;
            const normalizedIndex = currentMap.text.indexOf(candidate.value);
            if (normalizedIndex === -1) continue;

            const startSource = currentMap.indices[normalizedIndex];
            const endSourceIndex = currentMap.indices[normalizedIndex + candidate.value.length - 1];
            if (!Number.isInteger(startSource) || !Number.isInteger(endSourceIndex)) continue;

            return {
                start: startSource,
                end: Math.min(originalText.length, endSourceIndex + 1)
            };
        }
    }

    return null;
}

function renderHighlightedSnippet(line, query) {
    const rawLine = String(line || '');
    const trimmedLine = rawLine.trim();
    if (!trimmedLine) {
        return { text: '', highlightedHtml: '', matched: false };
    }

    const highlightRange = findHighlightRange(trimmedLine, query);
    if (!highlightRange) {
        const fallbackWindow = getSnippetWindow(trimmedLine, 0, Math.min(trimmedLine.length, 1));
        return {
            text: fallbackWindow.snippetText,
            highlightedHtml: `${escapeHtml(fallbackWindow.prefix)}${escapeHtml(fallbackWindow.snippetText)}${escapeHtml(fallbackWindow.suffix)}`,
            matched: false
        };
    }

    const safeStart = Math.max(0, Math.min(trimmedLine.length, highlightRange.start));
    const safeEnd = Math.max(safeStart, Math.min(trimmedLine.length, highlightRange.end));
    const windowed = getSnippetWindow(trimmedLine, safeStart, safeEnd);
    const snippetStart = Math.max(0, safeStart - windowed.startOffset);
    const snippetEnd = Math.max(snippetStart, safeEnd - windowed.startOffset);

    const before = windowed.snippetText.slice(0, snippetStart);
    const matchText = windowed.snippetText.slice(snippetStart, snippetEnd);
    const after = windowed.snippetText.slice(snippetEnd);

    if (!matchText) {
        return {
            text: windowed.snippetText,
            highlightedHtml: `${escapeHtml(windowed.prefix)}${escapeHtml(windowed.snippetText)}${escapeHtml(windowed.suffix)}`,
            matched: false
        };
    }

    return {
        text: windowed.snippetText,
        highlightedHtml: `${escapeHtml(windowed.prefix)}${escapeHtml(before)}<span class="library-search-hit">${escapeHtml(matchText)}</span>${escapeHtml(after)}${escapeHtml(windowed.suffix)}`,
        matched: true
    };
}

function getMatchVariants(str, options = {}) {
    if (options.allowCompact === false) {
        const base = normalizeSearchBase(str);
        if (!base) return [];
        const aliasValue = applySearchAliases(base);
        const pronunciationValue = applySearchPronunciationVariants(aliasValue);
        return [...new Set([aliasValue, pronunciationValue].filter(Boolean))];
    }
    return getSearchVariants(str);
}

function matchesSearchText(text, query, options = {}) {
    if (!query) return false;
    const haystacks = getMatchVariants(text, options);
    const needles = getMatchVariants(query, options);

    return needles.some(needle => needle && haystacks.some(haystack => haystack.includes(needle)));
}

function findSearchSnippet(text, query) {
    if (!text || !query) return null;
    const matchLine = text
        .split('\n')
        .find(line => line.trim() && matchesSearchText(line, query, { allowCompact: false }));
    return matchLine ? renderHighlightedSnippet(matchLine, query) : null;
}

function getSongNumberMap(items) {
    const sortedSongs = [...(items || [])].sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    const padLength = Math.max(2, String(sortedSongs.length || 0).length);
    const map = new Map();
    sortedSongs.forEach((song, index) => {
        map.set(getLibraryItemKey(song), String(index + 1).padStart(padLength, '0'));
    });
    return map;
}

function getSearchScore(item, query, options = {}) {
    if (!query) return 0;
    const normalizedDigits = String(query).replace(/\D+/g, '');
    const songNumber = options.songNumber ? String(options.songNumber) : '';
    const rawSongNumber = songNumber ? String(parseInt(songNumber, 10)) : '';

    if (songNumber && normalizedDigits) {
        if (normalizedDigits === songNumber || normalizedDigits === rawSongNumber) {
            return 1200;
        }
    }

    const titleMatch = matchesSearchText(item.title, query);
    const lyricsSnippet = item.lyrics ? findSearchSnippet(item.lyrics, query) : null;
    const lyricsMatch = !!(lyricsSnippet && lyricsSnippet.text);

    if (titleMatch) return 1000;
    if (lyricsMatch) return 800;
    return 0;
}

function truncateTitleWords(title, maxWords = 9) {
    const words = String(title || '').trim().split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) return String(title || '').trim();
    return `${words.slice(0, maxWords).join(' ')}....`;
}

function formatSongListTitle(item, songNumber) {
    const displayTitle = truncateTitleWords(item.title);
    if (!songNumber) return displayTitle;
    return `${songNumber} - ${displayTitle}`;
}

function getLibraryItemKey(item) {
    if (!item) return '';
    if (item.id != null) return `${item.type || 'song'}:${item.id}`;
    return `${item.type || 'song'}:${item.title || ''}`;
}

function applyLibrarySelection() {
    const selectedKey = getLibraryItemKey(currentEditingSong);
    const rows = document.querySelectorAll('tbody tr[data-library-key]');
    rows.forEach(row => {
        const isSelected = selectedKey && row.dataset.libraryKey === selectedKey;
        row.style.backgroundColor = isSelected ? '#86cdff' : '';
        row.style.fontWeight = isSelected ? 'bold' : '';
    });
}

function syncLibraryHeaderActions() {
    const importBtn = document.getElementById('header-import-btn');
    const exportBtn = document.getElementById('header-export-btn');
    const primaryActionBtn = document.getElementById('library-primary-action-btn');
    const addNewSongBtn = document.getElementById('library-add-new-song-btn');
    const isSongs = currentLibraryTab === 'songs';

    if (importBtn) {
        importBtn.title = isSongs ? 'Import bài hát từ file' : 'Import bản dịch Kinh Thánh XML';
    }
    if (exportBtn) {
        exportBtn.classList.toggle('hidden', !isSongs);
    }
    const newSongHdrBtn = document.getElementById('header-newsong-btn');   // nút "bài mới" của skin: chỉ ở tab Songs
    if (newSongHdrBtn) newSongHdrBtn.hidden = !isSongs;
    if (primaryActionBtn) {
        primaryActionBtn.textContent = 'ADD TO SCHEDULE';
    }
    if (addNewSongBtn) {
        addNewSongBtn.classList.toggle('hidden', !isSongs);
    }
}

function addCurrentLibrarySelectionToSchedule() {
    if (!currentEditingSong) {
        alert('Please select a song or bible item in library first!');
        return;
    }
    addToSchedule({ ...currentEditingSong, id: Date.now() });
}

function openAddNewSongFromLibrary() {
    currentEditingSong = null;
    openSongEditor('Create New Song');
}

async function loadLibrary() {
    try {
        console.log('Fetching songs/bible from main process...');
        songLibrary = await window.electronAPI.loadSongs();
        songLibrary = songLibrary.map(song => {
            if (song.style && typeof song.style.fontSize === 'string' && song.style.fontSize.endsWith('pt')) {
                song.style.fontSize = Math.round(parseFloat(song.style.fontSize) * 2 / 3) + 'px';
            }
            return song;
        });
        savedBibleList = await window.electronAPI.loadBible();
        console.log('Songs loaded:', songLibrary.length);
        console.log('Saved Bible loaded:', savedBibleList.length);
        renderLibrary();
    } catch (error) {
        console.error('Failed to load library:', error);
    }
}

function handleMainImport() {
    if (currentLibraryTab === 'songs') {
        importSongsFromFile();
    } else {
        importBibleVersion();
    }
}

function renderLibrary() {
    const tbody = document.querySelector('tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    syncLibraryHeaderActions();

    const query = document.getElementById('library-search').value.trim();

    if (currentLibraryTab === 'songs') {
        const songNumberMap = getSongNumberMap(songLibrary);
        const filtered = query
            ? songLibrary
                .map(item => ({
                    item,
                    songNumber: songNumberMap.get(getLibraryItemKey(item)) || '',
                    score: getSearchScore(item, query, {
                        songNumber: songNumberMap.get(getLibraryItemKey(item)) || ''
                    })
                }))
                .filter(entry => entry.score > 0)
            : songLibrary.map(item => ({
                item,
                songNumber: songNumberMap.get(getLibraryItemKey(item)) || '',
                score: 0
            }));

        const sorted = [...filtered].sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return a.item.title.localeCompare(b.item.title, 'vi');
        });

        if (sorted.length === 0) {
            tbody.innerHTML = query
                ? '<tr><td class="px-4 py-2 text-[10px] text-slate-400">Không tìm thấy bài hát.</td></tr>'
                : emptyLibraryHintHtml('songs');
            return;
        }
        sorted.forEach(({ item, songNumber }) => {
            const tr = document.createElement('tr');
            tr.className = 'cursor-pointer select-none';
            tr.dataset.libraryKey = getLibraryItemKey(item);
            const snippet = findSearchSnippet(item.lyrics, query);
            const displayTitle = formatSongListTitle(item, songNumber);
            tr.innerHTML = `<td class="px-3 py-1.5">
                <div class="group flex items-start gap-2">
                    <div class="min-w-0 flex-1">
                        <div class="text-[11px] font-medium text-slate-900 dark:text-slate-100 transition-colors group-hover:text-sky-600 dark:group-hover:text-sky-400" title="${escapeHtml(`${songNumber ? `${songNumber} - ` : ''}${item.title}`)}">${escapeHtml(displayTitle)}</div>
                        ${snippet ? `<div class="text-[9px] text-indigo-400 mt-0.5 truncate">${snippet.highlightedHtml}</div>` : ''}
                    </div>
                    <button type="button" class="library-add-hint shrink-0 opacity-0 pointer-events-none transition-opacity group-hover:opacity-100 group-hover:pointer-events-auto" title="Thêm vào schedule">+</button>
                </div>
            </td>`;
            tr.onclick = () => { selectItemInLibrary(item); };
            tr.ondblclick = (e) => { e.stopPropagation(); addToSchedule(item); };
            tr.oncontextmenu = (e) => { e.preventDefault(); showContextMenu(e, item); };
            const addHintButton = tr.querySelector('.library-add-hint');
            if (addHintButton) {
                addHintButton.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    selectItemInLibrary(item);
                    addToSchedule(item);
                };
            }
            tbody.appendChild(tr);
        });
        applyLibrarySelection();
    } else {
        const filtered = query
            ? bibleLibrary
                .map(item => ({ item, score: getSearchScore(item, query) }))
                .filter(entry => entry.score > 0)
            : bibleLibrary.map(item => ({ item, score: 0 }));

        const sorted = query
            ? [...filtered].sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                return a.item.title.localeCompare(b.item.title, 'vi');
            })
            : filtered;

        if (sorted.length === 0) {
            tbody.innerHTML = (!query && (!Array.isArray(bibleVersions) || bibleVersions.length === 0))
                ? emptyLibraryHintHtml('bible')
                : '<tr><td class="px-4 py-2 text-[10px] text-slate-400">Không tìm thấy chương nào.</td></tr>';
            return;
        }
        sorted.forEach(({ item }) => {
            const tr = document.createElement('tr');
            tr.className = 'cursor-pointer select-none';
            tr.dataset.libraryKey = getLibraryItemKey(item);
            const snippet = findSearchSnippet(item.lyrics, query);
            tr.innerHTML = `<td class="px-3 py-1.5">
                <div class="group flex items-start gap-2">
                    <div class="min-w-0 flex-1">
                        <div class="text-[11px] font-medium text-slate-900 dark:text-slate-100 transition-colors group-hover:text-sky-600 dark:group-hover:text-sky-400">${escapeHtml(item.title)}</div>
                        ${snippet ? `<div class="text-[9px] text-indigo-400 mt-0.5 truncate">${snippet.highlightedHtml}</div>` : ''}
                    </div>
                    <button type="button" class="library-add-hint shrink-0 opacity-0 pointer-events-none transition-opacity group-hover:opacity-100 group-hover:pointer-events-auto" title="Thêm vào schedule">+</button>
                </div>
            </td>`;
            tr.onclick = () => { selectItemInLibrary(item); };
            tr.ondblclick = (e) => { e.stopPropagation(); addToSchedule(item); };
            tr.oncontextmenu = (e) => { e.preventDefault(); showContextMenu(e, item); };
            const addHintButton = tr.querySelector('.library-add-hint');
            if (addHintButton) {
                addHintButton.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    selectItemInLibrary(item);
                    addToSchedule(item);
                };
            }
            tbody.appendChild(tr);
        });
        applyLibrarySelection();
    }
}

// Thư viện trống (bản phát hành không kèm sẵn bài hát/Kinh Thánh): hướng dẫn nhập dữ liệu.
function emptyLibraryHintHtml(kind) {
    const what = kind === 'bible'
        ? 'Chưa có bản dịch Kinh Thánh nào. Bấm <b>Import</b> (nút ở đầu danh sách) để nhập file XML bản dịch của bạn.'
        : 'Thư viện bài hát đang trống. Bấm <b>Import</b> (nút ở đầu danh sách) để nhập file <code>.json</code>, <code>.txt</code> hoặc <code>.docx</code>.';
    return '<tr><td class="px-4 py-4 text-[11px] text-slate-400" style="line-height:1.6">' + what +
        '<br><button type="button" data-act="export-templates" style="margin-top:8px;padding:4px 10px;border-radius:6px;border:1px solid rgba(148,163,184,.5);background:transparent;color:inherit;cursor:pointer;font-size:11px">📄 Tải file mẫu định dạng</button></td></tr>';
}

document.addEventListener('click', (e) => { if (e.target.closest('[data-act="export-templates"]')) handleExportImportTemplates(); });
async function handleExportImportTemplates() {
    try {
        const res = await window.electronAPI.exportImportTemplates();
        if (!res || res.canceled) return;
        if (res.success) {
            alert('✓ Đã lưu ' + res.files.length + ' file mẫu và hướng dẫn vào:\n' + res.path + '\n\nMở file HUONG-DAN-NHAP-DU-LIEU.md để xem cách chuẩn bị bài hát, Kinh Thánh và ảnh/video nền.');
        } else {
            alert('Không thể lưu file mẫu: ' + (res.error || 'Lỗi không xác định'));
        }
    } catch (e) {
        alert('Lỗi: ' + (e.message || e));
    }
}

async function importSongsFromFile() {
    const result = await window.electronAPI.showOpenDialogMulti({
        title: 'Import bài hát',
        filters: [{ name: 'Song files', extensions: ['txt', 'docx', 'json'] }]
    });
    if (result.canceled || !result.filePaths.length) return;
    const imported = await window.electronAPI.importSongsFromFile(result.filePaths);
    let count = 0, skipped = 0, invalid = 0;
    const rejected = [];
    const norm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();
    const isDuplicate = (title, lyrics) => songLibrary.some(s => s.type !== 'bible' && norm(s.title) === norm(title) && norm(s.lyrics) === norm(lyrics));
    const defaultStyle = () => ({ fontSize: '80px', fontFamily: 'CMG Sans', color: '#ffffff' });
    for (const item of imported) {
        if (item.type === 'rejected') { rejected.push(item.file + ': ' + item.reason); continue; }
        if (item.imported) {
            // JSON dạng mảng: main đã lưu và loại trùng/lỗi, trả số liệu
            count += item.added || 0; skipped += item.skipped || 0; invalid += item.invalid || 0;
            continue;
        }
        if (item.type === 'json-object') {
            const song = item.data;
            if (!song || typeof song.title !== 'string' || !song.title.trim() || typeof song.lyrics !== 'string') { invalid++; continue; }
            if (isDuplicate(song.title, song.lyrics)) { skipped++; continue; }
            await window.electronAPI.saveSong({ ...song, id: song.id || Date.now() + count, type: 'song', style: song.style || defaultStyle() });
            songLibrary.push({ title: song.title, lyrics: song.lyrics, type: 'song' });
            count++;
        } else if (item.lyrics) {
            if (isDuplicate(item.title, item.lyrics)) { skipped++; continue; }
            await window.electronAPI.saveSong({
                id: Date.now() + count,
                title: item.title,
                lyrics: item.lyrics,
                type: 'song',
                style: defaultStyle(),
                background: null
            });
            songLibrary.push({ title: item.title, lyrics: item.lyrics, type: 'song' });
            count++;
        } else {
            invalid++; // file .txt/.docx rỗng
        }
    }
    songLibrary = await window.electronAPI.loadSongs();
    renderLibrary();
    const lines = [];
    if (count > 0) lines.push('Đã import ' + count + ' bài hát.');
    if (skipped > 0) lines.push('Bỏ qua ' + skipped + ' bài đã có trong thư viện (trùng tên và lời).');
    if (invalid > 0) lines.push(invalid + ' mục không hợp lệ (thiếu tên hoặc lời, hoặc file rỗng) đã bị bỏ qua.');
    rejected.forEach(r => lines.push('Không nhập được: ' + r));
    if (lines.length) alert(lines.join('\n'));
}

async function exportSongsToFile() {
    try {
        const result = await window.electronAPI.exportSongsToFile();
        if (!result) return;
        if (result.error) {
            alert('Không thể export bài hát: ' + result.error);
            return;
        }
        alert(`Đã export ${result.count || 0} bài hát.`);
    } catch (error) {
        console.error('Export songs error:', error);
        alert('Không thể export bài hát: ' + error.message);
    }
}

function selectItemInLibrary(item) {
    currentEditingSong = item;
    applyLibrarySelection();
}

// --- Context Menu ---
let contextMenuItem = null;

// fromSchedule: menu mở trên mục Schedule thì chỉ được gỡ khỏi Schedule, không bao giờ xoá bài trong Library.
function showContextMenu(e, item, fromSchedule = false) {
    contextMenuItem = item;
    selectItemInLibrary(item);
    const menu = document.getElementById('context-menu');
    document.getElementById('ctx-delete-song').classList.toggle('hidden', fromSchedule);
    document.getElementById('ctx-remove-schedule').classList.toggle('hidden', !fromSchedule);
    menu.style.left = e.clientX + 'px';
    menu.style.top = e.clientY + 'px';
    menu.classList.remove('hidden');
}

function hideContextMenu() {
    document.getElementById('context-menu').classList.add('hidden');
    contextMenuItem = null;
}

function contextMenuEditSong() {
    const item = contextMenuItem;
    hideContextMenu();
    if (item) {
        const title = item.type === 'bible' ? 'Edit Bible' : 'Edit Song';
        openSongEditor(title, item);
    }
}

function contextMenuRemoveFromSchedule() {
    const index = schedule.indexOf(contextMenuItem);   // tìm lại lúc bấm: thứ tự có thể đã đổi
    hideContextMenu();
    if (index >= 0) removeFromSchedule(index);
}

async function contextMenuDeleteSong() {
    const item = contextMenuItem;
    hideContextMenu();
    if (!item) return;

    // Kiểm tra xem có phải bible XML (static) không - không cho xóa cái này
    if (item.type === 'bible' && !item.id) {
        alert('Không thể xóa dữ liệu Kinh Thánh mặc định.');
        return;
    }

    const confirmMsg = `Bạn có chắc chắn muốn xóa "${item.title}"?`;
    if (await askConfirm(confirmMsg, { danger: true, okText: 'Xóa' })) {
        try {
            const result = await window.electronAPI.deleteSong({
                id: item.id,
                type: item.type === 'bible' ? 'bible' : 'song'
            });

            if (result) {
                if (item.type === 'bible') {
                    await loadLibrary();
                } else {
                    songLibrary = result;
                }
                renderLibrary();

                // Nếu đang edit bài này thì đóng luôn
                if (currentEditingSong && currentEditingSong.id === item.id) {
                    closeSongEditor();
                }
            }
        } catch (error) {
            console.error('Lỗi khi xóa:', error);
            alert('Lỗi: ' + error.message);
        }
    }
}

// Hide context menu on click anywhere
window.addEventListener('click', (e) => {
    if (!e.target.closest('#context-menu')) hideContextMenu();
    if (!e.target.closest('#style-template-font-picker')) toggleTemplateFontPicker(false);
});

// Also apply right-click to schedule items
// (handled in renderSchedule)

// --- Song Editor Logic (Block Model) ---

function formatDoc(cmd, val = null) {
    const previewEl = document.getElementById('editor-preview-text');
    if (!previewEl) return;
    switch (cmd) {
        case 'bold':
            if (seToggleFlagSel('bold', editorStyle.fontWeight === 'bold')) return;   // có vùng tô chọn → chỉ phần đó
            editorStyle.fontWeight = editorStyle.fontWeight === 'bold' ? 'normal' : 'bold';
            break;
        case 'italic':
            if (seToggleFlagSel('italic', editorStyle.fontStyle === 'italic')) return;
            editorStyle.fontStyle = editorStyle.fontStyle === 'italic' ? 'normal' : 'italic';
            break;
        case 'underline':
            if (seToggleFlagSel('underline', editorStyle.textDecoration === 'underline')) return;
            editorStyle.textDecoration = editorStyle.textDecoration === 'underline' ? 'none' : 'underline';
            break;
        case 'justifyLeft': editorStyle.textAlign = 'left'; break;
        case 'justifyCenter': editorStyle.textAlign = 'center'; break;
        case 'justifyRight': editorStyle.textAlign = 'right'; break;
        case 'fontName': editorStyle.fontFamily = val; break;
    }
    applyEditorStyle();
}

function applyFont(fontName) {
    if (seMarkPatchSel({ font: fontName })) return;   // có vùng tô chọn → chỉ phần đó
    editorStyle.fontFamily = fontName;
    applyEditorStyle();
}

function applyTextColor(color) {
    editorStyle.color = color;
    document.getElementById('color-indicator').style.backgroundColor = color;
    applyEditorStyle();
}

// ===== Text Color / Background Color: CÙNG MỘT bảng màu kiểu Office (src/editor/color-picker.js) =====
// Hiện tại cả hai áp cho CẢ BÀI (kiểu chữ chung của bài); khi có định dạng theo vùng chọn thì nơi gọi chuyển sang vùng chọn.
function seDefaultTextColor() {
    const isBible = !!(currentEditingSong && currentEditingSong.type === 'bible');
    return normalizeSlideStyle({}, {}, isBible ? 'bible' : 'song').color;   // màu chữ mặc định của app (Cài đặt)
}
// Màu chữ: có vùng tô chọn → chỉ vùng đó (null = bỏ màu riêng, theo bài); không thì áp cho cả bài (null = màu mặc định).
function seSetTextColor(hex, def) {
    if (seMarkPatchSel({ color: hex === null ? undefined : hex })) return;
    applyTextColor(hex === null ? def : hex);
}
function seOpenTextColor(btn, ev) {
    const def = seDefaultTextColor(), defHex = ColorPicker.normalizeHex(def);
    ColorPicker.open({
        anchor: btn, title: 'Text Color', fromKeyboard: !!ev && ev.detail === 0,
        automatic: { label: 'Automatic', hex: defHex },   // Automatic = màu chữ mặc định
        current: () => {
            const sm = seSelSummary();
            if (sm) return typeof sm.color === 'string' ? sm.color : null;   // vùng chọn: màu riêng của nó (null = theo bài)
            const c = ColorPicker.normalizeHex(editorStyle && editorStyle.color); return c && c === defHex ? null : c;
        },
        onPick: (hex) => seSetTextColor(hex, def),
        // More Colors…: hộp thoại RGB/HEX riêng; OK → áp màu và thêm vào Custom Colors (như Office)
        onMore: (cur) => ColorDialog.open({
            color: cur, fallback: defHex, title: 'Colors — Text Color',
            onOK: (hex) => { ColorPicker.addCustom(hex); seSetTextColor(hex, def); }
        })
    });
}
// Nền sau KHỐI CHỮ của bài = boxStyle (lớp riêng phía sau chữ, nên độ mờ nền không làm mờ chữ).
function seBoxBgCurrent() {
    const b = editorStyle && editorStyle.boxStyle;
    return b && b.enabled ? ColorPicker.normalizeHex(b.backgroundColor) : null;
}
function seApplyBgColor(hex) {
    if (seApplyBgSel(hex)) return;   // có vùng tô chọn → nền (marker) cho phần đó
    const b = { ...((editorStyle && editorStyle.boxStyle) || {}) };
    if (hex === null) b.enabled = false;                       // Automatic = bỏ nền
    else { if (!b.enabled) b.backgroundOpacity = 0.8; b.enabled = true; b.backgroundColor = hex; }
    editorStyle.boxStyle = b;
    applyEditorStyle();
}
function seOpenBgColor(btn, ev) {
    ColorPicker.open({
        anchor: btn, title: 'Background Color', fromKeyboard: !!ev && ev.detail === 0,
        automatic: { label: 'Automatic', hex: null },
        current: () => (seSel() ? seBgSelCurrent() : seBoxBgCurrent()),
        onPick: seApplyBgColor,
        onMore: (cur) => ColorDialog.open({
            color: cur, fallback: '#7c4dff', title: 'Colors — Background Color',
            onOK: (hex) => { ColorPicker.addCustom(hex); seApplyBgColor(hex); }
        })
    });
}
function seSyncColorIndicators() {
    if (!editorStyle) return;
    const sm = seSelSummary();
    const t = document.getElementById('color-indicator');
    if (t) t.style.backgroundColor = (sm && typeof sm.color === 'string') ? sm.color : (editorStyle.color || '#ffffff');
    const bi = document.getElementById('bg-color-indicator'), c = seSel() ? seBgSelCurrent() : seBoxBgCurrent();
    if (bi) { bi.style.backgroundColor = c || ''; bi.classList.toggle('none', !c); }
}

// Bài ĐANG SỬA có phải mục này không? (khớp scheduleId, hoặc id bài — cùng quy tắc với saveSong). Bài mới chưa lưu thì không
// thể đang ở Preview/Live. Trước đây applyEditorStyle() đẩy kiểu chữ của bài đang sửa sang Preview/Live BẤT KỂ bài nào đang
// phát → sửa bài B làm đổi kiểu chữ của bài A đang chiếu, và mỗi phím gõ lại gửi 1 gói IPC sang cửa sổ Live.
function editorTargetsItem(item) {
    const ce = currentEditingSong;
    if (!ce || !item) return false;
    if (ce.scheduleId && item.scheduleId === ce.scheduleId) return true;
    return !!(ce.id && item.id && item.id === ce.id);
}

let edBgSig = null;        // nền đã áp lên khung xem trước lần gần nhất (null = chưa áp)
let edSyncSig = null;      // kiểu chữ đã đẩy sang Preview/Live lần gần nhất
let edSyncedOut = false;   // đã đẩy kiểu chữ CHƯA LƯU ra ngoài → Cancel phải khôi phục

function applyEditorStyle() {
    seSyncColorIndicators();
    seHistCommitSoon();
    const previewEl = document.getElementById('editor-preview-text');
    if (previewEl) {
        applyStyleToElement(previewEl, editorStyle);
    }

    // Nền: chỉ chạm vào khi nền THAY ĐỔI (trước đây mỗi phím gõ đều gán lại img.src / gọi vid.play() / dựng lại chip nền)
    const bgSig = editorStyle.background ? JSON.stringify(editorStyle.background) : '';
    if (bgSig !== edBgSig) {
        edBgSig = bgSig;
        if (editorStyle.background) {
            setEditorBackgroundPreview(editorStyle.background);
        } else {
            clearEditorBackgroundPreview();
        }
        if (typeof seRefreshBgBars === 'function') seRefreshBgBars();
    }

    scaleVirtualCanvas('editor-virtual-canvas', 'editor-preview-box');
    if (typeof seOnStyleApplied === 'function') seOnStyleApplied();

    // Đẩy sang Preview / màn hình giám sát / cửa sổ Live THẬT: chỉ khi bài đang sửa chính là bài ở đó, và chỉ khi kiểu chữ đổi
    // (gõ chữ không đổi kiểu → không làm gì thêm).
    const styleSig = JSON.stringify(editorStyle);
    if (styleSig === edSyncSig) return;
    edSyncSig = styleSig;
    const previewItem = currentScheduleIndex >= 0 ? schedule[currentScheduleIndex] : null;
    if (editorTargetsItem(previewItem)) {
        currentPreviewStyle = normalizeSlideStyle(editorStyle);
        const previewText = document.getElementById('preview-lyrics-text');
        if (previewText && previewText.innerText) {
            applyStyleToElement(previewText, currentPreviewStyle);
            scaleVirtualCanvas('preview-virtual-canvas', 'preview-output-box');
        }
        edSyncedOut = true;
    }
    const liveItem = (currentLiveIndex >= 0 && currentLiveScheduleIndex >= 0) ? schedule[currentLiveScheduleIndex] : null;
    if (editorTargetsItem(liveItem)) {
        currentLiveStyle = normalizeSlideStyle(editorStyle);
        const mediaText = document.getElementById('media-monitor-lyrics-text');
        if (mediaText && mediaText.innerText) {
            applyStyleToElement(mediaText, currentLiveStyle);
            scaleVirtualCanvas('media-monitor-virtual-canvas', 'media-monitor-output-box');
        }
        sendToLiveWindow({ text: null, style: currentLiveStyle });
        edSyncedOut = true;
    }
}

function setVerticalAlign(align) {
    editorStyle.verticalAlign = align;
    if (editorStyle.textBox) editorStyle.textBox.top = null;
    applyEditorStyle();
}

function openSongEditor(title, song = null) {
    if (song && (song.isMediaOnly || song.type === 'youtube')) return;   // lưu trong hộp này sẽ tạo "bài hát" rác trong thư viện
    console.log('Opening Block Editor:', title, song);
    seBibleMode = !!((song && song.type === 'bible') || String(title).includes('Bible'));   // Kinh Thánh: không có định dạng giàu
    seActive = null; seCurBlock = null;
    document.getElementById('editor-preview-text').dataset.paragraph = seBibleMode ? '1' : '';
    document.getElementById('modal-title').innerText = title;
    document.getElementById('song-title').value = song ? song.title : '';
    const modal = document.getElementById('song-editor-modal');
    const container = modal.querySelector('.win-modal-container');
    modal.style.display = 'flex';

    // Center the modal
    container.style.left = '';
    container.style.top = '';
    container.style.position = 'absolute';

    const lyrics = song ? song.lyrics : '';
    renderLyricsEditor(lyrics, seBibleMode ? null : (song && song.rich));
    seResetSlidesView();

    if (song && song.style) {
        editorStyle = normalizeSlideStyle(song.style, {}, song.type === 'bible' ? 'bible' : 'song');
        // Đồng bộ UI
        ensureSelectHasOption(document.getElementById('font-family'), editorStyle.fontFamily);
        document.getElementById('font-family').value = editorStyle.fontFamily || 'Times New Roman';
        document.getElementById('font-size-input').value = parseInt(editorStyle.fontSize) || 80;
        document.getElementById('color-indicator').style.backgroundColor = editorStyle.color || '#ffffff';
    } else {
        // Reset về mặc định cho bài mới
        const isBible = (song && song.type === 'bible') || title.includes('Bible');
        const defaultFontSize = isBible ? '48px' : '80px';

        editorStyle = normalizeSlideStyle({}, {
            fontSize: defaultFontSize,
            color: '#ffffff',
            fontWeight: 'bold',
            fontStyle: 'normal',
            textDecoration: 'none',
            textAlign: 'center',
            verticalAlign: 'middle',
            textBox: { left: 48, top: null, width: 864 }
        }, isBible ? 'bible' : 'song');
        ensureSelectHasOption(document.getElementById('font-family'), editorStyle.fontFamily);
        document.getElementById('font-family').value = editorStyle.fontFamily || 'Times New Roman';
        document.getElementById('font-size-input').value = parseInt(defaultFontSize);
        document.getElementById('color-indicator').style.backgroundColor = '#ffffff';
    }

    currentEditingSong = song || null;
    songEditorLastSavedFingerprint = null;
    edBgSig = null; edSyncedOut = false;
    edSyncSig = JSON.stringify(editorStyle);   // kiểu chữ lúc mở = mốc, không đẩy gì sang Preview/Live chỉ vì mở hộp
    applyEditorStyle();
    ['bg-color-btn', 'reset-fmt-btn'].forEach((id) => { const b = document.getElementById(id); if (b) b.style.display = seBibleMode ? 'none' : ''; });
    { const first = seBlocks()[0]; if (first) seRenderPreview(first); }   // xem trước ngay slide đầu (kể cả định dạng)
    seRefreshToolbar();
    seHistReset();

    // Setup Toolbar Listeners
    document.getElementById('font-size-input').onchange = (e) => setFontSize(e.target.value);

    // Initial scale
    setTimeout(() => {
        scaleVirtualCanvas('editor-virtual-canvas', 'editor-preview-box');
    }, 50);

    // Setup drag on title bar
    setupModalDrag();
    setTimeout(setupEditorTextBoxInteraction, 100);
}

function toggleEditorMediaPicker(anchorEl) {
    const popover = document.getElementById('editor-media-picker-popover');
    const btn = anchorEl || document.getElementById('editor-bg-media-btn');
    // đang mở từ nút khác → đóng rồi mở lại tại nút vừa bấm (thay vì đóng hẳn)
    if (popover._anchor && popover._anchor !== btn && !popover.classList.contains('hidden')) popover.classList.add('hidden');
    if (popover.classList.contains('hidden')) {
        popover._anchor = btn;
        renderEditorMediaPicker();
        popover.classList.remove('hidden');

        // Position popover
        const rect = btn.getBoundingClientRect();
        const popW = 288, popH = 300;   // w-72 / max-height trong markup
        let top = rect.bottom + 5;
        if (top + popH > window.innerHeight - 8) top = Math.max(8, rect.top - popH - 5);   // hết chỗ phía dưới thì mở lên trên
        popover.style.top = top + 'px';
        popover.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - popW - 8)) + 'px';

        // Close on outside click
        const closeHandler = (e) => {
            if (!popover.contains(e.target) && !e.target.closest('#editor-bg-media-btn, .se-bgchip')) {
                popover.classList.add('hidden');
                document.removeEventListener('click', closeHandler);
            }
        };
        setTimeout(() => document.addEventListener('click', closeHandler), 10);
    } else {
        popover.classList.add('hidden');
    }
}

function renderEditorMediaPicker() {
    const grid = document.getElementById('editor-media-grid');
    grid.innerHTML = '';

    if (!mediaLibrary || mediaLibrary.length === 0) {
        grid.innerHTML = '<div class="col-span-3 text-[11px] text-slate-500 text-center py-4 leading-snug">Chưa có ảnh/video nền.<br>Thêm bằng <b>File → Import Media</b>.</div>';
        return;
    }

    mediaLibrary.forEach(item => {
        const div = document.createElement('div');
        div.className = 'media-picker-item group';

        const url = item.url || `app-media://${encodeURIComponent(item.name)}`;
        if (item.type === 'video') {
            div.innerHTML = `
                <video muted preload="metadata">
                    <source src="${url}" type="${item.mimeType || 'video/mp4'}" />
                </video>
                <div class="video-overlay transition-all">
                    <span class="material-symbols-outlined text-white text-3xl drop-shadow-lg">play_circle</span>
                </div>
            `;
        } else {
            div.innerHTML = `<img src="${url}" />`;
            div.querySelector('img').addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
        }

        div.onclick = () => {
            setEditorBackground(item);
            document.getElementById('editor-media-picker-popover').classList.add('hidden');
        };

        grid.appendChild(div);
    });
}

function setEditorBackground(mediaItem) {
    const background = normalizeSlideBackground(mediaItem);
    editorStyle.background = background;
    applyEditorStyle();
}

function clearEditorBackground() {
    editorStyle.background = null;
    applyEditorStyle();
    document.getElementById('editor-media-picker-popover').classList.add('hidden');
}

// Xem trước (Preview) và xem trước trong Edit chỉ cần HÌNH TĨNH của video nền (một khung hình), không chạy video: đỡ CPU/GPU
// lúc soạn và đỡ rối mắt. Màn giám sát "mirror Live" và cửa sổ Live thật vẫn phát bình thường.
function setStaticVideoFrame(vid, url) {
    vid.autoplay = false; vid.loop = false;
    if (vid.getAttribute('src') !== url) {   // so với thuộc tính gốc (vid.src là URL đã chuẩn hoá nên không so trực tiếp được)
        vid.src = url;
        vid.load();
    }
    try { vid.pause(); } catch (e) {}
    const seek = () => { try { vid.currentTime = Math.min(0.5, (isFinite(vid.duration) && vid.duration > 0 ? vid.duration / 2 : 0.5)); } catch (e) {} };
    if (vid.readyState >= 1) seek(); else vid.addEventListener('loadedmetadata', seek, { once: true });
}

function setEditorBackgroundPreview(background) {
    const img = document.getElementById('editor-bg-img');
    const vid = document.getElementById('editor-bg-video');
    if (!img || !vid) return;

    img.classList.add('hidden');
    vid.classList.add('hidden');

    if (background.mediaType === 'video') {
        vid.classList.remove('hidden');
        setStaticVideoFrame(vid, background.url);
    } else {
        img.classList.remove('hidden');
        img.src = background.url;
    }
}

function clearEditorBackgroundPreview() {
    const img = document.getElementById('editor-bg-img');
    const vid = document.getElementById('editor-bg-video');
    if (img) img.classList.add('hidden');
    if (vid) {
        vid.classList.add('hidden');
        vid.pause();
        vid.src = '';
    }
}

function setupModalDrag() {
    const titleBar = document.querySelector('#song-editor-modal .win-modal-container > div:first-child');
    const container = document.querySelector('#song-editor-modal .win-modal-container');
    let isDragging = false, startX, startY, startLeft, startTop;

    titleBar.style.cursor = 'move';
    titleBar.onmousedown = (e) => {
        if (e.target.closest('button')) return;
        isDragging = true;
        const rect = container.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        startLeft = rect.left;
        startTop = rect.top;
        document.addEventListener('mousemove', onDrag);
        document.addEventListener('mouseup', stopDrag);
    };

    function onDrag(e) {
        if (!isDragging) return;
        container.style.left = (startLeft + e.clientX - startX) + 'px';
        container.style.top = (startTop + e.clientY - startY) + 'px';
        container.style.margin = '0';
    }

    function stopDrag() {
        isDragging = false;
        document.removeEventListener('mousemove', onDrag);
        document.removeEventListener('mouseup', stopDrag);
    }
}

function toggleSizeDropdown() {
    const menu = document.getElementById('size-dropdown-menu');
    menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
}

function setSizeValue(val) {
    const input = document.getElementById('font-size-input');
    input.value = val;
    setFontSize(val);
    document.getElementById('size-dropdown-menu').style.display = 'none';
    // Highlight active one logic could go here
}

// Close dropdown on outside click
window.addEventListener('mousedown', (e) => {
    if (!document.getElementById('size-control-container').contains(e.target)) {
        document.getElementById('size-dropdown-menu').style.display = 'none';
    }
});

function setFontSize(size) {
    const input = document.getElementById('font-size-input');
    const n = Math.round(Number(size));
    if (!Number.isFinite(n) || n < 1) {   // rỗng / không phải số / 0 / âm: bỏ, khôi phục ô nhập về giá trị đang dùng
        if (input) input.value = parseInt(editorStyle.fontSize) || 80;
        return;
    }
    const v = Math.min(500, n);           // cùng giới hạn max của ô nhập
    if (input && String(input.value) !== String(v)) input.value = v;
    if (v >= 8 && seMarkPatchSel({ size: v })) return;   // có vùng tô chọn → chỉ phần đó
    editorStyle.fontSize = v + 'px';
    applyEditorStyle();
}

function renderLyricsEditor(text, rich) {
    const container = document.getElementById('lyrics-editor-container');
    container.innerHTML = '';

    const slides = text.split(/\n\s*\n/).filter(s => s.trim() !== "");
    if (slides.length === 0) slides.push("");
    const dec = (rich && !seBibleMode) ? RichModel.decomposeSong(text, rich) : [];

    slides.forEach((content, index) => {
        // dec[index] cùng thứ tự với slides (cùng cách tách); parts tính trên CHỮ đã bỏ nhãn → truyền nhãn/chữ đã tách sẵn
        // (explicit) để không phải tách lại. Slide không có định dạng vẫn đi đường cũ y hệt trước đây.
        const d = dec[index];
        const hasRich = d && !RichModel.partsEmpty(d.parts);
        addSlideToEditor(content, index, false, hasRich ? d.parts : null, hasRich ? { label: d.label, body: d.body } : null);
    });
}

function addSlideToEditor(content, index, focus = false, richParts = null, explicit = null) {
    const container = document.getElementById('lyrics-editor-container');
    const block = document.createElement('div');
    block.className = 'lyrics-slide-block';

    // Nhận nhãn bằng CÙNG quy tắc với màn chiếu (splitSlideLabel) để thấy đúng cái sẽ được chiếu
    // (explicit = { label, body }: khôi phục từ Undo/Redo — giữ đúng nhãn/chữ đã chụp, không tách lại)
    const parsedLabel = explicit ? null : splitSlideLabel(content);
    const label = explicit ? explicit.label : parsedLabel.label;
    const body = explicit ? explicit.body : (label ? parsedLabel.content : content);

    // label/body có thể đến từ lyric import (file bài hát/Bible XML) —
    // không tin cậy được, phải escape trước khi nhét vào innerHTML/attribute.
    block.innerHTML = `
    <div class="lyrics-slide-header">
        <div class="lyrics-slide-num">${index + 1}</div>
        <input class="lyrics-slide-label-input" placeholder="Label (optional)..." value="${escapeHtml(label)}" spellcheck="false">
        ${seBibleMode ? '' : '<button class="se-eye" type="button" title="Tuỳ chỉnh Text / Background / Animation" aria-label="Tuỳ chỉnh thẻ này" aria-expanded="false"><span class="material-symbols-outlined">visibility</span></button>'}
    </div>
    <div class="lyrics-slide-content" contenteditable="true" spellcheck="false">${escapeHtml(body).replace(/\n/g, '<br>')}</div>
    ${seBibleMode ? '' : `<div class="se-seg-panel" hidden>
        <div class="se-seg-tabs" role="tablist">
            <button class="se-seg-tab active" type="button" role="tab" aria-selected="true" data-seg-tab="text">Text</button>
            <button class="se-seg-tab" type="button" role="tab" aria-selected="false" data-seg-tab="bg">Background</button>
            <button class="se-seg-tab" type="button" role="tab" aria-selected="false" data-seg-tab="anim">Animation</button>
        </div>
        <div class="se-seg-host"></div>
    </div>`}
`;

    const contentDiv = block.querySelector('.lyrics-slide-content');
    const labelInput = block.querySelector('.lyrics-slide-label-input');

    // Apply label color immediately
    function updateLabelColor() {
        const color = getLabelColor(labelInput.value);
        labelInput.style.color = color || '#333';
        const header = block.querySelector('.lyrics-slide-header');
        if (color) header.style.borderLeftColor = color;
    }
    updateLabelColor();
    labelInput.addEventListener('input', () => { updateLabelColor(); seHistCommitSoon(); });

    // Trạng thái định dạng của thẻ: chữ (đã trim) + các dải. Quy ước của richParts:
    //  - không có `explicit`: tính trên chữ `content` đã trim (nơi gọi chưa tách nhãn); nếu nhãn bị tách khỏi chữ thì dời các dải theo độ lệch;
    //  - có `explicit` ({label, body}): đã tính trên chính chữ body (đã trim) → dùng nguyên.
    // Kinh Thánh luôn không có định dạng.
    {
        const T = seBlockText(block);
        let parts = richParts ? seCloneParts(richParts) : seEmptyParts();
        if (richParts && !explicit) { const ct = String(content == null ? '' : content).trim(); parts = RichModel.shiftParts(parts, T.length - ct.length, T.length); }
        block._txt = T;
        block._rich = seBibleMode ? seEmptyParts() : RichModel.sanitizeParts(parts, T);
    }

    seWireSegPanel(block, contentDiv);

    let lastEnterTime = 0;

    contentDiv.oninput = () => {
        seSyncBlockRich(block);           // dời các dải định dạng theo phần chữ vừa đổi
        queueEditorPreview(contentDiv);   // gom theo khung hình: gõ nhanh không dựng lại xem trước ở từng phím
        seHistCommitSoon();
    };
    contentDiv.addEventListener('blur', () => splitBlankLinesInBlock(block));   // rời thẻ: dòng trống bên trong → tách thẻ

    contentDiv.onfocus = () => {
        seRenderPreview(block);
    };

    contentDiv.onkeydown = (e) => {
        if (e.key === 'Enter') {
            const now = Date.now();
            if (e.ctrlKey || (now - lastEnterTime < 400)) {
                e.preventDefault();
                // Find current index dynamically
                const currentIndex = Array.from(container.children).indexOf(block);
                splitSlide(contentDiv, currentIndex);
                lastEnterTime = 0;
                return;
            }
            lastEnterTime = now;
            // Default behavior (Enter) adds a line within block
        }
    };

    // Insert block into container
    if (focus && index > 0 && container.children[index - 1]) {
        // Splitting: insert AFTER the source block (index - 1)
        container.children[index - 1].after(block);
    } else if (index < container.children.length) {
        container.insertBefore(block, container.children[index]);
    } else {
        container.appendChild(block);
    }

    if (focus) {
        contentDiv.focus();
    }

    reindexSlides();
}

function splitSlide(contentDiv, index) {
    const block = contentDiv.closest('.lyrics-slide-block');
    const sel = window.getSelection();
    if (!sel.rangeCount) {
        addSlideToEditor("", index + 1, true);
        return;
    }
    seSyncBlockRich(block);

    const range = sel.getRangeAt(0);
    // vị trí con trỏ trong chữ của thẻ — để chia các dải định dạng đúng chỗ
    const full = seSerializeNodes(contentDiv), T = full.trim();
    const c = Math.min(T.length, seOffsetIn(contentDiv, full, range.startContainer, range.startOffset));

    // Get content after cursor
    const afterRange = document.createRange();
    afterRange.setStart(range.startContainer, range.startOffset);
    afterRange.setEndAfter(contentDiv.lastChild || contentDiv);
    const afterFragment = afterRange.extractContents();
    const tempDiv = document.createElement('div');
    tempDiv.appendChild(afterFragment);
    const A = seSerializeNodes(tempDiv);      // (innerText của phần tử rời DOM mất dấu xuống dòng — dùng bộ chuỗi hoá riêng)
    const afterText = A.trim();
    const lead = A.length - A.replace(/^\s+/, '').length;

    // chia định dạng: phần trước con trỏ ở lại thẻ này, phần sau chuyển sang thẻ mới
    const rich = block._rich || seEmptyParts();
    const tail = RichModel.sliceParts(rich, c + lead, T.length);
    const H = seBlockText(block);
    block._rich = RichModel.remapParts(rich, T, H); block._txt = H;

    // Update current slide preview
    seRenderPreview(block);

    // Add new slide with the extracted content
    addSlideToEditor(afterText, index + 1, true, tail);
    seHistCommit();
}

function getLyricsFromEditor() {
    const container = document.getElementById('lyrics-editor-container');
    const blocks = Array.from(container.querySelectorAll('.lyrics-slide-block'));
    return blocks.map(block => {
        const label = block.querySelector('.lyrics-slide-label-input').value.trim();
        const content = block.querySelector('.lyrics-slide-content').innerText.trim();
        if (label) {
            return (label + '\n' + content).trim();
        }
        return content;
    }).filter(s => s !== "").join('\n\n');
}

// ===== Panel Text / Background / Animation trên thẻ lời (mở bằng biểu tượng mắt) =====
// Mỗi lần chỉ mở 1 thẻ. Phạm vi áp dụng = phần chữ đang tô chọn trong thẻ (vị trí tính trên CHỮ của thẻ, đã bỏ nhãn),
// không tô chọn gì = cả đoạn. Nội dung từng tab được thêm ở các bước sau; ở đây là khung + phạm vi.

// Chuỗi hoá DOM của ô sửa lời theo đúng cách innerText thấy (thuật toán "required line break" của CSS): <br> là một ký tự
// xuống dòng thật; đầu/cuối mỗi thẻ khối (div/li = 1, p = 2) là "ngắt dòng bắt buộc" — các ngắt liên tiếp gộp lấy số lớn nhất
// và KHÔNG bị nuốt bởi ký tự xuống dòng của <br> (nên <div><br></div> cho thêm một dòng trống). Ngắt ở đầu/cuối chuỗi bị bỏ.
// Không dùng innerText vì phải chạy được trên đoạn cắt rời khỏi DOM, nơi innerText mất dấu xuống dòng.
function seSerializeNodes(root) {
    let out = '';
    let pend = 0;   // số ngắt dòng bắt buộc đang chờ chèn trước nội dung kế tiếp
    const flush = () => { if (pend && out) out += '\n'.repeat(pend); pend = 0; };
    (function walk(n) {
        for (let c = n.firstChild; c; c = c.nextSibling) {
            if (c.nodeType === 3) {
                if (c.nodeValue) { flush(); out += c.nodeValue; }
            } else if (c.nodeType === 1) {
                if (c.tagName === 'BR') { flush(); out += '\n'; continue; }
                const brk = c.tagName === 'P' ? 2 : /^(DIV|LI)$/.test(c.tagName) ? 1 : 0;
                if (brk) pend = Math.max(pend, brk);
                walk(c);
                if (brk) pend = Math.max(pend, brk);
            }
        }
    })(root);
    return out;
}
// Vị trí (đã trừ khoảng trắng đầu) của một điểm biên trong chữ của ô sửa lời.
function seOffsetIn(contentDiv, full, container, offset) {
    const r = document.createRange();
    r.selectNodeContents(contentDiv);
    r.setEnd(container, offset);
    const lead = full.length - full.replace(/^\s+/, '').length;
    return Math.max(0, seSerializeNodes(r.cloneContents()).length - lead);
}
// { s, e, text, body } của vùng tô chọn trong 1 thẻ, hoặc null nếu không có vùng tô chọn nằm trong thẻ đó.
function seBlockSelection(block) {
    const cd = block && block.querySelector('.lyrics-slide-content');
    const sel = window.getSelection();
    if (!cd || !sel || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    if (!cd.contains(r.startContainer) || !cd.contains(r.endContainer)) return null;
    const full = seSerializeNodes(cd);
    const body = full.trim();
    const s = Math.min(body.length, seOffsetIn(cd, full, r.startContainer, r.startOffset));
    const e = Math.min(body.length, seOffsetIn(cd, full, r.endContainer, r.endOffset));
    return { s: Math.min(s, e), e: Math.max(s, e), body, text: body.slice(Math.min(s, e), Math.max(s, e)) };
}
// ===== Định dạng giàu theo vùng chọn (rich): trạng thái từng thẻ, vùng chọn, xem trước, lịch sử, panel =====
// Mỗi thẻ giữ block._rich = { marks, bgs, anims } (vị trí tính trên block._txt = chữ thẻ đã trim, đúng hệ toạ độ của RichModel)
// và block._txt. Ô sửa lời vẫn là chữ thuần (an toàn với gõ tiếng Việt/IME); định dạng chỉ hiện ở khung xem trước, hình thu
// nhỏ và màn chiếu. Khi chữ đổi, seSyncBlockRich dời các dải theo phần khác nhau giữa chữ cũ và mới (RichModel.remapParts).
let seBibleMode = false;      // Kinh Thánh KHÔNG có định dạng giàu
let seActive = null;          // { block, s, e }: vùng tô chọn gần nhất trong một thẻ (s == e: chỉ là con trỏ)
let seCurBlock = null;        // thẻ đang hiện trong khung xem trước

function seEmptyParts() { return { marks: [], bgs: [], anims: [] }; }
function seCloneParts(p) { return JSON.parse(JSON.stringify(p || seEmptyParts())); }
function seBlockText(block) { return seSerializeNodes(block.querySelector('.lyrics-slide-content')).trim(); }
function seSyncBlockRich(block) {
    if (!block) return;
    const t = seBlockText(block);
    if (block._txt === undefined) { block._txt = t; if (!block._rich) block._rich = seEmptyParts(); return; }
    if (t !== block._txt) { block._rich = RichModel.remapParts(block._rich || seEmptyParts(), block._txt, t); block._txt = t; }
}

// ---- vùng tô chọn ----
function seSel() { const a = seActive; return (!seBibleMode && a && a.block.isConnected && a.e > a.s) ? a : null; }
function seScopeFor(block) {
    seSyncBlockRich(block);
    const len = block._txt.length;
    const a = seActive && seActive.block === block && seActive.e > seActive.s ? seActive : null;
    return a ? { s: Math.min(a.s, len), e: Math.min(a.e, len), whole: false } : { s: 0, e: len, whole: true };
}
let seSelRaf = 0, seSelBlock = null;
document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const n = sel.getRangeAt(0).startContainer, el = n.nodeType === 1 ? n : n.parentElement;
    const cd = el && el.closest ? el.closest('#lyrics-editor-container .lyrics-slide-content') : null;
    if (!cd) return;
    const block = cd.closest('.lyrics-slide-block');
    seSyncBlockRich(block);
    const bs = seBlockSelection(block);
    if (!bs) return;
    seActive = { block: block, s: bs.s, e: bs.e };
    block._seSel = bs;
    seSelBlock = block;
    if (seSelRaf) return;
    // setTimeout (không phải requestAnimationFrame): cửa sổ không ở tiền cảnh bị hạ tần số khung hình, còn việc này không cần căn theo khung
    seSelRaf = setTimeout(() => {
        seSelRaf = 0;
        const b = seSelBlock; seSelBlock = null;
        if (b && b.isConnected && b._panel && b.classList.contains('se-seg-open')) b._panel.refresh();
        seRefreshToolbar();
    }, 30);
});
// bấm ra ngoài thẻ lời/thanh công cụ/bảng màu (xem trước, chân hộp, tab Slides…) → vùng chọn cũ hết hiệu lực
document.addEventListener('mousedown', (e) => {
    if (!seActive || !e.target.closest) return;
    if (e.target.closest('#lyrics-editor-container .lyrics-slide-block, #song-editor-modal header, .cp-pop, .cd-backdrop, #se-help-pop, .se-histbtns')) return;
    if (e.target.closest('#song-editor-modal')) { seActive = null; seRefreshToolbar(); }
}, true);

// ---- áp định dạng ----
function seCommitParts(block, parts) {
    seSyncBlockRich(block);
    block._rich = RichModel.sanitizeParts(parts, block._txt);
    if (block._panel && block.classList.contains('se-seg-open')) block._panel.refresh();
    seAfterRichChange(block);
}
function seAfterRichChange(block) {
    seRenderPreview(block);
    if (seIsSlidesTab()) renderSlidesView(false);
    seRefreshToolbar();
    seHistCommit();
}
function seApplyToSel(fn) {
    const a = seSel(); if (!a) return false;
    seSyncBlockRich(a.block);
    const text = a.block._txt, len = text.length, st = Math.min(a.s, len), en = Math.min(a.e, len);
    if (en <= st) return false;
    seCommitParts(a.block, fn(seCloneParts(a.block._rich), text, st, en));
    return true;
}
function seMarkPatchSel(patch) { return seApplyToSel((p, t, st, en) => { p.marks = RichModel.applyMarkPatch(p.marks, t, st, en, patch); return p; }); }
function seToggleFlagSel(key, base) { return seApplyToSel((p, t, st, en) => { p.marks = RichModel.toggleFlag(p.marks, t, st, en, key, base); return p; }); }
function seSelSummary() {
    const a = seSel(); if (!a) return null;
    seSyncBlockRich(a.block);
    const len = a.block._txt.length;
    return RichModel.fmtSummary(a.block._rich.marks, a.block._txt, Math.min(a.s, len), Math.min(a.e, len));
}
function seBgSelCurrent() {
    const a = seSel(); if (!a) return null;
    seSyncBlockRich(a.block);
    const b = (a.block._rich.bgs || []).find((x) => x.s === a.s && x.e === a.e);
    return b ? b.color : null;
}
// Nền của phần đang chọn: có dải nền đúng phạm vi → đổi màu; chưa có → thêm dải marker; Automatic (null) → bỏ các dải chạm vùng chọn.
function seApplyBgSel(hex) {
    return seApplyToSel((p, t, st, en) => {
        if (hex === null) { p.bgs = p.bgs.filter((b) => !(b.s < en && b.e > st)); return p; }
        const ex = p.bgs.find((b) => b.s === st && b.e === en);
        if (ex) { ex.color = hex; return p; }
        if (p.bgs.length < RichModel.LIMITS.bgs) p.bgs.push(Object.assign({ s: st, e: en, preset: 'marker', color: hex, z: Math.min(20, p.bgs.reduce((m, b) => Math.max(m, b.z), -1) + 1) }, SegPanel.BG_DEFAULT));
        return p;
    });
}
function seResetFormatting() {
    if (seSel()) { seApplyToSel((p, t, st, en) => { p.marks = RichModel.clearMarks(p.marks, t, st, en); return p; }); return; }
    const block = (seCurBlock && seCurBlock.isConnected) ? seCurBlock : seBlocks()[0];
    if (!block || seBibleMode) return;
    seSyncBlockRich(block);
    const p = seCloneParts(block._rich); p.marks = [];
    seCommitParts(block, p);
}

// ---- thanh công cụ phản ánh vùng chọn ----
function seRefreshToolbar() {
    if (!editorStyle) return;
    const sm = seSelSummary(), MIX = RichModel.MIXED;
    const val = (k, fb) => (!sm || sm[k] === undefined) ? fb : sm[k];
    const fs = document.getElementById('font-family'), fz = document.getElementById('font-size-input');
    const font = val('font', editorStyle.fontFamily), size = val('size', parseInt(editorStyle.fontSize) || 80);
    if (fs && document.activeElement !== fs && typeof font === 'string') { ensureSelectHasOption(fs, font); fs.value = font; }
    if (fz && document.activeElement !== fz && typeof size === 'number') fz.value = String(size);
    [['tb-bold', 'bold', editorStyle.fontWeight === 'bold'], ['tb-italic', 'italic', editorStyle.fontStyle === 'italic'], ['tb-underline', 'underline', editorStyle.textDecoration === 'underline']].forEach((f2) => {
        const b = document.getElementById(f2[0]); if (!b) return;
        const v = sm ? sm[f2[1]] : undefined, on = v === MIX ? false : (v !== undefined ? !!v : f2[2]);
        b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on));
    });
    seSyncColorIndicators();
}

// ---- xem trước trong hộp soạn thảo ----
function seRenderPreview(block, opts) {
    opts = opts || {};
    if (!block || !block.isConnected) return;
    seCurBlock = block;
    seSyncBlockRich(block);
    const el = document.getElementById('editor-preview-text');
    if (!el) return;
    // như màn chiếu: bỏ [hợp âm]; có định dạng thì dựng bằng bộ render dùng chung với Live
    if (!paintRichText(el, block._txt, seBibleMode ? null : block._rich, editorStyle, { animate: !!opts.animate })) {
        RichRender.clear(el);
        el.textContent = RichModel.stripChordsMapped(block._txt, null).text;
    }
    applyEditorStyle();
}
function seReplayAnimations(block) {
    seRenderPreview(block, { animate: true });
    const el = document.getElementById('editor-preview-text');
    if (el && el._richHandle) el._richHandle.replay();
}

// ---- panel Text / Background / Animation ----
function seMakePanelApi(block) {
    return {
        getText: () => { seSyncBlockRich(block); return block._txt; },
        getParts: () => { seSyncBlockRich(block); return block._rich; },
        scope: () => seScopeFor(block),
        commit: (parts) => seCommitParts(block, parts),
        style: () => editorStyle,
        fonts: () => Array.prototype.map.call(document.querySelectorAll('#font-family option'), (o) => o.value),
        pickColor: (anchor, cur, onPick, o) => ColorPicker.open({
            anchor: anchor, title: (o && o.title) || 'Color',
            automatic: (o && o.automaticLabel === null) ? false : { label: (o && o.automaticLabel) || 'Automatic', hex: null },
            current: () => cur || null,
            onPick: onPick,
            onMore: (c) => ColorDialog.open({ color: c, fallback: cur || '#ffd700', title: 'Colors — ' + ((o && o.title) || 'Color'), onOK: (hex) => { ColorPicker.addCustom(hex); onPick(hex); } })
        }),
        replay: () => seReplayAnimations(block)
    };
}
function seEnsurePanel(block) {
    if (block._panel) return block._panel;
    block._panel = SegPanel.mount(block.querySelector('.se-seg-host'), seMakePanelApi(block));
    return block._panel;
}
function seToggleSegPanel(block, open) {
    const panel = block.querySelector('.se-seg-panel');
    const eye = block.querySelector('.se-eye');
    if (!panel || !eye) return;
    if (open) {
        document.querySelectorAll('#lyrics-editor-container .lyrics-slide-block.se-seg-open').forEach((o) => { if (o !== block) seToggleSegPanel(o, false); });
        seEnsurePanel(block).refresh();
    }
    panel.hidden = !open;
    block.classList.toggle('se-seg-open', open);
    eye.setAttribute('aria-expanded', String(open));
    // panel dài hơn phần danh sách nhìn thấy (thẻ gần mép dưới bị thanh "Thêm slide" che) → cuộn để thấy trọn thẻ
    if (open) requestAnimationFrame(() => { try { block.scrollIntoView({ block: 'nearest' }); } catch (e) { /* bỏ qua */ } });
}
function seWireSegPanel(block, contentDiv) {
    const eye = block.querySelector('.se-eye');
    const panel = block.querySelector('.se-seg-panel');
    if (!eye || !panel) return;   // Kinh Thánh: không có panel
    // mousedown KHÔNG lấy focus: vùng chữ đang tô chọn trong ô sửa lời phải còn nguyên khi bấm vào mắt/tab
    const keepSel = (e) => e.preventDefault();
    eye.addEventListener('mousedown', keepSel);
    panel.addEventListener('mousedown', (e) => { if (e.target.closest('.se-seg-tab')) keepSel(e); });
    eye.addEventListener('click', () => seToggleSegPanel(block, !block.classList.contains('se-seg-open')));
    // người dùng tô chọn (nhả chuột) hoặc di chuyển con trỏ bằng phím = ý định mới: bỏ lựa chọn lớp nền/hoạt ảnh đã bấm tay trước đó
    // (không dùng selectionchange vì sự kiện đó còn bắn khi bố cục đổi, không do người dùng)
    const retarget = () => { if (block._panel && block.classList.contains('se-seg-open')) { block._panel.resetUser(); block._panel.refresh(); } };
    contentDiv.addEventListener('mouseup', () => setTimeout(retarget, 40));
    contentDiv.addEventListener('keyup', (e) => { if (/^(Arrow|Home|End|Page|Shift)/.test(e.key)) setTimeout(retarget, 40); });
    panel.addEventListener('click', (e) => {
        const t = e.target.closest('.se-seg-tab'); if (!t) return;
        seEnsurePanel(block).setTab(t.dataset.segTab);
        panel.querySelectorAll('.se-seg-tab').forEach((b) => b.setAttribute('aria-selected', String(b === t)));
    });
}

// ---- lịch sử Undo / Redo (ảnh chụp trạng thái soạn thảo: tiêu đề, kiểu chữ chung, các thẻ + định dạng) ----
const seHist = { stack: [], idx: -1, timer: 0, busy: false };
function seModalOpen() { const m = document.getElementById('song-editor-modal'); return !!m && m.style.display === 'flex'; }
function seSnapshot() {
    return {
        title: document.getElementById('song-title').value,
        style: JSON.stringify(editorStyle),
        blocks: seBlocks().map((b) => { seSyncBlockRich(b); return { label: b.querySelector('.lyrics-slide-label-input').value, text: seSerializeNodes(b.querySelector('.lyrics-slide-content')), parts: b._rich || seEmptyParts() }; })
    };
}
function seHistButtons() {
    const u = document.getElementById('se-undo'), r = document.getElementById('se-redo');
    if (u) u.disabled = !(seHist.idx > 0 || seHist.timer);
    if (r) r.disabled = !(seHist.idx >= 0 && seHist.idx < seHist.stack.length - 1);
}
function seHistReset() {
    clearTimeout(seHist.timer); seHist.timer = 0;
    seHist.stack = [JSON.stringify(seSnapshot())]; seHist.idx = 0; seHistButtons();
}
function seHistClear() { clearTimeout(seHist.timer); seHist.timer = 0; seHist.stack = []; seHist.idx = -1; seHistButtons(); }
function seHistCommit() {
    if (seHist.busy || !seModalOpen() || seHist.idx < 0) return;
    clearTimeout(seHist.timer); seHist.timer = 0;
    const snap = JSON.stringify(seSnapshot());
    if (snap !== seHist.stack[seHist.idx]) {
        seHist.stack.splice(seHist.idx + 1);
        seHist.stack.push(snap);
        if (seHist.stack.length > 100) seHist.stack.shift();
        seHist.idx = seHist.stack.length - 1;
    }
    seHistButtons();
}
function seHistCommitSoon() {
    if (seHist.busy || seHist.idx < 0) return;
    clearTimeout(seHist.timer);
    seHist.timer = setTimeout(() => { seHist.timer = 0; seHistCommit(); }, 500);
    seHistButtons();
}
function seSyncToolbarFromStyle() {
    const ff = document.getElementById('font-family');
    ensureSelectHasOption(ff, editorStyle.fontFamily);
    ff.value = editorStyle.fontFamily || 'Times New Roman';
    document.getElementById('font-size-input').value = parseInt(editorStyle.fontSize) || 80;
}
function seRestore(json) {
    const snap = JSON.parse(json);
    seHist.busy = true;
    try {
        const keepIdx = Math.max(0, seBlocks().indexOf(seCurBlock));
        document.getElementById('song-title').value = snap.title;
        editorStyle = normalizeSlideStyle(JSON.parse(snap.style), {}, seBibleMode ? 'bible' : 'song');
        const container = document.getElementById('lyrics-editor-container'); container.innerHTML = '';
        snap.blocks.forEach((b, i) => addSlideToEditor('', i, false, b.parts, { label: b.label, body: b.text }));
        if (!snap.blocks.length) addSlideToEditor('', 0);
        seActive = null; seCurBlock = null;
        seSyncToolbarFromStyle();
        edBgSig = null;
        const blocks = seBlocks();
        seRenderPreview(blocks[Math.min(keepIdx, blocks.length - 1)]);   // cũng gọi applyEditorStyle
        if (seIsSlidesTab()) renderSlidesView(true);
        seRefreshToolbar();
    } finally { seHist.busy = false; seHistButtons(); }
}
function seUndo() {
    if (seHist.timer) seHistCommit();
    if (seHist.idx <= 0) return;
    seHist.idx--; seRestore(seHist.stack[seHist.idx]);
}
function seRedo() {
    if (seHist.timer) seHistCommit();
    if (seHist.idx < 0 || seHist.idx >= seHist.stack.length - 1) return;
    seHist.idx++; seRestore(seHist.stack[seHist.idx]);
}
document.getElementById('song-editor-modal').addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = String(e.key).toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    if (!e.target.closest || !e.target.closest('.lyrics-slide-content')) return;   // ô tiêu đề/số: dùng hoàn tác gốc của trình duyệt
    e.preventDefault();
    if (k === 'y' || e.shiftKey) seRedo(); else seUndo();
});
document.getElementById('song-title').addEventListener('input', () => seHistCommitSoon());

// thẻ → dữ liệu để ghép bài (RichModel.composeSong)
function seCollectBlocks() {
    return seBlocks().map((b) => {
        seSyncBlockRich(b);
        return { label: b.querySelector('.lyrics-slide-label-input').value, text: b.querySelector('.lyrics-slide-content').innerText.trim(), parts: b._rich, partsText: b._txt };
    });
}
// đoạn [s,e) của từng phần sau khi tách theo dòng trống (cùng quy tắc với splitBlankLinesInBlock)
function seSegmentOffsets(T) {
    const out = [], re = /\n[ \t]*\n/g; let last = 0, m;
    const push = (a, b) => { const raw = T.slice(a, b), lead = raw.length - raw.replace(/^\s+/, '').length, tr = raw.trim(); if (tr) out.push({ s: a + lead, e: a + lead + tr.length }); };
    while ((m = re.exec(T))) { push(last, m.index); last = m.index + m[0].length; }
    push(last, T.length);
    return out;
}

// ===== Xem trước toàn màn hình + Help & Tips =====
function seToggleFullscreen() {
    const box = document.getElementById('editor-preview-box');
    if (!box) return;
    if (document.fullscreenElement === box) { document.exitFullscreen().catch(() => {}); return; }
    if (box.requestFullscreen) box.requestFullscreen().catch((err) => console.warn('[Editor] Không vào được toàn màn hình:', err && err.message));
}
document.addEventListener('fullscreenchange', () => {
    const box = document.getElementById('editor-preview-box');
    const btn = document.getElementById('se-fs-btn');
    const on = !!box && document.fullscreenElement === box;
    if (btn) {
        btn.classList.toggle('on', on);
        const ic = btn.querySelector('.material-symbols-outlined'); if (ic) ic.textContent = on ? 'fullscreen_exit' : 'fullscreen';
    }
    // khung đổi kích thước → co lại canvas ảo 960x540 cho khớp (sau 1 nhịp để trình duyệt kịp bố trí lại)
    requestAnimationFrame(() => scaleVirtualCanvas('editor-virtual-canvas', 'editor-preview-box'));
});
function seToggleHelp(force) {
    const pop = document.getElementById('se-help-pop');
    const btn = document.getElementById('se-help-btn');
    if (!pop || !btn) return;
    const open = typeof force === 'boolean' ? force : pop.hidden;
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
}
document.addEventListener('mousedown', (e) => {
    const pop = document.getElementById('se-help-pop');
    if (pop && !pop.hidden && !e.target.closest('.se-help-wrap')) seToggleHelp(false);
});

function reindexSlides() {
    const container = document.getElementById('lyrics-editor-container');
    Array.from(container.children).forEach((block, idx) => {
        block.querySelector('.lyrics-slide-num').innerText = idx + 1;
    });
}

// ===== Chip "Nền" (trên khung xem trước + đầu tab Slides): xem nền đang dùng, đổi hoặc bỏ =====
// Nền là của CẢ BÀI (editorStyle.background — cùng thứ với nút ảnh trên thanh công cụ); đổi ở đâu thì khung xem trước
// lớn và các hình thu nhỏ ở tab Slides đều đổi theo (applyEditorStyle → seOnStyleApplied).
function seRefreshBgBars() {
    const bg = editorStyle && editorStyle.background;
    ['se-preview-bgbar', 'se-slides-bgbar'].forEach((id) => {
        const bar = document.getElementById(id);
        if (!bar) return;
        bar.textContent = '';
        const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'se-bgchip'; chip.dataset.act = 'pick';
        chip.title = bg ? 'Đổi nền (đang dùng: ' + (bg.mediaName || '') + ')' : 'Chọn ảnh/video nền cho bài hát';
        const th = document.createElement('span'); th.className = 'se-bgchip-thumb';
        if (bg && bg.mediaType !== 'video' && bg.url) th.style.backgroundImage = 'url("' + String(bg.url).replace(/"/g, '%22') + '")';
        else { const ic = document.createElement('span'); ic.className = 'material-symbols-outlined'; ic.textContent = bg ? 'videocam' : 'image'; th.appendChild(ic); }
        const nm = document.createElement('span'); nm.className = 'se-bgchip-name'; nm.textContent = bg ? (bg.mediaName || 'Nền') : 'Chọn nền';
        const dd = document.createElement('span'); dd.className = 'material-symbols-outlined'; dd.textContent = 'expand_more';
        chip.appendChild(th); chip.appendChild(nm); chip.appendChild(dd);
        bar.appendChild(chip);
        if (bg) {
            const x = document.createElement('button'); x.type = 'button'; x.className = 'se-bgclear'; x.dataset.act = 'clear'; x.title = 'Bỏ nền';
            const xi = document.createElement('span'); xi.className = 'material-symbols-outlined'; xi.textContent = 'close'; x.appendChild(xi);
            bar.appendChild(x);
        }
    });
}
document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#se-preview-bgbar button, #se-slides-bgbar button');
    if (!b) return;
    if (b.dataset.act === 'clear') clearEditorBackground();
    else toggleEditorMediaPicker(b);
});

// ===== Tab "Slides": xem bài hát dưới dạng các slide thu nhỏ =====
// Dùng chính applyStyleToElement + khung ảo 960x540 của app nên hình thu nhỏ khớp bản xem trước và màn Live.
// Nguồn dữ liệu DUY NHẤT vẫn là các thẻ trong #lyrics-editor-container (lưu/đọc như cũ): tab này chỉ ĐỌC thẻ để vẽ,
// còn nhân đôi/xoá/kéo đổi chỗ sửa thẳng các thẻ đó rồi vẽ lại.
let seSlidesSig = '';
let seActiveSlideIdx = 0;
let seRenderToken = 0;
let seRenderTimer = null;
let seDragFrom = -1;

function seBlocks() { return Array.from(document.querySelectorAll('#lyrics-editor-container .lyrics-slide-block')); }
function seIsSlidesTab() { const v = document.getElementById('slides-view-container'); return !!v && v.style.display !== 'none'; }
function seReadSlides() {
    return seBlocks().map((b) => {
        seSyncBlockRich(b);
        return {
            label: b.querySelector('.lyrics-slide-label-input').value.trim(),
            text: b.querySelector('.lyrics-slide-content').innerText.trim(),
            rtext: b._txt, parts: b._rich   // chữ + định dạng dùng để vẽ hình thu nhỏ
        };
    });
}

function setEditorTab(name) {
    const words = name !== 'slides';
    const tw = document.getElementById('se-tab-words');
    const ts = document.getElementById('se-tab-slides');
    const wc = document.getElementById('lyrics-editor-container');
    const sv = document.getElementById('slides-view-container');
    if (!tw || !ts || !wc || !sv) return;
    tw.classList.toggle('active', words); ts.classList.toggle('active', !words);
    tw.setAttribute('aria-selected', String(words)); ts.setAttribute('aria-selected', String(!words));
    // KHÔNG dùng display:none cho khung Words: innerText của phần tử không render mất dấu xuống dòng → getLyricsFromEditor() hỏng.
    wc.classList.toggle('se-pane-hidden', !words);
    if ('inert' in wc) wc.inert = !words;
    sv.style.display = words ? 'none' : '';
    const bgRow = document.getElementById('se-slides-bgbar');
    if (bgRow) bgRow.style.display = words ? 'none' : 'flex';
    if (!words) { normalizeEditorBlocks(); seInitSlidesView(); renderSlidesView(true); }
}

function seResetSlidesView() {
    setEditorTab('words');
    const v = document.getElementById('slides-view-container');
    if (v) v.innerHTML = '';
    seSlidesSig = ''; seActiveSlideIdx = 0; seDragFrom = -1;
}

function seInitSlidesView() {
    const view = document.getElementById('slides-view-container');
    if (!view || view._seInit) return;
    view._seInit = true;
    // Thẻ được thêm/xoá/đổi chỗ ở bất kỳ đâu (kể cả nút "Thêm slide") → vẽ lại nếu đang ở tab Slides.
    new MutationObserver(() => { clearTimeout(seRenderTimer); seRenderTimer = setTimeout(() => renderSlidesView(false), 60); })
        .observe(document.getElementById('lyrics-editor-container'), { childList: true });
    if (window.ResizeObserver) new ResizeObserver(() => seRescaleThumbs()).observe(view);
    view.addEventListener('click', seOnClick);
    view.addEventListener('dblclick', (e) => { const t = e.target.closest('.se-thumb'); if (t && !e.target.closest('.se-tbtn')) seEditSlide(+t.dataset.idx); });
    view.addEventListener('keydown', seOnKey);
    view.addEventListener('dragstart', (e) => {
        const t = e.target.closest && e.target.closest('.se-thumb'); if (!t) return;
        seDragFrom = +t.dataset.idx;
        if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(seDragFrom)); } catch (err) {} }
        t.classList.add('is-dragging');
    });
    view.addEventListener('dragover', (e) => {
        if (seDragFrom < 0) return;
        const t = e.target.closest && e.target.closest('.se-thumb'); if (!t) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        const r = t.getBoundingClientRect();
        seClearDrop();
        t.classList.add(e.clientX > r.left + r.width / 2 ? 'drop-after' : 'drop-before');
    });
    view.addEventListener('drop', (e) => {
        if (seDragFrom < 0) return;
        const t = e.target.closest && e.target.closest('.se-thumb'); if (!t) return;
        e.preventDefault();
        const after = t.classList.contains('drop-after');
        const from = seDragFrom;
        seDragEnd();
        seMoveSlide(from, +t.dataset.idx, after);
    });
    view.addEventListener('dragend', seDragEnd);
}
function seClearDrop() { document.querySelectorAll('#slides-view-container .se-thumb').forEach((t) => t.classList.remove('drop-before', 'drop-after', 'is-dragging')); }
function seDragEnd() { seClearDrop(); seDragFrom = -1; }

function seRescaleThumbs() {
    document.querySelectorAll('#slides-view-container .se-thumb-stage').forEach((st) => {
        const c = st.querySelector('.se-thumb-canvas');
        if (c && st.clientWidth > 0) c.style.transform = 'scale(' + (st.clientWidth / EDITOR_VIRTUAL_W) + ')';
    });
}

function seBuildThumb(slide, i, bg) {
    const t = document.createElement('div');
    t.className = 'se-thumb' + (i === seActiveSlideIdx ? ' is-selected' : '');
    t.dataset.idx = String(i); t.tabIndex = 0; t.draggable = true; t.setAttribute('role', 'button');
    t.title = 'Bấm để xem · bấm đúp để sửa · kéo để đổi thứ tự';
    const stage = document.createElement('div'); stage.className = 'se-thumb-stage';
    if (bg && bg.url && bg.mediaType !== 'video') stage.style.backgroundImage = 'url("' + String(bg.url).replace(/"/g, '%22') + '")';
    else if (bg && bg.mediaType === 'video') {
        if (bg.url && seBlocks().length <= 30) {   // nhiều slide thì thôi (mỗi hình 1 thẻ video sẽ nặng)
            const vid = document.createElement('video'); vid.className = 'se-thumb-video'; vid.muted = true; vid.playsInline = true; vid.preload = 'metadata';
            vid.addEventListener('loadedmetadata', () => { try { vid.currentTime = 0.1; } catch (e) {} }, { once: true });
            vid.src = bg.url; stage.appendChild(vid);
        } else {   // không có khung hình xem trước (quá nhiều slide) mới cần nhãn VIDEO để thẻ không trông như slide trống
            const v = document.createElement('span'); v.className = 'se-thumb-vid'; v.textContent = 'VIDEO'; stage.appendChild(v);
        }
    }
    const canvas = document.createElement('div'); canvas.className = 'se-thumb-canvas'; stage.appendChild(canvas);
    const empty = document.createElement('span'); empty.className = 'se-thumb-empty'; empty.textContent = 'Slide trống'; stage.appendChild(empty);
    const act = document.createElement('div'); act.className = 'se-thumb-actions';
    [['edit', 'edit', 'Sửa lời slide này'], ['dup', 'content_copy', 'Nhân đôi slide'], ['del', 'delete', 'Xoá slide']].forEach((d) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'se-tbtn' + (d[0] === 'del' ? ' danger' : '');
        b.dataset.act = d[0]; b.title = d[2]; b.draggable = false;
        const ic = document.createElement('span'); ic.className = 'material-symbols-outlined'; ic.textContent = d[1]; b.appendChild(ic);
        act.appendChild(b);
    });
    stage.appendChild(act);
    const cap = document.createElement('div'); cap.className = 'se-thumb-cap';
    const num = document.createElement('span'); num.className = 'se-thumb-num'; num.textContent = String(i + 1);
    const lbl = document.createElement('span'); lbl.className = 'se-thumb-lbl'; lbl.textContent = slide.label || ('Slide ' + (i + 1));
    const col = slide.label ? getLabelColor(slide.label) : ''; if (col) lbl.style.color = col;
    cap.appendChild(num); cap.appendChild(lbl);
    t.appendChild(stage); t.appendChild(cap);
    return t;
}

function seFillThumb(thumb, slide) {
    const stage = thumb.querySelector('.se-thumb-stage');
    const canvas = stage.querySelector('.se-thumb-canvas');
    canvas.style.transform = 'scale(' + ((stage.clientWidth / EDITOR_VIRTUAL_W) || 0.15) + ')';
    if (!slide.text) { stage.classList.add('is-empty'); return; }
    const box = document.createElement('div'); box.className = 'text-layer-box';
    const pEl = document.createElement('p'); pEl.style.cssText = 'white-space:pre-wrap;outline:none;width:100%;margin:0;';
    box.appendChild(pEl); canvas.appendChild(box);
    // có định dạng → dựng bằng bộ render chung (màu/nền như xem trước và Live); không thì chữ thuần như màn Live: bỏ [hợp âm]
    if (!paintRichText(pEl, slide.rtext != null ? slide.rtext : slide.text, seBibleMode ? null : slide.parts, editorStyle, {})) pEl.textContent = stripChords(slide.text);
    applyStyleToElement(pEl, editorStyle);        // cùng đường dựng chữ với xem trước/Live (font, cỡ, viền chữ, tự co)
}

function renderSlidesView(force) {
    const view = document.getElementById('slides-view-container');
    if (!view || !seIsSlidesTab()) return;
    const slides = seReadSlides();
    const sig = JSON.stringify([slides, editorStyle]);
    if (!force && sig === seSlidesSig) return;
    seSlidesSig = sig;
    const token = ++seRenderToken;
    const keepScroll = view.scrollTop;
    view.innerHTML = '';
    if (!slides.length) { const e = document.createElement('div'); e.className = 'se-slides-empty'; e.textContent = 'Chưa có slide nào. Bấm “Thêm slide” bên dưới.'; view.appendChild(e); return; }
    if (seActiveSlideIdx >= slides.length) seActiveSlideIdx = slides.length - 1;
    const hint = document.createElement('p'); hint.className = 'se-slides-hint'; hint.textContent = 'Bấm để xem · bấm đúp để sửa · kéo để đổi thứ tự';
    const grid = document.createElement('div'); grid.className = 'se-slides-grid';
    const bg = editorStyle && editorStyle.background;
    slides.forEach((sl, i) => grid.appendChild(seBuildThumb(sl, i, bg)));
    view.appendChild(hint); view.appendChild(grid);
    view.scrollTop = keepScroll;
    // dựng chữ theo lô để bài nhiều slide không làm đơ giao diện
    const thumbs = Array.from(grid.children); let k = 0;
    (function step() {
        if (token !== seRenderToken) return;
        for (const end = Math.min(k + 6, thumbs.length); k < end; k++) seFillThumb(thumbs[k], slides[k]);
        if (k < thumbs.length) requestAnimationFrame(step);
    })();
}

// gọi khi kiểu chữ/nền/vị trí khung đổi (applyEditorStyle, kéo/đổi cỡ khung chữ)
function seOnStyleApplied() {
    if (!seIsSlidesTab()) return;
    clearTimeout(seRenderTimer);
    seRenderTimer = setTimeout(() => renderSlidesView(false), 80);
}

function seSelectSlide(idx) {
    const slides = seReadSlides();
    if (!slides[idx]) return;
    seActiveSlideIdx = idx;
    document.querySelectorAll('#slides-view-container .se-thumb').forEach((t) => t.classList.toggle('is-selected', +t.dataset.idx === idx));
    seRenderPreview(seBlocks()[idx]);   // giống khi bấm vào thẻ ở tab Words
}

function seEditSlide(idx) {
    setEditorTab('words');
    const b = seBlocks()[idx];
    if (!b) return;
    seActiveSlideIdx = idx;
    const c = b.querySelector('.lyrics-slide-content');
    b.scrollIntoView({ block: 'nearest' });
    c.focus();
    try { const r = document.createRange(); r.selectNodeContents(c); r.collapse(false); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch (e) {}
}

function seDuplicateSlide(idx) {
    const src = seBlocks()[idx];
    if (!src) return;
    // nhân đôi đúng nhãn + chữ của thẻ nguồn (explicit: không tách nhãn lại) cùng toàn bộ định dạng
    seSyncBlockRich(src);
    addSlideToEditor('', idx + 1, false, seCloneParts(src._rich), {
        label: src.querySelector('.lyrics-slide-label-input').value,
        body: seSerializeNodes(src.querySelector('.lyrics-slide-content'))
    });
    seActiveSlideIdx = idx + 1;
    renderSlidesView(true);
    seHistCommit();
}

async function seDeleteSlide(idx) {
    const blocks = seBlocks(); const sl = seReadSlides()[idx];
    if (!blocks[idx] || !sl) return;
    if (sl.text && !(await askConfirm('Xoá slide ' + (idx + 1) + (sl.label ? ' (' + sl.label + ')' : '') + '?', { danger: true, okText: 'Xoá' }))) return;
    blocks[idx].remove();
    if (!seBlocks().length) addSlideToEditor('', 0);   // luôn còn ít nhất 1 slide, như lúc mở bài trống
    reindexSlides();
    seActiveSlideIdx = Math.min(seActiveSlideIdx, seBlocks().length - 1);
    renderSlidesView(true);
}

function seMoveSlide(from, to, after) {
    const blocks = seBlocks();
    const moving = blocks[from], target = blocks[to];
    if (!moving || !target || moving === target) return;
    if (after) target.after(moving); else target.before(moving);
    reindexSlides();
    seActiveSlideIdx = seBlocks().indexOf(moving);
    renderSlidesView(true);
}

function seAddSlideFromButton() {
    const c = document.getElementById('lyrics-editor-container');
    addSlideToEditor('', c.children.length, true);
    if (seIsSlidesTab()) {
        seActiveSlideIdx = c.children.length - 1;
        renderSlidesView(true);
        const v = document.getElementById('slides-view-container'); v.scrollTop = v.scrollHeight;
    }
}

function seOnClick(e) {
    const thumb = e.target.closest('.se-thumb'); if (!thumb) return;
    const idx = +thumb.dataset.idx;
    const btn = e.target.closest('.se-tbtn');
    if (btn) {
        e.stopPropagation();
        const a = btn.dataset.act;
        if (a === 'edit') seEditSlide(idx); else if (a === 'dup') seDuplicateSlide(idx); else if (a === 'del') seDeleteSlide(idx);
        return;
    }
    seSelectSlide(idx);
}

function seOnKey(e) {
    const t = e.target.closest && e.target.closest('.se-thumb'); if (!t) return;
    const idx = +t.dataset.idx;
    if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); seEditSlide(idx); }
    else if (e.key === 'Delete') { e.preventDefault(); seDeleteSlide(idx); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const sib = e.key === 'ArrowRight' ? t.nextElementSibling : t.previousElementSibling;
        if (sib && sib.classList.contains('se-thumb')) { e.preventDefault(); sib.focus(); seSelectSlide(+sib.dataset.idx); }
    }
}

// Thẻ có DÒNG TRỐNG bên trong thực chất là nhiều slide (lúc lưu/mở lại, Preview và Live đều tách theo dòng trống). Enter đôi
// chỉ tách ngay khi nhấn nhanh (<400ms); nhấn chậm hơn thì thẻ giữ nguyên một dòng trống → trình soạn thảo hiện 4 thẻ trong
// khi màn chiếu có 5 slide (và tab Slides đếm sai). Tách thẻ cho khớp khi rời thẻ, chuyển tab Slides và trước khi lưu.
function splitBlankLinesInBlock(block) {
    if (!block || !block.isConnected) return false;
    const contentDiv = block.querySelector('.lyrics-slide-content');
    if (!contentDiv) return false;
    const parts = contentDiv.innerText.replace(/\r/g, '').split(/\n[ \t]*\n/).map((x) => x.trim()).filter(Boolean);
    if (parts.length < 2) return false;
    seSyncBlockRich(block);
    const rich = block._rich || seEmptyParts();
    const segs = seSegmentOffsets(block._txt);
    const canSplitRich = segs.length === parts.length;   // lệch (không nên xảy ra) thì bỏ định dạng thay vì chia sai
    const container = document.getElementById('lyrics-editor-container');
    const at = Array.from(container.children).indexOf(block);
    contentDiv.innerText = parts[0];
    block._rich = canSplitRich ? RichModel.sliceParts(rich, segs[0].s, segs[0].e) : seEmptyParts();
    block._txt = seBlockText(block);
    for (let i = 1; i < parts.length; i++) addSlideToEditor(parts[i], at + i, false, canSplitRich ? RichModel.sliceParts(rich, segs[i].s, segs[i].e) : null);
    reindexSlides();
    return true;
}
function normalizeEditorBlocks() {
    Array.from(document.querySelectorAll('#lyrics-editor-container .lyrics-slide-block')).forEach(splitBlankLinesInBlock);
}

async function saveSong(shouldClose = true) {
    console.log('Attempting to save song...');
    const title = document.getElementById('song-title').value;
    normalizeEditorBlocks();
    const lyrics = getLyricsFromEditor();
    if (!title) { alert('Vui lòng nhập tiêu đề bài hát!'); return; }
    // Định dạng giàu: ghép lại từ các thẻ; chữ ghép phải trùng tuyệt đối với lyrics (lệch thì bỏ định dạng, không bao giờ lưu sai)
    let richOut = null;
    if (!seBibleMode) {
        const comp = RichModel.composeSong(seCollectBlocks());
        if (comp.lyrics === lyrics) richOut = comp.rich;
    }

    try {
        const isBible = (currentEditingSong && currentEditingSong.type === 'bible');
        const songData = {
            ...(currentEditingSong || {}),
            id: currentEditingSong ? currentEditingSong.id : null,
            title,
            lyrics,
            type: isBible ? 'bible' : 'song',
            style: { ...editorStyle }
        };
        if (richOut) songData.rich = richOut; else delete songData.rich;   // (songData kế thừa rich cũ từ currentEditingSong)
        const payloadFingerprint = JSON.stringify({
            id: songData.id || null,
            title: songData.title,
            lyrics: songData.lyrics,
            type: songData.type,
            style: songData.style || {},
            rich: richOut || null
        });
        if (shouldClose && songEditorLastSavedFingerprint && payloadFingerprint === songEditorLastSavedFingerprint) {
            closeSongEditor();
            return;
        }
        console.log('Sending save request:', songData);
        const response = await window.electronAPI.saveSong(songData);
        console.log('Save response:', response.success ? 'Success' : 'Failed');

        if (response.success) {
            const updatedList = response.list;
            const savedItem = response.item;
            const previousScheduleId = currentEditingSong && currentEditingSong.scheduleId ? currentEditingSong.scheduleId : null;
            // Lấy bài vừa lưu (thường là bài có ID mới hoặc vừa update)
            // Lưu ý: ipcRenderer.invoke('save-song') trả về toàn bộ list, 
            // nhưng songData mang ID thật sau khi lưu.
            const isBible = (songData.type === 'bible');

            if (isBible) {
                await loadLibrary();
                if (currentLibraryTab === 'bible') renderLibrary();
            } else {
                songLibrary = updatedList;   // renderLibrary() chạy 1 lần ở cuối (trước đây dựng lại cả bảng thư viện 2 lần)
            }

            // 1. Tự động cập nhật tất cả các mục trong Schedule
            // Ưu tiên khớp theo scheduleId (nếu đang sửa trực tiếp mục trong schedule)
            // Sau đó khớp theo id (cập nhật mọi bản sao của bài hát này)
            let foundAny = false;
            schedule.forEach(item => {
                const matchScheduleId = currentEditingSong && currentEditingSong.scheduleId && item.scheduleId === currentEditingSong.scheduleId;
                const matchId = songData.id && item.id === songData.id;

                if (matchScheduleId || matchId) {
                    item.title = title;
                    item.lyrics = lyrics;
                    if (richOut) item.rich = richOut; else delete item.rich;
                    item.style = { ...editorStyle };
                    if (!item.id && songData.id) item.id = songData.id; // Gán ID mới nếu trước đó là XML Bible
                    foundAny = true;
                }
            });

            if (foundAny) renderSchedule();

            const currentId = savedItem.id;

            // 2. Nếu bài hát này đang ở Preview, nạp lại Preview
            const editingScheduleId = currentEditingSong && currentEditingSong.scheduleId;
            if (currentId && currentScheduleIndex >= 0 && schedule[currentScheduleIndex] &&
                (schedule[currentScheduleIndex].id === currentId || (editingScheduleId && schedule[currentScheduleIndex].scheduleId === editingScheduleId))) {
                loadToPreview(schedule[currentScheduleIndex]);
            }

            // 3. Nếu bài hát này đang ở Live, nạp lại Live
            if (currentId && currentLiveScheduleIndex >= 0 && schedule[currentLiveScheduleIndex] &&
                (schedule[currentLiveScheduleIndex].id === currentId || (editingScheduleId && schedule[currentLiveScheduleIndex].scheduleId === editingScheduleId))) {

                // Cập nhật slides hiện tại của Live
                const lyricsRaw = lyrics || "";
                const liveRich = richOut ? RichModel.sanitizeRich(richOut, lyricsRaw) : null;
                liveSlides = lyricsRaw.split(/\n\s*\n/).filter(s => s.trim() !== "").map((s, i) => {
                    const parsed = stripLabel(s.trim());
                    return { content: parsed.content, label: parsed.label, isBible: songData.type === 'bible', rich: liveRich && liveRich.slides[i] ? liveRich.slides[i] : null };
                });

                // Đồng bộ style live
                currentLiveStyle = { ...editorStyle };

                // Cập nhật slide hiện tại đang hiển thị
                if (currentLiveIndex >= 0 && currentLiveIndex < liveSlides.length) {
                    goLiveSlide(currentLiveIndex);
                } else {
                    renderLiveSlides();
                }
            }

            if (currentLibraryTab === 'songs') renderLibrary();
            currentEditingSong = previousScheduleId ? { ...savedItem, scheduleId: previousScheduleId } : savedItem;
            songEditorLastSavedFingerprint = JSON.stringify({
                id: savedItem && savedItem.id ? savedItem.id : null,
                title: title,
                lyrics: lyrics,
                type: songData.type,
                style: { ...editorStyle },
                rich: richOut || null
            });
            if (shouldClose) closeSongEditor();
        }
    } catch (error) {
        console.error('Failed to save song:', error);
        alert('Failed to save song: ' + error.message);
    }
}

function closeSongEditor() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    seToggleHelp(false);
    try { ColorPicker.close(); ColorDialog.close(); } catch (e) { /* bỏ qua */ }
    seHistClear(); seActive = null; seCurBlock = null;
    { const pv = document.getElementById('editor-preview-text'); if (pv) RichRender.clear(pv); }
    seResetSlidesView();
    document.getElementById('song-editor-modal').style.display = 'none';
    document.getElementById('lyrics-editor-container').innerHTML = '';
    // Video nền xem trước (autoplay + loop) vẫn giải mã ngầm sau khi ẩn hộp nếu không giải phóng → ăn CPU, góp phần gây lag.
    clearEditorBackgroundPreview();
    edBgSig = null; edSyncSig = null;
    const pushedOut = edSyncedOut; edSyncedOut = false;
    currentEditingSong = null;
    songEditorLastSavedFingerprint = null;
    // Cancel: kiểu chữ chưa lưu đã được đẩy sang Preview/Live lúc sửa → nạp lại từ bản ĐÃ LƯU của Schedule
    // (sau Apply/OK thì Schedule đã mang kiểu chữ mới nên đây là thao tác vô hại).
    if (pushedOut) { try { refreshPreviewAfterScheduleTemplateApply(); } catch (e) { console.warn('[Editor] khôi phục Preview/Live sau khi đóng:', e); } }
}

let _filterTimer = null;
function filterLibrary() {
    clearTimeout(_filterTimer);
    _filterTimer = setTimeout(renderLibrary, 150);
}

// --- Schedule Logic ---
function addToSchedule(song) {
    // Ưu tiên background đã lưu trong style của bài hát
    let bg = (song.style && song.style.background) || song.lastBackground || null;
    if (bg) {
        bg = normalizeSlideBackground(bg);
    }

    const contentType = song.type === 'bible' ? 'bible' : 'song';
    schedule.push({
        ...song,
        scheduleId: Date.now(),
        background: bg,
        sourceStyle: song.style ? normalizeSlideStyle(song.style, {}, contentType) : null,
        appliedTemplateId: null,
        appliedTemplateName: null
    });
    renderSchedule();
}

// ===================== YouTube trên Screen Live =====================
// Mô hình: mục Schedule {type:'youtube', ytId, title, ytMode, isMediaOnly:true}. Iframe youtube-nocookie nằm ở
// live.html (chế độ video) và ở khung Screen Monitor (xem trước + nguồn tiếng của chế độ nhạc, có sandbox);
// CSP của cả hai cửa sổ chỉ mở frame-src đúng origin đó. Lệnh tới Screen Live đi qua main (IPC có allowlist).
let ytLive = null;   // { id, title, state, cur, dur, muted, err }
const YT_ERR_TEXT = { 2: 'Link/ID video không hợp lệ', 5: 'Trình phát gặp lỗi', 100: 'Video không còn tồn tại hoặc là riêng tư', 101: 'Chủ video không cho phép nhúng', 150: 'Chủ video không cho phép nhúng', 153: 'YouTube từ chối nhúng (thiếu Referer)' };
function isYoutubeItem(it) { return !!(it && it.type === 'youtube' && window.YouTubeUtil && YouTubeUtil.isValidId(it.ytId)); }
function ytFmt(sec) { sec = Math.max(0, Math.floor(Number(sec) || 0)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

async function addYoutubeToSchedule() {
    const raw = await askPrompt('Dán link video YouTube (cần Internet khi chiếu):', '');
    if (raw == null || !String(raw).trim()) return;
    let r = null;
    try { r = await window.electronAPI.youtubeResolve(String(raw)); } catch (e) { r = null; }
    if (!r || !r.ok) {
        alert(r && r.error === 'not-embeddable' ? 'Video này riêng tư, không tồn tại hoặc chủ video không cho phép nhúng.' : 'Link YouTube không hợp lệ.');
        return;
    }
    const saved = ytDownloads.items.find((x) => x.id === r.id);
    schedule.push({ id: null, title: r.title || (saved && saved.title) || ('YouTube ' + r.id), lyrics: '', scheduleId: Date.now() + Math.random(), type: 'youtube', ytId: r.id, ytMode: 'video', isMediaOnly: true, background: null });
    renderSchedule();
    if (!r.online && !saved) alert('Không lấy được tên video (đang offline?). Đã thêm với tên mặc định.');
}

// Chiếu mục YouTube (CHỈ gọi từ nút GO LIVE ở Screen Monitor, hoặc khi đổi chế độ lúc đang chiếu).
//  - Phát video: iframe ở Screen Live (mốc bắt đầu = vị trí đã kéo ở Screen Monitor), tắt xem trước.
//  - Chỉ phát nhạc: Screen Live KHÔNG tải video, chỉ hiện TÊN VIDEO trên nền đen (đổi nền được bằng kéo-thả media
//    vào khung Live); tiếng phát từ trình phát ở khung Screen Monitor (chạy ngay trên máy → ra loa/đường dây âm thanh).
async function startYoutubeLive(index, startSec) {
    const item = schedule[index];
    if (!isYoutubeItem(item)) return;
    if (!isLiveWindowOpen) { alert('Hãy bật Screen Live (màn chiếu) trước khi chiếu video YouTube.'); return; }
    const mode = item.ytMode === 'audio' ? 'audio' : 'video';
    const sameSession = !!(ytPrev && ytPrev.active && ytPrev.scheduleId === item.scheduleId);
    // mốc bắt đầu: mặc định lấy đúng vị trí đã kéo tới ở Screen Monitor (nếu đang xem trước chính video này)
    if (startSec === undefined) startSec = sameSession ? Math.floor(ytPrev.cur) : 0;
    startSec = Math.max(0, Math.floor(Number(startSec) || 0));
    stopPptxLive();
    currentLiveScheduleIndex = index;
    liveSlides = []; currentLiveIndex = -1; currentLiveSlideIndex = -1; renderLiveSlides();   // bỏ thẻ slide cũ (tránh bấm nhầm bật lại bài trước)
    if (mode === 'video') {
        ytAudioRelease();      // đang phát nhạc từ Screen Monitor → dừng (chỉ phát ở MỘT nơi)
        ytpDestroyFrame();     // tắt xem trước để không có 2 luồng âm thanh
        sendToLiveWindow({ text: '' });   // dọn chữ cũ (nếu trước đó là chế độ nhạc có hiện tên video)
        ytLive = { id: item.ytId, title: item.title, state: -1, cur: startSec, dur: 0, muted: false, err: 0, mode: 'video' };
        updateMediaMonitorOutput('▶ ' + item.title);
        renderYtBar(); renderSchedule();
        await window.electronAPI.liveSendYoutube({ action: 'load', id: item.ytId, start: startSec });
    } else {
        if (ytPrev && ytPrev.audioLive && ytPrev.scheduleId !== item.scheduleId) ytAudioRelease();   // nhạc khác đang phát → thay
        await window.electronAPI.liveSendYoutube({ action: 'stop' });   // Screen Live không giữ video nào
        if (!sameSession) {
            showYtStage(item);
            if (!ytPrev || ytPrev.scheduleId !== item.scheduleId) return;
            ytPrev.muted = false;           // nguồn âm thanh thật: phải có tiếng
            ytpStartPreview(startSec);
        } else {
            ytPrev.parked = false;
            ytPrev.muted = false; ytpPost('unMute');
            if (!(ytPrev.state === 1 || ytPrev.state === 3)) ytpPost('playVideo');   // đang tạm dừng ở mốc đã chọn → phát tiếp
        }
        ytPrev.audioLive = true;
        ytLive = { id: item.ytId, title: item.title, state: ytPrev.state, cur: ytPrev.cur || startSec, dur: ytPrev.dur, muted: false, err: 0, mode: 'audio' };
        showYtTitleOnLive(item.title);
        updateMediaMonitorOutput(item.title);
        renderYtBar(); renderSchedule();
    }
}

// Screen Live ở chế độ nhạc: tên video, nền đen, font theo style hiện hành (không chạy qua prepareLivePayload để
// không cắt mất "[Official Video]" như xoá hợp âm). Muốn đổi nền: kéo media thả vào khung Live (handleLiveDrop).
function showYtTitleOnLive(title) {
    currentLiveBackground = null;
    try { updateMediaMonitorBackground(null); } catch (e) {}
    window.electronAPI.liveSendContent({
        text: String(title || ''), rich: null, style: normalizeSlideStyle(currentLiveStyle || {}),
        background: null, nextVerse: '', reserveNextVerse: false, media: null
    });
}

// Dừng nhạc đang phát từ khung Screen Monitor (nếu có)
function ytAudioRelease() {
    if (!ytPrev || !ytPrev.audioLive) return;
    ytPrev.audioLive = false;
    ytpDestroyFrame();
    if (ytPrev && ytPrev.parked) { ytPrev = null; renderYtp(); }
}

// Đổi chế độ khi đang chiếu: bắt đầu lại ở chế độ mới từ ĐÚNG vị trí hiện tại
function applyLiveYtMode(mode) {
    if (!ytLive || ytLive.mode === mode) return;
    const item = schedule[currentLiveScheduleIndex];
    if (!isYoutubeItem(item) || item.ytId !== ytLive.id) return;
    item.ytMode = mode;
    startYoutubeLive(currentLiveScheduleIndex, Math.floor(ytLive.cur || 0));
}

// clearText=false: nơi gọi sắp gửi nội dung mới lên Live nên khỏi gửi chữ rỗng trước
function stopYoutube(clearText) {
    if (!ytLive) return;
    const wasAudio = ytLive.mode === 'audio', wasFile = ytLive.mode === 'file';
    ytLive = null;
    try { window.electronAPI.liveSendYoutube({ action: 'stop' }); } catch (e) {}
    if (wasFile) updateMediaMonitorOutput('');   // gỡ khung video khỏi Screen Monitor
    if (wasAudio) {
        ytAudioRelease();
        if (clearText !== false) sendToLiveWindow({ text: '' });   // gỡ tên video khỏi màn chiếu
    }
    renderYtBar();
}

function renderYtBar() {
    const bar = document.getElementById('yt-bar');
    if (!bar) return;
    renderYtp();
    if (!ytLive) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    const st = document.getElementById('yt-status');
    document.getElementById('yt-title').textContent = ytLive.title;
    let txt = 'Đang tải…', err = false;
    if (ytLive.err) { txt = (YT_ERR_TEXT[ytLive.err] || 'Không phát được') + ' (mã ' + ytLive.err + ')'; err = true; }
    else if (ytLive.state === 1) txt = 'Đang phát';
    else if (ytLive.state === 2) txt = 'Tạm dừng';
    else if (ytLive.state === 3) txt = 'Đang đệm…';
    else if (ytLive.state === 0) txt = 'Đã phát xong';
    st.textContent = txt; st.classList.toggle('err', err);
    const playing = ytLive.state === 1 || ytLive.state === 3;
    document.querySelector('#yt-toggle .material-symbols-outlined').textContent = playing ? 'pause' : 'play_arrow';
    document.querySelector('#yt-mute .material-symbols-outlined').textContent = ytLive.muted ? 'volume_off' : 'volume_up';
    document.querySelector('#yt-mode .material-symbols-outlined').textContent = ytLive.mode === 'audio' ? 'music_note' : 'videocam';
    document.getElementById('yt-mode').classList.toggle('hidden', ytLive.mode === 'file');
    document.querySelector('#yt-bar .yt-ic').textContent = ytLive.mode === 'file' ? 'movie' : 'smart_display';
    const vol = document.getElementById('yt-vol');
    if (!vol._drag) vol.value = String(ytLive.vol == null ? 100 : ytLive.vol);
    document.getElementById('yt-mode').classList.toggle('on', ytLive.mode === 'audio');
    const seek = document.getElementById('yt-seek');
    seek.max = String(Math.max(0, Math.floor(ytLive.dur))); if (!seek._drag) seek.value = String(Math.floor(ytLive.cur));
    document.getElementById('yt-time').textContent = ytFmt(ytLive.cur) + ' / ' + ytFmt(ytLive.dur);
}

// ---- Xem trước ở Screen Monitor ----
// Trình phát CỤC BỘ trong cửa sổ điều khiển để operator kiểm tra quảng cáo / chọn mốc bắt đầu TRƯỚC khi chiếu.
// Iframe bị sandbox (không popup, không điều hướng cửa sổ chính, không form), chỉ trỏ tới youtube-nocookie.com.
// Nút "Bỏ qua quảng cáo" là của YouTube bên trong khung: người vận hành tự bấm (app không tự bấm/chặn quảng cáo).
let ytPrev = null;   // { id, title, scheduleId, active, frame, timer, state, cur, dur, muted, err }
const YTP_ORIGIN = YouTubeUtil.EMBED_ORIGIN;
function ytpPost(func, args) {
    if (ytPrev && ytPrev.local) { ytPrev.local.command(func, args); return; }
    if (ytPrev && ytPrev.frame && ytPrev.frame.contentWindow) {
        ytPrev.frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), YTP_ORIGIN);
    }
}
function ytpDestroyFrame() {
    if (!ytPrev) return;
    clearInterval(ytPrev.timer); ytPrev.timer = 0;
    if (ytPrev.local) { ytPrev.local.destroy(); ytPrev.local = null; ytPrev.frame = null; }
    if (ytPrev.frame) { try { ytPrev.frame.src = 'about:blank'; } catch (e) {} ytPrev.frame.remove(); ytPrev.frame = null; }
    const oldCur = document.getElementById('ytp-curtain'); if (oldCur) oldCur.remove();
    ytPrev.active = false; ytPrev.state = -1; ytPrev.err = 0;
    renderYtp();
}
// Nhắc dùng nút GO LIVE ở Screen Monitor (các đường chiếu cũ không chiếu YouTube nữa)
function ytHintUseMonitor() {
    const panel = document.getElementById('screen-monitor-panel');
    if (!panel || !panel.classList.contains('yt-mode')) {
        alert('Đang phát nhạc từ Screen Monitor. Bấm ■ ở thanh Live để dừng nhạc trước khi chọn video YouTube khác.');
        return;
    }
    const bar = document.getElementById('ytp-bar');
    bar.classList.remove('flash'); void bar.offsetWidth; bar.classList.add('flash');
    clearTimeout(ytHintUseMonitor._t); ytHintUseMonitor._t = setTimeout(() => bar.classList.remove('flash'), 1800);
}
// Lệnh từ thanh Live: chế độ nhạc → điều khiển trình phát ở Screen Monitor; chế độ video → qua main tới Screen Live
function ytLiveCmd(m) {
    if (ytLive && ytLive.mode === 'audio') {
        switch (m.action) {
            case 'play': ytpPost('playVideo'); break;
            case 'pause': ytpPost('pauseVideo'); break;
            case 'mute': ytpPost('mute'); if (ytPrev) ytPrev.muted = true; break;
            case 'unmute': ytpPost('unMute'); if (ytPrev) ytPrev.muted = false; break;
            case 'seek': ytpPost('seekTo', [Number(m.sec) || 0, true]); break;
        }
    } else {
        window.electronAPI.liveSendYoutube(m);
    }
}
function showYtStage(item) {
    if (ytPrev && ytPrev.scheduleId === item.scheduleId && ytPrev.id === item.ytId) { ytPrev.parked = false; renderYtp(); return; }   // gọi lại cho cùng mục: giữ nguyên
    if (ytPrev && ytPrev.audioLive) { ytPrev.parked = true; renderYtp(); return; }   // nhạc đang phát từ Screen Monitor: chọn mục khác KHÔNG được làm tắt nhạc
    ytpDestroyFrame();
    ytPrev = { capOff: false, id: item.ytId, title: item.title, scheduleId: item.scheduleId, active: false, frame: null, timer: 0, state: -1, cur: 0, dur: 0, muted: true, err: 0 };
    renderYtp();
}
function showFileStage(item, url) {
    if (ytPrev && ytPrev.file && ytPrev.scheduleId === item.scheduleId) { ytPrev.parked = false; renderYtp(); return; }
    if (ytPrev && ytPrev.audioLive) { ytPrev.parked = true; renderYtp(); return; }
    ytpDestroyFrame();
    ytPrev = { file: true, url, capOff: true, id: 'file:' + item.scheduleId, title: item.title, scheduleId: item.scheduleId, active: false, frame: null, timer: 0, state: -1, cur: 0, dur: 0, muted: true, err: 0 };
    renderYtp();
}
function hideYtStage() {
    if (!ytPrev) return;
    if (ytPrev.audioLive) { ytPrev.parked = true; renderYtp(); return; }   // nhạc vẫn phát ngầm (khung nằm ngoài màn hình)
    ytpDestroyFrame();
    ytPrev = null;
    renderYtp();
}
function ytpStartPreview(startSec) {
    if (!ytPrev) return;
    startSec = Math.max(0, Math.floor(Number(startSec) || 0));
    ytpDestroyFrame();
    const localUrl = ytPrev.file ? ytPrev.url : ytLocalUrl(ytPrev.id);
    if (localUrl && ytpStartLocal(localUrl, startSec)) return;
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
    f.setAttribute('allow', 'autoplay; encrypted-media; fullscreen');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    f.src = YouTubeUtil.embedUrl(ytPrev.id, { controls: 1, mute: ytPrev.muted ? 1 : 0, start: startSec });
    const listen = () => { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YTP_ORIGIN); } catch (e) {} };
    f.addEventListener('load', listen);
    const wrap = document.getElementById('ytp-frame-wrap');
    wrap.classList.remove('interactive'); document.getElementById('ytp-click').classList.remove('on');
    wrap.appendChild(f);
    const cur = document.createElement('div'); cur.id = 'ytp-curtain'; cur.className = 'on'; wrap.appendChild(cur);   // rèm đen như Screen Live: chỉ trong suốt khi đang phát/đệm
    ytPrev.capOff = false; ytPrev.frame = f; ytPrev.active = true; ytPrev.cur = startSec; ytPrev.dur = 0; ytPrev.state = -1; ytPrev.err = 0;
    let tries = 0;
    ytPrev.timer = setInterval(() => { if (!ytPrev || !ytPrev.frame || ++tries > 20) { if (ytPrev) { clearInterval(ytPrev.timer); ytPrev.timer = 0; } return; } listen(); }, 500);
    renderYtp();
}
// Video đã tải: xem trước (và phát nhạc) bằng file trên máy, không cần mạng.
function ytpStartLocal(url, startSec) {
    const entry = ytPrev;
    const player = createLocalPlayer(url, {
        start: startSec, muted: entry.muted,
        onState: (state, cur, dur, err) => {
            if (ytPrev !== entry || entry.local !== player) return;
            entry.state = state; entry.err = err;
            if (dur > 0) entry.dur = dur;
            const seek = document.getElementById('ytp-seek');
            if (!seek._drag && (cur > 0 || state === 0)) entry.cur = cur;
            ytpAfterUpdate();
        }
    });
    if (!player) return false;
    const wrap = document.getElementById('ytp-frame-wrap');
    wrap.classList.remove('interactive'); document.getElementById('ytp-click').classList.remove('on');
    wrap.appendChild(player.el);
    const curtain = document.createElement('div'); curtain.id = 'ytp-curtain'; curtain.className = 'on'; wrap.appendChild(curtain);
    entry.local = player; entry.frame = player.el; entry.active = true; entry.cur = startSec; entry.dur = 0; entry.state = -1; entry.err = 0;
    renderYtp();
    return true;
}

// ---- Tải video về máy + tab YTB ----
let ytDownloads = { supported: false, toolsReady: false, job: null, items: [] };
function ytLocalUrl(id) { const hit = ytDownloads.items.find((x) => x.id === id); return hit ? hit.url : null; }

async function refreshYtDownloads() {
    try { ytDownloads = await window.electronAPI.youtubeDownloads(); } catch (e) { return; }
    renderYtb(); renderYtp();
}

function ytDownloadLabel(job) {
    const what = job.stage === 'video' ? 'Đang tải video' : 'Đang tải công cụ';
    return what + '… ' + job.percent + '%';
}

function renderYtDownloadButton() {
    const btn = document.getElementById('ytp-download');
    if (!btn) return;
    btn.classList.toggle('hidden', !ytDownloads.supported || !ytPrev || !!ytPrev.file);
    if (!ytPrev || ytPrev.file) return;
    const job = ytDownloads.job;
    const mine = !!(job && job.id === ytPrev.id);
    const done = !!ytLocalUrl(ytPrev.id);
    document.getElementById('ytp-download-label').textContent = mine ? ytDownloadLabel(job) : (done ? 'Đã tải về máy' : 'Tải về máy');
    btn.disabled = done || !!(job && !mine);
    btn.title = mine ? 'Bấm để huỷ tải' : (done ? 'Video này đã có trên máy, chiếu không cần mạng' : 'Tải video này về để chiếu khi không có mạng');
}

async function downloadYoutube(id, title) {
    let installTools = false;
    if (!ytDownloads.toolsReady) {
        const ok = await askConfirm('Để tải video về máy, app cần tải 3 công cụ miễn phí: yt-dlp, ffmpeg (từ GitHub) và Node.js (từ nodejs.org), khoảng 320 MB, chỉ tải một lần.\n\nChỉ tải video bạn được phép sử dụng: Điều khoản YouTube cấm tải khi chưa được phép.', { okText: 'Tải công cụ và video' });
        if (!ok) return;
        installTools = true;
    }
    let r = null;
    try { r = await window.electronAPI.youtubeDownload({ id, title, installTools }); } catch (e) { r = { ok: false, error: e.message }; }
    await refreshYtDownloads();
    if (r && !r.ok && !r.cancelled) {
        alert(r.error === 'busy' ? 'Đang tải video khác, hãy đợi xong rồi thử lại.' : 'Không tải được video: ' + r.error + '\n\nNếu lỗi lặp lại, mở tab YTB và bấm “Cập nhật công cụ”.');
    }
}

function addDownloadedToSchedule(item) {
    schedule.push({ id: null, title: item.title, lyrics: '', scheduleId: Date.now() + Math.random(), type: 'youtube', ytId: item.id, ytMode: 'video', isMediaOnly: true, background: null });
    renderSchedule();
}

function renderYtb() {
    const tab = document.getElementById('media-tab-ytb');
    const list = document.getElementById('ytb-list');
    if (!tab || !list) return;
    tab.classList.toggle('hidden', !ytDownloads.supported);
    document.getElementById('ytb-update').disabled = !ytDownloads.toolsReady || !!ytDownloads.job;
    const job = ytDownloads.job;
    document.getElementById('ytb-note').textContent = job ? ytDownloadLabel(job) : '';
    list.textContent = '';
    if (!ytDownloads.items.length) {
        const empty = document.createElement('p');
        empty.className = 'text-[10px] italic text-slate-400 text-center py-4';
        empty.textContent = 'Chưa có video nào. Dán link YouTube rồi bấm “Tải về máy” ở Screen Monitor.';
        list.appendChild(empty);
        return;
    }
    ytDownloads.items.forEach((item) => {
        const row = document.createElement('div'); row.className = 'ytb-row';
        const name = document.createElement('span'); name.className = 'ytb-name'; name.textContent = item.title; name.title = item.title;
        name.setAttribute('data-no-i18n', '');   // tên video: không dịch
        const size = document.createElement('span'); size.className = 'ytb-size'; size.textContent = (item.size / 1048576).toFixed(1) + ' MB';
        const add = document.createElement('button'); add.type = 'button'; add.className = 'ytb-btn'; add.textContent = '+ Schedule'; add.title = 'Thêm vào Schedule';
        add.addEventListener('click', () => addDownloadedToSchedule(item));
        const del = document.createElement('button'); del.type = 'button'; del.className = 'ytb-btn'; del.textContent = 'Xoá';
        del.addEventListener('click', async () => {
            if (ytLive && ytLive.id === item.id) { alert('Video đang chiếu. Hãy dừng chiếu trước khi xoá.'); return; }
            if (!(await askConfirm('Xoá video đã tải khỏi máy?\n' + item.title, { danger: true, okText: 'Xoá' }))) return;
            if (ytPrev && ytPrev.id === item.id) ytpDestroyFrame();
            await window.electronAPI.youtubeDownloadRemove(item.id);
            await refreshYtDownloads();
        });
        row.addEventListener('dblclick', () => addDownloadedToSchedule(item));
        row.append(name, size, add, del);
        list.appendChild(row);
    });
}

function showMediaTab(tab) {
    const ytb = tab === 'ytb';
    document.getElementById('ytb-library').classList.toggle('hidden', !ytb);
    document.getElementById('media-library-container').classList.toggle('hidden', ytb);
    document.getElementById('media-tab-ytb').setAttribute('aria-selected', String(ytb));
    document.getElementById('media-tab-media').setAttribute('aria-selected', String(!ytb));
}

function initYoutubeDownloadUi() {
    const $ = (id) => document.getElementById(id);
    if (!$('media-tab-ytb') || !window.electronAPI.youtubeDownloads) return;
    $('media-tab-media').addEventListener('click', () => showMediaTab('media'));
    $('media-tab-ytb').addEventListener('click', () => { showMediaTab('ytb'); refreshYtDownloads(); });
    $('ytp-download').addEventListener('click', () => {
        if (!ytPrev) return;
        if (ytDownloads.job && ytDownloads.job.id === ytPrev.id) { window.electronAPI.youtubeDownloadCancel(); return; }
        downloadYoutube(ytPrev.id, ytPrev.title);
    });
    $('ytb-update').addEventListener('click', async () => {
        const r = await window.electronAPI.youtubeDownload({ updateTools: true });
        await refreshYtDownloads();
        if (r && !r.ok && !r.cancelled) alert('Không cập nhật được công cụ: ' + r.error);
    });
    window.electronAPI.onYoutubeDownloadProgress((_e, job) => {
        ytDownloads.job = job;
        renderYtDownloadButton();
        $('ytb-note').textContent = job ? ytDownloadLabel(job) : '';
        $('ytb-update').disabled = !ytDownloads.toolsReady || !!job;
    });
    refreshYtDownloads();
}

function renderYtp() {
    renderYtDownloadButton();
    const curt = document.getElementById('ytp-curtain');
    if (curt) curt.classList.toggle('on', !ytPrev || ytPrev.err > 0 || !(ytPrev.state === 1 || ytPrev.state === 3));
    const panel = document.getElementById('screen-monitor-panel');
    const stage = document.getElementById('ytp-stage');
    if (!panel || !stage) return;
    if (!ytPrev) { panel.classList.remove('yt-mode'); stage.classList.remove('offscreen'); stage.classList.add('hidden'); return; }
    if (ytPrev.parked) { panel.classList.remove('yt-mode'); stage.classList.remove('hidden'); stage.classList.add('offscreen'); return; }   // nhạc phát ngầm: khung ra ngoài màn hình nhưng KHÔNG bị gỡ
    stage.classList.remove('offscreen');
    panel.classList.add('yt-mode'); stage.classList.remove('hidden');
    panel.classList.toggle('yt-file', !!ytPrev.file);   // video file: ẩn các nút chỉ dành cho YouTube
    const $ = (id) => document.getElementById(id);
    const isLiveNow = !!(ytLive && ytLive.id === ytPrev.id);
    $('ytp-poster').classList.toggle('hidden', ytPrev.active);
    $('ytp-frame-wrap').classList.toggle('hidden', !ytPrev.active);
    $('ytp-ctrls').classList.toggle('hidden', !ytPrev.active);
    $('ytp-ptitle').textContent = ytPrev.title;
    $('ytp-livenote').classList.toggle('hidden', !isLiveNow);
    $('ytp-poster').classList.toggle('is-live', isLiveNow);
    const st = $('ytp-status');
    let txt = 'Đang tải…', err = false;
    if (ytPrev.err) { txt = (YT_ERR_TEXT[ytPrev.err] || 'Không phát được') + ' (mã ' + ytPrev.err + ')'; err = true; }
    else if (ytPrev.state === 1) txt = 'Đang phát';
    else if (ytPrev.state === 2) txt = 'Tạm dừng';
    else if (ytPrev.state === 3) txt = 'Đang đệm…';
    else if (ytPrev.state === 0) txt = 'Đã phát xong';
    st.textContent = txt; st.classList.toggle('err', err);
    const playing = ytPrev.state === 1 || ytPrev.state === 3;
    $('ytp-toggle').querySelector('.material-symbols-outlined').textContent = playing ? 'pause' : 'play_arrow';
    $('ytp-mute').querySelector('.material-symbols-outlined').textContent = ytPrev.muted ? 'volume_off' : 'volume_up';
    const seek = $('ytp-seek');
    seek.max = String(Math.max(0, Math.floor(ytPrev.dur)));
    if (!seek._drag) seek.value = String(Math.floor(ytPrev.cur));
    $('ytp-time').textContent = ytFmt(ytPrev.cur) + ' / ' + ytFmt(ytPrev.dur);
    $('ytp-golive-label').textContent = 'GO LIVE · ' + ytFmt(ytPrev.active ? ytPrev.cur : 0);
    const mIt = schedule.find(it => it && it.scheduleId === ytPrev.scheduleId);
    const audio = !!(mIt && mIt.ytMode === 'audio');
    $('ytp-mode-audio').classList.toggle('on', audio); $('ytp-mode-video').classList.toggle('on', !audio);
}
function ytpAfterUpdate() {
    if (ytLive && ytLive.mode === 'audio' && ytPrev && ytPrev.audioLive) {
        ytLive.state = ytPrev.state; ytLive.cur = ytPrev.cur; ytLive.dur = ytPrev.dur; ytLive.err = ytPrev.err; ytLive.muted = ytPrev.muted;
        renderYtBar();   // đã gọi renderYtp
    } else renderYtp();
}
function initYoutubePreviewUi() {
    const $ = (id) => document.getElementById(id);
    if (!$('ytp-stage')) return;
    $('ytp-play').addEventListener('click', () => ytpStartPreview());
    $('ytp-toggle').addEventListener('click', () => {
        if (!ytPrev || !ytPrev.active) return;
        const playing = ytPrev.state === 1 || ytPrev.state === 3;
        if (ytPrev.state === 0) ytpPost('seekTo', [0, true]);
        ytpPost(playing ? 'pauseVideo' : 'playVideo');
        ytPrev.state = playing ? 2 : 1; renderYtp();
    });
    $('ytp-back').addEventListener('click', () => { if (ytPrev && ytPrev.active) ytpPost('seekTo', [Math.max(0, ytPrev.cur - 10), true]); });
    $('ytp-fwd').addEventListener('click', () => { if (ytPrev && ytPrev.active) ytpPost('seekTo', [ytPrev.cur + 10, true]); });
    $('ytp-mute').addEventListener('click', () => {
        if (!ytPrev) return;
        ytPrev.muted = !ytPrev.muted;
        ytpPost(ytPrev.muted ? 'mute' : 'unMute'); ytpAfterUpdate();
    });
    $('ytp-stop').addEventListener('click', () => { if (ytPrev && ytPrev.audioLive) stopYoutube(); else ytpDestroyFrame(); });   // đang là nguồn nhạc → dừng cả nhạc
    const setMode = (mode) => {   // lưu vào mục Schedule (theo cùng .bcsch) + áp ngay nếu video này đang chiếu
        if (!ytPrev) return;
        const it = schedule.find(x => x && x.scheduleId === ytPrev.scheduleId);
        if (ytLive && ytLive.id === ytPrev.id && ytLive.mode !== mode) { applyLiveYtMode(mode); return; }   // đang chiếu: bắt đầu lại ở chế độ mới
        if (it) it.ytMode = mode;
        renderYtp();
    };
    $('ytp-mode-video').addEventListener('click', () => setMode('video'));
    $('ytp-mode-audio').addEventListener('click', () => setMode('audio'));
    $('ytp-click').addEventListener('click', () => {
        const on = $('ytp-frame-wrap').classList.toggle('interactive');
        $('ytp-click').classList.toggle('on', on);
    });
    const seek = $('ytp-seek');
    seek.addEventListener('pointerdown', () => { seek._drag = true; });
    seek.addEventListener('input', () => { if (ytPrev) { ytPrev.cur = Number(seek.value) || 0; $('ytp-time').textContent = ytFmt(ytPrev.cur) + ' / ' + ytFmt(ytPrev.dur); $('ytp-golive-label').textContent = 'GO LIVE · ' + ytFmt(ytPrev.cur); } });   // kéo tới đâu, nút GO LIVE hiện mốc tới đó
    seek.addEventListener('change', () => { seek._drag = false; if (ytPrev && ytPrev.active) ytpPost('seekTo', [Number(seek.value) || 0, true]); });
    $('ytp-golive').addEventListener('click', () => {
        if (!ytPrev) return;
        const idx = schedule.findIndex(it => it && it.scheduleId === ytPrev.scheduleId);
        if (idx >= 0 && ytPrev.file) {
            if (currentScheduleIndex !== idx) selectScheduleItem(idx);
            goLiveFromPreview();
            return;
        }
        if (idx >= 0) startYoutubeLive(idx);   // mốc bắt đầu tự lấy từ vị trí đang xem trước
    });
    // Phản hồi từ trình phát: chỉ tin khi đúng iframe của mình + đúng origin
    window.addEventListener('message', (ev) => {
        if (!ytPrev || !ytPrev.frame || ev.source !== ytPrev.frame.contentWindow || ev.origin !== YTP_ORIGIN) return;
        let d = ev.data;
        if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
        if (!d || typeof d !== 'object') return;
        if (d.event === 'onError') { ytPrev.err = Number(d.info) || 1; ytpAfterUpdate(); return; }
        if (d.event === 'onStateChange') { ytPrev.state = Number(d.info); ytPrev.err = 0; ytpAfterUpdate(); return; }
        if (d.event === 'infoDelivery' && d.info && typeof d.info === 'object') {
            if (typeof d.info.playerState === 'number') { ytPrev.state = d.info.playerState; ytPrev.err = 0; }
            if (ytPrev.state === 1 && !ytPrev.capOff) { ytPrev.capOff = true; ytpPost('unloadModule', ['captions']); ytpPost('setOption', ['captions', 'track', {}]); }   // tắt phụ đề tự bật
            if (typeof d.info.duration === 'number' && d.info.duration > 0) ytPrev.dur = d.info.duration;
            if (typeof d.info.currentTime === 'number' && !seek._drag) ytPrev.cur = d.info.currentTime;
            ytpAfterUpdate();
        }
    });
}

function initYoutubeUi() {
    const $ = (id) => document.getElementById(id);
    if (!$('yt-bar')) return;
    $('yt-toggle').addEventListener('click', () => {
        if (!ytLive) return;
        const playing = ytLive.state === 1 || ytLive.state === 3;
        if (ytLive.state === 0) ytLiveCmd({ action: 'seek', sec: 0 });
        ytLiveCmd({ action: playing ? 'pause' : 'play' });
        ytLive.state = playing ? 2 : 1; renderYtBar();
    });
    $('yt-back').addEventListener('click', () => { if (ytLive) ytLiveCmd({ action: 'seek', sec: Math.max(0, ytLive.cur - 10) }); });
    $('yt-fwd').addEventListener('click', () => { if (ytLive) ytLiveCmd({ action: 'seek', sec: ytLive.cur + 10 }); });
    $('yt-mute').addEventListener('click', () => {
        if (!ytLive) return;
        ytLive.muted = !ytLive.muted;
        ytLiveCmd({ action: ytLive.muted ? 'mute' : 'unmute' }); renderYtBar();
    });
    const vol = $('yt-vol');
    vol.addEventListener('pointerdown', () => { vol._drag = true; });
    vol.addEventListener('pointerup', () => { vol._drag = false; });
    vol.addEventListener('input', () => {
        if (!ytLive) return;
        ytLive.vol = Number(vol.value) || 0;
        if (ytLive.mode === 'audio') ytpPost('setVolume', [ytLive.vol]); else ytLiveCmd({ action: 'volume', vol: ytLive.vol });
    });
    $('yt-stop').addEventListener('click', stopYoutube);
    $('yt-mode').addEventListener('click', () => {
        if (!ytLive) return;
        applyLiveYtMode(ytLive.mode === 'audio' ? 'video' : 'audio');
    });
    const seek = $('yt-seek');
    seek.addEventListener('pointerdown', () => { seek._drag = true; });
    seek.addEventListener('change', () => { seek._drag = false; if (ytLive) ytLiveCmd({ action: 'seek', sec: Number(seek.value) || 0 }); });
    window.electronAPI.onYoutubeState((_e, s) => {
        if (!ytLive || ytLive.mode === 'audio' || !s) return;   // chế độ nhạc: trạng thái lấy từ trình phát ở Screen Monitor, bỏ qua báo cáo muộn từ Live
        if (s.err) { ytLive.err = s.err; }
        else {
            if (s.state !== -2) { ytLive.state = s.state; ytLive.err = 0; }
            if (s.dur > 0) ytLive.dur = s.dur;
            if (s.cur > 0 || s.state === 0) ytLive.cur = s.cur;
        }
        renderYtBar();
    });
    const addBtn = $('btn-add-youtube');
    if (addBtn) addBtn.addEventListener('click', addYoutubeToSchedule);
}
initYoutubeUi();
initYoutubePreviewUi();
initYoutubeDownloadUi();

// ===================== Mục Schedule "ảnh" / "video" (chiếu file) =====================
const newScheduleId = () => Date.now() + Math.random();
function mediaUrl(name) {
    const hit = mediaLibrary.find((m) => m.name === name);
    return (hit && hit.url) || `app-media://${encodeURIComponent(name)}`;
}
function addMediaToSchedule(mediaItem) {
    addMediaToScheduleAt(mediaItem, schedule.length);
}
function insertScheduleItems(items, atIndex) {
    if (!items.length) return;
    schedule.splice(atIndex, 0, ...items);
    if (currentScheduleIndex >= atIndex) currentScheduleIndex += items.length;
    if (currentLiveScheduleIndex >= atIndex) currentLiveScheduleIndex += items.length;
    renderSchedule();
}
// File kéo từ ngoài (Explorer/Finder) vào Schedule: chép vào thư mục media rồi thêm mục.
async function addDroppedFiles(files, atIndex) {
    let saved = [];
    try { saved = await window.electronAPI.importDroppedMedia(Array.from(files))   /* mảng File: FileList không qua được contextBridge */; } catch (e) { console.error('Drop import error:', e); }
    if (!saved.length) { alert('Chỉ nhận ảnh (jpg, png), video (mp4, mov, m4v, webm) và PowerPoint (pptx, ppt, ppsx, pps).'); return; }
    await loadMedia();
    insertScheduleItems(ScheduleMedia.groupDropped(saved.map((f) => f.name), newScheduleId), Math.min(atIndex, schedule.length));
}
function addImageToSet(scheduleIndex, name) {
    const item = schedule[scheduleIndex];
    if (!item || item.type !== 'image' || item.files.length >= ScheduleMedia.MAX_FILES) return;
    item.files.push(name);
    renderSchedule();
    if (scheduleIndex === currentScheduleIndex) loadToPreview(item);
}
const isVideoSlide = (slide) => !!(slide && slide.media && slide.media.kind === 'video');
const isPptSlide = (slide) => !!(slide && slide.pptx);
const isPptShow = (slide) => isPptSlide(slide) && !!slide.pptx.anim;   // giữ hiệu ứng: PowerPoint/WPS tự trình chiếu
// Video/PowerPoint cần màn chiếu đang bật: báo và dừng TRƯỚC khi đổi trạng thái Live.
function videoBlocked(slide) {
    if (!(isVideoSlide(slide) || isPptShow(slide)) || isLiveWindowOpen) return false;
    alert(isPptShow(slide) ? 'Hãy bật Screen Live (màn chiếu) trước khi chiếu PowerPoint.' : 'Hãy bật Screen Live (màn chiếu) trước khi chiếu video.');
    return true;
}
function startFileVideo(slide) {
    const item = schedule[currentLiveScheduleIndex];
    // bắt đầu từ vị trí đang xem trước ở Screen Monitor (nếu đang xem trước đúng video này)
    const start = ytPrev && ytPrev.file && ytPrev.active && item && ytPrev.scheduleId === item.scheduleId ? Math.floor(ytPrev.cur) : 0;
    ytpDestroyFrame();
    ytLive = { id: 'file:' + (item ? item.scheduleId : ''), title: item ? item.title : slide.media.name, state: -1, cur: start, dur: 0, muted: false, err: 0, mode: 'file' };
    window.electronAPI.liveSendYoutube({ action: 'load-media', name: slide.media.name, start })
        .then((ok) => { if (!ok && ytLive && ytLive.mode === 'file') { ytLive.err = 2; renderYtBar(); } });
    if (liveTextCleared) window.electronAPI.liveSendYoutube({ action: 'hide' });
    updateMediaMonitorOutput('');
    renderYtBar();
}
// Lớp ảnh/video trên các khung ảo (Preview, Screen Monitor): ảnh vừa khung trên nền đen như màn chiếu.
function paintMediaLayer(canvasId, media) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    let layer = canvas.querySelector(':scope > .media-content-layer');
    if (!media) { if (layer) layer.remove(); return; }
    if (!layer) { layer = document.createElement('div'); layer.className = 'media-content-layer'; canvas.appendChild(layer); }
    if (layer.dataset.url === media.url) return;
    layer.dataset.url = media.url;
    layer.textContent = '';
    const el = document.createElement(media.kind === 'video' ? 'video' : 'img');
    if (media.kind === 'video') { el.muted = true; el.preload = 'metadata'; el.src = media.url + '#t=0.5'; }
    else { el.src = media.url; el.alt = 'Thiếu file: ' + media.name; }
    layer.appendChild(el);
}
function mediaThumbHtml(media, cls) {
    if (media.kind === 'video') return `<video src="${escapeHtml(media.url)}#t=0.5" class="${cls}" muted preload="metadata"></video>`;
    return `<img src="${escapeHtml(media.url)}" class="${cls}" alt="" />`;
}
function slideBodyHtml(slide) {
    if (slide.pptx && slide.pptx.opening) return '<div>Đang mở…</div>';
    if (slide.pptx) return `<div data-no-i18n>${escapeHtml(slide.pptx.title || slide.pptx.name)}</div>`;
    if (!slide.media) return escapeHtml(slide.content).replace(/\n/g, '<br/>');
    return `<div class="slide-media">${mediaThumbHtml(slide.media, 'slide-media-thumb')}<span data-no-i18n>${escapeHtml(slide.media.name)}</span></div>`;
}

// ===================== Mục Schedule PowerPoint / WPS =====================
// Mặc định mỗi slide là một hình (PowerPoint/WPS xuất ra ở nền) chiếu trên Screen Live như mục ảnh.
// Mục tích "Giữ hiệu ứng" (anim): PowerPoint/WPS vẽ trình chiếu lên TV (src/ppt/); ở đây chỉ ra lệnh.
let pptLive = null;   // { name, count, slide, click, clicks } khi đang trình chiếu (count = 0: đang mở)
const PPT_ERR_TEXT = {
    'unsupported': 'Chiếu PowerPoint chỉ chạy trên Windows.',
    'missing-file': 'Không thấy file PowerPoint trong thư mục media. Hãy thêm file lại.',
    'no-live': 'Hãy bật Screen Live (màn chiếu) trước khi chiếu PowerPoint.',
    'one-screen': 'Cần nối TV/máy chiếu và chọn chế độ "Extend" để chiếu PowerPoint.',
    'no-powerpoint': 'Máy này chưa cài Microsoft PowerPoint hoặc WPS Office (hoặc không điều khiển được).',
    'open-failed': 'Không mở được file PowerPoint này.',
    'show-failed': 'Không bắt đầu được trình chiếu.',
    'host-failed': 'Không chạy được trình điều khiển PowerPoint (PowerShell).',
    'command-failed': 'PowerPoint không nhận lệnh. Thử lại.'
};
const pptInfo = new Map();   // tên file → { count, titles, urls, pending }: hình từng slide cho Preview/Live
const pptSlides = (name, titles, count, anim) => Array.from({ length: count }, (_, i) => {
    const info = pptInfo.get(name);
    const thumb = (info && info.urls[i]) || '';
    const slide = { content: '', isBible: false, label: 'Slide ' + (i + 1),
        pptx: { name, anim: !!anim, title: titles[i] || (info && info.titles[i]) || '', thumb, pending: !!(info && info.pending && !thumb) } };
    if (!anim && thumb) slide.media = { kind: 'image', name, url: thumb };
    return slide;
});
// Slide của một bài trong Preview: đủ từng slide nếu đã biết số lượng, chưa biết thì một thẻ đại diện.
function pptPreviewSlides(name, anim) {
    const info = pptInfo.get(name);
    if (info && info.count) return pptSlides(name, info.titles, info.count, anim);
    return [{ content: '', isBible: false, label: 'PowerPoint', pptx: { name, anim: !!anim } }];
}
function pptModeBar(item) {
    const label = document.createElement('label');
    label.className = 'ppt-mode';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = !!item.anim;
    box.addEventListener('change', () => {
        box.blur();   // phím Space là "slide sau", không được gạt ô này
        item.anim = box.checked;
        currentSlides = pptPreviewSlides(item.files[0], item.anim);
        currentPreviewIndex = Math.min(currentPreviewIndex, currentSlides.length - 1);
        renderSchedule();
        renderPreview();
    });
    const text = document.createElement('span');
    text.textContent = 'Giữ hiệu ứng (mở PowerPoint/WPS)';
    label.append(box, text);
    return label;
}
// Chiếu trên Screen Live khi hình slide chưa xuất xong: báo, và xin hình (xong thì tự lên màn chiếu).
function pptImageWait(slide) {
    if (!isPptSlide(slide) || slide.pptx.anim || slide.media) return;
    showLiveNotice('Đang tạo hình slide, sẽ tự hiện khi xong.');
    loadPptThumbs(slide.pptx.name);
}
const pptThumbMedia = (slide) => (slide && slide.pptx && slide.pptx.thumb ? { kind: 'image', name: slide.pptx.name, url: slide.pptx.thumb } : null);
async function loadPptThumbs(name) {
    let r = null;
    try { r = await window.electronAPI.pptThumbs(name); } catch (e) { console.error('pptThumbs:', e); }
    if (r && r.error && PPT_ERR_TEXT[r.error]) showLiveNotice(PPT_ERR_TEXT[r.error]);
    if (!r || !r.ok) return;
    pptInfo.set(name, { count: r.count, titles: r.titles, urls: r.urls, pending: r.pending });
    refreshPptViews(name);
}
function refreshPptViews(name) {
    const shown = currentSlides[0];
    if (isPptSlide(shown) && shown.pptx.name === name) {
        currentSlides = pptPreviewSlides(name, shown.pptx.anim);
        currentPreviewIndex = Math.min(currentPreviewIndex, currentSlides.length - 1);
        renderPreview();
        updatePreviewOutput('');
    }
    if (pptLive && pptLive.name === name && liveSlides.length) {
        const info = pptInfo.get(name);
        const count = pptLive.count || (info && info.count) || 0;
        if (count) {
            liveSlides = pptSlides(name, pptLive.titles.length ? pptLive.titles : info.titles, count, true);
            currentLiveIndex = currentLiveSlideIndex = Math.max(0, Math.min(count, pptLive.slide) - 1);
            renderLiveSlides();
            updateMediaMonitorOutput('');
        }
    } else refreshPptImageLive(name);
}
// Đang chiếu bằng Screen Live: hình của slide đang chiếu vừa xuất xong thì đưa lên màn chiếu.
function refreshPptImageLive(name) {
    const first = liveSlides[0];
    const info = pptInfo.get(name);
    if (!isPptSlide(first) || first.pptx.anim || first.pptx.name !== name || !info || !info.count) return;
    const before = liveSlides[currentLiveIndex];
    const index = Math.max(0, Math.min(info.count - 1, currentLiveIndex));
    liveSlides = pptSlides(name, info.titles, info.count, false);
    currentLiveIndex = currentLiveSlideIndex = index;
    renderLiveSlides();
    const now = liveSlides[index];
    if (!now.media || ytLive || (before && before.media && before.media.url === now.media.url)) return;
    sendToLiveWindow({ text: '' });
    updateMediaMonitorOutput('');
}
let pptRefreshTimer = null;
function onPptThumbEvent(ev) {
    const info = pptInfo.get(ev.name) || { count: 0, titles: [], urls: [], pending: true };
    if (ev.ev === 'thumbs') { info.count = ev.count; info.titles = ev.titles; info.pending = true; }
    else if (ev.ev === 'thumb') info.urls[ev.index - 1] = ev.url;
    else {
        info.pending = false;
        if (!ev.ok && !ev.cancelled) showLiveNotice(ev.code === 'no-powerpoint' ? PPT_ERR_TEXT['no-powerpoint'] : 'Không tạo được hình slide. Vẫn có thể chiếu khi tích ô "Giữ hiệu ứng".');
    }
    pptInfo.set(ev.name, info);
    if (ev.ev !== 'thumb') { refreshPptViews(ev.name); return; }
    if (!pptRefreshTimer) pptRefreshTimer = setTimeout(() => { pptRefreshTimer = null; refreshPptViews(ev.name); }, 150);
}
// Ô slide kiểu tab Slides của hộp Edit Song: hình 16:9, số thứ tự và chữ đầu slide ở dưới.
function pptSlideCard(slide, index, { selected, onAir }) {
    const card = document.createElement('figure');
    card.className = 'ppt-thumb' + (selected ? ' is-selected' : '') + (onAir ? ' is-live' : '');
    card.title = slide.pptx.title || slide.label;   // ô 3 cột hẹp: chữ đầy đủ ở chú giải
    const stage = document.createElement('div');
    stage.className = 'ppt-stage';
    if (slide.pptx.thumb) {
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.decoding = 'async';
        img.src = slide.pptx.thumb;
        img.alt = slide.label;
        stage.appendChild(img);
    } else {
        const wait = document.createElement('span');
        wait.textContent = slide.pptx.pending ? 'Đang tạo hình…' : slide.label;
        stage.appendChild(wait);
    }
    const cap = document.createElement('figcaption');
    const num = document.createElement('span');
    num.className = 'ppt-num';
    num.textContent = String(index + 1);
    const title = document.createElement('span');
    title.className = 'ppt-title';
    title.dataset.noI18n = '';
    title.textContent = slide.pptx.title || slide.label;
    cap.append(num, title);
    if (onAir) {   // để ở dòng chú thích: không che nội dung slide
        const badge = document.createElement('b');
        badge.className = 'ppt-onair';
        badge.textContent = 'ON AIR';
        cap.appendChild(badge);
    }
    card.append(stage, cap);
    return card;
}
function pptCommand(action, slide) { window.electronAPI.pptCommand({ action, slide }); }
function pptMonitorText() {
    if (!pptLive.count) return '▶ PowerPoint…';
    const step = pptLive.clicks ? ` (${pptLive.click}/${pptLive.clicks})` : '';
    return `▶ PowerPoint ${pptLive.slide}/${pptLive.count}${step}`;
}
function clearPptPanel() {
    pptLive = null;
    liveSlides = []; currentLiveIndex = -1; currentLiveSlideIndex = -1;
    renderLiveSlides();
}
function stopPptxLive() {
    if (!pptLive) return;
    pptLive = null;
    pptCommand('close');
    updateMediaMonitorOutput('');
}
async function startPptxLive(name, slideNo) {
    const known = pptPreviewSlides(name, true);
    if (pptLive && pptLive.name === name) {   // đang chiếu (hoặc đang mở) đúng file này: chỉ nhảy slide, lệnh xếp hàng sau lệnh mở
        pptLive.slide = slideNo;
        liveSlides = pptLive.count ? pptSlides(name, pptLive.titles, pptLive.count, true) : known;
        currentLiveIndex = currentLiveSlideIndex = Math.min(slideNo, liveSlides.length) - 1;
        renderLiveSlides();
        pptCommand(liveTextCleared ? 'hide' : 'show');
        pptCommand('goto', slideNo);
        return;
    }
    const session = { name, count: 0, slide: slideNo, click: 0, clicks: 0, titles: [] };
    pptLive = session;
    const info = pptInfo.get(name);
    liveSlides = info && info.count ? known : [{ content: '', isBible: false, label: 'PowerPoint', pptx: { name, anim: true, title: '', opening: true } }];
    currentLiveIndex = currentLiveSlideIndex = Math.min(slideNo, liveSlides.length) - 1;
    sendToLiveWindow({ text: '' });   // dọn chữ cũ; nền đang chiếu giữ nguyên
    updateLiveOutput('');
    renderLiveSlides();
    renderSchedule();
    let r = null;
    try { r = await window.electronAPI.pptOpen({ name, slide: slideNo, hidden: liveTextCleared }); } catch (e) { console.error('pptOpen:', e); }
    if (pptLive !== session || (r && r.ok)) return;
    clearPptPanel();
    currentLiveScheduleIndex = -1;
    renderSchedule();
    updateMediaMonitorOutput('');
    alert(PPT_ERR_TEXT[r && r.error] || PPT_ERR_TEXT['host-failed']);
}
function onPptEvent(_e, ev) {
    if (!ev) return;
    if (ev.ev === 'thumbs' || ev.ev === 'thumb' || ev.ev === 'thumbs-done') { onPptThumbEvent(ev); return; }
    if (!pptLive) return;
    if (ev.ev === 'opened') {
        pptLive.count = ev.count;
        pptLive.titles = ev.titles;
        liveSlides = pptSlides(pptLive.name, ev.titles, ev.count, true);
        currentLiveIndex = currentLiveSlideIndex = Math.max(0, Math.min(ev.count, pptLive.slide) - 1);
        if (!ev.window) showLiveNotice('Không tìm được cửa sổ trình chiếu. Nếu chưa thấy trên TV, hãy kéo nó sang bằng tay.');
        else if (!ev.macrosOff) showLiveNotice('Chương trình trình chiếu không cho app tắt macro. Chỉ chiếu file bạn tin tưởng.');
    } else if (ev.ev === 'pos') {
        if (!pptLive.count) return;
        pptLive.slide = ev.slide; pptLive.click = ev.click; pptLive.clicks = ev.clicks;
        const index = Math.max(0, Math.min(pptLive.count, ev.slide) - 1);
        if (index !== currentLiveIndex) _liveShouldScroll = true;
        currentLiveIndex = currentLiveSlideIndex = index;
    } else if (ev.ev === 'closed') {
        if (ev.reason === 'command') return;   // do chính app đóng (đã xử lý lúc ra lệnh)
        clearPptPanel();                       // người dùng thoát trình chiếu (Esc, hết bài, tắt WPS)
        currentLiveScheduleIndex = -1;
        renderSchedule();
        updateMediaMonitorOutput('');
        return;
    } else if (ev.ev === 'error') {
        if (ev.code !== 'command-failed') { clearPptPanel(); currentLiveScheduleIndex = -1; renderSchedule(); updateMediaMonitorOutput(''); }
        console.warn('[PowerPoint]', ev.code, ev.detail);
        showLiveNotice(PPT_ERR_TEXT[ev.code] || PPT_ERR_TEXT['command-failed']);
        return;
    } else return;
    renderLiveSlides();
    updateMediaMonitorOutput('');
}
window.electronAPI.onPptEvent(onPptEvent);

// Nút lùi/tiến một lần bấm (hiệu ứng) cho người dùng chuột; phím: ↓ / Space / PageDown, ↑ / PageUp.
function pptStepBar() {
    const bar = document.createElement('div');
    bar.className = 'ppt-steps flex items-center gap-1';
    for (const [action, icon, label] of [['prev', 'chevron_left', 'Lùi một bước'], ['next', 'chevron_right', 'Tiến một bước']]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.ppt = action;
        btn.title = label;
        btn.setAttribute('aria-label', label);
        btn.className = 'flex-1 flex items-center justify-center rounded-md bg-indigo-600 hover:bg-indigo-700 text-white py-1';
        btn.innerHTML = `<span class="material-symbols-outlined text-base">${icon}</span>`;
        btn.addEventListener('click', () => pptCommand(action));
        bar.appendChild(btn);
    }
    const counter = document.createElement('span');   // hình slide không cho thấy đang ở bước hiệu ứng nào
    counter.className = 'ppt-counter';
    counter.textContent = `${pptLive.slide}/${pptLive.count}` + (pptLive.clicks ? ` · ${pptLive.click}/${pptLive.clicks}` : '');
    bar.insertBefore(counter, bar.lastChild);
    return bar;
}

async function addPptxToSchedule() {
    let saved = [];
    try { saved = await window.electronAPI.pptImport(); } catch (e) { console.error('pptImport:', e); }
    if (saved.length) insertScheduleItems(ScheduleMedia.groupDropped(saved.map((f) => f.name), newScheduleId), schedule.length);
}
document.getElementById('btn-add-pptx').addEventListener('click', addPptxToSchedule);
async function editPptx(item) {
    if (pptLive && pptLive.name === item.files[0]) { showLiveNotice('File này đang chiếu. Chuyển sang mục khác rồi hãy sửa.'); return; }
    let ok = false;
    try { ok = await window.electronAPI.pptEdit(item.files[0]); } catch (e) { console.error('pptEdit:', e); }
    showLiveNotice(ok ? 'Đã mở file để sửa. Lưu lại rồi bấm GO LIVE để chiếu bản mới.' : 'Không mở được file để sửa.');
}

function renderSchedule() {
    const container = document.getElementById('schedule-container');
    if (!container) return;
    container.innerHTML = '';
    if (schedule.length === 0) {
        container.innerHTML = '<p class="text-[10px] text-slate-400 p-2 text-center italic">No items in schedule.</p>';
    }
    schedule.forEach((item, index) => {
        const div = document.createElement('div');
        const isActive = index === currentScheduleIndex;
        const isLive = index === currentLiveScheduleIndex;
        div.setAttribute('data-schedule-item', index);
        div.className = `flex items-center gap-2 p-1.5 rounded-md ${isActive ? 'bg-blue-500 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'} cursor-pointer group transition-all`;

        // Build thumbnail HTML
        let thumbHtml = '';
        const bg = item.background || (item.style && item.style.background);
        if (item.type === 'youtube') {
            thumbHtml = '<div class="yt-thumb"><span class="material-symbols-outlined">smart_display</span></div>';
        } else if (item.type === 'pptx') {
            thumbHtml = '<div class="yt-thumb ppt-badge">PPT</div>';
        } else if (ScheduleMedia.isItem(item)) {
            thumbHtml = mediaThumbHtml({ kind: item.type, url: mediaUrl(item.files[0]) }, 'w-full h-full object-cover');
        } else if (bg) {
            const thumbUrl = bg.thumbnail || (bg.mediaType === 'image' ? bg.url : null);
            if (thumbUrl) {
                thumbHtml = `<img src="${escapeHtml(thumbUrl)}" class="w-full h-full object-cover" />`;
            } else if (bg.mediaType === 'video') {
                // Nếu không có thumbnail, dùng video tag tĩnh
                thumbHtml = `<video src="${escapeHtml(bg.url)}" class="w-full h-full object-cover" muted preload="metadata"></video>`;
            }
        }

        div.innerHTML = `
        <div class="w-[60px] h-[40px] bg-black rounded flex-shrink-0 overflow-hidden">${thumbHtml}</div>
        <div class="flex-1 min-w-0">
            <span class="text-[11px] font-semibold truncate block">${escapeHtml(item.title)}</span>
            ${item.type === 'image' && item.files && item.files.length > 1 ? `<span class="text-[9px] opacity-70 block">(${item.files.length} ảnh)</span>` : ''}
        </div>
        <div class="flex items-center gap-0.5">
            ${item.type === 'pptx' ? '<button type="button" class="opacity-0 group-hover:opacity-100 focus:opacity-100 flex" data-act="edit-ppt" title="Mở bằng PowerPoint/WPS để sửa"><span class="material-symbols-outlined text-sm">edit</span></button>' : ''}
            <span class="text-xs font-bold opacity-0 group-hover:opacity-100 ${isActive ? 'text-red-200' : 'text-red-500'} hover:scale-110 transition-all cursor-pointer" data-act="remove">X</span>
            ${isLive ? '<span class="text-xs text-red-400 font-bold">LIVE</span>' : ''}
            ${isActive ? '<span class="text-xs font-bold">ON</span>' : ''}
        </div>
    `;
        div.onclick = () => { selectScheduleItem(index); };
        div.querySelector('[data-act="remove"]').addEventListener('click', (e) => { e.stopPropagation(); removeFromSchedule(index); });
        const editBtn = div.querySelector('[data-act="edit-ppt"]');
        if (editBtn) editBtn.addEventListener('click', (e) => { e.stopPropagation(); editPptx(item); });
        // Menu Edit/Delete là của THƯ VIỆN: mục ảnh/video/YouTube không phải bài trong thư viện nên không mở.
        div.oncontextmenu = (e) => { e.preventDefault(); if (!item.isMediaOnly) showContextMenu(e, item, true); };

        // Drag to reorder
        div.draggable = true;
        div.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/schedule-index', index.toString());
            e.dataTransfer.effectAllowed = 'move';
            div.style.opacity = '0.4';
        });
        div.addEventListener('dragend', () => {
            div.style.opacity = '1';
            container.querySelectorAll('[data-schedule-item]').forEach(el => {
                el.classList.remove('border-t-2', 'border-b-2', 'border-blue-500');
            });
        });

        // Drop target for reorder + media drag
        div.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.dataTransfer.types.includes('text/schedule-index')) {
                e.dataTransfer.dropEffect = 'move';
                const rect = div.getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                div.classList.remove('border-t-2', 'border-b-2', 'border-blue-500', 'ring-2', 'ring-primary');
                if (e.clientY < midY) {
                    div.classList.add('border-t-2', 'border-blue-500');
                } else {
                    div.classList.add('border-b-2', 'border-blue-500');
                }
            } else {
                e.dataTransfer.dropEffect = 'copy';
                div.classList.add('ring-2', 'ring-primary');
            }
        });
        div.addEventListener('dragleave', () => {
            div.classList.remove('ring-2', 'ring-primary', 'border-t-2', 'border-b-2', 'border-blue-500');
        });
        div.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            div.classList.remove('ring-2', 'ring-primary', 'border-t-2', 'border-b-2', 'border-blue-500');

            const fromIndexStr = e.dataTransfer.getData('text/schedule-index');
            if (fromIndexStr !== '') {
                // Reorder schedule
                const fromIndex = parseInt(fromIndexStr);
                const rect = div.getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                let toIndex = e.clientY < midY ? index : index + 1;
                if (fromIndex === toIndex || fromIndex + 1 === toIndex) return;
                reorderScheduleItem(fromIndex, toIndex);
            } else if (e.dataTransfer.files && e.dataTransfer.files.length) {
                const rect = div.getBoundingClientRect();
                addDroppedFiles(e.dataTransfer.files, e.clientY < rect.top + rect.height / 2 ? index : index + 1);
            } else {
                // Media drop → show menu: add as item or set as background
                try {
                    const mediaItem = JSON.parse(e.dataTransfer.getData('application/json'));
                    showMediaDropMenu(e.clientX, e.clientY, index, mediaItem);
                } catch (err) { console.error('Drop error:', err); }
            }
        });

        container.appendChild(div);
    });

}

function reorderScheduleItem(fromIndex, toIndex) {
    const item = schedule.splice(fromIndex, 1)[0];
    if (toIndex > fromIndex) toIndex--;
    schedule.splice(toIndex, 0, item);

    // Update tracked indices
    if (currentScheduleIndex === fromIndex) currentScheduleIndex = toIndex;
    else if (fromIndex < currentScheduleIndex && toIndex >= currentScheduleIndex) currentScheduleIndex--;
    else if (fromIndex > currentScheduleIndex && toIndex <= currentScheduleIndex) currentScheduleIndex++;

    if (currentLiveScheduleIndex === fromIndex) currentLiveScheduleIndex = toIndex;
    else if (fromIndex < currentLiveScheduleIndex && toIndex >= currentLiveScheduleIndex) currentLiveScheduleIndex--;
    else if (fromIndex > currentLiveScheduleIndex && toIndex <= currentLiveScheduleIndex) currentLiveScheduleIndex++;

    renderSchedule();
}

function selectScheduleItem(index) {
    currentScheduleIndex = index;
    renderSchedule();
    loadToPreview(schedule[index]);
}

function removeFromSchedule(index) {
    schedule.splice(index, 1);
    // Nhãn LIVE đi theo đúng mục đang chiếu; gỡ chính mục đó thì không mục nào còn LIVE.
    if (currentLiveScheduleIndex === index) currentLiveScheduleIndex = -1;
    else if (currentLiveScheduleIndex > index) currentLiveScheduleIndex--;
    if (currentScheduleIndex === index) {
        hideYtStage();
        currentScheduleIndex = -1;
        currentSlides = [];
        renderPreview();
    } else if (currentScheduleIndex > index) {
        currentScheduleIndex--;
    }
    renderSchedule();
}

function goLiveFromPreview() {
    if (isYoutubeItem(schedule[currentScheduleIndex])) { ytHintUseMonitor(); return; }   // YouTube chỉ chiếu từ nút GO LIVE ở Screen Monitor (không tự nhảy sang mục kế)
    if (currentSlides.length > 0 && currentPreviewIndex !== -1) {
        if (videoBlocked(currentSlides[currentPreviewIndex])) return;
        // Keep track of which schedule item is going live
        const indexGoingLive = currentScheduleIndex;

        currentLiveScheduleIndex = indexGoingLive;
        currentLiveSlideIndex = currentPreviewIndex;
        markLiveCleared(false);   // bấm GO LIVE là muốn chữ hiện lại
        goLive(currentSlides[currentPreviewIndex]);

        // Auto-advance to next item in Schedule if available
        if (indexGoingLive < schedule.length - 1) {
            const nextIndex = indexGoingLive + 1;
            console.log(`Auto-advancing schedule to index: ${nextIndex}`);

            // Select next item which will load it into Preview
            selectScheduleItem(nextIndex);

            // Optional: Smooth scroll the schedule list to the next item
            setTimeout(() => {
                const nextItem = document.querySelector(`.schedule-item[data-index="${nextIndex}"]`);
                if (nextItem) {
                    nextItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }, 100);
        }
    }
}

// Clear là TRẠNG THÁI bật/tắt. Không gửi background: null nên nền đang chiếu vẫn giữ.
function clearLive() {
    setLiveCleared(!liveTextCleared);
}

function markLiveCleared(on) {
    liveTextCleared = !!on;
    const btn = document.getElementById('btn-clear');
    if (btn) btn.setAttribute('aria-pressed', String(liveTextCleared));
}

function setLiveCleared(on) {
    markLiveCleared(on);
    if (pptLive) {   // Clear: Screen Live (chỉ nền) nổi lên trên trình chiếu; bỏ Clear thì trình chiếu hiện lại đúng chỗ
        pptCommand(liveTextCleared ? 'hide' : 'show');
        updateLiveOutput('');
        return;
    }
    if (ytLive && ytLive.mode === 'file') {   // video file: ẩn + tạm dừng (bấm Clear lại thì phát tiếp), không tắt hẳn
        window.electronAPI.liveSendYoutube({ action: liveTextCleared ? 'hide' : 'show' });
        updateLiveOutput('');
        return;
    }
    if (liveTextCleared) {
        stopYoutube(false);
        updateLiveOutput('');
        sendToLiveWindow({ text: '' });
        return;
    }
    const slide = liveSlides[currentLiveIndex];
    if (!slide || ytLive) return;   // đang phát YouTube thì không chèn chữ cũ lên
    updateLiveOutput(slide.content);
    sendToLiveWindow({ text: slide.content });
}

function liveCurrent() {
    if (isYoutubeItem(schedule[currentScheduleIndex])) { ytHintUseMonitor(); return; }
    if (currentSlides.length > 0 && currentPreviewIndex !== -1) {
        if (videoBlocked(currentSlides[currentPreviewIndex])) return;
        currentLiveScheduleIndex = currentScheduleIndex;
        currentLiveSlideIndex = currentPreviewIndex;
        markLiveCleared(false);
        goLive(currentSlides[currentPreviewIndex]);
    }
}

let edPreviewRaf = 0, edPreviewSrc = null;
function queueEditorPreview(contentDiv) {
    edPreviewSrc = contentDiv;
    if (edPreviewRaf) return;
    edPreviewRaf = requestAnimationFrame(() => {
        edPreviewRaf = 0;
        const el = edPreviewSrc; edPreviewSrc = null;
        if (el && el.isConnected) seRenderPreview(el.closest('.lyrics-slide-block'));   // dựng lại 1 lần/khung hình
    });
}

function updateEditorPreview(text) {
    const previewEl = document.getElementById('editor-preview-text');
    if (previewEl) {
        previewEl.innerText = text;
        applyEditorStyle();
    }
}

// --- Presentation Logic ---
// Dòng đầu của slide là NHÃN khi: (a) cả dòng là nhãn ("Verse 1", "Điệp khúc", "Chorus x2", "Kết", "Verse 1 (nhẹ)"), hoặc
// (b) nhãn + dấu hai chấm rồi tới lời ("Chorus: Ha-lê-lu-gia…" → nhãn "Chorus", lời giữ lại). Trước đây chỉ cần dòng BẮT ĐẦU
// bằng các chữ đó ("Kết thúc…", "Endless…", "Đoạn đường…") là cả dòng lời bị nuốt thành nhãn và KHÔNG được chiếu.
// PHẢI giống hệt comm/setlist/slides.js (xem trước trên web).
const LABEL_WORDS = 'Verse|Chorus|Bridge|Pre-Chorus|Tag|End|Đoạn|Điệp khúc|Kết';
const LABEL_ONLY_RE = new RegExp('^(?:' + LABEL_WORDS + ')(?:\\s*\\d+)?(?:\\s*(?:[x×]\\s*\\d+|\\d+\\s*[x×]))?(?:\\s*\\([^)]*\\))?\\s*[:.\\-]?\\s*$', 'i');
const LABEL_INLINE_RE = new RegExp('^((?:' + LABEL_WORDS + ')(?:\\s*\\d+)?)\\s*:\\s*(\\S.*)$', 'i');

function splitSlideLabel(text) {
    const t = String(text == null ? '' : text);
    const nlAt = t.indexOf('\n');
    const first = (nlAt === -1 ? t : t.slice(0, nlAt)).trim();
    const rest = nlAt === -1 ? '' : t.slice(nlAt + 1);
    if (LABEL_ONLY_RE.test(first)) return { label: first, content: rest.trim() };
    const m = LABEL_INLINE_RE.exec(first);
    if (m) return { label: m[1].trim(), content: (m[2] + (rest ? '\n' + rest : '')).trim() };
    return { label: '', content: t.trim() };
}

function stripLabel(text) {
    return splitSlideLabel(text);
}

function loadToPreview(song) {
    console.log('Loading to preview:', song.title, song.style);
    if (!isYoutubeItem(song) && !(song && song.type === 'video')) hideYtStage();   // đổi sang mục khác: tắt xem trước YouTube/video

    if (isYoutubeItem(song)) {   // YouTube: xem trước chỉ là thẻ tên video (iframe chỉ có ở Screen Live)
        showYtStage(song);
        currentSlides = [{ content: '▶ ' + song.title, label: 'YouTube', isBible: false }];
        currentPreviewIndex = 0;
        renderPreview();
        updatePreviewOutput('▶ ' + song.title);
        previewBackground(null);
        return;
    }

    if (ScheduleMedia.isItem(song)) {   // chiếu file: mỗi file là một slide
        currentSlides = song.type === 'pptx' ? pptPreviewSlides(song.files[0], song.anim) : ScheduleMedia.slides(song, mediaUrl);
        currentPreviewIndex = 0;
        currentPreviewStyle = normalizeSlideStyle({});
        if (song.type === 'video') showFileStage(song, currentSlides[0].media.url);
        renderPreview();
        updatePreviewOutput('');
        if (song.type === 'pptx') loadPptThumbs(song.files[0]);
        return;
    }

    // Handle media-only items (no lyrics, just background)
    if (song.isMediaOnly || (!song.lyrics && song.background)) {
        currentSlides = [{ content: '', label: '', isBible: false }];
        currentPreviewIndex = 0;
        renderPreview();
        updatePreviewOutput('');
        if (song.background) previewBackground(song.background);
        return;
    }

    // Cập nhật style cho preview từ bài hát (ưu tiên bài hát, fallback là global)
    currentPreviewStyle = normalizeSlideStyle(song.style, {}, song.type === 'bible' ? 'bible' : 'song');

    // Apply specific background if defined in style
    if (currentPreviewStyle && currentPreviewStyle.background) {
        previewBackground(currentPreviewStyle.background);
    } else {
        // Reset to global default if song has no specific background
        previewBackground(globalSettings.background || null);
    }

    currentPreviewBaseStyle = getDefaultStyleForItem(song);

    // Đặc biệt cho Bible nếu không có size riêng
    if (song.type === 'bible' && (!song.style || !song.style.fontSize)) {
        currentPreviewStyle = normalizeSlideStyle(currentPreviewStyle, { fontSize: '48px' });
    }

    syncPreviewTemplateSelectionFromItem(song);

    const lyrics = song.lyrics || "";
    const isBible = song.type === 'bible';

    if (isBible) {
        currentSlides = lyrics.split(/\n\n/).filter(s => s.trim() !== "").map(s => ({
            content: s.trim(),
            label: '',
            isBible: true
        }));
    } else {
        const richList = seSlideRichList(song);
        currentSlides = lyrics.split(/\n\s*\n/).filter(s => s.trim() !== "").map((s, i) => {
            const parsed = stripLabel(s.trim());
            return {
                content: parsed.content,
                label: parsed.label,
                isBible: false,
                rich: richList && richList[i] ? richList[i] : null
            };
        });
    }

    currentPreviewIndex = 0;
    renderPreview();
    if (currentSlides.length > 0) {
        updatePreviewOutput(currentSlides[0].content);
    }
}

function getLabelColor(label) {
    const l = label.toLowerCase();
    if (/verse|đoạn/i.test(l)) return '#3366ff';
    if (/chorus|pre-chorus|điệp khúc/i.test(l)) return '#993366';
    if (/end|kết/i.test(l)) return '#800000';
    if (/bridge/i.test(l)) return '#800080';
    return '';
}

let _previewShouldScroll = false;
let _liveShouldScroll = false;

function renderPreview() {
    const container = document.getElementById('preview-slides-container');
    if (!container) return;
    container.innerHTML = '';
    const grid = !!(currentSlides[0] && currentSlides[0].pptx && currentSlides[0].label !== 'PowerPoint');
    container.classList.toggle('ppt-grid', grid);
    const deck = isPptSlide(currentSlides[0]) ? schedule[currentScheduleIndex] : null;
    if (deck && deck.type === 'pptx' && deck.files[0] === currentSlides[0].pptx.name) container.appendChild(pptModeBar(deck));
    currentSlides.forEach((slide, index) => {
        const isActive = index === currentPreviewIndex;
        if (grid) {
            const card = pptSlideCard(slide, index, { selected: isActive });
            card.onclick = () => { selectSlide(index); };
            card.ondblclick = (e) => { e.stopPropagation(); goLiveFromSlide(index); };
            container.appendChild(card);
            if (isActive && _previewShouldScroll) { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); _previewShouldScroll = false; }
            return;
        }
        const div = document.createElement('div');
        const labelColor = slide.label ? getLabelColor(slide.label) : '';
        div.className = `rounded-md overflow-hidden bg-white dark:bg-slate-900 shadow-sm cursor-pointer`;
        const slideLabel = slide.label || `Slide ${index + 1}`;
        div.innerHTML = `
        <div class="${isActive ? 'bg-indigo-600' : 'bg-slate-500'} text-white px-2 py-0.5 text-[9px] font-bold uppercase transition-colors" ${labelColor ? `style="background-color:${labelColor}"` : ''}>
            ${escapeHtml(slideLabel)}
        </div>
        <div class="p-2 text-xs ${isActive ? 'text-slate-900 dark:text-white font-bold' : 'text-slate-700 dark:text-slate-300 font-medium'} leading-tight" ${isActive ? 'style="background-color:#b3e4ff"' : ''}>
            ${slideBodyHtml(slide)}
        </div>
    `;
        div.onclick = () => { selectSlide(index); };
        div.ondblclick = (e) => { e.stopPropagation(); goLiveFromSlide(index); };
        container.appendChild(div);
        if (isActive && _previewShouldScroll) {
            div.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            _previewShouldScroll = false;
        }
    });
}

function selectSlide(index) {
    currentPreviewIndex = index;
    renderPreview();
    updatePreviewOutput(currentSlides[index].content);
}

let liveSlides = [];       // all slides pushed to live
let currentLiveIndex = -1; // active slide index in live panel

function goLiveFromSlide(index) {
    if (isYoutubeItem(schedule[currentScheduleIndex])) { ytHintUseMonitor(); return; }
    if (videoBlocked(currentSlides[index])) return;
    currentLiveScheduleIndex = currentScheduleIndex;
    // Áp dụng style sang live
    currentLiveStyle = normalizeSlideStyle(currentPreviewStyle);

    // Push ALL slides to live
    liveSlides = [...currentSlides];
    currentLiveIndex = index;
    currentLiveSlideIndex = index;

    renderLiveSlides();
    goLiveSlide(index);

    // Advance preview to next schedule item
    if (currentScheduleIndex >= 0 && currentScheduleIndex < schedule.length - 1) {
        currentScheduleIndex++;
        renderSchedule();
        loadToPreview(schedule[currentScheduleIndex]);
    }
}

function goLiveSlide(index) {
    if (isYoutubeItem(schedule[currentLiveScheduleIndex]) && currentScheduleIndex === currentLiveScheduleIndex) { ytHintUseMonitor(); return; }
    if (videoBlocked(liveSlides[index])) return;
    stopYoutube(false);
    if (isPptShow(liveSlides[index])) { startPptxLive(liveSlides[index].pptx.name, index + 1); return; }
    stopPptxLive();
    currentLiveIndex = index;
    currentLiveSlideIndex = index;
    const slide = liveSlides[index];

    // Update in-app live output
    updateLiveOutput(slide.content);
    renderLiveSlides();

    // Keep the last active background unless the current schedule item has one
    const scheduleItem = schedule[currentLiveScheduleIndex];
    const background = slide.media ? (currentLiveBackground || globalSettings.background || null)   // ảnh/video không đổi nền đang chiếu
        : (scheduleItem && scheduleItem.background)
        ? scheduleItem.background
        : (currentLiveBackground || currentPreviewBackground || null);

    // Update in-app live background
    updateInAppLiveBackground(background);
    currentLiveBackground = normalizeSlideBackground(background);

    // Send to Screen Live window
    sendToLiveWindow({
        text: slide.content,
        background: background
    });
    if (isVideoSlide(slide)) startFileVideo(slide);
    pptImageWait(slide);

    renderSchedule();
}

function goLive(slide) {
    // Called from goLiveFromPreview / liveCurrent (single slide)
    if (isYoutubeItem(schedule[currentLiveScheduleIndex]) && currentLiveScheduleIndex === currentScheduleIndex) { ytHintUseMonitor(); return; }
    stopYoutube(false);
    if (isPptShow(slide)) { startPptxLive(slide.pptx.name, Math.max(0, currentSlides.indexOf(slide)) + 1); return; }
    stopPptxLive();
    currentLiveStyle = normalizeSlideStyle(currentPreviewStyle); // Đồng bộ style sang live
    liveSlides = [...currentSlides];
    currentLiveIndex = currentPreviewIndex;

    updateLiveOutput(slide.content);
    renderLiveSlides();

    const scheduleItem = schedule[currentLiveScheduleIndex];
    const background = slide.media ? (currentLiveBackground || globalSettings.background || null)
        : (currentPreviewBackground || (scheduleItem && scheduleItem.background) || currentLiveBackground || null);
    updateInAppLiveBackground(background);
    currentLiveBackground = normalizeSlideBackground(background);

    sendToLiveWindow({
        text: slide.content,
        background: background
    });
    if (isVideoSlide(slide)) startFileVideo(slide);
    pptImageWait(slide);

    renderSchedule();
}

function renderLiveSlides() {
    const container = document.getElementById('live-slides-container');
    if (!container) return;
    container.innerHTML = '';
    const grid = !!(liveSlides[0] && liveSlides[0].pptx && liveSlides[0].label !== 'PowerPoint');
    container.classList.toggle('ppt-grid', grid);
    if (pptLive && pptLive.count) container.appendChild(pptStepBar());
    liveSlides.forEach((slide, index) => {
        const isActive = index === currentLiveIndex;
        if (grid) {
            const card = pptSlideCard(slide, index, { selected: isActive, onAir: isActive });
            card.onclick = () => { goLiveSlide(index); };
            container.appendChild(card);
            if (isActive && _liveShouldScroll) { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); _liveShouldScroll = false; }
            return;
        }
        const div = document.createElement('div');
        const slideLabel = slide.label || `Slide ${index + 1}`;
        const labelColor = slide.label ? getLabelColor(slide.label) : '';
        div.className = `rounded-md overflow-hidden bg-white dark:bg-slate-900 shadow-sm cursor-pointer`;
        div.innerHTML = `
        <div class="${isActive ? 'bg-indigo-600' : 'bg-slate-500'} text-white px-2 py-0.5 text-[9px] font-bold uppercase flex justify-between transition-colors" ${labelColor ? `style="background-color:${labelColor}"` : ''}>
            <span>${escapeHtml(slideLabel)}</span>
            ${isActive ? '<span class="text-[7px] bg-white/20 px-1 rounded">ON AIR</span>' : ''}
        </div>
        <div class="p-2 text-xs ${isActive ? 'text-slate-900 dark:text-white font-bold' : 'text-slate-700 dark:text-slate-300 font-medium'} leading-tight" ${isActive ? 'style="background-color:#b3e4ff"' : ''}>
            ${slideBodyHtml(slide)}
        </div>
    `;
        div.onclick = () => { goLiveSlide(index); };
        container.appendChild(div);
        if (isActive && _liveShouldScroll) {
            div.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            _liveShouldScroll = false;
        }
    });
}

// Dựng chữ có định dạng (màu/đậm/cỡ riêng/nền/hoạt ảnh…) vào phần tử bằng BỘ RENDER DÙNG CHUNG với cửa sổ Live.
// rich = phần định dạng của slide ({marks,bgs,anims}); vị trí tính trên content (có [hợp âm]) — ở đây bỏ hợp âm như màn chiếu.
// Trả về false (không đụng tới el) nếu slide không có định dạng → nơi gọi dùng đường chữ thường.
function paintRichText(el, content, rich, style, opts) {
    if (!rich || typeof RichModel === 'undefined' || typeof RichRender === 'undefined') return false;
    const m = RichModel.stripChordsMapped(String(content == null ? '' : content), rich);
    const parts = RichModel.sanitizeParts(m.parts, m.text);
    if (RichModel.partsEmpty(parts)) return false;
    const base = parsePixelValue(normalizeSlideStyle(style || {}).fontSize, 80);
    RichRender.render(el, m.text, parts, { baseSize: base, animate: !!(opts && opts.animate) });
    return true;
}
// Danh sách phần định dạng theo từng slide của một bài (null nếu không có / là Kinh Thánh). Căn theo thứ tự slide.
function seSlideRichList(item) {
    if (!item || item.type === 'bible' || !item.rich || typeof RichModel === 'undefined') return null;
    const c = RichModel.sanitizeRich(item.rich, item.lyrics || '');
    return c ? c.slides : null;
}

function applyStyleToElement(el, styleOverride = null) {
    if (!el) return;
    const style = normalizeSlideStyle(styleOverride || editorStyle || {});
    // cỡ chữ gốc đổi → các cỡ riêng (tính theo tỉ lệ so với cỡ gốc) phải dựng lại
    if (el._richHandle && el._richHandle.base !== parsePixelValue(style.fontSize, 80)) {
        const h0 = el._richHandle;
        RichRender.render(el, h0.text, h0.parts, { baseSize: parsePixelValue(style.fontSize, 80), animate: false });
    }

    el.style.fontFamily = style.fontFamily;
    el.style.fontSize = style.fontSize;
    el.style.color = style.color;
    el.style.fontWeight = style.fontWeight;
    el.style.fontStyle = style.fontStyle;
    el.style.textDecoration = style.textDecoration;
    el.style.textAlign = style.textAlign;

    const textBox = el.parentElement;

    if (textBox && textBox.classList && textBox.classList.contains('text-layer-box')) {
        const boxLayer = ensureTextBoxStyleLayer(textBox);
        el.style.width = "100%";
        el.style.lineHeight = LIVE_LINE_HEIGHT;
        el.style.position = 'relative';
        el.style.zIndex = '1';

        // Every virtual canvas (editor / preview / screen monitor) renders in the
        // same virtual 960x540 space and is CSS-scaled to its container, so the
        // stroke must stay at full width here to stay proportional with the real
        // Screen Live window — matching live.html exactly.
        el.style.webkitTextStroke = `${style.textStrokeWidth}px ${style.textStrokeColor}`;
        el.style.paintOrder = "stroke fill";
        el.style.textShadow = "none";
        el.style.margin = `${style.textMargin.top}px ${style.textMargin.right}px ${style.textMargin.bottom}px ${style.textMargin.left}px`;
        el.style.padding = `${style.textPadding.top}px ${style.textPadding.right}px ${style.textPadding.bottom}px ${style.textPadding.left}px`;
        el.style.boxSizing = 'border-box';
        applyTextBoxStyleLayer(boxLayer, style);

        positionTextBox(textBox, style);
        fitTextToBox(el, textBox, style);
        if (el._richHandle) el._richHandle.relayout();   // chữ đã đặt xong cỡ → vẽ lớp nền brush/marker theo đúng vị trí chữ
    }
}

function hexToRgba(hex, alpha = 1) {
    const normalized = String(hex || '').replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return `rgba(0,0,0,${alpha})`;
    const r = parseInt(normalized.slice(0, 2), 16);
    const g = parseInt(normalized.slice(2, 4), 16);
    const b = parseInt(normalized.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function ensureTextBoxStyleLayer(textBox) {
    let layer = textBox.querySelector(':scope > .text-box-style-layer');
    if (!layer) {
        layer = document.createElement('div');
        layer.className = 'text-box-style-layer';
        layer.style.position = 'absolute';
        layer.style.inset = '0';
        layer.style.pointerEvents = 'none';
        layer.style.zIndex = '0';
        textBox.insertBefore(layer, textBox.firstChild || null);
    }
    const dragHandle = textBox.querySelector(':scope > .drag-handle');
    if (dragHandle) {
        dragHandle.style.zIndex = '2';   // giữ position:absolute của CSS — relative sẽ chiếm 20px trong khung, đẩy chữ thấp hơn màn chiếu
    }
    return layer;
}

function applyTextBoxStyleLayer(layer, styleOverride = null) {
    if (!layer) return;
    const style = normalizeSlideStyle(styleOverride || {});
    const boxStyle = style.boxStyle || {};
    if (!boxStyle.enabled) {
        layer.style.display = 'none';
        return;
    }
    layer.style.display = 'block';
    layer.style.backgroundColor = hexToRgba(boxStyle.backgroundColor || '#000000', boxStyle.backgroundOpacity ?? 0.35);
    layer.style.borderColor = boxStyle.borderColor || '#ffffff';
    layer.style.borderWidth = `${boxStyle.borderWidth || 0}px`;
    layer.style.borderStyle = boxStyle.borderStyle || 'solid';
    layer.style.borderRadius = `${boxStyle.borderRadius || 0}px`;
    layer.style.boxSizing = 'border-box';
}

function parsePixelValue(value, fallback = 0) {
    const numeric = Number.parseFloat(value);
    return Number.isFinite(numeric) ? numeric : fallback;
}

// ===== Chừa chỗ cho thanh "next verse" khi nó BẬT =====
// Thanh next verse nằm ở đáy khung ảo 960x540 (từ ~y=491 trở xuống). Khi next verse bật và khung tự canh (người dùng chưa
// kéo tay), đáy khối chữ phải ≤ NEXT_VERSE_SAFE_BOTTOM. Phép đo nằm trong src/editor/text-fit.js (dùng chung với live.html).
const NEXT_VERSE_SAFE_BOTTOM = 488;   // đơn vị khung ảo; thanh next verse bắt đầu ở ~491

function fitTextToBox(el, textBox, styleOverride = null) {
    if (!el || !textBox) return;
    const style = normalizeSlideStyle(styleOverride || {});
    // Thuật toán DÙNG CHUNG với live.html (src/editor/text-fit.js) ⇒ cùng cỡ chữ, cùng chỗ ngắt dòng với màn chiếu.
    // Giới hạn: tối đa 5 dòng; khung đang HIỆN hợp âm + next verse bật thì 4 (màn chiếu không bao giờ hiện hợp âm → 5).
    const hasChords = el.innerHTML.includes('chord-mark');
    const isNextVerseOn = !!globalSettings.showNextVerse;
    TextFit.fit(el, textBox, {
        fontSize: parsePixelValue(style.fontSize, 80),
        strokeWidth: style.textStrokeWidth, strokeColor: style.textStrokeColor,
        autoFit: style.autoFitText !== false,
        // Kinh Thánh là đoạn văn tự xuống dòng: giới hạn số dòng sẽ co chữ dù khung còn trống → chỉ co theo khung.
        maxLines: el.dataset.paragraph === '1' ? Infinity : ((hasChords && isNextVerseOn) ? 4 : 5),
        reserveNextVerse: isNextVerseOn && !(style.textBox && style.textBox.top != null),
        safeBottom: NEXT_VERSE_SAFE_BOTTOM
    });
}

function positionTextBox(textBox, styleOverride = null) {
    if (!textBox) return;
    const style = normalizeSlideStyle(styleOverride || {});
    const tb = style.textBox;
    const left = (tb && tb.left != null) ? tb.left : 48;
    const width = (tb && tb.width != null) ? tb.width : 864;

    textBox.style.left = left + 'px';
    textBox.style.width = width + 'px';
    textBox.style.maxHeight = '454px';
    textBox.style.overflow = 'hidden';

    if (tb && tb.top != null) {
        textBox.style.top = tb.top + 'px';
        textBox.style.bottom = '';
        textBox.style.transform = '';
    } else {
        const align = style.verticalAlign || 'middle';
        if (align === 'top') {
            textBox.style.top = '43px';
            textBox.style.bottom = '';
            textBox.style.transform = '';
        } else if (align === 'bottom') {
            textBox.style.top = 'auto';
            // next verse bật: đặt khung NGAY TRÊN thanh next verse (đáy = NEXT_VERSE_SAFE_BOTTOM). Cách đáy 43px thì đáy chữ luôn ở
            // y=497 > 488 → tự co không bao giờ thoả, chữ rơi về cỡ nhỏ nhất (10px). live.html làm y hệt.
            textBox.style.bottom = (globalSettings.showNextVerse ? Math.max(43, 540 - NEXT_VERSE_SAFE_BOTTOM) : 43) + 'px';
            textBox.style.transform = '';
        } else {
            textBox.style.top = '50%';
            textBox.style.bottom = '';
            textBox.style.transform = 'translateY(-50%)';
        }
    }
}

// Scale virtual canvas (1920x1080) to fit its container
function scaleVirtualCanvas(canvasId, containerId) {
    const canvas = document.getElementById(canvasId);
    const container = document.getElementById(containerId);
    if (!canvas || !container) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw <= 0 || ch <= 0) return;
    const scale = Math.min(cw / 960, ch / 540);
    canvas.style.transform = `translate(-50%, -50%) scale(${scale})`;
}

function getMonitorConfig(name) {
    return {
        preview: {
            boxId: 'preview-output-box',
            buttonId: 'btn-toggle-preview-monitor',
            statusId: 'preview-monitor-status',
            onStatus: '<span class="size-1 rounded-full bg-slate-400"></span> STANDBY'
        },
        media: {
            boxId: 'media-monitor-output-box',
            buttonId: 'btn-toggle-media-monitor',
            statusId: 'media-monitor-status',
            onStatus: '<span class="size-1 rounded-full bg-red-500"></span> MIRROR LIVE'
        }
    }[name] || null;
}

function applyMonitorVisibility(name) {
    const config = getMonitorConfig(name);
    if (!config) return;
    const isOn = monitorVisibility[name] !== false;
    const box = document.getElementById(config.boxId);
    const button = document.getElementById(config.buttonId);
    const status = document.getElementById(config.statusId);
    if (box) box.classList.toggle('hidden', !isOn);
    if (button) {
        button.textContent = isOn ? 'ON' : 'OFF';
        button.classList.toggle('opacity-60', !isOn);
        button.dataset.on = isOn ? '1' : '0';
    }
    if (status) {
        status.innerHTML = isOn
            ? config.onStatus
            : '<span class="size-1 rounded-full bg-slate-400"></span> OFF';
    }
}

function syncMonitorVisibility() {
    ['preview', 'media'].forEach(applyMonitorVisibility);
    scaleAllCanvases();
}

function toggleMonitor(name) {
    monitorVisibility[name] = monitorVisibility[name] === false;
    applyMonitorVisibility(name);
    scaleAllCanvases();
}

function updateMediaMonitorOutput(content, nextVerse = '') {
    const pptShown = pptLive ? pptThumbMedia(liveSlides && liveSlides[currentLiveIndex]) : null;
    if (pptLive) { content = pptShown ? '' : pptMonitorText(); nextVerse = ''; }
    if (liveTextCleared) { content = ''; nextVerse = ''; }   // khung xem Live phản ánh đúng màn chiếu
    const mediaText = document.getElementById('media-monitor-lyrics-text');
    if (mediaText) {
        const liveSlide = liveSlides && liveSlides[currentLiveIndex];
        mediaText.dataset.paragraph = liveSlide && liveSlide.isBible ? '1' : '';
        if (!paintRichText(mediaText, content || '', liveSlide && liveSlide.content === content ? liveSlide.rich : null, currentLiveStyle)) {
            RichRender.clear(mediaText);
            mediaText.innerHTML = renderChordsHTML(content || '');
        }
        applyStyleToElement(mediaText, normalizeSlideStyle(currentLiveStyle));
    }
    const onAir = liveSlides && liveSlides[currentLiveIndex];
    const visible = onAir && onAir.media && !liveTextCleared && (onAir.media.kind === 'image' || (ytLive && ytLive.mode === 'file'));
    paintMediaLayer('media-monitor-virtual-canvas', visible ? onAir.media : (liveTextCleared ? null : pptShown));

    // Update Next Verse for Monitor (Show chords here too)
    const nextVerseEl = document.getElementById('media-next-verse-text');
    const nextVerseBox = document.getElementById('media-next-verse-box');
    if (nextVerseEl) nextVerseEl.innerHTML = renderChordsHTML(nextVerse || '');
    if (nextVerseBox) nextVerseBox.style.display = (globalSettings.showNextVerse && nextVerse) ? 'block' : 'none';

    scaleVirtualCanvas('media-monitor-virtual-canvas', 'media-monitor-output-box');
}

function updateMediaMonitorBackground(background) {
    const mediaImg = document.getElementById('media-monitor-bg-img');
    const mediaVid = document.getElementById('media-monitor-bg-video');
    if (!mediaImg || !mediaVid) return;
    const normalizedBackground = normalizeSlideBackground(background);

    mediaImg.classList.add('hidden');
    mediaVid.classList.add('hidden');

    if (!normalizedBackground) return;

    if (normalizedBackground.mediaType === 'video') {
        mediaVid.classList.remove('hidden');
        mediaVid.src = normalizedBackground.url;
        mediaVid.load();
        mediaVid.play().catch((error) => {
            console.warn('[Media Monitor] Failed to play background video:', error);
        });
    } else {
        mediaImg.classList.remove('hidden');
        mediaImg.src = normalizedBackground.url;
    }
}

function updatePreviewOutput(content) {
    const pptShown = currentSlides && currentSlides[currentPreviewIndex];
    if (isPptSlide(pptShown)) content = pptShown.pptx.thumb ? '' : '▶ ' + (pptShown.pptx.title || pptShown.pptx.name);
    const previewText = document.getElementById('preview-lyrics-text');
    if (previewText) {
        const curSlide = currentSlides && currentSlides[currentPreviewIndex];
        previewText.dataset.paragraph = curSlide && curSlide.isBible ? '1' : '';
        if (!paintRichText(previewText, content, curSlide && curSlide.content === content ? curSlide.rich : null, currentPreviewStyle)) {
            RichRender.clear(previewText);
            previewText.innerHTML = renderChordsHTML(content);
        }
        applyStyleToElement(previewText, currentPreviewStyle);
    }
    const shown = currentSlides && currentSlides[currentPreviewIndex];
    paintMediaLayer('preview-virtual-canvas', (shown && shown.media) || pptThumbMedia(shown));

    // Update Next Verse for Preview
    const nextVerseText = getNextPreviewVerseContent();
    const nextVerseEl = document.getElementById('preview-next-verse-text');
    const nextVerseBox = document.getElementById('preview-next-verse-box');
    if (nextVerseEl) nextVerseEl.innerHTML = renderChordsHTML(nextVerseText);
    if (nextVerseBox) nextVerseBox.style.display = (globalSettings.showNextVerse && nextVerseText) ? 'block' : 'none';

    scaleVirtualCanvas('preview-virtual-canvas', 'preview-output-box');
}

function getNextPreviewVerseContent() {
    if (!globalSettings.showNextVerse) return '';
    if (currentSlides && currentPreviewIndex >= 0 && currentPreviewIndex < currentSlides.length - 1) {
        const content = currentSlides[currentPreviewIndex + 1].content.trim();
        return content.split('\n')[0];
    }
    return '';
}

function updateLiveOutput(content) {
    const nextVerseText = getNextVerseContent();
    updateMediaMonitorOutput(content, nextVerseText);
}

function getNextVerseContent() {
    if (!globalSettings.showNextVerse || liveTextCleared) return '';
    if (liveSlides && currentLiveIndex >= 0 && currentLiveIndex < liveSlides.length - 1) {
        const content = liveSlides[currentLiveIndex + 1].content.trim();
        return content.split('\n')[0];
    }
    return '';
}

// --- Media Library ---
async function loadMedia() {
    try {
        console.log('Loading media list...');
        mediaLibrary = await window.electronAPI.loadMedia();
        console.log('Media files:', mediaLibrary);
        renderMedia();
    } catch (error) {
        console.error('Failed to load media:', error);
    }
}

async function importMedia() {
    try {
        const newMedia = await window.electronAPI.importMedia();
        if (newMedia) {
            console.log('Media imported successfully');
            loadMedia();
        }
    } catch (error) {
        console.error('Import media error:', error);
        alert('Failed to import media: ' + error.message);
    }
}

function renderMedia() {
    const container = document.querySelector('#media-library-container .grid');
    if (!container) return;
    container.innerHTML = '';
    if (mediaLibrary.length === 0) {
        container.innerHTML = `
            <div class="col-span-10 flex flex-col items-center justify-center py-6 text-slate-400">
                <span class="text-2xl mb-2 font-bold">Media</span>
                <p class="text-[10px] italic">No media files</p>
                <p class="text-[9px] mt-1 opacity-60">File > Import Media to add</p>
            </div>`;
        return;
    }
    mediaLibrary.forEach(item => {
        const div = document.createElement('div');
        const url = item.url || `app-media://${encodeURIComponent(item.name)}`;
        const mimeType = item.mimeType || (item.type === 'video' ? 'video/mp4' : '');
        div.className = 'aspect-video rounded-md overflow-hidden relative border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-primary transition-all';
        if (item.type === 'video') {
            div.innerHTML = `
            <video class="w-full h-full object-cover" muted playsinline preload="metadata">
                <source src="${url}" type="${mimeType}" />
            </video>
            <span class="absolute inset-0 flex items-center justify-center text-white text-[10px] font-bold bg-black/20">VIDEO</span>
        `;
        } else {
            div.innerHTML = `
            <img class="w-full h-full object-cover" src="${url}"/>
        `;
            div.querySelector('img').addEventListener('error', (e) => { e.target.style.visibility = 'hidden'; });
        }
        div.draggable = true;
        div.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('application/json', JSON.stringify(item));
            e.dataTransfer.effectAllowed = 'copy';
        });
        div.onclick = () => { previewBackground(item); };
        div.ondblclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            setLiveBackgroundFromMedia(item);
        };
        container.appendChild(div);
    });
}

function previewBackground(item) {
    const previewImg = document.getElementById('preview-bg-img');
    const previewVid = document.getElementById('preview-bg-video');
    const background = normalizeSlideBackground(item);

    // Track current preview background
    currentPreviewBackground = background;

    if (!background) {
        if (previewImg) previewImg.classList.add('hidden');
        if (previewVid) {
            previewVid.classList.add('hidden');
            previewVid.pause();
        }
        return;
    }

    if (previewImg) previewImg.classList.add('hidden');
    if (previewVid) previewVid.classList.add('hidden');

    if (background.mediaType === 'video') {
        if (previewVid) {
            previewVid.classList.remove('hidden');
            setStaticVideoFrame(previewVid, background.url);
        }
    } else {
        if (previewImg) {
            previewImg.classList.remove('hidden');
            previewImg.src = background.url;
        }
    }
}

function setLiveBackgroundFromMedia(mediaItem) {
    const background = normalizeSlideBackground(mediaItem);
    currentLiveBackground = background;
    if (!background) {
        updateInAppLiveBackground(null);
        sendToLiveWindow({ background: null });
        return;
    }
    updateInAppLiveBackground(background);
    sendToLiveWindow({ background: background });
}

function showMediaDropMenu(x, y, scheduleIndex, mediaItem) {
    // Remove existing menu if any
    const old = document.getElementById('media-drop-menu');
    if (old) old.remove();

    const menu = document.createElement('div');
    menu.id = 'media-drop-menu';
    menu.className = 'media-drop-menu';
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.innerHTML = `
        <div class="media-drop-option" data-action="add">
            <span class="text-[10px] font-bold" style="color:#2563eb;">ADD</span> Thêm vào schedule
        </div>
        <div class="media-drop-option" data-action="bg">
            <span class="text-[10px] font-bold" style="color:#0f766e;">BG</span> Đặt làm background
        </div>
    `;
    const target = schedule[scheduleIndex];
    if (target && target.type === 'image' && ScheduleMedia.kindOf(mediaItem.name) === 'image') {
        menu.insertAdjacentHTML('afterbegin', `
        <div class="media-drop-option" data-action="set">
            <span class="text-[10px] font-bold" style="color:#7c3aed;">SET</span> Thêm vào bộ ảnh
        </div>`);
    }
    if (target && ScheduleMedia.isItem(target)) menu.querySelector('[data-action="bg"]').remove();

    menu.querySelectorAll('.media-drop-option').forEach(opt => {
        opt.addEventListener('mouseenter', () => opt.style.backgroundColor = '#eff6ff');
        opt.addEventListener('mouseleave', () => opt.style.backgroundColor = '');
        opt.addEventListener('click', () => {
            if (opt.dataset.action === 'set') {
                addImageToSet(scheduleIndex, mediaItem.name);
            } else if (opt.dataset.action === 'add') {
                addMediaToScheduleAt(mediaItem, scheduleIndex + 1);
            } else {
                assignBackgroundToScheduleItem(scheduleIndex, mediaItem);
            }
            menu.remove();
        });
    });

    document.body.appendChild(menu);

    // Close on click outside
    const closeHandler = (e) => {
        if (!menu.contains(e.target)) {
            menu.remove();
            document.removeEventListener('mousedown', closeHandler);
        }
    };
    setTimeout(() => document.addEventListener('mousedown', closeHandler), 0);
}

function addMediaToScheduleAt(mediaItem, atIndex) {
    const item = ScheduleMedia.createItem([mediaItem && mediaItem.name], newScheduleId());
    if (item) insertScheduleItems([item], atIndex);
}

function assignBackgroundToScheduleItem(scheduleIndex, mediaItem) {
    const background = normalizeSlideBackground(mediaItem);
    schedule[scheduleIndex].background = background;
    renderSchedule();

    // Save lastBackground to song in DB for persistence
    const scheduleItem = schedule[scheduleIndex];
    if (scheduleItem.id) {
        const songInLib = songLibrary.find(s => s.id === scheduleItem.id);
        if (songInLib) {
            songInLib.lastBackground = { mediaName: mediaItem.name, mediaType: mediaItem.type };
            window.electronAPI.saveSong(songInLib);
        }
    }

    // Show preview of the background in preview output
    previewBackground(mediaItem);

    // If this item is currently live, update live screen immediately
    if (scheduleIndex === currentLiveScheduleIndex) {
        updateInAppLiveBackground(schedule[scheduleIndex].background);
        sendToLiveWindow({
            text: null,
            background: schedule[scheduleIndex].background
        });
    }
}

function handleLiveDrop(e) {
    try {
        const mediaItem = JSON.parse(e.dataTransfer.getData('application/json'));
        const background = normalizeSlideBackground(mediaItem);
        if (!background) return;

        // If there's a live schedule item, assign to it
        if (currentLiveScheduleIndex >= 0) {
            schedule[currentLiveScheduleIndex].background = background;
            renderSchedule();
        }

        // Update live immediately
        updateInAppLiveBackground(background);
        sendToLiveWindow({ text: null, background: background });
    } catch (err) { console.error('Live drop error:', err); }
}

function updateInAppLiveBackground(background) {
    const normalizedBackground = normalizeSlideBackground(background);
    currentLiveBackground = normalizedBackground || null;
    updateMediaMonitorBackground(normalizedBackground);
}

function sendToLiveWindow(data) {
    if (ytLive && typeof data.text === 'string' && data.text) stopYoutube(false);   // có chữ mới cần chiếu → tắt video/nhạc
    if (pptLive && !liveTextCleared && typeof data.text === 'string' && data.text) stopPptxLive();
    // Đang Clear: mọi đường gửi chữ đều đi qua đây, nên chặn một chỗ là đủ (cả phụ đề OBS).
    if (liveTextCleared && typeof data.text === 'string' && data.text) data = { ...data, text: '', rich: null, nextVerse: '' };
    // gửi chữ của đúng slide đang chiếu → kèm định dạng của slide đó (mọi nơi gọi chỉ truyền text)
    if (typeof data.text === 'string' && data.text && data.rich === undefined) {
        const cur = liveSlides && liveSlides[currentLiveIndex];
        if (cur && cur.content === data.text) data = { ...data, rich: cur.rich || null };
    }
    if (typeof data.text === 'string' && data.text) {
        const cur = liveSlides && liveSlides[currentLiveIndex];
        data = { ...data, paragraph: !!(cur && cur.isBible && cur.content === data.text) };
    }
    // Gói đổi nội dung cũng quyết định lớp ảnh: chỉ slide ảnh đang chiếu (và không Clear) mới có; còn lại thì gỡ.
    if (typeof data.text === 'string') {
        const cur = liveSlides && liveSlides[currentLiveIndex];
        data = { ...data, media: !data.text && !liveTextCleared && cur && cur.media && cur.media.kind === 'image' ? cur.media : null };
    }
    const payload = prepareLivePayload(data);
    window.electronAPI.liveSendContent(payload);
}

function renderShortcutManager() {
    const defaultWrap = document.getElementById('shortcut-default-list');
    const customWrap = document.getElementById('shortcut-custom-list');
    if (!defaultWrap || !customWrap) return;

    defaultWrap.innerHTML = (globalSettings.defaultShortcutRows || []).map((row, i) => `
        <div class="grid grid-cols-[120px_120px_120px_1fr] gap-2">
            <input data-shortcut-kind="default" data-shortcut-index="${i}" data-shortcut-field="key1" class="text-[11px] border border-win-border px-2 py-1 bg-slate-50 text-center" value="${escapeHtml(formatShortcutKey(row.key1 || ''))}" placeholder="Key 1" />
            <input data-shortcut-kind="default" data-shortcut-index="${i}" data-shortcut-field="key2" class="text-[11px] border border-win-border px-2 py-1 bg-slate-50 text-center" value="${escapeHtml(formatShortcutKey(row.key2 || ''))}" placeholder="Key 2 (opt)" />
            <input data-shortcut-kind="default" data-shortcut-index="${i}" data-shortcut-field="key3" class="text-[11px] border border-win-border px-2 py-1 bg-slate-50 text-center" value="${escapeHtml(formatShortcutKey(row.key3 || ''))}" placeholder="Key 3 (opt)" />
            <select data-shortcut-kind="default" data-shortcut-index="${i}" data-shortcut-field="action" class="text-[11px] border border-win-border px-2 py-1">
                <option value="">-- Chọn chức năng --</option>
                ${SHORTCUT_ACTIONS.map(action => `<option value="${action.id}" ${row.action === action.id ? 'selected' : ''}>${action.label}</option>`).join('')}
            </select>
        </div>
    `).join('');

    const customRows = (globalSettings.customShortcuts && globalSettings.customShortcuts.length)
        ? globalSettings.customShortcuts
        : [{ key1: '', key2: '', key3: '', action: '' }];

    customWrap.innerHTML = customRows.map((row, i) => {
        const isLastRow = i === customRows.length - 1;
        return `
            <div class="grid grid-cols-[120px_120px_120px_1fr_32px] gap-2 items-center">
                <input data-shortcut-kind="custom" data-shortcut-index="${i}" data-shortcut-field="key1" class="text-[11px] border border-win-border px-2 py-1 bg-slate-50 text-center" value="${escapeHtml(formatShortcutKey(row.key1 || ''))}" placeholder="Key 1" />
                <input data-shortcut-kind="custom" data-shortcut-index="${i}" data-shortcut-field="key2" class="text-[11px] border border-win-border px-2 py-1 bg-slate-50 text-center" value="${escapeHtml(formatShortcutKey(row.key2 || ''))}" placeholder="Key 2 (opt)" />
                <input data-shortcut-kind="custom" data-shortcut-index="${i}" data-shortcut-field="key3" class="text-[11px] border border-win-border px-2 py-1 bg-slate-50 text-center" value="${escapeHtml(formatShortcutKey(row.key3 || ''))}" placeholder="Key 3 (opt)" />
                <select data-shortcut-kind="custom" data-shortcut-index="${i}" data-shortcut-field="action" class="text-[11px] border border-win-border px-2 py-1">
                    <option value="">-- Chọn chức năng --</option>
                    ${SHORTCUT_ACTIONS.map(action => `<option value="${action.id}" ${row.action === action.id ? 'selected' : ''}>${action.label}</option>`).join('')}
                </select>
                ${isLastRow
                ? '<button type="button" class="size-7 rounded border border-win-border bg-slate-50 hover:bg-sky-50 hover:border-sky-400 text-slate-700 text-[16px] font-bold leading-none flex items-center justify-center" data-act="add-shortcut-row" title="Thêm dòng phím tắt">+</button>'
                : '<div></div>'}
            </div>
        `;
    }).join('');
    customWrap.querySelectorAll('[data-act="add-shortcut-row"]').forEach((b) => b.addEventListener('click', () => addCustomShortcutRow()));

    const shortcutInputs = document.querySelectorAll('[data-shortcut-kind][data-shortcut-field]');
    shortcutInputs.forEach(input => {
        input.addEventListener('keydown', handleShortcutFieldKeydown);
        input.addEventListener('keyup', handleShortcutFieldKeyup);
        input.addEventListener('blur', handleShortcutFieldBlur);
    });

    document.querySelectorAll('[data-shortcut-kind][data-shortcut-field="action"]').forEach(select => {
        select.addEventListener('change', () => syncShortcutRowFromDom(select.dataset.shortcutKind, Number(select.dataset.shortcutIndex)));
    });
}

function openShortcutsModal() {
    renderShortcutManager();
    document.getElementById('shortcuts-modal').style.display = 'flex';
}

function closeShortcutsModal() {
    document.getElementById('shortcuts-modal').style.display = 'none';
}

function getShortcutDomField(kind, index, field) {
    return document.querySelector(`[data-shortcut-kind="${kind}"][data-shortcut-index="${index}"][data-shortcut-field="${field}"]`);
}

function getShortcutRows(kind) {
    return kind === 'default'
        ? (globalSettings.defaultShortcutRows || [])
        : (globalSettings.customShortcuts || []);
}

function setShortcutRows(kind, rows) {
    if (kind === 'default') {
        globalSettings.defaultShortcutRows = rows;
    } else {
        globalSettings.customShortcuts = rows;
    }
}

function addCustomShortcutRow() {
    const rows = [...(globalSettings.customShortcuts || [])];
    rows.push({ key1: '', key2: '', key3: '', action: '' });
    globalSettings.customShortcuts = rows;
    renderShortcutManager();
    const newIndex = rows.length - 1;
    const firstInput = getShortcutDomField('custom', newIndex, 'key1');
    if (firstInput) {
        firstInput.focus();
        firstInput.select();
    }
}

function syncShortcutRowFromDom(kind, index) {
    const rows = [...getShortcutRows(kind)];
    const row = rows[index] || { key1: '', key2: '', key3: '', action: '' };
    const key1 = getShortcutDomField(kind, index, 'key1')?.value || '';
    const key2 = getShortcutDomField(kind, index, 'key2')?.value || '';
    const key3 = getShortcutDomField(kind, index, 'key3')?.value || '';
    const action = getShortcutDomField(kind, index, 'action')?.value || '';
    rows[index] = { ...row, key1, key2, key3, action };
    setShortcutRows(kind, rows);
}

function focusNextShortcutField(kind, index, field) {
    const fieldOrder = ['key1', 'key2', 'key3'];
    const currentPos = fieldOrder.indexOf(field);
    if (currentPos === -1 || currentPos === fieldOrder.length - 1) return;
    const nextField = fieldOrder[currentPos + 1];
    const nextInput = getShortcutDomField(kind, index, nextField);
    if (nextInput) {
        nextInput.focus();
        nextInput.select();
    }
}

function handleShortcutFieldKeydown(event) {
    const input = event.currentTarget;
    const kind = input.dataset.shortcutKind;
    const index = Number(input.dataset.shortcutIndex);
    const field = input.dataset.shortcutField;
    if (!kind || Number.isNaN(index) || !field) return;

    if (event.key === 'Tab') {
        event.preventDefault();
        syncShortcutRowFromDom(kind, index);
        if (field === 'key3') {
            input.blur();
        } else {
            focusNextShortcutField(kind, index, field);
        }
        return;
    }

    if (event.key === 'Backspace') {
        event.preventDefault();
        input.value = '';
        syncShortcutRowFromDom(kind, index);
        return;
    }
    event.preventDefault();
    input.value = formatShortcutKey(event.key);
    syncShortcutRowFromDom(kind, index);
    if (field === 'key3') {
        input.blur();
    } else {
        focusNextShortcutField(kind, index, field);
    }
}

function handleShortcutFieldKeyup(event) {
    const input = event.currentTarget;
    const kind = input.dataset.shortcutKind;
    const index = Number(input.dataset.shortcutIndex);
    const field = input.dataset.shortcutField;
    if (!kind || Number.isNaN(index) || !field) return;
    syncShortcutRowFromDom(kind, index);
}

function handleShortcutFieldBlur(event) {
    const input = event.currentTarget;
    const kind = input.dataset.shortcutKind;
    const index = Number(input.dataset.shortcutIndex);
    const field = input.dataset.shortcutField;
    if (!kind || Number.isNaN(index) || !field) return;
    syncShortcutRowFromDom(kind, index);
}

async function saveShortcutsModal() {
    const defaultRowsCount = (globalSettings.defaultShortcutRows || []).length;
    const defaultRows = Array.from({ length: defaultRowsCount }, (_, i) => i).map(i => {
        const key1 = (getShortcutDomField('default', i, 'key1')?.value || '').trim();
        const key2 = (getShortcutDomField('default', i, 'key2')?.value || '').trim();
        const key3 = (getShortcutDomField('default', i, 'key3')?.value || '').trim();
        const action = (getShortcutDomField('default', i, 'action')?.value || '').trim();
        return { key1, key2, key3, action };
    }).filter(row => row.action || row.key1 || row.key2 || row.key3);
    const customRowsCount = document.querySelectorAll('[data-shortcut-kind="custom"][data-shortcut-field="key1"]').length;
    const custom = Array.from({ length: customRowsCount }, (_, i) => i).map(i => {
        const key1 = (getShortcutDomField('custom', i, 'key1')?.value || '').trim();
        const key2 = (getShortcutDomField('custom', i, 'key2')?.value || '').trim();
        const key3 = (getShortcutDomField('custom', i, 'key3')?.value || '').trim();
        const action = (getShortcutDomField('custom', i, 'action')?.value || '').trim();
        return { key1, key2, key3, action };
    }).filter(row => row.action || row.key1 || row.key2 || row.key3);
    globalSettings.defaultShortcutRows = defaultRows;
    globalSettings.customShortcuts = custom;
    await window.electronAPI.saveSettings(globalSettings);
    rebuildShortcutActionMap();
    closeShortcutsModal();
}

async function executeAction(action) {
    switch (action) {
        case 'new-schedule': if (!(await confirmSaveBeforeLeaving('tạo Schedule mới'))) break; schedule = []; currentScheduleIndex = -1; currentLiveScheduleIndex = -1; currentScheduleFilePath = null; updateWindowTitleForSchedule(); renderSchedule(); markScheduleSaved(); break;
        case 'new-song': currentEditingSong = null; openSongEditor('Create New Song'); break;
        case 'import-media': importMedia(); break;
        case 'import-file': handleMainImport(); break;
        case 'save-schedule': saveSchedule(); break;
        case 'open-schedule': openSchedule(); break;
        case 'close-schedule': if (!(await confirmSaveBeforeLeaving('đóng Schedule'))) break; schedule = []; currentScheduleIndex = -1; currentLiveScheduleIndex = -1; currentScheduleFilePath = null; updateWindowTitleForSchedule(); renderSchedule(); markScheduleSaved(); break;
        case 'open-settings': openSettings(); break;
        case 'sync-previous-library': handleScanAndSyncPreviousLibrary(); break;
        case 'export-songs': handleExportLibraryBackup(); break;
        case 'export-import-templates': handleExportImportTemplates(); break;
        case 'toggle-live-window': await toggleLiveWindow(); break;
        case 'close-live-window':
            if (isLiveWindowOpen) {
                await window.electronAPI.closeLiveWindow();
                isLiveWindowOpen = false;
            }
            break;
        case 'clear-live': clearLive(); break;
        case 'add-selected-to-schedule':
            if (currentEditingSong) addToSchedule({ ...currentEditingSong, id: Date.now() });
            else alert('Please select a song or bible item in library first!');
            break;
        case 'remove-selected-from-schedule':
            if (currentScheduleIndex >= 0) removeFromSchedule(currentScheduleIndex);
            break;
        case 'focus-search':
            const searchInput = document.getElementById('library-search');
            if (searchInput) {
                searchInput.focus();
                searchInput.select();
            }
            break;
        case 'go-preview':
            if (currentScheduleIndex >= 0) loadToPreview(schedule[currentScheduleIndex]);
            break;
        case 'go-live':
            goLiveFromPreview();
            break;
        case 'live-current':
            liveCurrent();
            break;
        case 'background-1':
            if (mediaLibrary[0]) previewBackground(mediaLibrary[0]);
            break;
        case 'background-2':
            if (mediaLibrary[1]) previewBackground(mediaLibrary[1]);
            break;
        case 'tab-bible':
            switchLibraryTab('bible');
            break;
        case 'tab-song':
            switchLibraryTab('songs');
            break;
        case 'quit-app': await window.electronAPI.quitApp(); break;
        case 'next-slide':
            if (currentPreviewIndex < currentSlides.length - 1) selectSlide(currentPreviewIndex + 1);
            break;
        case 'prev-slide':
            if (currentPreviewIndex > 0) selectSlide(currentPreviewIndex - 1);
            break;
        case 'edit-song':
            if (currentEditingSong) openSongEditor('Edit Song', currentEditingSong);
            else alert('Please select a song in library first!');
            break;
    }
}

// --- Auto-update Handlers ---
// --- Native Menu Handlers ---
window.electronAPI.onMenuAction((event, action) => {
    console.log('Action triggered from menu:', action);
    executeAction(action);
});

// Path of the .bcsch currently open (via Open Schedule or a double-clicked
// file). Ctrl+S overwrites it in place; null → Save As dialog.
let currentScheduleFilePath = null;

// ===== Chẩn đoán (Ctrl+Alt+D) — để máy gặp lỗi "không bấm/sửa được" tự báo lại tình trạng =====
// Lỗi kiểu này phụ thuộc máy (màn hình cảm ứng, DPI, GPU, bộ gõ, phông, mạng…) nên không tái hiện được
// ở máy khác. Bấm Ctrl+Alt+D NGAY LÚC đang bị lỗi (vd. đang mở Edit Song mà không đặt được con trỏ):
// hộp báo cáo hiện ra, bấm "Sao chép" rồi dán gửi lại. Không gửi gì đi đâu, chỉ đọc trạng thái trang.
(function installDiagCapture() {
    var buf = window.__diagErrors = [];
    function push(kind, msg) {
        try { buf.push(new Date().toTimeString().slice(0, 8) + ' ' + kind + ': ' + String(msg).slice(0, 300)); if (buf.length > 40) buf.shift(); } catch (e) {}
    }
    window.addEventListener('error', function (e) { push('error', (e.message || '') + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno); });
    window.addEventListener('unhandledrejection', function (e) { push('promise', e.reason && (e.reason.message || e.reason)); });
    var ce = console.error;
    console.error = function () { try { push('console.error', Array.prototype.slice.call(arguments).join(' ')); } catch (x) {} return ce.apply(console, arguments); };
})();

function describeEl(el) {
    if (!el) return '(không có)';
    var cs = getComputedStyle(el);
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '') + ' z=' + cs.zIndex + ' pe=' + cs.pointerEvents;
}
function topAtCenter(el) {
    if (!el) return 'ô không tồn tại';
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return 'ô có kích thước 0 (ẩn)';
    var t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    var ok = t === el || el.contains(t);
    return (ok ? 'OK, nhận chuột' : 'BỊ CHE bởi ' + describeEl(t)) + ' [vị trí ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ']';
}
async function buildDiagnosticReport() {
    var L = [];
    var add = function (k, v) { L.push(k + ': ' + v); };
    var ver = '?'; try { ver = await window.electronAPI.getAppVersion(); } catch (e) { ver = 'LỖI IPC: ' + (e && e.message); }
    add('Phiên bản app', ver);
    add('Thời điểm', new Date().toString());
    add('Hệ điều hành/UA', navigator.userAgent);
    add('Ngôn ngữ', navigator.language + ' | ' + (navigator.languages || []).join(','));
    add('Màn hình', screen.width + 'x' + screen.height + ' (khả dụng ' + screen.availWidth + 'x' + screen.availHeight + ') DPR=' + window.devicePixelRatio);
    add('Cửa sổ trang', 'inner ' + innerWidth + 'x' + innerHeight + ' | outer ' + outerWidth + 'x' + outerHeight);
    add('Cảm ứng', 'maxTouchPoints=' + navigator.maxTouchPoints + ' | pointer:coarse=' + matchMedia('(pointer: coarse)').matches + ' | hover:none=' + matchMedia('(hover: none)').matches);
    add('CPU/RAM', (navigator.hardwareConcurrency || '?') + ' luồng | ' + (navigator.deviceMemory || '?') + ' GB');
    add('Trạng thái hiển thị (hidden = Chromium đã ngừng vẽ, giao diện sẽ đứng)', document.visibilityState + ' | hidden=' + document.hidden);
    add('Trang có focus bàn phím', document.hasFocus() + ' | số lần tự chữa focus: ' + (window.__focusHeals || 0) + (window.__focusHealLast ? ' | lần cuối: ' + window.__focusHealLast : ''));
    add('Phần tử đang focus', describeEl(document.activeElement) + (document.activeElement && document.activeElement.isContentEditable ? ' [contenteditable]' : ''));
    add('Tailwind CSS nạp', (function () { var t = document.createElement('div'); t.className = 'hidden'; document.body.appendChild(t); var ok = getComputedStyle(t).display === 'none'; t.remove(); return ok ? 'có' : 'KHÔNG (giao diện có thể vỡ)'; })());
    add('Phông CMG Sans', document.fonts && document.fonts.check ? document.fonts.check('16px "CMG Sans"') : '?');
    try { var di = await window.electronAPI.getDataPathInfo(); add('Thư mục dữ liệu', JSON.stringify(di).slice(0, 220)); } catch (e) { add('Thư mục dữ liệu', 'LỖI IPC: ' + (e && e.message)); }
    add('Schedule', (Array.isArray(schedule) ? schedule.length : '?') + ' mục | file=' + (currentScheduleFilePath || '(chưa lưu)') + ' | chưa lưu=' + isScheduleDirty());
    var modal = document.getElementById('song-editor-modal');
    var editorOpen = modal && getComputedStyle(modal).display !== 'none';
    add('Trình soạn bài', editorOpen ? 'ĐANG MỞ' : 'đóng');
    if (editorOpen) {
        add('  ô Tên bài', topAtCenter(document.getElementById('song-title')));
        add('  khối Lời đầu', topAtCenter(document.querySelector('#lyrics-editor-container [contenteditable]')));
        add('  nút Apply/OK', topAtCenter([].slice.call(modal.querySelectorAll('button')).filter(function (b) { return /^(apply|ok)$/i.test(b.textContent.trim()); })[0]));
    }
    // lớp phủ toàn màn hình đang chặn chuột (nguyên nhân kinh điển của "không bấm được")
    var covers = [];
    [].slice.call(document.body.querySelectorAll('*')).forEach(function (el) {
        var cs = getComputedStyle(el);
        if ((cs.position === 'fixed' || cs.position === 'absolute') && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.pointerEvents !== 'none') {
            var r = el.getBoundingClientRect();
            if (r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9) covers.push(describeEl(el) + ' op=' + cs.opacity + ' "' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"');
        }
    });
    add('Lớp phủ toàn màn hình', covers.length ? covers.join(' || ') : 'không có');
    var errs = (window.__diagErrors || []).slice(-15);
    add('Lỗi JS gần đây (' + (window.__diagErrors || []).length + ')', errs.length ? '\n    ' + errs.join('\n    ') : 'không có');
    return L.join('\n');
}
var diagBusy = false;
async function showDiagnostics() {
    if (diagBusy) return;
    diagBusy = true;
    // Thu thập số liệu TRƯỚC khi hiện hộp: hộp báo cáo phủ cả trang nên nếu đo sau sẽ báo nhầm "bị che".
    var reportText;
    try { reportText = await buildDiagnosticReport(); } catch (err) { reportText = 'Không tạo được báo cáo: ' + (err && err.message); }
    var ov = document.createElement('div');
    ov.className = 'ws-dialog-ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px;';
    var box = document.createElement('div');
    box.className = 'ws-dialog'; box.style.cssText = 'background:#fff;color:#1e293b;border-radius:12px;max-width:760px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.4);';
    var h = document.createElement('div'); h.style.cssText = 'padding:12px 16px;font-weight:700;border-bottom:1px solid #e2e8f0;'; h.textContent = 'Báo cáo chẩn đoán (gửi lại cho người hỗ trợ)';
    var ta = document.createElement('textarea'); ta.readOnly = true; ta.spellcheck = false;
    ta.style.cssText = 'margin:10px 16px;height:50vh;font:12px/1.45 Consolas,monospace;border:1px solid #cbd5e1;border-radius:8px;padding:8px;resize:none;white-space:pre;overflow:auto;';
    ta.value = reportText;
    var row = document.createElement('div'); row.style.cssText = 'padding:10px 16px;border-top:1px solid #e2e8f0;display:flex;gap:8px;justify-content:flex-end;align-items:center;';
    var msg = document.createElement('span'); msg.style.cssText = 'margin-right:auto;font-size:12px;color:#2f8a55;';
    function mk(label, cls) { var b = document.createElement('button'); b.type = 'button'; b.className = 'ws-rv-btn' + (cls ? ' ' + cls : ''); b.textContent = label; return b; }
    var bCopy = mk('Sao chép', 'go'), bClose = mk('Đóng');
    function close() { document.removeEventListener('keydown', onKey, true); ov.remove(); diagBusy = false; }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', onKey, true);
    bClose.addEventListener('click', close);
    bCopy.addEventListener('click', function () {
        ta.focus(); ta.select();
        var done = false;
        try { done = document.execCommand('copy'); } catch (e) {}
        if (!done && navigator.clipboard) { navigator.clipboard.writeText(ta.value).then(function () { msg.textContent = 'Đã sao chép.'; }, function () { msg.textContent = 'Không sao chép tự động được — bôi đen rồi Ctrl+C.'; }); return; }
        msg.textContent = done ? 'Đã sao chép.' : 'Không sao chép tự động được — bôi đen rồi Ctrl+C.';
    });
    row.appendChild(msg); row.appendChild(bCopy); row.appendChild(bClose);
    box.appendChild(h); box.appendChild(ta); box.appendChild(row); ov.appendChild(box);
    document.body.appendChild(ov);
}
window.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey && (e.key === 'd' || e.key === 'D' || e.code === 'KeyD')) { e.preventDefault(); e.stopPropagation(); showDiagnostics(); }
}, true);

// ===== Tự chữa mất focus bàn phím =====
// Electron/Windows: sau alert()/confirm()/prompt() gốc (hoặc hộp thoại hệ thống) cửa sổ vẫn vẽ và chuột vẫn trúng ô, nhưng
// trang không còn focus bàn phím → Edit Song mở được mà không đặt được con trỏ/không gõ được. (1) Bọc 3 hộp thoại để trả
// focus ngay khi đóng; (2) nếu người dùng BẤM CHUỘT mà trang không có focus → xin main trả focus rồi đặt lại vào ô vừa bấm.
window.__focusHeals = 0;
window.__focusHealLast = '';
// main.js (ensurePageFocus) tự hỏi lại trang sau mỗi bước và leo thang tới khi document.hasFocus() = true.
function healPageFocus(target, x, y) {
    try {
        if (!window.electronAPI || !window.electronAPI.refocusPage) return Promise.resolve();
        window.__focusHeals++;
        return window.electronAPI.refocusPage().then(function (r) {
            window.__focusHealLast = r ? ((r.ok ? 'chữa được ở mức ' + r.level : (r.skipped ? 'bỏ qua (' + r.skipped + ')' : 'CHƯA chữa được (mức ' + r.level + ')')) + ' | lũy kế main: ' + (r.stats ? r.stats.healed + ' được / ' + r.stats.failed + ' không' : '?')) : '(không có kết quả)';
            var el = target && target.nodeType === 1 ? target : (target && target.parentElement) || null;
            if (!el || !document.contains(el)) return;
            if (el.isContentEditable) {
                // Đặt con trỏ ĐÚNG chỗ vừa bấm (el.focus() đơn thuần đưa con trỏ về đầu khối lời).
                var host = el; while (host.parentElement && host.parentElement.isContentEditable) host = host.parentElement;
                if (document.activeElement !== host) { try { host.focus(); } catch (e) {} }
                var rg = (x != null && document.caretRangeFromPoint) ? document.caretRangeFromPoint(x, y) : null;
                if (rg && host.contains(rg.startContainer)) { var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg); }
            } else if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && document.activeElement !== el) {
                try { el.focus(); } catch (e) {}
            }
        }, function () {});
    } catch (e) { return Promise.resolve(); }
}
// ===== Hộp thoại TRONG TRANG (thay alert/confirm/prompt gốc) =====
// alert()/confirm()/prompt() gốc của Electron chặn luồng giao diện và trên Windows trả lại cửa sổ mà trang KHÔNG còn focus
// bàn phím (bấm vào ô nhưng không gõ được — kể cả hộp đăng nhập mở ngay sau đó). Hộp thoại này là DOM thường: không chặn,
// không đụng focus của hệ điều hành, đóng xong trả focus về phần tử đang dùng.
function inPageDialog(o) {
    return new Promise(function (resolve) {
        var prev = document.activeElement;
        var ov = document.createElement('div');
        ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
        ov.className = 'ws-dialog-ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;';
        var box = document.createElement('div');
        box.className = 'ws-dialog'; box.style.cssText = 'background:#fff;color:#1e293b;border-radius:12px;max-width:480px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.4);padding:18px 18px 14px;font-size:14px;';
        if (o.title) { var h = document.createElement('div'); h.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:6px;'; h.textContent = o.title; box.appendChild(h); }
        var msg = document.createElement('div'); msg.className = 'ws-dialog-msg'; msg.style.cssText = 'color:#334155;line-height:1.5;white-space:pre-line;word-break:break-word;'; msg.textContent = String(o.message == null ? '' : o.message); box.appendChild(msg);
        var inp = null;
        if (o.input) {
            inp = document.createElement('input'); inp.type = 'text'; inp.value = o.defaultValue || '';
            inp.style.cssText = 'width:100%;margin-top:10px;padding:7px 9px;border:1px solid #cbd5e1;border-radius:7px;font-size:14px;box-sizing:border-box;';
            box.appendChild(inp);
        }
        var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap;';
        function mk(label, cls) { var b = document.createElement('button'); b.type = 'button'; b.className = 'ws-rv-btn' + (cls ? ' ' + cls : ''); b.textContent = label; return b; }
        var bCancel = o.single ? null : mk(o.cancelText || 'Hủy');
        var bOk = mk(o.okText || 'OK', o.danger ? '' : 'go');
        if (o.danger) bOk.style.cssText = 'background:#c0392f;border-color:#c0392f;color:#fff;font-weight:700;';
        var cancelValue = o.input ? null : false;
        function close(v) { document.removeEventListener('keydown', onKey, true); ov.remove(); try { if (prev && prev.isConnected && prev.focus) prev.focus(); } catch (e) {} resolve(v); }
        function ok() { close(o.input ? inp.value : true); }
        function onKey(e) {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(o.single ? undefined : cancelValue); }
            else if (e.key === 'Enter' && inp && e.target === inp) { e.preventDefault(); e.stopPropagation(); ok(); }
        }
        document.addEventListener('keydown', onKey, true);
        bOk.addEventListener('click', ok);
        if (bCancel) { bCancel.addEventListener('click', function () { close(cancelValue); }); row.appendChild(bCancel); }
        row.appendChild(bOk); box.appendChild(row); ov.appendChild(box); document.body.appendChild(ov);
        // Hộp xoá/nguy hiểm: focus mặc định vào Hủy để lỡ bấm Enter không xoá nhầm.
        (inp || (o.danger && bCancel) || bOk).focus();
        if (inp) inp.select();
    });
}
window.askConfirm = function (message, o) { return inPageDialog(Object.assign({ message: message }, o || {})); };
window.askPrompt = function (message, defaultValue) { return inPageDialog({ message: message, input: true, defaultValue: defaultValue || '' }); };
window.alert = function (message) { inPageDialog({ message: message, single: true }); };   // không chặn, không giành focus hệ điều hành
['confirm', 'prompt'].forEach(function (name) {   // còn sót (nếu có): vẫn trả focus sau khi đóng
    var orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
        var r = orig.apply(window, arguments);
        setTimeout(function () { healPageFocus(null); }, 0);
        return r;
    };
});
document.addEventListener('mousedown', function (e) {
    if (!document.hasFocus()) healPageFocus(e.target, e.clientX, e.clientY);
}, true);

// "Chưa lưu" = nội dung Schedule hiện tại KHÁC bản đã lưu/mở/tạo mới gần nhất. So bằng dấu vân tay
// JSON (bỏ scheduleId ngẫu nhiên) nên không phải gắn hook vào từng chỗ sửa Schedule (kéo thả, sửa
// lời, thêm bài…) và bắt được cả Schedule soạn thủ công chưa từng lưu ra file.
function scheduleFingerprint() {
    try { return JSON.stringify((schedule || []).map(function (it) { var c = Object.assign({}, it); delete c.scheduleId; return c; })); }
    catch (e) { return String(Math.random()); }
}
let scheduleSavedFp = '[]';
function markScheduleSaved() { scheduleSavedFp = scheduleFingerprint(); }
// Schedule rỗng thì không có gì để lưu (saveSchedule cũng từ chối) -> không coi là "chưa lưu".
function isScheduleDirty() { return Array.isArray(schedule) && schedule.length > 0 && scheduleFingerprint() !== scheduleSavedFp; }
window.__scheduleIsDirty = isScheduleDirty;                       // main.js hỏi lúc đóng cửa sổ/thoát app
window.__saveScheduleForExit = async function () { await saveSchedule(); return !isScheduleDirty(); };

// Hỏi "Lưu Schedule hiện tại trước khi <what>?" khi có thay đổi chưa lưu. Resolve true = cứ tiếp tục
// (đã lưu hoặc chọn Không lưu hoặc không có gì để lưu), false = Hủy (ở lại).
function confirmSaveBeforeLeaving(what) {
    if (!isScheduleDirty()) return Promise.resolve(true);
    return new Promise(function (resolve) {
        var ov = document.createElement('div');
        ov.className = 'ws-dialog-ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;';
        var box = document.createElement('div');
        box.style.cssText = 'background:#fff;color:#1e293b;border-radius:12px;max-width:460px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.4);padding:18px 18px 14px;font-size:14px;';
        var h = document.createElement('div'); h.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:6px;'; h.textContent = 'Lưu Schedule hiện tại?';
        var p = document.createElement('div'); p.style.cssText = 'color:#475569;line-height:1.5;';
        p.textContent = 'Schedule hiện tại (' + schedule.length + ' mục) có thay đổi chưa lưu. Bạn có muốn lưu trước khi ' + what + '?';
        var note = document.createElement('div'); note.style.cssText = 'color:#94a3b8;font-size:12px;margin-top:6px;';
        note.textContent = currentScheduleFilePath ? ('File: ' + currentScheduleFilePath.replace(/^.*[\\/]/, '')) : 'Schedule này chưa lưu thành file — bấm Lưu để chọn nơi lưu.';
        var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap;';
        function mk(label, cls) { var b = document.createElement('button'); b.type = 'button'; b.className = 'ws-rv-btn' + (cls ? ' ' + cls : ''); b.textContent = label; return b; }
        var bCancel = mk('Hủy'), bNo = mk('Không lưu'), bSave = mk('Lưu', 'go');
        function close(v) { document.removeEventListener('keydown', onKey, true); ov.remove(); resolve(v); }
        function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(false); } }
        document.addEventListener('keydown', onKey, true);
        bCancel.addEventListener('click', function () { close(false); });
        bNo.addEventListener('click', function () { close(true); });
        bSave.addEventListener('click', function () {
            [bCancel, bNo, bSave].forEach(function (b) { b.disabled = true; });
            // Hủy hộp "Lưu thành…" hoặc lỗi lưu -> vẫn còn chưa lưu -> ở lại hộp này để chọn lại
            Promise.resolve().then(function () { return saveSchedule(); }).catch(function (err) {
                console.error('saveSchedule failed:', err);
            }).then(function () {
                if (!isScheduleDirty()) close(true);
                else [bCancel, bNo, bSave].forEach(function (b) { b.disabled = false; });
            });
        });
        row.appendChild(bCancel); row.appendChild(bNo); row.appendChild(bSave);
        box.appendChild(h); box.appendChild(p); box.appendChild(note); box.appendChild(row); ov.appendChild(box);
        document.body.appendChild(ov);
        bSave.focus();
    });
}

function loadScheduleData(data, filePath) {
    console.log('[Schedule] loadScheduleData:', filePath, Array.isArray(data) ? data.length + ' items' : typeof data);
    try {
        const list = normalizeScheduleList(data);
        if (!Array.isArray(list)) throw new Error('Nội dung file không hợp lệ.');
        schedule = list;
        currentScheduleIndex = -1;
        currentLiveScheduleIndex = -1;
        currentPreviewIndex = -1;
        currentScheduleFilePath = filePath || null;
        renderSchedule();
        updateWindowTitleForSchedule();
        markScheduleSaved();
        try { window.focus(); } catch (e) {}
    } catch (error) {
        console.error('loadScheduleData failed:', error, data);
        alert('Không đọc được file lịch trình: ' + (error && error.message || error));
    }
}

function updateWindowTitleForSchedule() {
    try {
        const base = 'Presentation For Church';
        const name = currentScheduleFilePath
            ? currentScheduleFilePath.replace(/^.*[\\/]/, '')
            : '';
        document.title = name ? `${name} — ${base}` : base;
    } catch (e) {}
}

// Double-clicked .bcsch → main sends { filePath, data } here.
window.electronAPI.onOpenScheduleFile((event, payload) => {
    if (!(payload && payload.data)) return;
    confirmSaveBeforeLeaving('mở file Schedule khác').then(function (ok) { if (ok) loadScheduleData(payload.data, payload.filePath); });
});

async function saveSchedule() {
    if (schedule.length === 0) { alert('Schedule is empty!'); return; }
    const payload = normalizeScheduleList(schedule);
    try {
        if (currentScheduleFilePath) {
            const ok = await window.electronAPI.saveScheduleToPath(currentScheduleFilePath, payload);
            if (ok) { flashScheduleSaved(); return; }
            // fall through to Save As if the in-place write failed
        }
        const savedPath = await window.electronAPI.showSaveDialog(payload);
        if (savedPath) {
            currentScheduleFilePath = savedPath;
            updateWindowTitleForSchedule();
            flashScheduleSaved();
        }
    } catch (error) {
        alert('Error saving schedule: ' + (error && error.message || error));
    }
}

function flashScheduleSaved() {
    markScheduleSaved();
    const el = document.getElementById('preview-style-template-status');
    if (el) { el.textContent = 'Đã lưu lịch trình' + (currentScheduleFilePath ? ' → ' + currentScheduleFilePath.replace(/^.*[\\/]/, '') : ''); }
}

async function openSchedule() {
    try {
        if (!(await confirmSaveBeforeLeaving('mở Schedule khác'))) return;
        const result = await window.electronAPI.showOpenDialog();
        if (!result) return;
        if (result.error) { alert('Không mở được file: ' + result.error); return; }
        loadScheduleData(result.data, result.filePath);
    } catch (error) {
        alert('Error loading schedule: ' + (error && error.message || error));
    }
}

// --- Live Window State ---
window.electronAPI.onLiveWindowOpened(() => { isLiveWindowOpen = true; });
window.electronAPI.onLiveWindowClosed(() => { isLiveWindowOpen = false; stopYoutube(false); if (pptLive) { stopPptxLive(); clearPptPanel(); } renderYtBar(); });   // preload gỡ listener cũ khi đăng ký lại → chỉ đăng ký MỘT chỗ

function showLiveNotice(message) {
    document.getElementById('live-notice')?.remove();
    const box = document.createElement('div');
    box.id = 'live-notice';
    box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;left:24px;bottom:24px;max-width:420px;z-index:99999;background:#0f172a;color:#e2e8f0;border:1px solid rgba(56,189,248,.45);border-radius:10px;padding:10px 16px;font-size:13px;line-height:1.5;box-shadow:0 10px 30px rgba(0,0,0,.6);cursor:pointer';
    box.textContent = message;
    box.title = 'Bấm để đóng';
    box.addEventListener('click', () => box.remove());
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 9000);
}

// Danh sách màn hình trong Cài đặt → Chung → "Màn hình chiếu".
async function fillLiveDisplayOptions() {
    const select = document.getElementById('settings-live-display');
    if (!select) return;
    const displays = await window.electronAPI.listDisplays();
    const saved = globalSettings.liveDisplay;
    const options = [new Option('Tự động (ưu tiên TV / máy chiếu)', '')];
    displays.forEach((d, i) => {
        const kind = d.internal ? 'laptop' : 'màn ngoài';
        const opt = new Option(`Màn ${i + 1}: ${d.label ? d.label + ' · ' : ''}${d.width}×${d.height} (${kind}${d.operator ? ', đang điều khiển' : ''})`, String(d.id));
        opt.dataset.key = d.key;
        options.push(opt);
    });
    const match = saved && (displays.find((d) => d.id === saved.id) || displays.find((d) => d.key === saved.key));
    if (saved && !match) {
        const opt = new Option('Màn đã chọn (đang không kết nối)', String(saved.id));
        opt.dataset.key = saved.key;
        options.push(opt);
    }
    select.replaceChildren(...options);
    select.value = saved ? String(match ? match.id : saved.id) : '';
}

let obsPollTimer = null;
function renderObs(status, force) {
    if (!status) return;
    document.getElementById('obs-enabled').checked = status.enabled;
    document.getElementById('obs-body').style.display = status.enabled ? '' : 'none';
    document.getElementById('obs-url').value = status.url;
    const size = document.getElementById('obs-size'), band = document.getElementById('obs-band'), bandValue = document.getElementById('obs-band-value');
    // hộp thoại hỏi lại trạng thái mỗi 2 giây: không ghi đè ô đang gõ / đang kéo
    if (force || document.activeElement !== size) size.value = status.size;
    if (force || (document.activeElement !== band && document.activeElement !== bandValue)) band.value = bandValue.value = status.bandOpacity;
    document.getElementById('obs-state').textContent = status.error
        ? 'Không mở được: ' + status.error
        : status.clients > 0 ? 'OBS đang kết nối.' : 'Chưa có OBS nào kết nối.';
    document.getElementById('btn-obs').classList.toggle('ring-1', status.enabled);
    document.getElementById('btn-obs').classList.toggle('ring-emerald-300', status.enabled);
}
async function refreshObs() { renderObs(await window.electronAPI.obsGetStatus()); }
async function setObs(patch) { renderObs(await window.electronAPI.obsSet(patch), true); }
async function openObsWindow() { renderObs(await window.electronAPI.obsOpenWindow()); }
async function copyObsUrl() {
    await navigator.clipboard.writeText(document.getElementById('obs-url').value);
    showLiveNotice('Đã sao chép địa chỉ phụ đề.');
}
function toggleObsSizeMenu(open) {
    document.getElementById('obs-size-menu').style.display = open ? 'block' : 'none';
    document.getElementById('obs-size-btn').setAttribute('aria-expanded', String(open));
}
// Cỡ chữ: ô số + đúng danh sách cỡ của Edit Song. Nền sau chữ: phần trăm tự chỉnh.
(function initObsControls() {
    const menu = document.getElementById('obs-size-menu');
    document.querySelectorAll('#size-dropdown-menu .size-dropdown-item').forEach((source) => {
        const value = Number(source.textContent);
        const item = document.createElement('div');
        item.className = 'size-dropdown-item';
        item.textContent = String(value);
        item.addEventListener('click', () => { toggleObsSizeMenu(false); setObs({ size: value }); });
        menu.appendChild(item);
    });
    document.getElementById('obs-size-btn').addEventListener('click', () => toggleObsSizeMenu(menu.style.display !== 'block'));
    window.addEventListener('mousedown', (e) => { if (!document.getElementById('obs-size-control').contains(e.target)) toggleObsSizeMenu(false); });
    document.getElementById('obs-size').addEventListener('change', (e) => setObs({ size: e.target.value }));
    const band = document.getElementById('obs-band'), bandValue = document.getElementById('obs-band-value');
    band.addEventListener('input', () => { bandValue.value = band.value; });
    band.addEventListener('change', () => setObs({ bandOpacity: Number(band.value) }));
    bandValue.addEventListener('change', () => setObs({ bandOpacity: bandValue.value }));
})();
function openObsModal() {
    document.getElementById('obs-modal').style.display = 'flex';
    refreshObs();
    clearInterval(obsPollTimer);
    obsPollTimer = setInterval(refreshObs, 2000);   // thấy ngay khi OBS kết nối
}
function closeObsModal() {
    clearInterval(obsPollTimer);
    toggleObsSizeMenu(false);
    document.getElementById('obs-modal').style.display = 'none';
}
refreshObs().catch(() => {});

async function toggleLiveWindow() {
    if (isLiveWindowOpen) {
        await window.electronAPI.closeLiveWindow();
        isLiveWindowOpen = false;
    } else {
        // Một màn hình: cửa sổ Live nhỏ đúng bằng khung Screen Monitor (tọa độ trong trang, main đổi ra màn hình).
        const container = document.getElementById('media-monitor-output-box')
            || document.getElementById('live-slides-container');
        const rect = container ? container.getBoundingClientRect() : null;
        const anchor = rect && rect.width > 0 && rect.height > 0
            ? { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
            : null;

        const openResult = await window.electronAPI.openLiveWindow(anchor);
        if (openResult && openResult.opened === false) {
            if (openResult.reason === 'external-required') {
                alert('Kết nối với màn hình chiếu để xem.');
                return;
            }
            alert(openResult.error || 'Không thể mở Screen Live.');
            return;
        }
        isLiveWindowOpen = true;
        if (openResult && openResult.windowed) {
            showLiveNotice('Chưa thấy TV/màn phụ: Screen Live đang hiện khung nhỏ. Cắm HDMI rồi nhấn Win+P chọn "Extend", màn chiếu sẽ tự chuyển sang TV.');
        }
        // Send current live content immediately after opening
        setTimeout(() => {
            if (liveSlides.length > 0 && currentLiveIndex >= 0) {
                const slide = liveSlides[currentLiveIndex];
                const scheduleItem = schedule[currentLiveScheduleIndex];
                const background = currentLiveBackground
                    || currentPreviewBackground
                    || (scheduleItem && scheduleItem.background)
                    || null;
                sendToLiveWindow({
                    text: slide.content,
                    background: background
                });
            }
        }, 500); // wait for live window to load
    }
}

// --- Keyboard Support ---
// Hộp thoại/menu đang mở: phím không kèm Ctrl/Cmd (mũi tên, Space, Delete, Esc…) KHÔNG được điều khiển màn Live
// hay Schedule phía sau. Ghi trạng thái ở pha capture vì có hộp tự đóng bằng Esc trước khi phím tới đây.
const OVERLAY_SELECTOR = '#settings-modal, #shortcuts-modal, #obs-modal, #stg-qr-modal, #song-editor-modal, #bandGateModal, #bandPanel.open #bpConn, #context-menu, .ws-dialog-ov';
const hasOpenOverlay = () => Array.from(document.querySelectorAll(OVERLAY_SELECTOR)).some((el) => el.getClientRects().length > 0);
window.addEventListener('keydown', (e) => { e.overlayWasOpen = hasOpenOverlay(); }, true);

// Esc đóng hộp trên cùng (các hộp còn lại tự xử lý Esc của mình).
function closeTopOverlay() {
    const shown = (id) => { const el = document.getElementById(id); return !!el && el.getClientRects().length > 0; };
    if (shown('stg-qr-modal')) closeBandQrModal();
    else if (shown('context-menu')) hideContextMenu();
    else if (shown('shortcuts-modal')) closeShortcutsModal();
    else if (shown('obs-modal')) closeObsModal();
    else if (shown('settings-modal') && !shown('song-editor-modal')) closeSettings();
}

window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) || document.activeElement.isContentEditable) return;   // đang gõ: Esc không đóng hộp (tránh mất phần đang sửa)
    if (e.overlayWasOpen && e.key === 'Escape' && !e.defaultPrevented) { closeTopOverlay(); return; }
    if (e.overlayWasOpen && !(e.ctrlKey || e.metaKey)) return;
    const combo = eventToCombo(e);
    const action = shortcutActionMap[combo];
    if (action) {
        e.preventDefault();
        executeAction(action);
        return;
    }

    const keys = globalSettings.shortcuts || {};
    if (e.overlayWasOpen) return;
    if (pptLive) {   // tiến/lùi = một lần bấm trong PowerPoint (hiệu ứng từng dòng), không phải nhảy cả slide
        const next = e.key === keys.nextSlide || e.key === 'PageDown' || (keys.nextSlide === 'ArrowRight' && (e.key === 'ArrowDown' || e.key === ' '));
        const prev = e.key === keys.prevSlide || e.key === 'PageUp' || (keys.prevSlide === 'ArrowLeft' && e.key === 'ArrowUp');
        if (next || prev) { pptCommand(next ? 'next' : 'prev'); e.preventDefault(); return; }
    }
    if (liveSlides.length > 0) {
        if (e.key === keys.nextSlide || (keys.nextSlide === 'ArrowRight' && (e.key === 'ArrowDown' || e.key === ' '))) {
            if (currentLiveIndex < liveSlides.length - 1) goLiveSlide(currentLiveIndex + 1);
            e.preventDefault();
        } else if (e.key === keys.prevSlide || (keys.prevSlide === 'ArrowLeft' && e.key === 'ArrowUp')) {
            if (currentLiveIndex > 0) goLiveSlide(currentLiveIndex - 1);
            e.preventDefault();
        } else if (e.key === keys.clearScreen) {
            setLiveCleared(true);   // Esc chỉ BẬT: bấm Esc vội hai lần không làm chữ hiện lại
            e.preventDefault();
        }
    }
});

async function updateCpuUsage() {
    try {
        const usage = await window.electronAPI.getCpuUsage();
        const cpuDisplay = document.getElementById('cpu-usage-display');
        if (cpuDisplay) {
            cpuDisplay.innerText = `CPU: ${usage}%`;
        }
    } catch (e) {
        console.error('Failed to update CPU usage:', e);
    }
}

// Initialize CPU update loop
updateCpuUsage();
setInterval(updateCpuUsage, 3000);

function scaleAllCanvases() {
    scaleVirtualCanvas('preview-virtual-canvas', 'preview-output-box');
    scaleVirtualCanvas('media-monitor-virtual-canvas', 'media-monitor-output-box');
    if (document.getElementById('song-editor-modal') && document.getElementById('song-editor-modal').style.display === 'flex') {
        scaleVirtualCanvas('editor-virtual-canvas', 'editor-preview-box');
    }
    if (document.getElementById('style-template-manager-modal') && document.getElementById('style-template-manager-modal').style.display === 'flex') {
        scaleVirtualCanvas('style-template-preview-canvas', 'style-template-preview-box');
    }
}

let _resizeTimer = null;
window.addEventListener('resize', () => {
    clearTimeout(_resizeTimer);
    _resizeTimer = setTimeout(scaleAllCanvases, 80);
});

function setupEditorTextBoxInteraction() {
    const textBox = document.getElementById('editor-text-box');
    const container = document.getElementById('editor-preview-box');
    if (!textBox || !container) return;

    // Remove old handles
    textBox.querySelectorAll('.resize-handle').forEach(h => h.remove());

    // Add resize handles
    ['e', 'w', 'se', 'sw'].forEach(dir => {
        const handle = document.createElement('div');
        handle.className = `resize-handle ${dir}`;
        textBox.appendChild(handle);
        handle.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            beginTextBoxResize(e, dir, textBox, container);
        });
    });

    // Drag via drag-handle — element này KHÔNG bị remove/recreate
    // như resize handles ở trên (nó cố định trong HTML), nên phải tự
    // gỡ listener cũ trước khi gắn lại, nếu không mỗi lần mở Song
    // Editor sẽ chồng thêm 1 listener 'mousedown' (rò rỉ, mỗi lần kéo
    // sau đó kích hoạt N lần beginTextBoxDrag chồng nhau).
    const dragHandle = document.getElementById('editor-drag-handle');
    if (dragHandle) {
        if (dragHandle._dragMousedownHandler) {
            dragHandle.removeEventListener('mousedown', dragHandle._dragMousedownHandler);
        }
        dragHandle._dragMousedownHandler = (e) => {
            e.preventDefault();
            beginTextBoxDrag(e, textBox, container);
        };
        dragHandle.addEventListener('mousedown', dragHandle._dragMousedownHandler);
    }
}

// Hệ toạ độ ẢO của khung xem trước là 960x540 (xem scaleVirtualCanvas, positionTextBox, live.html) — KHÔNG phải
// 1920x1080. Mã cũ tính theo 1920x1080 nên (1) lần kéo đầu, khi khung đang canh giữa/trên/dưới chưa có toạ độ,
// vị trí khởi đầu bị suy ra sai → khung nhảy sang chỗ khác rồi mới theo chuột; (2) tỉ lệ chuột→khung sai gấp đôi.
const EDITOR_VIRTUAL_W = 960;
const EDITOR_VIRTUAL_H = 540;

function getEditorCanvasScale(container) {
    const canvas = document.getElementById('editor-virtual-canvas');
    const r = canvas ? canvas.getBoundingClientRect() : null;
    if (r && r.width > 0) return r.width / EDITOR_VIRTUAL_W;   // tỉ lệ thật đang hiển thị (đã gồm transform scale)
    return Math.min(container.clientWidth / EDITOR_VIRTUAL_W, container.clientHeight / EDITOR_VIRTUAL_H) || 1;
}

// ĐO vị trí hiển thị thật của khung chữ (đã tính cả canh giữa translateY(-50%)) rồi đổi sang đơn vị ảo, thay vì suy ra
// từ editorStyle — nên bắt đầu kéo/đổi cỡ từ ĐÚNG chỗ đang thấy, bất kể khung đang canh theo kiểu nào.
function getTextBoxPixelPos(textBox) {
    const container = document.getElementById('editor-preview-box');
    const canvas = document.getElementById('editor-virtual-canvas');
    const cr = canvas.getBoundingClientRect();
    const tr = textBox.getBoundingClientRect();
    const scale = getEditorCanvasScale(container);
    return {
        top: (tr.top - cr.top) / scale,
        left: (tr.left - cr.left) / scale,
        width: textBox.offsetWidth
    };
}

function beginTextBoxDrag(e, textBox, container) {
    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const { top: startTop, left: startLeft, width: startWidth } = getTextBoxPixelPos(textBox);

    const onMove = (ev) => {
        const scale = getEditorCanvasScale(container);
        const dx = (ev.clientX - startMouseX) / scale;
        const dy = (ev.clientY - startMouseY) / scale;
        const newTop = Math.max(0, Math.min(EDITOR_VIRTUAL_H - textBox.offsetHeight, startTop + dy));
        const newLeft = Math.max(0, Math.min(EDITOR_VIRTUAL_W - startWidth, startLeft + dx));
        if (!editorStyle.textBox) editorStyle.textBox = {};
        editorStyle.textBox.top = newTop;
        editorStyle.textBox.left = newLeft;
        editorStyle.textBox.width = startWidth;
        positionTextBox(textBox, editorStyle);
    };

    const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        seOnStyleApplied();
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
}

function beginTextBoxResize(e, dir, textBox, container) {
    const startMouseX = e.clientX;
    const { top: startTop, left: startLeft, width: startWidth } = getTextBoxPixelPos(textBox);

    const onMove = (ev) => {
        const scale = getEditorCanvasScale(container);
        const dx = (ev.clientX - startMouseX) / scale;
        let newLeft = startLeft;
        let newWidth = startWidth;

        if (dir === 'e' || dir === 'se') {
            newWidth = Math.max(200, startWidth + dx);
        } else if (dir === 'w' || dir === 'sw') {
            newWidth = Math.max(200, startWidth - dx);
            newLeft = startLeft + (startWidth - newWidth);
        }

        if (!editorStyle.textBox) editorStyle.textBox = {};
        editorStyle.textBox.left = newLeft;
        editorStyle.textBox.width = newWidth;
        if (editorStyle.textBox.top == null) editorStyle.textBox.top = startTop;
        positionTextBox(textBox, editorStyle);
    };

    const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        seOnStyleApplied();
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
}
