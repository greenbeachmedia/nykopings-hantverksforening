const form = document.querySelector("#membership-form");
const feedback = document.querySelector("#membership-feedback");
form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  const values = new FormData(form);
  const payload = {
    name: String(values.get("name") || "").trim(),
    email: String(values.get("email") || "").trim(),
    phone: String(values.get("phone") || "").trim(),
    birth_date: String(values.get("birth_date") || ""),
    street_address: String(values.get("street_address") || "").trim(),
    postal_code: String(values.get("postal_code") || "").trim(),
    city: String(values.get("city") || "").trim(),
    message: String(values.get("message") || "").trim(),
    previously_member: values.get("previously_member") === "on",
    previous_membership_details: String(values.get("previous_membership_details") || "").trim(),
    consent: values.get("consent") === "on",
    website: String(values.get("website") || "")
  };
  button.disabled = true;
  feedback.classList.remove("error");
  feedback.textContent = "Skickar din ansökan …";
  try {
    const response = await fetch("https://wyeqkmoymizzvhbafcpf.supabase.co/functions/v1/membership-application", {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": "sb_publishable_wy2DZn8h_MLqtBmzR96RXg_8XoAQr0b" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Ansökan kunde inte skickas.");
    feedback.textContent = "Tack! Din medlemsansökan är mottagen. Föreningen återkommer när den har behandlats.";
    form.reset();
    form.querySelectorAll("input,textarea,button").forEach(el => { if (el.name !== "website") el.disabled = true; });
  } catch (error) {
    feedback.textContent = error.message || "Något gick fel. Försök igen senare.";
    feedback.classList.add("error");
    button.disabled = false;
  }
});
