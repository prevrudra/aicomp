import { connection } from "next/server";
import App from "@/components/App";

export default async function Page() {
  await connection(); // render per request: each view needs its own script key (see proxy.ts)
  return <App />;
}
