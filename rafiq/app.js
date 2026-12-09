/* رفيق المسلم — المرحلة الأولى */
(function () {
    'use strict';

    var STORE_KEY = 'rafiq.v1';
    var CITIES = [
        { name: 'القاهرة', lat: 30.0444, lon: 31.2357, method: 'egypt' },
        { name: 'الجيزة', lat: 30.0131, lon: 31.2089, method: 'egypt' },
        { name: 'الإسكندرية', lat: 31.2001, lon: 29.9187, method: 'egypt' },
        { name: 'المنصورة', lat: 31.0409, lon: 31.3785, method: 'egypt' },
        { name: 'أسيوط', lat: 27.1809, lon: 31.1837, method: 'egypt' },
        { name: 'مكة المكرمة', lat: 21.4225, lon: 39.8262, method: 'ummalqura' },
        { name: 'المدينة المنورة', lat: 24.5247, lon: 39.5692, method: 'ummalqura' },
        { name: 'الرياض', lat: 24.7136, lon: 46.6753, method: 'ummalqura' },
        { name: 'جدة', lat: 21.4858, lon: 39.1925, method: 'ummalqura' },
        { name: 'دبي', lat: 25.2048, lon: 55.2708, method: 'dubai' },
        { name: 'الدوحة', lat: 25.2854, lon: 51.5310, method: 'umm' },
        { name: 'الكويت', lat: 29.3759, lon: 47.9774, method: 'umm' },
        { name: 'عمّان', lat: 31.9539, lon: 35.9106, method: 'mwl' },
        { name: 'بيروت', lat: 33.8938, lon: 35.5018, method: 'mwl' },
        { name: 'بغداد', lat: 33.3152, lon: 44.3661, method: 'karachi' },
        { name: 'الخرطوم', lat: 15.5007, lon: 32.5599, method: 'egypt' },
        { name: 'الدار البيضاء', lat: 33.5731, lon: -7.5898, method: 'mwl' },
        { name: 'تونس', lat: 36.8065, lon: 10.1815, method: 'mwl' },
        { name: 'الجزائر', lat: 36.7538, lon: 3.0588, method: 'mwl' },
        { name: 'إستانبول', lat: 41.0082, lon: 28.9784, method: 'mwl' }
    ];
    var METHODS = {
        egypt: { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
        mwl: { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
        ummalqura: { name: 'أم القرى', fajr: 18.5, isha: null, ishaMinutes: 90 },
        karachi: { name: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
        isna: { name: 'الجمعية الإسلامية لأمريكا الشمالية', fajr: 15, isha: 15 },
        dubai: { name: 'دبي', fajr: 18.2, isha: 18.2 }
    };
    var PRAYERS = [
        { key: 'fajr', name: 'الفجر' },
        { key: 'sunrise', name: 'الشروق' },
        { key: 'dhuhr', name: 'الظهر' },
        { key: 'asr', name: 'العصر' },
        { key: 'maghrib', name: 'المغرب' },
        { key: 'isha', name: 'العشاء' }
    ];
    var ADHAN_MODES = [
        { key: 'full', name: 'أذان كامل' },
        { key: 'brief', name: 'تنبيه قصير' },
        { key: 'silent', name: 'إشعار صامت' },
        { key: 'off', name: 'إيقاف' }
    ];

    function defaults() {
        return {
            name: '',
            theme: 'dark',
            scale: 'md',
            motion: 'full',
            city: 0,
            method: 'egypt',
            asr: 'standard',
            numerals: 'west',
            duaSeen: false,
            adhan: { fajr: 'full', dhuhr: 'full', asr: 'full', maghrib: 'full', isha: 'full' },
            preAlert: 0,
            tasks: {},
            adhkarPos: {},
            tasbeeh: { idx: 0, count: 0 },
            quranPos: { surah: 1, ayah: 1 },
            quranFont: 'md',
            bookmarks: [],
            samiMsgs: [],
            customTasks: [],
            duaDate: '',
            books: [],
            readPos: {},
            notes: [],
            readerFont: 'md'
        };
    }

    var state = load();
    function load() {
        try {
            var raw = localStorage.getItem(STORE_KEY);
            if (!raw) return defaults();
            var parsed = JSON.parse(raw);
            var base = defaults();
            Object.keys(base).forEach(function (k) {
                if (parsed[k] === undefined) parsed[k] = base[k];
            });
            return parsed;
        } catch (e) { return defaults(); }
    }
    function save() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    }

    /* ————— الأرقام والتواريخ ————— */
    var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
    function num(value) {
        var s = String(value);
        if (state.numerals !== 'arabic') return s;
        return s.replace(/[0-9]/g, function (d) { return AR_DIGITS[Number(d)]; });
    }
    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    function hijriDate(date) {
        try {
            var fmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
                day: 'numeric', month: 'long', year: 'numeric'
            });
            return fmt.format(date);
        } catch (e) { return ''; }
    }
    function gregorianDate(date) {
        var days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        var months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        return days[date.getDay()] + ' ' + num(date.getDate()) + ' ' + months[date.getMonth()] + ' ' + num(date.getFullYear());
    }

    /* ————— حساب المواقيت ————— */
    var DEG = Math.PI / 180;
    function julianDay(y, m, d) {
        if (m <= 2) { y -= 1; m += 12; }
        var A = Math.floor(y / 100);
        var B = 2 - A + Math.floor(A / 4);
        return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
    }
    function sunPosition(date) {
        var jd = julianDay(date.getFullYear(), date.getMonth() + 1, date.getDate()) + 0.5 - date.getTimezoneOffset() / 1440;
        var d = jd - 2451545.0;
        var g = (357.529 + 0.98560028 * d) * DEG;
        var q = 280.459 + 0.98564736 * d;
        var L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * DEG;
        var e = (23.439 - 0.00000036 * d) * DEG;
        var RA = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / DEG;
        var decl = Math.asin(Math.sin(e) * Math.sin(L)) / DEG;
        var eqt = q / 15 - RA / 15;
        eqt = ((eqt + 12) % 24 + 24) % 24 - 12;
        return { decl: decl, eqt: eqt };
    }
    function timeForAngle(lat, decl, angle) {
        var cosH = (-Math.sin(angle * DEG) - Math.sin(lat * DEG) * Math.sin(decl * DEG)) /
            (Math.cos(lat * DEG) * Math.cos(decl * DEG));
        if (cosH > 1 || cosH < -1) return null;
        return Math.acos(cosH) / DEG / 15;
    }
    function asrTime(lat, decl, factor) {
        var angle = -Math.atan(1 / (factor + Math.tan(Math.abs(lat - decl) * DEG))) / DEG;
        return timeForAngle(lat, decl, angle);
    }
    function computeTimes(date, city, methodKey, asrMode) {
        var method = METHODS[methodKey] || METHODS.egypt;
        var pos = sunPosition(date);
        var tz = -date.getTimezoneOffset() / 60;
        var dhuhr = 12 + tz - city.lon / 15 - pos.eqt;
        var out = { dhuhr: dhuhr };
        var sunriseH = timeForAngle(city.lat, pos.decl, 0.833);
        out.sunrise = sunriseH === null ? null : dhuhr - sunriseH;
        out.maghrib = sunriseH === null ? null : dhuhr + sunriseH;
        var fajrH = timeForAngle(city.lat, pos.decl, method.fajr);
        out.fajr = fajrH === null ? null : dhuhr - fajrH;
        if (method.isha !== null) {
            var ishaH = timeForAngle(city.lat, pos.decl, method.isha);
            out.isha = ishaH === null ? null : dhuhr + ishaH;
        } else {
            out.isha = out.maghrib === null ? null : out.maghrib + (method.ishaMinutes || 90) / 60;
        }
        var asrH = asrTime(city.lat, pos.decl, asrMode === 'hanafi' ? 2 : 1);
        out.asr = asrH === null ? null : dhuhr + asrH;
        return out;
    }
    function toDate(date, hours) {
        if (hours === null || hours === undefined) return null;
        var d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        d.setTime(d.getTime() + Math.round(hours * 3600) * 1000);
        return d;
    }
    function fmtTime(d) {
        if (!d) return '—';
        var h = d.getHours();
        var m = d.getMinutes();
        var suffix = h < 12 ? 'ص' : 'م';
        var h12 = h % 12; if (h12 === 0) h12 = 12;
        return num(h12) + ':' + num(pad(m)) + ' ' + suffix;
    }
    function currentCity() {
        return CITIES[state.city] || CITIES[0];
    }
    function dayTimes(date) {
        var city = currentCity();
        var raw = computeTimes(date, city, state.method, state.asr);
        var out = {};
        Object.keys(raw).forEach(function (k) { out[k] = toDate(date, raw[k]); });
        return out;
    }
    /* ————— تصدير المواقيت إلى تقويم الهاتف ————— */
    var ICS_DAYS = 30;
    function icsEsc(s) {
        return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    }
    function icsStamp(d) {
        function p(n) { return (n < 10 ? '0' : '') + n; }
        return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + 'T' +
            p(d.getUTCHours()) + p(d.getUTCMinutes()) + '00Z';
    }
    function icsFold(line) {
        var out = [], cur = '', bytes = 0;
        for (var i = 0; i < line.length; i++) {
            var ch = line.charAt(i), code = line.charCodeAt(i), b;
            if (code < 0x80) b = 1;
            else if (code < 0x800) b = 2;
            else if (code < 0xd800 || code > 0xdfff) b = 3;
            else { b = 4; i++; ch += line.charAt(i); }
            if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ' '; bytes = 1; }
            cur += ch; bytes += b;
        }
        out.push(cur);
        return out.join('\r\n');
    }
    function buildPrayerICS(days) {
        var city = currentCity();
        var order = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
        var now = new Date();
        var stamp = icsStamp(now);
        var tz = 'Africa/Cairo';
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) { }
        var L = [
            'BEGIN:VCALENDAR', 'VERSION:2.0',
            'PRODID:-//RAFIQ AL MUSLIM//prayer times//AR',
            'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
            'X-WR-CALNAME:' + icsEsc('رفيق المسلم — مواقيت الصلاة'),
            'X-WR-TIMEZONE:' + tz
        ];
        var count = 0;
        for (var i = 0; i < days; i++) {
            var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
            var times = dayTimes(day);
            for (var j = 0; j < order.length; j++) {
                var key = order[j];
                if (state.adhan[key] === 'off') continue;
                var t = times[key];
                if (!t) continue;
                var end = new Date(t.getTime() + 15 * 60000);
                L.push('BEGIN:VEVENT');
                L.push('UID:rafiq-' + key + '-' + icsStamp(t) + '@rafiq-almuslim');
                L.push('DTSTAMP:' + stamp);
                L.push('DTSTART:' + icsStamp(t));
                L.push('DTEND:' + icsStamp(end));
                L.push('SUMMARY:' + icsEsc(nameOf(key)));
                L.push('CATEGORIES:' + icsEsc('رفيق المسلم'));
                L.push('DESCRIPTION:' + icsEsc(city.name + ' · ' + METHODS[state.method].name));
                L.push('BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(nameOf(key)), 'END:VALARM');
                L.push('END:VEVENT');
                count++;
            }
        }
        L.push('END:VCALENDAR');
        return { text: L.map(icsFold).join('\r\n') + '\r\n', count: count };
    }
    function downloadICS() {
        var built = buildPrayerICS(ICS_DAYS);
        var blob = new Blob([built.text], { type: 'text/calendar;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'rafiq-prayer-times-' + ICS_DAYS + 'd.ics';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        return built.count;
    }

    function nextPrayer(now) {
        var today = dayTimes(now);
        var order = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
        for (var i = 0; i < order.length; i++) {
            var t = today[order[i]];
            if (t && t > now) return { key: order[i], time: t, tomorrow: false };
        }
        var tomorrow = new Date(now.getTime() + 86400000);
        var t2 = dayTimes(tomorrow);
        return { key: 'fajr', time: t2.fajr, tomorrow: true };
    }
    function nameOf(key) {
        for (var i = 0; i < PRAYERS.length; i++) if (PRAYERS[i].key === key) return PRAYERS[i].name;
        return key;
    }

    /* ————— التذكيرات داخل التطبيق ————— */
    var fired = {};
    function checkAlerts() {
        var now = new Date();
        var times = dayTimes(now);
        ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(function (key) {
            var t = times[key];
            if (!t) return;
            var diff = now - t;
            if (diff >= 0 && diff < 60000) {
                var stamp = key + t.toDateString();
                if (fired[stamp]) return;
                fired[stamp] = true;
                var mode = state.adhan[key] || 'full';
                if (mode === 'off') return;
                if (mode === 'full' || mode === 'brief') beep(mode === 'full' ? 3 : 1);
                notify('حان وقت صلاة ' + nameOf(key), greetingName() + '، حان وقت صلاة ' + nameOf(key) + '.');
            }
        });
    }
    function greetingName() {
        return state.name ? state.name : '';
    }
    function notify(title, body) {
        try {
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification(title, { body: body, icon: 'icons/icon-192.png', dir: 'rtl', lang: 'ar' });
            }
        } catch (e) {}
    }
    var audioCtx = null;
    function beep(times) {
        try {
            if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            for (var i = 0; i < times; i++) {
                var osc = audioCtx.createOscillator();
                var gain = audioCtx.createGain();
                osc.type = 'sine';
                osc.frequency.value = 660;
                gain.gain.value = 0.0001;
                osc.connect(gain); gain.connect(audioCtx.destination);
                var start = audioCtx.currentTime + i * 0.9;
                gain.gain.exponentialRampToValueAtTime(0.18, start + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
                osc.start(start); osc.stop(start + 0.75);
            }
        } catch (e) {}
    }


    var ICONS = {
        home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
        quran: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M19 18v3"/><path d="M9 7.5h6"/>',
        adhkar: '<path d="M12 3.5l2.1 6.1 6.4 2.4-6.4 2.4L12 20.5l-2.1-6.1L3.5 12l6.4-2.4z"/>',
        library: '<path d="M4 6.5h16"/><path d="M4 12h16"/><path d="M4 17.5h11"/>',
        account: '<circle cx="12" cy="8" r="3.4"/><path d="M5.2 20c1.2-3.5 3.7-5 6.8-5s5.6 1.5 6.8 5"/>',
        prayer: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3 2"/>',
        tasbeeh: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="2.4"/>',
        dua: '<path d="M12 20s-7-4.3-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.7 12 20 12 20z"/>',
        sami: '<path d="M4.5 6.5h15v9h-9l-4 3v-3h-2z"/><path d="M8.5 11h7"/>',
        path: '<path d="M5 18.5 9.5 14 13 17l6-8.5"/><path d="M15.5 8.5H19V12"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M4.9 7.8l1.9 1.1M17.2 15.1l1.9 1.1M4.9 16.2l1.9-1.1M17.2 8.9l1.9-1.1"/>'
    };
    function ico(name) {
        return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
    }

    /* ————— أدوات العرض ————— */
    function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function el(html) {
        var d = document.createElement('div');
        d.innerHTML = html.trim();
        return d.firstElementChild;
    }
    function todayKey() {
        var d = new Date();
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }

    function allTasks() {
        var custom = (state.customTasks || []).filter(function (t) { return t.on !== false; });
        return TASKS.concat(custom.map(function (t) { return { id: t.id, name: t.name, go: '', custom: true, target: t.target }; }));
    }
    var TASKS = [
        { id: 'morning', name: 'أذكار الصباح', go: '#/adhkar/morning' },
        { id: 'wird', name: 'ورد القرآن', go: '#/quran' },
        { id: 'evening', name: 'أذكار المساء', go: '#/adhkar/evening' },
        { id: 'sleep', name: 'أذكار النوم', go: '#/adhkar/sleep' }
    ];

    /* ————— الشاشات ————— */
    var view, ticker;

    function renderHome() {
        var now = new Date();
        var times = dayTimes(now);
        var next = nextPrayer(now);
        var left = next.time ? Math.max(0, Math.round((next.time - now) / 60000)) : 0;
        var h = Math.floor(left / 60), m = left % 60;
        var leftText = h > 0 ? 'بعد ' + num(h) + ' ساعة و' + num(m) + ' دقيقة' : 'بعد ' + num(m) + ' دقيقة';
        var greet = state.name ? 'السلام عليكم، ' + esc(state.name) : 'السلام عليكم';

        var rows = PRAYERS.map(function (p) {
            var t = times[p.key];
            var isNext = next.key === p.key && !next.tomorrow;
            var mode = state.adhan[p.key];
            var stateText = p.key === 'sunrise' ? 'معلومة' : (ADHAN_MODES.filter(function (x) { return x.key === mode; })[0] || {}).name;
            return '<div class="time-row' + (isNext ? ' active' : '') + '">' +
                '<span class="tname">' + p.name + '</span>' +
                '<span><span class="tval">' + fmtTime(t) + '</span><span class="state">' + (p.key === 'sunrise' ? 'معلومة' : esc(stateText || '')) + '</span></span>' +
                '</div>';
        }).join('');

        var done = state.tasks[todayKey()] || {};
        var taskHtml = allTasks().map(function (t) {
            var isDone = !!done[t.id];
            return '<div class="task' + (isDone ? ' done' : '') + '" data-task="' + t.id + '">' +
                '<button class="check" aria-label="' + (isDone ? 'إلغاء الإنجاز' : 'تم') + '">✓</button>' +
                '<span class="tname">' + t.name + '</span>' +
                (t.go ? '<button class="btn ghost small" data-go="' + t.go + '">افتح</button>' : '<span class="tiny">شخصية</span>') +
                '</div>';
        }).join('');

        view.innerHTML =
            '<div class="topbar"><div class="brand"><span class="brand-mark">رفيق المسلم</span><span class="brand-tag">رفيقك في طريق الطاعة</span></div>' +
            '<button class="iconbtn" data-go="#/settings" aria-label="الإعدادات">' + ico('settings') + '</button></div>' +
            '<div class="fade-in">' +
            '<p class="note" style="margin-bottom:2px">' + greet + '</p>' +
            '<p class="tiny" style="margin-bottom:14px">' + hijriDate(now) + ' · ' + gregorianDate(now) + '</p>' +
            '<div class="card gold next-prayer">' +
            '<span class="label">الصلاة القادمة</span>' +
            '<span class="name">' + nameOf(next.key) + (next.tomorrow ? ' · غداً' : '') + '</span>' +
            '<span class="time">' + fmtTime(next.time) + '</span>' +
            '<span class="left">' + leftText + '</span>' +
            '</div>' +
            '<div class="card"><div class="times">' + rows + '</div></div>' +
            '<p class="tiny" style="margin:10px 2px 0">' + esc(currentCity().name) + ' · ' + esc(METHODS[state.method].name) + ' · ' + (state.asr === 'hanafi' ? 'العصر: حنفي' : 'العصر: قياسي') + '</p>' +
            '<h2 class="section"><span>مهام اليوم</span><button class="linkish tiny" data-go="#/tasks" style="color:var(--gold)">إدارة</button></h2>' +
            '<div class="card"><div class="tasks">' + taskHtml + '</div></div>' +
            '<h2 class="section">اختصارات</h2>' +
            '<div class="shortcuts">' +
            '<button class="shortcut" data-go="#/quran"><span class="ico">' + ico('quran') + '</span>القرآن</button>' +
            '<button class="shortcut" data-go="#/tasbeeh"><span class="ico">' + ico('tasbeeh') + '</span>المسبحة</button>' +
            '<button class="shortcut" data-go="#/adhkar"><span class="ico">' + ico('adhkar') + '</span>الأذكار</button>' +
            '<button class="shortcut" data-go="#/prayer"><span class="ico">' + ico('prayer') + '</span>الصلاة</button>' +
            '<button class="shortcut" data-go="#/library"><span class="ico">' + ico('library') + '</span>المكتبة</button>' +
            '<button class="shortcut" data-go="#/dua"><span class="ico">' + ico('dua') + '</span>الدعاء</button>' +
            '<button class="shortcut" data-go="#/sami"><span class="ico">' + ico('sami') + '</span>سامي</button>' +
            '<button class="shortcut" data-go="#/path"><span class="ico">' + ico('path') + '</span>المسار</button>' +
            '</div>' +
            '</div>';
    }

    function renderPrayer() {
        var now = new Date();
        var times = dayTimes(now);
        var city = currentCity();
        var cityOptions = CITIES.map(function (c, i) {
            return '<option value="' + i + '"' + (i === state.city ? ' selected' : '') + '>' + esc(c.name) + '</option>';
        }).join('');
        var methodOptions = Object.keys(METHODS).map(function (k) {
            return '<option value="' + k + '"' + (k === state.method ? ' selected' : '') + '>' + esc(METHODS[k].name) + '</option>';
        }).join('');
        var rows = PRAYERS.map(function (p) {
            return '<div class="time-row"><span class="tname">' + p.name + '</span><span class="tval">' + fmtTime(times[p.key]) + '</span></div>';
        }).join('');
        var adhanRows = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(function (key) {
            var options = ADHAN_MODES.map(function (m) {
                return '<option value="' + m.key + '"' + (state.adhan[key] === m.key ? ' selected' : '') + '>' + m.name + '</option>';
            }).join('');
            return '<div style="margin-bottom:12px"><label class="tiny" for="ad-' + key + '">' + nameOf(key) + '</label>' +
                '<select id="ad-' + key + '" data-adhan="' + key + '">' + options + '</select></div>';
        }).join('');

        view.innerHTML =
            '<div class="topbar"><h1>الصلاة</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' +
            '<div class="card"><div class="times">' + rows + '</div>' +
            '<p class="tiny" style="margin:10px 0 0">' + esc(city.name) + ' · ' + esc(METHODS[state.method].name) + '</p></div>' +
            '<h2 class="section">الموقع وطريقة الحساب</h2>' +
            '<div class="card">' +
            '<label class="tiny" for="city">المدينة</label><select id="city">' + cityOptions + '</select>' +
            '<div style="height:12px"></div>' +
            '<label class="tiny" for="method">طريقة الحساب</label><select id="method">' + methodOptions + '</select>' +
            '<div style="height:12px"></div>' +
            '<label class="tiny" for="asr">حساب العصر</label><select id="asr">' +
            '<option value="standard"' + (state.asr === 'standard' ? ' selected' : '') + '>الجمهور (قياسي)</option>' +
            '<option value="hanafi"' + (state.asr === 'hanafi' ? ' selected' : '') + '>الحنفي</option>' +
            '</select></div>' +
            '<h2 class="section">الأذان والتنبيه</h2>' +
            '<div class="card">' + adhanRows +
            '<label class="tiny" for="pre">تنبيه قبل الصلاة (دقائق)</label>' +
            '<select id="pre">' + [0, 5, 10, 15, 20, 30].map(function (v) {
                return '<option value="' + v + '"' + (Number(state.preAlert) === v ? ' selected' : '') + '>' + (v === 0 ? 'بلا تنبيه مسبق' : num(v) + ' دقيقة') + '</option>';
            }).join('') + '</select>' +
            '<div style="height:14px"></div>' +
            '<button class="btn secondary" id="test-sound">تجربة التنبيه على هذا الجهاز</button>' +
            '<div class="banner">الأذان الكامل يحتاج ملفاً صوتياً مرخصاً، ويُضاف في المرحلة ٣. الآن يُشغّل التنبيه نغمة اختبار. ويعمل التنبيه والتذكير داخل التطبيق أثناء فتحه؛ والعمل والتطبيق مغلق يحتاج نسخة أصلية أو إشعارات نظام.</div>' +
            '</div>' +
            '<h2 class="section">تنبيه المواقيت على هاتفك</h2>' +
            '<div class="card">' +
            '<button class="btn secondary" id="export-ics">أضف ' + num(ICS_DAYS) + ' يوماً إلى تقويم هاتفك</button>' +
            '<p class="tiny" style="margin:8px 0 0">تنبيه من تقويم الهاتف عند دقيقة الصلاة، وليس صوت أذان. يغطي ' + num(ICS_DAYS) + ' يوماً، فكرّر التصدير بعدها. الاستيراد مرة واحدة: أنشئ تقويماً باسم «رفيق المسلم» واستورد الملف فيه، فتحذفه أو تخفيه بضغطة.</p>' +
            '<p class="tiny" id="ics-done" hidden style="margin:6px 0 0"></p>' +
            '</div>' +
            '</div>';

        document.getElementById('city').addEventListener('change', function (e) {
            state.city = Number(e.target.value); save(); renderPrayer();
        });
        document.getElementById('method').addEventListener('change', function (e) {
            state.method = e.target.value; save(); renderPrayer();
        });
        document.getElementById('asr').addEventListener('change', function (e) {
            state.asr = e.target.value; save(); renderPrayer();
        });
        document.getElementById('pre').addEventListener('change', function (e) {
            state.preAlert = Number(e.target.value); save();
        });
        Array.prototype.forEach.call(view.querySelectorAll('[data-adhan]'), function (sel) {
            sel.addEventListener('change', function (e) {
                state.adhan[e.target.getAttribute('data-adhan')] = e.target.value; save();
            });
        });
        document.getElementById('test-sound').addEventListener('click', function () {
            if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
            beep(2);
            notify('تجربة التنبيه', 'هكذا يصل تنبيه الصلاة على هذا الجهاز.');
        });
        document.getElementById('export-ics').addEventListener('click', function () {
            var n = downloadICS();
            var d = document.getElementById('ics-done');
            if (d) { d.hidden = false; d.textContent = 'جاهز: ' + num(n) + ' تنبيهاً في ملف واحد. افتح الملف واستورده في تقويم «رفيق المسلم».'; }
        });
    }

    function renderAdhkar() {
        var cards = window.ADHKAR.map(function (cat) {
            var pos = state.adhkarPos[cat.id] || 0;
            var pct = Math.round((pos / cat.items.length) * 100);
            return '<div class="card" data-go="#/adhkar/' + cat.id + '" style="cursor:pointer">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">' +
                '<h3>' + cat.name + '</h3><span class="tiny">' + num(cat.items.length) + ' أذكار</span></div>' +
                '<p class="note" style="margin:0 0 8px">' + cat.note + '</p>' +
                '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
                '</div>';
        }).join('');
        view.innerHTML =
            '<div class="topbar"><h1>الأذكار</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' + cards +
            '<div class="banner">النصوص والأعداد من الصحيحين والسنن، والمصدر مذكور مع كل ذكر. أرقام الأحاديث ودرجاتها تحتاج مراجعة شرعية بشرية قبل الإطلاق.</div>' +
            '</div>';
    }

    function renderAdhkarCat(id) {
        var cat = window.ADHKAR.filter(function (c) { return c.id === id; })[0];
        if (!cat) { location.hash = '#/adhkar'; return; }
        var pos = state.adhkarPos[id] || 0;
        if (pos >= cat.items.length) pos = cat.items.length - 1;
        var item = cat.items[pos];
        var counts = state.adhkarCounts || (state.adhkarCounts = {});
        var key = id + ':' + pos;
        var done = counts[key] || 0;
        view.innerHTML =
            '<div class="topbar"><h1>' + cat.name + '</h1><button class="iconbtn" data-go="#/adhkar" aria-label="رجوع">→</button></div>' +
            '<div class="fade-in">' +
            '<p class="tiny" style="margin:0 0 10px">الذكر ' + num(pos + 1) + ' من ' + num(cat.items.length) + '</p>' +
            '<div class="progress"><i style="width:' + Math.round(((pos + 1) / cat.items.length) * 100) + '%"></i></div>' +
            '<div class="card">' +
            '<p class="dhikr-text">' + esc(item.t) + '</p>' +
            '<div class="dhikr-foot">' +
            '<span class="badge">' + num(done) + ' من ' + num(item.c) + '</span>' +
            '<span class="source">' + esc(item.s) + '</span>' +
            '</div>' +
            '</div>' +
            '<div style="display:flex;gap:10px;margin-top:12px">' +
            '<button class="btn" id="count-btn">عدّ ذكر</button>' +
            '</div>' +
            '<div style="display:flex;gap:10px;margin-top:10px">' +
            '<button class="btn secondary" id="prev"' + (pos === 0 ? ' disabled' : '') + '>السابق</button>' +
            '<button class="btn secondary" id="next">' + (pos === cat.items.length - 1 ? 'إتمام المجموعة' : 'التالي') + '</button>' +
            '</div>' +
            '</div>';

        document.getElementById('count-btn').addEventListener('click', function () {
            counts[key] = Math.min(item.c, (counts[key] || 0) + 1);
            if (navigator.vibrate) navigator.vibrate(12);
            save(); renderAdhkarCat(id);
        });
        var prev = document.getElementById('prev');
        if (prev) prev.addEventListener('click', function () {
            state.adhkarPos[id] = Math.max(0, pos - 1); save(); renderAdhkarCat(id);
        });
        document.getElementById('next').addEventListener('click', function () {
            if (pos === cat.items.length - 1) {
                state.adhkarPos[id] = 0; save();
                location.hash = '#/adhkar';
            } else {
                state.adhkarPos[id] = pos + 1; save(); renderAdhkarCat(id);
            }
        });
    }

    function renderTasbeeh() {
        var presets = window.TASBEEH_PRESETS;
        var idx = state.tasbeeh.idx || 0;
        var preset = presets[idx] || presets[0];
        view.innerHTML =
            '<div class="topbar"><h1>المسبحة</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="counter-screen fade-in">' +
            '<p class="counter-dhikr">' + esc(preset.t) + '</p>' +
            '<button class="counter" id="tap"><b>' + num(state.tasbeeh.count) + '</b><span>من ' + num(preset.g) + '</span></button>' +
            '<div class="seg" id="presets">' + presets.map(function (p, i) {
                return '<button data-i="' + i + '" aria-pressed="' + (i === idx) + '">' + esc(p.t.split(' ').slice(0, 3).join(' ')) + '</button>';
            }).join('') + '</div>' +
            '<div style="display:flex;gap:10px;width:100%">' +
            '<button class="btn secondary" id="reset">إعادة الضبط</button>' +
            '<button class="btn" id="plus">+١ يدوياً</button>' +
            '</div>' +
            '<p class="tiny">يُحفظ العدد على هذا الجهاز. لا ترتيب ولا مقارنة مع أحد.</p>' +
            '</div>';

        var counter = document.getElementById('tap');
        function bump(delta) {
            state.tasbeeh.count = Math.max(0, (state.tasbeeh.count || 0) + delta);
            if (navigator.vibrate) navigator.vibrate(delta > 0 ? 10 : 20);
            save();
            counter.querySelector('b').textContent = num(state.tasbeeh.count);
            counter.classList.remove('bump');
            void counter.offsetWidth;
            counter.classList.add('bump');
        }
        counter.addEventListener('click', function () { bump(1); });
        document.getElementById('plus').addEventListener('click', function () { bump(1); });
        document.getElementById('reset').addEventListener('click', function () {
            if (confirm('إعادة الضبط إلى صفر؟')) { state.tasbeeh.count = 0; save(); renderTasbeeh(); }
        });
        document.getElementById('presets').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-i]');
            if (!b) return;
            state.tasbeeh.idx = Number(b.getAttribute('data-i'));
            state.tasbeeh.count = 0; save(); renderTasbeeh();
        });
    }

    var JUZ = [[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],
        [9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],
        [29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];

    function quranTabs(active) {
        var tabs = [['', 'السور'], ['juz', 'الأجزاء'], ['marks', 'علاماتي']];
        return '<div class="seg">' + tabs.map(function (t) {
            return '<button data-go="#/quran' + (t[0] ? '/' + t[0] : '') + '" aria-pressed="' + (active === t[0]) + '">' + t[1] + '</button>';
        }).join('') + '</div>';
    }

    function renderQuran() {
        var list = window.QURAN.map(function (s) {
            return '<button class="list-item" data-go="#/quran/' + s.n + '">' +
                '<span><span class="badge" style="margin-inline-end:8px">' + num(s.n) + '</span>' + esc(s.name) + '</span>' +
                '<span class="val">' + num(s.count) + ' آية</span>' +
                '</button>';
        }).join('');
        var pos = state.quranPos;
        var last = window.QURAN[pos.surah - 1];
        view.innerHTML =
            '<div class="topbar"><h1>القرآن</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' +
            '<div class="card gold" data-go="#/quran/' + pos.surah + '/' + pos.ayah + '" style="cursor:pointer">' +
            '<span class="tiny">أكمل من حيث توقفت</span>' +
            '<h3 style="margin:2px 0">' + esc(last ? last.name : 'الفاتحة') + '</h3>' +
            '<span class="tiny">الآية ' + num(pos.ayah) + '</span>' +
            '</div>' +
            quranTabs('') +
            '<p class="tiny" style="margin:14px 2px 6px">' + num(window.QURAN.length) + ' سورة · النص بالرسم العثماني من مصدر رقمي معتمد</p>' +
            '<div class="card"><div class="list">' + list + '</div></div>' +
            '</div>';
    }

    function renderJuz() {
        var items = JUZ.map(function (jz, i) {
            var s = window.QURAN[jz[0] - 1];
            return '<button class="list-item" data-go="#/quran/' + jz[0] + '/' + jz[1] + '">' +
                '<span><span class="badge" style="margin-inline-end:8px">' + num(i + 1) + '</span>الجزء ' + num(i + 1) + '</span>' +
                '<span class="val">' + esc(s.name) + ' · ' + num(jz[1]) + '</span></button>';
        }).join('');
        view.innerHTML =
            '<div class="topbar"><h1>الأجزاء</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' + quranTabs('juz') +
            '<p class="tiny" style="margin:14px 2px 6px">ثلاثون جزءاً على ترتيب المصحف المدني · يفتح كل جزء عند أول آية فيه</p>' +
            '<div class="card"><div class="list">' + items + '</div></div></div>';
    }

    function renderMarks() {
        var bms = state.bookmarks || [];
        var body;
        if (!bms.length) {
            body = '<div class="empty"><p>لا علامات بعد</p><p class="note">افتح أي سورة واضغط ☆ في الأعلى لحفظ موضعها هنا.</p></div>';
        } else {
            body = '<div class="card"><div class="list">' + bms.map(function (b, i) {
                var s = window.QURAN[b.s - 1];
                return '<div class="list-item" style="cursor:default">' +
                    '<button class="linkish" data-go="#/quran/' + b.s + '/' + b.a + '">' + esc(s ? s.name : '') + ' · الآية ' + num(b.a) + '</button>' +
                    '<button class="iconbtn small" data-unmark="' + i + '" aria-label="إزالة">✕</button></div>';
            }).join('') + '</div></div>';
        }
        view.innerHTML =
            '<div class="topbar"><h1>علاماتي</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' + quranTabs('marks') + '<div style="margin-top:14px">' + body + '</div></div>';
    }

    function renderSurah(n, ayahNo) {
        var surah = window.QURAN[n - 1];
        if (!surah) { location.hash = '#/quran'; return; }
        var perPage = 10;
        var target = Math.max(1, Math.min(Number(ayahNo) || 1, surah.count));
        var pageIndex = Math.floor((target - 1) / perPage);
        var from = pageIndex * perPage + 1;
        var to = Math.min(surah.count, from + perPage - 1);
        var basmala = '', strip1 = '';
        if (n !== 1 && n !== 9 && surah.ayahs[0]) {
            var _w = surah.ayahs[0].t.split(' ');
            if (_w.length > 4 && _w[0].indexOf('بِسْمِ') === 0) {
                basmala = _w.slice(0, 4).join(' ');
                strip1 = _w.slice(4).join(' ');
            }
        }
        var body = surah.ayahs.slice(from - 1, to).map(function (a) {
            var _t = esc((a.n === 1 && strip1) ? strip1 : a.t), _cut = _t.lastIndexOf(' ');
            var _head = _t.slice(0, _cut + 1), _tail = _t.slice(_cut + 1);
            return '<p class="ayah" id="a' + a.n + '">' + _head + '<span class="keep">' + _tail + ' <span class="mark">' + num(a.n) + '</span></span></p>';
        }).join('');
        var prevFrom = Math.max(1, from - perPage);
        var nextFrom = to + 1;
        var marked = (state.bookmarks || []).some(function (b) { return b.s === n && b.a === from; });
        view.innerHTML =
            '<div class="topbar"><h1>' + esc(surah.name) + '</h1>' +
            '<span style="display:flex;gap:8px">' +
            '<button class="iconbtn" id="mark" aria-label="علامة" aria-pressed="' + marked + '">' + (marked ? '★' : '☆') + '</button>' +
            '<button class="iconbtn" data-go="#/quran" aria-label="رجوع">→</button></span></div>' +
            '<div class="fade-in">' +
            '<div class="surah-head"><div class="sname">سورة ' + esc(surah.name) + '</div>' +
            '<div class="smeta">' + surah.type + ' · ' + num(surah.count) + ' آية · الآيات ' + num(from) + '–' + num(to) + '</div></div>' +
            '<div class="reader-tools">' +
            '<button class="tool" data-qf="sm">أ−</button>' +
            '<button class="tool" data-qf="md">أ</button>' +
            '<button class="tool" data-qf="lg">أ+</button>' +
            '<button class="tool" id="tafsir">التفسير</button>' +
            '</div>' +
            (basmala ? '<div class="basmala">' + basmala + '</div>' : '') +
            '<div class="card quran-card" data-qf-size="' + (state.quranFont || 'md') + '">' + body + '</div>' +
            '<div id="tafsir-slot"></div>' +
            '<div style="display:flex;gap:10px;margin-top:12px">' +
            (from > 1 ? '<button class="btn secondary" data-go="#/quran/' + n + '/' + prevFrom + '">الآيات السابقة</button>' : '') +
            (to < surah.count ? '<button class="btn" data-go="#/quran/' + n + '/' + nextFrom + '">الآيات التالية</button>' : '') +
            '</div>' +
            '<div style="display:flex;gap:10px;margin-top:10px">' +
            (n > 1 ? '<button class="btn secondary" data-go="#/quran/' + (n - 1) + '">السورة السابقة</button>' : '') +
            (n < 114 ? '<button class="btn secondary" data-go="#/quran/' + (n + 1) + '">السورة التالية</button>' : '') +
            '</div></div>';
        state.quranPos = { surah: n, ayah: target };
        save();

        var markBtn = document.getElementById('mark');
        if (markBtn) markBtn.onclick = function () {
            var bms = state.bookmarks || (state.bookmarks = []);
            var at = -1;
            bms.forEach(function (b, i) { if (b.s === n && b.a === from) at = i; });
            if (at >= 0) bms.splice(at, 1); else bms.unshift({ s: n, a: from });
            save(); renderSurah(n, from);
        };
        view.querySelectorAll('[data-qf]').forEach(function (b) {
            b.onclick = function () { state.quranFont = b.getAttribute('data-qf'); save(); renderSurah(n, from); };
        });
        var tf = document.getElementById('tafsir');
        if (tf) tf.onclick = function () {
            var slot = document.getElementById('tafsir-slot');
            slot.innerHTML =
                '<div class="card" style="margin-top:12px">' +
                '<h3 style="margin:0 0 6px">التفسير</h3>' +
                '<p class="note" style="margin:0 0 10px">الشاشة جاهزة ومصدرها محدد، لكن نص التفسير لا يُعرض قبل التحقق من الطبعة وترخيصها، ولا يعمل التنزيل بلا اتصال. حتى يُربط المصدر تظهر هذه الحالة الصريحة، ولا نص مخترع.</p>' +
                '<div class="kv"><span>المدى</span><b>الآيات ' + num(from) + '–' + num(to) + '</b></div>' +
                '<div class="kv"><span>الطبعات</span><b dir="ltr" style="font-size:0.78rem">tafsir-saadi · tafsir-ibn-kathir</b></div>' +
                '<div class="kv"><span>المصدر</span><b>غير مربوط بعد</b></div>' +
                '<div class="kv"><span>الحالة</span><b>بانتظار التحقق</b></div>' +
                '</div>';
            slot.scrollIntoView({ behavior: 'smooth', block: 'center' });
        };
    }

    function renderTasks() {
        var k = todayKey();
        var done = state.tasks[k] || (state.tasks[k] = {});
        var list = allTasks().map(function (t) {
            var isDone = !!done[t.id];
            var custom = (state.customTasks || []).filter(function (x) { return x.id === t.id; })[0];
            var meta = [];
            if (custom) {
                if (custom.repeat === 'daily') meta.push('يومياً');
                else if (custom.repeat === 'weekly') meta.push('أسبوعياً');
                else meta.push('مرة واحدة');
                if (custom.time) meta.push(custom.time);
                if (custom.target) meta.push('الهدف ' + num(custom.target));
            }
            return '<div class="task' + (isDone ? ' done' : '') + '" data-task="' + t.id + '">' +
                '<button class="check" aria-label="' + (isDone ? 'إلغاء الإنجاز' : 'تم') + '">✓</button>' +
                '<span class="tname">' + esc(t.name) + (meta.length ? '<span class="tiny" style="display:block;margin-top:3px">' + esc(meta.join(' · ')) + '</span>' : '') + '</span>' +
                (custom ? '<button class="iconbtn small" data-deltask="' + t.id + '" aria-label="حذف">✕</button>' :
                    '<button class="btn ghost small" data-go="' + t.go + '">افتح</button>') +
                '</div>';
        }).join('');
        var total = Object.keys(done).filter(function (x) { return done[x]; }).length;
        view.innerHTML =
            '<div class="topbar"><h1>مهامي وعباداتي</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' +
            '<div class="card"><div class="kv"><span>أنجزت اليوم</span><b>' + num(total) + ' من ' + num(allTasks().length) + '</b></div>' +
            '<p class="note" style="margin:8px 0 0">المهام الافتراضية جزء من التطبيق، وما تضيفه أنت يبقى على جهازك.</p></div>' +
            '<h2 class="section">المهام</h2><div class="card"><div class="tasks">' + list + '</div></div>' +
            '<h2 class="section">أضف مهمة</h2><div class="card">' +
            '<input id="t-name" type="text" placeholder="اسم المهمة، مثال: قراءة سورة الكهف" />' +
            '<input id="t-desc" type="text" placeholder="وصف اختياري" style="margin-top:8px" />' +
            '<div class="form-row" style="margin-top:8px">' +
            '<select id="t-repeat" style="flex:1"><option value="daily">يومياً</option><option value="weekly">أسبوعياً</option><option value="once">مرة واحدة</option></select>' +
            '<input id="t-time" type="time" style="flex:1" aria-label="وقت التذكير" />' +
            '<input id="t-target" type="number" min="1" placeholder="الهدف" style="flex:1" aria-label="عدد مستهدف" />' +
            '</div>' +
            '<button class="btn" id="t-add" style="margin-top:10px">إضافة المهمة</button>' +
            '<p class="note" style="margin:10px 0 0">التذكير بالوقت يعمل الآن كتذكير داخل التطبيق عند فتحه. الإشعار في الخلفية يحتاج جدولة في المرحلة ٨.</p>' +
            '</div></div>';

        document.getElementById('t-add').addEventListener('click', function () {
            var name = document.getElementById('t-name').value.trim();
            if (!name) { document.getElementById('t-name').focus(); return; }
            state.customTasks = state.customTasks || [];
            state.customTasks.push({
                id: 'c' + Date.now(),
                name: name,
                desc: document.getElementById('t-desc').value.trim(),
                repeat: document.getElementById('t-repeat').value,
                time: document.getElementById('t-time').value,
                target: Number(document.getElementById('t-target').value) || 0,
                on: true
            });
            save(); renderTasks();
        });
        view.querySelectorAll('[data-deltask]').forEach(function (b) {
            b.addEventListener('click', function (e) {
                e.stopPropagation();
                var id = b.getAttribute('data-deltask');
                state.customTasks = (state.customTasks || []).filter(function (t) { return t.id !== id; });
                save(); renderTasks();
            });
        });
    }

    function renderSami() {
        var qs = ['ما معنى هذا الحديث في صحيح البخاري؟', 'اشرح لي هذه الآية من تفسير ابن كثير.',
            'ما الفرق بين الحديث الصحيح والضعيف؟', 'احكِ لي موضوعاً من السيرة مع مصادره.',
            'ما الدليل على هذه المسألة؟', 'اشرح لي هذا المقطع بطريقة مبسطة.'];
        var msgs = state.samiMsgs || [];
        var thread = msgs.map(function (m) {
            return '<div class="bubble ' + (m.r === 'u' ? 'me' : 'sami') + '">' + esc(m.t) + '</div>';
        }).join('');
        var chips = msgs.length ? '' :
            '<div class="empty" style="padding:10px 0 18px"><p>سامي لا يجيب في الدين بلا مصدر</p>' +
            '<p class="note">يسألني عن آية أو حديث أو مسألة، وأرجع بالجواب مع بطاقة مصدر: الكتاب والمؤلف والطبعة والجزء والصفحة. إن لم أجد مصدراً موثوقاً أقولها ولا أخمّن.</p></div>' +
            '<div class="chips">' + qs.map(function (q) {
                return '<button class="chip-q" data-ask="' + esc(q) + '">' + esc(q) + '</button>';
            }).join('') + '</div>';
        view.innerHTML =
            '<div class="topbar"><h1>سامي</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' +
            '<div class="sami-note"><b>سامي مساعد، لا عالم ولا مفتٍ.</b> لا يختلق آية ولا حديثاً ولا حكماً ولا رقم صفحة. المصادر لم تُربط بعد، فالإجابة الآن صريحة: لم أتحقق.</div>' +
            '<div id="thread">' + thread + '</div>' + chips +
            '<div class="composer">' +
            '<button class="iconbtn" id="mic" aria-label="ميكروفون" disabled title="يحتاج خدمة تحويل الكلام إلى نص - المرحلة ٦">🎙</button>' +
            '<input id="ask" type="text" placeholder="اكتب سؤالك…" />' +
            '<button class="btn" id="send">إرسال</button>' +
            '</div>' +
            '<p class="tiny" style="margin:10px 2px 26px">الصوت والمحادثة الصوتية في المرحلة ٦ · سجل المحادثات يُمسح من الإعدادات</p>' +
            '</div>';

        function push(text, who) {
            state.samiMsgs = state.samiMsgs || [];
            state.samiMsgs.push({ r: who, t: text });
            if (state.samiMsgs.length > 60) state.samiMsgs = state.samiMsgs.slice(-60);
            save(); renderSami();
        }
        function ask(text) {
            text = (text || '').trim();
            if (!text) return;
            push(text, 'u');
            setTimeout(function () {
                push('لم أستطع التحقق من مصدر موثوق لهذه المسألة بعد، ولا أجيب في الدين بلا مصدر. حين تُربط قاعدة المصادر (تفاسير وكتب حديث ببيانات طبعاتها) سأجيب مع بطاقة مصدر: الكتاب، المؤلف، الطبعة، الجزء والصفحة، ودرجة الحديث عند الحاجة.', 's');
            }, 120);
        }
        document.getElementById('send').addEventListener('click', function () {
            ask(document.getElementById('ask').value);
        });
        document.getElementById('ask').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') ask(e.target.value);
        });
        view.querySelectorAll('[data-ask]').forEach(function (b) {
            b.addEventListener('click', function () { ask(b.getAttribute('data-ask')); });
        });
        var th = document.getElementById('thread');
        if (th && msgs.length) th.scrollIntoView({ block: 'end' });
    }

    function renderPath() {
        var levels = [
            { n: 'المستوى الأول · الأساس', d: 'الطهارة والصلاة وأركان الإسلام', n2: '4' },
            { n: 'المستوى الثاني · الثبات', d: 'الأذكار اليومية وورد القرآن', n2: '5' },
            { n: 'المستوى الثالث · الفهم', d: 'مبادئ التفسير والحديث', n2: '6' },
            { n: 'المستوى الرابع · التوسع', d: 'الفقه المقارن والسيرة', n2: '6' }
        ];
        var k = todayKey();
        var done = state.tasks[k] || {};
        var doneCount = Object.keys(done).filter(function (x) { return done[x]; }).length;
        var surah = window.QURAN[(state.quranPos.surah || 1) - 1];
        var posCats = Object.keys(state.adhkarPos || {}).length;
        var bms = (state.bookmarks || []).length;
        view.innerHTML =
            '<div class="topbar"><h1>المسار الديني</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' +
            '<p class="tiny" style="margin:2px 2px 12px">مسار متدرج لمن يبدأ بمعرفة محدودة. إكماله لا يجعل أحداً عالماً ولا مؤهلاً للإفتاء.</p>' +
            '<div class="card"><h3 style="margin:0 0 8px">لوحة تقدمك</h3>' +
            '<div class="kv"><span>مهام اليوم</span><b>' + num(doneCount) + ' من ' + num(4) + '</b></div>' +
            '<div class="kv"><span>موضع القرآن</span><b>' + esc(surah ? surah.name : 'الفاتحة') + ' · ' + num(state.quranPos.ayah || 1) + '</b></div>' +
            '<div class="kv"><span>أذكار محفوظة الموضع</span><b>' + num(posCats) + '</b></div>' +
            '<div class="kv"><span>علامات القرآن</span><b>' + num(bms) + '</b></div>' +
            '</div>' +
            '<h2 class="section">المستويات</h2>' +
            '<div class="card"><div class="list">' + levels.map(function (l) {
                return '<div class="list-item block" style="cursor:default">' +
                    '<div style="display:flex;justify-content:space-between;gap:10px"><b>' + l.n + '</b><span class="chip">قيد المراجعة الشرعية</span></div>' +
                    '<div class="tiny" style="margin-top:4px">' + l.d + ' · ' + num(l.n2) + ' دروس</div></div>';
            }).join('') + '</div></div>' +
            '<p class="note" style="margin:12px 2px 0">الدروس لا تُعرض قبل مراجعة شرعية بشرية لكل درس، ولا يوجد هنا درس مخترع أو نسبة تقدم وهمية. البنية جاهزة لاستقبال المحتوى المعتمد.</p>' +
            '</div>';
    }

    function renderLibrary() {
        var sections = [
            { n: 'القرآن وتفسيره', d: 'المصحف كاملاً بالرسم العثماني · تفاسير معتمدة', s: 'متاح جزئياً', live: '#/quran' },
            { n: 'الحديث', d: 'الصحيحان والسنن · تخريج وأحكام', s: 'قيد التحقق من الترخيص', live: '' },
            { n: 'الفقه', d: 'العبادات والمعاملات · مذهب واحد مع المقارنة', s: 'قيد التحقق من الترخيص', live: '' },
            { n: 'السيرة', d: 'السيرة النبوية مرتبة زمنياً', s: 'قيد التحقق من الترخيص', live: '' },
            { n: 'الأذكار والأدعية', d: 'أذكار الصباح والمساء والنوم · أدعية مأثورة', s: 'متاح', live: '#/adhkar' },
            { n: 'اللغة', d: 'غريب القرآن · مفردات', s: 'قيد التحقق من الترخيص', live: '' }
        ];
        var rows = sections.map(function (s) {
            var inner = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">' +
                '<b>' + s.n + '</b><span class="chip ' + (s.live ? 'on' : '') + '">' + s.s + '</span></div>' +
                '<div class="tiny" style="margin-top:4px">' + s.d + '</div>';
            return s.live
                ? '<button class="list-item block" data-go="' + s.live + '">' + inner + '</button>'
                : '<div class="list-item block" style="cursor:default;opacity:.72">' + inner + '</div>';
        }).join('');
        view.innerHTML =
            '<div class="topbar"><h1>المكتبة</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' +
            '<p class="tiny" style="margin:2px 2px 12px">كل كتاب يُعرض بترخيصه وبيانات طبعته. لا يُضاف كتاب قبل التحقق، والكتب التي لم تُتحقق تظهر بحالتها ولا تُفتح.</p>' +
            '<div class="card"><div class="list">' + rows + '</div></div>' +
            '<div class="card" style="margin-top:14px">' +
            '<h3 style="margin:0 0 6px">قارئ الكتب</h3>' +
            '<p class="note" style="margin:0 0 10px">قارئ الكتب يفتح الآن TXT وEPUB: فهرس، حفظ موضع، تحديد نص، ملاحظة مرتبطة بالصفحة، ووضع ليلي. ملفات PDF غير مدعومة بعد.</p>' +
            '<div class="kv"><span>المدعوم الآن</span><b>TXT · EPUB</b></div>' +
            '<div class="kv"><span>PDF</span><b>غير مدعوم بعد</b></div>' +
            '<div class="kv"><span>الكتب المحمّلة</span><b>' + num((state.books || []).length) + '</b></div>' +
            '</div>' +
            booksCard() + '</div></div>';
        wireLibrary();
    }

    function renderSettings() {
        var themes = [['dark', 'داكن'], ['light', 'فاتح']];
        var scales = [['md', 'عادي'], ['lg', 'كبير'], ['xl', 'أكبر']];
        var nums = [['west', '0123'], ['arabic', '٠١٢٣']];
        view.innerHTML =
            '<div class="topbar"><h1>حسابي</h1><button class="iconbtn" data-go="#/home" aria-label="الرئيسية">⌂</button></div>' +
            '<div class="fade-in">' +
            '<div class="card"><label class="tiny" for="name">الاسم (اختياري، يُحفظ على هذا الجهاز)</label>' +
            '<input id="name" type="text" value="' + esc(state.name) + '" placeholder="مثال: محمد"></div>' +
            '<h2 class="section">المظهر</h2><div class="card">' +
            '<p class="tiny">الوضع</p><div class="seg" id="theme">' + themes.map(function (t) {
                return '<button data-v="' + t[0] + '" aria-pressed="' + (state.theme === t[0]) + '">' + t[1] + '</button>';
            }).join('') + '</div>' +
            '<p class="tiny" style="margin-top:14px">حجم الخط</p><div class="seg" id="scale">' + scales.map(function (t) {
                return '<button data-v="' + t[0] + '" aria-pressed="' + (state.scale === t[0]) + '">' + t[1] + '</button>';
            }).join('') + '</div>' +
            '<p class="tiny" style="margin-top:14px">الأرقام</p><div class="seg" id="numerals">' + nums.map(function (t) {
                return '<button data-v="' + t[0] + '" aria-pressed="' + (state.numerals === t[0]) + '">' + t[1] + '</button>';
            }).join('') + '</div>' +
            '<p class="tiny" style="margin-top:14px">الحركة</p><div class="seg" id="motion">' +
            '<button data-v="full" aria-pressed="' + (state.motion === 'full') + '">عادية</button>' +
            '<button data-v="reduce" aria-pressed="' + (state.motion === 'reduce') + '">مقللة</button>' +
            '</div></div>' +
            '<h2 class="section">التطبيق</h2><div class="card"><div class="list">' +
            '<button class="list-item" data-go="#/dua"><span>الدعاء للمتوفى</span><span class="arr">‹</span></button>' +
            '<button class="list-item" data-go="#/prayer"><span>الصلاة والأذان</span><span class="val">' + esc(METHODS[state.method].name) + '</span></button>' +
            '<button class="list-item" id="perm"><span>إذن الإشعارات</span><span class="val">' + notifState() + '</span></button>' +
            '<button class="list-item" id="reset-all"><span>مسح البيانات المحلية</span><span class="arr">‹</span></button>' +
            '</div></div>' +
            '<h2 class="section">الحساب والمزامنة</h2><div class="card">' +
            '<div class="kv"><span>الحالة</span><b>محلي فقط · هذا الجهاز</b></div>' +
            '<div class="kv"><span>النسخ الاحتياطي</span><b>غير مفعّل</b></div>' +
            '<div class="kv"><span>المزامنة بين الأجهزة</span><b>المرحلة ٨</b></div>' +
            '<p class="note" style="margin:8px 0 0">كل ما تحفظه يبقى على جهازك: المواقيت، المواضع، العلامات، المسبحة، المهام. لا حساب ولا رفع لأي بيانات قبل أن تطلبه صراحة.</p>' +
            '</div>' +
            '<h2 class="section">حول التطبيق</h2><div class="card">' +
            '<p class="note" style="margin:0 0 6px">رفيق المسلم — RAFIQ AL MUSLIM</p>' +
            '<p class="tiny" style="margin:0">نسخة الويب الأولى · المرحلة ١–٢ · نص القرآن من مصدر رقمي معتمد · الدعاء للمتوفى ثابت لا يتغير.</p>' +
            '</div></div>';

        document.getElementById('name').addEventListener('change', function (e) {
            state.name = e.target.value.trim(); save();
        });
        function seg(id, key) {
            document.getElementById(id).addEventListener('click', function (e) {
                var b = e.target.closest('button[data-v]');
                if (!b) return;
                state[key] = b.getAttribute('data-v'); save(); applyTheme(); renderSettings();
            });
        }
        seg('theme', 'theme'); seg('scale', 'scale'); seg('numerals', 'numerals'); seg('motion', 'motion');
        document.getElementById('perm').addEventListener('click', function () {
            if ('Notification' in window) Notification.requestPermission().then(function () { renderSettings(); });
        });
        document.getElementById('reset-all').addEventListener('click', function () {
            if (confirm('مسح كل البيانات المحلية والعودة إلى البداية؟')) {
                localStorage.removeItem(STORE_KEY); location.reload();
            }
        });
    }
    function notifState() {
        if (!('Notification' in window)) return 'غير مدعوم';
        return Notification.permission === 'granted' ? 'مسموح' : (Notification.permission === 'denied' ? 'مرفوض' : 'غير مطلوب');
    }

    function renderDuaScreen(firstRun) {
        view.innerHTML =
            '<div class="dua-screen">' +
            '<p class="dua-line">ادعوا بالرحمة للمتوفى</p>' +
            '<p class="dua-name">الحاج جمال أبو ضيف</p>' +
            '<div class="orn"></div>' +
            '<p class="dua-line">اللهم الرحمة.</p>' +
            '<p class="dua-line">وجزاكم كل خير.</p>' +
            (firstRun ? '<button class="btn" id="continue">متابعة إلى التطبيق</button>' : '<button class="btn secondary" id="back">رجوع</button>') +
            '<p class="tiny">' + (firstRun ? 'تُعرض هذه الرسالة مرة واحدة، وتُفتح لاحقاً من حسابي.' : 'هذا النص ثابت، ولا يتغير إلا بموافقة صاحب المشروع.') + '</p>' +
            '</div>';
        var cont = document.getElementById('continue');
        if (cont) cont.addEventListener('click', function () {
            state.duaSeen = true; save();
            location.hash = '#/home';
            render();
        });
        var back = document.getElementById('back');
        if (back) back.addEventListener('click', function () { location.hash = '#/home'; });
    }

    function applyTheme() {
        document.documentElement.setAttribute('data-theme', state.theme);
        document.documentElement.setAttribute('data-scale', state.scale);
        document.documentElement.setAttribute('data-motion', state.motion);
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#0D4938' : '#F7F5EF');
    }

    /* ————— الكتب المحمّلة وقارئ النص ————— */
    var BOOKS_DB = 'rafiq-books';
    var BOOKS_STORE = 'books';
    var readerState = { book: null, chapters: null, sel: null };
    var scrollTimer = null;

    function idbOpen() {
        return new Promise(function (res, rej) {
            if (!window.indexedDB) { rej(new Error('no-indexeddb')); return; }
            var rq = indexedDB.open(BOOKS_DB, 1);
            rq.onupgradeneeded = function () {
                var db = rq.result;
                if (!db.objectStoreNames.contains(BOOKS_STORE)) db.createObjectStore(BOOKS_STORE);
            };
            rq.onsuccess = function () { res(rq.result); };
            rq.onerror = function () { rej(rq.error || new Error('idb-open')); };
        });
    }
    function idbRun(mode, fn) {
        return idbOpen().then(function (db) {
            return new Promise(function (res, rej) {
                var tx = db.transaction(BOOKS_STORE, mode);
                var rq = fn(tx.objectStore(BOOKS_STORE));
                tx.oncomplete = function () { res(rq ? rq.result : null); };
                tx.onerror = function () { rej(tx.error || new Error('idb-tx')); };
                tx.onabort = function () { rej(tx.error || new Error('idb-abort')); };
            });
        });
    }
    function bookSave(id, chapters) { return idbRun('readwrite', function (st) { return st.put({ chapters: chapters, at: Date.now() }, id); }); }
    function bookLoad(id) { return idbRun('readonly', function (st) { return st.get(id); }).then(function (v) { return v && v.chapters ? v.chapters : null; }); }
    function bookDrop(id) { return idbRun('readwrite', function (st) { return st.delete(id); }); }

    var HEAD_RE = /^(?:الباب|باب|الفصل|فصل|المبحث|مبحث|القسم|الحديث|سورة|الجزء|المقدمة|مقدمة|الخاتمة|خاتمة|تنبيه|فائدة)(?:\s|$)/;

    function splitChapters(text) {
        var src = String(text || '').replace(/\r\n?/g, '\n');
        var lines = src.split('\n');
        var out = [];
        var cur = { title: '', body: [] };
        function flush() {
            var body = cur.body.join('\n').trim();
            if (body) out.push({ title: cur.title, text: body });
            cur = { title: '', body: [] };
        }
        lines.forEach(function (ln) {
            var raw = ln.trim();
            var marked = /^#{1,6}\s/.test(raw) || /^={2,}.*={2,}$/.test(raw) || /^\*\*.*\*\*$/.test(raw);
            var t = raw.replace(/^[=#*\s]+/, '').replace(/[=#*\s]+$/, '');
            var isHead = t.length > 0 && t.length <= 60 && (marked || HEAD_RE.test(t)) && !/[.:،؛]$/.test(t);
            var bodyLen = cur.body.join('').trim().length;
            if (isHead && ((marked && bodyLen > 0) || bodyLen > 200)) {
                flush();
                cur.title = t;
            } else {
                cur.body.push(ln);
            }
        });
        flush();
        if (out.length === 1 && out[0].text.length > 12000) {
            var big = out[0].text, parts = [], size = 7000, i = 0;
            while (i < big.length) {
                var end = Math.min(big.length, i + size);
                var cut = big.lastIndexOf('\n\n', end);
                if (cut <= i) cut = end;
                parts.push({ title: '', text: big.slice(i, cut).trim() });
                i = cut;
            }
            out = parts.filter(function (p) { return p.text; });
        }
        return out;
    }

    function prettyName(file) {
        return String(file || '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function chTitle(c, i) { return c.title || ('المقطع ' + num(i + 1)); }

    function bookNotes(id) {
        return (state.notes || []).filter(function (n) { return n.book === id; });
    }

    function chapterHtml(chapters, ch, notes) {
        var src = chapters[ch].text;
        var ranges = notes.filter(function (n) { return n.ch === ch; })
            .sort(function (a, b) { return a.start - b.start; });
        if (!ranges.length) return esc(src).replace(/\n/g, '<br>');
        var out = '', pos = 0;
        ranges.forEach(function (n) {
            var s = Math.max(0, Math.min(src.length, n.start));
            var e = Math.max(s, Math.min(src.length, n.end));
            if (s < pos || e <= s) return;
            out += esc(src.slice(pos, s));
            out += '<mark class="hl">' + esc(src.slice(s, e)) + '</mark>';
            pos = e;
        });
        out += esc(src.slice(pos));
        return out.replace(/\n/g, '<br>');
    }

    function currentPos() {
        var secs = document.querySelectorAll('.rd-ch');
        if (!secs.length) return { ch: 0, ratio: 0 };
        var y = window.scrollY + 40;
        var best = { ch: 0, ratio: 0 };
        for (var i = 0; i < secs.length; i++) {
            var top = secs[i].getBoundingClientRect().top + window.scrollY;
            if (top <= y) best = { ch: i, ratio: Math.max(0, Math.min(1, (y - top) / (secs[i].offsetHeight || 1))) };
        }
        return best;
    }

    function saveReaderPos() {
        if (!readerState.book || !readerState.chapters) return;
        if (!document.getElementById('rd-body')) return;
        state.readPos[readerState.book] = currentPos();
        save();
    }

    function renderReader(id) {
        var meta = null;
        (state.books || []).forEach(function (b) { if (b.id === id) meta = b; });
        if (!meta) { location.hash = '#/library'; return; }
        var pos = state.readPos[id] || { ch: 0, ratio: 0 };
        var back = '<div class="topbar"><h1>' + esc(meta.name) + '</h1>' +
            '<button class="iconbtn" data-go="#/library" aria-label="رجوع إلى المكتبة">→</button></div>';
        if (readerState.book === id && readerState.chapters) {
            paintReader(pos);
            return;
        }
        view.innerHTML = back + '<div class="fade-in"><p class="note">جارٍ فتح الكتاب…</p></div>';
        bookLoad(id).then(function (chapters) {
            if (!chapters || !chapters.length) {
                view.innerHTML = back + '<div class="fade-in"><p class="note">تعذّر فتح محتوى هذا الكتاب على هذا الجهاز. احذفه وأضفه مرة أخرى.</p></div>';
                return;
            }
            readerState = { book: id, chapters: chapters, sel: null };
            paintReader(pos);
        }).catch(function () {
            view.innerHTML = back + '<div class="fade-in"><p class="note">تعذّر فتح محتوى هذا الكتاب على هذا الجهاز. احذفه وأضفه مرة أخرى.</p></div>';
        });
    }

    function paintReader(pos) {
        var id = readerState.book;
        var meta = { name: '' };
        (state.books || []).forEach(function (b) { if (b.id === id) meta = b; });
        var chapters = readerState.chapters;
        var notes = bookNotes(id);
        var toc = chapters.map(function (c, i) {
            return '<button class="list-item" data-ch="' + i + '"><span>' + esc(chTitle(c, i)) + '</span>' +
                '<span class="val">' + num(i + 1) + '</span></button>';
        }).join('');
        var body = chapters.map(function (c, i) {
            return '<section class="rd-ch" id="rd-ch-' + i + '">' +
                '<h3 class="rd-title">' + esc(chTitle(c, i)) + '</h3>' +
                '<p class="rd-text" data-ch="' + i + '">' + chapterHtml(chapters, i, notes) + '</p></section>';
        }).join('');
        var rf = state.readerFont || 'md';
        view.innerHTML =
            '<div class="topbar sticky"><h1>' + esc(meta.name) + '</h1>' +
            '<button class="iconbtn" data-go="#/library" aria-label="رجوع إلى المكتبة">→</button></div>' +
            '<div class="fade-in">' +
            '<div class="reader-tools">' +
            '<button class="tool" id="rd-toc">الفهرس</button>' +
            '<button class="tool" id="rd-notes">الملاحظات (' + num(notes.length) + ')</button>' +
            '<button class="tool" id="rd-hl">تظليل</button>' +
            '<button class="tool" id="rd-find">بحث</button>' +
            '</div>' +
            '<div class="card rd-panel" id="rd-find-panel" hidden>' +
            '<input id="rd-find-input" type="text" placeholder="ابحث داخل الكتاب" />' +
            '<p class="tiny" id="rd-find-count" style="margin:8px 0 0"></p>' +
            '<div class="list" id="rd-find-list" style="margin-top:8px"></div>' +
            '</div>' +
            '<div class="rd-font" id="rd-font">' +
            '<button data-rf="sm" aria-pressed="' + (rf === 'sm') + '">أ−</button>' +
            '<button data-rf="md" aria-pressed="' + (rf === 'md') + '">أ</button>' +
            '<button data-rf="lg" aria-pressed="' + (rf === 'lg') + '">أ+</button>' +
            '</div>' +
            '<div class="card rd-panel" id="rd-toc-panel" hidden><div class="list">' + toc + '</div></div>' +
            '<div class="card rd-panel" id="rd-notes-panel" hidden>' + notesHtml(notes) + '</div>' +
            '<div class="rd-body rd-' + rf + '" id="rd-body">' + body + '</div>' +
            '<p class="tiny" style="margin:16px 2px 0">لتظليل نص: حدّده بإصبعك ثم اضغط «تظليل». الموضع والتظليل والملاحظات محفوظة على هذا الجهاز فقط.</p>' +
            '</div>' +
            '<div class="rd-selbar" id="rd-selbar" hidden>' +
            '<div class="rd-quote tiny" id="rd-quote"></div>' +
            '<div class="rd-selbtns">' +
            '<button class="tool" id="rd-hl-save">تظليل</button>' +
            '<button class="tool" id="rd-note-save">تظليل وملاحظة</button>' +
            '<button class="tool" id="rd-sel-cancel">إلغاء</button>' +
            '</div>' +
            '<input id="rd-note-input" type="text" placeholder="اكتب ملاحظتك" hidden />' +
            '</div>';

        var tocPanel = document.getElementById('rd-toc-panel');
        var notesPanel = document.getElementById('rd-notes-panel');
        var tocBtn = document.getElementById('rd-toc');
        var notesBtn = document.getElementById('rd-notes');
        if (tocBtn) tocBtn.addEventListener('click', function () { tocPanel.hidden = !tocPanel.hidden; });
        if (notesBtn) notesBtn.addEventListener('click', function () { notesPanel.hidden = !notesPanel.hidden; });
        document.querySelectorAll('#rd-toc-panel [data-ch]').forEach(function (b) {
            b.addEventListener('click', function () {
                var i = Number(b.getAttribute('data-ch'));
                var sec = document.getElementById('rd-ch-' + i);
                if (sec) window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY - 10);
                tocPanel.hidden = true;
            });
        });
        var findBtn = document.getElementById('rd-find');
        var findPanel = document.getElementById('rd-find-panel');
        if (findBtn) findBtn.addEventListener('click', function () {
            findPanel.hidden = !findPanel.hidden;
            if (!findPanel.hidden) {
                var inp = document.getElementById('rd-find-input');
                if (inp) { inp.focus(); }
            }
        });
        var findInput = document.getElementById('rd-find-input');
        if (findInput) findInput.addEventListener('input', function () {
            var q = findInput.value;
            var list = document.getElementById('rd-find-list');
            var count = document.getElementById('rd-find-count');
            if (!q || q.trim().length < 2) { list.innerHTML = ''; count.textContent = ''; return; }
            var hits = searchBook(q);
            count.textContent = hits.length ? (num(hits.length) + ' نتيجة') : 'لا نتيجة';
            list.innerHTML = hits.map(function (h, i) {
                return '<button class="list-item block" data-hit="' + i + '">' +
                    '<div class="tiny">' + esc(chTitle(readerState.chapters[h.ch], h.ch)) + '</div>' +
                    '<div style="margin-top:4px">' + esc(h.snippet) + '</div></button>';
            }).join('');
            Array.prototype.forEach.call(list.querySelectorAll('[data-hit]'), function (b) {
                b.addEventListener('click', function () {
                    var h = hits[Number(b.getAttribute('data-hit'))];
                    if (!h) return;
                    findPanel.hidden = true;
                    saveReaderPos();
                    jumpToMatch(h.ch, h.start, h.end);
                });
            });
        });
        var fontRow = document.getElementById('rd-font');
        if (fontRow) fontRow.addEventListener('click', function (e) {
            var b = e.target.closest('[data-rf]');
            if (!b) return;
            state.readerFont = b.getAttribute('data-rf');
            save();
            var pos = currentPos();
            paintReader(pos);
        });
        var hlBtn = document.getElementById('rd-hl');
        var selbar = document.getElementById('rd-selbar');
        if (hlBtn) hlBtn.addEventListener('click', function () {
            selbar.hidden = !selbar.hidden;
        });
        var cancel = document.getElementById('rd-sel-cancel');
        if (cancel) cancel.addEventListener('click', function () {
            readerState.sel = null;
            document.getElementById('rd-note-input').hidden = true;
            selbar.hidden = true;
        });
        var saveBtn = document.getElementById('rd-hl-save');
        if (saveBtn) saveBtn.addEventListener('click', function () { saveHighlight(false); });
        var noteBtn = document.getElementById('rd-note-save');
        var noteInput = document.getElementById('rd-note-input');
        if (noteBtn) noteBtn.addEventListener('click', function () {
            if (!readerState.sel) return;
            if (noteInput.hidden) { noteInput.hidden = false; noteInput.focus(); return; }
            saveHighlight(true);
        });
        wireNoteList();

        requestAnimationFrame(function () {
            var sec = document.getElementById('rd-ch-' + (pos.ch || 0));
            if (!sec) return;
            var top = sec.getBoundingClientRect().top + window.scrollY;
            window.scrollTo(0, Math.max(0, top + (pos.ratio || 0) * (sec.offsetHeight || 0) - 8));
        });
    }


    /* ————— البحث داخل الكتاب ————— */
    function normWithMap(s) {
        var out = '', map = [];
        for (var i = 0; i < s.length; i++) {
            var ch = s.charAt(i);
            if (/[\u064B-\u0652\u0670\u06D6-\u06ED]/.test(ch)) continue;
            var m = ch;
            if ('أإآٱ'.indexOf(ch) >= 0) m = 'ا';
            else if (ch === 'ى') m = 'ي';
            else if (ch === 'ة') m = 'ه';
            if (/\s/.test(m)) {
                if (out.charAt(out.length - 1) === ' ') continue;
                m = ' ';
            }
            out += m;
            map.push(i);
        }
        return { text: out, map: map };
    }

    function searchBook(q) {
        var needle = normWithMap(String(q || '').trim()).text.toLowerCase();
        if (needle.length < 2) return [];
        var hits = [];
        var chapters = readerState.chapters || [];
        for (var c = 0; c < chapters.length && hits.length < 40; c++) {
            var src = chapters[c].text;
            var nm = normWithMap(src);
            var hay = nm.text.toLowerCase();
            var from = 0;
            while (hits.length < 40) {
                var idx = hay.indexOf(needle, from);
                if (idx < 0) break;
                var s = nm.map[idx];
                var e = nm.map[Math.min(nm.map.length - 1, idx + needle.length - 1)] + 1;
                var a = Math.max(0, s - 40), b = Math.min(src.length, e + 40);
                var piece = src.slice(a, b);
                if (a > 0) piece = piece.replace(/^\S*\s/, '… ');
                if (b < src.length) piece = piece.replace(/\s\S*$/, ' …');
                hits.push({ ch: c, start: s, end: e, snippet: piece.replace(/\s+/g, ' ') });
                from = idx + needle.length;
            }
        }
        return hits;
    }

    function jumpToMatch(ch, start, end) {
        var p = document.querySelector('.rd-text[data-ch="' + ch + '"]');
        if (!p) return false;
        var walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null);
        var acc = 0, node, sn = null, so = 0, en = null, eo = 0;
        while ((node = walker.nextNode())) {
            var len = node.nodeValue.length;
            if (!sn && acc + len > start) { sn = node; so = start - acc; }
            if (sn && acc + len >= end) { en = node; eo = end - acc; break; }
            acc += len;
            var sib = node.nextSibling;
            while (sib && sib.nodeName !== 'BR' && sib.nodeType !== 3 && !sib.textContent) sib = sib.nextSibling;
            if (sib && sib.nodeName === 'BR') acc += 1;
        }
        if (!sn || !en) return false;
        var r = document.createRange();
        try { r.setStart(sn, so); r.setEnd(en, eo); } catch (err) { return false; }
        var rect = r.getBoundingClientRect();
        var y = rect.top + window.scrollY - 140;
        window.scrollTo(0, Math.max(0, y));
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
        return true;
    }

    function notesHtml(notes) {
        if (!notes.length) return '<p class="note" style="margin:0">لا ملاحظات بعد. حدّد نصاً ثم «تظليل وملاحظة».</p>';
        return '<div class="list">' + notes.map(function (n) {
            var q = (n.quote || '').slice(0, 140);
            return '<div class="list-item block">' +
                '<div class="tiny">«' + esc(q) + '»</div>' +
                (n.note ? '<div style="margin-top:5px">' + esc(n.note) + '</div>' : '') +
                '<div class="rd-actions">' +
                '<button class="tool" data-note-go="' + esc(n.id) + '">اذهب</button>' +
                '<button class="tool" data-note-del="' + esc(n.id) + '">حذف</button>' +
                '</div></div>';
        }).join('') + '</div>';
    }

    function wireNoteList() {
        document.querySelectorAll('[data-note-go]').forEach(function (b) {
            b.addEventListener('click', function () {
                var id = b.getAttribute('data-note-go');
                var n = (state.notes || []).filter(function (x) { return x.id === id; })[0];
                if (!n) return;
                var sec = document.getElementById('rd-ch-' + n.ch);
                if (sec) window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY - 10);
                var panel = document.getElementById('rd-notes-panel');
                if (panel) panel.hidden = true;
            });
        });
        document.querySelectorAll('[data-note-del]').forEach(function (b) {
            b.addEventListener('click', function () {
                var id = b.getAttribute('data-note-del');
                var pos = currentPos();
                state.notes = (state.notes || []).filter(function (x) { return x.id !== id; });
                save();
                paintReader(pos);
            });
        });
    }

    function captureSelection() {
        if (!document.getElementById('rd-body')) return;
        var sel = window.getSelection();
        if (!sel || sel.isCollapsed || !sel.rangeCount) return;
        var range = sel.getRangeAt(0);
        function host(node) {
            var el = node.nodeType === 1 ? node : node.parentElement;
            return el ? el.closest('.rd-text') : null;
        }
        var p = host(range.startContainer);
        if (!p || host(range.endContainer) !== p) return;
        var pre = document.createRange();
        pre.selectNodeContents(p);
        pre.setEnd(range.startContainer, range.startOffset);
        var start = pre.toString().length;
        var quote = range.toString();
        if (!quote || !quote.trim()) return;
        readerState.sel = { ch: Number(p.getAttribute('data-ch')), start: start, end: start + quote.length, quote: quote };
        var bar = document.getElementById('rd-selbar');
        var q = document.getElementById('rd-quote');
        if (bar) bar.hidden = false;
        if (q) q.textContent = quote.length > 70 ? quote.slice(0, 70) + '…' : quote;
    }

    function saveHighlight(withNote) {
        var sel = readerState.sel;
        if (!sel) return;
        var text = '';
        if (withNote) {
            var inp = document.getElementById('rd-note-input');
            text = inp ? inp.value.trim() : '';
        }
        var pos = currentPos();
        state.notes.push({
            id: 'n' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100).toString(36),
            book: readerState.book, ch: sel.ch, start: sel.start, end: sel.end,
            quote: sel.quote, note: text, at: new Date().toISOString()
        });
        save();
        readerState.sel = null;
        paintReader(pos);
    }


    /* ————— فكّ ملف EPUB داخل الجهاز ————— */
    function zipEntries(buf) {
        var dv = new DataView(buf), u8 = new Uint8Array(buf);
        var eocd = -1, lim = Math.max(0, u8.length - 66000);
        for (var i = u8.length - 22; i >= lim; i--) {
            if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
        }
        if (eocd < 0) throw new Error('not-zip');
        var count = dv.getUint16(eocd + 10, true);
        var p = dv.getUint32(eocd + 16, true);
        var out = {};
        for (var n = 0; n < count; n++) {
            if (dv.getUint32(p, true) !== 0x02014b50) break;
            var method = dv.getUint16(p + 10, true);
            var compSize = dv.getUint32(p + 20, true);
            var nameLen = dv.getUint16(p + 28, true);
            var extraLen = dv.getUint16(p + 30, true);
            var cmtLen = dv.getUint16(p + 32, true);
            var localOff = dv.getUint32(p + 42, true);
            var name = new TextDecoder('utf-8').decode(u8.subarray(p + 46, p + 46 + nameLen));
            out[name] = { method: method, compSize: compSize, localOff: localOff };
            p += 46 + nameLen + extraLen + cmtLen;
        }
        return out;
    }

    function zipRead(buf, entry) {
        var dv = new DataView(buf), u8 = new Uint8Array(buf);
        var p = entry.localOff;
        var nameLen = dv.getUint16(p + 26, true), extraLen = dv.getUint16(p + 28, true);
        var start = p + 30 + nameLen + extraLen;
        var data = u8.subarray(start, start + entry.compSize);
        if (entry.method === 0) return Promise.resolve(new TextDecoder('utf-8').decode(data));
        if (typeof DecompressionStream !== 'function') return Promise.reject(new Error('no-inflate'));
        var stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Response(stream).arrayBuffer().then(function (ab) {
            return new TextDecoder('utf-8').decode(ab);
        });
    }

    function epubToChapters(buf) {
        var files = zipEntries(buf);
        var container = null;
        Object.keys(files).forEach(function (n) { if (/META-INF\/container\.xml$/i.test(n)) container = n; });
        if (!container) return Promise.reject(new Error('no-container'));
        return zipRead(buf, files[container]).then(function (xml) {
            var cd = new DOMParser().parseFromString(xml, 'application/xml');
            var root = cd.querySelector('rootfile');
            var opfPath = root ? root.getAttribute('full-path') : null;
            if (!opfPath || !files[opfPath]) throw new Error('no-opf');
            return zipRead(buf, files[opfPath]).then(function (opf) {
                var od = new DOMParser().parseFromString(opf, 'application/xml');
                var base = opfPath.replace(/[^\/]*$/, '');
                var manifest = {};
                Array.prototype.forEach.call(od.querySelectorAll('manifest > item'), function (it) {
                    manifest[it.getAttribute('id')] = it.getAttribute('href');
                });
                var dcTitle = '';
                Array.prototype.forEach.call(od.querySelectorAll('metadata > *'), function (m) {
                    if (!dcTitle && /(^|:)title$/i.test(m.tagName || m.nodeName || '')) {
                        dcTitle = (m.textContent || '').replace(/\s+/g, ' ').trim();
                    }
                });
                var navIds = {};
                Array.prototype.forEach.call(od.querySelectorAll('manifest > item'), function (it) {
                    var props = it.getAttribute('properties') || '';
                    if (props.indexOf('nav') >= 0) navIds[it.getAttribute('id')] = 1;
                });
                var spine = Array.prototype.map.call(od.querySelectorAll('spine > itemref'), function (r) {
                    var id = r.getAttribute('idref');
                    if (r.getAttribute('linear') === 'no' || navIds[id]) return null;
                    return manifest[id];
                }).filter(Boolean);
                var chapters = [];
                var chain = Promise.resolve();
                spine.forEach(function (href) {
                    chain = chain.then(function () {
                        var clean = decodeURIComponent(href).replace(/^\.\//, '');
                        var full = (base + clean).replace(/\/\.\//g, '/');
                        var entry = files[full] || files[base + href];
                        if (!entry) return null;
                        return zipRead(buf, entry).then(function (xhtml) {
                            var xd = new DOMParser().parseFromString(xhtml, 'application/xhtml+xml');
                            var body = xd.querySelector('body');
                            if (!body) {
                                xd = new DOMParser().parseFromString(xhtml, 'text/html');
                                body = xd.querySelector('body');
                            }
                            if (!body) return null;
                            var docTitle = '';
                            var tel = xd.querySelector('title');
                            if (tel) docTitle = (tel.textContent || '').replace(/\s+/g, ' ').trim();
                            if (/\.(x?html?)$/i.test(docTitle)) docTitle = '';
                            var cur = { title: docTitle, paras: [] };
                            var flushOne = function () {
                                var text = cur.paras.join('\n\n').trim();
                                if (text.length >= 40) chapters.push({ title: cur.title.slice(0, 90), text: text });
                                cur = { title: '', paras: [] };
                            };
                            var blocks = body.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, div, td');
                            Array.prototype.forEach.call(blocks, function (el) {
                                if (el.querySelector('h1, h2, h3, h4, p, li, blockquote, td')) return;
                                var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
                                if (!t) return;
                                var tag = el.tagName.toLowerCase();
                                if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
                                    if (cur.paras.length) flushOne();
                                    cur.title = t;
                                    return;
                                }
                                cur.paras.push(t);
                            });
                            flushOne();
                            return null;
                        });
                    });
                });
                return chain.then(function () { return { title: dcTitle, chapters: chapters }; });
            });
        });
    }

    function booksCard() {
        var books = state.books || [];
        var rows = books.map(function (b) {
            var pos = state.readPos[b.id] || { ch: 0, ratio: 0 };
            var pct = b.chapters ? Math.round(((pos.ch + (pos.ratio || 0)) / b.chapters) * 100) : 0;
            if (pct > 100) pct = 100;
            var n = bookNotes(b.id).length;
            return '<div class="list-item block">' +
                '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center">' +
                '<b>' + esc(b.name) + '</b><span class="chip on">' + num(pct) + '%</span></div>' +
                '<div class="tiny" style="margin-top:4px">' + num(b.chapters) + ' فصلاً · ' + num(n) + ' ملاحظة</div>' +
                '<div class="rd-actions">' +
                '<button class="tool" data-open="' + esc(b.id) + '">فتح</button>' +
                '<button class="tool" data-drop="' + esc(b.id) + '">حذف</button>' +
                '</div></div>';
        }).join('');
        return '<div class="card" style="margin-top:14px">' +
            '<h3 style="margin:0 0 6px">كتب من جهازك</h3>' +
            '<p class="tiny" style="margin:0 0 10px">TXT وEPUB يُفتحان الآن: فهرس، حفظ موضع، تظليل، وملاحظة. ملفات PDF غير مدعومة بعد ولن تُفتح.</p>' +
            '<input id="book-file" class="sr-only" type="file" accept=".txt,.md,.epub,text/plain,application/epub+zip" />' +
            '<label class="btn-add" for="book-file">اختر كتاباً من جهازك (TXT أو EPUB)</label>' +
            '<p class="tiny" id="book-msg" style="margin:8px 0 0" hidden></p>' +
            (rows ? '<div class="list" style="margin-top:10px">' + rows + '</div>'
                  : '<p class="note" style="margin:10px 0 0">لا كتاب محمّل بعد.</p>') +
            '</div>';
    }

    function wireLibrary() {
        var input = document.getElementById('book-file');
        var msg = document.getElementById('book-msg');
        function say(t) { if (msg) { msg.hidden = false; msg.textContent = t; } }
        if (input) input.addEventListener('change', function () {
            var f = input.files && input.files[0];
            if (!f) return;
            var lower = f.name.toLowerCase();
            if (/\.pdf$/.test(lower)) {
                say('ملفات PDF غير مدعومة بعد. لم يُفتح ولم يُحفظ.');
                input.value = '';
                return;
            }
            if (/\.epub$/.test(lower)) {
                say('جارٍ فتح ملف EPUB…');
                var er = new FileReader();
                er.onload = function () {
                    epubToChapters(er.result).then(function (res) {
                        var chapters = res && res.chapters;
                        if (!chapters || !chapters.length) { say('لم أستخرج نصاً من هذا الملف؛ لم يُحفظ.'); return; }
                        var eid = 'b' + Date.now().toString(36);
                        bookSave(eid, chapters).then(function () {
                            state.books.push({ id: eid, name: (res.title || prettyName(f.name)), bytes: f.size,
                                chapters: chapters.length, format: 'epub', at: new Date().toISOString() });
                            save();
                            renderLibrary();
                        }).catch(function () { say('تعذّر حفظ الكتاب على هذا الجهاز.'); });
                    }).catch(function () { say('تعذّر فتح ملف EPUB هذا؛ لم يُحفظ.'); });
                };
                er.onerror = function () { say('تعذّرت قراءة الملف.'); };
                er.readAsArrayBuffer(f);
                return;
            }
            if (f.size > 8 * 1024 * 1024) {
                say('الملف أكبر من 8 ميجابايت؛ لم يُضف.');
                input.value = '';
                return;
            }
            var fr = new FileReader();
            fr.onload = function () {
                var chapters = splitChapters(fr.result);
                if (!chapters.length) { say('لم أجد نصاً مقروءاً في هذا الملف.'); return; }
                var id = 'b' + Date.now().toString(36);
                bookSave(id, chapters).then(function () {
                    state.books.push({
                        id: id, name: prettyName(f.name), bytes: f.size,
                        chapters: chapters.length, at: new Date().toISOString()
                    });
                    save();
                    renderLibrary();
                }).catch(function () { say('تعذّر حفظ الكتاب على هذا الجهاز.'); });
            };
            fr.onerror = function () { say('تعذّرت قراءة الملف.'); };
            fr.readAsText(f, 'utf-8');
        });
        document.querySelectorAll('[data-open]').forEach(function (b) {
            b.addEventListener('click', function () {
                location.hash = '#/read/' + b.getAttribute('data-open');
            });
        });
        document.querySelectorAll('[data-drop]').forEach(function (b) {
            b.addEventListener('click', function () {
                var id = b.getAttribute('data-drop');
                state.books = state.books.filter(function (x) { return x.id !== id; });
                state.notes = (state.notes || []).filter(function (n) { return n.book !== id; });
                delete state.readPos[id];
                save();
                bookDrop(id).catch(function () {});
                renderLibrary();
            });
        });
    }

    /* ————— التوجيه ————— */
    function parse() {
        var h = location.hash.replace(/^#\/?/, '');
        if (!h) return { name: 'home' };
        var parts = h.split('/');
        return { name: parts[0] || 'home', arg: parts[1], arg2: parts[2] };
    }

    function renderNav(active) {
        var items = [
            { key: 'home', name: 'الرئيسية', ico: 'home' },
            { key: 'quran', name: 'القرآن', ico: 'quran' },
            { key: 'adhkar', name: 'الأذكار', ico: 'adhkar' },
            { key: 'library', name: 'المكتبة', ico: 'library' },
            { key: 'settings', name: 'حسابي', ico: 'account' }
        ];
        return '<nav class="nav">' + items.map(function (i) {
            return '<button data-go="#/' + i.key + '"' + (active === i.key ? ' aria-current="page"' : '') + '>' +
                '<span class="ico">' + ico(i.ico) + '</span>' + i.name + '</button>';
        }).join('') + '</nav>';
    }

    function render() {
        var route = parse();
        if (!state.duaSeen) {
            document.getElementById('shell').innerHTML = '<main id="view" style="padding:0"></main>';
            view = document.getElementById('view');
            renderDuaScreen(true);
            return;
        }
        var navKey = route.name === 'prayer' ? 'home' : (route.name === 'dua' ? 'settings' : (route.name === 'read' ? 'library' : route.name));
        var shell = document.getElementById('shell');
        shell.innerHTML = '<main id="view" class="app"></main>' + renderNav(navKey);
        view = document.getElementById('view');
        if (route.name === 'home') renderHome();
        else if (route.name === 'prayer') renderPrayer();
        else if (route.name === 'adhkar') { if (route.arg) renderAdhkarCat(route.arg); else renderAdhkar(); }
        else if (route.name === 'tasbeeh') renderTasbeeh();
        else if (route.name === 'quran') {
            if (route.arg === 'juz') renderJuz();
            else if (route.arg === 'marks') renderMarks();
            else if (route.arg) renderSurah(Number(route.arg), route.arg2);
            else renderQuran();
        }
        else if (route.name === 'tasks') renderTasks();
        else if (route.name === 'sami') renderSami();
        else if (route.name === 'path') renderPath();
        else if (route.name === 'library') renderLibrary();
        else if (route.name === 'read') renderReader(route.arg);
        else if (route.name === 'settings') renderSettings();
        else if (route.name === 'dua') renderDuaScreen(false);
        else renderHome();
        if (ticker) clearInterval(ticker);
        ticker = setInterval(function () {
            if (parse().name === 'home') renderHome();
            checkAlerts();
        }, 30000);
        checkAlerts();
    }

    document.addEventListener('click', function (e) {
        var go = e.target.closest('[data-go]');
        if (go) {
            var target = go.getAttribute('data-go');
            if (target) { location.hash = target; }
            return;
        }
        var un = e.target.closest('[data-unmark]');
        if (un) {
            var idx = Number(un.getAttribute('data-unmark'));
            state.bookmarks.splice(idx, 1); save(); renderMarks();
            return;
        }
        var task = e.target.closest('[data-task]');
        if (task) {
            var id = task.getAttribute('data-task');
            var key = todayKey();
            state.tasks[key] = state.tasks[key] || {};
            state.tasks[key][id] = !state.tasks[key][id];
            save(); renderHome();
        }
    });

    window.addEventListener('hashchange', render);

    document.addEventListener('selectionchange', captureSelection);
    window.addEventListener('scroll', function () {
        if (!document.getElementById('rd-body')) return;
        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(saveReaderPos, 350);
    }, { passive: true });

    function boot() {
        applyTheme();
        var splash = document.getElementById('splash');
        setTimeout(function () {
            if (splash) splash.classList.add('hidden');
            render();
        }, 450);
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js').catch(function () {});
        }
    }
    var booted = false;
    function start() { if (booted) return; booted = true; boot(); }
    document.addEventListener('DOMContentLoaded', start);
    if (document.readyState !== 'loading') start();
})();
