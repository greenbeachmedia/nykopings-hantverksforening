const client = window.nhfSupabase;
const form = document.querySelector("#login-form");
const usernameInput = document.querySelector("#login-username");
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
  const identity = usernameInput.value.trim();
  const password = passwordInput.value;
  if (!identity || !password) return;
  submit.disabled = true;
  showMessage("Loggar in …");
  let session = null;
  let error = null;
  if (identity.includes("@")) {
    const result = await client.auth.signInWithPassword({ email: identity, password });
    session = result.data?.session || null;
    error = result.error;
  } else {
    const result = await client.functions.invoke("username-login", {
      body: { username: identity.toLowerCase(), password }
    });
    error = result.error || (result.data?.error ? new Error(result.data.error) : null);
    session = result.data?.session || null;
    if (!error && session) {
      const saved = await client.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token
      });
      error = saved.error;
    }
  }
  submit.disabled = false;
  if (error || !session) return showMessage("Det gick inte att logga in. Kontrollera användarnamn och lösenord.", true);
  window.location.href = "konto.html";
});
forgot.addEventListener("click", async () => {
  const identity = usernameInput.value.trim();
  if (!identity.includes("@")) {
    return showMessage("Kontakta föreningen för att få ett nytt lösenord. Användarnamnskonton får återställning via föreningens administration.", true);
  }
  forgot.disabled = true;
  const { error } = await client.auth.resetPasswordForEmail(identity, {
    redirectTo: window.location.origin + "/konto.html?reset=1"
  });
  forgot.disabled = false;
  if (error) return showMessage("Kunde inte skicka återställningslänken just nu. Kontakta föreningen.", true);
  showMessage("Om adressen har ett konto skickas instruktioner för att återställa lösenordet.");
});