import { NextResponse } from "next/server";
import { sendCustomGraphEmail } from "@/services/CustomEmailSender";
import { withAuth } from "@/lib/api-middleware/ApiMiddleware";

// Mail Dispatch (/dashboard/mail-dispatch): sends raw HTML as any mailbox the
// Graph app can send from, so it is limited to super admins

// Matches the limit DocumentUpload enforces in the form
const MAX_ATTACHMENTS_BYTES = 2 * 1024 * 1024;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const badRequest = (message: string) =>
  NextResponse.json({ message }, { status: 400 });

// A JSON array of strings from the form, or null when it is anything else
const parseRecipients = (value: FormDataEntryValue | null) => {
  if (value === null || value === "") return [];
  if (typeof value !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      !Array.isArray(parsed) ||
      !parsed.every((item) => typeof item === "string")
    ) {
      return null;
    }
    return parsed.map((email) => email.trim()).filter(Boolean);
  } catch {
    return null;
  }
};

export const POST = withAuth(async ({ request, user }) => {
  if (!user.isSuper) {
    return NextResponse.json(
      { message: "You are not authorized to perform this action" },
      { status: 403 },
    );
  }

  try {
    const formData = await request.formData();

    const from = String(formData.get("from") ?? "").trim();
    const subject = String(formData.get("subject") ?? "").trim();
    const html = String(formData.get("html") ?? "");

    const to = parseRecipients(formData.get("to"));
    const cc = parseRecipients(formData.get("cc"));
    const bcc = parseRecipients(formData.get("bcc"));

    if (!to || !cc || !bcc) {
      return badRequest("Recipient lists are malformed");
    }

    if (!from || !subject || !html.trim() || to.length === 0) {
      return badRequest("Missing required fields");
    }

    const invalid = [from, ...to, ...cc, ...bcc].filter(
      (email) => !EMAIL_PATTERN.test(email),
    );
    if (invalid.length > 0) {
      return badRequest(`Invalid email address: ${invalid.join(", ")}`);
    }

    const files = formData
      .getAll("attachments")
      .filter((entry): entry is File => entry instanceof File);
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes > MAX_ATTACHMENTS_BYTES) {
      return badRequest("Attachments exceed the 2 MB limit");
    }

    const attachments = await Promise.all(
      files.map(async (file) => ({
        filename: file.name,
        contentType: file.type || "application/octet-stream",
        content: Buffer.from(await file.arrayBuffer()).toString("base64"), // Graph requires base64
      })),
    );

    // Record who sent what, since this sends as other mailboxes
    console.info(
      `Mail Dispatch by ${user.email}: from ${from}, "${subject}", ` +
        `${to.length + cc.length + bcc.length} recipient(s), ${files.length} attachment(s)`,
    );

    const result = await sendCustomGraphEmail({
      from,
      to,
      cc,
      bcc,
      subject,
      html,
      attachments,
    });

    if (!result.success) {
      return NextResponse.json({ message: result.error }, { status: 500 });
    }

    return NextResponse.json(
      { message: "Email dispatched successfully" },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error in send-custom-email route:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
});
