// Bootstrap 5 client-side validation + password confirmation check.
(function () {
  "use strict";

  const forms = document.querySelectorAll(".needs-validation");

  Array.prototype.forEach.call(forms, function (form) {
    form.addEventListener(
      "submit",
      function (event) {
        // Passwords must match (registration form only).
        const pw = document.getElementById("password");
        const cpw = document.getElementById("confirm_password");
        if (pw && cpw) {
          if (cpw.value !== pw.value) {
            cpw.setCustomValidity("mismatch");
          } else {
            cpw.setCustomValidity("");
          }
        }

        if (!form.checkValidity()) {
          event.preventDefault();
          event.stopPropagation();
        }
        form.classList.add("was-validated");
      },
      false
    );
  });
})();
