import { route, jsonBody } from "@/lib/server/http";
import { saveReview } from "@/lib/server/assessments";
export const PUT = route(async ({ db, owner, params, request }) =>
  Response.json({
    reviews: saveReview(
      db,
      owner,
      params.id,
      params.site,
      await jsonBody(request),
    ),
  }),
);
