/* jflaker.github.io — in-browser tools. Pure JS, no network, nothing stored.
   Logic is adapted from the standalone builders in github.com/jflaker/WorkStuff
   (Linux/CronBuilder, Linux/SystemdTimerBuilder, SecretSantaWeb). */
(function (root) {
  'use strict';

  /* ======================= CRON ======================= */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var DOW_ABBR = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  var MACROS = {
    '@reboot': 'At every reboot',
    '@hourly': 'At the top of every hour',
    '@daily': 'Every day at midnight',
    '@midnight': 'Every day at midnight',
    '@weekly': 'Every Sunday at midnight',
    '@monthly': 'On the 1st of every month at midnight',
    '@yearly': 'Every January 1st at midnight',
    '@annually': 'Every January 1st at midnight'
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function sq(s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; }

  // Parse one cron field. Returns {values:[...sorted unique], star:bool, step:n|null} or throws Error.
  function parseField(raw, lo, hi, names, label) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) s = '*';
    var vals = {}, parts = s.split(','), star = false, step = null;
    function num(tok) {
      var t = tok.toUpperCase(), i;
      if (names && (i = names.indexOf(t.slice(0, 3))) >= 0 && /^[A-Z]{3}$/.test(t)) return i + (lo === 1 ? 1 : 0);
      if (!/^\d+$/.test(tok)) throw new Error(label + ': "' + tok + '" is not a number');
      var n = parseInt(tok, 10);
      return n;
    }
    parts.forEach(function (p) {
      if (!p) throw new Error(label + ': empty list item');
      var m = p.split('/');
      if (m.length > 2) throw new Error(label + ': bad step in "' + p + '"');
      var base = m[0], st = 1;
      if (m.length === 2) {
        if (!/^\d+$/.test(m[1]) || parseInt(m[1], 10) < 1) throw new Error(label + ': step must be 1 or more');
        st = parseInt(m[1], 10);
      }
      var a, b;
      if (base === '*') {
        a = lo; b = hi;
        if (parts.length === 1) { star = true; if (m.length === 2) step = st; }
      } else if (base.indexOf('-') > 0) {
        var r = base.split('-');
        if (r.length !== 2) throw new Error(label + ': bad range "' + base + '"');
        a = num(r[0]); b = num(r[1]);
      } else {
        if (m.length === 2) throw new Error(label + ': a step needs * or a range, e.g. */5 or 0-30/5');
        a = b = num(base);
      }
      var top = hi;
      if (label === 'Day of week') { top = 7; }
      if (a < lo || b > top || a > b) throw new Error(label + ': "' + p + '" is outside ' + lo + '-' + hi);
      for (var v = a; v <= b; v += st) vals[label === 'Day of week' && v === 7 ? 0 : v] = true;
    });
    var arr = Object.keys(vals).map(Number).sort(function (x, y) { return x - y; });
    return { values: arr, star: star && step === null, step: step, full: arr.length === (hi - lo + 1) };
  }

  function h12(h, m) {
    var ap = h >= 12 ? 'PM' : 'AM', hh = h % 12; if (hh === 0) hh = 12;
    return hh + ':' + pad(m) + ' ' + ap;
  }
  function ordinal(n) {
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function joinList(a) {
    if (a.length <= 1) return a.join('');
    if (a.length === 2) return a[0] + ' and ' + a[1];
    return a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1];
  }
  // Collapse runs of 3+ consecutive values into "X through Y".
  function runs(vals, fmt) {
    var out = [], i = 0;
    while (i < vals.length) {
      var j = i;
      while (j + 1 < vals.length && vals[j + 1] === vals[j] + 1) j++;
      if (j - i >= 2) { out.push(fmt(vals[i]) + ' through ' + fmt(vals[j])); }
      else { for (var k = i; k <= j; k++) out.push(fmt(vals[k])); }
      i = j + 1;
    }
    return out;
  }

  // fields: {min,hr,dom,mon,dow}. Returns {ok:true, text} or {ok:false, error}
  function describeCron(f) {
    try {
      var min = parseField(f.min, 0, 59, null, 'Minute');
      var hr = parseField(f.hr, 0, 23, null, 'Hour');
      var dom = parseField(f.dom, 1, 31, null, 'Day of month');
      var mon = parseField(f.mon, 1, 12, MON_ABBR, 'Month');
      var dow = parseField(f.dow, 0, 6, DOW_ABBR, 'Day of week');
      var when;
      var oneMin = min.values.length === 1 && !min.star && min.step === null;
      var oneHr = hr.values.length === 1 && !hr.star && hr.step === null;
      if (min.star && hr.star) when = 'Every minute';
      else if (min.step && hr.star) when = 'Every ' + min.step + ' minutes';
      else if (oneMin && hr.star) when = min.values[0] === 0 ? 'At the top of every hour' : 'At ' + min.values[0] + ' minute' + (min.values[0] === 1 ? '' : 's') + ' past every hour';
      else if (oneMin && oneHr) when = 'At ' + h12(hr.values[0], min.values[0]);
      else if (oneMin && hr.step) when = 'At minute ' + min.values[0] + ', every ' + hr.step + ' hours';
      else if (oneMin) when = 'At ' + joinList(hr.values.map(function (h) { return h12(h, min.values[0]); }));
      else if (min.star) when = 'Every minute during hour' + (hr.values.length > 1 ? 's ' : ' ') + joinList(runs(hr.values, String));
      else when = 'At minute' + (min.values.length > 1 ? 's ' : ' ') + joinList(runs(min.values, String)) + (hr.star ? ' of every hour' : ', during hour' + (hr.values.length > 1 ? 's ' : ' ') + joinList(runs(hr.values, String)));

      var parts = [when];
      if (!dom.full) parts.push('on the ' + joinList(runs(dom.values, ordinal)) + ' of the month');
      if (!mon.full) parts.push('in ' + joinList(runs(mon.values, function (v) { return MONTHS[v - 1]; })));
      if (!dow.full) parts.push('on ' + joinList(runs(dow.values, function (v) { return DAYS[v]; })));
      var text = parts.join(', ') + '.';
      if (!dom.full && !dow.full) text += ' Note: when both day-of-month and day-of-week are set, cron runs on days that match either one.';
      return { ok: true, text: text };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  function cronLine(f, cmd, log) {
    var c = String(cmd || '').trim().replace(/\n+/g, ' ');
    var l = String(log || '').trim();
    if (l) c += ' >> ' + l + ' 2>&1';
    var sched = f.macro ? f.macro : [f.min, f.hr, f.dom, f.mon, f.dow].map(function (v) { return String(v || '').trim() || '*'; }).join(' ');
    return sched + ' ' + c;
  }
  function cronInstall(line, dedupe) {
    var add = '(crontab -l 2>/dev/null; printf "%s\\n" ' + sq(line) + ') | crontab -';
    return dedupe
      ? 'crontab -l 2>/dev/null | grep -qxF ' + sq(line) + ' && echo "Already installed" || { ' + add + ' && echo "Installed"; }'
      : add;
  }

  /* ======================= SYSTEMD TIMER ======================= */
  var NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
  function pct(s) { return String(s).replace(/%/g, '%%'); }

  // cfg: {name, desc, cmd, kind: hourly|daily|weekly|monthly|every|custom, time:'HH:MM', weekday:'Mon', every:N, custom, persistent, rndSec}
  function buildTimer(cfg) {
    var errors = [], name = String(cfg.name || '').trim(), desc = String(cfg.desc || '').trim(), cmd = String(cfg.cmd || '').trim();
    if (!name) errors.push('Give the unit a name.');
    else if (!NAME_RE.test(name) || /\.(service|timer)$/.test(name)) errors.push('Unit name: letters, digits, dash, underscore, dot only, and leave off .service/.timer.');
    if (/[\r\n]/.test(desc)) errors.push('Description must be one line.');
    if (!cmd) errors.push('Enter the command to run.');
    else if (/[\r\n]/.test(cmd)) errors.push('Command must be one line.');
    else if (cmd.charAt(0) !== '/') errors.push('ExecStart needs an absolute path, e.g. /usr/local/bin/backup.sh');
    var time = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(cfg.time || ''));
    var hhmm = time ? pad(parseInt(time[1], 10)) + ':' + time[2] : null;
    var kind = cfg.kind, lines = [], calendar = null;
    if (kind === 'hourly') { calendar = 'hourly'; }
    else if (kind === 'daily' || kind === 'weekly' || kind === 'monthly') {
      if (!hhmm) errors.push('Enter a time as HH:MM (24-hour).');
      else if (kind === 'daily') calendar = '*-*-* ' + hhmm + ':00';
      else if (kind === 'weekly') calendar = (cfg.weekday || 'Mon') + ' *-*-* ' + hhmm + ':00';
      else calendar = '*-*-01 ' + hhmm + ':00';
    } else if (kind === 'every') {
      var n = parseInt(cfg.every, 10);
      if (!(n >= 1)) errors.push('Interval must be a whole number of minutes, 1 or more.');
      else { lines.push('OnBootSec=5min'); lines.push('OnUnitActiveSec=' + n + 'min'); }
    } else if (kind === 'custom') {
      var c = String(cfg.custom || '').trim();
      if (!c) errors.push('Enter an OnCalendar expression.');
      else if (/[\r\n]/.test(c)) errors.push('OnCalendar must be one line.');
      else calendar = c;
    } else errors.push('Pick a schedule.');
    if (errors.length) return { ok: false, errors: errors };

    if (calendar) {
      lines.push('OnCalendar=' + pct(calendar));
      if (cfg.persistent) lines.push('Persistent=true');
    }
    var rnd = parseInt(cfg.rndSec, 10);
    if (rnd > 0) lines.push('RandomizedDelaySec=' + rnd);

    var service = ['[Unit]', 'Description=' + pct(desc || name), '', '[Service]', 'Type=oneshot', 'ExecStart=' + pct(cmd)].join('\n') + '\n';
    var timer = ['[Unit]', 'Description=' + pct((desc || name) + ' (timer)'), '', '[Timer]'].concat(lines, ['', '[Install]', 'WantedBy=timers.target']).join('\n') + '\n';
    var install = [
      '# save the two files above to /etc/systemd/system/, then:',
      'sudo systemctl daemon-reload',
      'sudo systemctl enable --now ' + name + '.timer',
      'systemctl list-timers ' + name + '.timer'
    ];
    if (calendar) install.push('systemd-analyze calendar ' + sq(calendar) + '   # check the schedule');
    return { ok: true, service: service, timer: timer, install: install.join('\n') + '\n', serviceName: name + '.service', timerName: name + '.timer' };
  }

  /* ======================= SECRET SANTA ======================= */
  // Unbiased random integer in [0, n) using crypto.getRandomValues (falls back to Math.random only if crypto is missing).
  function randInt(n, rng) {
    if (rng) return Math.floor(rng() * n);
    var c = root.crypto || (typeof require === 'function' ? require('crypto').webcrypto : null);
    if (!c || !c.getRandomValues) return Math.floor(Math.random() * n);
    var max = Math.floor(4294967296 / n) * n, buf = new Uint32Array(1);
    do { c.getRandomValues(buf); } while (buf[0] >= max);
    return buf[0] % n;
  }
  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(i + 1, rng), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function parseNames(text) {
    return String(text || '').split(/[\n,;]+/).map(function (s) { return s.trim().replace(/\s+/g, ' '); }).filter(Boolean);
  }
  // Uniform random derangement by rejection (about 1 in 3 shuffles succeeds). Returns {ok, pairs:[{giver,receiver}]} or {ok:false,error}
  function drawSanta(names, rng) {
    var seen = {}, i;
    for (i = 0; i < names.length; i++) {
      var k = names[i].toLowerCase();
      if (seen[k]) return { ok: false, error: 'Each name must be different. "' + names[i] + '" appears twice.' };
      seen[k] = true;
    }
    if (names.length < 3) return { ok: false, error: 'Add at least 3 names.' };
    if (names.length > 200) return { ok: false, error: 'That is a lot of elves. Keep it to 200 names or fewer.' };
    for (var attempt = 0; attempt < 10000; attempt++) {
      var r = shuffle(names, rng), good = true;
      for (i = 0; i < names.length; i++) { if (r[i] === names[i]) { good = false; break; } }
      if (good) return { ok: true, pairs: names.map(function (g, idx) { return { giver: g, receiver: r[idx] }; }) };
    }
    return { ok: false, error: 'Could not find a valid draw. Try again.' };
  }

  var api = {
    parseField: parseField, describeCron: describeCron, cronLine: cronLine, cronInstall: cronInstall,
    buildTimer: buildTimer, parseNames: parseNames, drawSanta: drawSanta, shuffle: shuffle, MACROS: MACROS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JFTools = api;
})(typeof window !== 'undefined' ? window : globalThis);
