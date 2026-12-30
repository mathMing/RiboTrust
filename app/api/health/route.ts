import { route } from "@/lib/server/http";
import { schemaVersion } from "@/lib/server/database";
export const GET = route(({ db }) => {
  db.prepare("SELECT 1 FROM workspaces LIMIT 1").get();
  return Response.json({
    status: "ok",
    database: "sqlite",
    schemaVersion,
    assessmentMode: "mock",
  });
}, "public");
