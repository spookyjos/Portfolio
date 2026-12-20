import { getWriteups } from "@/lib/writeups";
import WriteupsClient from "./WriteupsClient";

// Server component: discover every writeup under public/writeups/ at build time
// and hand the content to the interactive client component.
export default async function WriteupsSection() {
  const writeups = await getWriteups();
  if (writeups.length === 0) return null;
  return <WriteupsClient writeups={writeups} />;
}
