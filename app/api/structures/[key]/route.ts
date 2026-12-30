import { route } from "@/lib/server/http";
import { removeStructure } from "@/lib/server/catalog";
export const DELETE = route(({ db, owner, params }) =>
  Response.json(removeStructure(db, owner, params.key)),
);
