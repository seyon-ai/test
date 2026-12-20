import type { Metadata } from "next";
import InviteClient from "./InviteClient";

export const metadata: Metadata = {
  title: "Join a community · Sarenga",
  description: "Sign in to accept a Sarenga community invitation.",
  robots: { index: false, follow: false },
  referrer: "same-origin",
};

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <InviteClient token={token} />;
}
