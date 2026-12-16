"use server";
import { AlertMessage } from "./PostNewsAction";
import { query } from "@/lib/Db";
import { requireSession } from "@/lib/Auth";

// Only super admins manage company news (see PostNewsAction)
export async function DeleteNews(id: number): Promise<AlertMessage> {
  const session = await requireSession();

  if (!session) {
    return {
      alertType: "error",
      alertMessage: "Invalid user session",
    };
  }
  if (!session.isSuper) {
    return {
      alertType: "error",
      alertMessage: "You are not authorized to delete news",
    };
  }

  try {
    await query("DELETE FROM news WHERE id = $1", [id]);

    return {
      alertType: "success",
      alertMessage: "News deleted successfully",
    };
  } catch (error) {
    console.error("Failed to delete news:", error);
    return {
      alertType: "error",
      alertMessage: "Failed to delete news",
    };
  }
}
