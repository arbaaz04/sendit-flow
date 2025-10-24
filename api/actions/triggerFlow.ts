import { ActionOptions } from "gadget-server";
import { substituteMessageVariables, type OrderData } from "../utils/messageVariables";
import { handleWhatsAppMessageMetaobject } from "../utils/whatsappMetaobject";

/**
 * Flow trigger action using Shopify's flowTriggerReceive GraphQL mutation
 */
export const run = async ({ params, logger, api, connections }: any) => {
  const { customerName, customerPhone, orderName, orderGid, trackingId, customMessage, statusName } = params;

  logger.info({ customerName, customerPhone, orderName, orderGid, trackingId, customMessage, statusName }, "=== FLOW TRIGGER ACTION STARTED ===");

  if (!customerName || !trackingId) {
    throw new Error("Customer name and tracking ID are required");
  }

  try {
    // Get the Shopify connection
    const shopifyConnection = connections.shopify;
    if (!shopifyConnection?.current) {
      throw new Error("Shopify connection not available");
    }

    // Step 0: Validate status is active before any processing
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
        logger.info({ statusName }, "Delivery status is disabled - skipping flow processing");
        return {
          success: false,
          customerName,
          customerPhone,
          orderName,
          orderGid,
          trackingId,
          customMessage,
          statusName,
          message: `Delivery status '${statusName}' is disabled - flow processing skipped`,
          whatsappMetaobject: {
            created: false,
            reason: "Delivery status is disabled"
          }
        };
      }

      logger.info({ statusName }, "Delivery status is active - proceeding with processing");
    }

    // Step 1: Manage order tags if orderGid and statusName are provided
    if (orderGid && statusName) {
      logger.info({ orderGid, statusName }, "Managing order tags");
      
      // First, get current order tags to check for existing delivery status tags
      const getOrderQuery = `
        query GetOrder($id: ID!) {
          order(id: $id) {
            id
            tags
          }
        }
      `;

      const orderResponse = await shopifyConnection.current.graphql(getOrderQuery, { id: orderGid });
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

      // Replace all tags (this removes old delivery status tags and adds the new one)
      const replaceTagsMutation = `
        mutation ReplaceOrderTags($id: ID!, $tags: [String!]!) {
          tagsAdd(id: $id, tags: $tags) {
            node {
              id
            }
            userErrors {
              message
            }
          }
          tagsRemove(id: $id, tags: $tags) {
            node {
              id  
            }
            userErrors {
              message
            }
          }
        }
      `;

      // First remove all current tags, then add the new set
      if (currentTags.length > 0) {
        const removeTagsResponse = await shopifyConnection.current.graphql(`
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
      const addTagsResponse = await shopifyConnection.current.graphql(`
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

    // Step 3: Manage retry queue based on status
    if (orderGid && statusName) {
      const orderIdFromGid = orderGid.split('/').pop(); // Extract ID from GID
      
      if (statusName === 'unreachable_1') {
        // First unreachable attempt - add to retry queue (enqueued for better performance)
        try {
          await api.enqueue(api.addToRetryQueue, {
            orderId: orderIdFromGid,
            orderGid: orderGid,
            orderName: orderName,
            customerName: customerName,
            customerPhone: customerPhone,
            trackingId: trackingId
          });
          logger.info({ orderId: orderIdFromGid }, "Enqueued add to retry queue for unreachable_1");
        } catch (error: any) {
          logger.warn({ error: error.message }, "Failed to enqueue add to retry queue, continuing");
        }
      } else if (!statusName.startsWith('unreachable_')) {
        // Status changed to something other than unreachable - remove from retry queue (enqueued for better performance)
        try {
          await api.enqueue(api.removeFromRetryQueue, {
            orderId: orderIdFromGid,
            reason: `Status changed to ${statusName}`
          });
          logger.info({ orderId: orderIdFromGid, newStatus: statusName }, "Enqueued removal from retry queue");
        } catch (error: any) {
          logger.warn({ error: error.message }, "Failed to enqueue removal from retry queue, continuing");
        }
      }
    }

    // Step 3.5: Create WhatsApp message metaobject entry before triggering flow
    let metaobjectResult = null;
    if (customMessage && orderName && customerPhone) {
      try {
        logger.info("Creating WhatsApp message metaobject entry");
        
        metaobjectResult = await handleWhatsAppMessageMetaobject(
          shopifyConnection.current,
          orderName,
          customerPhone,
          customMessage,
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
        hasCustomMessage: !!customMessage,
        hasOrderName: !!orderName,
        hasCustomerPhone: !!customerPhone
      });
    }

    // Step 4: Process variables in custom message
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

    // Use the flowTriggerReceive GraphQL mutation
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
    const response = await shopifyConnection.current.graphql(mutation, variables);
    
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
      statusName
    }, "=== FLOW TRIGGER SUCCESS ===");

    return {
      success: true,
      customerName,
      customerPhone,
      orderName,
      orderGid,
      trackingId,
      customMessage: processedMessage,
      statusName,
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
    }, "=== FLOW TRIGGER FAILED ===");
    throw error;
  }
};

export const params = {
  customerName: { type: "string", required: true },
  customerPhone: { type: "string", required: false },
  orderName: { type: "string", required: false },
  orderGid: { type: "string", required: false },
  trackingId: { type: "string", required: true },
  customMessage: { type: "string", required: false },
  statusName: { type: "string", required: false }
};

export const options: ActionOptions = {
  triggers: { api: true },
};