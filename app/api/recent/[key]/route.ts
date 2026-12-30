import { route } from "@/lib/server/http";
import { recordVisit } from "@/lib/server/catalog";
export const POST = route(({ db, owner, params }) =>
  Response.json(recordVisit(db, owner, params.key)),
);
