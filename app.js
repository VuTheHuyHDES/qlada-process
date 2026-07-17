/* =========================================================================
   APP.JS - CLIENT-SIDE LOGIC FOR SPAMD SCHEDULE ANALYZER
   ========================================================================= */

// --- Security Users Database ---
const USERS_DB = {
    "admin": { password: "123456", displayName: "Administrator", role: "Quản trị viên", fullAccess: true },
    "vuthehuy": { password: "huyyu123", displayName: "Vũ Thế Huy", role: "Quản lý dự án", fullAccess: true },
    "kisu1": { password: "kisu123", displayName: "Nguyễn Văn A", role: "Kỹ sư thiết kế", fullAccess: false },
    "giamsat1": { password: "gs123", displayName: "Trần Văn B", role: "Kỹ sư giám sát", fullAccess: false },
    "khach1": { password: "guest123", displayName: "Đối tác dự án", role: "Khách xem", fullAccess: false }
};

// --- Global App State ---
let appState = {
    tasks: [],
    analysisMap: {}, // Key: ActivityID, Value: { s, p, a, m, d, owner }
    activeTaskId: null,
    currentView: 'dashboard-view',
    theme: 'dark',
    chartInstance: null,
    currentUser: null,
    isGanttDragging: false
};

// --- Sample Data (Project Control Schedule) ---
const sampleTasks = [
    { id: "MS-1010", wbs: "VS.SIG.DESIGN", name: "Site Handover & Survey Started", type: "Start Milestone", start: "2026-03-01", finish: "2026-03-01", duration: 0, float: 15, predecessors: "", successors: "ACT-1020", status: "Completed" },
    { id: "ACT-1020", wbs: "VS.SIG.DESIGN", name: "Prepare Preliminary Signaling Design Documents", type: "Task Dependent", start: "2026-03-02", finish: "2026-05-15", duration: 75, float: 0, predecessors: "MS-1010", successors: "ACT-1030", status: "Completed" },
    { id: "ACT-1030", wbs: "VS.SIG.DESIGN", name: "System Design Approval Process", type: "Task Dependent", start: "2026-05-16", finish: "2026-06-30", duration: 45, float: 0, predecessors: "ACT-1020", successors: "MS-1020", status: "In Progress" },
    { id: "MS-1020", wbs: "VS.SIG.DESIGN", name: "System Design Approved Milestone", type: "Finish Milestone", start: "2026-06-30", finish: "2026-06-30", duration: 0, float: 0, predecessors: "ACT-1030", successors: "ACT-1040", status: "Not Started" },
    { id: "ACT-1040", wbs: "VS.SIG.PROC", name: "Procurement of Westrace MKII cabinets & RBC simulator", type: "Task Dependent", start: "2026-07-01", finish: "2026-10-15", duration: 107, float: 12, predecessors: "MS-1020", successors: "MS-1030", status: "Not Started" },
    { id: "MS-1030", wbs: "VS.SIG.PROC", name: "Signaling Equipment Procurement Completed", type: "Finish Milestone", start: "2026-10-15", finish: "2026-10-15", duration: 0, float: 12, predecessors: "ACT-1040", successors: "ACT-1060", status: "Not Started" },
    { id: "ACT-1050", wbs: "VS.SIG.CIVIL", name: "Civil Works - Signaling Rooms Ready (OCC & Stations)", type: "Task Dependent", start: "2026-08-01", finish: "2026-10-31", duration: 91, float: 0, predecessors: "MS-1020", successors: "MS-1040", status: "Not Started" },
    { id: "MS-1040", wbs: "VS.SIG.CIVIL", name: "Signaling Rooms Handed Over for Installation", type: "Start Milestone", start: "2026-11-01", finish: "2026-11-01", duration: 0, float: 0, predecessors: "ACT-1050", successors: "ACT-1060", status: "Not Started" },
    { id: "ACT-1060", wbs: "VS.SIG.INST", name: "Indoor Equipment Installation (Westrace cabinets, RBC, PDC)", type: "Task Dependent", start: "2026-11-02", finish: "2027-02-28", duration: 118, float: 0, predecessors: "MS-1030, MS-1040", successors: "MS-1050", status: "Not Started" },
    { id: "MS-1050", wbs: "VS.SIG.INST", name: "Indoor Equipment Lắp đặt Hoàn thành", type: "Finish Milestone", start: "2027-02-28", finish: "2027-02-28", duration: 0, float: 0, predecessors: "ACT-1060", successors: "ACT-1070", status: "Not Started" },
    { id: "ACT-1070", wbs: "VS.SIG.INST", name: "Outdoor Wayside Installation (Switches S700K, ACM 250, Balise)", type: "Task Dependent", start: "2027-03-01", finish: "2027-06-30", duration: 121, float: 0, predecessors: "MS-1050", successors: "MS-1060", status: "Not Started" },
    { id: "MS-1060", wbs: "VS.SIG.INST", name: "Outdoor Wayside Installation Completed", type: "Finish Milestone", start: "2027-06-30", finish: "2027-06-30", duration: 0, float: 0, predecessors: "ACT-1070", successors: "ACT-1080", status: "Not Started" },
    { id: "ACT-1080", wbs: "VS.SIG.TEST", name: "Local Testing & Commissioning (Wayside static loop tests)", type: "Task Dependent", start: "2027-07-01", finish: "2027-09-30", duration: 91, float: 5, predecessors: "MS-1060", successors: "MS-1070", status: "Not Started" },
    { id: "MS-1070", wbs: "VS.SIG.TEST", name: "Local Testing & Commissioning Completed", type: "Finish Milestone", start: "2027-09-30", finish: "2027-09-30", duration: 0, float: 5, predecessors: "ACT-1080", successors: "ACT-1090", status: "Not Started" },
    { id: "ACT-1090", wbs: "VS.SIG.TEST", name: "System Integration Testing (Train OBU & Wayside Dynamic Tests)", type: "Task Dependent", start: "2027-10-01", finish: "2027-12-15", duration: 75, float: 0, predecessors: "MS-1070", successors: "MS-1080", status: "Not Started" },
    { id: "MS-1080", wbs: "VS.SIG.TEST", name: "System Integration Testing Completed", type: "Finish Milestone", start: "2027-12-15", finish: "2027-12-15", duration: 0, float: 0, predecessors: "ACT-1090", successors: "ACT-1100", status: "Not Started" },
    { id: "ACT-1100", wbs: "VS.SIG.TRIAL", name: "Trial Running Phase (ATO GoA2 & Operational Drills)", type: "Task Dependent", start: "2027-12-16", finish: "2028-03-15", duration: 90, float: 0, predecessors: "MS-1080", successors: "MS-1090", status: "Not Started" },
    { id: "MS-1090", wbs: "VS.SIG.TRIAL", name: "Trial Running Completed", type: "Finish Milestone", start: "2028-03-15", finish: "2028-03-15", duration: 0, float: 0, predecessors: "ACT-1100", successors: "ACT-1110", status: "Not Started" },
    { id: "ACT-1110", wbs: "VS.SIG.SAFETY", name: "Safety Assessment & SIL 4 Certification Process", type: "Task Dependent", start: "2028-03-16", finish: "2028-05-30", duration: 75, float: 0, predecessors: "MS-1090", successors: "MS-1100", status: "Not Started" },
    { id: "MS-1100", wbs: "VS.SIG.SAFETY", name: "Safety Case & SIL 4 Certification Approved", type: "Finish Milestone", start: "2028-05-30", finish: "2028-05-30", duration: 0, float: 0, predecessors: "ACT-1110", successors: "ACT-1120", status: "Not Started" },
    { id: "ACT-1120", wbs: "VS.SIG.OPS", name: "Final Preparation for Commercial Operations", type: "Task Dependent", start: "2028-05-31", finish: "2028-06-30", duration: 30, float: 0, predecessors: "MS-1100", successors: "MS-1200", status: "Not Started" },
    { id: "MS-1200", wbs: "VS.SIG.OPS", name: "REVENUE SERVICE DATE (COMMERCIAL OPERATION)", type: "Finish Milestone", start: "2028-06-30", finish: "2028-06-30", duration: 0, float: 0, predecessors: "ACT-1120", successors: "", status: "Not Started" }
];

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
    initSecurity();
    initSidebarToggle();
    initNavigation();
    initTheme();
    initFileUpload();
    initEventListeners();
    updateDashboard();
});

// --- Security & Authentication Logic ---
function initSecurity() {
    const loginOverlay = document.getElementById("login-overlay");
    const usernameInput = document.getElementById("login-username");
    const passwordInput = document.getElementById("login-password");
    const errorMsg = document.getElementById("login-error-msg");
    const loginBtn = document.getElementById("btn-login-submit");
    const logoutBtn = document.getElementById("btn-logout");

    // Restore Session
    const savedUser = sessionStorage.getItem("loggedInUser");
    if (savedUser) {
        try {
            appState.currentUser = JSON.parse(savedUser);
            loginOverlay.style.display = "none";
            updateUserProfileUI();
            applySecurityRestrictions();
        } catch (e) {
            sessionStorage.removeItem("loggedInUser");
        }
    }

    // Login Submit Action
    function handleLogin() {
        const u = usernameInput.value.trim().toLowerCase();
        const p = passwordInput.value;

        if (!u || !p) {
            errorMsg.innerText = "Vui lòng nhập đầy đủ tài khoản và mật khẩu!";
            return;
        }

        const user = USERS_DB[u];
        if (user && user.password === p) {
            // Success
            errorMsg.innerText = "";
            appState.currentUser = {
                username: u,
                displayName: user.displayName,
                role: user.role,
                fullAccess: user.fullAccess
            };
            sessionStorage.setItem("loggedInUser", JSON.stringify(appState.currentUser));
            
            // Fade out overlay
            loginOverlay.style.opacity = "0";
            setTimeout(() => {
                loginOverlay.style.display = "none";
            }, 300);

            updateUserProfileUI();
            applySecurityRestrictions();
            usernameInput.value = "";
            passwordInput.value = "";
        } else {
            errorMsg.innerText = "Tài khoản hoặc mật khẩu không chính xác!";
        }
    }

    loginBtn.addEventListener("click", handleLogin);
    
    // Allow enter key to submit
    passwordInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") handleLogin();
    });
    usernameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") handleLogin();
    });

    // Logout Action
    logoutBtn.addEventListener("click", () => {
        if (confirm("Bạn có chắc chắn muốn đăng xuất khỏi hệ thống?")) {
            sessionStorage.removeItem("loggedInUser");
            appState.currentUser = null;
            location.reload(); // Hard reload to clear all in-memory states
        }
    });
}

function updateUserProfileUI() {
    if (appState.currentUser) {
        document.getElementById("user-display-name").innerText = appState.currentUser.displayName;
        document.getElementById("user-display-role").innerText = appState.currentUser.role;
    }
}

function applySecurityRestrictions() {
    const printBtn = document.getElementById("btn-print-report");
    const excelBtn = document.getElementById("btn-export-excel");
    const previewContainer = document.getElementById("print-preview-container");

    if (!appState.currentUser) return;

    if (appState.currentUser.fullAccess) {
        // Full access (admin, vuthehuy)
        if (printBtn) printBtn.style.display = "inline-flex";
        if (excelBtn) excelBtn.style.display = "inline-flex";
        
        if (previewContainer) {
            previewContainer.classList.remove("no-select");
            previewContainer.classList.remove("restricted-watermark");
        }

        // Remove keyboard and copy block listeners
        document.removeEventListener("copy", blockCopyEvent);
        document.removeEventListener("cut", blockCopyEvent);
        document.removeEventListener("contextmenu", blockContextMenu);
        document.removeEventListener("keydown", blockKeyboardShortcuts);
    } else {
        // Restricted access (other accounts)
        if (printBtn) printBtn.style.display = "none";
        if (excelBtn) excelBtn.style.display = "none";

        if (previewContainer) {
            previewContainer.classList.add("no-select");
            previewContainer.classList.add("restricted-watermark");
        }

        // Apply global event blockers
        document.addEventListener("copy", blockCopyEvent);
        document.addEventListener("cut", blockCopyEvent);
        document.addEventListener("contextmenu", blockContextMenu);
        document.addEventListener("keydown", blockKeyboardShortcuts);
    }
}

function blockCopyEvent(e) {
    e.preventDefault();
    alert("Bảo mật: Tài khoản của bạn không có quyền sao chép (copy) báo cáo tiến độ!");
    return false;
}

function blockContextMenu(e) {
    e.preventDefault();
    return false;
}

function blockKeyboardShortcuts(e) {
    // Block Ctrl+C (67), Ctrl+X (88), Ctrl+P (80), F12 (123), Ctrl+Shift+I (73)
    if (e.ctrlKey && (e.keyCode === 67 || e.keyCode === 88 || e.keyCode === 80 || e.keyCode === 83)) {
        e.preventDefault();
        alert("Bảo mật: Phím tắt sao chép và in ấn bị khóa trên tài khoản của bạn!");
        return false;
    }
    if (e.keyCode === 123) {
        e.preventDefault();
        return false;
    }
}

// --- Navigation ---
function initNavigation() {
    const menuItems = document.querySelectorAll(".menu-item");
    menuItems.forEach(item => {
        item.addEventListener("click", (e) => {
            e.preventDefault();
            const target = item.getAttribute("data-target");
            
            // Switch active menu
            menuItems.forEach(mi => mi.classList.remove("active"));
            item.classList.add("active");
            
            // Switch views
            document.querySelectorAll(".view-section").forEach(view => {
                view.classList.remove("active");
            });
            document.getElementById(target).classList.add("active");
            
            // Update title
            const titles = {
                'dashboard-view': 'Bảng điều khiển dự án',
                'upload-view': 'Nhập dữ liệu tiến độ dự án',
                'schedule-view': 'Danh sách công việc & Mốc kiểm soát',
                'gantt-view': 'Biểu đồ Gantt trực quan hóa tiến độ',
                'analysis-view': 'Phân tích kỹ thuật theo mô hình SPAMD',
                'report-view': 'Xuất báo cáo tiến độ SPAMD'
            };
            document.getElementById("navbar-title").innerText = titles[target] || 'Bảng phân tích tiến độ dự án';
            
            appState.currentView = target;
            
            // View specific refreshes
            if (target === 'dashboard-view') {
                updateDashboard();
            } else if (target === 'schedule-view') {
                populateTable();
            } else if (target === 'gantt-view') {
                renderGanttChart();
            } else if (target === 'analysis-view') {
                populateAnalysisView();
            } else if (target === 'report-view') {
                generateReportPreview();
            }
        });
    });
}

// --- Sidebar Collapse/Expand Toggle ---
function initSidebarToggle() {
    const toggleBtn = document.getElementById("btn-sidebar-toggle");
    const container = document.querySelector(".app-container");
    
    const isCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
    if (isCollapsed) {
        container.classList.add("collapsed");
    }
    
    toggleBtn.addEventListener("click", () => {
        container.classList.toggle("collapsed");
        const nowCollapsed = container.classList.contains("collapsed");
        localStorage.setItem("sidebarCollapsed", nowCollapsed);
        
        setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
        }, 300);
    });
}

// --- Light/Dark Theme ---
function initTheme() {
    const toggleBtn = document.getElementById("btn-theme-toggle");
    toggleBtn.addEventListener("click", () => {
        if (appState.theme === 'dark') {
            document.body.setAttribute("data-theme", "light");
            toggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
            appState.theme = 'light';
        } else {
            document.body.removeAttribute("data-theme");
            toggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
            appState.theme = 'dark';
        }
        if (appState.currentView === 'dashboard-view') {
            updateDashboard();
        }
    });
}

// --- Event Listeners ---
function initEventListeners() {
    // Paste data processing
    document.getElementById("btn-process-paste").addEventListener("click", processPastedData);
    document.getElementById("btn-clear-paste").addEventListener("click", () => {
        document.getElementById("paste-area").value = "";
    });

    // Sample data loading
    document.getElementById("btn-load-sample").addEventListener("click", () => {
        appState.tasks = JSON.parse(JSON.stringify(sampleTasks));
        initializeDefaultAnalysis();
        updateDashboard();
        alert("Đã tải thành công 22 công việc tiến độ mẫu để phân tích!");
        document.getElementById("menu-schedule").click();
    });

    // Table search & filter
    document.getElementById("table-search").addEventListener("input", populateTable);
    document.getElementById("filter-type").addEventListener("change", populateTable);
    document.getElementById("filter-path").addEventListener("change", populateTable);

    // Analysis sidebar search
    document.getElementById("analysis-task-search").addEventListener("input", populateAnalysisTaskList);

    // Save SPAMD analysis
    document.getElementById("btn-save-analysis").addEventListener("click", saveSpamdAnalysis);

    // Auto-analyze button
    document.getElementById("btn-auto-analyze").addEventListener("click", runAutoAnalysisForActiveTask);

    // Export Excel
    document.getElementById("btn-export-excel").addEventListener("click", exportToExcel);
    
    // Print report
    document.getElementById("btn-print-report").addEventListener("click", () => {
        window.print();
    });

    // Gantt Filters
    document.getElementById("gantt-filter-type").addEventListener("change", renderGanttChart);
    document.getElementById("gantt-filter-path").addEventListener("change", renderGanttChart);

    // Gantt Actions
    document.getElementById("btn-print-gantt").addEventListener("click", () => {
        document.body.classList.add("printing-gantt-active");
        window.print();
        setTimeout(() => {
            document.body.classList.remove("printing-gantt-active");
        }, 1000);
    });
    document.getElementById("btn-export-gantt").addEventListener("click", exportGanttToExcel);

    // Gantt Drag to Scroll
    const ganttPanel = document.getElementById("gantt-right-scrollable");
    let isDown = false;
    let startX;
    let scrollLeft;

    ganttPanel.addEventListener("mousedown", (e) => {
        isDown = true;
        appState.isGanttDragging = false;
        ganttPanel.style.cursor = "grabbing";
        startX = e.pageX - ganttPanel.offsetLeft;
        scrollLeft = ganttPanel.scrollLeft;
    });

    ganttPanel.addEventListener("mouseleave", () => {
        isDown = false;
        ganttPanel.style.cursor = "grab";
    });

    ganttPanel.addEventListener("mouseup", () => {
        isDown = false;
        ganttPanel.style.cursor = "grab";
    });

    ganttPanel.addEventListener("mousemove", (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - ganttPanel.offsetLeft;
        const walk = (x - startX) * 1.5;
        if (Math.abs(walk) > 5) {
            appState.isGanttDragging = true;
        }
        ganttPanel.scrollLeft = scrollLeft - walk;
    });
}

// --- File Upload & Drag-Drop ---
function initFileUpload() {
    const dropZone = document.getElementById("drop-zone");
    const fileInput = document.getElementById("file-input");
    const fileInfoBox = document.getElementById("file-info-box");
    const fileName = document.getElementById("file-name");
    const fileSize = document.getElementById("file-size");
    const parseBtn = document.getElementById("btn-parse-file");
    
    let uploadedFile = null;

    dropZone.addEventListener("click", () => fileInput.click());

    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.style.borderColor = "var(--primary)";
        dropZone.style.backgroundColor = "rgba(0, 180, 216, 0.04)";
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.style.borderColor = "var(--border-color)";
        dropZone.style.backgroundColor = "transparent";
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.style.borderColor = "var(--border-color)";
        dropZone.style.backgroundColor = "transparent";
        
        if (e.dataTransfer.files.length > 0) {
            handleFileSelection(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener("change", (e) => {
        if (fileInput.files.length > 0) {
            handleFileSelection(fileInput.files[0]);
        }
    });

    function handleFileSelection(file) {
        uploadedFile = file;
        fileName.innerText = file.name;
        fileSize.innerText = (file.size / 1024).toFixed(1) + " KB";
        fileInfoBox.style.display = "flex";
    }

    parseBtn.addEventListener("click", () => {
        if (!uploadedFile) return;
        const reader = new FileReader();

        if (uploadedFile.name.endsWith('.csv')) {
            reader.onload = function(e) {
                parseCSV(e.target.result);
            };
            reader.readAsText(uploadedFile);
        } else {
            reader.onload = function(e) {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, {type: 'array'});
                // Search for the sheet named 'TASK' (case-insensitive) as P6 exports usually have multiple sheets (like USER, TASK, TASKPRED)
                let sheetName = workbook.SheetNames.find(name => name.toUpperCase() === 'TASK');
                if (!sheetName) {
                    sheetName = workbook.SheetNames[0];
                }
                const worksheet = workbook.Sheets[sheetName];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, {header: 1});
                parseExcelJSON(jsonData);
            };
            reader.readAsArrayBuffer(uploadedFile);
        }
    });
}

// --- File Parsers ---
function parseExcelJSON(rows) {
    if (rows.length < 2) {
        alert("File Excel rỗng hoặc không đúng định dạng!");
        return;
    }

    // Try to find headers robustly (handles sparse arrays and empty cells)
    let headerRowIdx = -1;
    for (let r = 0; r < Math.min(15, rows.length); r++) {
        const row = rows[r];
        if (!row || row.length === 0) continue;
        let rowText = "";
        for (let c = 0; c < row.length; c++) {
            if (row[c] !== null && row[c] !== undefined) {
                rowText += String(row[c]).toLowerCase() + " ";
            }
        }
        if (rowText.includes('activity id') || rowText.includes('task_code') || rowText.includes('activity name') || rowText.includes('task_name')) {
            headerRowIdx = r;
            break;
        }
    }

    if (headerRowIdx === -1) {
        alert("Không tìm thấy dòng tiêu đề (chứa Activity ID hoặc task_code) trong tệp Excel!");
        return;
    }

    const headers = rows[headerRowIdx].map(h => h ? String(h).trim().toLowerCase() : "");
    
    // Map column indices supporting both P6 DB column names and User-friendly names
    const colMap = {
        id: headers.findIndex(h => h.includes('activity id') || h.includes('mã') || h === 'id' || h === 'task_code'),
        wbs: headers.findIndex(h => h.includes('wbs') || h === 'wbs_short_name' || h === 'wbs_id'),
        name: headers.findIndex(h => h.includes('activity name') || h.includes('tên công việc') || h.includes('name') || h.includes('tên mốc') || h === 'task_name'),
        type: headers.findIndex(h => h.includes('activity type') || h.includes('loại') || h === 'task_type'),
        start: headers.findIndex(h => h.includes('start') || h.includes('bắt đầu') || h === 'target_start_date' || h === 'act_start_date'),
        finish: headers.findIndex(h => h.includes('finish') || h.includes('kết thúc') || h.includes('hoàn thành') || h === 'target_end_date' || h === 'act_end_date'),
        duration: headers.findIndex(h => h.includes('duration') || h.includes('thời gian') || h === 'target_durt' || h === 'remain_durt_hr_cnt'),
        float: headers.findIndex(h => h.includes('total float') || h.includes('dự phòng') || h === 'float' || h === 'total_float_hr_cnt'),
        predecessors: headers.findIndex(h => h.includes('predecessor') || h === 'predecessor_list'),
        successors: headers.findIndex(h => h.includes('successor') || h === 'successor_list'),
        status: headers.findIndex(h => h.includes('status') || h.includes('trạng thái') || h === 'status_code')
    };

    if (colMap.id === -1 || colMap.name === -1) {
        alert("Không tìm thấy cột 'Activity ID' hoặc 'Activity Name' trong tệp Excel. Vui lòng định dạng lại tiêu đề cột.");
        return;
    }

    let parsedTasks = [];
    for (let r = headerRowIdx + 1; r < rows.length; r++) {
        const row = rows[r];
        if (!row || row.length === 0 || !row[colMap.id]) continue;

        // Skip the secondary P6 user-friendly header row if we are looping
        const idVal = String(row[colMap.id]).trim().toLowerCase();
        if (idVal === "activity id" || idVal === "task_code" || idVal === "activity_id" || idVal === "id" || idVal === "activity status" || idVal === "status_code") {
            continue;
        }

        let task = {
            id: String(row[colMap.id]).trim(),
            wbs: colMap.wbs !== -1 && row[colMap.wbs] ? String(row[colMap.wbs]).trim() : "VS.SIG",
            name: String(row[colMap.name]).trim(),
            type: colMap.type !== -1 && row[colMap.type] ? String(row[colMap.type]).trim() : "Task Dependent",
            start: colMap.start !== -1 && row[colMap.start] ? formatDateCell(row[colMap.start]) : "",
            finish: colMap.finish !== -1 && row[colMap.finish] ? formatDateCell(row[colMap.finish]) : "",
            duration: (() => {
                if (colMap.duration === -1 || isNaN(row[colMap.duration])) return 0;
                const rawDur = Number(row[colMap.duration]);
                const durHeader = headers[colMap.duration] || "";
                if (durHeader.includes('hour') || durHeader === 'target_durt' || durHeader === 'remain_durt_hr_cnt') {
                    return Math.round(rawDur / 8);
                }
                return rawDur;
            })(),
            float: colMap.float !== -1 && !isNaN(row[colMap.float]) ? Number(row[colMap.float]) : 0,
            predecessors: colMap.predecessors !== -1 && row[colMap.predecessors] ? String(row[colMap.predecessors]).trim() : "",
            successors: colMap.successors !== -1 && row[colMap.successors] ? String(row[colMap.successors]).trim() : "",
            status: colMap.status !== -1 && row[colMap.status] ? String(row[colMap.status]).trim() : "Not Started"
        };
        parsedTasks.push(task);
    }

    appState.tasks = parsedTasks;
    initializeDefaultAnalysis();
    updateDashboard();
    alert(`Nhập thành công ${parsedTasks.length} công việc từ tệp Excel!`);
    document.getElementById("menu-schedule").click();
}

function parseCSV(text) {
    const lines = text.split('\n');
    let rows = lines.map(line => line.split(',').map(cell => cell.replace(/^"(.*)"$/, '$1').trim()));
    parseExcelJSON(rows);
}

function processPastedData() {
    const text = document.getElementById("paste-area").value.trim();
    if (!text) {
        alert("Vui lòng dán dữ liệu bảng trước!");
        return;
    }

    const lines = text.split('\n');
    // Split by tabs (TSV) or commas
    const delimiter = text.includes('\t') ? '\t' : ',';
    const rows = lines.map(line => line.split(delimiter).map(cell => cell.trim()));
    parseExcelJSON(rows);
}

function formatDateCell(val) {
    if (!val) return "";
    if (val instanceof Date) {
        return val.toISOString().split('T')[0];
    }
    // Handle excel date serial number
    if (!isNaN(val) && Number(val) > 20000) {
        const d = new Date((Number(val) - 25569) * 86400 * 1000);
        return d.toISOString().split('T')[0];
    }
    return String(val).split('T')[0];
}

// --- Initialize Default SPAMD Maps ---
function initializeDefaultAnalysis() {
    appState.analysisMap = {};
    appState.tasks.forEach(task => {
        appState.analysisMap[task.id] = generateDefaultSPAMD(task);
    });
}

function generateDefaultSPAMD(task) {
    const n = task.name.toLowerCase();
    
    // Auto-heuristics rule based engine
    if (n.includes("design") || n.includes("phê duyệt") || n.includes("bản vẽ") || n.includes("thiết kế")) {
        return {
            s: "Khảo sát và thu thập dữ liệu đầu vào bao gồm: hồ sơ trắc dọc trắc ngang, cấu hình đường chạy ray.",
            p: "Đệ trình kế hoạch lập hồ sơ thiết kế, thiết lập quy trình giải trình các thắc mắc của Chủ đầu tư.",
            a: "Thực hiện lập bản vẽ thiết kế sơ bộ (SRTL, sơ đồ kiến trúc RBC/IXL) và giải trình thiết kế.",
            m: "Giám sát thời gian phản hồi của Chủ đầu tư; Theo dõi float đường găng thiết kế kỹ thuật.",
            d: "Đóng mốc thiết kế bằng biên bản phê duyệt thiết kế kỹ thuật chính thức từ Chủ đầu tư (AFC status).",
            owner: "Phòng Thiết kế Tín hiệu (Signaling Design Dept)"
        };
    } else if (n.includes("procure") || n.includes("mua sắm") || n.includes("giao hàng") || n.includes("deliver")) {
        return {
            s: "Bản vẽ thiết kế AFC đã duyệt; Ký hợp đồng cung cấp thiết bị và chuẩn bị hồ sơ hải quan/nhập khẩu.",
            p: "Kế hoạch sản xuất từ nhà máy Siemens ở Đức; Kế hoạch vận chuyển logistics và lưu kho.",
            a: "Tiến hành sản xuất, thử nghiệm FAT tại nhà máy, thực hiện thủ tục thông quan hàng hóa tại cảng.",
            m: "Giám sát tiến độ vận chuyển hàng hải; Kiểm soát rủi ro thiếu hụt chứng chỉ CO/CQ khi cập kho.",
            d: "Biên bản bàn giao thiết bị cập kho dự án (Delivery Note) đầy đủ chứng chỉ chất lượng FAT.",
            owner: "Phòng Mua sắm & Logistics (Procurement Dept)"
        };
    } else if (n.includes("install") || n.includes("lắp đặt") || n.includes("thi công") || n.includes("cabling")) {
        return {
            s: "Mặt bằng phòng thiết bị (indoor) hoặc đường ray (wayside) đã bàn giao; Vật tư thiết bị đã sẵn sàng.",
            p: "Bản vẽ định vị bố trí phòng tủ cáp, biện pháp thi công lắp đặt và bảo vệ cáp ngầm được duyệt.",
            a: "Thi công lắp đặt tủ Westrace/RBC trên sàn nâng; Kéo rải tuyến cáp star quad hiện trường và đấu nối.",
            m: "Kiểm tra giám sát chất lượng đấu nối dây (wiring continuity); Giám sát tác động thời tiết hiện trường.",
            d: "Biên bản nghiệm thu lắp đặt tĩnh thiết bị trong nhà/ngoài trời ký kết với Tư vấn giám sát.",
            owner: "Ban Lắp đặt Hiện trường (Installation Team)"
        };
    } else if (n.includes("test") || n.includes("commission") || n.includes("thử nghiệm") || n.includes("nghiệm thu")) {
        return {
            s: "Lắp đặt tĩnh thiết bị hoàn tất; Cấp nguồn điện tạm thi công ổn định; Quy trình thử nghiệm được phê duyệt.",
            p: "Lập danh mục hạng mục đo kiểm tĩnh đơn lẻ (Static loop test) cho bẻ ghi, đếm trục, balise.",
            a: "Đóng điện tủ Westrace, đo thông mạch cáp hiện trường, thử bẻ ghi và thử đếm trục bánh xe ACM 250.",
            m: "Đo đạc và giám sát điện dung cáp (< 45nF/km); Theo dõi lỗi cấu hình module ngõ vào/ngõ ra.",
            d: "Ký biên bản nghiệm thu thử nghiệm tĩnh đơn lẻ thành công (Static SAT Certificate).",
            owner: "Đội Thử nghiệm & Vận hành (Commissioning Team)"
        };
    } else if (n.includes("safety") || n.includes("sil") || n.includes("chứng nhận") || n.includes("case")) {
        return {
            s: "Toàn bộ kết quả thử nghiệm tĩnh & tích hợp động đạt kết quả an toàn; Báo cáo thử nghiệm hoàn tất.",
            p: "Lập hồ sơ vụ án an toàn (Safety Case) đệ trình lên Cơ quan Đánh giá Độc lập (Asessor).",
            a: "Thực hiện các cuộc đánh giá an toàn chuyên sâu (Safety Audits) cho phần cứng và phần mềm.",
            m: "Theo dõi danh mục rủi ro kỹ thuật (Hazard Log); Giám sát các điểm không tương thích an toàn.",
            d: "Đóng mốc an toàn bằng chứng chỉ SIL 4 an toàn hệ thống được cấp bởi Đơn vị Đánh giá Độc lập.",
            owner: "Đội Quản lý An toàn & RAMS (Safety/RAMS Team)"
        };
    } else {
        // Generic default
        return {
            s: "Xác nhận đầu vào đầy đủ, bàn giao ranh giới công việc liên quan.",
            p: "Thiết lập kế hoạch chi tiết, đệ trình phê duyệt biện pháp thực hiện tương ứng.",
            a: "Thực hiện thi công lắp đặt hoặc lập hồ sơ chi tiết theo kế hoạch.",
            m: "Giám sát float dự phòng của công việc; Kiểm tra sai số chất lượng thi công.",
            d: "Nghiệm thu đóng mốc kỹ thuật, bàn giao dữ liệu cho hạng mục tiếp theo.",
            owner: "Ban Quản lý Dự án Tín hiệu (Project Management Team)"
        };
    }
}

// --- Dashboard View update ---
function updateDashboard() {
    const total = appState.tasks.length;
    const critical = appState.tasks.filter(t => Number(t.float || 0) === 0).length;
    const completed = appState.tasks.filter(t => t.status && t.status.toLowerCase().includes('complete')).length;
    
    document.getElementById("stat-total-tasks").innerText = total;
    document.getElementById("stat-critical-tasks").innerText = critical;
    document.getElementById("stat-completed-tasks").innerText = completed;

    // Calculate Project Start, Finish, and Duration
    let projectStart = null;
    let projectFinish = null;
    let projectDurationDays = 0;

    appState.tasks.forEach(t => {
        if (t.start) {
            const startDate = new Date(t.start);
            if (!isNaN(startDate.getTime())) {
                if (!projectStart || startDate < projectStart) {
                    projectStart = startDate;
                }
            }
        }
        if (t.finish) {
            const finishDate = new Date(t.finish);
            if (!isNaN(finishDate.getTime())) {
                if (!projectFinish || finishDate > projectFinish) {
                    projectFinish = finishDate;
                }
            }
        } else if (t.start) {
            const finishDate = new Date(t.start);
            if (!isNaN(finishDate.getTime())) {
                if (!projectFinish || finishDate > projectFinish) {
                    projectFinish = finishDate;
                }
            }
        }
    });

    if (projectStart && projectFinish) {
        const diffTime = Math.abs(projectFinish - projectStart);
        projectDurationDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // Include start day
        
        const startStr = projectStart.toISOString().split('T')[0];
        const finishStr = projectFinish.toISOString().split('T')[0];
        
        document.getElementById("stat-project-dates").innerText = `${startStr} → ${finishStr}`;
        document.getElementById("stat-project-duration").innerText = `${projectDurationDays} ngày`;
    } else {
        document.getElementById("stat-project-dates").innerText = "-- / --";
        document.getElementById("stat-project-duration").innerText = "0 ngày";
    }

    // Risk index
    const riskEl = document.getElementById("stat-risk-index");
    if (critical > 5) {
        riskEl.innerText = "Nguy cơ trễ cao";
        riskEl.style.color = "#E74C3C";
    } else if (critical > 0) {
        riskEl.innerText = "Chú ý đường găng";
        riskEl.style.color = "#E67E22";
    } else if (total > 0) {
        riskEl.innerText = "An toàn";
        riskEl.style.color = "#2ECC71";
    } else {
        riskEl.innerText = "Chưa có dữ liệu";
        riskEl.style.color = "var(--color-text-sub)";
    }

    // Chart.js update
    const ctx = document.getElementById('chart-status').getContext('2d');
    const inProgress = appState.tasks.filter(t => t.status.toLowerCase().includes('progress')).length;
    const notStarted = total - completed - inProgress;

    if (appState.chartInstance) {
        appState.chartInstance.destroy();
    }

    const textCol = appState.theme === 'dark' ? '#F1F5F9' : '#0F172A';

    appState.chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Đã hoàn thành', 'Đang thực hiện', 'Chưa bắt đầu'],
            datasets: [{
                data: [completed, inProgress, notStarted],
                backgroundColor: ['#2ECC71', '#3498DB', '#95A5A6'],
                borderColor: appState.theme === 'dark' ? '#1E293B' : '#FFFFFF',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: textCol,
                        font: { family: 'Inter', size: 11 }
                    }
                }
            }
        }
    });
}

// --- Schedule List Table Populate ---
function populateTable() {
    const tbody = document.getElementById("table-body");
    tbody.innerHTML = "";

    const searchVal = document.getElementById("table-search").value.toLowerCase();
    const typeFilter = document.getElementById("filter-type").value;
    const pathFilter = document.getElementById("filter-path").value;

    const filtered = appState.tasks.filter(t => {
        const matchesSearch = t.id.toLowerCase().includes(searchVal) || t.name.toLowerCase().includes(searchVal) || t.wbs.toLowerCase().includes(searchVal);
        const matchesType = typeFilter === 'all' || 
            (typeFilter === 'milestone' && t.type.toLowerCase().includes('milestone')) ||
            (typeFilter === 'task' && !t.type.toLowerCase().includes('milestone'));
        const matchesPath = pathFilter === 'all' || (pathFilter === 'critical' && Number(t.float || 0) === 0);
        
        return matchesSearch && matchesType && matchesPath;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state">Không tìm thấy công việc nào thỏa mãn bộ lọc.</td></tr>`;
        return;
    }

    filtered.forEach(t => {
        const tr = document.createElement("tr");
        if (Number(t.float || 0) === 0) {
            tr.classList.add("critical-row");
        }

        const isMs = t.type.toLowerCase().includes('milestone');
        const typeBadge = isMs ? `<span class="badge milestone">Mốc (Milestone)</span>` : `<span class="badge task">Công việc (Task)</span>`;
        const floatBadge = Number(t.float || 0) === 0 ? `<span class="badge critical">Đường găng (0)</span>` : `${t.float} ngày`;

        let statusClass = 'not-started';
        if (t.status.toLowerCase().includes('complete')) statusClass = 'completed';
        else if (t.status.toLowerCase().includes('progress')) statusClass = 'in-progress';

        tr.innerHTML = `
            <td style="font-weight:700;color:var(--primary);">${t.id}</td>
            <td>${t.wbs}</td>
            <td style="font-weight:${isMs?'700':'500'};">${t.name}</td>
            <td style="text-align:center;">${typeBadge}</td>
            <td style="text-align:center;">${t.start || '-'}</td>
            <td style="text-align:center;">${t.finish || '-'}</td>
            <td style="text-align:center;">${floatBadge}</td>
            <td style="text-align:center;"><span class="badge ${statusClass}">${t.status}</span></td>
            <td style="text-align:center;">
                <button class="btn btn-secondary btn-small" onclick="selectTaskForAnalysis('${t.id}')">
                    <i class="fa-solid fa-microscope"></i> Phân tích
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// --- SPAMD Analysis Center Populate ---
function populateAnalysisView() {
    populateAnalysisTaskList();
    
    // Clear right detail view or load active
    if (appState.activeTaskId) {
        loadTaskAnalysis(appState.activeTaskId);
    } else {
        document.getElementById("spamd-tabs-container").style.display = "none";
        document.getElementById("btn-auto-analyze").style.display = "none";
        document.getElementById("analysis-empty-state").style.display = "flex";
    }
}

function populateAnalysisTaskList() {
    const listEl = document.getElementById("analysis-task-list");
    listEl.innerHTML = "";

    const searchVal = document.getElementById("analysis-task-search").value.toLowerCase();
    const filtered = appState.tasks.filter(t => t.id.toLowerCase().includes(searchVal) || t.name.toLowerCase().includes(searchVal));

    if (filtered.length === 0) {
        listEl.innerHTML = `<div class="empty-list-state">Không có công việc</div>`;
        return;
    }

    filtered.forEach(t => {
        const div = document.createElement("div");
        div.className = "task-selector-item";
        if (t.id === appState.activeTaskId) {
            div.classList.add("active");
        }

        const isMs = t.type.toLowerCase().includes('milestone');
        const badge = isMs ? `<span class="badge milestone btn-small">Mốc</span>` : `<span class="badge task btn-small">CV</span>`;
        const pathBadge = t.float === 0 ? `<span class="badge critical btn-small" style="font-size:8px;">Găng</span>` : '';

        div.innerHTML = `
            <div class="row1">
                <strong>${t.id}</strong>
                <div>${badge} ${pathBadge}</div>
            </div>
            <span class="title">${t.name}</span>
        `;
        
        div.addEventListener("click", () => {
            document.querySelectorAll(".task-selector-item").forEach(item => item.classList.remove("active"));
            div.classList.add("active");
            loadTaskAnalysis(t.id);
        });

        listEl.appendChild(div);
    });
}

function selectTaskForAnalysis(taskId) {
    appState.activeTaskId = taskId;
    document.getElementById("menu-analysis").click();
}

function loadTaskAnalysis(taskId) {
    appState.activeTaskId = taskId;
    
    const task = appState.tasks.find(t => t.id === taskId);
    if (!task) return;

    // Update Header
    document.getElementById("active-task-badge").innerText = task.id;
    document.getElementById("active-task-title").innerText = task.name;

    // Show form container
    document.getElementById("spamd-tabs-container").style.display = "flex";
    document.getElementById("btn-auto-analyze").style.display = "block";
    document.getElementById("analysis-empty-state").style.display = "none";

    // Load data from memory map or generate default
    if (!appState.analysisMap[taskId]) {
        appState.analysisMap[taskId] = generateDefaultSPAMD(task);
    }
    const analysis = appState.analysisMap[taskId];

    document.getElementById("spamd-input-s").value = analysis.s || "";
    document.getElementById("spamd-input-p").value = analysis.p || "";
    document.getElementById("spamd-input-a").value = analysis.a || "";
    document.getElementById("spamd-input-m").value = analysis.m || "";
    document.getElementById("spamd-input-d").value = analysis.d || "";
    document.getElementById("spamd-input-owner").value = analysis.owner || "";
}

function saveSpamdAnalysis() {
    const taskId = appState.activeTaskId;
    if (!taskId) return;

    appState.analysisMap[taskId] = {
        s: document.getElementById("spamd-input-s").value.trim(),
        p: document.getElementById("spamd-input-p").value.trim(),
        a: document.getElementById("spamd-input-a").value.trim(),
        m: document.getElementById("spamd-input-m").value.trim(),
        d: document.getElementById("spamd-input-d").value.trim(),
        owner: document.getElementById("spamd-input-owner").value.trim()
    };

    alert("Đã lưu kết quả phân tích SPAMD cho công việc: " + taskId);
}

function runAutoAnalysisForActiveTask() {
    const taskId = appState.activeTaskId;
    if (!taskId) return;
    const task = appState.tasks.find(t => t.id === taskId);
    if (!task) return;

    const analysis = generateDefaultSPAMD(task);
    document.getElementById("spamd-input-s").value = analysis.s;
    document.getElementById("spamd-input-p").value = analysis.p;
    document.getElementById("spamd-input-a").value = analysis.a;
    document.getElementById("spamd-input-m").value = analysis.m;
    document.getElementById("spamd-input-d").value = analysis.d;
    document.getElementById("spamd-input-owner").value = analysis.owner;
}

// --- Report Generation & Print View ---
function generateReportPreview() {
    const previewContainer = document.getElementById("print-preview-container");
    const previewContent = document.getElementById("print-preview-content");
    previewContent.innerHTML = "";

    const scope = document.getElementById("report-scope").value;
    const lang = document.getElementById("report-lang").value;
    
    const filtered = appState.tasks.filter(t => {
        const typeStr = String(t.type || "").toLowerCase();
        if (scope === 'milestones') return typeStr.includes('milestone');
        if (scope === 'critical') return Number(t.float || 0) === 0;
        return true;
    });

    if (filtered.length === 0) {
        previewContent.innerHTML = `<p style="text-align:center;padding:20px;color:#7F8C8D;">${lang === 'vi' ? 'Không có công việc nào cần hiển thị.' : 'No tasks to display.'}</p>`;
        previewContainer.style.display = "none";
        return;
    }

    previewContainer.style.display = "block";

    filtered.forEach(t => {
        const analysis = appState.analysisMap[t.id] || generateDefaultSPAMD(t);
        const typeStr = String(t.type || "").toLowerCase();
        const isMs = typeStr.includes('milestone');
        const isCritical = Number(t.float || 0) === 0;

        const div = document.createElement("div");
        div.className = "print-task-block";
        
        // Language specific labels
        const labelS = lang === 'vi' ? 'START (Khởi động)' : 'START (Khởi động / Start)';
        const labelP = lang === 'vi' ? 'PLAN (Lập kế hoạch)' : 'PLAN (Lập kế hoạch / Plan)';
        const labelA = lang === 'vi' ? 'ACTION (Thực hiện)' : 'ACTION (Thực hiện / Action)';
        const labelM = lang === 'vi' ? 'MONITOR (Giám sát)' : 'MONITOR (Giám sát / Monitor)';
        const labelD = lang === 'vi' ? 'DECOMMISSION (Bàn giao)' : 'DECOMMISSION (Bàn giao / Decommission)';
        const labelOwner = lang === 'vi' ? 'CHỦ TRÌ' : 'CHỦ TRÌ / OWNER';
        const startDate = t.start || (lang === 'vi' ? 'Chưa có' : 'Not Given');
        const finishDate = t.finish || (lang === 'vi' ? 'Chưa có' : 'Not Given');
        const durationDays = Number(t.duration || 0);
        const durationText = durationDays > 0 
            ? `${durationDays} ${lang === 'vi' ? 'ngày' : 'days'}` 
            : (lang === 'vi' ? 'Chưa có' : 'Not Given');

        const floatDays = Number(t.float || 0);
        const floatText = lang === 'vi' 
            ? `Dự phòng: ${isCritical ? 'Đường găng (0 ngày)' : floatDays + ' ngày'}` 
            : `Float: ${isCritical ? 'Critical (0 days)' : floatDays + ' days'}`;

        div.innerHTML = `
            <div class="print-task-title">
                <div class="title-row1">
                    <span>${t.id} - ${t.name}</span>
                    <span>${floatText}</span>
                </div>
                <div class="title-row2">
                    <span><strong>${lang === 'vi' ? 'Bắt đầu' : 'Start'}:</strong> ${startDate} &nbsp;|&nbsp; <strong>${lang === 'vi' ? 'Kết thúc' : 'Finish'}:</strong> ${finishDate}</span>
                    <span><strong>${lang === 'vi' ? 'Thời gian' : 'Duration'}:</strong> ${durationText}</span>
                </div>
            </div>
            <div class="print-spamd-grid">
                <div class="print-spamd-row">
                    <div class="print-spamd-letter">S</div>
                    <div class="print-spamd-content"><strong>${labelS}:</strong> ${analysis.s || '-'}</div>
                </div>
                <div class="print-spamd-row">
                    <div class="print-spamd-letter">P</div>
                    <div class="print-spamd-content"><strong>${labelP}:</strong> ${analysis.p || '-'}</div>
                </div>
                <div class="print-spamd-row">
                    <div class="print-spamd-letter">A</div>
                    <div class="print-spamd-content"><strong>${labelA}:</strong> ${analysis.a || '-'}</div>
                </div>
                <div class="print-spamd-row">
                    <div class="print-spamd-letter">M</div>
                    <div class="print-spamd-content"><strong>${labelM}:</strong> ${analysis.m || '-'}</div>
                </div>
                <div class="print-spamd-row">
                    <div class="print-spamd-letter">D</div>
                    <div class="print-spamd-content"><strong>${labelD}:</strong> ${analysis.d || '-'}</div>
                </div>
                <div class="print-spamd-row" style="margin-top:5px;border-top:1px dashed #BDC3C7;padding-top:5px;">
                    <div class="print-spamd-letter" style="background-color:#7F8C8D;"><i class="fa-solid fa-users" style="font-size:10px;"></i></div>
                    <div class="print-spamd-content"><strong>${labelOwner}:</strong> ${analysis.owner || '-'}</div>
                </div>
            </div>
        `;
        previewContent.appendChild(div);
    });
}

// --- Gantt Chart Visualization ---
function renderGanttChart() {
    const leftList = document.getElementById("gantt-left-list");
    const timelineHeader = document.getElementById("gantt-timeline-header");
    const rightBars = document.getElementById("gantt-right-bars");

    leftList.innerHTML = "";
    timelineHeader.innerHTML = "";
    rightBars.innerHTML = "";

    if (appState.tasks.length === 0) {
        leftList.innerHTML = `<div style="padding:16px;color:#7F8C8D;font-size:12px;font-weight:500;">Chưa có dữ liệu tiến độ.</div>`;
        rightBars.innerHTML = `<div style="padding:16px;color:#7F8C8D;font-size:12px;text-align:center;font-weight:500;">Vui lòng nhập file hoặc tải dữ liệu mẫu ở mục "Nhập tiến độ".</div>`;
        return;
    }

    const typeFilter = document.getElementById("gantt-filter-type").value;
    const pathFilter = document.getElementById("gantt-filter-path").value;

    const filtered = appState.tasks.filter(t => {
        const typeStr = String(t.type || "").toLowerCase();
        const matchesType = typeFilter === 'all' || 
            (typeFilter === 'milestone' && typeStr.includes('milestone')) ||
            (typeFilter === 'task' && !typeStr.includes('milestone'));
        const matchesPath = pathFilter === 'all' || (pathFilter === 'critical' && Number(t.float || 0) === 0);
        return matchesType && matchesPath;
    });

    if (filtered.length === 0) {
        leftList.innerHTML = `<div style="padding:16px;color:#7F8C8D;font-size:12px;font-weight:500;">Không tìm thấy công việc thỏa mãn bộ lọc.</div>`;
        return;
    }

    // Find min start and max finish across all filtered tasks
    let minStart = null;
    let maxFinish = null;

    filtered.forEach(t => {
        if (t.start) {
            const d = new Date(t.start);
            if (!isNaN(d.getTime()) && (!minStart || d < minStart)) minStart = d;
        }
        if (t.finish) {
            const d = new Date(t.finish);
            if (!isNaN(d.getTime()) && (!maxFinish || d > maxFinish)) maxFinish = d;
        } else if (t.start) {
            const d = new Date(t.start);
            if (!isNaN(d.getTime()) && (!maxFinish || d > maxFinish)) maxFinish = d;
        }
    });

    if (!minStart) minStart = new Date();
    if (!maxFinish) {
        maxFinish = new Date(minStart.getTime());
        maxFinish.setDate(maxFinish.getDate() + 30);
    }

    // Pad start by 3 days, end by 7 days for nice display margins
    const timeStart = new Date(minStart.getTime());
    timeStart.setDate(timeStart.getDate() - 3);
    const timeEnd = new Date(maxFinish.getTime());
    timeEnd.setDate(timeEnd.getDate() + 7);
    const timeSpan = timeEnd - timeStart;

    // Generate Month columns
    const months = [];
    let current = new Date(timeStart.getFullYear(), timeStart.getMonth(), 1);
    const endMonth = new Date(timeEnd.getFullYear(), timeEnd.getMonth(), 1);

    while (current <= endMonth) {
        months.push(new Date(current));
        current.setMonth(current.getMonth() + 1);
    }

    const colWidth = appState.isPrintingGantt ? 30 : 140; // Narrow columns for landscape A4 printing
    const totalWidth = months.length * colWidth;

    // Render Month Headers
    months.forEach(m => {
        const div = document.createElement("div");
        div.className = "gantt-month-head";
        div.style.width = `${colWidth}px`;
        div.innerText = appState.isPrintingGantt 
            ? `${String(m.getMonth() + 1).padStart(2, '0')}/${String(m.getFullYear()).substring(2)}`
            : `Tháng ${String(m.getMonth() + 1).padStart(2, '0')}/${m.getFullYear()}`;
        timelineHeader.appendChild(div);
    });

    timelineHeader.style.width = `${totalWidth}px`;
    rightBars.style.width = `${totalWidth}px`;

    // Render Rows and Bars
    filtered.forEach(t => {
        // Left Column: Task Name
        const nameRow = document.createElement("div");
        nameRow.className = "gantt-task-row-name";
        nameRow.innerHTML = `
            <span class="gantt-task-id">${t.id}</span>
            <span class="gantt-task-desc" title="${t.name}">${t.name}</span>
        `;
        leftList.appendChild(nameRow);

        // Right Column: Timeline Bar Row
        const barRow = document.createElement("div");
        barRow.className = "gantt-task-row-bar";
        barRow.style.width = `${totalWidth}px`;

        // Render vertical grid lines
        months.forEach((m, idx) => {
            const line = document.createElement("div");
            line.className = "gantt-grid-line";
            line.style.left = `${idx * colWidth}px`;
            barRow.appendChild(line);
        });

        // Calculate positions
        if (t.start) {
            const tStart = new Date(t.start);
            const tFinish = t.finish ? new Date(t.finish) : new Date(tStart.getTime());
            
            const isMs = String(t.type || "").toLowerCase().includes('milestone');
            const isCritical = Number(t.float || 0) === 0;

            if (!isNaN(tStart.getTime()) && !isNaN(tFinish.getTime())) {
                const startPct = ((tStart - timeStart) / timeSpan) * 100;
                
                if (isMs) {
                    const marker = document.createElement("div");
                    marker.className = "gantt-milestone-marker";
                    marker.style.left = `${startPct}%`;
                    marker.title = `${t.id} - ${t.name}\nMốc ngày: ${t.start}\nTrạng thái: ${t.status}`;
                    marker.addEventListener("click", () => {
                        if (appState.isGanttDragging) return;
                        selectTaskForAnalysis(t.id);
                        document.getElementById("menu-analysis").click(); // Automatically redirect to analysis tab
                    });
                    barRow.appendChild(marker);
                } else {
                    const endPct = ((tFinish - timeStart) / timeSpan) * 100;
                    let widthPct = endPct - startPct;
                    if (widthPct < 1) widthPct = 1.5; // Minimum size for visibility

                    const bar = document.createElement("div");
                    bar.className = `gantt-bar ${isCritical ? 'critical-bar' : 'normal-bar'}`;
                    bar.style.left = `${startPct}%`;
                    bar.style.width = `${widthPct}%`;
                    bar.title = `${t.id} - ${t.name}\nBắt đầu: ${t.start}\nKết thúc: ${t.finish}\nDự phòng: ${t.float} ngày\nTrạng thái: ${t.status}`;
                    bar.addEventListener("click", () => {
                        if (appState.isGanttDragging) return;
                        selectTaskForAnalysis(t.id);
                        document.getElementById("menu-analysis").click(); // Automatically redirect to analysis tab
                    });
                    barRow.appendChild(bar);
                }
            }
        }

        rightBars.appendChild(barRow);
    });
}

// --- Export Gantt List to Excel ---
function exportGanttToExcel() {
    if (appState.tasks.length === 0) {
        alert("Chưa có dữ liệu tiến độ để xuất!");
        return;
    }

    const typeFilter = document.getElementById("gantt-filter-type").value;
    const pathFilter = document.getElementById("gantt-filter-path").value;

    const filtered = appState.tasks.filter(t => {
        const typeStr = String(t.type || "").toLowerCase();
        const matchesType = typeFilter === 'all' || 
            (typeFilter === 'milestone' && typeStr.includes('milestone')) ||
            (typeFilter === 'task' && !typeStr.includes('milestone'));
        const matchesPath = pathFilter === 'all' || (pathFilter === 'critical' && Number(t.float || 0) === 0);
        return matchesType && matchesPath;
    });

    if (filtered.length === 0) {
        alert("Không có công việc nào thỏa mãn bộ lọc để xuất!");
        return;
    }

    // Find boundaries
    let minStart = null;
    let maxFinish = null;

    filtered.forEach(t => {
        if (t.start) {
            const d = new Date(t.start);
            if (!isNaN(d.getTime()) && (!minStart || d < minStart)) minStart = d;
        }
        if (t.finish) {
            const d = new Date(t.finish);
            if (!isNaN(d.getTime()) && (!maxFinish || d > maxFinish)) maxFinish = d;
        } else if (t.start) {
            const d = new Date(t.start);
            if (!isNaN(d.getTime()) && (!maxFinish || d > maxFinish)) maxFinish = d;
        }
    });

    if (!minStart) minStart = new Date();
    if (!maxFinish) {
        maxFinish = new Date(minStart.getTime());
        maxFinish.setDate(maxFinish.getDate() + 30);
    }

    // Generate Month columns list
    const months = [];
    let current = new Date(minStart.getFullYear(), minStart.getMonth(), 1);
    const endMonth = new Date(maxFinish.getFullYear(), maxFinish.getMonth(), 1);

    while (current <= endMonth) {
        months.push(new Date(current));
        current.setMonth(current.getMonth() + 1);
    }

    // Build HTML string for Excel
    let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
    <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
    <!--[if gte mso 9]>
    <xml>
      <x:ExcelWorkbook>
        <x:ExcelWorksheets>
          <x:ExcelWorksheet>
            <x:Name>Gantt Chart</x:Name>
            <x:WorksheetOptions>
              <x:DisplayGridlines/>
            </x:WorksheetOptions>
          </x:ExcelWorksheet>
        </x:ExcelWorksheets>
      </x:ExcelWorkbook>
    </xml>
    <![endif]-->
    <style>
      table { border-collapse: collapse; margin-top: 10px; }
      td, th { border: 1px solid #CBD5E1; padding: 8px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 11px; text-align: left; }
      th { background-color: #1E293B; color: #FFFFFF; font-weight: bold; text-align: center; }
      .title { font-size: 16px; font-weight: bold; color: #0F172A; }
      .meta { font-size: 11px; color: #64748B; margin-bottom: 5px; }
      .legend-container { font-size: 11px; margin-bottom: 15px; font-weight: bold; }
      .critical-bar { background-color: #EF4444 !important; color: #EF4444; text-align: center; font-weight: bold; }
      .normal-bar { background-color: #3B82F6 !important; color: #3B82F6; text-align: center; font-weight: bold; }
      .milestone-marker { background-color: #F59E0B !important; color: #FFFFFF; text-align: center; font-weight: bold; }
      .spacer-col { background-color: #F8FAFC; width: 15px; border: none; }
    </style>
    </head>
    <body>
      <div class="title">BIỂU ĐỒ TIẾN ĐỘ GANTT - HỆ THỐNG PHÂN TÍCH SPAMD</div>
      <div class="meta">Thời gian trích xuất: ${new Date().toLocaleString('vi-VN')}</div>
      <div class="legend-container">
        Chú giải màu sắc biểu đồ: 
        <span style="color:#EF4444; margin-right:15px;">■ Đường găng (Critical)</span>
        <span style="color:#3B82F6; margin-right:15px;">■ Công việc thường</span>
        <span style="color:#F59E0B;">◆ Mốc tiến độ (Milestone)</span>
      </div>
      
      <table>
        <thead>
          <tr>
            <th style="width:120px;">Mã công việc (Activity ID)</th>
            <th style="width:280px;">Tên công việc / Mốc tiến độ</th>
            <th style="width:90px;">Ngày bắt đầu</th>
            <th style="width:90px;">Ngày kết thúc</th>
            <th style="width:90px;">Thời gian (Ngày)</th>
            <th style="width:90px;">Dự phòng (Float)</th>
            <th style="width:90px;">Loại</th>
            <th style="width:90px;">Đường găng</th>
            <th class="spacer-col"></th>
    `;

    // Append month header cells
    months.forEach(m => {
        html += `<th style="width:75px;">T${String(m.getMonth() + 1).padStart(2, '0')}/${m.getFullYear()}</th>`;
    });

    html += `
          </tr>
        </thead>
        <tbody>
    `;

    // Append rows
    filtered.forEach(t => {
        const isMs = String(t.type || "").toLowerCase().includes('milestone');
        const isCritical = Number(t.float || 0) === 0;

        html += `
          <tr>
            <td style="font-weight: bold; background-color: #F8FAFC; border: 1px solid #CBD5E1;">${t.id}</td>
            <td style="background-color: #F8FAFC; border: 1px solid #CBD5E1;">${t.name}</td>
            <td style="border: 1px solid #CBD5E1; text-align: center;">${t.start || '-'}</td>
            <td style="border: 1px solid #CBD5E1; text-align: center;">${t.finish || '-'}</td>
            <td style="border: 1px solid #CBD5E1; text-align: right;">${t.duration ? Number(t.duration) : 0}</td>
            <td style="border: 1px solid #CBD5E1; text-align: right;">${t.float ? Number(t.float) : 0}</td>
            <td style="border: 1px solid #CBD5E1; text-align: center;">${isMs ? 'Mốc' : 'Công việc'}</td>
            <td style="border: 1px solid #CBD5E1; text-align: center; font-weight: bold; color: ${isCritical ? '#EF4444' : '#64748B'};">${isCritical ? 'CÓ' : 'Không'}</td>
            <td class="spacer-col"></td>
        `;

        if (t.start) {
            const tStart = new Date(t.start);
            const tFinish = t.finish ? new Date(t.finish) : new Date(tStart.getTime());

            months.forEach(m => {
                const colStart = new Date(m.getFullYear(), m.getMonth(), 1);
                const colEnd = new Date(m.getFullYear(), m.getMonth() + 1, 0);

                if (!isNaN(tStart.getTime()) && !isNaN(tFinish.getTime()) && tStart <= colEnd && tFinish >= colStart) {
                    if (isMs) {
                        html += `<td class="milestone-marker" style="border: 1px solid #CBD5E1;">◆</td>`;
                    } else if (isCritical) {
                        html += `<td class="critical-bar" style="border: 1px solid #CBD5E1;"> </td>`;
                    } else {
                        html += `<td class="normal-bar" style="border: 1px solid #CBD5E1;"> </td>`;
                    }
                } else {
                    html += `<td style="border: 1px solid #CBD5E1;"></td>`;
                }
            });
        } else {
            months.forEach(() => {
                html += `<td style="border: 1px solid #CBD5E1;"></td>`;
            });
        }

        html += `</tr>`;
    });

    html += `
        </tbody>
      </table>
    </body>
    </html>
    `;

    // Download blob
    const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "VuTheHuy_BieuDo_Gantt_Excel.xls";
    link.click();
}

// Attach events for dynamic scope and language changes
document.getElementById("report-scope").addEventListener("change", generateReportPreview);
document.getElementById("report-lang").addEventListener("change", generateReportPreview);

// --- Excel Export (SheetJS client side) ---
function exportToExcel() {
    if (appState.tasks.length === 0) {
        alert("Chưa có dữ liệu tiến độ để xuất!");
        return;
    }

    const scope = document.getElementById("report-scope").value;
    const filtered = appState.tasks.filter(t => {
        if (scope === 'milestones') return t.type.toLowerCase().includes('milestone');
        if (scope === 'critical') return Number(t.float || 0) === 0;
        return true;
    });

    // Create custom worksheet rows
    let excelRows = [
        ["BÁO CÁO PHÂN TÍCH TIẾN ĐỘ THI CÔNG HỆ THỐNG THEO TIÊU CHUẨN SPAMD"],
        [],
        ["Mã công việc (Activity ID)", "Đường dẫn WBS", "Tên công việc / Mốc", "Loại công việc", "Ngày kết thúc", "Tổng Float", "S - Start (Khởi động)", "P - Plan (Kế hoạch)", "A - Action (Thi công)", "M - Monitor (Giám sát)", "D - Decommission (Bàn giao)", "Đơn vị chủ trì"]
    ];

    filtered.forEach(t => {
        const analysis = appState.analysisMap[t.id] || generateDefaultSPAMD(t);
        excelRows.push([
            t.id,
            t.wbs,
            t.name,
            t.type,
            t.finish || t.start || "",
            t.float,
            analysis.s || "",
            analysis.p || "",
            analysis.a || "",
            analysis.m || "",
            analysis.d || "",
            analysis.owner || ""
        ]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(excelRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "SPAMD Analysis");

    // Save File
    XLSX.writeFile(workbook, "Bao_cao_Phan_tich_Tien_do_SPAMD.xlsx");
}
