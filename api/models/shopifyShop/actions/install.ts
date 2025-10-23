import { applyParams, save, ActionOptions } from "gadget-server";
import { setupWhatsAppMetaobjectDefinitions } from "../shared/whatsappMetaobjectDefinitions";

export const run: ActionRun = async ({ params, record, logger, api, connections }) => {
  applyParams(params, record);
  await save(record);
};

export const onSuccess: ActionOnSuccess = async ({ params, record, logger, api, connections }) => {
  // Create WhatsApp metaobject definitions on install (idempotent)
  await setupWhatsAppMetaobjectDefinitions({ connections, logger, api, record });
};

export const options: ActionOptions = { actionType: "create" };
