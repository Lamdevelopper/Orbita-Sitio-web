import { requireChatGPTUser } from "../chatgpt-auth";
import { AccessDenied } from "../../components/admin/AccessDenied";
import { AdminStudio } from "../../components/AdminStudio";
import { editorAccess } from "../../lib/api";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireChatGPTUser("/admin");
  const access = editorAccess(user.email);
  return access === "granted" ? <AdminStudio email={user.email} /> : <AccessDenied reason={access} />;
}
