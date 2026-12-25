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
  const email = usernameInput.value.trim().toLowerCase();
  const password = passwordInput.value;
  if (!email || !password) return;
  submit.disabled = true;
  showMessage("Loggar in …");
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  const session = data?.session || null;
  if (error || !session) {
    submit.disabled = false;
    return showMessage("Det gick inte att logga in. Kontrollera e-postadress och lösenord.", true);
  }
  showMessage("Inloggad – öppnar din arbetsyta …");
  await continueToPortal(session);
});

// Lösenordsåterställning har en egen sida.
forgot?.addEventListener("click", event => {
  event.preventDefault();
  window.location.assign("glomt-losenord.html");
});
