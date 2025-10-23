// Define all metaobject definitions for WhatsApp messages
// These will be created idempotently - no-op if they already exist.

export const WHATSAPP_METAOBJECT_DEFINITIONS: any[] = [
  {
    name: "WhatsApp Message",
    type: "whatsapp_message",
    access: { storefront: "PUBLIC_READ" },
    capabilities: { publishable: { enabled: true } },
    fieldDefinitions: [
      { key: "order_name", name: "Order Name", type: "single_line_text_field", required: true },
      { key: "phone_number", name: "Phone Number", type: "single_line_text_field", required: true },
      { key: "message", name: "Message", type: "multi_line_text_field", required: true }
    ],
  }
];

async function ensureMetaobjectDefinition({ connections, logger }: any, definition: any) {
  const { name, type, access, capabilities, fieldDefinitions } = definition;
  
  // 1) Check if definition already exists
  const checkQuery = `#graphql
    query GetMetaobjectDefinitions($first: Int!) {
      metaobjectDefinitions(first: $first) {
        edges {
          node {
            id
            type
            name
            access {
              storefront
            }
            capabilities {
              publishable {
                enabled
              }
            }
            fieldDefinitions {
              key
              name
              type {
                name
              }
              required
            }
          }
        }
      }
    }
  `;

  let existingDefinition = null;
  try {
    const checkRes = await connections.shopify.current.graphql(checkQuery, { first: 250 });
    const edges = checkRes?.metaobjectDefinitions?.edges;
    
    if (edges?.length > 0) {
      existingDefinition = edges.find((edge: any) => edge.node.type === type)?.node;
      
      if (existingDefinition) {
        logger?.info?.(`Metaobject definition already exists: ${type} (${existingDefinition.id})`);
        return { type, id: existingDefinition.id };
      }
    }
  } catch (error) {
    logger?.error?.(`Failed checking metaobject definition existence for ${type}: ${String(error)}`);
    // Continue and try creating; Shopify will return a clear error if it exists
  }

  // 2) Create if missing
  const createMutation = `#graphql
    mutation CreateMetaobjectDefinition($definition: MetaobjectDefinitionCreateInput!) {
      metaobjectDefinitionCreate(definition: $definition) {
        metaobjectDefinition { 
          id 
          type 
          name 
        }
        userErrors { 
          field 
          message 
          code 
        }
      }
    }
  `;
  
  try {
    const result = await connections.shopify.current.graphql(createMutation, { definition });
    const userErrors = result?.metaobjectDefinitionCreate?.userErrors ?? [];
    
    if (userErrors.length) {
      // Ignore "already exists" style errors; otherwise log
      const nonIdempotentErrors = userErrors.filter((e: any) => {
        const code = e?.code || "";
        const message = (e?.message || "").toLowerCase();
        return !(code.includes("ALREADY") || message.includes("already exists") || message.includes("duplicate"));
      });
      
      if (nonIdempotentErrors.length) {
        logger?.error?.(`Errors creating metaobject definition for ${type}: ${JSON.stringify(userErrors)}`);
        return null;
      }
    }
    
    const created = result?.metaobjectDefinitionCreate?.metaobjectDefinition;
    if (created?.id) {
      logger?.info?.(`Created metaobject definition: ${type} (${created.id})`);
      return { type, id: created.id };
    } else {
      logger?.info?.(`Metaobject definition create returned no id (possibly already existed): ${type}`);
      return null;
    }
  } catch (error) {
    logger?.error?.(`Failed to create metaobject definition for ${type}: ${String(error)}`);
    return null;
  }
}

export async function setupWhatsAppMetaobjectDefinitions({ connections, logger, api, record }: any) {
  // Create metaobject definitions (idempotent)
  if (!connections?.shopify?.current) {
    logger?.warn?.("Shopify connection not available; skipping WhatsApp metaobject setup");
    return;
  }

  logger?.info?.("Creating WhatsApp metaobject definitions...");
  
  const definitionIds: Record<string, string> = {};

  // Create WhatsApp message metaobject definition
  for (const def of WHATSAPP_METAOBJECT_DEFINITIONS) {
    try {
      const result = await ensureMetaobjectDefinition({ connections, logger }, def);
      if (result?.type && result?.id) {
        definitionIds[result.type] = result.id;
      }
    } catch (error) {
      logger?.error?.(`Unexpected error ensuring metaobject definition for ${def?.type}: ${String(error)}`);
    }
  }

  logger?.info?.("WhatsApp metaobject setup complete!");
}