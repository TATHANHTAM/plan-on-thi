/* Đích 07/01 · Kế hoạch ôn thi ATTT năm 2
 * Pure vanilla JS, hash-routed, zero external dependencies, XSS-safe DOM rendering.
 */
(function (root) {
  'use strict';

  var DATA = typeof module !== 'undefined' && module.exports
    ? require('./data.js')
    : root.ONTHI_DATA;

  var VALID_STATUSES = ['not_started', 'in_progress', 'redo', 'done'];
  var STATUS_LABELS = {
    not_started: 'Chưa làm',
    in_progress: 'Đang làm',
    redo: 'Cần làm lại',
    done: 'Đã đạt'
  };

  var RHYTHM_PRESETS = [
    { id: 'start5', label: '5p khởi động', phases: [{ kind: 'focus', label: 'Khởi động', minutes: 5 }] },
    {
      id: 'r40',
      label: '40/10/40',
      phases: [
        { kind: 'focus', label: 'Học chặng 1', minutes: 40 },
        { kind: 'break', label: 'Nghỉ ngắn', minutes: 10 },
        { kind: 'focus', label: 'Học chặng 2', minutes: 40 }
      ]
    },
    {
      id: 'r35',
      label: '35/5/35',
      phases: [
        { kind: 'focus', label: 'Học chặng 1', minutes: 35 },
        { kind: 'break', label: 'Nghỉ ngắn', minutes: 5 },
        { kind: 'focus', label: 'Học chặng 2', minutes: 35 }
      ]
    },
    {
      id: 'r25',
      label: '25/5',
      phases: [
        { kind: 'focus', label: 'Tập trung 25p', minutes: 25 },
        { kind: 'break', label: 'Nghỉ ngắn', minutes: 5 }
      ]
    },
    { id: 'continuous', label: 'Liên tục', phases: [{ kind: 'focus', label: 'Học liên tục', minutes: 50 }] }
  ];

  // =========================================================================
  // Pure Helpers (Time, Effective Schedule, Stats, Conflicts, Reviews, JSON)
  // =========================================================================

  function getVietnamNow(epochMs) {
    var nowMs = typeof epochMs === 'number' ? epochMs : Date.now();
    var dtf = new Intl.DateTimeFormat('en-CA', {
      timeZone: DATA.TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    var parts = dtf.formatToParts(new Date(nowMs));
    var map = {};
    for (var i = 0; i < parts.length; i++) {
      map[parts[i].type] = parts[i].value;
    }
    var hh = map.hour === '24' ? '00' : map.hour;
    return {
      dateStr: map.year + '-' + map.month + '-' + map.day,
      timeStr: hh + ':' + map.minute,
      secondStr: map.second,
      minutesOfDay: parseInt(hh, 10) * 60 + parseInt(map.minute, 10),
      epochMs: nowMs
    };
  }

  function toVietnamEpoch(dateStr, timeStr) {
    if (!dateStr || !timeStr) return null;
    var iso = dateStr + 'T' + timeStr + ':00+07:00';
    var t = Date.parse(iso);
    return isNaN(t) ? null : t;
  }

  function isValidTimeStr(str) {
    if (typeof str !== 'string') return false;
    var m = str.match(/^(\d{2}):(\d{2})$/);
    if (!m) return false;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    return h >= 0 && h <= 23 && min >= 0 && min <= 59;
  }

  function isValidDateStr(str) {
    if (typeof str !== 'string') return false;
    var m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10);
    var d = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
    var dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  function addDays(dateStr, days) {
    var parts = dateStr.split('-').map(Number);
    var dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
    var y = dt.getUTCFullYear();
    var m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    var d = String(dt.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function formatDateShort(dateStr) {
    if (!dateStr) return '';
    var p = dateStr.split('-');
    return p[2] + '/' + p[1];
  }

  function formatDateVN(dateStr) {
    if (!dateStr) return '';
    var p = dateStr.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  function parseTimeToMinutes(timeStr) {
    if (!isValidTimeStr(timeStr)) return null;
    var p = timeStr.split(':');
    return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
  }

  function minutesToTimeStr(mins) {
    var clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
    var h = Math.floor(clamped / 60);
    var m = clamped % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  function formatDurationLabel(totalMinutes) {
    var m = Math.max(0, Math.round(totalMinutes || 0));
    var h = Math.floor(m / 60);
    var rem = m % 60;
    if (h === 0) return rem + ' phút';
    if (rem === 0) return h + ' giờ';
    return h + ' giờ ' + rem + ' phút';
  }

  function formatClockMS(ms) {
    var totalSec = Math.max(0, Math.ceil(ms / 1000));
    var h = Math.floor(totalSec / 3600);
    var m = Math.floor((totalSec % 3600) / 60);
    var s = totalSec % 60;
    if (h > 0) {
      return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function formatCountdown(targetEpoch, nowEpoch) {
    var diff = targetEpoch - nowEpoch;
    if (diff <= 0) return 'Đã đến giờ';
    var totalSec = Math.floor(diff / 1000);
    var days = Math.floor(totalSec / 86400);
    var hours = Math.floor((totalSec % 86400) / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;
    if (days > 0) return days + ' ngày ' + hours + 'g ' + mins + 'p';
    if (hours > 0) return hours + 'g ' + String(mins).padStart(2, '0') + 'p ' + String(secs).padStart(2, '0') + 's';
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function getTaskOverride(state, taskId) {
    return (state && state.customSchedule && state.customSchedule[taskId]) || null;
  }

  function getEffectiveTask(task, state) {
    var ov = getTaskOverride(state, task.id);
    if (!ov) {
      return {
        id: task.id,
        date: task.date,
        start: task.start,
        end: task.end,
        timeLabel: task.timeLabel,
        type: task.type,
        task: task.task,
        target: task.target,
        weekId: task.weekId,
        mockPairId: task.mockPairId,
        isMiniTest: task.isMiniTest,
        isReviewSlot: task.isReviewSlot,
        isEdited: false
      };
    }
    var start = ov.start !== undefined ? ov.start : task.start;
    var end = ov.end !== undefined ? ov.end : task.end;
    var timeLabel = task.timeLabel;
    if (start && end) {
      timeLabel = start + '-' + end;
    } else if (start && !end) {
      timeLabel = start;
    }
    return {
      id: task.id,
      date: task.date,
      start: start,
      end: end,
      timeLabel: timeLabel,
      type: task.type,
      task: typeof ov.task === 'string' ? ov.task : task.task,
      target: typeof ov.target === 'string' ? ov.target : task.target,
      weekId: task.weekId,
      mockPairId: task.mockPairId,
      isMiniTest: task.isMiniTest,
      isReviewSlot: task.isReviewSlot,
      isEdited: true
    };
  }

  function getTaskDurationMinutes(task, state) {
    var eff = getEffectiveTask(task, state);
    if (!eff.start || !eff.end) return 0;
    var s = parseTimeToMinutes(eff.start);
    var e = parseTimeToMinutes(eff.end);
    if (s === null || e === null || e <= s) return 0;
    return e - s;
  }

  function getTaskEntry(state, taskId) {
    var ts = (state && state.taskState && state.taskState[taskId]) || null;
    if (!ts) {
      return {
        status: 'not_started',
        problemCode: '',
        note: '',
        focusMinutes: 0,
        completedAt: null
      };
    }
    return {
      status: VALID_STATUSES.indexOf(ts.status) !== -1 ? ts.status : 'not_started',
      problemCode: typeof ts.problemCode === 'string' ? ts.problemCode : '',
      note: typeof ts.note === 'string' ? ts.note : '',
      focusMinutes: typeof ts.focusMinutes === 'number' && ts.focusMinutes >= 0 ? ts.focusMinutes : 0,
      completedAt: ts.completedAt || null
    };
  }

  function getAllScheduleMap() {
    var map = {};
    for (var i = 0; i < DATA.SCHEDULE.length; i++) {
      map[DATA.SCHEDULE[i].id] = DATA.SCHEDULE[i];
    }
    return map;
  }

  var SCHEDULE_MAP = getAllScheduleMap();

  function computeStats(schedule, state, filterFn) {
    var list = schedule || DATA.SCHEDULE;
    var plannedD = 0, plannedX = 0, plannedR = 0;
    var doneD = 0, doneX = 0, doneR = 0;
    var focusD = 0, focusX = 0, focusR = 0;
    var filterTotalDX = 0, filterDoneDX = 0;
    var doneDXCount = 0;
    var totalDXCount = 0;

    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      var eff = getEffectiveTask(raw, state);
      var dur = getTaskDurationMinutes(raw, state);
      var entry = getTaskEntry(state, raw.id);
      var isDone = entry.status === 'done';

      if (eff.type === 'D') {
        plannedD += dur;
        focusD += entry.focusMinutes;
        totalDXCount++;
        if (isDone) {
          doneD += dur;
          doneDXCount++;
        }
      } else if (eff.type === 'X') {
        plannedX += dur;
        focusX += entry.focusMinutes;
        totalDXCount++;
        if (isDone) {
          doneX += dur;
          doneDXCount++;
        }
      } else if (eff.type === 'R') {
        plannedR += dur;
        focusR += entry.focusMinutes;
        if (isDone) doneR += dur;
      }

      if (!filterFn || filterFn(eff, entry)) {
        if (eff.type === 'D' || eff.type === 'X') {
          filterTotalDX += dur;
          if (isDone) filterDoneDX += dur;
        }
      }
    }

    var xp = doneDXCount * 10;
    var level = Math.floor(xp / 50) + 1;
    var xpInLevel = xp % 50;

    var filterPct = filterTotalDX === 0 ? null : Math.round((filterDoneDX / filterTotalDX) * 1000) / 10;
    var totalDX = plannedD + plannedX;
    var doneDX = doneD + doneX;
    var overallPct = totalDX === 0 ? null : Math.round((doneDX / totalDX) * 1000) / 10;

    return {
      plannedD: plannedD,
      plannedX: plannedX,
      plannedR: plannedR,
      plannedDX: totalDX,
      doneD: doneD,
      doneX: doneX,
      doneR: doneR,
      doneDX: doneDX,
      focusD: Math.round(focusD * 10) / 10,
      focusX: Math.round(focusX * 10) / 10,
      focusR: Math.round(focusR * 10) / 10,
      focusDX: Math.round((focusD + focusX) * 10) / 10,
      doneDXCount: doneDXCount,
      totalDXCount: totalDXCount,
      xp: xp,
      level: level,
      xpInLevel: xpInLevel,
      filterTotalDX: filterTotalDX,
      filterDoneDX: filterDoneDX,
      filterPct: filterPct,
      filterLabel: filterTotalDX === 0 ? 'Không có phiên học' : filterPct + '%',
      overallPct: overallPct,
      overallLabel: totalDX === 0 ? 'Không có phiên học' : overallPct + '%'
    };
  }

  function detectConflicts(date, excludeIds, startMin, endMin, schedule, state) {
    if (startMin === null || endMin === null || endMin <= startMin) return [];
    var excl = Array.isArray(excludeIds) ? excludeIds : [excludeIds];
    var list = schedule || DATA.SCHEDULE;
    var conflicts = [];
    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      if (raw.date !== date) continue;
      if (excl.indexOf(raw.id) !== -1) continue;
      var eff = getEffectiveTask(raw, state);
      if (!eff.start || !eff.end) continue;
      var oStart = parseTimeToMinutes(eff.start);
      var oEnd = parseTimeToMinutes(eff.end);
      if (oStart === null || oEnd === null || oEnd <= oStart) continue;
      if (startMin < oEnd && oStart < endMin) {
        conflicts.push(eff);
      }
    }
    return conflicts;
  }

  function detectAllDayConflicts(date, schedule, state) {
    var list = (schedule || DATA.SCHEDULE).filter(function (t) { return t.date === date; });
    var conflictIds = {};
    for (var i = 0; i < list.length; i++) {
      var a = getEffectiveTask(list[i], state);
      if (!a.start || !a.end) continue;
      var as = parseTimeToMinutes(a.start);
      var ae = parseTimeToMinutes(a.end);
      if (as === null || ae === null || ae <= as) continue;
      for (var j = i + 1; j < list.length; j++) {
        var b = getEffectiveTask(list[j], state);
        if (!b.start || !b.end) continue;
        var bs = parseTimeToMinutes(b.start);
        var be = parseTimeToMinutes(b.end);
        if (bs === null || be === null || be <= bs) continue;
        if (as < be && bs < ae) {
          conflictIds[a.id] = true;
          conflictIds[b.id] = true;
        }
      }
    }
    return conflictIds;
  }

  function computeDayKpi(dateStr, schedule, state) {
    var meta = DATA.DAYS_META[dateStr];
    if (!meta) return null;
    if (!meta.hasKpi) {
      return {
        hasKpi: false,
        label: 'Ngày thi cuối không có KPI',
        minDone: false,
        standardDone: false,
        rewardEligible: false,
        minIds: [],
        minCompleted: 0,
        dxTotal: 0,
        dxDone: 0,
        isLightDay: false,
        allowsAdvanced: false
      };
    }
    var dayTasks = (schedule || DATA.SCHEDULE).filter(function (t) {
      return t.date === dateStr && (t.type === 'D' || t.type === 'X');
    });
    var minIds = meta.minIds || [];
    var minCompleted = 0;
    for (var i = 0; i < minIds.length; i++) {
      if (getTaskEntry(state, minIds[i]).status === 'done') minCompleted++;
    }
    var dxDone = 0;
    for (var j = 0; j < dayTasks.length; j++) {
      if (getTaskEntry(state, dayTasks[j].id).status === 'done') dxDone++;
    }
    var minDone = minIds.length > 0 && minCompleted === minIds.length;
    var standardDone = dayTasks.length > 0 && dxDone === dayTasks.length;
    return {
      hasKpi: true,
      label: standardDone ? 'Đạt KPI Chuẩn' : (minDone ? 'Đạt KPI Tối thiểu' : 'Đang thực hiện'),
      minDone: minDone,
      standardDone: standardDone,
      rewardEligible: standardDone,
      minIds: minIds,
      minCompleted: minCompleted,
      dxTotal: dayTasks.length,
      dxDone: dxDone,
      isLightDay: meta.isLightDay,
      allowsAdvanced: meta.allowsAdvanced
    };
  }

  function computeReviewMilestones(errorItem, schedule) {
    var list = schedule || DATA.SCHEDULE;
    var subject = errorItem.subject === 'X' ? 'X' : 'D';
    var examDate = DATA.EXAM_DATES[subject];
    var offsets = [1, 3, 7];
    var cards = [];

    for (var i = 0; i < offsets.length; i++) {
      var off = offsets[i];
      var targetDate = addDays(errorItem.date, off);
      if (targetDate >= examDate) continue;
      var dayMeta = DATA.DAYS_META[targetDate];
      var isLight = !!(dayMeta && dayMeta.isLightDay);
      var candidates = list.filter(function (t) {
        return t.date === targetDate && (t.type === subject || t.type === 'R');
      });
      var preferred = null;
      for (var c = 0; c < candidates.length; c++) {
        if (candidates[c].isReviewSlot && candidates[c].type === subject) {
          preferred = candidates[c];
          break;
        }
      }
      if (!preferred && candidates.length > 0) preferred = candidates[0];
      cards.push({
        id: errorItem.id + '-d' + off,
        errorId: errorItem.id,
        subject: subject,
        offsetDays: off,
        dueDate: targetDate,
        targetTaskId: preferred ? preferred.id : null,
        lightDayReadOnly: isLight,
        fallbackInRemediation: false,
        prompt: errorItem.title + (errorItem.symptom ? ' — ' + errorItem.symptom : ''),
        answer: errorItem.fix || errorItem.rootCause || 'Xem lại ghi chú gốc trong Sổ lỗi.',
        status: 'pending',
        createdAt: new Date().toISOString()
      });
    }

    if (cards.length === 0) {
      var fallbackId = subject === 'D' ? 'T22' : 'T71';
      if (errorItem.taskId && SCHEDULE_MAP[errorItem.taskId]) {
        fallbackId = errorItem.taskId;
      }
      var fbTask = SCHEDULE_MAP[fallbackId];
      var fbMeta = fbTask ? DATA.DAYS_META[fbTask.date] : null;
      cards.push({
        id: errorItem.id + '-fb',
        errorId: errorItem.id,
        subject: subject,
        offsetDays: 0,
        dueDate: fbTask ? fbTask.date : errorItem.date,
        targetTaskId: fallbackId,
        lightDayReadOnly: !!(fbMeta && fbMeta.isLightDay),
        fallbackInRemediation: true,
        prompt: errorItem.title + (errorItem.symptom ? ' — ' + errorItem.symptom : ''),
        answer: errorItem.fix || errorItem.rootCause || 'Xem lại trực tiếp trong phiên chữa.',
        status: 'pending',
        createdAt: new Date().toISOString()
      });
    }

    return cards;
  }

  function createDefaultState() {
    return {
      schemaVersion: DATA.SCHEMA_VERSION,
      theme: 'light',
      zenMode: false,
      soundEnabled: true,
      selectedDate: null,
      taskState: {},
      customSchedule: {},
      dailyChecklist: {},
      errors: [],
      reviewCards: [],
      miniTests: [],
      omittedLogs: [],
      mockSessions: {
        'mock-d': {
          started: false,
          totalMinutes: 120,
          questionLogs: {},
          checkedTests: false,
          notes: ''
        },
        'mock-x': {
          started: false,
          totalMinutes: 120,
          questionLogs: {},
          checkedTests: false,
          notes: ''
        }
      },
      timer: {
        mode: 'session',
        taskId: 'T01',
        mockPairId: null,
        presetId: 'start5',
        phaseIndex: 0,
        phases: [{ kind: 'focus', label: 'Khởi động', minutes: 5 }],
        status: 'idle', // idle | running | paused | finished
        phaseEndAt: null,
        remainingMs: 5 * 60 * 1000,
        phaseDurationMs: 5 * 60 * 1000,
        elapsedFocusLoggedMs: 0,
        lastSessionSummary: null
      },
      updatedAt: new Date().toISOString()
    };
  }

  function validateImportPayload(rawText) {
    var parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      return { ok: false, errors: ['File không phải định dạng JSON hợp lệ: ' + err.message] };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, errors: ['Cấu trúc gốc phải là một đối tượng JSON.'] };
    }

    var errs = [];
    if (parsed.schemaVersion !== DATA.SCHEMA_VERSION) {
      errs.push('Phiên bản dữ liệu không khớp (cần schemaVersion = ' + DATA.SCHEMA_VERSION + ').');
    }

    if (parsed.theme !== undefined && parsed.theme !== 'light' && parsed.theme !== 'dark') {
      errs.push('Giá trị theme không hợp lệ (chỉ chấp nhận "light" hoặc "dark").');
    }

    if (parsed.taskState !== undefined) {
      if (!parsed.taskState || typeof parsed.taskState !== 'object' || Array.isArray(parsed.taskState)) {
        errs.push('Trường taskState phải là đối tượng.');
      } else {
        var tsKeys = Object.keys(parsed.taskState);
        for (var i = 0; i < tsKeys.length; i++) {
          var tid = tsKeys[i];
          if (!SCHEDULE_MAP[tid]) {
            errs.push('Mã nhiệm vụ không tồn tại trong lịch gốc: ' + tid);
            break;
          }
          var entry = parsed.taskState[tid];
          if (!entry || typeof entry !== 'object') {
            errs.push('Dữ liệu trạng thái không hợp lệ ở ' + tid);
            break;
          }
          if (entry.status !== undefined && VALID_STATUSES.indexOf(entry.status) === -1) {
            errs.push('Trạng thái không hợp lệ ở ' + tid + ': ' + entry.status);
          }
          if (entry.focusMinutes !== undefined && (typeof entry.focusMinutes !== 'number' || entry.focusMinutes < 0 || !isFinite(entry.focusMinutes))) {
            errs.push('Số phút tập trung không hợp lệ ở ' + tid);
          }
        }
      }
    }

    if (parsed.customSchedule !== undefined) {
      if (!parsed.customSchedule || typeof parsed.customSchedule !== 'object' || Array.isArray(parsed.customSchedule)) {
        errs.push('Trường customSchedule phải là đối tượng.');
      } else {
        var csKeys = Object.keys(parsed.customSchedule);
        for (var j = 0; j < csKeys.length; j++) {
          var cid = csKeys[j];
          if (!SCHEDULE_MAP[cid]) {
            errs.push('Mã nhiệm vụ trong customSchedule không hợp lệ: ' + cid);
            break;
          }
          var ov = parsed.customSchedule[cid];
          if (!ov || typeof ov !== 'object') {
            errs.push('Dữ liệu chỉnh sửa lịch không hợp lệ ở ' + cid);
            break;
          }
          if (ov.start !== undefined && ov.start !== null && !isValidTimeStr(ov.start)) {
            errs.push('Giờ bắt đầu không hợp lệ ở ' + cid + ': ' + ov.start);
          }
          if (ov.end !== undefined && ov.end !== null && !isValidTimeStr(ov.end)) {
            errs.push('Giờ kết thúc không hợp lệ ở ' + cid + ': ' + ov.end);
          }
          var effStart = ov.start !== undefined ? ov.start : SCHEDULE_MAP[cid].start;
          var effEnd = ov.end !== undefined ? ov.end : SCHEDULE_MAP[cid].end;
          if (effStart && effEnd) {
            if (parseTimeToMinutes(effEnd) <= parseTimeToMinutes(effStart)) {
              errs.push('Giờ kết thúc phải sau giờ bắt đầu ở ' + cid + ' (' + effStart + '–' + effEnd + ').');
            }
          }
        }
      }
    }

    var arrayFields = ['errors', 'reviewCards', 'miniTests', 'omittedLogs'];
    for (var a = 0; a < arrayFields.length; a++) {
      var fname = arrayFields[a];
      if (parsed[fname] !== undefined && !Array.isArray(parsed[fname])) {
        errs.push('Trường ' + fname + ' phải là mảng.');
      }
    }

    if (errs.length > 0) {
      return { ok: false, errors: errs };
    }

    var defaults = createDefaultState();
    var merged = {
      schemaVersion: DATA.SCHEMA_VERSION,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      zenMode: !!parsed.zenMode,
      soundEnabled: parsed.soundEnabled !== false,
      selectedDate: (typeof parsed.selectedDate === 'string' && DATA.DAYS_META[parsed.selectedDate]) ? parsed.selectedDate : null,
      taskState: parsed.taskState || {},
      customSchedule: parsed.customSchedule || {},
      dailyChecklist: (parsed.dailyChecklist && typeof parsed.dailyChecklist === 'object' && !Array.isArray(parsed.dailyChecklist)) ? parsed.dailyChecklist : {},
      errors: Array.isArray(parsed.errors) ? parsed.errors : [],
      reviewCards: Array.isArray(parsed.reviewCards) ? parsed.reviewCards : [],
      miniTests: Array.isArray(parsed.miniTests) ? parsed.miniTests : [],
      omittedLogs: Array.isArray(parsed.omittedLogs) ? parsed.omittedLogs : [],
      mockSessions: (parsed.mockSessions && typeof parsed.mockSessions === 'object') ? {
        'mock-d': Object.assign({}, defaults.mockSessions['mock-d'], parsed.mockSessions['mock-d'] || {}),
        'mock-x': Object.assign({}, defaults.mockSessions['mock-x'], parsed.mockSessions['mock-x'] || {})
      } : defaults.mockSessions,
      timer: (parsed.timer && typeof parsed.timer === 'object') ? Object.assign({}, defaults.timer, parsed.timer) : defaults.timer,
      updatedAt: new Date().toISOString()
    };

    var stats = computeStats(DATA.SCHEDULE, merged);
    return {
      ok: true,
      data: merged,
      summary: {
        doneDXCount: stats.doneDXCount,
        xp: stats.xp,
        errorCount: merged.errors.length,
        reviewCardCount: merged.reviewCards.length,
        miniTestCount: merged.miniTests.length,
        editedCount: Object.keys(merged.customSchedule).length
      }
    };
  }

  // Node export for automated testing
  var LOGIC_API = {
    getVietnamNow: getVietnamNow,
    toVietnamEpoch: toVietnamEpoch,
    isValidTimeStr: isValidTimeStr,
    isValidDateStr: isValidDateStr,
    addDays: addDays,
    parseTimeToMinutes: parseTimeToMinutes,
    minutesToTimeStr: minutesToTimeStr,
    getEffectiveTask: getEffectiveTask,
    getTaskDurationMinutes: getTaskDurationMinutes,
    computeStats: computeStats,
    detectConflicts: detectConflicts,
    detectAllDayConflicts: detectAllDayConflicts,
    computeDayKpi: computeDayKpi,
    computeReviewMilestones: computeReviewMilestones,
    createDefaultState: createDefaultState,
    validateImportPayload: validateImportPayload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LOGIC_API;
    return;
  }

  // =========================================================================
  // Browser Application State & Safe DOM Helpers
  // =========================================================================

  var state = loadState();
  var currentRoute = 'today';
  var timerInterval = null;
  var countdownInterval = null;
  var lastFocusedBeforeModal = null;
  var ui = {
    scheduleSubject: 'ALL',
    scheduleStatus: 'ALL',
    scheduleSearch: '',
    errorTab: 'log', // log | cards | minitest
    errorFilterSubject: 'ALL',
    errorFilterDate: 'ALL',
    errorFilterCategory: 'ALL',
    errorFilterStatus: 'ALL',
    errorSearch: '',
    selectedMiniTestTaskId: 'T07',
    miniTestAnswer: '',
    miniTestUnlocked: false,
    miniTestTotal: 3,
    miniTestCorrect: 0,
    miniTestVerifyStatus: 'verified',
    expandedDetails: {},
    flippedCards: {},
    editingErrorId: null
  };

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'className') {
          node.className = v;
        } else if (k === 'text') {
          node.textContent = String(v);
        } else if (k === 'dataset' && typeof v === 'object') {
          var dKeys = Object.keys(v);
          for (var d = 0; d < dKeys.length; d++) {
            node.dataset[dKeys[d]] = String(v[dKeys[d]]);
          }
        } else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (children !== undefined && children !== null) {
      appendChildren(node, children);
    }
    return node;
  }

  function appendChildren(parent, children) {
    if (Array.isArray(children)) {
      for (var i = 0; i < children.length; i++) {
        appendChildren(parent, children[i]);
      }
    } else if (children === null || children === undefined || children === false) {
      return;
    } else if (typeof children === 'string' || typeof children === 'number') {
      parent.appendChild(document.createTextNode(String(children)));
    } else if (children.nodeType) {
      parent.appendChild(children);
    }
  }

  function svgIcon(name) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var paths = {
      play: ['M6 4l14 8-14 8V4z'],
      pause: ['M6 4h4v16H6z', 'M14 4h4v16h-4z'],
      stop: ['M6 6h12v12H6z'],
      reset: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
      clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 6v6l4 2'],
      chevronLeft: ['M15 18l-6-6 6-6'],
      chevronRight: ['M9 18l6-6-6-6'],
      edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z'],
      check: ['M20 6L9 17l-5-5'],
      alert: ['M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z', 'M12 9v4', 'M12 17h.01'],
      plus: ['M12 5v14', 'M5 12h14'],
      trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6'],
      download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
      upload: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M17 8l-5-5-5 5', 'M12 3v12'],
      x: ['M18 6L6 18', 'M6 6l12 12'],
      soundOn: ['M11 5L6 9H2v6h4l5 4V5z', 'M15.54 8.46a5 5 0 0 1 0 7.07', 'M19.07 4.93a10 10 0 0 1 0 14.14'],
      soundOff: ['M11 5L6 9H2v6h4l5 4V5z', 'M23 9l-6 6', 'M17 9l6 6'],
      book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
      layers: ['M12 2L2 7l10 5 10-5-10-5z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5']
    };
    var list = paths[name] || paths.clock;
    for (var i = 0; i < list.length; i++) {
      var p = document.createElementNS(ns, 'path');
      p.setAttribute('d', list[i]);
      svg.appendChild(p);
    }
    return svg;
  }

  function loadState() {
    var def = createDefaultState();
    try {
      var raw = localStorage.getItem(DATA.STORAGE_KEY);
      if (!raw) return def;
      var checked = validateImportPayload(raw);
      if (!checked.ok) return def;
      return checked.data;
    } catch (e) {
      return def;
    }
  }

  function saveState() {
    state.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(DATA.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast('Không thể lưu vào trình duyệt (bộ nhớ đầy hoặc bị chặn).', 'danger');
    }
    updateTopbarMeta();
  }

  function genId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function typeBadge(type) {
    if (type === 'D') return el('span', { className: 'badge badge-d', text: 'D · CTDL&GT' });
    if (type === 'X') return el('span', { className: 'badge badge-x', text: 'X · XSTK' });
    if (type === 'R') return el('span', { className: 'badge badge-r', text: 'R · Dự phòng (tùy chọn)' });
    if (type === 'Thi') return el('span', { className: 'badge badge-exam', text: 'Thi · Mốc thi' });
    return el('span', { className: 'badge badge-rest', text: 'Nghỉ' });
  }

  function typeClass(type) {
    if (type === 'D') return 'type-d';
    if (type === 'X') return 'type-x';
    if (type === 'R') return 'type-r';
    if (type === 'Thi') return 'type-exam';
    return 'type-rest';
  }

  function showToast(message, variant) {
    var container = document.getElementById('toast-root');
    if (!container) return;
    var cls = 'toast';
    if (variant === 'warn') cls += ' toast-warn';
    if (variant === 'danger') cls += ' toast-danger';
    var toast = el('div', { className: cls, role: 'status', text: message });
    container.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3400);
  }

  function playGentleChime() {
    if (!state.soundEnabled) return;
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.75);
    } catch (e) {
      // Audio playback optional
    }
  }

  // =========================================================================
  // Modal System (Accessible, Escape & Focus Trap)
  // =========================================================================

  function closeModal() {
    var modalRoot = document.getElementById('modal-root');
    if (!modalRoot) return;
    modalRoot.classList.remove('open');
    modalRoot.setAttribute('aria-hidden', 'true');
    modalRoot.textContent = '';
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
      try { lastFocusedBeforeModal.focus(); } catch (e) {}
    }
    lastFocusedBeforeModal = null;
  }

  function openModal(title, bodyNode, actions) {
    var modalRoot = document.getElementById('modal-root');
    if (!modalRoot) return;
    lastFocusedBeforeModal = document.activeElement;
    modalRoot.textContent = '';
    var closeBtn = el('button', {
      type: 'button',
      className: 'icon-btn',
      'aria-label': 'Đóng hộp thoại',
      onClick: closeModal
    }, svgIcon('x'));

    var dialog = el('div', {
      className: 'modal-dialog',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': title,
      onClick: function (e) { e.stopPropagation(); }
    }, [
      el('div', { className: 'modal-head' }, [
        el('h2', { className: 'modal-title', text: title }),
        closeBtn
      ]),
      el('div', { className: 'modal-body' }, bodyNode),
      actions && actions.length ? el('div', { className: 'modal-actions' }, actions) : null
    ]);

    modalRoot.appendChild(dialog);
    modalRoot.classList.add('open');
    modalRoot.setAttribute('aria-hidden', 'false');
    modalRoot.onclick = function () { closeModal(); };

    var focusable = dialog.querySelector('input, select, textarea, button:not([aria-label="Đóng hộp thoại"])');
    if (focusable) focusable.focus();
  }

  function openConfirmModal(title, message, confirmLabel, onConfirm, isDanger) {
    openModal(
      title,
      el('p', { style: 'margin:0;color:var(--text-secondary);line-height:1.55;', text: message }),
      [
        el('button', { type: 'button', className: 'btn', text: 'Hủy', onClick: closeModal }),
        el('button', {
          type: 'button',
          className: isDanger ? 'btn btn-danger' : 'btn btn-primary',
          text: confirmLabel,
          onClick: function () {
            closeModal();
            onConfirm();
          }
        })
      ]
    );
  }

  // =========================================================================
  // Theme, Zen, Topbar & Timer Engine
  // =========================================================================

  function applyThemeAndZen() {
    document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
    document.body.classList.toggle('zen-mode', !!state.zenMode);
    var zenBtn = document.getElementById('btn-zen-toggle');
    if (zenBtn) zenBtn.setAttribute('aria-pressed', state.zenMode ? 'true' : 'false');
  }

  function updateTopbarMeta() {
    var stats = computeStats(DATA.SCHEDULE, state);
    var levelEl = document.getElementById('topbar-level');
    var xpEl = document.getElementById('topbar-xp-val');
    if (levelEl) levelEl.textContent = 'Cấp ' + stats.level;
    if (xpEl) xpEl.textContent = stats.xp + ' XP';

    var pill = document.getElementById('topbar-timer-pill');
    var pillText = document.getElementById('topbar-timer-text');
    if (pill && pillText) {
      var t = state.timer;
      if (t.status === 'running' || t.status === 'paused') {
        pill.classList.remove('hidden');
        var rem = t.status === 'running' && t.phaseEndAt ? Math.max(0, t.phaseEndAt - Date.now()) : t.remainingMs;
        pillText.textContent = (t.status === 'paused' ? '⏸ ' : '') + formatClockMS(rem);
      } else {
        pill.classList.add('hidden');
      }
    }
  }

  function getActiveTimerRemainingMs() {
    var t = state.timer;
    if (t.status === 'running' && t.phaseEndAt) {
      return Math.max(0, t.phaseEndAt - Date.now());
    }
    return Math.max(0, t.remainingMs || 0);
  }

  function recordFocusMinutes(taskId, ms, mockPairId) {
    var mins = Math.round((ms / 60000) * 10) / 10;
    if (mins <= 0) return;
    if (mockPairId && DATA.MOCK_EXAMS[mockPairId]) {
      var pairIds = DATA.MOCK_EXAMS[mockPairId].pairIds;
      var half = Math.round((mins / pairIds.length) * 10) / 10;
      for (var i = 0; i < pairIds.length; i++) {
        addTaskFocusMinutes(pairIds[i], half);
      }
    } else if (taskId && SCHEDULE_MAP[taskId]) {
      addTaskFocusMinutes(taskId, mins);
    }
  }

  function addTaskFocusMinutes(taskId, mins) {
    if (!state.taskState[taskId]) {
      state.taskState[taskId] = { status: 'not_started', problemCode: '', note: '', focusMinutes: 0, completedAt: null };
    }
    var cur = typeof state.taskState[taskId].focusMinutes === 'number' ? state.taskState[taskId].focusMinutes : 0;
    state.taskState[taskId].focusMinutes = Math.round((cur + mins) * 10) / 10;
  }

  function setTaskStatus(taskId, newStatus) {
    if (!SCHEDULE_MAP[taskId] || VALID_STATUSES.indexOf(newStatus) === -1) return;
    if (!state.taskState[taskId]) {
      state.taskState[taskId] = { status: 'not_started', problemCode: '', note: '', focusMinutes: 0, completedAt: null };
    }
    state.taskState[taskId].status = newStatus;
    state.taskState[taskId].completedAt = newStatus === 'done' ? new Date().toISOString() : null;
    saveState();
  }

  function setTaskField(taskId, field, value) {
    if (!SCHEDULE_MAP[taskId]) return;
    if (!state.taskState[taskId]) {
      state.taskState[taskId] = { status: 'not_started', problemCode: '', note: '', focusMinutes: 0, completedAt: null };
    }
    state.taskState[taskId][field] = value;
    saveState();
  }

  function startSessionTimer(taskId, presetId, autoStart) {
    var preset = RHYTHM_PRESETS.filter(function (p) { return p.id === presetId; })[0] || RHYTHM_PRESETS[0];
    var phases = preset.phases.slice();
    if (presetId === 'continuous' && SCHEDULE_MAP[taskId]) {
      var dur = getTaskDurationMinutes(SCHEDULE_MAP[taskId], state);
      if (dur > 0) {
        phases = [{ kind: 'focus', label: 'Học liên tục', minutes: dur }];
      }
    }
    var firstMs = phases[0].minutes * 60 * 1000;
    state.timer = {
      mode: 'session',
      taskId: taskId,
      mockPairId: null,
      presetId: preset.id,
      phaseIndex: 0,
      phases: phases,
      status: autoStart ? 'running' : 'idle',
      phaseEndAt: autoStart ? Date.now() + firstMs : null,
      remainingMs: firstMs,
      phaseDurationMs: firstMs,
      elapsedFocusLoggedMs: 0,
      lastSessionSummary: null
    };
    if (autoStart && SCHEDULE_MAP[taskId] && getTaskEntry(state, taskId).status === 'not_started') {
      state.taskState[taskId] = Object.assign(getTaskEntry(state, taskId), { status: 'in_progress' });
    }
    saveState();
    startTimerLoop();
  }

  function startMockTimer(mockId, autoStart) {
    var mock = DATA.MOCK_EXAMS[mockId];
    if (!mock) return;
    var msess = state.mockSessions[mockId] || { totalMinutes: mock.defaultDurationMinutes };
    var durMins = msess.totalMinutes || mock.defaultDurationMinutes;
    var totalMs = durMins * 60 * 1000;
    state.timer = {
      mode: 'mock',
      taskId: mock.pairIds[0],
      mockPairId: mockId,
      presetId: 'mock',
      phaseIndex: 0,
      phases: [{ kind: 'focus', label: 'Thi thử liên tục (' + durMins + 'p)', minutes: durMins }],
      status: autoStart ? 'running' : 'idle',
      phaseEndAt: autoStart ? Date.now() + totalMs : null,
      remainingMs: totalMs,
      phaseDurationMs: totalMs,
      elapsedFocusLoggedMs: 0,
      lastSessionSummary: null
    };
    if (autoStart) {
      state.mockSessions[mockId].started = true;
      for (var i = 0; i < mock.pairIds.length; i++) {
        var pid = mock.pairIds[i];
        if (getTaskEntry(state, pid).status === 'not_started') {
          state.taskState[pid] = Object.assign(getTaskEntry(state, pid), { status: 'in_progress' });
        }
      }
    }
    saveState();
    startTimerLoop();
  }

  function pauseTimer() {
    if (state.timer.status !== 'running') return;
    state.timer.remainingMs = getActiveTimerRemainingMs();
    state.timer.phaseEndAt = null;
    state.timer.status = 'paused';
    saveState();
  }

  function resumeTimer() {
    if (state.timer.status !== 'paused' && state.timer.status !== 'idle') return;
    var rem = state.timer.remainingMs > 0 ? state.timer.remainingMs : state.timer.phaseDurationMs;
    state.timer.phaseEndAt = Date.now() + rem;
    state.timer.status = 'running';
    if (state.timer.mode === 'mock' && state.timer.mockPairId) {
      state.mockSessions[state.timer.mockPairId].started = true;
    }
    saveState();
    startTimerLoop();
  }

  function finishTimerEarly() {
    var t = state.timer;
    if (t.status !== 'running' && t.status !== 'paused') return;
    var rem = getActiveTimerRemainingMs();
    var elapsed = Math.max(0, t.phaseDurationMs - rem);
    var curPhase = t.phases[t.phaseIndex] || { kind: 'focus', label: 'Học' };
    if (curPhase.kind === 'focus' && elapsed > 0) {
      recordFocusMinutes(t.taskId, elapsed, t.mockPairId);
    }
    var loggedMins = Math.round((elapsed / 60000) * 10) / 10;
    t.status = 'finished';
    t.phaseEndAt = null;
    t.remainingMs = 0;
    t.lastSessionSummary = {
      taskId: t.taskId,
      mockPairId: t.mockPairId,
      presetId: t.presetId,
      endedEarly: true,
      loggedMinutes: loggedMins,
      finishedAt: new Date().toISOString()
    };
    saveState();
    showToast('Đã dừng sớm và ghi nhận ' + loggedMins + ' phút tập trung (không tự đánh dấu Đã đạt).');
    if (currentRoute === 'timer') render();
  }

  function resetTimer() {
    var t = state.timer;
    var firstPhase = t.phases[0] || { minutes: 5 };
    t.phaseIndex = 0;
    t.status = 'idle';
    t.phaseEndAt = null;
    t.phaseDurationMs = firstPhase.minutes * 60 * 1000;
    t.remainingMs = t.phaseDurationMs;
    t.lastSessionSummary = null;
    if (t.mode === 'mock' && t.mockPairId && state.mockSessions[t.mockPairId]) {
      state.mockSessions[t.mockPairId].started = false;
    }
    saveState();
    if (currentRoute === 'timer') render();
  }

  function checkTimerTick() {
    var t = state.timer;
    if (t.status !== 'running' || !t.phaseEndAt) return;
    var rem = t.phaseEndAt - Date.now();
    if (rem <= 0) {
      var curPhase = t.phases[t.phaseIndex] || { kind: 'focus', label: 'Học', minutes: 0 };
      if (curPhase.kind === 'focus') {
        recordFocusMinutes(t.taskId, t.phaseDurationMs, t.mockPairId);
      }
      playGentleChime();

      if (t.phaseIndex < t.phases.length - 1) {
        t.phaseIndex += 1;
        var nextPhase = t.phases[t.phaseIndex];
        t.phaseDurationMs = nextPhase.minutes * 60 * 1000;
        t.remainingMs = t.phaseDurationMs;
        t.phaseEndAt = Date.now() + t.phaseDurationMs;
        saveState();
        showToast('Chuyển sang: ' + nextPhase.label + ' (' + nextPhase.minutes + ' phút)');
        if (currentRoute === 'timer') render();
      } else {
        var totalFocusMins = 0;
        for (var i = 0; i < t.phases.length; i++) {
          if (t.phases[i].kind === 'focus') totalFocusMins += t.phases[i].minutes;
        }
        t.status = 'finished';
        t.phaseEndAt = null;
        t.remainingMs = 0;
        t.lastSessionSummary = {
          taskId: t.taskId,
          mockPairId: t.mockPairId,
          presetId: t.presetId,
          endedEarly: false,
          loggedMinutes: totalFocusMins,
          finishedAt: new Date().toISOString()
        };
        saveState();
        showToast('Hết giờ! Chọn trạng thái hoàn thành hoặc tiếp tục nhịp học.');
        if (currentRoute === 'timer') render();
      }
    } else {
      updateTopbarMeta();
      var disp = document.getElementById('live-timer-display');
      var ring = document.getElementById('live-timer-ring');
      if (disp) disp.textContent = formatClockMS(rem);
      if (ring && t.phaseDurationMs > 0) {
        var circ = 2 * Math.PI * 102;
        var progress = 1 - Math.max(0, Math.min(1, rem / t.phaseDurationMs));
        ring.style.strokeDasharray = String(circ);
        ring.style.strokeDashoffset = String(circ * progress);
      }
    }
  }

  function startTimerLoop() {
    if (timerInterval) clearInterval(timerInterval);
    checkTimerTick();
    timerInterval = setInterval(checkTimerTick, 500);
  }

  // =========================================================================
  // View Helper: Selected Date for Today View
  // =========================================================================

  function getActiveTodayDate() {
    if (state.selectedDate && DATA.DAYS_META[state.selectedDate]) {
      return state.selectedDate;
    }
    var vn = getVietnamNow();
    if (DATA.DAYS_META[vn.dateStr]) return vn.dateStr;
    if (vn.dateStr < DATA.PLAN_START) return DATA.PLAN_START;
    return DATA.PLAN_END;
  }

  function getNextUpcomingSession() {
    var vn = getVietnamNow();
    var nowEpoch = vn.epochMs;
    var upcoming = null;
    for (var i = 0; i < DATA.SCHEDULE.length; i++) {
      var eff = getEffectiveTask(DATA.SCHEDULE[i], state);
      if (!eff.start) continue;
      var ep = toVietnamEpoch(eff.date, eff.start);
      if (ep !== null && ep > nowEpoch) {
        if (!upcoming || ep < upcoming.epoch) {
          upcoming = { task: eff, epoch: ep };
        }
      }
    }
    return upcoming;
  }

  function getAllDatesOrdered() {
    return Object.keys(DATA.DAYS_META).sort();
  }

  // =========================================================================
  // Modals for Task Editing & Mock Duration Editing
  // =========================================================================

  function openEditTaskModal(taskId) {
    var raw = SCHEDULE_MAP[taskId];
    if (!raw) return;
    var eff = getEffectiveTask(raw, state);

    var startInput = el('input', { className: 'input', type: 'time', id: 'edit-start', value: eff.start || '' });
    var endInput = el('input', { className: 'input', type: 'time', id: 'edit-end', value: eff.end || '' });
    var taskInput = el('textarea', { className: 'textarea', id: 'edit-task' });
    taskInput.value = eff.task;
    var targetInput = el('textarea', { className: 'textarea', id: 'edit-target' });
    targetInput.value = eff.target;
    var conflictBox = el('div', { id: 'edit-conflict-box' });

    function refreshConflicts() {
      conflictBox.textContent = '';
      var sVal = startInput.value || null;
      var eVal = endInput.value || null;
      if (sVal && eVal) {
        var sm = parseTimeToMinutes(sVal);
        var em = parseTimeToMinutes(eVal);
        if (sm !== null && em !== null && em <= sm) {
          conflictBox.appendChild(el('div', { className: 'banner banner-danger' }, [
            el('div', {}, [
              el('p', { className: 'banner-title', text: 'Khung giờ không hợp lệ' }),
              el('p', { className: 'banner-body', text: 'Giờ kết thúc phải sau giờ bắt đầu.' })
            ])
          ]));
          return;
        }
        var conflicts = detectConflicts(raw.date, raw.id, sm, em, DATA.SCHEDULE, state);
        if (conflicts.length > 0) {
          var names = conflicts.map(function (c) { return c.id + ' (' + c.timeLabel + ')'; }).join(', ');
          conflictBox.appendChild(el('div', { className: 'banner banner-warn' }, [
            el('div', {}, [
              el('p', { className: 'banner-title', text: 'Cảnh báo chồng khung giờ' }),
              el('p', {
                className: 'banner-body',
                text: 'Trùng giờ với: ' + names + '. Ứng dụng sẽ không tự chuyển việc khác — bạn vẫn có thể lưu và tự điều chỉnh.'
              })
            ])
          ]));
        }
      }
    }

    startInput.addEventListener('input', refreshConflicts);
    endInput.addEventListener('input', refreshConflicts);
    refreshConflicts();

    var body = el('div', { className: 'form-grid' }, [
      el('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;' }, [
        el('span', { className: 'task-id', text: raw.id }),
        typeBadge(raw.type),
        el('span', { className: 'section-meta', text: 'Ngày ' + formatDateVN(raw.date) })
      ]),
      el('div', { className: 'form-grid form-grid-2' }, [
        el('div', { className: 'field' }, [
          el('label', { for: 'edit-start', text: 'Giờ bắt đầu' }),
          startInput
        ]),
        el('div', { className: 'field' }, [
          el('label', { for: 'edit-end', text: raw.type === 'Thi' ? 'Giờ kết thúc (tùy chọn)' : 'Giờ kết thúc' }),
          endInput
        ])
      ]),
      conflictBox,
      el('div', { className: 'field' }, [
        el('label', { for: 'edit-task', text: 'Nội dung và cách học' }),
        taskInput
      ]),
      el('div', { className: 'field' }, [
        el('label', { for: 'edit-target', text: 'Kết quả để đánh dấu xong' }),
        targetInput
      ])
    ]);

    var actions = [];
    if (eff.isEdited) {
      actions.push(el('button', {
        type: 'button',
        className: 'btn btn-danger',
        text: 'Khôi phục gốc',
        onClick: function () {
          delete state.customSchedule[raw.id];
          saveState();
          closeModal();
          showToast('Đã khôi phục ' + raw.id + ' về lịch gốc.');
          render();
        }
      }));
    }
    actions.push(el('button', { type: 'button', className: 'btn', text: 'Hủy', onClick: closeModal }));
    actions.push(el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: 'Lưu thay đổi',
      onClick: function () {
        var sVal = startInput.value || null;
        var eVal = endInput.value || null;
        if (sVal && eVal && parseTimeToMinutes(eVal) <= parseTimeToMinutes(sVal)) {
          showToast('Giờ kết thúc phải sau giờ bắt đầu.', 'danger');
          return;
        }
        state.customSchedule[raw.id] = {
          start: sVal,
          end: eVal,
          task: taskInput.value.trim() || raw.task,
          target: targetInput.value.trim() || raw.target
        };
        saveState();
        closeModal();
        showToast('Đã lưu chỉnh sửa cho ' + raw.id + '.');
        render();
      }
    }));

    openModal('Sửa nhiệm vụ & giờ · ' + raw.id, body, actions);
  }

  function openMockDurationModal(mockId) {
    var mock = DATA.MOCK_EXAMS[mockId];
    if (!mock) return;
    var r1 = getEffectiveTask(SCHEDULE_MAP[mock.pairIds[0]], state);
    var r2 = getEffectiveTask(SCHEDULE_MAP[mock.pairIds[1]], state);
    var startMin0 = parseTimeToMinutes(r1.start) || 450;
    var curTotal = (getTaskDurationMinutes(SCHEDULE_MAP[mock.pairIds[0]], state) + getTaskDurationMinutes(SCHEDULE_MAP[mock.pairIds[1]], state)) || mock.defaultDurationMinutes;

    var startInput = el('input', { className: 'input', type: 'time', id: 'mock-start', value: minutesToTimeStr(startMin0) });
    var durInput = el('input', { className: 'input', type: 'number', id: 'mock-dur', min: '20', max: '300', step: '5', value: String(curTotal) });
    var previewBox = el('div', {});

    function calcPair() {
      var sm = parseTimeToMinutes(startInput.value);
      var total = parseInt(durInput.value, 10);
      if (sm === null || isNaN(total) || total < 20) return null;
      var firstHalf = Math.floor(total / 2);
      var mid = sm + firstHalf;
      var end = sm + total;
      if (end > 23 * 60 + 59) return null;
      return { sm: sm, mid: mid, end: end, total: total };
    }

    function updatePreview() {
      previewBox.textContent = '';
      var calc = calcPair();
      if (!calc) {
        previewBox.appendChild(el('div', { className: 'banner banner-danger' }, [
          el('p', { className: 'banner-body', text: 'Thời lượng hoặc giờ bắt đầu không hợp lệ (tối thiểu 20 phút, không vượt quá 23:59).' })
        ]));
        return;
      }
      previewBox.appendChild(el('p', {
        style: 'margin:0 0 8px;font-size:0.86rem;color:var(--text-secondary);',
        text: mock.pairIds[0] + ': ' + minutesToTimeStr(calc.sm) + '–' + minutesToTimeStr(calc.mid) + ' · ' + mock.pairIds[1] + ': ' + minutesToTimeStr(calc.mid) + '–' + minutesToTimeStr(calc.end) + ' (Tổng ' + calc.total + ' phút)'
      }));
      var conflicts = detectConflicts(mock.date, mock.pairIds, calc.sm, calc.end, DATA.SCHEDULE, state);
      if (conflicts.length > 0) {
        var listText = conflicts.map(function (c) { return c.id + ' (' + c.timeLabel + ')'; }).join(', ');
        previewBox.appendChild(el('div', { className: 'banner banner-warn' }, [
          el('div', {}, [
            el('p', { className: 'banner-title', text: 'Cảnh báo xung đột giờ trước khi lưu' }),
            el('p', {
              className: 'banner-body',
              text: 'Khung thi mới trùng giờ với: ' + listText + '. Hãy cân nhắc dời vào phần trống hoặc giữ nguyên buổi chữa lỗi.'
            })
          ])
        ]));
      }
    }

    startInput.addEventListener('input', updatePreview);
    durInput.addEventListener('input', updatePreview);
    updatePreview();

    var body = el('div', { className: 'form-grid' }, [
      el('p', {
        style: 'margin:0;font-size:0.87rem;color:var(--text-secondary);',
        text: 'Cập nhật đồng thời cả hai hàng ' + mock.pairIds[0] + ' và ' + mock.pairIds[1] + ' (liên tục không nghỉ giữa giờ).'
      }),
      el('div', { className: 'form-grid form-grid-2' }, [
        el('div', { className: 'field' }, [
          el('label', { for: 'mock-start', text: 'Giờ bắt đầu' }),
          startInput
        ]),
        el('div', { className: 'field' }, [
          el('label', { for: 'mock-dur', text: 'Tổng thời lượng (phút)' }),
          durInput
        ])
      ]),
      previewBox
    ]);

    openModal('Đổi thời lượng đề · ' + mock.label, body, [
      el('button', { type: 'button', className: 'btn', text: 'Hủy', onClick: closeModal }),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        text: 'Lưu cả hai hàng',
        onClick: function () {
          var calc = calcPair();
          if (!calc) {
            showToast('Thời lượng không hợp lệ.', 'danger');
            return;
          }
          state.customSchedule[mock.pairIds[0]] = Object.assign({}, getTaskOverride(state, mock.pairIds[0]) || {}, {
            start: minutesToTimeStr(calc.sm),
            end: minutesToTimeStr(calc.mid)
          });
          state.customSchedule[mock.pairIds[1]] = Object.assign({}, getTaskOverride(state, mock.pairIds[1]) || {}, {
            start: minutesToTimeStr(calc.mid),
            end: minutesToTimeStr(calc.end)
          });
          state.mockSessions[mockId].totalMinutes = calc.total;
          if (state.timer.mode === 'mock' && state.timer.mockPairId === mockId && state.timer.status === 'idle') {
            state.timer.phases = [{ kind: 'focus', label: 'Thi thử liên tục (' + calc.total + 'p)', minutes: calc.total }];
            state.timer.phaseDurationMs = calc.total * 60 * 1000;
            state.timer.remainingMs = calc.total * 60 * 1000;
          }
          saveState();
          closeModal();
          showToast('Đã cập nhật ' + mock.pairIds.join(' + ') + ' thành ' + calc.total + ' phút.');
          render();
        }
      })
    ]);
  }

  // =========================================================================
  // View 1: Hôm nay (#/today)
  // =========================================================================

  function renderTodayView(container) {
    var vn = getVietnamNow();
    var activeDate = getActiveTodayDate();
    var meta = DATA.DAYS_META[activeDate];
    var orderedDates = getAllDatesOrdered();
    var idx = orderedDates.indexOf(activeDate);
    var dayTasksRaw = DATA.SCHEDULE.filter(function (t) { return t.date === activeDate; });
    var dayConflicts = detectAllDayConflicts(activeDate, DATA.SCHEDULE, state);
    var kpi = computeDayKpi(activeDate, DATA.SCHEDULE, state);
    var overall = computeStats(DATA.SCHEDULE, state);

    // Header + day switcher
    var dateSelect = el('select', {
      className: 'select',
      'aria-label': 'Chọn ngày trong kế hoạch',
      onChange: function (e) {
        state.selectedDate = e.target.value;
        saveState();
        render();
      }
    }, orderedDates.map(function (d) {
      var m = DATA.DAYS_META[d];
      return el('option', {
        value: d,
        selected: d === activeDate,
        text: m.shortDate + ' · ' + m.weekdayLabel + (m.isLightDay ? ' (Nhẹ)' : (m.dayType === 'mock' ? ' (Thi thử)' : (m.dayType === 'exam_d' || m.dayType === 'exam_final' ? ' (Thi)' : '')))
      });
    }));

    var header = el('div', { className: 'page-header' }, [
      el('div', {}, [
        el('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;' }, [
          el('h1', { className: 'page-title', text: meta.weekdayLabel + ', ' + formatDateVN(activeDate) }),
          el('span', {
            className: 'badge ' + (meta.isLightDay ? 'badge-ok' : (meta.dayType === 'mock' || meta.dayType === 'exam_d' || meta.dayType === 'exam_final' ? 'badge-exam' : 'badge-neutral')),
            text: meta.dayTypeLabel
          })
        ]),
        el('p', { className: 'page-subtitle', text: meta.title })
      ]),
      el('div', { className: 'day-switcher' }, [
        el('button', {
          type: 'button',
          className: 'icon-btn',
          disabled: idx <= 0,
          'aria-label': 'Ngày trước',
          onClick: function () {
            if (idx > 0) {
              state.selectedDate = orderedDates[idx - 1];
              saveState();
              render();
            }
          }
        }, svgIcon('chevronLeft')),
        dateSelect,
        el('button', {
          type: 'button',
          className: 'icon-btn',
          disabled: idx >= orderedDates.length - 1,
          'aria-label': 'Ngày kế tiếp',
          onClick: function () {
            if (idx < orderedDates.length - 1) {
              state.selectedDate = orderedDates[idx + 1];
              saveState();
              render();
            }
          }
        }, svgIcon('chevronRight')),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Về hôm nay',
          onClick: function () {
            state.selectedDate = null;
            saveState();
            render();
          }
        })
      ])
    ]);
    container.appendChild(header);

    // Pre-plan or post-plan banner
    if (vn.dateStr < DATA.PLAN_START) {
      container.appendChild(el('div', { className: 'banner banner-info' }, [
        el('div', {}, [
          el('p', { className: 'banner-title', text: 'Chưa đến kỳ ôn (hôm nay ' + formatDateVN(vn.dateStr) + ')' }),
          el('p', { className: 'banner-body', text: DATA.FIRST_ACTION.description })
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-d btn-sm',
          text: 'Xem T01 ngay',
          onClick: function () {
            state.selectedDate = DATA.PLAN_START;
            saveState();
            render();
          }
        })
      ]));
    } else if (vn.dateStr > DATA.PLAN_END) {
      container.appendChild(el('div', { className: 'banner banner-ok' }, [
        el('div', {}, [
          el('p', { className: 'banner-title', text: 'Đã hoàn thành kỳ ôn 27/12/2026 – 07/01/2027' }),
          el('p', { className: 'banner-body', text: 'Tiến độ toàn kỳ: ' + overall.overallLabel + ' (' + overall.doneDXCount + '/' + overall.totalDXCount + ' phiên D/X đã đạt). Bạn vẫn có thể xem lại từng ngày.' })
        ]),
        el('a', { className: 'btn btn-sm', href: '#/schedule', text: 'Xem lại lịch 12 ngày' })
      ]));
    }

    // KPI reward banner
    if (kpi.rewardEligible) {
      container.appendChild(el('div', { className: 'banner banner-ok' }, [
        el('div', {}, [
          el('p', { className: 'banner-title', text: 'Đạt KPI Chuẩn hôm nay — Thưởng 15 phút giải trí' }),
          el('p', { className: 'banner-body', text: 'Bạn đã hoàn thành đủ ' + kpi.dxDone + '/' + kpi.dxTotal + ' phiên D/X trong ngày. Không phạt ngày nghỉ.' })
        ])
      ]));
    }

    // Bento Stats Strip
    var nextUp = getNextUpcomingSession();
    var countdownValueEl = el('div', {
      className: 'stat-value mono-num',
      id: 'live-countdown-val',
      text: nextUp ? formatCountdown(nextUp.epoch, vn.epochMs) : 'Hoàn tất lịch'
    });
    var countdownDetailText = nextUp
      ? 'Tới ' + nextUp.task.id + ' (' + nextUp.task.timeLabel + ' · ' + formatDateShort(nextUp.task.date) + ')'
      : 'Không còn ca học hoặc thi sắp tới';

    var bento = el('section', { className: 'bento-grid zen-dim', 'aria-label': 'Tổng quan hôm nay' }, [
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-label', text: 'Đếm ngược ca kế tiếp' }),
        countdownValueEl,
        el('div', { className: 'stat-detail', text: countdownDetailText })
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-label', text: 'Mục tiêu ngày (KPI)' }),
        el('div', { className: 'stat-value', text: kpi.hasKpi ? kpi.dxDone + '/' + kpi.dxTotal + ' phiên' : 'Nghỉ KPI' }),
        el('div', {
          className: 'stat-detail',
          text: kpi.hasKpi
            ? 'Tối thiểu: ' + kpi.minCompleted + '/' + kpi.minIds.length + ' (' + kpi.minIds.join(', ') + ')' + (kpi.isLightDay ? ' · Ngày ôn nhẹ' : '')
            : kpi.label
        })
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-label', text: 'Tiến độ toàn kỳ (D + X)' }),
        el('div', { style: 'display:flex;flex-direction:column;gap:7px;' }, [
          el('div', { className: 'progress-row' }, [
            el('div', { className: 'progress-row-head' }, [
              el('span', { text: 'D · CTDL&GT' }),
              el('span', { className: 'mono-num', text: (overall.plannedD ? Math.round((overall.doneD / overall.plannedD) * 100) : 0) + '% · ' + formatDurationLabel(overall.doneD) })
            ]),
            el('div', { className: 'progress-track' }, [
              el('div', { className: 'progress-fill progress-fill-d', style: 'width:' + (overall.plannedD ? Math.min(100, (overall.doneD / overall.plannedD) * 100) : 0) + '%;' })
            ])
          ]),
          el('div', { className: 'progress-row' }, [
            el('div', { className: 'progress-row-head' }, [
              el('span', { text: 'X · XSTK' }),
              el('span', { className: 'mono-num', text: (overall.plannedX ? Math.round((overall.doneX / overall.plannedX) * 100) : 0) + '% · ' + formatDurationLabel(overall.doneX) })
            ]),
            el('div', { className: 'progress-track' }, [
              el('div', { className: 'progress-fill progress-fill-x', style: 'width:' + (overall.plannedX ? Math.min(100, (overall.doneX / overall.plannedX) * 100) : 0) + '%;' })
            ])
          ])
        ])
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-label', text: 'Động lực học tập' }),
        el('div', { className: 'stat-value mono-num', text: 'Cấp ' + overall.level + ' · ' + overall.xp + ' XP' }),
        el('div', { className: 'progress-track' }, [
          el('div', { className: 'progress-fill progress-fill-ok', style: 'width:' + ((overall.xpInLevel / 50) * 100) + '%;' })
        ]),
        el('div', { className: 'stat-detail', text: 'Còn ' + (50 - overall.xpInLevel) + ' XP lên cấp ' + (overall.level + 1) + '. Không dự báo điểm thi.' })
      ])
    ]);
    container.appendChild(bento);

    // Spotlight next unfinished task
    var nextTask = null;
    for (var i = 0; i < dayTasksRaw.length; i++) {
      var cand = getEffectiveTask(dayTasksRaw[i], state);
      if ((cand.type === 'D' || cand.type === 'X' || cand.type === 'R') && getTaskEntry(state, cand.id).status !== 'done') {
        nextTask = cand;
        break;
      }
    }
    if (nextTask) {
      var spActions = [];
      if (nextTask.mockPairId) {
        spActions.push(el('button', {
          type: 'button',
          className: 'btn btn-primary',
          onClick: function () {
            startMockTimer(nextTask.mockPairId, false);
            navigate('#/timer');
          }
        }, [svgIcon('clock'), 'Mở chế độ đề thi thử']));
      } else {
        spActions.push(el('button', {
          type: 'button',
          className: nextTask.type === 'D' ? 'btn btn-d' : (nextTask.type === 'X' ? 'btn btn-x' : 'btn btn-primary'),
          onClick: function () {
            startSessionTimer(nextTask.id, 'start5', true);
            navigate('#/timer');
          }
        }, [svgIcon('play'), 'Bắt đầu 5 phút']));
        spActions.push(el('button', {
          type: 'button',
          className: 'btn',
          onClick: function () {
            var dur = getTaskDurationMinutes(SCHEDULE_MAP[nextTask.id], state);
            var preset = dur >= 90 ? 'r40' : (dur >= 75 ? 'r35' : 'r25');
            startSessionTimer(nextTask.id, preset, false);
            navigate('#/timer');
          }
        }, [svgIcon('clock'), 'Vào đồng hồ chuẩn']));
      }
      if (nextTask.isMiniTest) {
        spActions.push(el('button', {
          type: 'button',
          className: 'btn',
          onClick: function () {
            ui.errorTab = 'minitest';
            ui.selectedMiniTestTaskId = nextTask.id;
            ui.miniTestUnlocked = false;
            navigate('#/errors');
          }
        }, [svgIcon('book'), 'Làm Mini test']));
      }

      container.appendChild(el('section', {
        className: 'spotlight-card ' + typeClass(nextTask.type),
        'aria-label': 'Việc tiếp theo nổi bật'
      }, [
        el('div', { className: 'spotlight-eyebrow' }, [
          el('span', { text: 'Một việc tiếp theo' }),
          el('span', { className: 'task-id', text: nextTask.id }),
          el('span', { className: 'task-time', text: nextTask.timeLabel }),
          typeBadge(nextTask.type)
        ]),
        el('h2', { className: 'spotlight-title', text: nextTask.task }),
        el('p', { className: 'spotlight-target', text: 'Kết quả để đánh dấu xong: ' + nextTask.target }),
        el('div', { className: 'spotlight-actions' }, spActions)
      ]));
    } else if (dayTasksRaw.length > 0 && kpi.hasKpi) {
      container.appendChild(el('div', { className: 'banner banner-ok' }, [
        el('div', {}, [
          el('p', { className: 'banner-title', text: 'Bạn đã hoàn thành toàn bộ việc học hôm nay!' }),
          el('p', { className: 'banner-body', text: 'Cất tài liệu, chọn việc đầu tiên cho sáng mai và nghỉ ngơi đúng giờ.' })
        ])
      ]));
    }

    // Due Review Cards Strip
    var dueCards = state.reviewCards.filter(function (c) { return c.dueDate === activeDate; });
    if (dueCards.length > 0) {
      container.appendChild(el('div', { className: 'section-heading zen-dim' }, [
        el('h2', { text: 'Thẻ ôn đến hạn hôm nay (' + dueCards.length + ')' }),
        el('a', { href: '#/errors', className: 'section-meta', onClick: function () { ui.errorTab = 'cards'; }, text: 'Mở tất cả thẻ ôn →' })
      ]));
      if (meta.isLightDay) {
        container.appendChild(el('div', { className: 'banner banner-info zen-dim' }, [
          el('p', { className: 'banner-body', text: 'Ngày ôn nhẹ chỉ xem thẻ — không làm đề mới và không cộng thêm giờ vào lịch.' })
        ]));
      }
      container.appendChild(el('div', { className: 'flashcard-grid zen-dim' }, dueCards.slice(0, 4).map(function (c) {
        return el('div', { className: 'card card-compact' }, [
          el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px;' }, [
            typeBadge(c.subject),
            el('span', { className: 'badge badge-neutral', text: c.fallbackInRemediation ? 'Xem trong phiên chữa' : '+' + c.offsetDays + ' ngày' }),
            c.status === 'remembered' ? el('span', { className: 'badge badge-ok', text: 'Đã nhớ' }) : null
          ]),
          el('div', { style: 'font-size:0.88rem;font-weight:600;', text: c.prompt })
        ]);
      })));
    }

    // Chronological Task List
    container.appendChild(el('div', { className: 'section-heading zen-dim' }, [
      el('h2', { text: 'Các khung trong ngày (' + dayTasksRaw.length + ')' }),
      el('span', { className: 'section-meta', text: 'Lưu tự động khi nhập ghi chú hoặc đổi trạng thái' })
    ]));

    var listWrap = el('div', { className: 'task-list zen-dim' });
    for (var tIdx = 0; tIdx < dayTasksRaw.length; tIdx++) {
      listWrap.appendChild(renderTaskCard(dayTasksRaw[tIdx], !!dayConflicts[dayTasksRaw[tIdx].id]));
    }
    container.appendChild(listWrap);

    // Daily Checklist
    container.appendChild(el('div', { className: 'section-heading zen-dim' }, [
      el('h2', { text: 'Checklist trong ngày' }),
      el('span', { className: 'section-meta', text: formatDateVN(activeDate) })
    ]));
    var savedChecklist = state.dailyChecklist[activeDate] || {};
    var checklistEl = el('div', { className: 'checklist zen-dim' }, DATA.DAILY_CHECKLIST.map(function (item) {
      var isChecked = !!savedChecklist[item.id];
      var cb = el('input', {
        type: 'checkbox',
        checked: isChecked,
        onChange: function (e) {
          if (!state.dailyChecklist[activeDate]) state.dailyChecklist[activeDate] = {};
          state.dailyChecklist[activeDate][item.id] = e.target.checked;
          saveState();
          e.target.parentNode.classList.toggle('checked', e.target.checked);
        }
      });
      return el('label', { className: 'checklist-item' + (isChecked ? ' checked' : '') }, [
        cb,
        el('span', { text: item.text })
      ]);
    }));
    container.appendChild(checklistEl);

    // Stuck rule quick reminder
    var detailsStuck = el('details', { className: 'card card-compact zen-dim', style: 'margin-top:18px;' }, [
      el('summary', { style: 'cursor:pointer;font-weight:700;font-size:0.9rem;', text: 'Quy tắc khi bí (15 phút / 30 phút) & nhịp học' }),
      el('ul', { className: 'rule-list', style: 'margin-top:10px;' }, DATA.RHYTHM_RULES.map(function (r) {
        return el('li', { text: r });
      }))
    ]);
    container.appendChild(detailsStuck);
  }

  function renderTaskCard(rawTask, hasConflict) {
    var eff = getEffectiveTask(rawTask, state);
    var entry = getTaskEntry(state, rawTask.id);
    var dur = getTaskDurationMinutes(rawTask, state);
    var isExpanded = !!ui.expandedDetails[rawTask.id];
    var isStudyTask = eff.type === 'D' || eff.type === 'X' || eff.type === 'R';

    var statusSelect = el('select', {
      className: 'select status-select',
      'aria-label': 'Trạng thái ' + eff.id,
      dataset: { status: entry.status },
      onChange: function (e) {
        setTaskStatus(eff.id, e.target.value);
        e.target.dataset.status = e.target.value;
        render();
      }
    }, VALID_STATUSES.map(function (st) {
      return el('option', { value: st, selected: entry.status === st, text: STATUS_LABELS[st] });
    }));

    var card = el('article', {
      className: 'task-card ' + typeClass(eff.type) + (entry.status === 'done' ? ' status-done' : ''),
      id: 'task-' + eff.id
    });

    card.appendChild(el('div', { className: 'task-card-head' }, [
      el('div', { style: 'flex:1;min-width:200px;' }, [
        el('div', { className: 'task-meta' }, [
          el('span', { className: 'task-id', text: eff.id }),
          el('span', { className: 'task-time', text: eff.timeLabel + (dur > 0 ? ' (' + dur + 'p)' : '') }),
          typeBadge(eff.type),
          eff.mockPairId ? el('span', { className: 'badge badge-exam', text: 'Đề thi thử liên tục' }) : null,
          eff.isMiniTest ? el('span', { className: 'badge badge-neutral', text: 'Mini test' }) : null,
          entry.focusMinutes > 0 ? el('span', { className: 'badge badge-neutral mono-num', text: 'Đã tập trung: ' + entry.focusMinutes + 'p' }) : null,
          eff.isEdited ? el('span', { className: 'badge badge-warn', text: 'Đã chỉnh' }) : null,
          hasConflict ? el('span', { className: 'badge badge-danger', text: 'Chồng khung giờ' }) : null
        ]),
        el('h3', { className: 'task-title', text: eff.task })
      ]),
      el('div', { className: 'task-status-wrap' }, [statusSelect])
    ]));

    if (isExpanded) {
      card.appendChild(el('div', { className: 'task-details-box' }, [
        el('p', {}, [el('strong', { text: 'Kết quả để đánh dấu xong: ' }), eff.target]),
        eff.type === 'R'
          ? el('p', { text: 'Ghi chú: Hàng dự phòng (R) là tùy chọn và không cộng vào tiến độ bắt buộc.' })
          : null,
        eff.mockPairId
          ? el('p', { text: 'Chế độ thi thử: dùng một đồng hồ chung cho hai hàng liên tiếp.' })
          : null
      ]));
    }

    if (isStudyTask) {
      var codeInput = el('input', {
        className: 'input',
        type: 'text',
        placeholder: eff.type === 'D' ? 'VD: bfs_dist.cpp hoặc mã bài thật' : 'VD: Đề 2024 câu 2, bài 3.4 slide',
        'aria-label': 'Mã bài hoặc minh chứng cho ' + eff.id,
        value: entry.problemCode,
        onInput: function (e) {
          setTaskField(eff.id, 'problemCode', e.target.value);
        }
      });
      var noteInput = el('input', {
        className: 'input',
        type: 'text',
        placeholder: 'Ghi chú ngắn, bước còn mắc hoặc test biên...',
        'aria-label': 'Ghi chú cho ' + eff.id,
        value: entry.note,
        onInput: function (e) {
          setTaskField(eff.id, 'note', e.target.value);
        }
      });
      card.appendChild(el('div', { className: 'task-fields' }, [
        el('div', { className: 'field' }, [
          el('label', { text: 'Mã bài / Minh chứng' }),
          codeInput
        ]),
        el('div', { className: 'field' }, [
          el('label', { text: 'Ghi chú' }),
          noteInput
        ])
      ]));
    }

    var actionRow = el('div', { className: 'task-actions' }, [
      el('button', {
        type: 'button',
        className: 'btn btn-sm btn-ghost',
        text: isExpanded ? 'Ẩn tiêu chí' : 'Xem cách học & tiêu chí',
        onClick: function () {
          ui.expandedDetails[eff.id] = !ui.expandedDetails[eff.id];
          render();
        }
      })
    ]);

    if (eff.mockPairId) {
      actionRow.appendChild(el('button', {
        type: 'button',
        className: 'btn btn-sm btn-primary',
        onClick: function () {
          startMockTimer(eff.mockPairId, false);
          navigate('#/timer');
        }
      }, [svgIcon('clock'), 'Thi thử (1 đồng hồ)']));
    } else if (isStudyTask) {
      actionRow.appendChild(el('button', {
        type: 'button',
        className: 'btn btn-sm',
        onClick: function () {
          startSessionTimer(eff.id, 'start5', true);
          navigate('#/timer');
        }
      }, [svgIcon('play'), 'Bắt đầu 5p']));
      actionRow.appendChild(el('button', {
        type: 'button',
        className: 'btn btn-sm',
        onClick: function () {
          var preset = dur >= 90 ? 'r40' : (dur >= 75 ? 'r35' : 'r25');
          startSessionTimer(eff.id, preset, false);
          navigate('#/timer');
        }
      }, [svgIcon('clock'), 'Đồng hồ']));
    }

    if (eff.isMiniTest) {
      actionRow.appendChild(el('button', {
        type: 'button',
        className: 'btn btn-sm',
        onClick: function () {
          ui.errorTab = 'minitest';
          ui.selectedMiniTestTaskId = eff.id;
          ui.miniTestUnlocked = false;
          navigate('#/errors');
        }
      }, [svgIcon('book'), 'Mini test']));
    }

    if (eff.type === 'D' || eff.type === 'X') {
      actionRow.appendChild(el('button', {
        type: 'button',
        className: 'btn btn-sm btn-ghost',
        onClick: function () {
          ui.errorTab = 'log';
          ui.editingErrorId = null;
          navigate('#/errors');
          showToast('Bạn có thể ghi lỗi cho phiên ' + eff.id + ' tại Sổ lỗi.');
        }
      }, [svgIcon('alert'), 'Ghi lỗi']));
    }

    actionRow.appendChild(el('button', {
      type: 'button',
      className: 'btn btn-sm btn-ghost',
      onClick: function () { openEditTaskModal(eff.id); }
    }, [svgIcon('edit'), 'Sửa']));

    card.appendChild(actionRow);
    return card;
  }

  // =========================================================================
  // View 2: Lịch 12 ngày (#/schedule)
  // =========================================================================

  function renderScheduleView(container) {
    var allStats = computeStats(DATA.SCHEDULE, state);
    var filterFn = function (eff, entry) {
      if (ui.scheduleSubject === 'D' && eff.type !== 'D') return false;
      if (ui.scheduleSubject === 'X' && eff.type !== 'X') return false;
      if (ui.scheduleSubject === 'R' && eff.type !== 'R') return false;
      if (ui.scheduleStatus !== 'ALL' && entry.status !== ui.scheduleStatus) return false;
      if (ui.scheduleSearch.trim()) {
        var q = ui.scheduleSearch.trim().toLowerCase();
        var hay = (eff.id + ' ' + eff.task + ' ' + eff.target + ' ' + entry.problemCode + ' ' + entry.note).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    };
    var filteredStats = computeStats(DATA.SCHEDULE, state, filterFn);

    container.appendChild(el('div', { className: 'page-header' }, [
      el('div', {}, [
        el('h1', { className: 'page-title', text: 'Lịch 12 ngày (27/12/2026 – 07/01/2027)' }),
        el('p', { className: 'page-subtitle', text: 'Nhóm theo 3 tuần gốc. Khi lọc D hoặc X vẫn giữ hiển thị các mốc thi (E1, E2, E3).' })
      ])
    ]));

    // Summary strip: Planned vs Measured Focus
    var filterPctValueEl = el('div', { className: 'stat-value mono-num', text: filteredStats.filterLabel });
    var filterPctBarEl = el('div', { className: 'progress-fill progress-fill-ok', style: 'width:' + (filteredStats.filterPct === null ? 0 : Math.min(100, filteredStats.filterPct)) + '%;' });
    var filterPctDetailEl = el('div', {
      className: 'stat-detail',
      text: filteredStats.filterTotalDX === 0
        ? 'Không có phiên D/X trong bộ lọc này.'
        : formatDurationLabel(filteredStats.filterDoneDX) + ' / ' + formatDurationLabel(filteredStats.filterTotalDX) + ' (đã đạt)'
    });

    function updateScheduleFilteredStats() {
      var st = computeStats(DATA.SCHEDULE, state, filterFn);
      filterPctValueEl.textContent = st.filterLabel;
      filterPctBarEl.style.width = (st.filterPct === null ? 0 : Math.min(100, st.filterPct)) + '%';
      filterPctDetailEl.textContent = st.filterTotalDX === 0
        ? 'Không có phiên D/X trong bộ lọc này.'
        : formatDurationLabel(st.filterDoneDX) + ' / ' + formatDurationLabel(st.filterTotalDX) + ' (đã đạt)';
    }

    container.appendChild(el('div', { className: 'bento-grid' }, [
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-label', text: 'Tiến độ bộ lọc (D/X)' }),
        filterPctValueEl,
        el('div', { className: 'progress-track' }, [filterPctBarEl]),
        filterPctDetailEl
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-label', text: 'Dự kiến D · CTDL&GT' }),
        el('div', { className: 'stat-value mono-num', text: formatDurationLabel(allStats.plannedD) }),
        el('div', { className: 'stat-detail', text: 'Phút tập trung đo được: ' + allStats.focusD + ' phút' })
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-label', text: 'Dự kiến X · XSTK' }),
        el('div', { className: 'stat-value mono-num', text: formatDurationLabel(allStats.plannedX) }),
        el('div', { className: 'stat-detail', text: 'Phút tập trung đo được: ' + allStats.focusX + ' phút' })
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-label', text: 'R · Dự phòng (tùy chọn)' }),
        el('div', { className: 'stat-value mono-num', text: formatDurationLabel(allStats.plannedR) }),
        el('div', { className: 'stat-detail', text: 'Không cộng vào tiến độ bắt buộc · Đo được: ' + allStats.focusR + ' phút' })
      ])
    ]));

    // Filter bar
    var subjectPills = [
      { id: 'ALL', label: 'Tất cả', cls: '' },
      { id: 'D', label: 'D · CTDL&GT', cls: 'pill-d' },
      { id: 'X', label: 'X · XSTK', cls: 'pill-x' },
      { id: 'R', label: 'R · Dự phòng', cls: '' }
    ];
    var statusSelect = el('select', {
      className: 'select',
      style: 'width:auto;min-width:140px;',
      'aria-label': 'Lọc theo trạng thái',
      onChange: function (e) {
        ui.scheduleStatus = e.target.value;
        render();
      }
    }, [
      el('option', { value: 'ALL', selected: ui.scheduleStatus === 'ALL', text: 'Mọi trạng thái' })
    ].concat(VALID_STATUSES.map(function (st) {
      return el('option', { value: st, selected: ui.scheduleStatus === st, text: STATUS_LABELS[st] });
    })));

    var searchInput = el('input', {
      className: 'input',
      type: 'search',
      placeholder: 'Tìm mã bài, nội dung, ghi chú...',
      'aria-label': 'Tìm kiếm trong lịch',
      value: ui.scheduleSearch,
      onInput: function (e) {
        ui.scheduleSearch = e.target.value;
        updateScheduleFilteredStats();
        renderScheduleWeeksOnly(weeksContainer);
      }
    });

    container.appendChild(el('div', { className: 'filter-bar' }, [
      el('div', { className: 'pill-group', role: 'group', 'aria-label': 'Lọc theo môn' }, subjectPills.map(function (p) {
        return el('button', {
          type: 'button',
          className: 'pill-btn ' + p.cls + (ui.scheduleSubject === p.id ? ' active' : ''),
          'aria-pressed': ui.scheduleSubject === p.id ? 'true' : 'false',
          text: p.label,
          onClick: function () {
            ui.scheduleSubject = p.id;
            render();
          }
        });
      })),
      statusSelect,
      el('div', { className: 'search-input-wrap' }, [searchInput])
    ]));

    var weeksContainer = el('div', { id: 'schedule-weeks-container' });
    container.appendChild(weeksContainer);
    renderScheduleWeeksOnly(weeksContainer);
  }

  function renderScheduleWeeksOnly(weeksContainer) {
    weeksContainer.textContent = '';
    var q = ui.scheduleSearch.trim().toLowerCase();
    var anyRowShown = false;

    for (var w = 0; w < DATA.WEEKS.length; w++) {
      var week = DATA.WEEKS[w];
      var weekEl = el('section', { className: 'week-section' });
      var weekDayNodes = [];

      for (var d = 0; d < week.dates.length; d++) {
        var dateStr = week.dates[d];
        var meta = DATA.DAYS_META[dateStr];
        var conflictIds = detectAllDayConflicts(dateStr, DATA.SCHEDULE, state);
        var rawRows = DATA.SCHEDULE.filter(function (t) { return t.date === dateStr; });
        var visibleRows = [];

        for (var r = 0; r < rawRows.length; r++) {
          var eff = getEffectiveTask(rawRows[r], state);
          var entry = getTaskEntry(state, rawRows[r].id);
          // Always keep exam milestones visible when filtering D or X
          var keepExamMilestone = (ui.scheduleSubject === 'D' || ui.scheduleSubject === 'X') && eff.type === 'Thi' && ui.scheduleStatus === 'ALL' && !q;
          var matchSubject = ui.scheduleSubject === 'ALL' || eff.type === ui.scheduleSubject || keepExamMilestone;
          var matchStatus = ui.scheduleStatus === 'ALL' || keepExamMilestone || entry.status === ui.scheduleStatus;
          var matchSearch = !q || (eff.id + ' ' + eff.task + ' ' + eff.target + ' ' + entry.problemCode + ' ' + entry.note).toLowerCase().indexOf(q) !== -1;
          if (matchSubject && matchStatus && matchSearch) {
            visibleRows.push({ raw: rawRows[r], eff: eff, entry: entry });
          }
        }

        if (visibleRows.length === 0) continue;
        anyRowShown = true;

        var dayBlock = el('div', { className: 'day-block' }, [
          el('div', { className: 'day-block-head' }, [
            el('div', { className: 'day-block-title' }, [
              el('span', { text: meta.weekdayLabel + ', ' + formatDateVN(dateStr) }),
              el('span', {
                className: 'badge ' + (meta.isLightDay ? 'badge-ok' : (meta.dayType === 'mock' || meta.dayType === 'exam_d' || meta.dayType === 'exam_final' ? 'badge-exam' : 'badge-neutral')),
                text: meta.dayTypeLabel
              }),
              Object.keys(conflictIds).length > 0 ? el('span', { className: 'badge badge-danger', text: 'Có chồng giờ' }) : null
            ]),
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-ghost',
              text: 'Mở ở Hôm nay →',
              onClick: (function (ds) {
                return function () {
                  state.selectedDate = ds;
                  saveState();
                  navigate('#/today');
                };
              })(dateStr)
            })
          ])
        ]);

        for (var v = 0; v < visibleRows.length; v++) {
          var item = visibleRows[v];
          var dur = getTaskDurationMinutes(item.raw, state);
          var rowEl = el('div', {
            className: 'schedule-row ' + typeClass(item.eff.type) + (conflictIds[item.eff.id] ? ' conflict' : '')
          }, [
            el('div', { className: 'schedule-row-top' }, [
              el('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;' }, [
                el('span', { className: 'task-id', text: item.eff.id }),
                el('span', { className: 'task-time', text: item.eff.timeLabel + (dur > 0 ? ' (' + dur + 'p)' : '') }),
                typeBadge(item.eff.type),
                item.eff.mockPairId ? el('span', { className: 'badge badge-exam', text: 'Thi thử liên tục' }) : null,
                item.eff.isEdited ? el('span', { className: 'badge badge-warn', text: 'Đã chỉnh' }) : null,
                conflictIds[item.eff.id] ? el('span', { className: 'badge badge-danger', text: 'Chồng khung' }) : null
              ]),
              el('div', { className: 'schedule-row-actions' }, [
                item.eff.type === 'D' || item.eff.type === 'X' || item.eff.type === 'R'
                  ? el('button', {
                      type: 'button',
                      className: 'btn btn-sm ' + (item.entry.status === 'done' ? 'btn-ok' : ''),
                      text: item.entry.status === 'done' ? '✓ Đã đạt' : STATUS_LABELS[item.entry.status],
                      onClick: (function (tid, curSt) {
                        return function () {
                          setTaskStatus(tid, curSt === 'done' ? 'not_started' : 'done');
                          render();
                        };
                      })(item.eff.id, item.entry.status)
                    })
                  : null,
                item.eff.mockPairId
                  ? el('button', {
                      type: 'button',
                      className: 'btn btn-sm btn-ghost',
                      text: 'Đổi giờ đề',
                      onClick: (function (mid) {
                        return function () { openMockDurationModal(mid); };
                      })(item.eff.mockPairId)
                    })
                  : null,
                el('button', {
                  type: 'button',
                  className: 'btn btn-sm btn-ghost',
                  onClick: (function (tid) {
                    return function () { openEditTaskModal(tid); };
                  })(item.eff.id)
                }, [svgIcon('edit'), 'Sửa'])
              ])
            ]),
            el('div', { className: 'schedule-row-main', text: item.eff.task }),
            el('div', { className: 'schedule-row-target', text: 'Đích: ' + item.eff.target }),
            (item.entry.focusMinutes > 0 || item.entry.problemCode || item.entry.note)
              ? el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;font-size:0.8rem;color:var(--text-muted);' }, [
                  item.entry.focusMinutes > 0 ? el('span', { className: 'mono-num', text: 'Tập trung: ' + item.entry.focusMinutes + 'p' }) : null,
                  item.entry.problemCode ? el('span', { text: 'Mã bài: ' + item.entry.problemCode }) : null,
                  item.entry.note ? el('span', { text: 'Ghi chú: ' + item.entry.note }) : null
                ])
              : null
          ]);
          dayBlock.appendChild(rowEl);
        }

        weekDayNodes.push(dayBlock);
      }

      if (weekDayNodes.length > 0) {
        weekEl.appendChild(el('h2', { className: 'week-title', text: week.title }));
        for (var n = 0; n < weekDayNodes.length; n++) weekEl.appendChild(weekDayNodes[n]);
        weeksContainer.appendChild(weekEl);
      }
    }

    if (!anyRowShown) {
      weeksContainer.appendChild(el('div', { className: 'empty-state' }, [
        el('p', { text: 'Không có phiên học nào khớp bộ lọc hiện tại.' }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Xóa bộ lọc',
          onClick: function () {
            ui.scheduleSubject = 'ALL';
            ui.scheduleStatus = 'ALL';
            ui.scheduleSearch = '';
            render();
          }
        })
      ]));
    }
  }

  // =========================================================================
  // View 3: Đồng hồ & Thi thử (#/timer)
  // =========================================================================

  function renderTimerView(container) {
    var t = state.timer;
    var rem = getActiveTimerRemainingMs();
    var phase = t.phases[t.phaseIndex] || { kind: 'focus', label: 'Học', minutes: 5 };
    var taskRaw = t.taskId ? SCHEDULE_MAP[t.taskId] : null;
    var taskEff = taskRaw ? getEffectiveTask(taskRaw, state) : null;
    var circ = 2 * Math.PI * 102;
    var progress = t.phaseDurationMs > 0 ? 1 - Math.max(0, Math.min(1, rem / t.phaseDurationMs)) : 0;

    container.appendChild(el('div', { className: 'page-header' }, [
      el('div', {}, [
        el('h1', { className: 'page-title', text: 'Đồng hồ & Thi thử' }),
        el('p', { className: 'page-subtitle', text: 'Tính theo thời điểm kết thúc thực tế — không lệch giờ khi chuyển tab hay tải lại trang.' })
      ]),
      el('div', { className: 'subtabs', style: 'margin:0;' }, [
        el('button', {
          type: 'button',
          className: 'subtab-btn' + (t.mode === 'session' ? ' active' : ''),
          text: 'Phiên học theo nhịp',
          onClick: function () {
            if (t.status === 'running') {
              showToast('Hãy tạm dừng hoặc kết thúc phiên hiện tại trước khi chuyển chế độ.', 'warn');
              return;
            }
            startSessionTimer(t.taskId || 'T01', t.presetId === 'mock' ? 'r40' : t.presetId, false);
            render();
          }
        }),
        el('button', {
          type: 'button',
          className: 'subtab-btn' + (t.mode === 'mock' ? ' active' : ''),
          text: 'Đề thi thử (1 đồng hồ)',
          onClick: function () {
            if (t.status === 'running') {
              showToast('Hãy tạm dừng hoặc kết thúc phiên hiện tại trước khi chuyển chế độ.', 'warn');
              return;
            }
            startMockTimer(t.mockPairId || 'mock-d', false);
            render();
          }
        })
      ])
    ]));

    // Post-session banner (never auto-completes)
    if (t.status === 'finished' && t.lastSessionSummary) {
      var sum = t.lastSessionSummary;
      var sumTask = sum.taskId ? SCHEDULE_MAP[sum.taskId] : null;
      var sumBannerActions = [];
      if (sum.presetId === 'start5' && !sum.mockPairId && sumTask) {
        var durEst = getTaskDurationMinutes(sumTask, state);
        var stdPreset = durEst >= 90 ? 'r40' : (durEst >= 75 ? 'r35' : 'r25');
        sumBannerActions.push(el('button', {
          type: 'button',
          className: 'btn btn-sm btn-primary',
          text: 'Tiếp tục nhịp ' + stdPreset.replace('r', '') + 'p',
          onClick: function () {
            startSessionTimer(sum.taskId, stdPreset, true);
            render();
          }
        }));
        sumBannerActions.push(el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Chuyển sang 25/5',
          onClick: function () {
            startSessionTimer(sum.taskId, 'r25', true);
            render();
          }
        }));
      }
      if (sumTask) {
        sumBannerActions.push(el('button', {
          type: 'button',
          className: 'btn btn-sm btn-d',
          text: 'Đánh dấu Đã đạt',
          onClick: function () {
            if (sum.mockPairId && DATA.MOCK_EXAMS[sum.mockPairId]) {
              DATA.MOCK_EXAMS[sum.mockPairId].pairIds.forEach(function (pid) { setTaskStatus(pid, 'done'); });
            } else {
              setTaskStatus(sum.taskId, 'done');
            }
            t.lastSessionSummary = null;
            saveState();
            showToast('Đã đánh dấu Đã đạt và cập nhật XP.');
            render();
          }
        }));
      }
      container.appendChild(el('div', { className: 'banner banner-ok' }, [
        el('div', {}, [
          el('p', { className: 'banner-title', text: sum.endedEarly ? 'Đã kết thúc sớm phiên học' : 'Đã hết giờ phiên học' }),
          el('p', {
            className: 'banner-body',
            text: 'Đã ghi nhận ' + sum.loggedMinutes + ' phút tập trung. Ứng dụng không tự đánh dấu Đã đạt — bạn chủ động chọn bước tiếp theo.'
          })
        ]),
        el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;' }, sumBannerActions)
      ]));
    }

    // Left column: Ring & controls
    var ringSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ringSvg.setAttribute('class', 'timer-ring-svg');
    ringSvg.setAttribute('viewBox', '0 0 224 224');
    var bgC = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    bgC.setAttribute('class', 'timer-ring-bg');
    bgC.setAttribute('cx', '112');
    bgC.setAttribute('cy', '112');
    bgC.setAttribute('r', '102');
    var fgC = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    fgC.setAttribute('id', 'live-timer-ring');
    fgC.setAttribute('class', 'timer-ring-fg' + (phase.kind === 'break' ? ' phase-break' : (t.mode === 'mock' ? ' type-mock' : (taskEff && taskEff.type === 'X' ? ' type-x' : ''))));
    fgC.setAttribute('cx', '112');
    fgC.setAttribute('cy', '112');
    fgC.setAttribute('r', '102');
    fgC.setAttribute('stroke-dasharray', String(circ));
    fgC.setAttribute('stroke-dashoffset', String(circ * progress));
    ringSvg.appendChild(bgC);
    ringSvg.appendChild(fgC);

    var controls = [];
    if (t.status === 'idle' || t.status === 'finished') {
      controls.push(el('button', {
        type: 'button',
        className: 'btn btn-primary',
        onClick: function () {
          if (t.mode === 'mock') startMockTimer(t.mockPairId || 'mock-d', true);
          else startSessionTimer(t.taskId || 'T01', t.presetId, true);
          render();
        }
      }, [svgIcon('play'), t.mode === 'mock' ? 'Bắt đầu thi thử' : 'Bắt đầu']));
    } else if (t.status === 'running') {
      controls.push(el('button', {
        type: 'button',
        className: 'btn',
        onClick: function () { pauseTimer(); render(); }
      }, [svgIcon('pause'), 'Tạm dừng']));
      controls.push(el('button', {
        type: 'button',
        className: 'btn btn-danger',
        onClick: finishTimerEarly
      }, [svgIcon('stop'), 'Kết thúc sớm']));
    } else if (t.status === 'paused') {
      controls.push(el('button', {
        type: 'button',
        className: 'btn btn-primary',
        onClick: function () { resumeTimer(); render(); }
      }, [svgIcon('play'), 'Tiếp tục']));
      controls.push(el('button', {
        type: 'button',
        className: 'btn btn-danger',
        onClick: finishTimerEarly
      }, [svgIcon('stop'), 'Kết thúc sớm']));
    }
    controls.push(el('button', {
      type: 'button',
      className: 'btn btn-ghost',
      onClick: resetTimer
    }, [svgIcon('reset'), 'Đặt lại']));
    controls.push(el('button', {
      type: 'button',
      className: 'btn btn-ghost',
      'aria-pressed': state.soundEnabled ? 'true' : 'false',
      onClick: function () {
        state.soundEnabled = !state.soundEnabled;
        saveState();
        showToast(state.soundEnabled ? 'Đã bật âm báo hết phiên.' : 'Đã tắt âm báo (chế độ tập trung yên lặng).');
        render();
      }
    }, [svgIcon(state.soundEnabled ? 'soundOn' : 'soundOff'), state.soundEnabled ? 'Chuông: Bật' : 'Chuông: Tắt']));

    var timerCard = el('div', { className: 'card timer-stage' }, [
      el('div', { className: 'badge ' + (phase.kind === 'break' ? 'badge-ok' : (t.mode === 'mock' ? 'badge-exam' : 'badge-neutral')), text: t.mode === 'mock' ? 'Đề thi thử liên tục' : phase.label + ' (' + (t.phaseIndex + 1) + '/' + t.phases.length + ')' }),
      el('div', { className: 'timer-ring-wrap' }, [
        ringSvg,
        el('div', { className: 'timer-ring-center' }, [
          el('div', { id: 'live-timer-display', className: 'timer-display', text: formatClockMS(rem) }),
          el('div', { className: 'timer-phase-label', text: t.status === 'running' ? 'Đang chạy' : (t.status === 'paused' ? 'Đang tạm dừng' : (t.status === 'finished' ? 'Hoàn thành đồng hồ' : 'Sẵn sàng')) })
        ])
      ]),
      el('div', { className: 'timer-controls' }, controls)
    ]);

    // Right column: Context selector or Mock Exam Panel
    var rightPanel = el('div', { className: 'form-grid' });

    if (t.mode === 'session') {
      var taskSelect = el('select', {
        className: 'select',
        id: 'timer-task-select',
        onChange: function (e) {
          startSessionTimer(e.target.value, t.presetId, false);
          render();
        }
      }, DATA.SCHEDULE.filter(function (s) {
        return s.type === 'D' || s.type === 'X' || s.type === 'R';
      }).map(function (s) {
        return el('option', {
          value: s.id,
          selected: s.id === t.taskId,
          text: s.id + ' · ' + formatDateShort(s.date) + ' · ' + s.timeLabel + ' · ' + s.type
        });
      }));

      rightPanel.appendChild(el('div', { className: 'card' }, [
        el('div', { className: 'field', style: 'margin-bottom:14px;' }, [
          el('label', { for: 'timer-task-select', text: 'Chọn phiên học' }),
          taskSelect
        ]),
        el('div', { className: 'field', style: 'margin-bottom:14px;' }, [
          el('label', { text: 'Đổi nhịp tập trung' }),
          el('div', { className: 'pill-group' }, RHYTHM_PRESETS.map(function (p) {
            return el('button', {
              type: 'button',
              className: 'pill-btn' + (t.presetId === p.id ? ' active' : ''),
              text: p.label,
              onClick: function () {
                startSessionTimer(t.taskId || 'T01', p.id, false);
                render();
              }
            });
          }))
        ]),
        taskEff ? el('div', { className: 'task-details-box' }, [
          el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px;' }, [
            el('span', { className: 'task-id', text: taskEff.id }),
            typeBadge(taskEff.type),
            el('span', { className: 'section-meta mono-num', text: 'Đã tập trung: ' + getTaskEntry(state, taskEff.id).focusMinutes + 'p' })
          ]),
          el('p', {}, [el('strong', { text: taskEff.task })]),
          el('p', { text: 'Kết quả để đánh dấu xong: ' + taskEff.target })
        ]) : null
      ]));
    } else {
      var mockId = t.mockPairId || 'mock-d';
      var mock = DATA.MOCK_EXAMS[mockId];
      var msess = state.mockSessions[mockId] || { started: false, totalMinutes: mock.defaultDurationMinutes, questionLogs: {} };

      rightPanel.appendChild(el('div', { className: 'card' }, [
        el('div', { className: 'pill-group', style: 'margin-bottom:12px;' }, [
          el('button', {
            type: 'button',
            className: 'pill-btn' + (mockId === 'mock-d' ? ' active' : ''),
            text: '29/12 · Đề D (T15+T16)',
            onClick: function () { startMockTimer('mock-d', false); render(); }
          }),
          el('button', {
            type: 'button',
            className: 'pill-btn' + (mockId === 'mock-x' ? ' active' : ''),
            text: '04/01 · Đề X (T59+T60)',
            onClick: function () { startMockTimer('mock-x', false); render(); }
          })
        ]),
        el('div', { style: 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;' }, [
          el('h2', { style: 'margin:0;font-size:1.05rem;', text: mock.label }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            onClick: function () { openMockDurationModal(mockId); }
          }, [svgIcon('edit'), 'Đổi thời lượng (' + msess.totalMinutes + 'p)'])
        ]),
        el('p', { style: 'margin:0 0 8px;font-size:0.86rem;color:var(--text-secondary);', text: DATA.MOCK_EXAMS.intro }),
        el('p', { style: 'margin:0 0 14px;font-size:0.87rem;color:var(--text-primary);font-weight:550;', text: mock.instructions }),
        !msess.started ? el('div', { className: 'banner banner-warn' }, [
          el('div', {}, [
            el('p', { className: 'banner-title', text: 'Ví dụ đề đang được ẩn' }),
            el('p', { className: 'banner-body', text: 'Theo quy định: "Chỉ hiện ví dụ sau khi bắt đầu." Bấm Bắt đầu thi thử ở đồng hồ bên trái (hoặc nút bên cạnh) để mở.' })
          ]),
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-primary',
            text: 'Mở ví dụ & bắt đầu',
            onClick: function () {
              startMockTimer(mockId, true);
              render();
            }
          })
        ]) : el('div', { className: 'banner banner-ok' }, [
          el('p', { className: 'banner-body', text: 'Đã bắt đầu thi thử — ví dụ và nút ghi giờ từng câu đã sẵn sàng.' })
        ]),
        el('div', {}, mock.questions.map(function (q) {
          var qLog = (msess.questionLogs && msess.questionLogs[q.id]) || '';
          return el('div', { className: 'mock-question-card' }, [
            el('div', { className: 'mock-question-head' }, [
              el('strong', { style: 'font-size:0.9rem;', text: q.title }),
              el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: qLog ? 'Bắt đầu: ' + qLog : 'Ghi giờ bắt đầu',
                onClick: function () {
                  var vn = getVietnamNow();
                  if (!state.mockSessions[mockId].questionLogs) state.mockSessions[mockId].questionLogs = {};
                  state.mockSessions[mockId].questionLogs[q.id] = vn.timeStr;
                  saveState();
                  render();
                }
              })
            ]),
            el('p', { style: 'margin:0;font-size:0.87rem;color:var(--text-secondary);', text: q.prompt }),
            msess.started ? el('div', { className: 'mock-example-box' }, [
              el('strong', { text: 'Ví dụ / lưu ý: ' }),
              q.example
            ]) : null
          ]);
        }))
      ]));
    }

    container.appendChild(el('div', { className: 'timer-layout' }, [timerCard, rightPanel]));
  }

  // =========================================================================
  // View 4: Sổ lỗi & Mini test (#/errors)
  // =========================================================================

  function renderErrorsView(container) {
    container.appendChild(el('div', { className: 'page-header' }, [
      el('div', {}, [
        el('h1', { className: 'page-title', text: 'Sổ lỗi, Thẻ ôn & Mini test' }),
        el('p', { className: 'page-subtitle', text: 'Tạo thẻ ôn ngắt quãng (+1 / +3 / +7 ngày trước ngày thi), không tự cộng thêm giờ vào lịch.' })
      ])
    ]));

    container.appendChild(el('div', { className: 'subtabs' }, [
      el('button', {
        type: 'button',
        className: 'subtab-btn' + (ui.errorTab === 'log' ? ' active' : ''),
        text: 'Sổ lỗi (' + state.errors.length + ')',
        onClick: function () { ui.errorTab = 'log'; render(); }
      }),
      el('button', {
        type: 'button',
        className: 'subtab-btn' + (ui.errorTab === 'cards' ? ' active' : ''),
        text: 'Thẻ ôn (' + state.reviewCards.length + ')',
        onClick: function () { ui.errorTab = 'cards'; render(); }
      }),
      el('button', {
        type: 'button',
        className: 'subtab-btn' + (ui.errorTab === 'minitest' ? ' active' : ''),
        text: 'Mini test tự chấm (' + state.miniTests.length + ')',
        onClick: function () { ui.errorTab = 'minitest'; render(); }
      })
    ]));

    if (ui.errorTab === 'log') renderErrorLogTab(container);
    else if (ui.errorTab === 'cards') renderReviewCardsTab(container);
    else renderMiniTestTab(container);
  }

  function renderErrorLogTab(container) {
    var editing = ui.editingErrorId
      ? state.errors.filter(function (e) { return e.id === ui.editingErrorId; })[0]
      : null;

    var subjSel = el('select', { className: 'select', id: 'err-subject' }, [
      el('option', { value: 'D', selected: !editing || editing.subject === 'D', text: 'D · CTDL&GT (Thi 31/12)' }),
      el('option', { value: 'X', selected: editing && editing.subject === 'X', text: 'X · XSTK (Thi 07/01)' })
    ]);
    var dateInput = el('input', {
      className: 'input',
      type: 'date',
      id: 'err-date',
      value: editing ? editing.date : getActiveTodayDate()
    });
    var catSel = el('select', { className: 'select', id: 'err-category' }, DATA.ERROR_CATEGORIES.map(function (c) {
      return el('option', { value: c, selected: editing && editing.category === c, text: c });
    }));
    var statusSel = el('select', { className: 'select', id: 'err-status' }, [
      el('option', { value: 'open', selected: !editing || editing.status === 'open', text: 'Cần sửa' }),
      el('option', { value: 'reviewing', selected: editing && editing.status === 'reviewing', text: 'Đang ôn lại' }),
      el('option', { value: 'resolved', selected: editing && editing.status === 'resolved', text: 'Đã khắc phục' })
    ]);
    var taskIdSel = el('select', { className: 'select', id: 'err-task' }, [
      el('option', { value: '', text: 'Không gắn phiên cụ thể' })
    ].concat(DATA.SCHEDULE.filter(function (s) { return s.type === 'D' || s.type === 'X'; }).map(function (s) {
      return el('option', { value: s.id, selected: editing && editing.taskId === s.id, text: s.id + ' · ' + formatDateShort(s.date) });
    })));
    var titleInput = el('input', {
      className: 'input',
      type: 'text',
      id: 'err-title',
      placeholder: 'VD: Quên đánh dấu visited khi push queue trong BFS',
      value: editing ? editing.title : ''
    });
    var symptomInput = el('input', {
      className: 'input',
      type: 'text',
      id: 'err-symptom',
      placeholder: 'Input gây lỗi / dấu hiệu sai',
      value: editing ? editing.symptom : ''
    });
    var rootInput = el('input', {
      className: 'input',
      type: 'text',
      id: 'err-root',
      placeholder: 'Nguyên nhân gốc',
      value: editing ? editing.rootCause : ''
    });
    var fixInput = el('textarea', {
      className: 'textarea',
      id: 'err-fix',
      placeholder: 'Cách sửa & quy tắc tránh lặp lại'
    });
    fixInput.value = editing ? editing.fix : '';

    var formCard = el('form', {
      className: 'card',
      style: 'margin-bottom:18px;',
      onSubmit: function (e) {
        e.preventDefault();
        var title = titleInput.value.trim();
        if (!title) {
          showToast('Vui lòng nhập mô tả lỗi.', 'warn');
          titleInput.focus();
          return;
        }
        var dVal = dateInput.value || getActiveTodayDate();
        if (editing) {
          editing.subject = subjSel.value;
          editing.date = dVal;
          editing.category = catSel.value;
          editing.status = statusSel.value;
          editing.taskId = taskIdSel.value || null;
          editing.title = title;
          editing.symptom = symptomInput.value.trim();
          editing.rootCause = rootInput.value.trim();
          editing.fix = fixInput.value.trim();
          ui.editingErrorId = null;
          showToast('Đã cập nhật lỗi.');
        } else {
          state.errors.unshift({
            id: genId('err'),
            subject: subjSel.value,
            date: dVal,
            category: catSel.value,
            status: statusSel.value,
            taskId: taskIdSel.value || null,
            title: title,
            symptom: symptomInput.value.trim(),
            rootCause: rootInput.value.trim(),
            fix: fixInput.value.trim(),
            createdAt: new Date().toISOString()
          });
          showToast('Đã lưu lỗi mới vào Sổ lỗi.');
        }
        saveState();
        render();
      }
    }, [
      el('h2', { style: 'margin:0 0 12px;font-size:1rem;', text: editing ? 'Cập nhật lỗi' : 'Thêm lỗi mới' }),
      el('div', { className: 'form-grid' }, [
        el('div', { className: 'form-grid form-grid-2' }, [
          el('div', { className: 'field' }, [el('label', { for: 'err-subject', text: 'Môn' }), subjSel]),
          el('div', { className: 'field' }, [el('label', { for: 'err-date', text: 'Ngày gặp lỗi' }), dateInput])
        ]),
        el('div', { className: 'form-grid form-grid-2' }, [
          el('div', { className: 'field' }, [el('label', { for: 'err-category', text: 'Dạng lỗi' }), catSel]),
          el('div', { className: 'field' }, [el('label', { for: 'err-status', text: 'Trạng thái' }), statusSel])
        ]),
        el('div', { className: 'form-grid form-grid-2' }, [
          el('div', { className: 'field' }, [el('label', { for: 'err-task', text: 'Phiên liên quan' }), taskIdSel]),
          el('div', { className: 'field' }, [el('label', { for: 'err-title', text: 'Tên lỗi *' }), titleInput])
        ]),
        el('div', { className: 'form-grid form-grid-2' }, [
          el('div', { className: 'field' }, [el('label', { for: 'err-symptom', text: 'Input / phản ví dụ gây lỗi' }), symptomInput]),
          el('div', { className: 'field' }, [el('label', { for: 'err-root', text: 'Nguyên nhân' }), rootInput])
        ]),
        el('div', { className: 'field' }, [el('label', { for: 'err-fix', text: 'Cách sửa & bước tránh lặp lại' }), fixInput]),
        el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
          el('button', { type: 'submit', className: 'btn btn-primary', text: editing ? 'Lưu cập nhật' : 'Lưu vào Sổ lỗi' }),
          editing ? el('button', {
            type: 'button',
            className: 'btn',
            text: 'Hủy sửa',
            onClick: function () { ui.editingErrorId = null; render(); }
          }) : null
        ])
      ])
    ]);
    container.appendChild(formCard);

    // Filters
    container.appendChild(el('div', { className: 'filter-bar' }, [
      el('select', {
        className: 'select',
        style: 'width:auto;',
        'aria-label': 'Lọc lỗi theo môn',
        onChange: function (e) { ui.errorFilterSubject = e.target.value; render(); }
      }, [
        el('option', { value: 'ALL', selected: ui.errorFilterSubject === 'ALL', text: 'Mọi môn' }),
        el('option', { value: 'D', selected: ui.errorFilterSubject === 'D', text: 'D · CTDL&GT' }),
        el('option', { value: 'X', selected: ui.errorFilterSubject === 'X', text: 'X · XSTK' })
      ]),
      el('select', {
        className: 'select',
        style: 'width:auto;',
        'aria-label': 'Lọc lỗi theo dạng',
        onChange: function (e) { ui.errorFilterCategory = e.target.value; render(); }
      }, [
        el('option', { value: 'ALL', selected: ui.errorFilterCategory === 'ALL', text: 'Mọi dạng lỗi' })
      ].concat(DATA.ERROR_CATEGORIES.map(function (c) {
        return el('option', { value: c, selected: ui.errorFilterCategory === c, text: c });
      }))),
      el('select', {
        className: 'select',
        style: 'width:auto;',
        'aria-label': 'Lọc lỗi theo trạng thái',
        onChange: function (e) { ui.errorFilterStatus = e.target.value; render(); }
      }, [
        el('option', { value: 'ALL', selected: ui.errorFilterStatus === 'ALL', text: 'Mọi trạng thái' }),
        el('option', { value: 'open', selected: ui.errorFilterStatus === 'open', text: 'Cần sửa' }),
        el('option', { value: 'reviewing', selected: ui.errorFilterStatus === 'reviewing', text: 'Đang ôn lại' }),
        el('option', { value: 'resolved', selected: ui.errorFilterStatus === 'resolved', text: 'Đã khắc phục' })
      ]),
      el('input', {
        className: 'input',
        type: 'date',
        style: 'width:auto;',
        'aria-label': 'Lọc lỗi theo ngày',
        value: ui.errorFilterDate === 'ALL' ? '' : ui.errorFilterDate,
        onChange: function (e) { ui.errorFilterDate = e.target.value || 'ALL'; render(); }
      }),
      el('div', { className: 'search-input-wrap' }, [
        el('input', {
          className: 'input',
          type: 'search',
          placeholder: 'Tìm lỗi...',
          value: ui.errorSearch,
          onInput: function (e) {
            ui.errorSearch = e.target.value;
            renderErrorListOnly(errorListContainer);
          }
        })
      ])
    ]));

    var errorListContainer = el('div', { id: 'error-list-container' });
    container.appendChild(errorListContainer);
    renderErrorListOnly(errorListContainer);
  }

  function renderErrorListOnly(listContainer) {
    listContainer.textContent = '';
    var filtered = state.errors.filter(function (er) {
      if (ui.errorFilterSubject !== 'ALL' && er.subject !== ui.errorFilterSubject) return false;
      if (ui.errorFilterCategory !== 'ALL' && er.category !== ui.errorFilterCategory) return false;
      if (ui.errorFilterStatus !== 'ALL' && er.status !== ui.errorFilterStatus) return false;
      if (ui.errorFilterDate !== 'ALL' && er.date !== ui.errorFilterDate) return false;
      if (ui.errorSearch.trim()) {
        var q = ui.errorSearch.trim().toLowerCase();
        var hay = (er.title + ' ' + er.symptom + ' ' + er.rootCause + ' ' + er.fix).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      listContainer.appendChild(el('div', { className: 'empty-state' }, [
        el('p', { text: state.errors.length === 0 ? 'Chưa có lỗi nào được ghi. Sau mỗi buổi chữa đề hoặc mini test, ghi lỗi tại đây.' : 'Không có lỗi nào khớp bộ lọc.' })
      ]));
      return;
    }

    var errStatusLabel = { open: 'Cần sửa', reviewing: 'Đang ôn lại', resolved: 'Đã khắc phục' };
    listContainer.appendChild(el('div', { className: 'task-list' }, filtered.map(function (er) {
      var hasCards = state.reviewCards.some(function (c) { return c.errorId === er.id; });
      return el('article', { className: 'task-card ' + typeClass(er.subject) }, [
        el('div', { className: 'task-card-head' }, [
          el('div', { style: 'flex:1;min-width:200px;' }, [
            el('div', { className: 'task-meta' }, [
              typeBadge(er.subject),
              el('span', { className: 'badge badge-neutral', text: er.category }),
              el('span', { className: 'task-time', text: formatDateVN(er.date) }),
              er.taskId ? el('span', { className: 'task-id', text: er.taskId }) : null,
              el('span', {
                className: 'badge ' + (er.status === 'resolved' ? 'badge-ok' : (er.status === 'reviewing' ? 'badge-warn' : 'badge-danger')),
                text: errStatusLabel[er.status] || 'Cần sửa'
              })
            ]),
            el('h3', { className: 'task-title', text: er.title })
          ])
        ]),
        (er.symptom || er.rootCause || er.fix) ? el('div', { className: 'task-details-box' }, [
          er.symptom ? el('p', {}, [el('strong', { text: 'Input / dấu hiệu: ' }), er.symptom]) : null,
          er.rootCause ? el('p', {}, [el('strong', { text: 'Nguyên nhân: ' }), er.rootCause]) : null,
          er.fix ? el('p', {}, [el('strong', { text: 'Cách sửa: ' }), er.fix]) : null
        ]) : null,
        el('div', { className: 'task-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm ' + (hasCards ? '' : 'btn-primary'),
            onClick: function () {
              // Remove old cards for this error to avoid duplicates
              state.reviewCards = state.reviewCards.filter(function (c) { return c.errorId !== er.id; });
              var created = computeReviewMilestones(er, DATA.SCHEDULE);
              for (var k = 0; k < created.length; k++) state.reviewCards.push(created[k]);
              saveState();
              var msg = created[0] && created[0].fallbackInRemediation
                ? 'Không còn mốc +1/+3/+7 trước ngày thi. Đã tạo thẻ xem lại trong phiên chữa ' + created[0].targetTaskId + '.'
                : 'Đã tạo ' + created.length + ' thẻ ôn: ' + created.map(function (c) { return '+' + c.offsetDays + 'd (' + formatDateShort(c.dueDate) + ')'; }).join(', ') + '.';
              showToast(msg);
              render();
            }
          }, [svgIcon('layers'), hasCards ? 'Tạo lại thẻ ôn (+1/+3/+7)' : 'Tạo thẻ ôn (+1/+3/+7)']),
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-ghost',
            onClick: function () { ui.editingErrorId = er.id; render(); }
          }, [svgIcon('edit'), 'Sửa']),
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-ghost',
            onClick: function () {
              openConfirmModal('Xóa lỗi?', 'Xóa mục "' + er.title + '" và các thẻ ôn liên quan?', 'Xóa', function () {
                state.errors = state.errors.filter(function (x) { return x.id !== er.id; });
                state.reviewCards = state.reviewCards.filter(function (c) { return c.errorId !== er.id; });
                saveState();
                showToast('Đã xóa lỗi.');
                render();
              }, true);
            }
          }, [svgIcon('trash'), 'Xóa'])
        ])
      ]);
    })));
  }

  function renderReviewCardsTab(container) {
    if (state.reviewCards.length === 0) {
      container.appendChild(el('div', { className: 'empty-state' }, [
        el('p', { text: 'Chưa có thẻ ôn nào. Vào tab Sổ lỗi và nhấn "Tạo thẻ ôn (+1/+3/+7)" để tạo tự động theo ngày thi.' })
      ]));
      return;
    }

    var sorted = state.reviewCards.slice().sort(function (a, b) {
      return a.dueDate.localeCompare(b.dueDate);
    });

    container.appendChild(el('div', { className: 'banner banner-info' }, [
      el('p', {
        className: 'banner-body',
        text: 'Thẻ ôn chỉ ghép vào phiên ôn gần nhất trước ngày thi — không tự cộng thêm giờ vào lịch. Ngày ôn nhẹ (30/12, 06/01) chỉ xem thẻ.'
      })
    ]));

    container.appendChild(el('div', { className: 'flashcard-grid' }, sorted.map(function (c) {
      var flipped = !!ui.flippedCards[c.id];
      return el('div', { className: 'flashcard' }, [
        el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' }, [
          typeBadge(c.subject),
          el('span', { className: 'badge badge-neutral mono-num', text: formatDateVN(c.dueDate) }),
          el('span', { className: 'badge badge-neutral', text: c.fallbackInRemediation ? 'Phiên chữa' : '+' + c.offsetDays + ' ngày' }),
          c.targetTaskId ? el('span', { className: 'task-id', text: c.targetTaskId }) : null,
          c.lightDayReadOnly ? el('span', { className: 'badge badge-ok', text: 'Chỉ xem thẻ' }) : null,
          c.status === 'remembered' ? el('span', { className: 'badge badge-ok', text: 'Đã nhớ' }) : null
        ]),
        el('div', { style: 'font-weight:650;font-size:0.94rem;', text: c.prompt }),
        flipped ? el('div', { className: 'flashcard-answer', text: c.answer }) : null,
        el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: flipped ? 'Ẩn đáp án' : 'Lật xem cách sửa',
            onClick: function () { ui.flippedCards[c.id] = !ui.flippedCards[c.id]; render(); }
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm ' + (c.status === 'remembered' ? 'btn-ghost' : 'btn-primary'),
            text: c.status === 'remembered' ? 'Đánh dấu xem lại' : 'Đã nhớ',
            onClick: function () {
              c.status = c.status === 'remembered' ? 'pending' : 'remembered';
              saveState();
              render();
            }
          })
        ])
      ]);
    })));
  }

  function renderMiniTestTab(container) {
    var miniTasks = DATA.SCHEDULE.filter(function (s) { return s.isMiniTest; });
    var otherTasks = DATA.SCHEDULE.filter(function (s) { return !s.isMiniTest && (s.type === 'D' || s.type === 'X'); });
    var selectedTask = SCHEDULE_MAP[ui.selectedMiniTestTaskId] || miniTasks[0];
    var selEff = getEffectiveTask(selectedTask, state);

    var taskPicker = el('select', {
      className: 'select',
      id: 'mt-task',
      onChange: function (e) {
        ui.selectedMiniTestTaskId = e.target.value;
        ui.miniTestAnswer = '';
        ui.miniTestUnlocked = false;
        render();
      }
    }, [
      el('optgroup', { label: 'Các phiên Mini test chính' }, miniTasks.map(function (s) {
        return el('option', { value: s.id, selected: s.id === selectedTask.id, text: s.id + ' · ' + formatDateShort(s.date) + ' · ' + s.type });
      })),
      el('optgroup', { label: 'Phiên học khác' }, otherTasks.map(function (s) {
        return el('option', { value: s.id, selected: s.id === selectedTask.id, text: s.id + ' · ' + formatDateShort(s.date) + ' · ' + s.type });
      }))
    ]);

    var answerBox = el('textarea', {
      className: 'textarea',
      id: 'mt-answer',
      style: 'min-height:110px;',
      placeholder: 'Tự gõ câu trả lời từ trí nhớ trước khi mở tiêu chí tự chấm...',
      onInput: function (e) {
        ui.miniTestAnswer = e.target.value;
      }
    });
    answerBox.value = ui.miniTestAnswer;

    var card = el('div', { className: 'card', style: 'margin-bottom:18px;' }, [
      el('div', { className: 'field', style: 'margin-bottom:12px;' }, [
        el('label', { for: 'mt-task', text: 'Chọn bài Mini test' }),
        taskPicker
      ]),
      el('div', { className: 'task-details-box', style: 'margin:0 0 12px;' }, [
        el('div', { style: 'display:flex;gap:6px;align-items:center;margin-bottom:6px;' }, [
          el('span', { className: 'task-id', text: selEff.id }),
          typeBadge(selEff.type),
          el('span', { className: 'section-meta', text: formatDateVN(selEff.date) })
        ]),
        el('p', { style: 'font-weight:650;color:var(--text-primary);', text: selEff.task })
      ]),
      el('div', { className: 'field', style: 'margin-bottom:12px;' }, [
        el('label', { for: 'mt-answer', text: 'Bước 1: Nhập câu trả lời trước khi mở tiêu chí' }),
        answerBox
      ]),
      !ui.miniTestUnlocked
        ? el('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: 'Mở tiêu chí tự chấm',
            onClick: function () {
              if (!ui.miniTestAnswer.trim()) {
                showToast('Hãy gõ ít nhất một dòng trả lời từ trí nhớ trước khi mở tiêu chí.', 'warn');
                answerBox.focus();
                return;
              }
              ui.miniTestUnlocked = true;
              render();
            }
          })
        : el('div', { className: 'form-grid' }, [
            el('div', { className: 'banner banner-info', style: 'margin:0;' }, [
              el('div', {}, [
                el('p', { className: 'banner-title', text: 'Bước 2: Tiêu chí tự chấm' }),
                el('p', { className: 'banner-body', text: selEff.target })
              ])
            ]),
            el('div', { className: 'form-grid form-grid-2' }, [
              el('div', { className: 'field' }, [
                el('label', { for: 'mt-correct', text: 'Số ý đúng' }),
                el('input', {
                  className: 'input',
                  type: 'number',
                  id: 'mt-correct',
                  min: '0',
                  value: String(ui.miniTestCorrect),
                  onInput: function (e) { ui.miniTestCorrect = Math.max(0, parseInt(e.target.value, 10) || 0); }
                })
              ]),
              el('div', { className: 'field' }, [
                el('label', { for: 'mt-total', text: 'Tổng số ý' }),
                el('input', {
                  className: 'input',
                  type: 'number',
                  id: 'mt-total',
                  min: '1',
                  value: String(ui.miniTestTotal),
                  onInput: function (e) { ui.miniTestTotal = Math.max(1, parseInt(e.target.value, 10) || 1); }
                })
              ])
            ]),
            el('div', { className: 'field' }, [
              el('label', { for: 'mt-verify', text: 'Trạng thái xác minh' }),
              el('select', {
                className: 'select',
                id: 'mt-verify',
                onChange: function (e) { ui.miniTestVerifyStatus = e.target.value; }
              }, [
                el('option', { value: 'verified', selected: ui.miniTestVerifyStatus === 'verified', text: 'Đã đối chiếu / tự tin' }),
                el('option', { value: 'needs_check', selected: ui.miniTestVerifyStatus === 'needs_check', text: 'Cần kiểm tra lại với slide / đáp án' })
              ])
            ]),
            el('button', {
              type: 'button',
              className: 'btn btn-primary',
              text: 'Lưu kết quả Mini test',
              onClick: function () {
                var corr = Math.min(ui.miniTestCorrect, ui.miniTestTotal);
                state.miniTests.unshift({
                  id: genId('mt'),
                  taskId: selEff.id,
                  subject: selEff.type,
                  date: getVietnamNow().dateStr,
                  answer: ui.miniTestAnswer.trim(),
                  correct: corr,
                  total: ui.miniTestTotal,
                  verifyStatus: ui.miniTestVerifyStatus,
                  createdAt: new Date().toISOString()
                });
                ui.miniTestAnswer = '';
                ui.miniTestUnlocked = false;
                ui.miniTestCorrect = 0;
                saveState();
                showToast('Đã lưu kết quả Mini test ' + selEff.id + ' (' + corr + '/' + ui.miniTestTotal + ').');
                render();
              }
            })
          ])
    ]);
    container.appendChild(card);

    if (state.miniTests.length > 0) {
      container.appendChild(el('div', { className: 'section-heading' }, [
        el('h2', { text: 'Lịch sử Mini test' })
      ]));
      container.appendChild(el('div', { className: 'task-list' }, state.miniTests.map(function (mt) {
        return el('article', { className: 'card card-compact' }, [
          el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px;' }, [
            el('span', { className: 'task-id', text: mt.taskId }),
            typeBadge(mt.subject),
            el('span', { className: 'badge badge-neutral mono-num', text: mt.correct + '/' + mt.total }),
            el('span', {
              className: 'badge ' + (mt.verifyStatus === 'verified' ? 'badge-ok' : 'badge-warn'),
              text: mt.verifyStatus === 'verified' ? 'Đã xác minh' : 'Cần kiểm tra lại'
            }),
            el('span', { className: 'section-meta', text: formatDateVN(mt.date) })
          ]),
          el('div', { style: 'font-size:0.87rem;color:var(--text-secondary);white-space:pre-wrap;', text: mt.answer })
        ]);
      })));
    }
  }

  // =========================================================================
  // View 5: Hướng dẫn & Dữ liệu (#/guide)
  // =========================================================================

  function renderGuideView(container) {
    var stats = computeStats(DATA.SCHEDULE, state);

    container.appendChild(el('div', { className: 'page-header' }, [
      el('div', {}, [
        el('h1', { className: 'page-title', text: 'Hướng dẫn, Phân bổ & Dữ liệu' }),
        el('p', { className: 'page-subtitle', text: 'Toàn bộ dữ liệu chỉ lưu trên trình duyệt hiện tại (localStorage: ' + DATA.STORAGE_KEY + ').' })
      ])
    ]));

    // Data Backup / Import / Reset Card
    var pasteArea = el('textarea', {
      className: 'textarea',
      id: 'import-json-paste',
      placeholder: 'Hoặc dán trực tiếp nội dung file JSON sao lưu vào đây...'
    });
    var importErrorBox = el('div', { id: 'import-error-box' });

    function handleImportRaw(rawText) {
      importErrorBox.textContent = '';
      var res = validateImportPayload(rawText);
      if (!res.ok) {
        importErrorBox.appendChild(el('div', { className: 'banner banner-danger', style: 'margin-top:10px;' }, [
          el('div', {}, [
            el('p', { className: 'banner-title', text: 'Không thể nhập JSON — dữ liệu cũ được giữ nguyên' }),
            el('ul', { style: 'margin:6px 0 0;padding-left:18px;font-size:0.84rem;' }, res.errors.map(function (er) {
              return el('li', { text: er });
            }))
          ])
        ]));
        showToast('JSON không hợp lệ. Dữ liệu hiện tại không bị thay đổi.', 'danger');
        return;
      }
      var s = res.summary;
      openConfirmModal(
        'Xác nhận nhập dữ liệu JSON?',
        'File hợp lệ (schemaVersion ' + DATA.SCHEMA_VERSION + '): ' + s.doneDXCount + ' phiên đã đạt (' + s.xp + ' XP), ' + s.errorCount + ' lỗi, ' + s.reviewCardCount + ' thẻ ôn, ' + s.miniTestCount + ' mini test, ' + s.editedCount + ' mục lịch đã chỉnh. Nhập sẽ ghi đè dữ liệu hiện tại trên trình duyệt này.',
        'Nhập & ghi đè',
        function () {
          state = res.data;
          saveState();
          applyThemeAndZen();
          pasteArea.value = '';
          showToast('Đã khôi phục dữ liệu từ file JSON thành công.');
          render();
        },
        false
      );
    }

    var fileInput = el('input', {
      type: 'file',
      accept: '.json,application/json',
      className: 'sr-only',
      id: 'import-json-file',
      onChange: function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          handleImportRaw(String(reader.result || ''));
        };
        reader.onerror = function () {
          showToast('Không đọc được file JSON.', 'danger');
        };
        reader.readAsText(f);
        e.target.value = '';
      }
    });

    container.appendChild(el('section', { className: 'card', style: 'margin-bottom:18px;' }, [
      el('h2', { style: 'margin:0 0 6px;font-size:1.05rem;', text: 'Sao lưu & Khôi phục dữ liệu cục bộ' }),
      el('p', {
        style: 'margin:0 0 14px;font-size:0.87rem;color:var(--text-secondary);',
        text: 'Khóa lưu trữ: ' + DATA.STORAGE_KEY + '. Dữ liệu không gửi lên máy chủ nào và không nằm trong mã nguồn công khai. Hãy xuất JSON định kỳ nếu đổi máy hoặc xóa cache trình duyệt.'
      }),
      el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          onClick: function () {
            var payload = JSON.stringify(state, null, 2);
            var blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
            var url = URL.createObjectURL(blob);
            var a = el('a', { href: url, download: 'onthi-2026-backup-' + getVietnamNow().dateStr + '.json' });
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            showToast('Đã xuất file JSON sao lưu.');
          }
        }, [svgIcon('download'), 'Xuất JSON']),
        el('label', {
          className: 'btn',
          for: 'import-json-file',
          role: 'button',
          tabindex: '0',
          onKeydown: function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInput.click();
            }
          }
        }, [svgIcon('upload'), 'Chọn file JSON']),
        fileInput,
        el('button', {
          type: 'button',
          className: 'btn btn-danger',
          onClick: function () {
            openConfirmModal(
              'Đặt lại toàn bộ dữ liệu?',
              'Mọi trạng thái, ghi chú, chỉnh sửa lịch, sổ lỗi, thẻ ôn và lịch sử mini test trên trình duyệt này sẽ bị xóa về mặc định. Bạn nên Xuất JSON trước.',
              'Đặt lại',
              function () {
                state = createDefaultState();
                saveState();
                applyThemeAndZen();
                showToast('Đã đặt lại dữ liệu về mặc định.');
                render();
              },
              true
            );
          }
        }, [svgIcon('reset'), 'Đặt lại dữ liệu'])
      ]),
      el('div', { className: 'field' }, [
        el('label', { for: 'import-json-paste', text: 'Nhập JSON bằng cách dán nội dung' }),
        pasteArea
      ]),
      el('div', { style: 'margin-top:8px;' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Kiểm tra & Nhập JSON đã dán',
          onClick: function () {
            if (!pasteArea.value.trim()) {
              showToast('Hãy dán nội dung JSON trước.', 'warn');
              return;
            }
            handleImportRaw(pasteArea.value);
          }
        })
      ]),
      importErrorBox
    ]));

    // Allocation Table
    var liveByType = {
      D: { planned: stats.plannedD, focus: stats.focusD },
      X: { planned: stats.plannedX, focus: stats.focusX },
      R: { planned: stats.plannedR, focus: stats.focusR },
      TOTAL: { planned: stats.plannedDX, focus: stats.focusDX }
    };

    container.appendChild(el('div', { className: 'section-heading' }, [
      el('h2', { text: 'Phân bổ thời lượng từ 27/12/2026 đến 07/01/2027' })
    ]));
    container.appendChild(el('div', { className: 'table-wrap', style: 'margin-bottom:12px;' }, [
      el('table', { className: 'data-table' }, [
        el('thead', {}, [
          el('tr', {}, [
            el('th', { text: 'Loại' }),
            el('th', { text: 'Theo lịch gốc' }),
            el('th', { text: 'Dự kiến hiện tại' }),
            el('th', { text: 'Tập trung đo được' }),
            el('th', { text: 'Lý do' })
          ])
        ]),
        el('tbody', {}, DATA.ALLOCATION.rows.map(function (row) {
          var live = liveByType[row.type];
          return el('tr', {}, [
            el('td', { style: 'font-weight:700;white-space:nowrap;', text: row.label }),
            el('td', { className: 'mono-num', style: 'white-space:nowrap;', text: row.durationLabel + ' (' + row.minutes + 'p)' }),
            el('td', { className: 'mono-num', style: 'white-space:nowrap;', text: formatDurationLabel(live.planned) }),
            el('td', { className: 'mono-num', style: 'white-space:nowrap;', text: live.focus + ' phút' }),
            el('td', { text: row.reason })
          ]);
        }))
      ])
    ]));
    container.appendChild(el('div', { className: 'card card-compact', style: 'margin-bottom:20px;font-size:0.86rem;color:var(--text-secondary);' }, [
      el('p', { style: 'margin:0;', text: DATA.ALLOCATION.note })
    ]));

    // Rhythm & KPI Policy
    container.appendChild(el('div', { className: 'two-col', style: 'margin-bottom:20px;' }, [
      el('div', { className: 'card' }, [
        el('h2', { style: 'margin:0 0 10px;font-size:1rem;', text: 'Nhịp sinh hoạt & nguyên tắc học' }),
        el('ul', { className: 'rule-list' }, DATA.RHYTHM_RULES.map(function (r) {
          return el('li', { text: r });
        }))
      ]),
      el('div', { className: 'card' }, [
        el('h2', { style: 'margin:0 0 10px;font-size:1rem;', text: 'Quy tắc KPI & XP' }),
        el('div', { className: 'form-grid' }, DATA.KPI_POLICY.map(function (k) {
          return el('div', { className: 'task-details-box', style: 'margin:0;' }, [
            el('strong', { text: k.level + ': ' }),
            k.detail
          ]);
        }).concat([
          el('div', { className: 'task-details-box', style: 'margin:0;' }, [
            el('strong', { text: 'Hệ thống XP: ' }),
            'Mỗi ID D/X ở trạng thái Đã đạt được 10 XP, mỗi 50 XP lên một cấp (từ cấp 1). Tính lại trực tiếp từ trạng thái để không cộng lặp. Bỏ tích sẽ trừ lại XP. Không dùng XP để dự báo điểm thi.'
          ])
        ]))
      ])
    ]));

    // Delay Playbook + Omitted Items Log
    var todayVn = getVietnamNow().dateStr;
    var remainingR = DATA.SCHEDULE.filter(function (s) {
      return s.type === 'R' && s.date >= todayVn;
    });

    var omDesc = el('input', { className: 'input', type: 'text', id: 'om-desc', placeholder: 'VD: Bỏ biến thể BST khó trong T08' });
    var omMins = el('input', { className: 'input', type: 'number', id: 'om-mins', min: '0', placeholder: 'Số phút thiếu' });
    var omSubj = el('select', { className: 'select', id: 'om-subj' }, [
      el('option', { value: 'D', text: 'D · CTDL&GT' }),
      el('option', { value: 'X', text: 'X · XSTK' })
    ]);

    container.appendChild(el('div', { className: 'card' }, [
      el('h2', { style: 'margin:0 0 10px;font-size:1rem;', text: 'Cách xử lý khi trễ tiến độ' }),
      el('div', { className: 'form-grid', style: 'margin-bottom:14px;' }, DATA.DELAY_PLAYBOOK.map(function (d) {
        return el('div', { className: 'task-details-box', style: 'margin:0;' }, [
          el('strong', { text: d.title + ': ' }),
          d.detail
        ]);
      })),
      el('p', {
        style: 'margin:0 0 12px;font-size:0.84rem;color:var(--text-muted);',
        text: 'Các khung dự phòng R còn lại: ' + (remainingR.length ? remainingR.map(function (r) { return r.id + ' (' + formatDateShort(r.date) + ' ' + r.timeLabel + ')'; }).join(', ') : 'Không còn')
      }),
      el('h3', { style: 'margin:0 0 8px;font-size:0.92rem;', text: 'Nhật ký phần bỏ & số phút thiếu' }),
      el('form', {
        className: 'form-grid',
        style: 'margin-bottom:12px;',
        onSubmit: function (e) {
          e.preventDefault();
          var text = omDesc.value.trim();
          var mins = parseInt(omMins.value, 10) || 0;
          if (!text) {
            showToast('Hãy mô tả phần bỏ trước khi lưu.', 'warn');
            return;
          }
          state.omittedLogs.unshift({
            id: genId('om'),
            date: getVietnamNow().dateStr,
            subject: omSubj.value,
            description: text,
            missingMinutes: Math.max(0, mins)
          });
          saveState();
          render();
        }
      }, [
        el('div', { className: 'form-grid form-grid-2' }, [
          el('div', { className: 'field' }, [el('label', { for: 'om-subj', text: 'Môn' }), omSubj]),
          el('div', { className: 'field' }, [el('label', { for: 'om-mins', text: 'Số phút thiếu' }), omMins])
        ]),
        el('div', { className: 'field' }, [el('label', { for: 'om-desc', text: 'Phần tạm bỏ / thay thế' }), omDesc]),
        el('div', {}, [el('button', { type: 'submit', className: 'btn btn-sm btn-primary', text: 'Ghi nhật ký phần bỏ' })])
      ]),
      state.omittedLogs.length > 0 ? el('div', { className: 'task-list' }, state.omittedLogs.map(function (om) {
        return el('div', { className: 'task-details-box', style: 'margin:0;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;' }, [
          el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;' }, [
            typeBadge(om.subject),
            el('span', { className: 'mono-num badge badge-warn', text: om.missingMinutes + ' phút thiếu' }),
            el('span', { text: om.description + ' (' + formatDateVN(om.date) + ')' })
          ]),
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-ghost',
            text: 'Xóa',
            onClick: function () {
              state.omittedLogs = state.omittedLogs.filter(function (x) { return x.id !== om.id; });
              saveState();
              render();
            }
          })
        ]);
      })) : null
    ]));
  }

  // =========================================================================
  // Router & Main Render Loop
  // =========================================================================

  function parseRoute() {
    var h = window.location.hash || '#/today';
    var cleaned = h.replace(/^#\/?/, '').split('?')[0].toLowerCase();
    if (cleaned === 'schedule' || cleaned === 'timer' || cleaned === 'errors' || cleaned === 'guide' || cleaned === 'today') {
      return cleaned;
    }
    return 'today';
  }

  function navigate(hash) {
    if (window.location.hash === hash) {
      render();
    } else {
      window.location.hash = hash;
    }
  }

  function updateActiveNav() {
    var links = document.querySelectorAll('[data-route]');
    for (var i = 0; i < links.length; i++) {
      var match = links[i].getAttribute('data-route') === currentRoute;
      links[i].classList.toggle('active', match);
      if (match) links[i].setAttribute('aria-current', 'page');
      else links[i].removeAttribute('aria-current');
    }
  }

  function render() {
    currentRoute = parseRoute();
    applyThemeAndZen();
    updateActiveNav();
    updateTopbarMeta();

    var appRoot = document.getElementById('app-root');
    if (!appRoot) return;
    appRoot.textContent = '';

    var wrap = el('div', { className: 'view-enter' });
    if (currentRoute === 'today') renderTodayView(wrap);
    else if (currentRoute === 'schedule') renderScheduleView(wrap);
    else if (currentRoute === 'timer') renderTimerView(wrap);
    else if (currentRoute === 'errors') renderErrorsView(wrap);
    else renderGuideView(wrap);

    appRoot.appendChild(wrap);
  }

  function startCountdownLoop() {
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(function () {
      var node = document.getElementById('live-countdown-val');
      if (!node) return;
      var vn = getVietnamNow();
      var nextUp = getNextUpcomingSession();
      node.textContent = nextUp ? formatCountdown(nextUp.epoch, vn.epochMs) : 'Hoàn tất lịch';
    }, 1000);
  }

  function bindGlobalEvents() {
    window.addEventListener('hashchange', render);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var modalRoot = document.getElementById('modal-root');
        if (modalRoot && modalRoot.classList.contains('open')) {
          closeModal();
        }
      }
    });

    var themeBtn = document.getElementById('btn-theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        saveState();
        applyThemeAndZen();
      });
    }

    var zenBtn = document.getElementById('btn-zen-toggle');
    if (zenBtn) {
      zenBtn.addEventListener('click', function () {
        state.zenMode = !state.zenMode;
        saveState();
        applyThemeAndZen();
        showToast(state.zenMode ? 'Đã bật chế độ Tập trung (giảm nhiễu).' : 'Đã tắt chế độ Tập trung.');
      });
    }

    var timerPill = document.getElementById('topbar-timer-pill');
    if (timerPill) {
      timerPill.addEventListener('click', function () {
        navigate('#/timer');
      });
    }
  }

  // Expose minimal read-only inspection API for tests
  root.__ONTHI_APP__ = {
    getState: function () { return state; },
    logic: LOGIC_API,
    navigate: navigate
  };

  function init() {
    bindGlobalEvents();
    startTimerLoop();
    startCountdownLoop();
    if (!window.location.hash) {
      window.location.replace('#/today');
    }
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
