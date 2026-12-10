(function () {
  'use strict';
  var T = window.JFTools, root = document.documentElement;
  function $(id) { return document.getElementById(id); }

  /* ---------- Theme toggle ---------- */
  var toggle = $('theme-toggle');
  function theme() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function label() {
    var next = theme() === 'dark' ? 'light' : 'dark';
    toggle.setAttribute('aria-label', 'Switch to ' + next + ' theme');
    toggle.setAttribute('title', 'Switch to ' + next + ' theme');
  }
  toggle.addEventListener('click', function () {
    var next = theme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('jf-theme', next); } catch (e) {}
    label();
  });
  label();

  /* ---------- Years in IT (since 1990) ---------- */
  var yrs = new Date().getFullYear() - 1990;
  Array.prototype.forEach.call(document.querySelectorAll('[data-years]'), function (el) { el.textContent = yrs; });

  /* ---------- Copy buttons ---------- */
  function copyText(text, btn) {
    var old = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', old);
    function done(ok) {
      btn.textContent = ok ? 'Copied' : 'Press Ctrl+C';
      setTimeout(function () { btn.textContent = old; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else done(false);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
    btn.addEventListener('click', function () {
      var src = $(btn.getAttribute('data-copy'));
      if (src) copyText(src.textContent, btn);
    });
  });

  /* ---------- Cron builder ---------- */
  var cronIds = ['c-min', 'c-hr', 'c-dom', 'c-mon', 'c-dow'];
  var macro = '';
  function cronFields() { return { min: $('c-min').value, hr: $('c-hr').value, dom: $('c-dom').value, mon: $('c-mon').value, dow: $('c-dow').value }; }
  function cronRender() {
    var f = cronFields(), d, out = $('c-human'), line = $('c-line'), inst = $('c-install'), rm = $('c-remove');
    if (macro) {
      out.textContent = T.MACROS[macro] + '.'; out.className = 'result';
      f.macro = macro;
    } else {
      d = T.describeCron(f);
      out.textContent = d.ok ? d.text : d.error;
      out.className = 'result' + (d.ok ? '' : ' bad');
      if (!d.ok) { line.textContent = ''; inst.textContent = ''; rm.textContent = ''; return; }
    }
    var cmd = $('c-cmd').value.trim();
    var l = T.cronLine(f, cmd || '/path/to/command', $('c-log').value);
    line.textContent = l;
    inst.textContent = T.cronInstall(l, true);
    rm.textContent = 'crontab -l 2>/dev/null | grep -vxF \'' + l.replace(/'/g, "'\\''") + '\' | crontab -';
  }
  $('c-preset').addEventListener('change', function () {
    var v = this.value;
    if (!v) return;
    if (v.charAt(0) === '@') { macro = v; }
    else { macro = ''; var p = v.split(' '); cronIds.forEach(function (id, i) { $(id).value = p[i]; }); }
    cronRender();
  });
  cronIds.forEach(function (id) { $(id).addEventListener('input', function () { macro = ''; $('c-preset').value = ''; cronRender(); }); });
  ['c-cmd', 'c-log'].forEach(function (id) { $(id).addEventListener('input', cronRender); });
  cronRender();

  /* ---------- systemd timer builder ---------- */
  var sIds = ['s-name', 's-desc', 's-cmd', 's-kind', 's-time', 's-weekday', 's-every', 's-custom', 's-persist', 's-rnd'];
  function sRender() {
    var kind = $('s-kind').value;
    $('s-row-time').hidden = !(kind === 'daily' || kind === 'weekly' || kind === 'monthly');
    $('s-row-weekday').hidden = kind !== 'weekly';
    $('s-row-every').hidden = kind !== 'every';
    $('s-row-custom').hidden = kind !== 'custom';
    $('s-row-persist').hidden = kind === 'every';
    var r = T.buildTimer({
      name: $('s-name').value, desc: $('s-desc').value, cmd: $('s-cmd').value, kind: kind,
      time: $('s-time').value, weekday: $('s-weekday').value, every: $('s-every').value, custom: $('s-custom').value,
      persistent: $('s-persist').checked, rndSec: $('s-rnd').value
    });
    var msg = $('s-msg');
    if (!r.ok) {
      msg.textContent = r.errors.join(' '); msg.className = 'result bad';
      $('s-service').textContent = ''; $('s-timer').textContent = ''; $('s-install').textContent = '';
      $('s-service-h').textContent = 'name.service'; $('s-timer-h').textContent = 'name.timer';
      return;
    }
    msg.textContent = 'Looks good. Two unit files and the install commands are below.'; msg.className = 'result';
    $('s-service').textContent = r.service; $('s-timer').textContent = r.timer; $('s-install').textContent = r.install;
    $('s-service-h').textContent = r.serviceName; $('s-timer-h').textContent = r.timerName;
  }
  sIds.forEach(function (id) { $(id).addEventListener('input', sRender); $(id).addEventListener('change', sRender); });
  sRender();

  /* ---------- Secret Santa ---------- */
  var pairs = [];
  function santaList(hidden) {
    var ul = $('x-list');
    ul.textContent = '';
    pairs.forEach(function (p, i) {
      var li = document.createElement('li');
      var g = document.createElement('span'); g.className = 'giver'; g.textContent = p.giver;
      var arrow = document.createElement('span'); arrow.className = 'arrow'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = ' \u2192 ';
      var r = document.createElement('span'); r.className = 'receiver'; r.textContent = p.receiver; r.hidden = hidden;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm';
      b.textContent = hidden ? 'Reveal' : 'Hide';
      b.setAttribute('aria-label', (hidden ? 'Reveal' : 'Hide') + ' who ' + p.giver + ' draws');
      b.addEventListener('click', function () {
        r.hidden = !r.hidden; b.textContent = r.hidden ? 'Reveal' : 'Hide';
        b.setAttribute('aria-label', (r.hidden ? 'Reveal' : 'Hide') + ' who ' + p.giver + ' draws');
      });
      li.appendChild(g); li.appendChild(arrow); li.appendChild(r); li.appendChild(b);
      ul.appendChild(li);
    });
  }
  function santaDraw() {
    var names = T.parseNames($('x-names').value), msg = $('x-msg');
    var r = T.drawSanta(names);
    if (!r.ok) { msg.textContent = r.error; msg.className = 'result bad'; $('x-out').hidden = true; pairs = []; return; }
    pairs = r.pairs;
    msg.textContent = 'Drawn for ' + names.length + ' people. Nobody drew themselves. Reveal one at a time, or all at once.';
    msg.className = 'result';
    $('x-out').hidden = false;
    santaList(true);
  }
  $('x-draw').addEventListener('click', santaDraw);
  $('x-reveal').addEventListener('click', function () { santaList(false); });
  $('x-hide').addEventListener('click', function () { santaList(true); });
  $('x-copy').addEventListener('click', function () {
    copyText(pairs.map(function (p) { return p.giver + ' -> ' + p.receiver; }).join('\n'), this);
  });
  $('x-clear').addEventListener('click', function () {
    $('x-names').value = ''; pairs = []; $('x-out').hidden = true; $('x-list').textContent = '';
    $('x-msg').textContent = 'Cleared. Nothing was stored or sent.'; $('x-msg').className = 'result';
  });
})();
