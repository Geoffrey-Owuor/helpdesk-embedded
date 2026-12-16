"use server";
import { query } from "@/lib/Db";
import { requireSession } from "@/lib/Auth";

export interface AlertMessage {
  alertType: "error" | "success";
  alertMessage: string;
}

type PostNewsPayload = {
  title: string;
  description: string;
};

// Matches the title input's maxLength in PostNews
const MAX_TITLE_LENGTH = 100;

// Company news (shown on the home page) is posted from the super admin
// panel, so only super admins may post it. The author is the signed-in
// super admin, never a value from the client.
export async function PostNewsAction(
  data: PostNewsPayload,
): Promise<AlertMessage> {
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
      alertMessage: "You are not authorized to post news",
    };
  }

  const title = data.title?.trim() ?? "";
  const description = data.description?.trim() ?? "";

  if (!title || !description) {
    return {
      alertType: "error",
      alertMessage: "A title and a description are required",
    };
  }

  if (title.length > MAX_TITLE_LENGTH) {
    return {
      alertType: "error",
      alertMessage: `The title must be at most ${MAX_TITLE_LENGTH} characters`,
    };
  }

  try {
    await query(
      `INSERT INTO news(title, description, author) VALUES ($1, $2, $3)`,
      [title, description, session.username],
    );

    return {
      alertType: "success",
      alertMessage: "News posted successfully",
    };
  } catch (error) {
    console.error("Failed to post news:", error);
    return {
      alertType: "error",
      alertMessage: "Failed to post news",
    };
  }
}
