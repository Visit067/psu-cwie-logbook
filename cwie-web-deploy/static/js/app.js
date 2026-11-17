/**
 * PSU Surat Thani CWIE Logbook System - Frontend Controller
 */

// Application State
let appData = {
  cover: {
    company: '',
    student_name: '',
    student_id: '',
    major: ''
  },
  default_advisor: {
    name: '',
    position: '',
    signature_img: '',
    advisor_sign_text: ''
  },
  entries: [],
  notes: '',
  ink_color: 'navy_blue'
};

let currentTab = 'tabCover';
let previewPageNum = 1;
let debounceSaveTimer = null;
let sigCanvas, sigCtx, isDrawing = false;
let sigMode = 'draw'; // 'draw' | 'upload' | 'text'

// Quick Templates for Internship Logs
const QUICK_TEMPLATES = {
  tasks: [
    "เข้ารับการปฐมนิเทศ ณ แผนก และศึกษาโครงสร้างระบบงานขององค์กร",
    "เข้าร่วมประชุมประจำวัน (Daily Standup Meeting) เพื่อรายงานและวางแผนงาน",
    "ศึกษา Requirement และเอกสาร System Specification ของระบบงาน",
    "ออกแบบและสร้างโครงสร้างฐานข้อมูล (Database Schema) พร้อมจัดทำ ER-Diagram",
    "พัฒนาโมดูลและเขียนโปรแกรมส่วนต่อประสานผู้ใช้งาน (Frontend Development)",
    "พัฒนา RESTful API และเชื่อมต่อบริการฐานข้อมูลส่วนหลัง (Backend Development)",
    "ดำเนินการทดสอบระบบ (Unit Testing & Integration Testing) และบันทึกผลการทดสอบ",
    "แก้ไขจุดบกพร่อง (Bug Fixing) และปรับปรุงประสิทธิภาพการทำงานของระบบ",
    "จัดทำเอกสารคู่มือการใช้งานระบบ (User Manual) และเอกสารสรุปความคืบหน้างาน",
    "นำเสนอผลงานประจำสัปดาห์แก่พี่เลี้ยงและทีมพัฒนาเพื่อรับฟังข้อเสนอแนะ"
  ],
  problems: [
    "ไม่มีปัญหาในการปฏิบัติงาน การดำเนินงานเป็นไปตามแผนที่กำหนด",
    "ยังไม่ได้รับสิทธิ์เข้าถึงระบบเครือข่ายภายใน (VPN/Server Access)",
    "ติดปัญหาข้อผิดพลาดทางเทคนิค (Syntax / Logic Bug) ในระหว่างเขียนโปรแกรม",
    "ยังขาดความเข้าใจใน Business Logic และกระบวนการทำงานเฉพาะของระบบงาน",
    "พบปัญหาการไม่เข้ากันของ Library / Dependencies ในโปรเจกต์"
  ],
  solutions: [
    "ดำเนินงานได้อย่างราบรื่นตามเป้าหมายของวัน",
    "ประสานงานกับฝ่ายระบบเครือข่ายเพื่อขออนุมัติสิทธิ์ และศึกษาคู่มือรอพลางก่อน",
    "สืบค้นข้อมูลแนวทางแก้ไขจาก Official Documentation และทดสอบแก้ไขซ้ำ",
    "เข้าปรึกษาและขอคำแนะนำจากพนักงานที่ปรึกษา (พี่เลี้ยง) เพื่อทำความเข้าใจ",
    "ทำการอัปเดตเวอร์ชันของแพ็กเกจให้สอดคล้องกันตามคำแนะนำของทีม"
  ],
  feedback: [
    "ผลการปฏิบัติงานเป็นไปตามเกณฑ์ดีมาก มีความรับผิดชอบต่องานที่ได้รับมอบหมาย",
    "มีความตั้งใจในการเรียนรู้สิ่งใหม่ สามารถเข้าใจและนำไปปรับใช้ได้อย่างรวดเร็ว",
    "ทำงานร่วมกับทีมได้อย่างราบรื่น มีมนุษยสัมพันธ์และการสื่อสารที่ดี",
    "เขียนโค้ดได้เป็นระเบียบ เรียบร้อย และมีการจัดทำเอกสารประกอบอย่างชัดเจน",
    "สามารถแก้ไขปัญหาเฉพาะหน้าได้อย่างมีเหตุผลและตรงตามเป้าหมาย"
  ]
};

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
  initSignatureCanvas();
  await loadInitialData();
  renderAll();
  lucide.createIcons();
});

// Load Initial Data (from localStorage per student, or fresh form)
async function loadInitialData() {
  const local = localStorage.getItem('cwie_logbook_app_data');
  if (local) {
    try {
      const parsed = JSON.parse(local);
      if (parsed && (parsed.cover || parsed.entries)) {
        appData = parsed;
        return;
      }
    } catch (e) {
      console.warn('LocalStorage parse error:', e);
    }
  }
}

// Render All UI Sections
function renderAll() {
  // 1. Cover
  document.getElementById('coverCompany').value = appData.cover.company || '';
  document.getElementById('coverStudentName').value = appData.cover.student_name || '';
  document.getElementById('coverStudentID').value = appData.cover.student_id || '';
  document.getElementById('coverMajor').value = appData.cover.major || '';

  // 2. Advisor
  document.getElementById('advisorName').value = appData.default_advisor.name || '';
  document.getElementById('advisorPosition').value = appData.default_advisor.position || '';
  document.getElementById('advisorSignText').value = appData.default_advisor.advisor_sign_text || '';
  document.getElementById('inkColorSelect').value = appData.ink_color || 'navy_blue';
  updateSignaturePreview();

  // 3. Notes
  document.getElementById('notesInput').value = appData.notes || '';
  updateNotesCount();

  // 4. Logs
  renderLogs();
  updateSummaryStats();
  updatePreviewPageOptions();
}

// Switch Active Tab
function switchTab(tabId) {
  currentTab = tabId;
  const tabs = ['tabCover', 'tabLogs', 'tabNotes', 'tabPreview'];
  tabs.forEach(t => {
    const el = document.getElementById(t);
    const btn = document.getElementById('tabBtn' + t.replace('tab', ''));
    if (t === tabId) {
      el.classList.remove('hidden');
      if (btn) {
        btn.classList.add('active', 'bg-white/15', 'text-white');
        btn.classList.remove('text-sky-200');
      }
    } else {
      el.classList.add('hidden');
      if (btn) {
        btn.classList.remove('active', 'bg-white/15', 'text-white');
        btn.classList.add('text-sky-200');
      }
    }
  });

  if (tabId === 'tabPreview') {
    refreshPreview();
  }
  lucide.createIcons();
}

// Form Update & Debounced Auto-save
function updateFormAndAutosave() {
  appData.cover.company = document.getElementById('coverCompany').value;
  appData.cover.student_name = document.getElementById('coverStudentName').value;
  appData.cover.student_id = document.getElementById('coverStudentID').value;
  appData.cover.major = document.getElementById('coverMajor').value;

  appData.default_advisor.name = document.getElementById('advisorName').value;
  appData.default_advisor.position = document.getElementById('advisorPosition').value;
  appData.default_advisor.advisor_sign_text = document.getElementById('advisorSignText').value;

  appData.ink_color = document.getElementById('inkColorSelect').value;

  saveDataLocally();
  triggerDebouncedServerSave();
}

function saveDataLocally() {
  try {
    localStorage.setItem('cwie_logbook_app_data', JSON.stringify(appData));
  } catch (e) {
    console.error('Local save error:', e);
  }
}

function triggerDebouncedServerSave() {
  const indicator = document.getElementById('saveStatusIndicator');
  const statusText = document.getElementById('saveStatusText');
  indicator.classList.remove('hidden');
  statusText.textContent = 'กำลังบันทึก...';

  clearTimeout(debounceSaveTimer);
  debounceSaveTimer = setTimeout(() => {
    saveDataToServer(false);
  }, 800);
}

async function saveDataToServer(showToast = false) {
  try {
    const res = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(appData)
    });
    const json = await res.json();
    if (json.status === 'success') {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} น.`;
      const statusText = document.getElementById('saveStatusText');
      if (statusText) statusText.textContent = `บันทึกอัตโนมัติแล้ว (${timeStr})`;

      if (showToast) {
        Swal.fire({
          icon: 'success',
          title: 'บันทึกข้อมูลเรียบร้อย',
          text: 'ข้อมูลสมุดบันทึก CWIE ถูกบันทึกแล้ว',
          timer: 1600,
          showConfirmButton: false
        });
      }
    }
  } catch (e) {
    console.error('Server save error:', e);
  }
}

// ==========================================================
// DAILY LOGS CONTROLLER
// ==========================================================

function updateSummaryStats() {
  const totalDays = appData.entries.length;
  const totalPages = Math.ceil(totalDays / 2);
  
  document.getElementById('statTotalDays').textContent = totalDays;
  document.getElementById('statTotalPages').textContent = totalPages;
  document.getElementById('badgeEntryCount').textContent = totalDays;

  // Empty state check
  const emptyState = document.getElementById('logsEmptyState');
  const bottomBar = document.getElementById('bottomAddDayBar');
  if (totalDays === 0) {
    emptyState.classList.remove('hidden');
    bottomBar.classList.add('hidden');
  } else {
    emptyState.classList.add('hidden');
    bottomBar.classList.remove('hidden');
  }
}

function renderLogs() {
  const container = document.getElementById('logsContainer');
  container.innerHTML = '';

  const filterPage = document.getElementById('pageFilterSelect').value;
  const searchTerm = (document.getElementById('logSearchInput').value || '').toLowerCase();

  appData.entries.forEach((entry, index) => {
    const pageNum = Math.floor(index / 2) + 2; // page 2 is entries 0 & 1
    const slotName = (index % 2 === 0) ? 'ช่วงบน' : 'ช่วงล่าง';

    // Page filter
    if (filterPage !== 'all' && parseInt(filterPage) !== pageNum) {
      return;
    }

    // Search filter
    if (searchTerm) {
      const textCorpus = `${entry.date} ${entry.tasks} ${entry.problems} ${entry.solutions}`.toLowerCase();
      if (!textCorpus.includes(searchTerm)) {
        return;
      }
    }

    const card = document.createElement('div');
    card.className = 'log-card bg-white rounded-2xl shadow-xs border border-slate-200 p-5 space-y-4';
    card.id = `entryCard_${index}`;

    // Thai formatted date preview
    const dateDisplay = formatThaiDateString(entry.date);

    card.innerHTML = `
      <!-- Card Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
        <div class="flex items-center space-x-3">
          <span class="w-8 h-8 rounded-xl bg-psu-light text-psu-blue flex items-center justify-center font-bold text-sm">
            #${index + 1}
          </span>
          <div>
            <div class="flex items-center space-x-2">
              <span class="font-bold text-slate-800 text-sm">วันที่ ${index + 1}</span>
              <span class="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">หน้า ${pageNum} (${slotName})</span>
            </div>
            <span class="text-xs text-sky-700 font-medium">${dateDisplay}</span>
          </div>
        </div>

        <!-- Action Controls -->
        <div class="flex items-center space-x-1 self-end sm:self-center">
          <button onclick="duplicateDay(${index})" title="คัดลอกรายการนี้" class="p-1.5 text-slate-400 hover:text-psu-blue hover:bg-slate-50 rounded-lg transition">
            <i data-lucide="copy" class="w-4 h-4"></i>
          </button>
          <button onclick="moveDay(${index}, -1)" ${index === 0 ? 'disabled class="p-1.5 text-slate-200 cursor-not-allowed"' : 'title="เลื่อนขึ้น" class="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded-lg transition"'}>
            <i data-lucide="chevron-up" class="w-4 h-4"></i>
          </button>
          <button onclick="moveDay(${index}, 1)" ${index === appData.entries.length - 1 ? 'disabled class="p-1.5 text-slate-200 cursor-not-allowed"' : 'title="เลื่อนลง" class="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded-lg transition"'}>
            <i data-lucide="chevron-down" class="w-4 h-4"></i>
          </button>
          <button onclick="deleteDay(${index})" title="ลบรายการนี้" class="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition">
            <i data-lucide="trash" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <!-- Form Inputs Grid -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <!-- Date -->
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">วันที่ (พ.ศ.)</label>
          <input type="date" value="${entry.date || ''}" onchange="updateEntryField(${index}, 'date', this.value)" class="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-psu-blue focus:ring-1 focus:ring-psu-blue outline-none">
        </div>

        <!-- Start Time -->
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">เวลาเริ่มปฏิบัติงาน</label>
          <div class="flex items-center space-x-1">
            <input type="text" value="${entry.time_start || '08:30'}" onchange="updateEntryField(${index}, 'time_start', this.value)" placeholder="08:30" class="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-psu-blue outline-none">
            <button onclick="quickSetTime(${index}, '08:30', '16:30')" class="px-2 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg whitespace-nowrap font-medium" title="ตั้งค่า 08:30 - 16:30">
              มาตรฐาน
            </button>
          </div>
        </div>

        <!-- End Time -->
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">เวลาเลิกปฏิบัติงาน</label>
          <input type="text" value="${entry.time_end || '16:30'}" onchange="updateEntryField(${index}, 'time_end', this.value)" placeholder="16:30" class="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-psu-blue outline-none">
        </div>
      </div>

      <!-- Multi-line Fields -->
      <div class="space-y-3 pt-1">
        <!-- 1. Tasks -->
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="text-xs font-bold text-slate-700">ลักษณะงานที่ได้ปฏิบัติ (บรรจุได้ประมาณ 3 บรรทัด)</label>
            <div class="flex items-center space-x-1.5">
              <button onclick="openTemplateSelector(${index}, 'tasks')" class="text-xs text-psu-blue hover:underline flex items-center gap-1 font-medium">
                <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> เลือกข้อความสำเร็จรูป
              </button>
            </div>
          </div>
          <textarea rows="2" oninput="updateEntryField(${index}, 'tasks', this.value)" placeholder="อธิบายงานที่ปฏิบัติในวันนี้..." class="w-full px-3.5 py-2 text-xs font-sarabun border border-slate-300 rounded-xl focus:border-psu-blue outline-none">${entry.tasks || ''}</textarea>
        </div>

        <!-- 2. Problems & Solutions (2 columns) -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-bold text-slate-700">ปัญหาที่พบ</label>
              <button onclick="openTemplateSelector(${index}, 'problems')" class="text-xs text-psu-blue hover:underline flex items-center gap-1">
                <i data-lucide="sparkles" class="w-3 h-3"></i> สำเร็จรูป
              </button>
            </div>
            <textarea rows="2" oninput="updateEntryField(${index}, 'problems', this.value)" placeholder="ปัญหาหรืออุปสรรคที่พบ..." class="w-full px-3.5 py-2 text-xs font-sarabun border border-slate-300 rounded-xl focus:border-psu-blue outline-none">${entry.problems || ''}</textarea>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-bold text-slate-700">แนวทางแก้ไขปัญหา</label>
              <button onclick="openTemplateSelector(${index}, 'solutions')" class="text-xs text-psu-blue hover:underline flex items-center gap-1">
                <i data-lucide="sparkles" class="w-3 h-3"></i> สำเร็จรูป
              </button>
            </div>
            <textarea rows="2" oninput="updateEntryField(${index}, 'solutions', this.value)" placeholder="วิธีแก้ไขปัญหา..." class="w-full px-3.5 py-2 text-xs font-sarabun border border-slate-300 rounded-xl focus:border-psu-blue outline-none">${entry.solutions || ''}</textarea>
          </div>
        </div>

        <!-- 3. Feedback -->
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="text-xs font-bold text-slate-700">ข้อเสนอแนะจากพนักงานที่ปรึกษา (พี่เลี้ยง)</label>
            <button onclick="openTemplateSelector(${index}, 'feedback')" class="text-xs text-psu-blue hover:underline flex items-center gap-1 font-medium">
              <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> เลือกข้อเสนอแนะสำเร็จรูป
            </button>
          </div>
          <input type="text" value="${entry.feedback || ''}" oninput="updateEntryField(${index}, 'feedback', this.value)" placeholder="ความเห็นหรือข้อเสนอแนะของพี่เลี้ยง..." class="w-full px-3.5 py-2 text-xs font-sarabun border border-slate-300 rounded-xl focus:border-psu-blue outline-none">
        </div>
      </div>
    `;

    container.appendChild(card);
  });

  lucide.createIcons();
  updateSummaryStats();
}

function updateEntryField(index, field, value) {
  if (appData.entries[index]) {
    appData.entries[index][field] = value;
    saveDataLocally();
    triggerDebouncedServerSave();
    if (field === 'date') {
      updateSummaryStats();
    }
  }
}

function quickSetTime(index, start, end) {
  if (appData.entries[index]) {
    appData.entries[index].time_start = start;
    appData.entries[index].time_end = end;
    renderLogs();
    saveDataLocally();
    triggerDebouncedServerSave();
  }
}

function addNewDay(initialData = null) {
  if (appData.entries.length >= 104) {
    Swal.fire({
      icon: 'warning',
      title: 'ครบจำนวนสูงสุดแล้ว',
      text: 'สมุดบันทึกเล่มนี้รองรับได้สูงสุด 104 วัน (52 หน้า)'
    });
    return;
  }

  // Calculate next date if possible
  let nextDate = '';
  if (appData.entries.length > 0) {
    const lastDate = appData.entries[appData.entries.length - 1].date;
    if (lastDate) {
      const d = new Date(lastDate);
      d.setDate(d.getDate() + 1);
      // If weekend, advance to Monday
      if (d.getDay() === 6) d.setDate(d.getDate() + 2);
      if (d.getDay() === 0) d.setDate(d.getDate() + 1);
      nextDate = d.toISOString().split('T')[0];
    }
  } else {
    nextDate = new Date().toISOString().split('T')[0];
  }

  const newEntry = initialData || {
    date: nextDate,
    time_start: '08:30',
    time_end: '16:30',
    tasks: '',
    problems: 'ไม่มีปัญหาในการปฏิบัติงาน',
    solutions: 'ดำเนินงานตามแผนงานปกติ',
    feedback: 'ผลการปฏิบัติงานเป็นไปตามเกณฑ์ดี'
  };

  appData.entries.push(newEntry);
  saveDataLocally();
  triggerDebouncedServerSave();
  renderLogs();

  // Scroll to bottom
  const lastIndex = appData.entries.length - 1;
  const el = document.getElementById(`entryCard_${lastIndex}`);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function duplicateDay(index) {
  const item = JSON.parse(JSON.stringify(appData.entries[index]));
  // Shift date if possible
  if (item.date) {
    const d = new Date(item.date);
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 6) d.setDate(d.getDate() + 2);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    item.date = d.toISOString().split('T')[0];
  }
  appData.entries.splice(index + 1, 0, item);
  saveDataLocally();
  triggerDebouncedServerSave();
  renderLogs();
}

function deleteDay(index) {
  Swal.fire({
    title: `ลบวันที่ ${index + 1}?`,
    text: 'ต้องการลบรายการบันทึกของวันนี้ใช่หรือไม่?',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'ใช่, ลบเลย',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#e11d48'
  }).then((result) => {
    if (result.isConfirmed) {
      appData.entries.splice(index, 1);
      saveDataLocally();
      triggerDebouncedServerSave();
      renderLogs();
    }
  });
}

function moveDay(index, dir) {
  const target = index + dir;
  if (target < 0 || target >= appData.entries.length) return;
  const temp = appData.entries[index];
  appData.entries[index] = appData.entries[target];
  appData.entries[target] = temp;
  saveDataLocally();
  triggerDebouncedServerSave();
  renderLogs();
}

function confirmClearAllLogs() {
  if (appData.entries.length === 0) return;
  Swal.fire({
    title: 'ลบรายการทั้งหมด?',
    text: 'การกระทำนี้จะลบรายการบันทึกประจำวันทั้งหมด (ข้อมูลหน้าปกจะไม่ถูกลบ)',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'ลบทั้งหมด',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#e11d48'
  }).then((result) => {
    if (result.isConfirmed) {
      appData.entries = [];
      saveDataLocally();
      triggerDebouncedServerSave();
      renderLogs();
    }
  });
}

function filterLogs() {
  renderLogs();
}

function updatePreviewPageOptions() {
  const sel = document.getElementById('previewPageSelect');
  const filterSel = document.getElementById('pageFilterSelect');
  if (!sel) return;

  sel.innerHTML = '';
  filterSel.innerHTML = '<option value="all">ทุกหน้า (ทั้งหมด)</option>';

  // Page 1: Cover
  sel.add(new Option('หน้า 1: หน้าปก (Cover)', 1));

  // Pages 2 to 53: Daily Logs
  const totalEntries = appData.entries.length;
  const maxPageWithData = Math.max(2, Math.min(53, Math.floor(totalEntries / 2) + 2));

  for (let p = 2; p <= 53; p++) {
    const e1 = (p - 2) * 2 + 1;
    const e2 = e1 + 1;
    const hasData = (e1 <= totalEntries);
    const label = `หน้า ${p}: บันทึกวัน #${e1}${e2 <= 104 ? ` - #${e2}` : ''} ${hasData ? '●' : ''}`;
    sel.add(new Option(label, p));
    filterSel.add(new Option(`หน้า ${p} (วัน #${e1} - #${e2})`, p));
  }

  // Page 54: Notes
  sel.add(new Option('หน้า 54: บันทึกเพิ่มเติม', 54));
  // Page 55: Back Cover
  sel.add(new Option('หน้า 55: ปกหลัง', 55));

  sel.value = previewPageNum;
}

// ==========================================================
// TEMPLATE SNIPPET SELECTOR MODAL
// ==========================================================
function openTemplateSelector(entryIndex, fieldType) {
  const templates = QUICK_TEMPLATES[fieldType] || [];
  let html = '<div class="space-y-2 text-left text-xs max-h-72 overflow-y-auto">';
  templates.forEach((t, i) => {
    html += `
      <div onclick="applyTemplateSnippet(${entryIndex}, '${fieldType}', '${encodeURIComponent(t)}')" 
           class="p-2.5 bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-psu-blue rounded-xl cursor-pointer transition">
        ${t}
      </div>
    `;
  });
  html += '</div>';

  Swal.fire({
    title: 'เลือกข้อความสำเร็จรูป',
    html: html,
    showConfirmButton: false,
    showCloseButton: true
  });
}

function applyTemplateSnippet(entryIndex, fieldType, encodedText) {
  const text = decodeURIComponent(encodedText);
  if (appData.entries[entryIndex]) {
    appData.entries[entryIndex][fieldType] = text;
    saveDataLocally();
    triggerDebouncedServerSave();
    renderLogs();
    Swal.close();
  }
}

// ==========================================================
// BATCH DATE GENERATOR
// ==========================================================
function openBatchModal() {
  document.getElementById('batchModal').classList.remove('hidden');
  lucide.createIcons();
}

function closeBatchModal() {
  document.getElementById('batchModal').classList.add('hidden');
}

function generateBatchDays() {
  const startStr = document.getElementById('batchStartDate').value;
  const endStr = document.getElementById('batchEndDate').value;
  const startTime = document.getElementById('batchStartTime').value || '08:30';
  const endTime = document.getElementById('batchEndTime').value || '16:30';
  const mode = document.querySelector('input[name="batchMode"]:checked').value;

  if (!startStr || !endStr) {
    Swal.fire({
      icon: 'warning',
      title: 'กรุณาระบุวันที่',
      text: 'โปรดเลือกทั้งวันที่เริ่มต้นและสิ้นสุด'
    });
    return;
  }

  const dStart = new Date(startStr);
  const dEnd = new Date(endStr);

  if (dStart > dEnd) {
    Swal.fire({
      icon: 'warning',
      title: 'ช่วงวันที่ไม่ถูกต้อง',
      text: 'วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด'
    });
    return;
  }

  const allowedDays = {
    1: document.getElementById('batchWorkMon').checked,
    2: document.getElementById('batchWorkTue').checked,
    3: document.getElementById('batchWorkWed').checked,
    4: document.getElementById('batchWorkThu').checked,
    5: document.getElementById('batchWorkFri').checked,
    6: document.getElementById('batchWorkSat').checked,
    0: false // Sunday
  };

  const newEntries = [];
  let curr = new Date(dStart);

  while (curr <= dEnd && newEntries.length < 104) {
    const dayOfWeek = curr.getDay();
    if (allowedDays[dayOfWeek]) {
      const isoDate = curr.toISOString().split('T')[0];
      newEntries.push({
        date: isoDate,
        time_start: startTime,
        time_end: endTime,
        tasks: '',
        problems: 'ไม่มีปัญหาในการปฏิบัติงาน',
        solutions: 'ดำเนินงานตามแผนงานปกติ',
        feedback: 'ผลการปฏิบัติงานเป็นไปตามเกณฑ์ดี'
      });
    }
    curr.setDate(curr.getDate() + 1);
  }

  if (mode === 'replace') {
    appData.entries = newEntries;
  } else {
    appData.entries = appData.entries.concat(newEntries).slice(0, 104);
  }

  saveDataLocally();
  triggerDebouncedServerSave();
  renderLogs();
  closeBatchModal();

  Swal.fire({
    icon: 'success',
    title: 'สร้างวันทำงานเรียบร้อย',
    text: `สร้างรายการบันทึกทั้งหมด ${newEntries.length} วันเรียบร้อยแล้ว`
  });
}

// ==========================================================
// ADDITIONAL NOTES (PAGE 54)
// ==========================================================
function updateNotesCountAndAutosave() {
  appData.notes = document.getElementById('notesInput').value;
  updateNotesCount();
  saveDataLocally();
  triggerDebouncedServerSave();
}

function updateNotesCount() {
  const text = appData.notes || '';
  const lines = text.split('\n').length;
  const badge = document.getElementById('notesLineCounter');
  if (badge) {
    badge.textContent = `บรรทัดที่ใช้งาน: ประมาณ ${lines} / 28 บรรทัด`;
    if (lines > 28) {
      badge.className = 'line-counter-badge danger';
    } else if (lines > 24) {
      badge.className = 'line-counter-badge warning';
    } else {
      badge.className = 'line-counter-badge';
    }
  }
}

function insertSampleNotes() {
  const sample = `ตลอดระยะเวลาที่ได้มาปฏิบัติงานสหกิจศึกษา ณ สถานประกอบการแห่งนี้ ได้รับประสบการณ์การทำงานจริงร่วมกับทีมงานมืออาชีพในแผนก ได้พัฒนาทั้งทักษะด้านเทคโนโลยีและกระบวนการทำงานที่เป็นระบบ

สิ่งที่ได้เรียนรู้และพัฒนาขึ้น:
1. กระบวนการพัฒนาซอฟต์แวร์ตามมาตรฐาน Agile / Scrum และการทำงานร่วมกันผ่าน Git
2. ทักษะการวิเคราะห์และออกแบบฐานข้อมูลให้รองรับการขยายตัวในอนาคต
3. การพัฒนา Web Application ทั้งส่วน Frontend และ Backend ให้ปลอดภัยและมีประสิทธิภาพ
4. การแก้ไขปัญหาเฉพาะหน้าและการสื่อสารรายงานความคืบหน้าแก่องค์กรอย่างมืออาชีพ

ขอขอบพระคุณพนักงานที่ปรึกษา (พี่เลี้ยง) และพี่ๆ ในทีมงานทุกท่านที่ให้คำแนะนำ การสอนงาน และความอบอุ่นตลอดระยะเวลาการปฏิบัติงานสหกิจศึกษาครั้งนี้เป็นอย่างยิ่ง`;
  
  document.getElementById('notesInput').value = sample;
  updateNotesCountAndAutosave();
}

// ==========================================================
// SIGNATURE CANVAS & UPLOAD
// ==========================================================
function initSignatureCanvas() {
  sigCanvas = document.getElementById('signatureCanvas');
  if (!sigCanvas) return;
  sigCtx = sigCanvas.getContext('2d');
  sigCtx.lineWidth = 2.5;
  sigCtx.lineCap = 'round';
  sigCtx.lineJoin = 'round';
  sigCtx.strokeStyle = '#002D62';

  const getPos = (e) => {
    const rect = sigCanvas.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);
    return {
      x: (clientX - rect.left) * (sigCanvas.width / rect.width),
      y: (clientY - rect.top) * (sigCanvas.height / rect.height)
    };
  };

  const startDraw = (e) => {
    isDrawing = true;
    const pos = getPos(e);
    sigCtx.beginPath();
    sigCtx.moveTo(pos.x, pos.y);
    e.preventDefault();
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const pos = getPos(e);
    sigCtx.lineTo(pos.x, pos.y);
    sigCtx.stroke();
    e.preventDefault();
  };

  const stopDraw = () => {
    isDrawing = false;
  };

  sigCanvas.addEventListener('mousedown', startDraw);
  sigCanvas.addEventListener('mousemove', draw);
  sigCanvas.addEventListener('mouseup', stopDraw);
  sigCanvas.addEventListener('mouseleave', stopDraw);

  sigCanvas.addEventListener('touchstart', startDraw, { passive: false });
  sigCanvas.addEventListener('touchmove', draw, { passive: false });
  sigCanvas.addEventListener('touchend', stopDraw);
}

function clearSignatureCanvas() {
  if (!sigCtx) return;
  sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
}

function saveSignatureFromCanvas() {
  const dataURL = sigCanvas.toDataURL('image/png');
  appData.default_advisor.signature_img = dataURL;
  updateSignaturePreview();
  saveDataLocally();
  triggerDebouncedServerSave();
  Swal.fire({
    icon: 'success',
    title: 'บันทึกลายเซ็นแล้ว',
    timer: 1200,
    showConfirmButton: false
  });
}

function setSigMode(mode) {
  sigMode = mode;
  document.getElementById('sigAreaDraw').classList.toggle('hidden', mode !== 'draw');
  document.getElementById('sigAreaUpload').classList.toggle('hidden', mode !== 'upload');
  document.getElementById('sigAreaText').classList.toggle('hidden', mode !== 'text');

  document.getElementById('btnSigDraw').className = mode === 'draw' 
    ? 'pb-2 px-2 font-semibold text-psu-blue border-b-2 border-psu-blue flex items-center gap-1'
    : 'pb-2 px-2 font-medium text-slate-500 hover:text-slate-800 flex items-center gap-1';
  document.getElementById('btnSigUpload').className = mode === 'upload' 
    ? 'pb-2 px-2 font-semibold text-psu-blue border-b-2 border-psu-blue flex items-center gap-1'
    : 'pb-2 px-2 font-medium text-slate-500 hover:text-slate-800 flex items-center gap-1';
  document.getElementById('btnSigText').className = mode === 'text' 
    ? 'pb-2 px-2 font-semibold text-psu-blue border-b-2 border-psu-blue flex items-center gap-1'
    : 'pb-2 px-2 font-medium text-slate-500 hover:text-slate-800 flex items-center gap-1';
}

async function handleSignatureFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
    const rawB64 = e.target.result;
    try {
      // Auto-process signature for transparent background
      const res = await fetch('/api/process-signature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: rawB64, threshold: 220 })
      });
      const json = await res.json();
      if (json.status === 'success' && json.image) {
        appData.default_advisor.signature_img = json.image;
      } else {
        appData.default_advisor.signature_img = rawB64;
      }
    } catch (err) {
      appData.default_advisor.signature_img = rawB64;
    }
    updateSignaturePreview();
    saveDataLocally();
    triggerDebouncedServerSave();
  };
  reader.readAsDataURL(file);
}

function removeSignature() {
  appData.default_advisor.signature_img = '';
  clearSignatureCanvas();
  updateSignaturePreview();
  saveDataLocally();
  triggerDebouncedServerSave();
}

function updateSignaturePreview() {
  const container = document.getElementById('sigPreviewContainer');
  if (!container) return;
  if (appData.default_advisor.signature_img) {
    container.innerHTML = `<img src="${appData.default_advisor.signature_img}" class="max-h-8 object-contain">`;
  } else {
    container.innerHTML = `<span class="text-xs text-slate-400 italic">ยังไม่มีลายเซ็น</span>`;
  }
}

// ==========================================================
// PREVIEW ENGINE
// ==========================================================
function changePreviewPage(val) {
  previewPageNum = parseInt(val);
  refreshPreview();
}

function prevPreviewPage() {
  if (previewPageNum > 1) {
    previewPageNum--;
    document.getElementById('previewPageSelect').value = previewPageNum;
    refreshPreview();
  }
}

function nextPreviewPage() {
  if (previewPageNum < 55) {
    previewPageNum++;
    document.getElementById('previewPageSelect').value = previewPageNum;
    refreshPreview();
  }
}

async function refreshPreview() {
  const loading = document.getElementById('previewLoading');
  const previewImg = document.getElementById('previewImage');
  loading.classList.remove('hidden');
  previewImg.classList.add('opacity-40');

  try {
    const res = await fetch('/api/preview-page', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        form_data: appData,
        page_num: previewPageNum,
        dpi: 140
      })
    });
    const json = await res.json();
    if (json.status === 'success' && json.image) {
      previewImg.src = json.image;
    }
  } catch (e) {
    console.error('Preview error:', e);
  } finally {
    loading.classList.add('hidden');
    previewImg.classList.remove('opacity-40');
  }
}

// ==========================================================
// EXPORT & DOWNLOAD
// ==========================================================
let chosenExportMode = 'filled_only';

function openExportModal() {
  document.getElementById('exportModal').classList.remove('hidden');
  lucide.createIcons();
}

function closeExportModal() {
  document.getElementById('exportModal').classList.add('hidden');
}

function selectExportOption(mode) {
  chosenExportMode = mode;
  const isFilled = (mode === 'filled_only');
  document.getElementById('exportOptFilled').className = isFilled
    ? 'border-2 border-psu-blue bg-sky-50/50 p-4 rounded-xl cursor-pointer transition flex items-start gap-3'
    : 'border border-slate-200 hover:border-slate-300 p-4 rounded-xl cursor-pointer transition flex items-start gap-3';
  document.getElementById('exportOptAll').className = !isFilled
    ? 'border-2 border-psu-blue bg-sky-50/50 p-4 rounded-xl cursor-pointer transition flex items-start gap-3'
    : 'border border-slate-200 hover:border-slate-300 p-4 rounded-xl cursor-pointer transition flex items-start gap-3';
  document.querySelector(`input[name="exportModeChoice"][value="${mode}"]`).checked = true;
}

async function executeExportDownload() {
  closeExportModal();
  await downloadFilledPDF(chosenExportMode);
}

async function downloadFilledPDF(mode = 'filled_only') {
  Swal.fire({
    title: 'กำลังสร้างไฟล์ PDF...',
    html: 'ระบบกำลังนำข้อมูลกรอกลงในแม่แบบ PDF ต้นฉบับ และแทรกฟอนต์ TH Sarabun ให้คมชัด...',
    allowOutsideClick: false,
    didOpen: () => {
      Swal.showLoading();
    }
  });

  try {
    const res = await fetch('/api/export-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        form_data: appData,
        mode: mode
      })
    });

    if (!res.ok) throw new Error('PDF Generation Failed');

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const studentId = appData.cover.student_id || 'CWIE';
    a.download = `CWIE_Logbook_${studentId}_PSU.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();

    Swal.fire({
      icon: 'success',
      title: 'ดาวน์โหลดสำเร็จ!',
      text: 'ไฟล์ PDF ถูกสร้างและดาวน์โหลดเรียบร้อยแล้ว',
      timer: 2000,
      showConfirmButton: false
    });
  } catch (e) {
    console.error('Download error:', e);
    Swal.fire({
      icon: 'error',
      title: 'เกิดข้อผิดพลาด',
      text: 'ไม่สามารถสร้างไฟล์ PDF ได้ โปรดตรวจสอบข้อมูลและลองใหม่อีกครั้ง'
    });
  }
}

// Backup & Restore
function exportJSONBackup() {
  const jsonStr = JSON.stringify(appData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const studentId = appData.cover.student_id || 'Backup';
  a.download = `CWIE_Backup_${studentId}_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importJSONBackup(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (data && (data.cover || data.entries)) {
        appData = data;
        renderAll();
        saveDataLocally();
        triggerDebouncedServerSave();
        Swal.fire({
          icon: 'success',
          title: 'นำเข้าข้อมูลเรียบร้อย',
          timer: 1500,
          showConfirmButton: false
        });
      }
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'ไฟล์ไม่ถูกต้อง',
        text: 'กรุณาเลือกไฟล์ JSON สำรองที่ถูกต้อง'
      });
    }
  };
  reader.readAsText(file);
}

async function loadSampleData() {
  Swal.fire({
    title: 'โหลดข้อมูลตัวอย่าง?',
    text: 'ข้อมูลตัวอย่างจะช่วยให้คุณเห็นรูปแบบการกรอกสมุดบันทึก CWIE ที่สมบูรณ์',
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'โหลดตัวอย่าง',
    cancelButtonText: 'ยกเลิก'
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        const res = await fetch('/api/sample-data');
        const json = await res.json();
        if (json.status === 'success' && json.data) {
          appData = json.data;
          renderAll();
          saveDataLocally();
          triggerDebouncedServerSave();
          Swal.fire({
            icon: 'success',
            title: 'โหลดข้อมูลตัวอย่างแล้ว',
            timer: 1400,
            showConfirmButton: false
          });
        }
      } catch (e) {
        console.error('Error loading sample data:', e);
      }
    }
  });
}

// Thai Date Formatter Helper
function formatThaiDateString(dateStr) {
  if (!dateStr) return '';
  const thaiMonths = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];

  if (dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0]);
      const m = parseInt(parts[1]) - 1;
      const d = parseInt(parts[2]);
      const beY = (y < 2400) ? y + 543 : y;
      return `${d} ${thaiMonths[m]} พ.ศ. ${beY}`;
    }
  }
  return dateStr;
}
