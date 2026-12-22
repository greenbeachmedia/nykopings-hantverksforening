import { renderNewKeyRegister, bindNewKeyRegisterPage } from "./hyresadmin-key-register.js";
document.addEventListener("DOMContentLoaded", async () => {
  const db = window.nhfSupabase;
  const host = document.querySelector("#board-keys-module");
  if (!db || !host) return;
  const user = (await db.auth.getUser()).data.user;
  if (!user) return;
  const link = await db.from("association_account_links")
    .select("tenant:tenants(full_name)")
    .eq("user_id", user.id)
    .maybeSingle();
  const person = link.data?.tenant?.full_name?.trim().toLocaleLowerCase("sv-SE");
  const roles = await db.from("user_roles").select("role").eq("user_id", user.id).eq("is_active", true);
  const isMaster = !roles.error && (roles.data || []).some(x => x.role === "master");
  const canEdit = isMaster || ["johanna granholm", "carina johansson", "thomas andreason", "stefan nemeth"].includes(person);
  if (!canEdit) return;
  host.hidden = false;
  document.querySelector("#board-key-search")?.setAttribute("hidden", "");
  document.querySelector("#board-keys-list")?.setAttribute("hidden", "");
  host.innerHTML = renderNewKeyRegister();
  await bindNewKeyRegisterPage({
    supabase: db,
    hasPermission: key => key === "keys.manage" && canEdit,
    refreshIcons: () => window.lucide?.createIcons?.()
  });
});
