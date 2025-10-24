import { ActionOptions } from "gadget-server";
import { substituteMessageVariables, type OrderData } from "../utils/messageVariables";
import { handleWhatsAppMessageMetaobject } from "../utils/whatsappMetaobject";

/**
 * Flow trigger action for scheduled retries - works without current shop session
 * Designed to be called from background jobs and schedulers
 */
export const run = async ({ params, logger, api, connections }: any) => {
  const { customerName, customerPhone, orderName, orderGid, trackingId, customMessage, statusName } = params;

  logger.info({ customerName, customerPhone, orderName, orderGid, trackingId, customMessage, statusName }, "=== FLOW TRIGGER FOR RETRY STARTED ===");

  if (!customerName || !trackingId || !orderGid) {
    throw new Error("Customer name, tracking ID, and order GID are required");
  }

  try {
    // Step 1: Get the shop ID from the order
    const orderIdFromGid = orderGid.split('/').pop();
    const order = await api.shopifyOrder.findOne(orderIdFromGid, {
      select: { 
        shop: { 
          id: true 
        } 
      }
    });

    if (!order || !order.shop) {
      throw new Error(`Could not find shop for order ${orderGid}`);
    }

    const shopId = order.shop.id;
    logger.info({ shopId, orderGid }, "Found shop for order");

    // Step 2: Get Shopify client for this specific shop
    const shopifyClient = await connections.shopify.forShopId(shopId);
    if (!shopifyClient) {
      throw new Error(`Could not create Shopify connection for shop ${shopId}`);
    }

    // Step 3: Validate status is active before any processing
    if (statusName) {
      logger.info({ statusName }, "Checking if delivery status is active");
      
      const deliveryStatus = await api.deliveryStatus.findFirst({
        filter: { name: { equals: statusName } },
        select: { isActive: true }
      });

      if (!deliveryStatus) {
        logger.warn({ statusName }, "Delivery status not found in database");
        throw new Error(`Delivery status '${statusName}' not configured`);
      }

      if (!deliveryStatus.isActive) {
        logger.info({ statusName }, "Delivery status is disabled - skipping retry processing");
        return {
          success: false,
          customerName,
          customerPhone,
          orderName,
          orderGid,
          trackingId,
          customMessage,
          statusName,
          shopId,
          message: `Delivery status '${statusName}' is disabled - retry processing skipped`,
          whatsappMetaobject: {
            created: false,
            reason: "Delivery status is disabled"
          }
        };
      }

      logger.info({ statusName }, "Delivery status is active - proceeding with processing");
    }

    // Step 4: Manage order tags if statusName is provided
    if (statusName) {
      logger.info({ orderGid, statusName }, "Managing order tags");
      
      // Get current order tags
      const getOrderQuery = `
        query GetOrder($id: ID!) {
          order(id: $id) {
            id
            tags
          }
        }
      `;

      const orderResponse = await shopifyClient.graphql(getOrderQuery, { id: orderGid });
      const currentTags = orderResponse.order?.tags || [];
      
      logger.info({ currentTags }, "Current order tags");

      // Get all delivery status names to identify which tags to remove
      const deliveryStatuses = await api.deliveryStatus.findMany({
        select: { name: true }
      });
      
      const deliveryStatusNames = deliveryStatuses.map((status: any) => status.name);
      logger.info({ deliveryStatusNames }, "Known delivery status names");

      // Filter out existing delivery status tags and keep other tags
      const tagsToKeep = currentTags.filter((tag: string) => !deliveryStatusNames.includes(tag));
      const newTags = [...tagsToKeep, statusName];

      logger.info({ tagsToKeep, newTags }, "Tag replacement strategy");

      // First remove all current tags, then add the new set
      if (currentTags.length > 0) {
        const removeTagsResponse = await shopifyClient.graphql(`
          mutation RemoveAllTags($id: ID!, $tags: [String!]!) {
            tagsRemove(id: $id, tags: $tags) {
              node {
                id
              }
              userErrors {
                message
              }
            }
          }
        `, {
          id: orderGid,
          tags: currentTags
        });

        logger.info({ removeTagsResponse }, "Removed existing tags");
      }

      // Now add the new tag set
      const addTagsResponse = await shopifyClient.graphql(`
        mutation AddTags($id: ID!, $tags: [String!]!) {
          tagsAdd(id: $id, tags: $tags) {
            node {
              id
            }
            userErrors {
              message
            }
          }
        }
      `, {
        id: orderGid,
        tags: newTags
      });
      
      logger.info({ addTagsResponse }, "Added new tags");

      // Check for tag management errors
      if (addTagsResponse.tagsAdd?.userErrors?.length > 0) {
        const tagErrors = addTagsResponse.tagsAdd.userErrors;
        logger.warn({ tagErrors }, "Tag management had errors, but continuing with flow trigger");
      } else {
        logger.info({ orderGid, statusName, finalTags: newTags }, "Successfully managed order tags");
      }
    }

    // Step 5: Process variables in custom message first
    let processedMessage = customMessage || "No custom message";
    if (customMessage && customMessage.includes('[')) {
      // Only process if message contains variables
      const orderData: OrderData = {
        customerName: customerName,
        customerPhone: customerPhone || "N/A",
        orderName: orderName || "N/A", 
        trackingId: trackingId
      };
      processedMessage = substituteMessageVariables(customMessage, orderData);
      logger.info({ originalMessage: customMessage, processedMessage }, "Processed message variables");
    }

    // Step 6: Create WhatsApp message metaobject entry with processed message
    let metaobjectResult = null;
    if (processedMessage && orderName && customerPhone) {
      try {
        logger.info("Creating WhatsApp message metaobject entry");
        
        metaobjectResult = await handleWhatsAppMessageMetaobject(
          shopifyClient,
          orderName,
          customerPhone,
          processedMessage,
          logger
        );
        
        logger.info({ 
          metaobjectId: metaobjectResult.metaobjectId,
          deletedExistingCount: metaobjectResult.deletedExistingCount
        }, "Successfully created WhatsApp message metaobject");
      } catch (metaobjectError: any) {
        logger.error({ 
          error: metaobjectError.message,
          orderName,
          phoneNumber: customerPhone
        }, "Failed to create WhatsApp message metaobject");
        // Continue with flow trigger even if metaobject creation fails
      }
    } else {
      logger.info("Skipping WhatsApp message metaobject creation - missing required data", {
        hasProcessedMessage: !!processedMessage,
        hasOrderName: !!orderName,
        hasCustomerPhone: !!customerPhone
      });
    }

    // Step 7: Trigger the Shopify Flow
    const mutation = `
      mutation flowTriggerReceive($handle: String!, $payload: JSON!) {
        flowTriggerReceive(handle: $handle, payload: $payload) {
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      handle: "sendit-flow",
      payload: {
        "Customer Name": customerName,
        "Customer Phone": customerPhone || "N/A",
        "Tracking ID": trackingId,
        "Custom Message": processedMessage,
        "Order Name": orderName || "N/A",
        "Order GID": orderGid || "N/A"
      }
    };

    logger.info({ variables }, "Calling flowTriggerReceive GraphQL mutation");

    // Execute the GraphQL mutation
    const response = await shopifyClient.graphql(mutation, variables);
    
    logger.info({ response }, "GraphQL response received");

    // Check for errors
    if (response.flowTriggerReceive?.userErrors?.length > 0) {
      const errors = response.flowTriggerReceive.userErrors;
      logger.error({ errors }, "Flow trigger errors");
      throw new Error(`Flow trigger failed: ${errors.map((e: any) => e.message).join(', ')}`);
    }

    logger.info({ 
      customerName, 
      customerPhone,
      orderName, 
      trackingId,
      orderGid,
      customMessage,
      statusName,
      shopId
    }, "=== FLOW TRIGGER FOR RETRY SUCCESS ===");

    return {
      success: true,
      customerName,
      customerPhone,
      orderName,
      orderGid,
      trackingId,
      customMessage: processedMessage,
      statusName,
      shopId,
      message: "Status tag replaced and Shopify Flow triggered successfully",
      whatsappMetaobject: metaobjectResult ? {
        created: true,
        metaobjectId: metaobjectResult.metaobjectId,
        deletedExistingCount: metaobjectResult.deletedExistingCount
      } : {
        created: false,
        reason: "Missing required data or creation failed"
      }
    };

  } catch (error: any) {
    logger.error({ 
      error: error.message,
      customerName,
      customerPhone,
      orderName,
      trackingId,
      orderGid,
      customMessage,
      statusName
    }, "=== FLOW TRIGGER FOR RETRY FAILED ===");
    throw error;
  }
};

export const params = {
  customerName: { type: "string", required: true },
  customerPhone: { type: "string", required: false },
  orderName: { type: "string", required: false },
  orderGid: { type: "string", required: true },
  trackingId: { type: "string", required: true },
  customMessage: { type: "string", required: false },
  statusName: { type: "string", required: false }
};

export const options: ActionOptions = {
  triggers: { api: true },
};
