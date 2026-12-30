import { route } from "@/lib/server/http";
import { readReviews } from "@/lib/server/assessments";
export const GET = route(({ db, owner, params }) =>
  Response.json({ reviews: readReviews(db, owner, params.id) }),
);
