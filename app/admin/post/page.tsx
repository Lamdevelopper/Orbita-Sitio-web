import { requireChatGPTUser } from "../../chatgpt-auth";
import { AccessDenied } from "../../../components/admin/AccessDenied";
import { editorAccess } from "../../../lib/api";
import { PostEditor } from "./PostEditor";

export const dynamic = "force-dynamic";

export default async function AdminPostPage() {
  const user = await requireChatGPTUser("/admin/post");
  const access = editorAccess(user.email);
  return access === "granted" ? <PostEditor email={user.email} /> : <AccessDenied reason={access} />;
}
