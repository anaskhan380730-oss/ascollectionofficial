const tools = [
  {
    name: 'list_products',
    title: 'List products',
    description: 'List currently active AS Collection products with public prices and product links. Prices are in PKR.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional product or category search text.' },
        categorySlug: { type: 'string', description: 'Optional active collection slug.' },
        limit: { type: 'integer', minimum: 1, maximum: 20, description: 'Maximum products to return; defaults to 10.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_product',
    title: 'Get product details',
    description: 'Get public details for one active AS Collection product by its slug.',
    inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'], additionalProperties: false },
  },
  {
    name: 'list_categories',
    title: 'List active collections',
    description: 'List active AS Collection categories and their public collection links.',
    inputSchema: { type: 'object', additionalProperties: false },
  },
];

const card = {
  $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
  version: '1.0',
  protocolVersion: '2025-06-18',
  serverInfo: { name: 'as-collection-store', title: 'AS Collection Store', version: '1.0.0' },
  description: 'Read-only access to publicly listed AS Collection products and active collections.',
  transport: { type: 'streamable-http', endpoint: 'https://ascollectionofficial.store/mcp' },
  capabilities: { tools: { listChanged: false } },
  instructions: 'Only active public catalog data is available. No customer, order, account, or admin data is exposed. Prices are returned in PKR.',
  tools,
};

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=3600',
};

export function GET() {
  return Response.json(card, { headers });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}
