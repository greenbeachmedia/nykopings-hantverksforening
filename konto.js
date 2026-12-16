const client = window.nhfSupabase;
const emailLabel = document.querySelector("#account-email");
const roleList = document.querySelector("#account-roles");
const status = document.querySelector("#account-status");
const logout = document.querySelector("#logout-button");
const resetPanel = document.querySelector("#password-reset-panel");
const resetForm = document.querySelector("#password-reset-form");
const resetFeedback = document.querySelector("#password-reset-feedback");

function roleLabel(role) {
  return ({ member: "Medlem", tenant: "Hyresgäst", board: "Styrelse", association_admin: "Föreningsadministratör" })[role] || "Föreningskonto";
}
function message(text, error = false) {
  resetFeedback.textContent = text;
  resetFeedback.classList.toggle("is-error", error);
}
async function loadAccount() {
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError || !session) {
    window.location.replace("login.html");
    return;
  }
  emailLabel.textContent = session.user.email || "Inloggat konto";
  const { data: roles, error } = await client
    .from("association_user_roles")
    .select("role,is_active")
    .eq("user_id", session.user.id)
    .eq("is_active", true);
  if (error) {
    status.textContent = "Kontot är inloggat, men föreningsuppgifterna kunde inte hämtas just nu.";
    return;
  }
  roleList.replaceChildren();
  if (roles && roles.length) {
    roles.forEach(({ role }) => {
      const item = document.createElement("span");
      item.className = "account-role";
      item.textContent = roleLabel(role);
      roleList.append(item);
    });
    status.textContent = "Ditt konto är kopplat till föreningens medlemsportal.";
  } else {
    status.textContent = "Ditt konto är aktivt, men ännu inte kopplat till en medlems- eller hyresgästroll. Kontakta föreningen så hjälper vi dig.";
  }
}
logout.addEventListener("click", async () => {
  logout.disabled = true;
  const { error } = await client.auth.signOut();
  if (error) {
    logout.disabled = false;
    status.textContent = "Det gick inte att logga ut just nu. Försök igen.";
    return;
  }
  window.location.replace("login.html");
});
if (new URLSearchParams(window.location.search).get("reset") === "1") {
  resetPanel.hidden = false;
}
resetForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = document.querySelector("#new-password").value;
  if (password.length < 8) return message("Lösenordet behöver vara minst 8 tecken.", true);
  const { error } = await client.auth.updateUser({ password });
  if (error) return message("Lösenordet kunde inte uppdateras. Öppna återställningslänken igen och försök på nytt.", true);
  message("Ditt lösenord är uppdaterat.");
  resetForm.reset();
  resetPanel.hidden = true;
});
client.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT" || (!session && event === "INITIAL_SESSION")) {
    window.location.replace("login.html");
  }
});
loadAccount();