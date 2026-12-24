(() => {
  const form = document.querySelector("#stipend-form");
  if (!form) return;
  const feedback = document.querySelector("#stipend-feedback");
  const fileInput = form.querySelector('input[name="attachments"]');
  const typeSelect = form.querySelector('select[name="application_type"]');
  const coApplicantField = document.querySelector("#co-applicant-field");
  const coApplicantInput = form.querySelector('input[name="co_applicant_name"]');
  const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);
  const maxFileSize = 10 * 1024 * 1024;
  const maxFiles = 5;
  const maxTotalSize = 12 * 1024 * 1024;

  const syncCoApplicantField = () => {
    const joint = typeSelect.value === "joint";
    coApplicantField.hidden = !joint;
    if (joint) coApplicantField.setAttribute("data-visible", "true");
    else coApplicantField.removeAttribute("data-visible");
    coApplicantField.style.display = joint ? "grid" : "none";
    coApplicantInput.required = joint;
    if (!joint) coApplicantInput.value = "";
  };
  typeSelect.addEventListener("change", syncCoApplicantField);
  syncCoApplicantField();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const files = Array.from(fileInput.files || []);
    if (!files.length || files.length > maxFiles) {
      feedback.textContent = "Välj minst en och högst fem handlingar.";
      feedback.classList.add("error");
      return;
    }
    const invalid = files.find(file => !allowedTypes.has(file.type) || file.size < 1 || file.size > maxFileSize);
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > maxTotalSize) {
      feedback.textContent = "Bilagorna får tillsammans vara högst 12 MB för att kunna skickas med e-postmeddelandet.";
      feedback.classList.add("error");
      return;
    }
    if (invalid) {
      feedback.textContent = "Varje fil måste vara PDF, JPG eller PNG och får vara högst 10 MB.";
      feedback.classList.add("error");
      return;
    }
    const button = form.querySelector('button[type="submit"]');
    const values = new FormData(form);
    const submissionId = crypto.randomUUID();
    button.disabled = true;
    feedback.classList.remove("error", "is-success", "form-submit-success");
    feedback.textContent = "Laddar upp handlingar och skickar ansökan …";
    try {
      if (!window.supabase?.createClient) throw new Error("Formulärtjänsten är inte tillgänglig. Försök igen senare.");
      const client = window.supabase.createClient(
        "https://wyeqkmoymizzvhbafcpf.supabase.co",
        "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b"
      );
      const attachments = [];
      for (const file of files) {
        const safeName = file.name.normalize("NFKC").replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(-120) || "handling";
        const path = "incoming/" + submissionId + "/" + crypto.randomUUID() + "-" + safeName;
        const { error } = await client.storage.from("stipend-applications").upload(path, file, {
          contentType: file.type,
          upsert: false
        });
        if (error) throw new Error("En handling kunde inte laddas upp. Kontrollera filen och försök igen.");
        attachments.push({ name: file.name, path, size: file.size, type: file.type });
      }

      const payload = {
        submission_id: submissionId,
        name: String(values.get("name") || "").trim(),
        email: String(values.get("email") || "").trim(),
        phone: String(values.get("phone") || "").trim(),
        address: String(values.get("address") || "").trim(),
        postal_code: String(values.get("postal_code") || "").trim(),
        city: String(values.get("city") || "").trim(),
        birth_date: String(values.get("birth_date") || ""),
        application_type: String(values.get("application_type") || "individual"),
        co_applicant_name: String(values.get("co_applicant_name") || "").trim(),
        craft_or_education: String(values.get("craft_or_education") || "").trim(),
        purpose: String(values.get("purpose") || "").trim(),
        planned_dates: String(values.get("planned_dates") || "").trim(),
        requested_amount: String(values.get("requested_amount") || ""),
        budget_details: String(values.get("budget_details") || "").trim(),
        attachments,
        consent: values.get("consent") === "on",
        website: String(values.get("website") || "")
      };
      const response = await fetch("https://wyeqkmoymizzvhbafcpf.supabase.co/functions/v1/stipendie-application", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": "sb_publishable_wy2DZn8h_mLqtBmzR96RXg_8XoAQr0b"
        },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Ansökan kunde inte skickas.");
      feedback.innerHTML = '<strong class="contact-status-title">Tack för din ansökan!</strong><span>Din stipendieansökan har tagits emot. Föreningen återkommer om nästa steg.</span>';
      feedback.classList.remove("error");
      feedback.classList.add("is-success", "form-submit-success");
      form.reset();
      coApplicantField.hidden = true;
      coApplicantField.removeAttribute("data-visible");
      coApplicantField.style.display = "none";
      coApplicantInput.required = false;
      form.querySelectorAll("input,textarea,select,button").forEach(el => { if (el.name !== "website") el.disabled = true; });
    } catch (error) {
      feedback.textContent = error.message || "Något gick fel. Försök igen senare.";
      feedback.classList.remove("is-success", "form-submit-success");
      feedback.classList.add("error");
      button.disabled = false;
    }
  });
})();