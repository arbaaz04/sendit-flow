import { applyParams, save, ActionOptions } from "gadget-server";

/**
 * This action updates an existing delivery status record
 */
export const run = async ({ params, record, logger, api, connections }: any) => {
  // Apply the input parameters to the record
  applyParams(params, record);

  // Validate that required fields are present
  if (!record.name) {
    throw new Error("Status name is required");
  }
  if (!record.displayName) {
    throw new Error("Display name is required");
  }
  if (!record.message) {
    throw new Error("Message is required");
  }

  await save(record);
  logger.info({ record }, "Updated delivery status");
};

export const options: ActionOptions = { actionType: "update" };