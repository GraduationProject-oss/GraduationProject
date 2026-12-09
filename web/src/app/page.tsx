import { redirect } from "next/navigation";

// src/proxy.ts sends signed-in users to their dashboard before this renders.
export default function Home() {
  redirect("/sign-in");
}
