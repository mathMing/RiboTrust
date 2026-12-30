import { route } from "@/lib/server/http";
import { upload } from "@/lib/server/catalog";
export const POST = route(async ({ db, owner, request }) =>
  Response.json(await upload(db, owner, request), { status: 201 }),
);
