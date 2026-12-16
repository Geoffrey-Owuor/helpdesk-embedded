"use client";

import { useState, FormEvent, useEffect } from "react";
import { Send, Eye, Code, Keyboard, AlertCircle } from "lucide-react";
import dynamic from "next/dynamic";
import apiClient from "@/lib/AxiosClient";
import DocumentUpload from "@/components/Modules/IssueModals/DocumentUpload";
import FormAsterisk from "@/components/Modules/FormAsterisk";
import { useConfirmStore } from "@/store/useConfirmStore";
import { useOverlayStore } from "@/store/useOverlayStore";
import { useAlertStore } from "@/store/useAlertStore";
import { getApiErrorMessage } from "@/utils/AxiosErrorHelper";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import DynamicEmailInput from "./DynamicEmailInput";
import "@uiw/react-textarea-code-editor/dist.css";

// The Mail Dispatch page (/dashboard/mail-dispatch, super admins only):
// compose a raw HTML email and send it from a chosen address through
// sendCustomGraphEmail (app/api/send-custom-email)

const FORM_ID = "mail-dispatch-form";

// Dynamically import the editor and disable Server-Side Rendering
const CodeEditor = dynamic(
  () => import("@uiw/react-textarea-code-editor").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <div className="h-48 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-neutral-800" />
    ),
  },
);

const inputClasses =
  "rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100";

const labelClasses =
  "flex items-center gap-1 text-xs font-semibold text-neutral-500 uppercase dark:text-neutral-400";

const MailDispatch = () => {
  const triggerAlert = useAlertStore((state) => state.triggerAlert);
  const showOverlay = useOverlayStore((state) => state.showOverlay);
  const hideOverlay = useOverlayStore((state) => state.hideOverlay);
  const triggerDialog = useConfirmStore((state) => state.triggerDialog);
  const hideDialog = useConfirmStore((state) => state.hideDialog);

  // Form States
  const [from, setFrom] = useState("");
  const [subject, setSubject] = useState("");
  const [toEmails, setToEmails] = useState<string[]>([""]);
  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [bccEmails, setBccEmails] = useState<string[]>([]);
  const [htmlTemplate, setHtmlTemplate] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  // UI States
  const [isPreview, setIsPreview] = useState(false);

  const cleanList = (emails: string[]) =>
    emails.map((e) => e.trim()).filter((e) => e !== "");

  const canSend =
    from.trim() !== "" &&
    subject.trim() !== "" &&
    cleanList(toEmails).length > 0 &&
    htmlTemplate.trim() !== "";

  // Anything typed or attached would be lost by leaving the page
  const isDirty =
    from !== "" ||
    subject !== "" ||
    [...toEmails, ...ccEmails, ...bccEmails].some((e) => e.trim() !== "") ||
    htmlTemplate !== "" ||
    files.length > 0;

  useUnsavedChangesGuard(isDirty, {
    title: "Discard This Email?",
    description:
      "You haven't sent this email. Leaving the page will discard what you've entered.",
  });

  // Array handlers
  const handleArrayChange = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
    value: string,
  ) => {
    setter((prev) => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  };

  const addArrayField = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    setter((prev) => [...prev, ""]);
  };

  const removeArrayField = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
  ) => {
    setter((prev) => prev.filter((_, i) => i !== index));
  };

  // Alt+S switches between the editor and the preview (narrow forms only;
  // wide ones show both)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        setIsPreview((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const resetForm = () => {
    setFrom("");
    setSubject("");
    setToEmails([""]);
    setCcEmails([]);
    setBccEmails([]);
    setHtmlTemplate("");
    setFiles([]);
    setIsPreview(false);
  };

  const handleFormSubmit = async () => {
    hideDialog();
    showOverlay("Loading");

    try {
      const submitData = new FormData();

      submitData.append("from", from.trim());
      submitData.append("subject", subject.trim());
      submitData.append("html", htmlTemplate);
      submitData.append("to", JSON.stringify(cleanList(toEmails)));
      submitData.append("cc", JSON.stringify(cleanList(ccEmails)));
      submitData.append("bcc", JSON.stringify(cleanList(bccEmails)));

      files.forEach((file) => {
        submitData.append("attachments", file);
      });

      const response = await apiClient.post("/send-custom-email", submitData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      hideOverlay();
      triggerAlert("success", response.data.message);
      resetForm();
    } catch (error) {
      hideOverlay();
      triggerAlert("error", getApiErrorMessage(error));
    }
  };

  const handleConfirmSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (!canSend) {
      triggerAlert("error", "Missing required fields");
      return;
    }

    triggerDialog({
      title: "Send Custom Email",
      description: "Are you sure you want to dispatch this email?",
      onConfirm: handleFormSubmit,
    });
  };

  return (
    <div className="flex h-full w-full flex-col py-6 md:py-3.5">
      {/* Title Header */}
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col">
          <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-white">
            Mail Dispatch
          </h1>
          <p className="mt-1 text-sm text-neutral-500 sm:mt-0 dark:text-neutral-400">
            Compose and send raw HTML emails from a chosen address.
          </p>
        </div>

        <button
          type="submit"
          form={FORM_ID}
          disabled={!canSend}
          className="inline-flex w-fit items-center justify-center gap-2 rounded-xl bg-neutral-900 px-5 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
        >
          Send
          <Send className="h-4 w-4" />
        </button>
      </div>

      {/* Content Area */}
      <form
        id={FORM_ID}
        onSubmit={handleConfirmSubmit}
        autoComplete="off"
        className="flex-1 space-y-6 rounded-2xl border border-neutral-200 p-4 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.04)] sm:p-6 dark:border-neutral-800"
      >
        {/* Email Accuracy Disclaimer */}
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/60 bg-amber-50/50 p-3 dark:border-amber-900/30 dark:bg-amber-900/10">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="flex flex-col gap-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300/90">
            <p>
              <strong className="font-semibold text-amber-900 dark:text-amber-200">
                Important Delivery &amp; Layout Notice:
              </strong>
            </p>

            <ul className="list-disc space-y-1.5 pl-4">
              <li>
                <strong className="font-medium text-amber-900 dark:text-amber-200">
                  Address Verification:
                </strong>{" "}
                Please double-check all recipient email addresses. Invalid,
                inactive, or incorrectly spelled emails will result in delivery
                failures.
              </li>
              <li>
                <strong className="font-medium text-amber-900 dark:text-amber-200">
                  No CSS Gradients or Mixins:
                </strong>{" "}
                Outlook utilizes the Microsoft Word rendering engine.
                Linear/radial gradients, background-blend-modes, and CSS filters
                are not supported and will drop back to a flat color or
                transparent background. Use solid hex color codes (e.g.,{" "}
                <code className="rounded bg-amber-100 px-1 dark:bg-amber-950/50">
                  #242424
                </code>
                ) instead.
              </li>
              <li>
                <strong className="font-medium text-amber-900 dark:text-amber-200">
                  Layout Best Practices:
                </strong>{" "}
                Avoid modern layouts like Flexbox (
                <code className="rounded bg-amber-100 px-1 dark:bg-amber-950/50">
                  display: flex
                </code>
                ) or CSS Grid. For multi-column layouts, wrap elements in nested
                HTML{" "}
                <code className="rounded bg-amber-100 px-1 dark:bg-amber-950/50">
                  &lt;table&gt;
                </code>{" "}
                structures with explicit widths to prevent elements from
                breaking vertically.
              </li>
              <li>
                <strong className="font-medium text-amber-900 dark:text-amber-200">
                  Box Model Quirks:
                </strong>{" "}
                Advanced box-shadows, canvas border-radii, and web fonts (like
                Google Fonts) are frequently ignored by Outlook desktop clients.
                Stick to system fonts (Arial, Calibri, Times New Roman) for
                guaranteed uniformity.
              </li>
            </ul>
          </div>
        </div>

        {/* From & Subject Fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="mail-from" className={labelClasses}>
              From Address <FormAsterisk />
            </label>
            <input
              id="mail-from"
              type="email"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              required
              placeholder="e.g. admin@yourdomain.com"
              className={inputClasses}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="mail-subject" className={labelClasses}>
              Subject <FormAsterisk />
            </label>
            <input
              id="mail-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              placeholder="Email subject..."
              className={inputClasses}
            />
          </div>
        </div>

        {/* Dynamic Email Fields */}
        <div className="grid grid-cols-1 gap-6 rounded-xl border border-neutral-200 bg-neutral-100/50 p-4 dark:border-neutral-800/80 dark:bg-neutral-900/50">
          <DynamicEmailInput
            label="To"
            emails={toEmails}
            onChange={(idx, val) => handleArrayChange(setToEmails, idx, val)}
            onAdd={() => addArrayField(setToEmails)}
            onRemove={(idx) => removeArrayField(setToEmails, idx)}
            required
          />
          <DynamicEmailInput
            label="CC"
            emails={ccEmails}
            onChange={(idx, val) => handleArrayChange(setCcEmails, idx, val)}
            onAdd={() => addArrayField(setCcEmails)}
            onRemove={(idx) => removeArrayField(setCcEmails, idx)}
          />
          <DynamicEmailInput
            label="BCC"
            emails={bccEmails}
            onChange={(idx, val) => handleArrayChange(setBccEmails, idx, val)}
            onAdd={() => addArrayField(setBccEmails)}
            onRemove={(idx) => removeArrayField(setBccEmails, idx)}
          />
        </div>

        {/* HTML Area: the editor and the preview sit side by side when the
            form is wide enough (a container query, since the sidebar changes
            the width), otherwise Alt+S or the button switches between them */}
        <div className="@container flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className={labelClasses}>
              HTML Template <FormAsterisk />
            </span>
            <button
              type="button"
              onClick={() => setIsPreview(!isPreview)}
              className="group relative inline-flex items-center gap-1.5 rounded-lg bg-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-300 @5xl:hidden dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
            >
              {isPreview ? (
                <>
                  <Code size={14} /> Edit HTML
                </>
              ) : (
                <>
                  <Eye size={14} /> Preview
                </>
              )}

              {/* ── TOOLTIP ── */}
              <div className="pointer-events-none absolute -top-8 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-200 group-hover:-translate-y-1 group-hover:opacity-100 dark:bg-white dark:text-neutral-900">
                <Keyboard
                  size={14}
                  className="shrink-0 text-neutral-400 dark:text-neutral-500"
                />
                <span>Alt + S</span>

                {/* Tooltip Tail/Arrow (Centered) */}
                <div className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-sm bg-neutral-900 dark:bg-white" />
              </div>
            </button>
            <span className="hidden items-center gap-1.5 text-xs text-neutral-400 @5xl:inline-flex dark:text-neutral-500">
              <Eye size={14} /> Live preview
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 @5xl:grid-cols-2">
            <div
              className={`min-w-0 overflow-hidden rounded-xl border border-neutral-300 bg-white focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 @5xl:block dark:border-neutral-700 dark:bg-[#0d1117] ${isPreview ? "hidden" : ""}`}
            >
              <CodeEditor
                value={htmlTemplate}
                language="html"
                placeholder="<h1>Insert your raw HTML here...</h1>"
                onChange={(e) => setHtmlTemplate(e.target.value)}
                padding={16}
                minHeight={250}
                style={{
                  fontSize: 13,
                  fontFamily:
                    "ui-monospace,SFMono-Regular,SF Mono,Consolas,Liberation Mono,Menlo,monospace",
                  backgroundColor: "transparent", // Let the wrapper div handle the background color
                }}
              />
            </div>

            <div
              className={`min-h-200 min-w-0 overflow-hidden rounded-xl border border-neutral-300 bg-white @5xl:block dark:border-neutral-700 ${isPreview ? "" : "hidden"}`}
            >
              <iframe
                srcDoc={
                  htmlTemplate ||
                  "<p style='color: gray; font-family: sans-serif; padding-left: 6px;'>Preview will appear here...</p>"
                }
                title="Email Preview"
                className="h-full min-h-200 w-full border-none"
                sandbox="allow-same-origin" // Restricts scripts from running automatically
              />
            </div>
          </div>
        </div>

        {/* Attachments */}
        <DocumentUpload files={files} setFiles={setFiles} maxTotalSizeMB={2} />
      </form>
    </div>
  );
};

export default MailDispatch;
