const client = window.nhfSupabase;
const form = document.querySelector("#login-form");
const usernameInput = document.querySelector("#login-username");
const passwordInput = document.querySelector("#login-password");
const feedback = document.querySelector("#login-feedback");
const submit = document.querySelector("#login-submit");
const forgot = document.querySelector("#forgot-password");

const passwordToggle = document.querySelector("#login-password-toggle");
passwordToggle?.addEventListener("click", () => {
  const showPassword = passwordInput.type === "password";
  passwordInput.type = showPassword ? "text" : "password";
  passwordToggle.setAttribute("aria-pressed", String(showPassword));
  passwordToggle.setAttribute("aria-label", showPassword ? "Dölj lösenord" : "Visa lösenord");
  passwordToggle.innerHTML = `<i data-lucide="${showPassword ? "eye-off" : "eye"}" aria-hidden="true"></i>`;
  window.lucide?.createIcons?.();
});

function showMessage(message, isError = false) {
  feedback.textContent = message;
  feedback.classList.toggle("is-error", isError);
}

// Styrelsemedlemmar ska börja arbetsdagen i styrelsens arbetsyta.
// Vanliga medlemmar och hyresgäster fortsätter till Mina sidor.
async function destinationFor(session) {
  const metadata = session?.user?.app_metadata || {};
  if (metadata.portal_disabled === true || metadata.must_change_password === true) {
    return "konto.html";
  }
  const { data: roles, error } = await client
    .from("association_user_roles")
    .select("role")
    .eq("user_id", session.user.id)
    .eq("is_active", true)
    .in("role", ["board", "master"]);
  if (!error && roles?.length) return "styrelse.html";
  return "index.html";
}

async function continueToPortal(session) {
  window.location.replace(await destinationFor(session));
}

(async () => {
  const { data: { session } } = await client.auth.getSession();
  if (session) await continueToPortal(session);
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
  if (error || !session) {
    submit.disabled = false;
    return showMessage("Det gick inte att logga in. Kontrollera användarnamn och lösenord.", true);
  }
  showMessage("Inloggad – öppnar din arbetsyta …");
  await continueToPortal(session);
});

const resetView = document.querySelector("#password-reset-view");
const resetForm = document.querySelector("#password-reset-form");
const resetEmail = document.querySelector("#password-reset-email");
const resetFeedback = document.querySelector("#password-reset-feedback");
const resetSubmit = document.querySelector("#password-reset-submit");
const resetBack = document.querySelector("#password-reset-back");
const loginTitle = document.querySelector(".account-card h1");
const loginLead = document.querySelector(".account-card > .account-lead");

function openResetView() {
  const identity = usernameInput.value.trim();
  resetEmail.value = identity.includes("@") ? identity : "";
  form.hidden = true;
  forgot.hidden = true;
  resetView.hidden = false;
  showMessage("");
  resetFeedback.textContent = "";
  loginTitle.textContent = "Återställ lösenord";
  loginLead.textContent = "Ange e-postadressen som är kopplad till ditt konto.";
  window.setTimeout(() => resetEmail.focus(), 40);
}
function closeResetView() {
  resetView.hidden = true;
  form.hidden = false;
  forgot.hidden = false;
  loginTitle.textContent = "Välkommen tillbaka.";
  loginLead.textContent = "Logga in med ditt personliga användarnamn och lösenord.";
  resetFeedback.textContent = "";
  window.setTimeout(() => usernameInput.focus(), 40);
}
forgot.addEventListener("click", openResetView);
resetBack.addEventListener("click", closeResetView);

resetForm.addEventListener("submit", async event => {
  event.preventDefault();
  const email = resetEmail.value.trim();
  if (!email) return;
  resetSubmit.disabled = true;
  resetFeedback.classList.remove("is-error");
  resetFeedback.textContent = "Skickar återställningslänk …";
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + "/konto.html?reset=1"
  });
  resetSubmit.disabled = false;
  resetFeedback.textContent = error
    ? "Kunde inte skicka återställningslänken just nu. Försök igen eller kontakta föreningen."
    : "Om adressen har ett konto skickas instruktioner för att återställa lösenordet.";
  resetFeedback.classList.toggle("is-error", Boolean(error));
});

if (window.location.hash === "#aterstall") openResetView();
