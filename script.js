// Holy Scrap — front-end interactions
(function () {
  "use strict";

  // Footer year
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Booking form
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
})();