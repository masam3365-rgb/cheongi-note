import { handleFollowUpQuestion } from "../../server/adminHandlers.mjs";

export default async function handler(req, res) {
  await handleFollowUpQuestion(req, res);
}
