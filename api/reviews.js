import { handlePublicReviews } from "../server/adminHandlers.mjs";

export default async function handler(req, res) {
  await handlePublicReviews(req, res);
}
