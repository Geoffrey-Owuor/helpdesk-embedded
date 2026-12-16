import { Metadata } from "next";
import { requireSession } from "@/lib/Auth";
import UnauthorizedModal from "@/components/Navigation/UnauthorizedModal";
import MailDispatch from "@/components/Modules/MailDispatch/MailDispatch";

export const generateMetadata = async (): Promise<Metadata> => {
  const user = await requireSession();
  if (!user?.isSuper) return { title: "Unauthorized Access" };

  return {
    title: "Mail Dispatch",
    description: "Compose and send custom HTML emails",
  };
};

const page = async () => {
  const user = await requireSession();

  if (!user?.isSuper) return <UnauthorizedModal />;
  return <MailDispatch />;
};

export default page;
