(function () {
  var timerEl = document.getElementById("exam-timer");
  var formEl = document.getElementById("exam-form");
  if (!timerEl || !formEl) return;

  var expiresIso = timerEl.getAttribute("data-expires");
  var expiryMs = Date.parse(expiresIso);
  var submitted = false;

  function format(sec) {
    var s = Math.max(0, sec);
    var m = Math.floor(s / 60);
    var r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  }

  function tick() {
    var remaining = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
    timerEl.textContent = format(remaining);
    if (remaining <= 60) {
      timerEl.classList.add("timer-low");
    }
    if (remaining <= 0 && !submitted) {
      submitted = true;
      formEl.submit();
    }
  }

  tick();
  setInterval(tick, 1000);
})();
