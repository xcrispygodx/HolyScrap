// Holy Scrap — front-end interactions
(function () {
  "use strict";

  // Footer year
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  initCube();
  initBooking();
})();

/* ---------------- 3D cube slider ---------------- */
function initCube() {
  var cube = document.getElementById("cube");
  var dotsWrap = document.getElementById("cubeDots");
  var stage = document.getElementById("cubeStage");
  if (!cube || !dotsWrap) return;

  // Target orientation (rotateX, rotateY) that brings each face to the front.
  var faces = [
    { rx: 0, ry: 0, label: "Full artwork" },
    { rx: 0, ry: -90, label: "Wordmark" },
    { rx: 0, ry: -180, label: "The crest" },
    { rx: 0, ry: 90, label: "Flourish" },
    { rx: -90, ry: 0, label: "Flourish" },
    { rx: 90, ry: 0, label: "Crest detail" }
  ];

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var idx = 0;
  var curRx = 0;
  var curRy = 0;
  var timer = null;

  // Wrap a delta into [-180, 180] so each axis takes the shortest path.
  function nearest(current, target) {
    var d = ((target - current + 180) % 360 + 360) % 360 - 180;
    return current + d;
  }

  function render() {
    var f = faces[idx];
    curRx = nearest(curRx, f.rx);
    curRy = nearest(curRy, f.ry);
    cube.style.transform = "rotateX(" + curRx + "deg) rotateY(" + curRy + "deg)";
    var dots = dotsWrap.children;
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle("is-active", i === idx);
      dots[i].setAttribute("aria-selected", i === idx ? "true" : "false");
    }
  }

  function go(n) {
    idx = (n + faces.length) % faces.length;
    render();
  }

  // Build dots
  faces.forEach(function (f, i) {
    var b = document.createElement("button");
    b.className = "cube__dot" + (i === 0 ? " is-active" : "");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-label", f.label);
    b.addEventListener("click", function () {
      go(i);
      restart();
    });
    dotsWrap.appendChild(b);
  });

  function start() {
    if (reduce) return;
    timer = setInterval(function () { go(idx + 1); }, 3200);
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function restart() { stop(); start(); }

  if (stage) {
    stage.addEventListener("mouseenter", stop);
    stage.addEventListener("mouseleave", start);
  }
  render();
  start();
}

/* ---------------- Booking form ---------------- */
function initBooking() {
  var form = document.getElementById("booking-form");
  if (!form) return;

  var dateInput = document.getElementById("date");
  var errorBox = document.getElementById("form-error");

  // Default the date picker to today and disallow past dates
  if (dateInput) {
    var today = new Date();
    var yyyy = today.getFullYear();
    var mm = String(today.getMonth() + 1).padStart(2, "0");
    var dd = String(today.getDate()).padStart(2, "0");
    var min = yyyy + "-" + mm + "-" + dd;
    dateInput.min = min;
    if (!dateInput.value) dateInput.value = min;
  }

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = false;
    errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (errorBox) errorBox.hidden = true;

    if (!form.checkValidity()) {
      showError("Please fill in the required fields so we can confirm your pickup.");
      form.reportValidity();
      return;
    }

    var data = Object.fromEntries(new FormData(form).entries());

    // No backend yet — store the request locally and show a confirmation.
    try {
      var requests = JSON.parse(localStorage.getItem("holyscrap_requests") || "[]");
      requests.push({ id: Date.now(), createdAt: new Date().toISOString(), data: data });
      localStorage.setItem("holyscrap_requests", JSON.stringify(requests));
    } catch (err) {
      /* storage unavailable — ignore */
    }

    var name = (data.name || "there").split(" ")[0];
    var summary =
      "Thanks, " + name + "! Your appointment request has been received.\n\n" +
      "Service: " + data.service + "\n" +
      "Preferred date: " + data.date + "\n" +
      "Arrival window: " + data.window + "\n\n" +
      "We'll text you shortly to confirm your window and an upfront price.";

    window.alert(summary);
    form.reset();
    if (dateInput) dateInput.value = dateInput.min;
  });
}