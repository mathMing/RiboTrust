import { route } from "@/lib/server/http";
import { fileContents } from "@/lib/server/catalog";
export const GET = route(({ db, owner, params }) =>
  fileContents(db, owner, params.key),
);
