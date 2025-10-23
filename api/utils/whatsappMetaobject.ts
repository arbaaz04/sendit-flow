/**
 * WhatsApp Message Metaobject Utilities
 * Shared functions for managing WhatsApp message metaobjects across different actions
 * Note: Metaobject definitions are created via the shop install action
 */

/**
 * Find and delete existing WhatsApp message entries for the same order name
 */
export async function deleteExistingWhatsAppMessages(shopify: any, orderName: string, logger: any) {
  logger.info(`Searching for existing WhatsApp messages for order: ${orderName}`);
  
  const searchQuery = `#graphql
    query SearchMetaobjects($type: String!, $first: Int!, $after: String) {
      metaobjects(type: $type, first: $first, after: $after) {
        edges {
          node {
            id
            fields {
              key
              value
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  `;
  
  let hasNextPage = true;
  let cursor = null;
  let deletedCount = 0;
  let processedCount = 0;
  const maxToProcess = 1000; // Process last 1000 entries as requested
  
  while (hasNextPage && processedCount < maxToProcess) {
    const batchSize = Math.min(50, maxToProcess - processedCount); // Shopify limit is usually 250, but 50 is safer
    
    const result: any = await shopify.graphql(searchQuery, {
      type: 'whatsapp_message',
      first: batchSize,
      after: cursor
    });
    
    const edges = result.metaobjects.edges;
    processedCount += edges.length;
    
    logger.info(`Processing batch of ${edges.length} WhatsApp messages (${processedCount}/${maxToProcess} total)`);
    
    // Find entries with matching order name
    const matchingEntries = edges.filter((edge: any) => {
      const orderNameField = edge.node.fields.find((field: any) => field.key === 'order_name');
      return orderNameField && orderNameField.value === orderName;
    });
    
    // Delete matching entries
    for (const entry of matchingEntries) {
      try {
        await deleteWhatsAppMessage(shopify, entry.node.id, logger);
        deletedCount++;
        logger.info(`Deleted existing WhatsApp message for order ${orderName}`, {
          metaobjectId: entry.node.id
        });
      } catch (error: any) {
        logger.warn(`Failed to delete WhatsApp message ${entry.node.id}`, {
          error: error.message
        });
      }
    }
    
    hasNextPage = result.metaobjects.pageInfo.hasNextPage;
    cursor = result.metaobjects.pageInfo.endCursor;
    
    if (!hasNextPage || processedCount >= maxToProcess) {
      break;
    }
  }
  
  logger.info(`Completed search for existing WhatsApp messages`, {
    orderName,
    processedCount,
    deletedCount,
    reachedLimit: processedCount >= maxToProcess
  });
  
  return deletedCount;
}

/**
 * Delete a specific WhatsApp message metaobject
 */
export async function deleteWhatsAppMessage(shopify: any, metaobjectId: string, logger: any) {
  const deleteMutation = `#graphql
    mutation DeleteMetaobject($id: ID!) {
      metaobjectDelete(id: $id) {
        deletedId
        userErrors {
          field
          message
        }
      }
    }
  `;
  
  const result = await shopify.graphql(deleteMutation, {
    id: metaobjectId
  });
  
  if (result.metaobjectDelete.userErrors.length > 0) {
    throw new Error(`Failed to delete WhatsApp message: ${JSON.stringify(result.metaobjectDelete.userErrors)}`);
  }
  
  return result.metaobjectDelete.deletedId;
}

/**
 * Create a new WhatsApp message metaobject
 */
export async function createWhatsAppMessage(shopify: any, orderName: string, phoneNumber: string, message: string, logger: any) {
  logger.info(`Creating new WhatsApp message entry`, {
    orderName,
    phoneNumber,
    messageLength: message.length
  });
  
  const createMutation = `#graphql
    mutation CreateMetaobject($metaobject: MetaobjectCreateInput!) {
      metaobjectCreate(metaobject: $metaobject) {
        metaobject {
          id
          type
          fields {
            key
            value
          }
        }
        userErrors {
          field
          message
        }
      }
    }
  `;
  
  const result = await shopify.graphql(createMutation, {
    metaobject: {
      type: 'whatsapp_message',
      fields: [
        { key: 'order_name', value: orderName },
        { key: 'phone_number', value: phoneNumber },
        { key: 'message', value: message }
      ]
    }
  });
  
  if (result.metaobjectCreate.userErrors.length > 0) {
    logger.error("Failed to create WhatsApp message", {
      errors: result.metaobjectCreate.userErrors,
      orderName,
      phoneNumber
    });
    throw new Error(`Failed to create WhatsApp message: ${JSON.stringify(result.metaobjectCreate.userErrors)}`);
  }
  
  const metaobjectId = result.metaobjectCreate.metaobject.id;
  logger.info(`Successfully created WhatsApp message entry`, {
    metaobjectId,
    orderName,
    phoneNumber
  });
  
  return metaobjectId;
}

/**
 * Main function to handle WhatsApp message metaobject operations
 * Note: Assumes metaobject definitions already exist (created during shop install)
 */
export async function handleWhatsAppMessageMetaobject(
  shopify: any, 
  orderName: string, 
  phoneNumber: string, 
  message: string, 
  logger: any
) {
  try {
    // Step 1: Delete any existing entries for this order name
    const deletedCount = await deleteExistingWhatsAppMessages(shopify, orderName, logger);
    
    // Step 2: Create new entry
    const metaobjectId = await createWhatsAppMessage(shopify, orderName, phoneNumber, message, logger);
    
    return {
      success: true,
      metaobjectId,
      deletedExistingCount: deletedCount
    };
  } catch (error: any) {
    logger.error("Error handling WhatsApp message metaobject", {
      error: error.message,
      orderName,
      phoneNumber,
      stack: error.stack
    });
    throw error;
  }
}