import { handlePaymentOptions } from "../../server/adminHandlers.mjs";

export default async function handler(req, res) {
  await handlePaymentOptions(req, res);
}
