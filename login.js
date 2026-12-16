const client = window.nhfSupabase;
const form = document.querySelector("#login-form");
const emailInput = document.querySelector("#login-email");
const passwordInput = document.querySelector("#login-password");
const feedback = document.querySelector("#login-feedback");
const submit = document.querySelector("#login-submit");
const forgot = document.querySelector("#forgot-password");

function showMessage(message, isError = false) {
  feedback.textContent = message;
  feedback.classList.toggle("is-error", isError);
}
(async () => {
  const { data: { session } } = await client.auth.getSession();
  if (session) window.location.replace("konto.html");
})();
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submit.disabled = true;
  showMessage("Loggar in …");
  const { error } = await client.auth.signInWithPassword({
    email: emailInput.value.trim(),
    password: passwordInput.value
  });
  submit.disabled = false;
  if (error) return showMessage("Det gick inte att logga in. Kontrollera e-postadress och lösenord.", true);
  window.location.href = "konto.html";
});
forgot.addEventListener("click", async () => {
  const email = emailInput.value.trim();
  if (!email) return showMessage("Skriv in din e-postadress först.", true);
  forgot.disabled = true;
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + "/konto.html?reset=1"
  });
  forgot.disabled = false;
  if (error) return showMessage("Kunde inte skicka återställningslänken just nu. Försök igen eller kontakta föreningen.", true);
  showMessage("Om adressen har ett konto skickas instruktioner för att återställa lösenordet.");
});