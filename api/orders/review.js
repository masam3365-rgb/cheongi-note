import { handleCustomerReview } from "../../server/adminHandlers.mjs";

export default async function handler(req, res) {
  await handleCustomerReview(req, res);
}
