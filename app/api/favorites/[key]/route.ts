import { route, jsonBody } from "@/lib/server/http";
import { setFavorite } from "@/lib/server/catalog";
export const PUT = route(async ({ db, owner, params, request }) =>
  Response.json(
    setFavorite(db, owner, params.key, (await jsonBody(request)).favorite),
  ),
);
