/** Parolni ko'rsatish / yashirish tugmasi. */
document.addEventListener("click", function (event) {
  var button = event.target.closest("[data-password-toggle]");
  if (!button) return;

  var input = document.getElementById(button.getAttribute("data-password-toggle"));
  if (!input) return;

  var revealed = input.type === "password";
  input.type = revealed ? "text" : "password";

  button.setAttribute("aria-pressed", String(revealed));
  button.setAttribute("aria-label", revealed ? "Parolni yashirish" : "Parolni ko'rsatish");
  button.querySelector("iconsax-icon").setAttribute("name", revealed ? "eye-slash" : "eye");
});
