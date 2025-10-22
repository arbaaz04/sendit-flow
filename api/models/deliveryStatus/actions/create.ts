import { applyParams, save, ActionOptions } from "gadget-server";

/**
 * This action creates a new delivery status record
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

  // Set default values
  if (record.isActive === undefined) {
    record.isActive = true;
  }

  await save(record);
  logger.info({ record }, "Created delivery status");
};

export const options: ActionOptions = { actionType: "create" };